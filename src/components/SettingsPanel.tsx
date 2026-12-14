"use client";

import { useState } from "react";
import type { ApiUser, SignatureInfo } from "./api";
import { IconButton, PrimaryButton, Avatar } from "./ui";
import { XIcon } from "./icons";

interface Props {
  user: ApiUser;
  onClose: () => void;
  onSave: (patch: Record<string, unknown>) => Promise<void>;
  notify: (msg: string) => void;
}

const AVATAR_COLORS = ["#0b57d0", "#9334e6", "#d93025", "#188038", "#e37400", "#12a5af", "#b06000", "#a50e0e"];

export function SettingsPanel({ user, onClose, onSave, notify }: Props) {
  const [name, setName] = useState(user.name);
  const [avatarColor, setAvatarColor] = useState(user.avatarColor);
  const [density, setDensity] = useState<"comfortable" | "compact">(user.density);
  const [vacationEnabled, setVacationEnabled] = useState(user.vacationEnabled);
  const [vacationSubject, setVacationSubject] = useState(user.vacationSubject);
  const [vacationMessage, setVacationMessage] = useState(user.vacationMessage);
  const [signatures, setSignatures] = useState<SignatureInfo[]>(user.signatures ?? []);
  const [defaultSignatureId, setDefaultSignatureId] = useState<string | null>(user.defaultSignatureId ?? null);
  const [defaultReplySignatureId, setDefaultReplySignatureId] = useState<string | null>(user.defaultReplySignatureId ?? null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function addSignature() {
    if (signatures.length >= 3) return;
    const id = `sig-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
    setSignatures((prev) => [...prev, { id, name: `Signature ${prev.length + 1}`, body: "" }]);
  }

  function updateSignature(id: string, patch: Partial<SignatureInfo>) {
    setSignatures((prev) => prev.map((s) => (s.id === id ? { ...s, ...patch } : s)));
  }

  function removeSignature(id: string) {
    setSignatures((prev) => prev.filter((s) => s.id !== id));
    if (defaultSignatureId === id) setDefaultSignatureId(null);
    if (defaultReplySignatureId === id) setDefaultReplySignatureId(null);
  }

  async function save() {
    setError(null);
    setBusy(true);
    try {
      await onSave({
        name: name.trim(),
        avatarColor,
        density,
        vacationEnabled,
        vacationSubject: vacationSubject.trim(),
        vacationMessage: vacationMessage.trim(),
        signatures: signatures.map((s) => ({ id: s.id, name: s.name.trim() || "Signature", body: s.body })),
        defaultSignatureId,
        defaultReplySignatureId,
      });
      notify("Settings saved");
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save settings");
    } finally {
      setBusy(false);
    }
  }

  const inputCls = "w-full rounded-lg border border-border-subtle px-3 py-2 text-sm focus:border-accent focus:outline-none";

  return (
    <div className="no-print fixed inset-y-0 right-0 z-40 flex w-[min(360px,100vw)] flex-col bg-white shadow-[-4px_0_16px_rgba(0,0,0,0.15)]" role="dialog" aria-label="Settings">
      <div className="flex items-center justify-between border-b border-border-subtle px-4 py-3">
        <h2 className="text-base font-medium">Quick settings</h2>
        <IconButton label="Close settings" onClick={onClose}><XIcon size={18} /></IconButton>
      </div>

      <div className="flex-1 overflow-y-auto px-4 py-4">
        <section aria-labelledby="settings-profile" className="mb-6">
          <h3 id="settings-profile" className="mb-3 text-sm font-semibold text-text-primary">Profile</h3>
          <div className="mb-3 flex items-center gap-3">
            <Avatar name={name || user.name} email={user.email} size={48} color={avatarColor} />
            <div>
              <p className="text-sm font-medium">{name || user.name}</p>
              <p className="text-xs text-text-muted">{user.email}</p>
            </div>
          </div>
          <label htmlFor="settings-name" className="mb-1 block text-xs font-medium text-text-secondary">Display name</label>
          <input id="settings-name" className={inputCls} value={name} onChange={(e) => setName(e.target.value)} />
          <p className="mb-1 mt-3 text-xs font-medium text-text-secondary">Avatar color</p>
          <div className="flex gap-1.5" role="radiogroup" aria-label="Avatar color">
            {AVATAR_COLORS.map((c) => (
              <button
                key={c}
                type="button"
                role="radio"
                aria-checked={avatarColor === c}
                aria-label={`Avatar color ${c}`}
                className="h-7 w-7 rounded-full"
                style={{ background: c, outline: avatarColor === c ? "2px solid #1f1f1f" : "none", outlineOffset: 2 }}
                onClick={() => setAvatarColor(c)}
              />
            ))}
          </div>
        </section>

        <section aria-labelledby="settings-density" className="mb-6">
          <h3 id="settings-density" className="mb-2 text-sm font-semibold text-text-primary">Display density</h3>
          <div className="flex flex-col gap-1.5" role="radiogroup" aria-label="Display density">
            {(["comfortable", "compact"] as const).map((d) => (
              <label key={d} className="flex cursor-pointer items-center gap-2 rounded-lg border border-border-subtle px-3 py-2 text-sm hover:bg-bg-hover">
                <input type="radio" name="density" className="accent-[#0b57d0]" checked={density === d} onChange={() => setDensity(d)} />
                <span className="capitalize">{d}</span>
                <span className="text-xs text-text-muted">{d === "comfortable" ? "Roomier rows (40px)" : "Tighter rows (32px)"}</span>
              </label>
            ))}
          </div>
        </section>

        <section aria-labelledby="settings-vacation" className="mb-6">
          <h3 id="settings-vacation" className="mb-2 text-sm font-semibold text-text-primary">Vacation responder <span className="font-normal text-text-muted">(simulated)</span></h3>
          <label className="flex cursor-pointer items-center justify-between rounded-lg border border-border-subtle px-3 py-2.5">
            <span className="text-sm">Turn on vacation responder</span>
            <input
              type="checkbox"
              className="h-5 w-9 cursor-pointer appearance-none rounded-full bg-border-subtle transition checked:bg-accent relative after:absolute after:left-0.5 after:top-0.5 after:h-4 after:w-4 after:rounded-full after:bg-white after:transition checked:after:translate-x-4"
              checked={vacationEnabled}
              onChange={(e) => setVacationEnabled(e.target.checked)}
              aria-label="Vacation responder on or off"
            />
          </label>
          <label htmlFor="vacation-subject" className="mb-1 mt-3 block text-xs font-medium text-text-secondary">Subject</label>
          <input id="vacation-subject" className={inputCls} value={vacationSubject} onChange={(e) => setVacationSubject(e.target.value)} placeholder="Out of office" disabled={!vacationEnabled} />
          <label htmlFor="vacation-message" className="mb-1 mt-3 block text-xs font-medium text-text-secondary">Message</label>
          <textarea id="vacation-message" className={`${inputCls} min-h-[80px]`} value={vacationMessage} onChange={(e) => setVacationMessage(e.target.value)} placeholder="I am away and will reply when I return." disabled={!vacationEnabled} />
          <p className="mt-2 text-xs text-text-muted">Simulated only: no automatic replies are actually sent in this reference clone.</p>
        </section>

        <section aria-labelledby="settings-signatures" className="mb-6">
          <h3 id="settings-signatures" className="mb-2 text-sm font-semibold text-text-primary">Signatures</h3>
          <p className="mb-3 text-xs text-text-muted">Plain-text signatures (up to 3). The default is appended to new mail; the reply default is used for replies and forwards.</p>
          <div className="flex flex-col gap-3">
            {signatures.map((sig) => (
              <div key={sig.id} className="rounded-lg border border-border-subtle px-3 py-2.5">
                <div className="mb-2 flex items-center gap-2">
                  <label htmlFor={`sig-name-${sig.id}`} className="sr-only">Signature name</label>
                  <input
                    id={`sig-name-${sig.id}`}
                    className="min-w-0 flex-1 rounded border border-border-subtle px-2 py-1.5 text-sm focus:border-accent focus:outline-none"
                    value={sig.name}
                    onChange={(e) => updateSignature(sig.id, { name: e.target.value })}
                    placeholder="Signature name"
                  />
                  <button type="button" className="shrink-0 text-xs font-medium text-danger hover:underline" onClick={() => removeSignature(sig.id)}>
                    Delete
                  </button>
                </div>
                <label htmlFor={`sig-body-${sig.id}`} className="sr-only">Signature text for {sig.name}</label>
                <textarea
                  id={`sig-body-${sig.id}`}
                  className="min-h-[64px] w-full rounded border border-border-subtle px-2 py-1.5 text-sm focus:border-accent focus:outline-none"
                  value={sig.body}
                  onChange={(e) => updateSignature(sig.id, { body: e.target.value })}
                  placeholder={"Best,\nAlex"}
                  maxLength={2000}
                />
                <div className="mt-2 flex flex-col gap-1.5">
                  <label className="flex cursor-pointer items-center gap-2 text-sm">
                    <input
                      type="radio"
                      name="default-signature"
                      className="accent-[#0b57d0]"
                      checked={defaultSignatureId === sig.id}
                      onChange={() => setDefaultSignatureId(sig.id)}
                    />
                    Default for new mail
                  </label>
                  <label className="flex cursor-pointer items-center gap-2 text-sm">
                    <input
                      type="radio"
                      name="default-reply-signature"
                      className="accent-[#0b57d0]"
                      checked={defaultReplySignatureId === sig.id}
                      onChange={() => setDefaultReplySignatureId(sig.id)}
                    />
                    Default for replies/forwards
                  </label>
                </div>
              </div>
            ))}
            {signatures.length === 0 ? (
              <p className="rounded-lg bg-bg-hover px-3 py-2.5 text-sm text-text-secondary">No signatures yet — compose will not append anything.</p>
            ) : null}
            <button
              type="button"
              className="self-start rounded-full border border-border-subtle px-3 py-1.5 text-sm font-medium text-accent hover:bg-bg-hover disabled:opacity-40"
              onClick={addSignature}
              disabled={signatures.length >= 3}
            >
              + Create signature{signatures.length >= 3 ? " (max 3)" : ""}
            </button>
          </div>
        </section>

        {error ? <p role="alert" className="mb-3 rounded bg-red-50 px-3 py-2 text-sm text-danger">{error}</p> : null}
      </div>

      <div className="flex justify-end gap-2 border-t border-border-subtle px-4 py-3">
        <button type="button" className="rounded-full px-4 py-2 text-sm font-medium text-accent hover:bg-bg-hover" onClick={onClose}>Cancel</button>
        <PrimaryButton onClick={save} loading={busy}>Save</PrimaryButton>
      </div>
    </div>
  );
}
