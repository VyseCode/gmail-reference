"use client";

import { useState } from "react";
import type { Counts, LabelInfo } from "./api";
import {
  InboxIcon, StarIcon, ClockIcon, SendIcon, DraftIcon, TrashIcon, SpamIcon,
  AllMailIcon, OutboxIcon, TagIcon, PlusIcon, XIcon, CheckIcon,
} from "./icons";

export type FolderView = "inbox" | "starred" | "snoozed" | "sent" | "drafts" | "trash" | "spam" | "all" | "outbox";

interface Props {
  view: FolderView | { labelId: string };
  counts: Counts | null;
  labels: LabelInfo[];
  onNavigate: (v: FolderView | { labelId: string }) => void;
  onCompose: () => void;
  onCreateLabel: (name: string, color: string) => Promise<void>;
  onRenameLabel: (id: string, name: string) => Promise<void>;
  onDeleteLabel: (id: string) => Promise<void>;
  collapsed: boolean;
}

const NAV: { key: FolderView; label: string; icon: (p: { size?: number }) => React.ReactNode; countKey?: keyof Counts }[] = [
  { key: "inbox", label: "Inbox", icon: (p) => <InboxIcon {...p} />, countKey: "inboxUnread" },
  { key: "starred", label: "Starred", icon: (p) => <StarIcon {...p} />, countKey: "starred" },
  { key: "snoozed", label: "Snoozed", icon: (p) => <ClockIcon {...p} />, countKey: "snoozed" },
  { key: "sent", label: "Sent", icon: (p) => <SendIcon {...p} />, countKey: "sent" },
  { key: "drafts", label: "Drafts", icon: (p) => <DraftIcon {...p} />, countKey: "drafts" },
  { key: "outbox", label: "Outbox", icon: (p) => <OutboxIcon {...p} />, countKey: "outbox" },
  { key: "spam", label: "Spam", icon: (p) => <SpamIcon {...p} />, countKey: "spam" },
  { key: "trash", label: "Trash", icon: (p) => <TrashIcon {...p} />, countKey: "trash" },
  { key: "all", label: "All Mail", icon: (p) => <AllMailIcon {...p} /> },
];

const LABEL_COLORS = ["#0b57d0", "#9334e6", "#d93025", "#188038", "#e37400", "#12a5af"];

