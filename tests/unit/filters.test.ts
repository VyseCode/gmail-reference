import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { createFilterSchema, patchFilterSchema } from "../../src/lib/schemas";
import { matchesCriteria, applyActionsToState, type FilterActions } from "../../src/lib/services/filter-service";

const baseMail = {
  fromEmail: "maya@northwind.test",
  toEmails: ["demo@mailbox.test"],
  ccEmails: [],
  subject: "Q3 planning kickoff",
  body: "Please review the invoice attached.",
  hasAttachment: true,
};

const noActions: FilterActions = {
  skipInbox: false,
  applyLabelIds: [],
  star: false,
  markRead: false,
  mute: false,
  moveToSpam: false,
  neverSpam: false,
};

describe("matchesCriteria", () => {
  it("matches from substring case-insensitively", () => {
    assert.equal(matchesCriteria({ from: "MAYA@Northwind", to: "", subject: "", hasWords: "", hasAttachment: false }, baseMail), true);
    assert.equal(matchesCriteria({ from: "jonas@", to: "", subject: "", hasWords: "", hasAttachment: false }, baseMail), false);
  });
  it("matches to against to+cc recipients", () => {
    assert.equal(matchesCriteria({ from: "", to: "demo@mailbox", subject: "", hasWords: "", hasAttachment: false }, baseMail), true);
    assert.equal(matchesCriteria({ from: "", to: "someone@else.test", subject: "", hasWords: "", hasAttachment: false }, baseMail), false);
  });
  it("matches subject and hasWords (subject+body)", () => {
    assert.equal(matchesCriteria({ from: "", to: "", subject: "planning", hasWords: "", hasAttachment: false }, baseMail), true);
    assert.equal(matchesCriteria({ from: "", to: "", subject: "", hasWords: "invoice", hasAttachment: false }, baseMail), true);
    assert.equal(matchesCriteria({ from: "", to: "", subject: "", hasWords: "missing", hasAttachment: false }, baseMail), false);
  });
  it("hasAttachment criterion requires an attachment", () => {
    assert.equal(matchesCriteria({ from: "", to: "", subject: "", hasWords: "", hasAttachment: true }, baseMail), true);
    assert.equal(matchesCriteria({ from: "", to: "", subject: "", hasWords: "", hasAttachment: true }, { ...baseMail, hasAttachment: false }), false);
  });
  it("AND semantics: one failing criterion fails the match", () => {
    assert.equal(matchesCriteria({ from: "maya@", to: "", subject: "nope", hasWords: "", hasAttachment: false }, baseMail), false);
  });
  it("escapes regex metacharacters in criteria", () => {
    assert.equal(matchesCriteria({ from: ".*", to: "", subject: "", hasWords: "", hasAttachment: false }, baseMail), false);
    assert.equal(matchesCriteria({ from: "", to: "", subject: "", hasWords: "a+b", hasAttachment: false }, { ...baseMail, body: "a+b=c" }), true);
  });
});

describe("applyActionsToState", () => {
  const inbox = { folder: "inbox", isRead: false, isStarred: false, isMuted: false, labelIds: [] as string[] };

  it("applies label + star + read + mute", () => {
    const next = applyActionsToState(inbox, { ...noActions, applyLabelIds: ["l1"], star: true, markRead: true, mute: true });
    assert.deepEqual(next.labelIds, ["l1"]);
    assert.equal(next.isStarred, true);
    assert.equal(next.isRead, true);
    assert.equal(next.isMuted, true);
    assert.equal(next.folder, "inbox");
  });
  it("skipInbox archives to All Mail", () => {
    assert.equal(applyActionsToState(inbox, { ...noActions, skipInbox: true }).folder, "all");
  });
  it("moveToSpam wins over skipInbox", () => {
    assert.equal(applyActionsToState(inbox, { ...noActions, skipInbox: true, moveToSpam: true }).folder, "spam");
  });
  it("neverSpam blocks the spam move", () => {
    assert.equal(applyActionsToState(inbox, { ...noActions, moveToSpam: true, neverSpam: true }).folder, "inbox");
  });
  it("labels union without duplicates and input is not mutated", () => {
    const state = { ...inbox, labelIds: ["l1"] };
    const next = applyActionsToState(state, { ...noActions, applyLabelIds: ["l1", "l2"] });
    assert.deepEqual(next.labelIds, ["l1", "l2"]);
    assert.deepEqual(state.labelIds, ["l1"]);
  });
});

describe("filter schemas", () => {
  it("create requires at least one criterion and one action", () => {
    assert.throws(() =>
      createFilterSchema.parse({ criteria: { from: "", to: "", subject: "", hasWords: "", hasAttachment: false }, actions: noActions })
    );
    assert.throws(() =>
      createFilterSchema.parse({ criteria: { from: "maya@", to: "", subject: "", hasWords: "", hasAttachment: false }, actions: noActions })
    );
  });
  it("create accepts a valid filter and defaults enabled", () => {
    const v = createFilterSchema.parse({
      criteria: { from: "maya@northwind.test", to: "", subject: "", hasWords: "", hasAttachment: false },
      actions: { ...noActions, star: true },
    });
    assert.equal(v.enabled, true);
    assert.equal(v.actions.star, true);
  });
  it("rejects unknown fields and ownerId injection", () => {
    assert.throws(() =>
      createFilterSchema.parse({
        criteria: { from: "maya@", to: "", subject: "", hasWords: "", hasAttachment: false },
        actions: { ...noActions, star: true },
        ownerId: "x",
      })
    );
    assert.throws(() =>
      createFilterSchema.parse({
        criteria: { from: "maya@", to: "", subject: "", hasWords: "", hasAttachment: false, regex: ".*" },
        actions: { ...noActions, star: true },
      })
    );
  });
  it("patch rejects empty and accepts partial criteria/actions", () => {
    assert.throws(() => patchFilterSchema.parse({}));
    const v = patchFilterSchema.parse({ enabled: false, actions: { star: true } });
    assert.equal(v.enabled, false);
    assert.equal(v.actions?.star, true);
  });
});
