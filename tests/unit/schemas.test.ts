import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  registerSchema, loginSchema, patchMeSchema, createLabelSchema, patchLabelSchema,
  createMessageSchema, patchThreadSchema, bulkThreadSchema, patchMessageSchema,
} from "../../src/lib/schemas";
import { parseSearch } from "../../src/lib/services/thread-service";
import { encodeCursor, decodeCursor, escapeRegex, clampLimit } from "../../src/lib/pagination";
import { avatarColorFor } from "../../src/lib/services/auth-service";

describe("registerSchema", () => {
  it("accepts valid payload and lowercases email", () => {
    const v = registerSchema.parse({ name: "Alex Rivera", email: "Alex@Test.TEST", password: "Demo1234!" });
    assert.equal(v.email, "alex@test.test");
  });
  it("rejects weak password", () => {
    assert.throws(() => registerSchema.parse({ name: "A", email: "a@b.test", password: "short" }));
  });
  it("rejects unknown fields (strict)", () => {
    assert.throws(() => registerSchema.parse({ name: "A", email: "a@b.test", password: "Demo1234!", role: "admin" }));
  });
  it("rejects invalid email", () => {
    assert.throws(() => registerSchema.parse({ name: "A", email: "not-an-email", password: "Demo1234!" }));
  });
});

describe("loginSchema", () => {
  it("accepts valid", () => {
    assert.equal(loginSchema.parse({ email: "a@b.test", password: "x" }).email, "a@b.test");
  });
  it("rejects unknown fields", () => {
    assert.throws(() => loginSchema.parse({ email: "a@b.test", password: "x", userId: "1" }));
  });
});

describe("patchMeSchema locks identity fields", () => {
  it("rejects email/id/role changes", () => {
    assert.throws(() => patchMeSchema.parse({ email: "evil@test.test" }));
    assert.throws(() => patchMeSchema.parse({ id: "abc" }));
    assert.throws(() => patchMeSchema.parse({ role: "admin" }));
  });
  it("rejects empty patch", () => {
    assert.throws(() => patchMeSchema.parse({}));
  });
  it("accepts density + vacation", () => {
    const v = patchMeSchema.parse({ density: "compact", vacationEnabled: true });
    assert.equal(v.density, "compact");
  });
  it("rejects bad density enum", () => {
    assert.throws(() => patchMeSchema.parse({ density: "cozy" }));
  });
});

describe("label schemas", () => {
  it("create defaults color", () => {
    assert.equal(createLabelSchema.parse({ name: "Work" }).color, "#0b57d0");
  });
  it("patch rejects empty", () => {
    assert.throws(() => patchLabelSchema.parse({}));
  });
  it("patch rejects ownerId", () => {
    assert.throws(() => patchLabelSchema.parse({ ownerId: "x" }));
  });
});

describe("createMessageSchema", () => {
  it("send requires a recipient", () => {
    assert.throws(() => createMessageSchema.parse({ to: [], mode: "send" }));
  });
  it("draft allows no recipient", () => {
    const v = createMessageSchema.parse({ to: [], mode: "draft", body: "hi" });
    assert.equal(v.mode, "draft");
  });
  it("rejects invalid recipient email", () => {
    assert.throws(() => createMessageSchema.parse({ to: ["nope"], mode: "send" }));
  });
  it("rejects unknown fields", () => {
    assert.throws(() => createMessageSchema.parse({ to: ["a@b.test"], mode: "send", fromEmail: "spoof@test.test" }));
  });
});

describe("patchThreadSchema", () => {
  it("rejects empty patch", () => {
    assert.throws(() => patchThreadSchema.parse({}));
  });
  it("rejects ownerId/subject locks", () => {
    assert.throws(() => patchThreadSchema.parse({ ownerId: "x" }));
    assert.throws(() => patchThreadSchema.parse({ subject: "hijack" }));
  });
  it("accepts folder + snooze", () => {
    const v = patchThreadSchema.parse({ folder: "trash", snoozedUntil: new Date().toISOString() });
    assert.equal(v.folder, "trash");
  });
});

describe("bulkThreadSchema", () => {
  it("rejects empty ids", () => {
    assert.throws(() => bulkThreadSchema.parse({ ids: [], action: "archive" }));
  });
  it("rejects unknown action", () => {
    assert.throws(() => bulkThreadSchema.parse({ ids: ["a".repeat(24)], action: "explode" }));
  });
});

describe("patchMessageSchema", () => {
  it("rejects empty", () => {
    assert.throws(() => patchMessageSchema.parse({}));
  });
});

describe("parseSearch", () => {
  it("parses from: operator", () => {
    assert.deepEqual(parseSearch("from:maya budget"), { from: "maya", text: "budget" });
  });
  it("parses subject: and is:unread", () => {
    const r = parseSearch("subject:receipt is:unread");
    assert.equal(r.subject, "receipt");
    assert.equal(r.isUnread, true);
  });
  it("parses in:inbox", () => {
    assert.equal(parseSearch("in:spam hello").inFolder, "spam");
  });
  it("plain text passes through", () => {
    assert.deepEqual(parseSearch("hello world"), { text: "hello world" });
  });
});

describe("pagination helpers", () => {
  it("cursor round-trips", () => {
    const c = encodeCursor({ lastAt: "2026-01-01T00:00:00.000Z", id: "abc123" });
    assert.deepEqual(decodeCursor(c), { lastAt: "2026-01-01T00:00:00.000Z", id: "abc123" });
  });
  it("tampered cursor rejected", () => {
    assert.equal(decodeCursor("!!!not-base64!!!"), null);
    assert.equal(decodeCursor(Buffer.from('{"x":1}').toString("base64url")), null);
  });
  it("escapeRegex neutralizes .*", () => {
    assert.equal(escapeRegex(".*"), "\\.\\*");
    assert.equal(new RegExp(escapeRegex(".*")).test("anything"), false);
  });
  it("clampLimit bounds 1..100", () => {
    assert.equal(clampLimit("500"), 100);
    assert.equal(clampLimit("0"), 1);
    assert.equal(clampLimit("abc"), 25);
    assert.equal(clampLimit("10"), 10);
  });
});

describe("avatarColorFor", () => {
  it("is deterministic", () => {
    assert.equal(avatarColorFor("demo@mailbox.test"), avatarColorFor("demo@mailbox.test"));
    assert.match(avatarColorFor("demo@mailbox.test"), /^#[0-9a-f]{6}$/);
  });
});