export function Sidebar({ view, counts, labels, onNavigate, onCompose, onCreateLabel, onRenameLabel, onDeleteLabel, collapsed }: Props) {
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState("");
  const [newColor, setNewColor] = useState(LABEL_COLORS[0]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");

  const activeFolder = typeof view === "string" ? view : null;
  const activeLabel = typeof view === "object" ? view.labelId : null;

  async function submitCreate() {
    const name = newName.trim();
    if (!name) return;
    await onCreateLabel(name, newColor);
    setNewName("");
    setCreating(false);
  }

  return (
    <nav aria-label="Mailbox folders" className={`flex h-full flex-col overflow-y-auto px-2 pb-4 ${collapsed ? "items-center" : ""}`}>
      <button
        type="button"
        onClick={onCompose}
        className={`mb-4 mt-2 inline-flex items-center gap-2 rounded-2xl bg-accent-soft px-4 py-3 text-sm font-medium text-text-primary shadow-sm transition hover:shadow active:scale-[0.98] ${collapsed ? "justify-center px-3" : ""}`}
        aria-label="Compose new message"
      >
        <PlusIcon size={20} />
        {!collapsed ? <span>Compose</span> : null}
      </button>

      <ul className="flex w-full flex-col gap-0.5">
        {NAV.map((item) => {
          const active = activeFolder === item.key;
          const count = item.countKey && counts ? Number(counts[item.countKey]) : 0;
          return (
            <li key={item.key}>
              <button
                type="button"
                aria-current={active ? "page" : undefined}
                onClick={() => onNavigate(item.key)}
                className={`flex w-full items-center gap-3 rounded-r-full py-2 text-sm transition-colors ${
                  collapsed ? "justify-center px-2" : "px-3"
                } ${active ? "bg-bg-active font-semibold text-text-primary" : "text-text-secondary hover:bg-bg-hover"}`}
                title={item.label}
              >
                <span className="shrink-0">{item.icon({ size: 20 })}</span>
                {!collapsed ? <span className="flex-1 text-left">{item.label}</span> : null}
                {!collapsed && count > 0 ? (
                  <span className={`text-xs ${item.key === "inbox" ? "font-bold text-text-primary" : "text-text-muted"}`}>{count}</span>
                ) : null}
              </button>
            </li>
          );
        })}
      </ul>

      <div className="mt-6 w-full">
        <div className={`flex items-center justify-between px-3 ${collapsed ? "justify-center" : ""}`}>
          {!collapsed ? <p className="text-sm font-medium text-text-secondary">Labels</p> : null}
          <button
            type="button"
            aria-label="Create label"
            className="rounded-full p-1 text-text-secondary hover:bg-bg-hover"
            onClick={() => setCreating((v) => !v)}
          >
            <PlusIcon size={16} />
          </button>
        </div>

        {creating && !collapsed ? (
          <div className="mx-1 mt-2 rounded-lg border border-border-subtle bg-white p-2.5 shadow-sm">
            <label htmlFor="new-label-name" className="mb-1 block text-xs text-text-muted">Label name</label>
            <input
              id="new-label-name"
              className="w-full rounded border border-border-subtle px-2 py-1.5 text-sm focus:border-accent focus:outline-none"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="e.g. Receipts"
              onKeyDown={(e) => { if (e.key === "Enter") void submitCreate(); }}
            />
            <div className="mt-2 flex items-center gap-1.5" role="radiogroup" aria-label="Label color">
              {LABEL_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  role="radio"
                  aria-checked={newColor === c}
                  aria-label={`Color ${c}`}
                  className="h-5 w-5 rounded-full"
                  style={{ background: c, outline: newColor === c ? "2px solid #1f1f1f" : "none", outlineOffset: 1 }}
                  onClick={() => setNewColor(c)}
                />
              ))}
            </div>
            <div className="mt-2.5 flex justify-end gap-1">
              <button type="button" className="rounded-full px-3 py-1 text-sm text-accent hover:bg-bg-hover" onClick={() => setCreating(false)}>Cancel</button>
              <button type="button" className="rounded-full bg-accent px-3 py-1 text-sm font-medium text-white hover:brightness-110" onClick={() => void submitCreate()}>Create</button>
            </div>
          </div>
        ) : null}

        <ul className="mt-1 flex flex-col gap-0.5">
          {labels.map((l) => {
            const active = activeLabel === l.id;
            const count = l.count ?? 0;
            return (
              <li key={l.id} className="group relative">
                {editingId === l.id && !collapsed ? (
                  <div className="flex items-center gap-1 px-2 py-1">
                    <input
                      aria-label="Rename label"
                      className="min-w-0 flex-1 rounded border border-border-subtle px-2 py-1 text-sm focus:border-accent focus:outline-none"
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && editName.trim()) {
                          void onRenameLabel(l.id, editName.trim());
                          setEditingId(null);
                        }
                        if (e.key === "Escape") setEditingId(null);
                      }}
                    />
                    <button type="button" aria-label="Save label name" className="text-accent" onClick={() => { void onRenameLabel(l.id, editName.trim()); setEditingId(null); }}>
                      <CheckIcon size={16} />
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    aria-current={active ? "page" : undefined}
                    onClick={() => onNavigate({ labelId: l.id })}
                    onDoubleClick={() => { setEditingId(l.id); setEditName(l.name); }}
                    className={`flex w-full items-center gap-3 rounded-r-full py-2 text-sm ${collapsed ? "justify-center px-2" : "px-3"} ${active ? "bg-bg-active font-semibold text-text-primary" : "text-text-secondary hover:bg-bg-hover"}`}
                    title={`${l.name} (double-click to rename)`}
                  >
                    <span className="h-3 w-3 shrink-0 rounded-sm" style={{ background: l.color }} aria-hidden="true" />
                    {!collapsed ? <span className="flex-1 truncate text-left">{l.name}</span> : null}
                    {!collapsed && count > 0 ? <span className="text-xs text-text-muted">{count}</span> : null}
                  </button>
                )}
                {!collapsed && editingId !== l.id ? (
                  <span className="absolute right-1 top-1/2 hidden -translate-y-1/2 items-center gap-0.5 group-hover:flex">
                    <button
                      type="button"
                      aria-label={`Rename label ${l.name}`}
                      className="rounded-full bg-white p-1 text-text-secondary shadow-sm hover:bg-bg-hover"
                      onClick={() => { setEditingId(l.id); setEditName(l.name); }}
                    >
                      <TagIcon size={13} />
                    </button>
                    <button
                      type="button"
                      aria-label={`Delete label ${l.name}`}
                      className="rounded-full bg-white p-1 text-danger shadow-sm hover:bg-red-50"
                      onClick={() => void onDeleteLabel(l.id)}
                    >
                      <XIcon size={13} />
                    </button>
                  </span>
                ) : null}
              </li>
            );
          })}
          {labels.length === 0 && !collapsed ? (
            <li className="px-3 py-2 text-xs text-text-muted">No labels yet — create one above.</li>
          ) : null}
        </ul>
      </div>
    </nav>
  );
}
