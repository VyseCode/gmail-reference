/**
 * Pure signature helpers shared by compose UI and tests.
 * Signatures are plain text stored on the user; compose inserts the chosen
 * signature at the end of the body and tracks it so switching replaces
 * (never duplicates) the previously inserted block.
 */

export interface SignatureInfo {
  id: string;
  name: string;
  body: string;
}

export function signatureBlock(body: string): string {
  return body.replace(/\s+$/, "");
}

/** Append a signature block to a body (no-op for empty signature). */
export function appendSignature(body: string, signatureBody: string): string {
  const sig = signatureBlock(signatureBody);
  if (!sig) return body;
  const base = body.replace(/\s+$/, "");
  return base ? `${base}\n\n--\n${sig}` : `--\n${sig}`;
}

/**
 * Replace a previously inserted signature with a new one. If the current body
 * ends with the old signature block, it is stripped first; otherwise the new
 * signature is simply appended.
 */
export function replaceSignature(body: string, previousBody: string, nextBody: string): string {
  const prev = signatureBlock(previousBody);
  let base = body;
  if (prev) {
    const marker = `--\n${prev}`;
    const idx = body.lastIndexOf(marker);
    if (idx >= 0 && body.slice(idx + marker.length).trim() === "") {
      base = body.slice(0, idx).replace(/\s+$/, "");
    }
  }
  return appendSignature(base, nextBody);
}

/** Pick the default signature for a compose context ("new" vs "reply"). */
export function pickDefaultSignature(
  signatures: SignatureInfo[],
  defaultSignatureId: string | null | undefined,
  defaultReplySignatureId: string | null | undefined,
  context: "new" | "reply"
): SignatureInfo | null {
  const wanted = context === "reply" ? defaultReplySignatureId : defaultSignatureId;
  if (!wanted) return null;
  return signatures.find((s) => s.id === wanted) ?? null;
}
