"use client";

import { useState } from "react";
import type { ApiUser } from "./api";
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
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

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

        {error ? <p role="alert" className="mb-3 rounded bg-red-50 px-3 py-2 text-sm text-danger">{error}</p> : null}
      </div>

      <div className="flex justify-end gap-2 border-t border-border-subtle px-4 py-3">
        <button type="button" className="rounded-full px-4 py-2 text-sm font-medium text-accent hover:bg-bg-hover" onClick={onClose}>Cancel</button>
        <PrimaryButton onClick={save} loading={busy}>Save</PrimaryButton>
      </div>
    </div>
  );
}
