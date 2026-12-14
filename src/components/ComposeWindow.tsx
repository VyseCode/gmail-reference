"use client";

import { useEffect, useRef, useState } from "react";
import { api, type AttachmentInfo, type SignatureInfo } from "./api";
import { appendSignature, replaceSignature } from "@/lib/signatures";
import { IconButton, PrimaryButton } from "./ui";
import { XIcon, MinimizeIcon, ExpandIcon, PaperclipIcon, TrashIcon } from "./icons";

export interface ComposeState {
  draftId?: string;
  threadId?: string;
  to: string;
  cc: string;
  bcc: string;
  subject: string;
  body: string;
  attachments: AttachmentInfo[];
  signatures?: SignatureInfo[];
  signatureId?: string | null;
}

interface Props {
  initial: ComposeState;
  onClose: () => void;
  onSent: (info: { simulatedExternal: string[] }) => void;
  onDraftSaved: () => void;
  notify: (msg: string) => void;
}

function parseEmails(s: string): string[] {
  return s.split(/[,\s;]+/).map((x) => x.trim().toLowerCase()).filter(Boolean);
}

export function ComposeWindow({ initial, onClose, onSent, onDraftSaved, notify }: Props) {
  const [to, setTo] = useState(initial.to);
  const [cc, setCc] = useState(initial.cc);
  const [bcc, setBcc] = useState(initial.bcc);
  const [showCc, setShowCc] = useState(Boolean(initial.cc));
  const [showBcc, setShowBcc] = useState(Boolean(initial.bcc));
  const [subject, setSubject] = useState(initial.subject);
  const signatures = initial.signatures ?? [];
  const initialSig = signatures.find((s) => s.id === initial.signatureId) ?? null;
  const [signatureId, setSignatureId] = useState<string | null>(initial.signatureId ?? null);
  const [body, setBody] = useState(() => (initial.draftId ? initial.body : appendSignature(initial.body, initialSig?.body ?? "")));
  const [attachments, setAttachments] = useState<AttachmentInfo[]>(initial.attachments);
  const [draftId, setDraftId] = useState<string | undefined>(initial.draftId);
  const [minimized, setMinimized] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const dirtyRef = useRef(false);

  useEffect(() => {
    dirtyRef.current = true;
  }, [to, cc, bcc, subject, body, attachments]);

  async function saveDraft(silent = false): Promise<string | undefined> {
    try {
      if (draftId) {
        await api.patchDraft(draftId, {
          to: parseEmails(to),
          cc: parseEmails(cc),
          bcc: parseEmails(bcc),
          subject,
          body,
          attachments,
        });
        return draftId;
      }
      const res = await api.createMessage({
        to: parseEmails(to),
        cc: parseEmails(cc),
        bcc: parseEmails(bcc),
        subject,
        body,
        mode: "draft",
        threadId: initial.threadId,
        attachments,
      });
      setDraftId(res.data.message.id);
      if (!silent) notify("Draft saved");
      return res.data.message.id;
    } catch (e) {
      if (!silent) setError(e instanceof Error ? e.message : "Could not save draft");
      return draftId;
    }
  }

  async function handleSend() {
    setError(null);
    const recipients = [...parseEmails(to), ...parseEmails(cc), ...parseEmails(bcc)];
    if (recipients.length === 0) {
      setError("Add at least one recipient");
      return;
    }
    setBusy(true);
    try {
      let simulatedExternal: string[] = [];
      if (draftId) {
        await api.patchDraft(draftId, {
          to: parseEmails(to),
          cc: parseEmails(cc),
          bcc: parseEmails(bcc),
          subject,
          body,
          attachments,
        });
        const res = await api.sendDraft(draftId);
        simulatedExternal = (res.data as unknown as { delivery?: { simulatedExternal: string[] } }).delivery?.simulatedExternal ?? [];
      } else {
        const res = await api.createMessage({
          to: parseEmails(to),
          cc: parseEmails(cc),
          bcc: parseEmails(bcc),
          subject,
          body,
          mode: "send",
          threadId: initial.threadId,
          attachments,
        });
        simulatedExternal = res.data.delivery?.simulatedExternal ?? [];
      }
      onSent({ simulatedExternal });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not send");
    } finally {
      setBusy(false);
    }
  }

  async function handleClose() {
    if (dirtyRef.current && (to.trim() || subject.trim() || body.trim())) {
      await saveDraft(true);
      onDraftSaved();
    }
    onClose();
  }

  async function handleDiscard() {
    if (draftId) {
      try {
        await api.deleteMessage(draftId);
      } catch {
        /* draft may already be gone */
      }
    }
    notify("Draft discarded");
    onDraftSaved();
    onClose();
  }

  function handleSignatureChange(nextId: string | null) {
    const prev = signatures.find((s) => s.id === signatureId) ?? null;
    const next = signatures.find((s) => s.id === nextId) ?? null;
    setBody((b) => replaceSignature(b, prev?.body ?? "", next?.body ?? ""));
    setSignatureId(nextId);
  }

  function handleAttach(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    const next = files.map((f) => ({
      filename: f.name,
      sizeBytes: Math.min(f.size, 25_000_000),
      mime: f.type || "application/octet-stream",
    }));
    setAttachments((prev) => [...prev, ...next].slice(0, 10));
    e.target.value = "";
  }

  const fieldCls = "w-full border-b border-border-subtle bg-transparent px-1 py-2 text-sm text-text-primary placeholder:text-text-muted focus:border-accent focus:outline-none";

  return (
    <div
      className="no-print fixed bottom-0 right-4 z-50 flex w-[min(500px,calc(100vw-2rem))] flex-col overflow-hidden rounded-t-lg bg-white shadow-[0_8px_24px_rgba(0,0,0,0.22)]"
      role="dialog"
      aria-label="Compose message"
    >
      <div className="flex items-center justify-between bg-bg-hover px-4 py-2">
        <p className="text-sm font-medium text-text-primary">{initial.threadId ? "Reply" : "New Message"}</p>
        <div className="flex items-center">
          <IconButton label={minimized ? "Expand compose" : "Minimize compose"} onClick={() => setMinimized((m) => !m)}>
            {minimized ? <ExpandIcon size={16} /> : <MinimizeIcon size={16} />}
          </IconButton>
          <IconButton label="Close compose (saves draft)" onClick={handleClose}>
            <XIcon size={16} />
          </IconButton>
        </div>
      </div>

      {!minimized ? (
        <div className="flex flex-col px-4 pb-3">
          <div className="flex items-center gap-2">
            <label htmlFor="compose-to" className="w-10 shrink-0 text-sm text-text-secondary">To</label>
            <input id="compose-to" className={fieldCls} value={to} onChange={(e) => setTo(e.target.value)} placeholder="name@mailbox.test" />
            <div className="flex shrink-0 gap-1">
              {!showCc ? <button type="button" className="text-xs text-text-secondary hover:text-accent" onClick={() => setShowCc(true)}>Cc</button> : null}
              {!showBcc ? <button type="button" className="text-xs text-text-secondary hover:text-accent" onClick={() => setShowBcc(true)}>Bcc</button> : null}
            </div>
          </div>
          {showCc ? (
            <div className="flex items-center gap-2">
              <label htmlFor="compose-cc" className="w-10 shrink-0 text-sm text-text-secondary">Cc</label>
              <input id="compose-cc" className={fieldCls} value={cc} onChange={(e) => setCc(e.target.value)} placeholder="name@mailbox.test" />
            </div>
          ) : null}
          {showBcc ? (
            <div className="flex items-center gap-2">
              <label htmlFor="compose-bcc" className="w-10 shrink-0 text-sm text-text-secondary">Bcc</label>
              <input id="compose-bcc" className={fieldCls} value={bcc} onChange={(e) => setBcc(e.target.value)} placeholder="name@mailbox.test" />
            </div>
          ) : null}
          <input aria-label="Subject" className={fieldCls} value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="Subject" />
          <textarea
            aria-label="Message body"
            className="min-h-[160px] w-full resize-y bg-transparent px-1 py-2 text-sm text-text-primary placeholder:text-text-muted focus:outline-none"
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="Write your message… (simulated — stays in this mailbox)"
          />
          {attachments.length ? (
            <ul className="mb-2 flex flex-wrap gap-1.5">
              {attachments.map((a, i) => (
                <li key={`${a.filename}-${i}`} className="inline-flex items-center gap-1 rounded-full bg-bg-hover px-2.5 py-1 text-xs text-text-secondary">
                  {a.filename} · {(a.sizeBytes / 1024).toFixed(1)} KB
                  <button type="button" aria-label={`Remove ${a.filename}`} onClick={() => setAttachments((prev) => prev.filter((_, j) => j !== i))}>
                    <XIcon size={12} />
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
          {error ? <p role="alert" className="mb-2 rounded bg-red-50 px-2 py-1.5 text-sm text-danger">{error}</p> : null}
          <div className="flex items-center justify-between pt-1">
            <div className="flex items-center gap-1">
              <PrimaryButton onClick={handleSend} loading={busy}>Send</PrimaryButton>
              <IconButton label="Attach file (simulated metadata)" onClick={() => fileRef.current?.click()}>
                <PaperclipIcon size={18} />
              </IconButton>
              <input ref={fileRef} type="file" multiple className="hidden" onChange={handleAttach} aria-label="Attach files" />
            </div>
            <div className="flex items-center gap-1">
              {signatures.length ? (
                <label className="flex items-center gap-1 text-xs text-text-secondary">
                  <span className="sr-only">Signature</span>
                  <select
                    aria-label="Signature"
                    className="rounded-full border border-border-subtle bg-transparent px-2 py-1 text-xs focus:border-accent focus:outline-none"
                    value={signatureId ?? ""}
                    onChange={(e) => handleSignatureChange(e.target.value || null)}
                  >
                    <option value="">No signature</option>
                    {signatures.map((s) => (
                      <option key={s.id} value={s.id}>{s.name}</option>
                    ))}
                  </select>
                </label>
              ) : null}
              <IconButton label="Discard draft" onClick={handleDiscard}>
                <TrashIcon size={18} />
              </IconButton>
            </div>
          </div>
          <p className="pt-2 text-[11px] text-text-muted">Simulated delivery: local recipients get an inbox copy; external addresses land in Outbox. No real email leaves this app.</p>
        </div>
      ) : null}
    </div>
  );
}
