"use client";

import type { ThreadSummary } from "./api";
import { Avatar, Badge, formatListDate } from "./ui";
import { StarIcon, ClockIcon } from "./icons";

interface Props {
  threads: ThreadSummary[];
  selected: Set<string>;
  onToggleSelect: (id: string) => void;
  onOpen: (t: ThreadSummary) => void;
  onToggleStar: (t: ThreadSummary) => void;
  onQuickAction: (t: ThreadSummary, action: "archive" | "trash" | "snooze") => void;
  density: "comfortable" | "compact";
}

export function ThreadList({ threads, selected, onToggleSelect, onOpen, onToggleStar, onQuickAction, density }: Props) {
  return (
    <ul className="divide-y divide-border-subtle" role="list">
      {threads.map((t) => {
        const unread = !t.isRead;
        const isSelected = selected.has(t.id);
        const snoozed = Boolean(t.snoozedUntil);
        return (
          <li
            key={t.id}
            className={`thread-row group relative flex cursor-pointer items-center gap-2 px-3 sm:px-4 ${unread ? "bg-white" : "bg-bg-read"} ${isSelected ? "bg-bg-active" : ""} hover:bg-bg-hover`}
            onClick={() => onOpen(t)}
            role="listitem"
            tabIndex={0}
            aria-label={`${unread ? "Unread: " : ""}${t.subject || "(no subject)"} from ${t.lastFromName}`}
            onKeyDown={(e) => {
              if (e.key === "Enter") onOpen(t);
            }}
          >
            <input
              type="checkbox"
              aria-label={`Select thread ${t.subject || "(no subject)"}`}
              className="h-4 w-4 shrink-0 accent-[#0b57d0]"
              checked={isSelected}
              onClick={(e) => e.stopPropagation()}
              onChange={() => onToggleSelect(t.id)}
            />
            <button
              type="button"
              aria-label={t.isStarred ? "Unstar" : "Star"}
              aria-pressed={t.isStarred}
              className={`shrink-0 ${t.isStarred ? "text-star" : "text-text-muted hover:text-star"}`}
              onClick={(e) => {
                e.stopPropagation();
                onToggleStar(t);
              }}
            >
              <StarIcon size={18} filled={t.isStarred} />
            </button>
            <span className="hidden shrink-0 sm:block">
              <Avatar name={t.lastFromName || t.lastFromEmail} email={t.lastFromEmail} size={density === "compact" ? 24 : 28} />
            </span>
            <span className={`w-40 shrink-0 truncate text-sm sm:w-52 ${unread ? "font-semibold text-text-primary" : "text-text-secondary"}`}>
              {t.lastFromName || t.lastFromEmail}
              {t.messageCount > 1 ? <span className="font-normal text-text-muted"> ({t.messageCount})</span> : null}
            </span>
            <span className={`min-w-0 flex-1 truncate text-sm ${unread ? "font-semibold text-text-primary" : "text-text-secondary"}`}>
              <span className="truncate">{t.subject || "(no subject)"}</span>
              <span className="font-normal text-text-muted"> — {t.snippet}</span>
            </span>
            <span className="hidden shrink-0 items-center gap-1 md:flex">
              {t.labels.slice(0, 2).map((l) => (
                <span
                  key={l.id}
                  className="rounded px-1.5 py-0.5 text-[11px] font-medium text-white"
                  style={{ background: l.color }}
                >
                  {l.name}
                </span>
              ))}
              {t.isMuted ? <Badge>Muted</Badge> : null}
              {snoozed ? (
                <span className="inline-flex items-center gap-1 text-xs text-text-muted" title={`Snoozed until ${new Date(t.snoozedUntil!).toLocaleString()}`}>
                  <ClockIcon size={14} /> Snoozed
                </span>
              ) : null}
            </span>
            <span className={`w-20 shrink-0 text-right text-xs ${unread ? "font-semibold text-text-primary" : "text-text-secondary"}`}>
              {formatListDate(t.lastMessageAt)}
            </span>
            <span className="absolute right-24 hidden items-center gap-0.5 group-hover:flex">
              <button
                type="button"
                aria-label="Archive"
                className="rounded-full bg-white p-1.5 text-text-secondary shadow-sm hover:bg-bg-hover"
                onClick={(e) => { e.stopPropagation(); onQuickAction(t, "archive"); }}
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><rect x="2" y="3" width="20" height="5" rx="1" /><path d="M4 8v11a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8" /><path d="M10 12h4" /></svg>
              </button>
              <button
                type="button"
                aria-label="Snooze until tomorrow"
                className="rounded-full bg-white p-1.5 text-text-secondary shadow-sm hover:bg-bg-hover"
                onClick={(e) => { e.stopPropagation(); onQuickAction(t, "snooze"); }}
              >
                <ClockIcon size={16} />
              </button>
              <button
                type="button"
                aria-label="Move to trash"
                className="rounded-full bg-white p-1.5 text-text-secondary shadow-sm hover:bg-bg-hover"
                onClick={(e) => { e.stopPropagation(); onQuickAction(t, "trash"); }}
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><path d="M3 6h18" /><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6" /><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" /></svg>
              </button>
            </span>
          </li>
        );
      })}
    </ul>
  );
}
