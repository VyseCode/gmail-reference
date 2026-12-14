import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { patchMeSchema, signatureSchema } from "../../src/lib/schemas";
import { appendSignature, replaceSignature, pickDefaultSignature } from "../../src/lib/signatures";

describe("signatureSchema", () => {
  it("accepts a valid signature", () => {
    const v = signatureSchema.parse({ id: "sig-1", name: "Work", body: "Best,\nAlex" });
    assert.equal(v.name, "Work");
  });
  it("rejects empty name/id and overlong body", () => {
    assert.throws(() => signatureSchema.parse({ id: "", name: "Work", body: "x" }));
    assert.throws(() => signatureSchema.parse({ id: "s1", name: "", body: "x" }));
    assert.throws(() => signatureSchema.parse({ id: "s1", name: "Work", body: "x".repeat(2001) }));
  });
  it("rejects unknown fields", () => {
    assert.throws(() => signatureSchema.parse({ id: "s1", name: "Work", body: "x", html: "<b>x</b>" }));
  });
});

describe("patchMeSchema signatures", () => {
  const sigs = [
    { id: "s1", name: "Work", body: "Best,\nAlex" },
    { id: "s2", name: "Casual", body: "Cheers,\nAlex" },
  ];
  it("accepts signatures with valid defaults", () => {
    const v = patchMeSchema.parse({ signatures: sigs, defaultSignatureId: "s1", defaultReplySignatureId: "s2" });
    assert.equal(v.signatures?.length, 2);
    assert.equal(v.defaultReplySignatureId, "s2");
  });
  it("rejects more than 3 signatures", () => {
    const four = [...sigs, { id: "s3", name: "A", body: "x" }, { id: "s4", name: "B", body: "y" }];
    assert.throws(() => patchMeSchema.parse({ signatures: four }));
  });
  it("rejects duplicate signature ids", () => {
    assert.throws(() => patchMeSchema.parse({ signatures: [sigs[0], sigs[0]] }));
  });
  it("rejects defaults referencing unknown ids", () => {
    assert.throws(() => patchMeSchema.parse({ signatures: sigs, defaultSignatureId: "nope" }));
    assert.throws(() => patchMeSchema.parse({ signatures: sigs, defaultReplySignatureId: "nope" }));
  });
  it("accepts null defaults (none)", () => {
    const v = patchMeSchema.parse({ signatures: sigs, defaultSignatureId: null, defaultReplySignatureId: null });
    assert.equal(v.defaultSignatureId, null);
  });
});

describe("appendSignature / replaceSignature", () => {
  it("appends with -- separator", () => {
    assert.equal(appendSignature("Hello", "Best,\nAlex"), "Hello\n\n--\nBest,\nAlex");
  });
  it("empty signature is a no-op", () => {
    assert.equal(appendSignature("Hello", ""), "Hello");
    assert.equal(appendSignature("Hello", "   "), "Hello");
  });
  it("empty body gets just the signature", () => {
    assert.equal(appendSignature("", "Best,\nAlex"), "--\nBest,\nAlex");
  });
  it("replace swaps the previous signature without duplicating", () => {
    const withOld = appendSignature("Hello", "Best,\nAlex");
    const swapped = replaceSignature(withOld, "Best,\nAlex", "Cheers,\nAlex");
    assert.equal(swapped, "Hello\n\n--\nCheers,\nAlex");
    assert.equal(swapped.split("Cheers").length - 1, 1);
  });
  it("replace with empty removes the signature", () => {
    const withOld = appendSignature("Hello", "Best,\nAlex");
    assert.equal(replaceSignature(withOld, "Best,\nAlex", ""), "Hello");
  });
  it("replace appends when previous signature is not at the end", () => {
    const body = "Hello\n\n--\nBest,\nAlex\n\nP.S. edited below";
    const out = replaceSignature(body, "Best,\nAlex", "Cheers,\nAlex");
    assert.ok(out.endsWith("--\nCheers,\nAlex"));
  });
});

describe("pickDefaultSignature", () => {
  const sigs = [
    { id: "s1", name: "Work", body: "Best" },
    { id: "s2", name: "Casual", body: "Cheers" },
  ];
  it("picks new-mail default for new context", () => {
    assert.equal(pickDefaultSignature(sigs, "s1", "s2", "new")?.id, "s1");
  });
  it("picks reply default for reply context", () => {
    assert.equal(pickDefaultSignature(sigs, "s1", "s2", "reply")?.id, "s2");
  });
  it("returns null when no default set or id unknown", () => {
    assert.equal(pickDefaultSignature(sigs, null, null, "new"), null);
    assert.equal(pickDefaultSignature(sigs, "gone", null, "new"), null);
    assert.equal(pickDefaultSignature([], "s1", null, "new"), null);
  });
});
