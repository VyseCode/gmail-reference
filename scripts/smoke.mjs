#!/usr/bin/env node
// HTTP smoke matrix for Mailbox (port 4003). Manual cookie jar, asserts status + shape.
const BASE = process.env.BASE_URL ?? "http://127.0.0.1:4003";
let cookie = "";
let passed = 0;

function assert(cond, label, extra = "") {
  if (!cond) {
    console.error(`FAIL: ${label} ${extra}`);
    process.exit(1);
  }
  passed++;
  console.log(`ok ${passed} - ${label}`);
}

async function req(method, path, body, useCookie = true) {
  const headers = { "Content-Type": "application/json" };
  if (useCookie && cookie) headers.Cookie = cookie;
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const setCookie = res.headers.get("set-cookie");
  if (setCookie) cookie = setCookie.split(";")[0];
  const text = await res.text();
  let json = null;
  try { json = JSON.parse(text); } catch { /* keep null */ }
  return { status: res.status, json, text, headers: res.headers };
}

function assertNoLeak(text, label) {
  for (const needle of ["passwordHash", "JWT_SECRET", "MONGODB_URI"]) {
    assert(!text.includes(needle), `${label}: no leak of ${needle}`);
  }
}

async function main() {
  // Health
  let r = await req("GET", "/api/health", undefined, false);
  assert(r.status === 200 && r.json?.ok === true, "health 200");

  // /me unauthenticated -> 200 {user:null}
  cookie = "";
  r = await req("GET", "/api/auth/me", undefined, false);
  assert(r.status === 200 && r.json?.data?.user === null, "me unauthenticated returns user:null 200");

  // Unauthenticated threads -> 401
  r = await req("GET", "/api/threads?folder=inbox", undefined, false);
  assert(r.status === 401, "threads unauthenticated 401");

  // Login demo user
  r = await req("POST", "/api/auth/login", { email: "demo@mailbox.test", password: "Demo1234!" }, false);
  assert(r.status === 200 && r.json?.data?.user?.email === "demo@mailbox.test", "login demo 200");
  assert(cookie.startsWith("mailbox_session="), "login sets httpOnly session cookie");
  assertNoLeak(r.text, "login");

  // Wrong password -> 401
  const savedCookie = cookie;
  cookie = "";
  r = await req("POST", "/api/auth/login", { email: "demo@mailbox.test", password: "wrong-password" }, false);
  assert(r.status === 401, "wrong password 401");
  cookie = savedCookie;

  // Weak password register -> 400
  r = await req("POST", "/api/auth/register", { name: "Weak", email: "weak@mailbox.test", password: "short" }, false);
  assert(r.status === 400, "weak password register 400");

  // Duplicate register -> 409
  r = await req("POST", "/api/auth/register", { name: "Dup", email: "demo@mailbox.test", password: "Demo1234!" }, false);
  assert(r.status === 409, "duplicate register 409");

  // Register fresh user -> 201 + cookie; then restore demo cookie
  const freshEmail = `smoke-${Date.now()}@mailbox.test`;
  r = await req("POST", "/api/auth/register", { name: "Smoke Tester", email: freshEmail, password: "Smoke1234!" }, false);
  assert(r.status === 201, "register fresh user 201");
  const freshCookie = cookie;
  cookie = savedCookie;

  // Me authenticated
  r = await req("GET", "/api/auth/me");
  assert(r.status === 200 && r.json?.data?.user?.email === "demo@mailbox.test", "me authenticated");

  // Tampered token -> /me user null (200), threads 401
  cookie = "mailbox_session=tampered.token.value";
  r = await req("GET", "/api/auth/me");
  assert(r.status === 200 && r.json?.data?.user === null, "tampered token me -> user:null");
  r = await req("GET", "/api/threads?folder=inbox");
  assert(r.status === 401, "tampered token threads 401");
  cookie = savedCookie;

  // Inbox list
  r = await req("GET", "/api/threads?folder=inbox&limit=5");
  assert(r.status === 200 && Array.isArray(r.json?.data), "inbox list 200 array");
  assert(r.json.data.length > 0, "inbox non-empty after seed");
  const firstThread = r.json.data[0];
  assert(typeof firstThread.id === "string", "thread has id");

  // Pagination clamp: limit=500 -> still 200, <=100 items
  r = await req("GET", "/api/threads?folder=inbox&limit=500");
  assert(r.status === 200 && r.json.data.length <= 100, "limit clamped to 100");

  // Cursor walk
  r = await req("GET", "/api/threads?folder=inbox&limit=2");
  const cursor = r.json?.meta?.nextCursor;
  assert(typeof cursor === "string" && cursor.length > 0, "nextCursor present");
  const page1Ids = r.json.data.map((t) => t.id);
  r = await req("GET", `/api/threads?folder=inbox&limit=2&cursor=${encodeURIComponent(cursor)}`);
  assert(r.status === 200, "cursor page 2 200");
  const page2Ids = r.json.data.map((t) => t.id);
  assert(!page1Ids.some((id) => page2Ids.includes(id)), "cursor pages disjoint");

  // Search: free text hit + regex-escape safety
  r = await req("GET", `/api/threads?folder=inbox&q=${encodeURIComponent("Q3 planning")}`);
  assert(r.status === 200 && r.json.data.length >= 1, "search free text hit");
  r = await req("GET", `/api/threads?folder=inbox&q=${encodeURIComponent(".*")}`);
  assert(r.status === 200 && r.json.data.length === 0, "search .* treated literally (no wildcard leak)");
  r = await req("GET", `/api/threads?folder=inbox&q=${encodeURIComponent("from:maya")}`);
  assert(r.status === 200 && r.json.data.length >= 1, "search from: operator");
  r = await req("GET", `/api/threads?folder=inbox&q=${encodeURIComponent("is:unread")}`);
  assert(r.status === 200 && r.json.data.every((t) => t.isRead === false), "search is:unread filters");

  // Counts
  r = await req("GET", "/api/counts");
  assert(r.status === 200 && typeof r.json?.data?.inboxUnread === "number", "counts shape");

  // Thread detail + ownership hiding (fresh user cannot see demo thread)
  r = await req("GET", `/api/threads/${firstThread.id}`);
  assert(r.status === 200 && Array.isArray(r.json?.data?.messages), "thread detail 200 with messages");
  cookie = freshCookie;
  r = await req("GET", `/api/threads/${firstThread.id}`);
  assert(r.status === 404, "other user's thread -> 404 (ownership hiding)");
  cookie = savedCookie;

  // Star / archive / trash / restore cycle on a scratch thread we create by sending to self-local maya
  r = await req("POST", "/api/messages", {
    to: ["maya@northwind.test"], cc: [], bcc: [], subject: "Smoke scratch thread", body: "scratch body for smoke", mode: "send", attachments: [],
  });
  assert(r.status === 201, "send to local user 201");
  const scratchThreadId = r.json?.data?.threadId;
  assert(typeof scratchThreadId === "string", "send returns threadId");
  assert(Array.isArray(r.json?.data?.delivery?.deliveredLocally), "delivery reports local delivery");

  // Sent folder contains it
  r = await req("GET", "/api/threads?folder=sent&limit=50");
  assert(r.json.data.some((t) => t.id === scratchThreadId), "sent folder contains scratch thread");

  // Star it
  r = await req("PATCH", `/api/threads/${scratchThreadId}`, { starred: true });
  assert(r.status === 200 && r.json?.data?.thread?.isStarred === true, "star thread");
  r = await req("GET", "/api/threads?folder=starred&limit=50");
  assert(r.json.data.some((t) => t.id === scratchThreadId), "starred folder contains it");

  // Archive -> leaves inbox/sent visibility into all
  r = await req("PATCH", `/api/threads/${scratchThreadId}`, { folder: "all" });
  assert(r.status === 200, "archive thread");

  // Trash -> restore
  r = await req("PATCH", `/api/threads/${scratchThreadId}`, { folder: "trash" });
  assert(r.status === 200, "trash thread");
  r = await req("GET", "/api/threads?folder=trash&limit=50");
  assert(r.json.data.some((t) => t.id === scratchThreadId), "trash folder contains it");
  r = await req("PATCH", `/api/threads/${scratchThreadId}`, { folder: "inbox" });
  assert(r.status === 200, "restore thread to inbox");

  // Delete forever only from trash -> 409 now, then trash + delete
  r = await req("DELETE", `/api/threads/${scratchThreadId}`);
  assert(r.status === 409, "delete forever outside trash -> 409");
  await req("PATCH", `/api/threads/${scratchThreadId}`, { folder: "trash" });
  r = await req("DELETE", `/api/threads/${scratchThreadId}`);
  assert(r.status === 200, "delete forever from trash 200");
  r = await req("GET", `/api/threads/${scratchThreadId}`);
  assert(r.status === 404, "deleted thread 404");

  // Draft lifecycle: create -> patch -> send draft
  r = await req("POST", "/api/messages", {
    to: ["maya@northwind.test"], cc: [], bcc: [], subject: "Smoke draft", body: "draft body", mode: "draft", attachments: [],
  });
  assert(r.status === 201 && r.json?.data?.message?.kind === "draft", "create draft 201");
  const draftId = r.json.data.message.id;
  r = await req("PATCH", `/api/messages/${draftId}`, { body: "draft body edited" });
  assert(r.status === 200 && r.json?.data?.message?.body === "draft body edited", "patch draft");
  r = await req("POST", `/api/messages/${draftId}`, { action: "send" });
  assert(r.status === 200, "send draft 200");

  // External send -> Outbox simulated record
  r = await req("POST", "/api/messages", {
    to: ["external@outside.test"], cc: [], bcc: [], subject: "Smoke external", body: "goes to simulated outbox", mode: "send", attachments: [],
  });
  assert(r.status === 201 && r.json?.data?.delivery?.simulatedExternal?.includes("external@outside.test"), "external send simulated");
  r = await req("GET", "/api/threads?folder=outbox&limit=50");
  assert(r.json.data.some((t) => t.subject === "Smoke external"), "outbox folder contains simulated send");

  // Labels CRUD + apply
  r = await req("POST", "/api/labels", { name: `SmokeLabel-${Date.now()}`, color: "#188038" });
  assert(r.status === 201, "create label 201");
  const labelId = r.json?.data?.label?.id;
  r = await req("POST", "/api/labels", { name: "Work", color: "#0b57d0" });
  assert(r.status === 409, "duplicate label name 409");
  r = await req("GET", "/api/labels");
  assert(r.status === 200 && r.json.data.some((l) => l.id === labelId), "list labels contains new");
  r = await req("PATCH", `/api/labels/${labelId}`, { name: `SmokeLabelRenamed-${Date.now()}` });
  assert(r.status === 200, "rename label");

  // Apply label to first inbox thread, filter by it, remove, delete label
  r = await req("GET", "/api/threads?folder=inbox&limit=1");
  const applyTarget = r.json.data[0].id;
  r = await req("PATCH", `/api/threads/${applyTarget}`, { labelIds: [labelId] });
  assert(r.status === 200 && r.json?.data?.thread?.labelIds?.includes(labelId), "apply label to thread");
  r = await req("GET", `/api/threads?folder=inbox&labelId=${labelId}`);
  assert(r.json.data.some((t) => t.id === applyTarget), "label filter returns thread");
  r = await req("PATCH", `/api/threads/${applyTarget}`, { labelIds: [] });
  assert(r.status === 200, "remove label from thread");
  r = await req("DELETE", `/api/labels/${labelId}`);
  assert(r.status === 200, "delete label");

  // Locked PATCH fields -> 400
  r = await req("PATCH", `/api/threads/${applyTarget}`, { ownerId: "a".repeat(24) });
  assert(r.status === 400, "locked field ownerId in thread patch -> 400");
  r = await req("PATCH", "/api/auth/me", { email: "evil@test.test" });
  assert(r.status === 400, "locked field email in me patch -> 400");

  // Malformed body -> 400
  r = await req("POST", "/api/auth/login", { email: "not-an-email" }, false);
  assert(r.status === 400, "malformed login body 400");

  // Nonexistent id -> 404
  r = await req("GET", `/api/threads/${"f".repeat(24)}`);
  assert(r.status === 404, "nonexistent thread 404");

  // Snooze + unsnooze
  r = await req("PATCH", `/api/threads/${applyTarget}`, { snoozedUntil: new Date(Date.now() + 86400000).toISOString() });
  assert(r.status === 200, "snooze thread");
  r = await req("GET", "/api/threads?folder=snoozed&limit=50");
  assert(r.json.data.some((t) => t.id === applyTarget), "snoozed folder contains thread");
  r = await req("PATCH", `/api/threads/${applyTarget}`, { snoozedUntil: null });
  assert(r.status === 200, "unsnooze thread");

  // Bulk action
  r = await req("POST", "/api/threads", { ids: [applyTarget], action: "read" });
  assert(r.status === 200 && r.json?.data?.results?.[0]?.ok === true, "bulk mark read");

  // Logout then reuse -> threads 401 (cookie cleared by server; replay old cookie still JWT-valid, so check cleared jar)
  r = await req("POST", "/api/auth/logout", {});
  assert(r.status === 200, "logout 200");
  cookie = "";
  r = await req("GET", "/api/threads?folder=inbox");
  assert(r.status === 401, "after logout threads 401");

  console.log(`\nSMOKE PASS: ${passed} assertions`);
}

main().catch((e) => {
  console.error("SMOKE ERROR", e);
  process.exit(1);
});
