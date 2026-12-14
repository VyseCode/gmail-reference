"use client";

import { useState } from "react";
import type { MessageInfo, ThreadSummary, LabelInfo } from "./api";
import { Avatar, Badge, IconButton, TextButton, formatFullDate } from "./ui";
import {
  ChevronLeftIcon, ArchiveIcon, TrashIcon, ClockIcon, TagIcon, MoreIcon,
  ReplyIcon, ForwardIcon, PrintIcon, BellOffIcon, StarIcon, CheckIcon, RestoreIcon, SpamIcon,
} from "./icons";

interface Props {
  thread: ThreadSummary;
  messages: MessageInfo[];
  labels: LabelInfo[];
  currentEmail: string;
  onBack: () => void;
  onAction: (action: string, payload?: unknown) => void;
  onReply: (mode: "reply" | "replyAll" | "forward", msg: MessageInfo) => void;
  onToggleStar: () => void;
}

export function ThreadView({ thread, messages, labels, currentEmail, onBack, onAction, onReply, onToggleStar }: Props) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [labelOpen, setLabelOpen] = useState(false);
  const [snoozeOpen, setSnoozeOpen] = useState(false);
  const [expanded, setExpanded] = useState<Set<string>>(new Set(messages.map((m) => m.id)));

  function toggleExpanded(id: string) {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function snooze(days: number) {
    const until = new Date(Date.now() + days * 86400000).toISOString();
    onAction("snooze", until);
    setSnoozeOpen(false);
  }

  const inTrash = thread.folder === "trash";
  const inSpam = thread.folder === "spam";

  return (
    <div className="flex h-full flex-col">
      <div className="no-print flex items-center gap-1 border-b border-border-subtle px-3 py-2">
        <IconButton label="Back to list" onClick={onBack}><ChevronLeftIcon size={20} /></IconButton>
        {!inTrash ? (
          <>
            <IconButton label="Archive" onClick={() => onAction("archive")}><ArchiveIcon size={19} /></IconButton>
            <IconButton label="Move to trash" onClick={() => onAction("trash")}><TrashIcon size={19} /></IconButton>
          </>
        ) : (
          <>
            <IconButton label="Restore" onClick={() => onAction("restore")}><RestoreIcon size={19} /></IconButton>
            <button
              type="button"
              className="ml-1 rounded-full bg-red-50 px-3 py-1.5 text-sm font-medium text-danger hover:bg-red-100"
              onClick={() => onAction("deleteForever")}
            >
              Delete forever
            </button>
          </>
        )}
        {inSpam ? (
          <button type="button" className="ml-1 rounded-full bg-bg-hover px-3 py-1.5 text-sm font-medium text-text-primary hover:bg-bg-active" onClick={() => onAction("restore")}>
            Not spam
          </button>
        ) : null}
        <div className="relative">
          <IconButton label="Snooze" aria-haspopup="menu" aria-expanded={snoozeOpen} onClick={() => { setSnoozeOpen((v) => !v); setLabelOpen(false); setMenuOpen(false); }}>
            <ClockIcon size={19} />
          </IconButton>
          {snoozeOpen ? (
            <div role="menu" className="absolute left-0 top-11 z-30 w-52 rounded-lg bg-white py-1.5 shadow-[0_4px_16px_rgba(0,0,0,0.18)]">
              <p className="px-3 py-1 text-xs font-medium uppercase tracking-wide text-text-muted">Snooze until</p>
              <button type="button" role="menuitem" className="block w-full px-3 py-2 text-left text-sm hover:bg-bg-hover" onClick={() => snooze(1)}>Tomorrow</button>
              <button type="button" role="menuitem" className="block w-full px-3 py-2 text-left text-sm hover:bg-bg-hover" onClick={() => snooze(7)}>Next week</button>
              <button type="button" role="menuitem" className="block w-full px-3 py-2 text-left text-sm hover:bg-bg-hover" onClick={() => onAction("unsnooze")}>Unsnooze</button>
            </div>
          ) : null}
        </div>
        <div className="relative">
          <IconButton label="Labels" aria-haspopup="menu" aria-expanded={labelOpen} onClick={() => { setLabelOpen((v) => !v); setSnoozeOpen(false); setMenuOpen(false); }}>
            <TagIcon size={19} />
          </IconButton>
          {labelOpen ? (
            <div role="menu" className="absolute left-0 top-11 z-30 w-56 rounded-lg bg-white py-1.5 shadow-[0_4px_16px_rgba(0,0,0,0.18)]">
              <p className="px-3 py-1 text-xs font-medium uppercase tracking-wide text-text-muted">Label as</p>
              {labels.length === 0 ? <p className="px-3 py-2 text-sm text-text-muted">No labels yet</p> : null}
              {labels.map((l) => {
                const active = thread.labelIds.includes(l.id);
                return (
                  <button
                    key={l.id}
                    type="button"
                    role="menuitemcheckbox"
                    aria-checked={active}
                    className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm hover:bg-bg-hover"
                    onClick={() => onAction("toggleLabel", l.id)}
                  >
                    <span className="inline-flex h-4 w-4 items-center justify-center rounded-sm border border-border-subtle" style={{ background: active ? l.color : "transparent" }}>
                      {active ? <CheckIcon size={12} /> : null}
                    </span>
                    <span className="h-2.5 w-2.5 rounded-full" style={{ background: l.color }} />
                    {l.name}
                  </button>
                );
              })}
            </div>
          ) : null}
        </div>
        <div className="relative">
          <IconButton label="More actions" aria-haspopup="menu" aria-expanded={menuOpen} onClick={() => { setMenuOpen((v) => !v); setSnoozeOpen(false); setLabelOpen(false); }}>
            <MoreIcon size={19} />
          </IconButton>
          {menuOpen ? (
            <div role="menu" className="absolute left-0 top-11 z-30 w-56 rounded-lg bg-white py-1.5 shadow-[0_4px_16px_rgba(0,0,0,0.18)]">
              <button type="button" role="menuitem" className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm hover:bg-bg-hover" onClick={() => { onAction("toggleRead"); setMenuOpen(false); }}>
                {thread.isRead ? "Mark as unread" : "Mark as read"}
              </button>
              <button type="button" role="menuitem" className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm hover:bg-bg-hover" onClick={() => { onAction("toggleMute"); setMenuOpen(false); }}>
                <BellOffIcon size={16} /> {thread.isMuted ? "Unmute thread" : "Mute thread (simulated)"}
              </button>
              {!inSpam && !inTrash ? (
                <button type="button" role="menuitem" className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm hover:bg-bg-hover" onClick={() => { onAction("spam"); setMenuOpen(false); }}>
                  <SpamIcon size={16} /> Report spam (simulated)
                </button>
              ) : null}
              <button type="button" role="menuitem" className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm hover:bg-bg-hover" onClick={() => { onAction("filterLikeThis"); setMenuOpen(false); }}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M22 3H2l8 9.46V19l4 2v-8.54L22 3z" /></svg> Filter messages like this
              </button>
              <button type="button" role="menuitem" className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm hover:bg-bg-hover" onClick={() => { window.print(); setMenuOpen(false); }}>
                <PrintIcon size={16} /> Print
              </button>
            </div>
          ) : null}
        </div>
        <span className="ml-auto hidden items-center gap-2 sm:flex">
          {thread.isMuted ? <Badge>Muted</Badge> : null}
          {thread.folder === "outbox" ? <Badge tone="accent">Simulated · Outbox</Badge> : null}
          {thread.folder === "spam" ? <Badge tone="danger">Spam (simulated)</Badge> : null}
        </span>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-6">
        <div className="mb-4 flex items-start justify-between gap-3">
          <h1 className="text-[22px] font-normal leading-snug text-text-primary">{thread.subject || "(no subject)"}</h1>
          <button
            type="button"
            aria-label={thread.isStarred ? "Unstar thread" : "Star thread"}
            aria-pressed={thread.isStarred}
            className={thread.isStarred ? "text-star" : "text-text-muted hover:text-star"}
            onClick={onToggleStar}
          >
            <StarIcon size={20} filled={thread.isStarred} />
          </button>
        </div>
        {thread.labels.length ? (
          <div className="mb-4 flex flex-wrap gap-1.5">
            {thread.labels.map((l) => (
              <span key={l.id} className="rounded px-2 py-0.5 text-xs font-medium text-white" style={{ background: l.color }}>{l.name}</span>
            ))}
          </div>
        ) : null}

        <div className="flex flex-col gap-3">
          {messages.map((m) => {
            const isOpen = expanded.has(m.id);
            const mine = m.fromEmail.toLowerCase() === currentEmail.toLowerCase();
            return (
              <article key={m.id} className="rounded-xl border border-border-subtle bg-white">
                <button type="button" className="flex w-full items-center gap-3 px-4 py-3 text-left" onClick={() => toggleExpanded(m.id)} aria-expanded={isOpen}>
                  <Avatar name={m.fromName || m.fromEmail} email={m.fromEmail} size={36} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium text-text-primary">
                      {m.fromName || m.fromEmail} <span className="font-normal text-text-muted">&lt;{m.fromEmail}&gt;</span>
                    </span>
                    <span className="block truncate text-xs text-text-muted">
                      to {m.toEmails.join(", ") || "me"}{m.ccEmails.length ? ` · cc ${m.ccEmails.join(", ")}` : ""}
                    </span>
                  </span>
                  <span className="shrink-0 text-xs text-text-muted">{formatFullDate(m.createdAt)}</span>
                </button>
                {isOpen ? (
                  <div className="px-4 pb-4 pl-[64px]">
                    <p className="whitespace-pre-wrap text-sm leading-relaxed text-text-primary">{m.body}</p>
                    {m.attachments?.length ? (
                      <ul className="mt-3 flex flex-wrap gap-1.5">
                        {m.attachments.map((a, i) => (
                          <li key={i} className="rounded-full bg-bg-hover px-2.5 py-1 text-xs text-text-secondary">
                            {a.filename} · {(a.sizeBytes / 1024).toFixed(1)} KB
                          </li>
                        ))}
                      </ul>
                    ) : null}
                    {!mine ? (
                      <div className="no-print mt-4 flex gap-2">
                        <TextButton onClick={() => onReply("reply", m)}><ReplyIcon size={16} /> Reply</TextButton>
                        <TextButton onClick={() => onReply("replyAll", m)}><ReplyIcon size={16} /> Reply all</TextButton>
                        <TextButton onClick={() => onReply("forward", m)}><ForwardIcon size={16} /> Forward</TextButton>
                      </div>
                    ) : null}
                  </div>
                ) : (
                  <p className="truncate px-4 pb-3 pl-[64px] text-sm text-text-muted">{m.body.replace(/\s+/g, " ").slice(0, 120)}…</p>
                )}
              </article>
            );
          })}
        </div>

        <div className="no-print mt-5 flex flex-wrap gap-2">
          <button type="button" className="inline-flex items-center gap-2 rounded-full border border-border-subtle px-4 py-2 text-sm font-medium text-text-primary hover:bg-bg-hover" onClick={() => messages[0] && onReply("reply", messages[messages.length - 1])}>
            <ReplyIcon size={16} /> Reply
          </button>
          <button type="button" className="inline-flex items-center gap-2 rounded-full border border-border-subtle px-4 py-2 text-sm font-medium text-text-primary hover:bg-bg-hover" onClick={() => messages[0] && onReply("forward", messages[messages.length - 1])}>
            <ForwardIcon size={16} /> Forward
          </button>
        </div>
      </div>
    </div>
  );
}
