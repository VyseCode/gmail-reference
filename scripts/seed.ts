import { readFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";
// Load .env.local for standalone tsx runs (Next.js loads it automatically for the app).
for (const name of [".env.local", ".env"]) {
  const path = resolve(process.cwd(), name);
  if (!existsSync(path)) continue;
  for (const line of readFileSync(path, "utf8").split("\n")) {
    const m = line.match(/^([A-Z_]+)=(.*)$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].trim();
  }
}
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import { connectDB } from "../src/lib/db";
import { User, Label, Thread, Message, Filter } from "../src/lib/models";

function mulberry32(seed: number) {
  return function () {
    let t = (seed += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const rand = mulberry32(42);
const DEMO_PASSWORD = "Demo1234!";

const SENDERS = [
  { name: "Maya Chen", email: "maya@northwind.test" },
  { name: "Jonas Weber", email: "jonas@feldspar.test" },
  { name: "Priya Nair", email: "priya@lumenlabs.test" },
  { name: "Tomás Rivera", email: "tomas@harborline.test" },
  { name: "Aisha Bello", email: "aisha@kestrel.test" },
  { name: "Felix Grant", email: "felix@orbitpay.test" },
  { name: "Nora Lindqvist", email: "nora@fjordbooks.test" },
  { name: "Dev Patel", email: "dev@stackline.test" },
  { name: "Sofia Marino", email: "sofia@atelier.test" },
  { name: "Ken Watanabe", email: "ken@sumire.test" },
  { name: "Lena Fischer", email: "lena@klarheit.test" },
  { name: "Omar Haddad", email: "omar@desertrose.test" },
];

interface SeedThread {
  key: string;
  subject: string;
  from: number | "me";
  folder: "inbox" | "sent" | "drafts" | "trash" | "spam" | "all" | "outbox";
  read: boolean;
  starred?: boolean;
  muted?: boolean;
  snoozeDays?: number;
  labels?: string[];
  daysAgo: number;
  messages: { from: number | "me"; body: string; hoursLater?: number }[];
}

const ME = "me" as const;

const THREADS: SeedThread[] = [
  { key: "t01", subject: "Q3 planning kickoff — agenda and pre-reads", from: 0, folder: "inbox", read: false, starred: true, labels: ["work"], daysAgo: 0, messages: [{ from: 0, body: "Hi Alex,\n\nSharing the agenda for Thursday's Q3 planning kickoff. Pre-reads are linked below — please skim the capacity model before the session.\n\nAgenda:\n1. Roadmap review (30m)\n2. Capacity trade-offs (30m)\n3. Decisions & owners (15m)\n\nThanks,\nMaya" }] },
  { key: "t02", subject: "Your receipt: OrbitPay Pro annual plan", from: 5, folder: "inbox", read: true, labels: ["receipts"], daysAgo: 1, messages: [{ from: 5, body: "Thanks for your purchase.\n\nOrbitPay Pro — annual plan\nTotal charged: $118.80\nInvoice #: OP-2026-8841\n\nManage billing anytime from your account page." }] },
  { key: "t03", subject: "Re: Design review notes — onboarding flow", from: 8, folder: "inbox", read: false, labels: ["work"], daysAgo: 0, messages: [
    { from: 8, body: "Alex — attached my notes from today's design review. The empty-state copy still feels too formal; I drafted a warmer version inline." },
    { from: ME, body: "Thanks Sofia, the warmer copy is much better. Let's ship it behind the flag and measure activation.", hoursLater: 2 },
    { from: 8, body: "Agreed. I'll update the prototype tonight and share the link tomorrow morning.", hoursLater: 5 },
  ] },
  { key: "t04", subject: "Fjord Books — your order has shipped", from: 6, folder: "inbox", read: true, labels: ["receipts"], daysAgo: 2, messages: [{ from: 6, body: "Good news: your order #FB-55210 has shipped.\n\nItems:\n- The Cartographer's Daughter (hardcover)\n- Field Notes: Northern Routes\n\nEstimated delivery: Friday." }] },
  { key: "t05", subject: "Snoozed: renew passport before travel", from: 3, folder: "inbox", read: true, snoozeDays: 3, labels: ["personal"], daysAgo: 4, messages: [{ from: 3, body: "Reminder to self: passport expires in 8 months. Renew before booking the spring trip — appointments at the harbor office fill up fast." }] },
  { key: "t06", subject: "Stackline deploy window moved to Sunday 02:00", from: 7, folder: "inbox", read: false, starred: true, labels: ["work"], daysAgo: 0, messages: [{ from: 7, body: "Heads up: we've moved the deploy window to Sunday 02:00 UTC to avoid the Saturday traffic peak. Rollback plan is unchanged. Ping me if you spot anything odd in staging." }] },
  { key: "t07", subject: "Harborline ferry schedule — winter timetable", from: 3, folder: "inbox", read: true, labels: ["personal"], daysAgo: 5, messages: [{ from: 3, body: "The winter timetable is out. Weekend sailings drop to hourly, and the late ferry now leaves at 23:10 instead of 23:40." }] },
  { key: "t08", subject: "Lumen Labs — interview loop debrief", from: 2, folder: "inbox", read: false, labels: ["work"], daysAgo: 1, messages: [{ from: 2, body: "Hi Alex, thanks for joining the debrief. The panel was impressed with your systems design walkthrough. Next step is a short take-home — I'll send details tomorrow." }] },
  { key: "t09", subject: "Kestrel Studio — invoice #1042 overdue?", from: 4, folder: "inbox", read: true, labels: ["receipts"], daysAgo: 6, messages: [{ from: 4, body: "Hi Alex, a friendly nudge: invoice #1042 for the brand sprint is now 12 days past due. Could you confirm payment timing? Happy to resend the PDF if helpful." }] },
  { key: "t10", subject: "Sumire Tea Club — December tasting box", from: 9, folder: "inbox", read: true, labels: ["personal"], daysAgo: 3, messages: [{ from: 9, body: "Your December tasting box is on its way: gyokuro, hojicha, and a limited yuzu sencha. Brew notes are included in the parcel." }] },
  { key: "t11", subject: "Re: Apartment viewing — Saturday 11:00", from: 10, folder: "inbox", read: false, labels: ["personal"], daysAgo: 0, messages: [
    { from: 10, body: "Hi Alex, confirming Saturday 11:00 for the viewing at Lindenstraße 14. The landlord will be present; bring ID just in case." },
    { from: ME, body: "Perfect, see you Saturday. I'll bring ID and the pre-approval letter.", hoursLater: 1 },
  ] },
  { key: "t12", subject: "Feldspar — contract redlines returned", from: 1, folder: "inbox", read: true, starred: true, labels: ["work"], daysAgo: 2, messages: [{ from: 1, body: "Redlines attached. We accepted your liability cap and IP assignment language; two clauses remain open (termination notice period and data residency). Let's jump on a call Thursday." }] },
  { key: "t13", subject: "Desert Rose — workshop seats confirmed", from: 11, folder: "inbox", read: true, labels: ["personal"], daysAgo: 7, messages: [{ from: 11, body: "You're confirmed for the Saturday pottery workshop, 10:00–13:00. Aprons and tools provided; arrive 15 minutes early." }] },
  { key: "t14", subject: "Klarheit — design system tokens v2", from: 10, folder: "inbox", read: false, labels: ["work"], daysAgo: 1, messages: [{ from: 10, body: "Tokens v2 are ready for review: new spacing scale, semantic color roles, and density variants. Migration guide included. Would love your eyes on the dark-mode mapping." }] },
  { key: "t15", subject: "Northwind — all-hands recording and notes", from: 0, folder: "all", read: true, labels: ["work"], daysAgo: 9, messages: [{ from: 0, body: "Recording and notes from yesterday's all-hands are linked here. Highlights: two new hires join in January, and the Lisbon offsite is confirmed for May." }] },
  { key: "t16", subject: "Atelier Marino — portfolio feedback", from: 8, folder: "inbox", read: true, labels: ["personal"], daysAgo: 8, messages: [{ from: 8, body: "Your portfolio case studies read beautifully. One suggestion: lead with outcomes, then process. I marked two spots where the metrics could move above the fold." }] },
  { key: "t17", subject: "OrbitPay — unusual sign-in alert (simulated)", from: 5, folder: "spam", read: false, daysAgo: 1, messages: [{ from: 5, body: "We noticed a sign-in from a new device. If this wasn't you, secure your account immediately. (Simulated spam example — do not act on this.)" }] },
  { key: "t18", subject: "You won a prize!!! Claim now", from: 4, folder: "spam", read: false, daysAgo: 2, messages: [{ from: 4, body: "Congratulations! You have been selected to receive an amazing prize. Click immediately to claim. (Simulated spam example.)" }] },
  { key: "t19", subject: "Re: Lisbon offsite logistics", from: 2, folder: "inbox", read: true, muted: true, labels: ["work"], daysAgo: 3, messages: [
    { from: 2, body: "Hotel block is held until Friday. Flights: book the morning TAP option if you can — lands 10:40, plenty of time before the welcome lunch." },
    { from: ME, body: "Booked the 07:15. See you at the hotel desk.", hoursLater: 3 },
    { from: 2, body: "Great. Adding you to the airport transfer list.", hoursLater: 6 },
  ] },
  { key: "t20", subject: "Fjord Books — reading list for winter", from: 6, folder: "inbox", read: true, snoozeDays: 6, labels: ["personal"], daysAgo: 5, messages: [{ from: 6, body: "Your winter reading list: three novels, one essay collection, and the annotated atlas you asked about. Snoozing this until the holidays." }] },
  { key: "t21", subject: "Sent: Introduction — Alex to Feldspar team", from: ME, folder: "sent", read: true, labels: ["work"], daysAgo: 4, messages: [{ from: ME, body: "Hi team — quick intro from my side. I'll be leading the integration workstream through Q1. First milestone: data mapping review next Tuesday." }] },
  { key: "t22", subject: "Sent: Re: Design review notes", from: ME, folder: "sent", read: true, daysAgo: 6, messages: [{ from: ME, body: "Sofia — thanks for the notes. I've folded your copy suggestions into the spec and linked the updated prototype." }] },
  { key: "t23", subject: "Draft: Thank-you note to Maya", from: ME, folder: "drafts", read: true, daysAgo: 1, messages: [{ from: ME, body: "Hi Maya,\n\nThank you for the introduction to the Feldspar team — the conversation went really well. I'd love to return the favor.\n\nBest,\nAlex" }] },
  { key: "t24", subject: "Draft: Q1 goals (rough)", from: ME, folder: "drafts", read: true, daysAgo: 2, messages: [{ from: ME, body: "Q1 goals draft:\n- Ship onboarding v2\n- Cut activation drop-off by 10%\n- Mentor one junior designer\n\n(TODO: add metrics.)" }] },
  { key: "t25", subject: "Trashed: Old newsletter digest", from: 7, folder: "trash", read: true, daysAgo: 12, messages: [{ from: 7, body: "Weekly digest — build numbers, incident summaries, and the usual links. (Trashed example; restore or delete forever from Trash.)" }] },
  { key: "t26", subject: "Trashed: Duplicate calendar invite", from: 1, folder: "trash", read: true, daysAgo: 15, messages: [{ from: 1, body: "Duplicate invite for the same planning session. (Trashed example.)" }] },
  { key: "t27", subject: "Northwind — benefits enrollment window opens", from: 0, folder: "inbox", read: false, labels: ["work"], daysAgo: 0, messages: [{ from: 0, body: "Benefits enrollment opens Monday and runs for two weeks. Changes take effect January 1. HR will host two Q&A sessions next week." }] },
  { key: "t28", subject: "Harborline — lost & found: blue scarf", from: 3, folder: "inbox", read: true, labels: ["personal"], daysAgo: 10, messages: [{ from: 3, body: "A blue scarf was left on the 08:40 sailing. It's at the pier office lost & found — describe it at the desk to claim." }] },
  { key: "t29", subject: "Stackline — postmortem: Tuesday latency spike", from: 7, folder: "inbox", read: true, starred: true, labels: ["work"], daysAgo: 3, messages: [{ from: 7, body: "Postmortem attached. Root cause: a misconfigured cache TTL after the deploy. Mitigations shipped; follow-ups tracked in the incident doc." }] },
  { key: "t30", subject: "Lumen Labs — research participant invite", from: 2, folder: "inbox", read: false, labels: ["work"], daysAgo: 1, messages: [{ from: 2, body: "We're recruiting participants for a 45-minute study on collaborative planning tools next week. $60 honorarium. Interested?" }] },
  { key: "t31", subject: "Kestrel — brand sprint retrospective", from: 4, folder: "all", read: true, labels: ["work"], daysAgo: 11, messages: [{ from: 4, body: "Retro notes from the brand sprint: what worked (daily crits), what didn't (scope creep on day two), and three actions for next time." }] },
  { key: "t32", subject: "Sumire — new harvest announcement", from: 9, folder: "inbox", read: true, labels: ["personal"], daysAgo: 4, messages: [{ from: 9, body: "First-flush harvests have landed. This year's gyokuro is notably sweeter — early tasting notes inside." }] },
  { key: "t33", subject: "Klarheit — accessibility audit results", from: 10, folder: "inbox", read: false, labels: ["work"], daysAgo: 0, messages: [{ from: 10, body: "Audit results: 3 critical, 7 moderate issues. Focus order in the settings panel and contrast on muted text are the top fixes. Full report attached." }] },
  { key: "t34", subject: "Desert Rose — spring workshop calendar", from: 11, folder: "inbox", read: true, labels: ["personal"], daysAgo: 6, messages: [{ from: 11, body: "Spring calendar is live: glazing intensives, wheel-throwing basics, and a new evening studio session on Thursdays." }] },
  { key: "t35", subject: "Feldspar — security review scheduling", from: 1, folder: "inbox", read: true, labels: ["work"], daysAgo: 2, messages: [{ from: 1, body: "Proposing Tuesday 10:00 or Thursday 14:00 for the security review. Agenda: SSO rollout, audit logging, and vendor access." }] },
  { key: "t36", subject: "OrbitPay — statement ready", from: 5, folder: "inbox", read: true, labels: ["receipts"], daysAgo: 8, messages: [{ from: 5, body: "Your November statement is ready. Balance, transactions, and downloadable CSV are in your account." }] },
  { key: "t37", subject: "Northwind — welcome aboard, new joiners", from: 0, folder: "inbox", read: true, labels: ["work"], daysAgo: 13, messages: [{ from: 0, body: "Please welcome our newest joiners: two engineers, a designer, and our first data analyst. Intro coffees are encouraged this week." }] },
  { key: "t38", subject: "Atelier — studio visit photos", from: 8, folder: "all", read: true, labels: ["personal"], daysAgo: 14, messages: [{ from: 8, body: "Photos from Saturday's studio visit are shared here. The north-light room photographs beautifully — we should shoot the portfolio refresh there." }] },
  { key: "t39", subject: "Re: Q3 planning kickoff — pre-reads", from: 0, folder: "inbox", read: false, labels: ["work"], daysAgo: 0, messages: [
    { from: 0, body: "Adding the capacity model pre-read here so it's in one thread. Key question for Thursday: do we staff the platform workstream or defer it?" },
    { from: ME, body: "Read it — my take: defer platform to Q4 and protect the onboarding milestone. Happy to defend that on Thursday.", hoursLater: 4 },
  ] },
  { key: "t40", subject: "Fjord Books — signed editions restock", from: 6, folder: "inbox", read: true, labels: ["receipts"], daysAgo: 9, messages: [{ from: 6, body: "Signed editions are back in stock, including the atlas you asked about. Members get early access until Friday." }] },
];

const LABEL_DEFS = [
  { key: "work", name: "Work", color: "#0b57d0" },
  { key: "personal", name: "Personal", color: "#188038" },
  { key: "receipts", name: "Receipts", color: "#e37400" },
];

async function main() {
  const uri = process.env.MONGODB_URI ?? "mongodb://127.0.0.1:27017/gmail_ref";
  const dbName = new URL(uri).pathname.replace("/", "");
  if (!dbName.endsWith("_ref")) throw new Error(`Refusing to seed unexpected database: ${dbName}`);
  if (process.env.NODE_ENV === "production") throw new Error("Refusing to seed in production");

  await connectDB();
  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 12);

  // Demo user (idempotent upsert by seedKey)
  await User.updateOne(
    { seedKey: "demo-user" },
    { $setOnInsert: { email: "demo@mailbox.test", name: "Alex Rivera", passwordHash, avatarColor: "#0b57d0", density: "comfortable", seedKey: "demo-user" } },
    { upsert: true }
  );
  const demo = await User.findOne({ seedKey: "demo-user" }).lean();
  if (!demo) throw new Error("Demo user missing after upsert");
  const demoId = demo._id;

  // Second local user so sends can deliver locally
  await User.updateOne(
    { seedKey: "maya-user" },
    { $setOnInsert: { email: "maya@northwind.test", name: "Maya Chen", passwordHash, avatarColor: "#9334e6", seedKey: "maya-user" } },
    { upsert: true }
  );

  // Labels
  const labelIds = new Map<string, mongoose.Types.ObjectId>();
  for (const def of LABEL_DEFS) {
    await Label.updateOne(
      { seedKey: `label-${def.key}` },
      { $setOnInsert: { ownerId: demoId, name: def.name, color: def.color, seedKey: `label-${def.key}` } },
      { upsert: true }
    );
    const doc = await Label.findOne({ seedKey: `label-${def.key}` }).lean();
    if (doc) labelIds.set(def.key, doc._id as mongoose.Types.ObjectId);
  }

  const now = Date.now();

  for (const spec of THREADS) {
    const threadSeedKey = `thread-${spec.key}`;
    const existingThread = await Thread.findOne({ seedKey: threadSeedKey }).lean();
    if (existingThread) {
      continue;
    }
    const baseTime = new Date(now - spec.daysAgo * 86400000 - Math.floor(rand() * 3600000));
    const first = spec.messages[0];
    const fromSender = first.from === "me" ? null : SENDERS[first.from as number];
    const fromEmail = first.from === "me" ? "demo@mailbox.test" : fromSender!.email;
    const fromName = first.from === "me" ? "Alex Rivera" : fromSender!.name;
    const participants = [...new Set([fromEmail, "demo@mailbox.test", ...spec.messages.map((m) => (m.from === "me" ? "demo@mailbox.test" : SENDERS[m.from as number].email))])];

    const thread = await Thread.create({
      ownerId: demoId,
      subject: spec.subject,
      participants,
      folder: spec.folder,
      prevFolder: "inbox",
      isRead: spec.read,
      isStarred: spec.starred ?? false,
      isMuted: spec.muted ?? false,
      snoozedUntil: spec.snoozeDays ? new Date(now + spec.snoozeDays * 86400000) : null,
      labelIds: (spec.labels ?? []).map((k) => labelIds.get(k)).filter((x): x is mongoose.Types.ObjectId => Boolean(x)),
      lastMessageAt: baseTime,
      lastFromName: fromName,
      lastFromEmail: fromEmail,
      snippet: spec.messages[spec.messages.length - 1].body.replace(/\s+/g, " ").trim().slice(0, 160),
      messageCount: spec.messages.length,
      seedKey: threadSeedKey,
    });

    let cursor = baseTime.getTime();
    for (let i = 0; i < spec.messages.length; i++) {
      const m = spec.messages[i];
      if (i > 0) cursor += (m.hoursLater ?? 2) * 3600000;
      const sender = m.from === "me" ? { name: "Alex Rivera", email: "demo@mailbox.test" } : SENDERS[m.from as number];
      const kind = spec.folder === "drafts" ? "draft" : spec.folder === "sent" ? "sent" : spec.folder === "spam" ? "inbox" : spec.folder === "trash" ? "inbox" : "inbox";
      await Message.updateOne(
        { seedKey: `msg-${spec.key}-${i}` },
        {
          $setOnInsert: {
            threadId: thread._id,
            ownerId: demoId,
            fromEmail: sender.email,
            fromName: sender.name,
            toEmails: m.from === "me" ? [fromEmail === "demo@mailbox.test" ? "maya@northwind.test" : fromEmail] : ["demo@mailbox.test"],
            ccEmails: [],
            bccEmails: [],
            subject: spec.subject,
            body: m.body,
            kind,
            attachments: [],
            seedKey: `msg-${spec.key}-${i}`,
            createdAt: new Date(cursor),
          },
        },
        { upsert: true }
      );
    }
    // Keep lastMessageAt aligned with final message time
    await Thread.updateOne({ _id: thread._id }, { $set: { lastMessageAt: new Date(cursor) } });
  }

  // Example filter for the demo user: mail from Maya gets the Work label + a star.
  const workLabelId = labelIds.get("work");
  if (workLabelId) {
    await Filter.updateOne(
      { seedKey: "filter-maya-work" },
      {
        $setOnInsert: {
          ownerId: demoId,
          criteria: { from: "maya@northwind.test", to: "", subject: "", hasWords: "", hasAttachment: false },
          actions: { skipInbox: false, applyLabelIds: [workLabelId], star: true, markRead: false, mute: false, moveToSpam: false, neverSpam: false },
          enabled: true,
          seedKey: "filter-maya-work",
        },
      },
      { upsert: true }
    );
  }

  const [users, labels, threadsTotal, messagesTotal, filtersTotal] = await Promise.all([
    User.countDocuments({}),
    Label.countDocuments({ ownerId: demoId }),
    Thread.countDocuments({ ownerId: demoId }),
    Message.countDocuments({ ownerId: demoId }),
    Filter.countDocuments({ ownerId: demoId }),
  ]);

  console.log("Seed complete (idempotent upsert by seedKey):");
  console.log(`  users (all):        ${users}`);
  console.log(`  labels (demo):      ${labels}`);
  console.log(`  threads (demo):     ${threadsTotal}`);
  console.log(`  messages (demo):    ${messagesTotal}`);
  console.log(`  filters (demo):     ${filtersTotal}`);
  console.log(`  demo account:       demo@mailbox.test / ${DEMO_PASSWORD}`);
  console.log(`  second local user:  maya@northwind.test / ${DEMO_PASSWORD}`);
  await mongoose.disconnect();
}

main().catch(async (e) => {
  console.error(e);
  await mongoose.disconnect().catch(() => undefined);
  process.exit(1);
});
