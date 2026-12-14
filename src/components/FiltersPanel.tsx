"use client";

import { useEffect, useState } from "react";
import { api, type FilterInfo, type LabelInfo } from "./api";
import { IconButton, PrimaryButton } from "./ui";
import { XIcon, TrashIcon } from "./icons";

interface Props {
  labels: LabelInfo[];
  prefill?: { from?: string; subject?: string } | null;
  onClose: () => void;
  onChanged: () => void;
  notify: (msg: string) => void;
}

const inputCls = "w-full rounded-lg border border-border-subtle px-3 py-2 text-sm focus:border-accent focus:outline-none";

function describeFilter(f: FilterInfo, labels: LabelInfo[]): string {
  const parts: string[] = [];
  const c = f.criteria;
  if (c.from) parts.push(`from ${c.from}`);
  if (c.to) parts.push(`to ${c.to}`);
  if (c.subject) parts.push(`subject “${c.subject}”`);
  if (c.hasWords) parts.push(`has words “${c.hasWords}”`);
  if (c.hasAttachment) parts.push("has attachment");
  const acts: string[] = [];
  const a = f.actions;
  if (a.skipInbox) acts.push("Skip Inbox (archive)");
  const labelNames = a.applyLabelIds
    .map((id) => labels.find((l) => l.id === id)?.name)
    .filter(Boolean) as string[];
  if (labelNames.length) acts.push(`Label: ${labelNames.join(", ")}`);
  if (a.star) acts.push("Star it");
  if (a.markRead) acts.push("Mark as read");
  if (a.mute) acts.push("Mute");
  if (a.moveToSpam) acts.push("Move to Spam");
  if (a.neverSpam) acts.push("Never send to Spam");
  return `${parts.join(" · ") || "All mail"} → ${acts.join(", ") || "No actions"}`;
}

export function FiltersPanel({ labels, prefill, onClose, onChanged, notify }: Props) {
  const [filters, setFilters] = useState<FilterInfo[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Form state
  const [from, setFrom] = useState(prefill?.from ?? "");
  const [to, setTo] = useState("");
  const [subject, setSubject] = useState(prefill?.subject ?? "");
  const [hasWords, setHasWords] = useState("");
  const [hasAttachment, setHasAttachment] = useState(false);
  const [skipInbox, setSkipInbox] = useState(false);
  const [applyLabelIds, setApplyLabelIds] = useState<string[]>([]);
  const [star, setStar] = useState(false);
  const [markRead, setMarkRead] = useState(false);
  const [mute, setMute] = useState(false);
  const [moveToSpam, setMoveToSpam] = useState(false);
  const [neverSpam, setNeverSpam] = useState(false);

  async function reload() {
    try {
      const res = await api.filters();
      setFilters(res.data);
      setLoading(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load filters");
      setLoading(false);
    }
  }

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await api.filters();
        if (!cancelled) {
          setFilters(res.data);
          setLoading(false);
        }
      } catch (e) {
        if (!cancelled) {
          setError(e instanceof Error ? e.message : "Could not load filters");
          setLoading(false);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  function toggleLabel(id: string) {
    setApplyLabelIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }

  async function create() {
    setError(null);
    setBusy(true);
    try {
      await api.createFilter({
        criteria: { from: from.trim(), to: to.trim(), subject: subject.trim(), hasWords: hasWords.trim(), hasAttachment },
        actions: { skipInbox, applyLabelIds, star, markRead, mute, moveToSpam, neverSpam },
      });
      notify("Filter created");
      setFrom(""); setTo(""); setSubject(""); setHasWords(""); setHasAttachment(false);
      setSkipInbox(false); setApplyLabelIds([]); setStar(false); setMarkRead(false); setMute(false); setMoveToSpam(false); setNeverSpam(false);
      onChanged();
      await reload();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not create filter");
    } finally {
      setBusy(false);
    }
  }

  async function toggleEnabled(f: FilterInfo) {
    try {
      await api.patchFilter(f.id, { enabled: !f.enabled });
      await reload();
    } catch (e) {
      notify(e instanceof Error ? e.message : "Could not update filter");
    }
  }

  async function remove(f: FilterInfo) {
    try {
      await api.deleteFilter(f.id);
      notify("Filter deleted");
      onChanged();
      await reload();
    } catch (e) {
      notify(e instanceof Error ? e.message : "Could not delete filter");
    }
  }

  async function runNow(f: FilterInfo) {
    try {
      const res = await api.runFilter(f.id);
      notify(`Filter matched ${res.data.matched} thread(s), updated ${res.data.updated}`);
      onChanged();
    } catch (e) {
      notify(e instanceof Error ? e.message : "Could not run filter");
    }
  }

  const checkCls = "flex cursor-pointer items-center gap-2 rounded-lg border border-border-subtle px-3 py-2 text-sm hover:bg-bg-hover";

  return (
    <div className="no-print fixed inset-y-0 right-0 z-40 flex w-[min(420px,100vw)] flex-col bg-white shadow-[-4px_0_16px_rgba(0,0,0,0.15)]" role="dialog" aria-label="Filters">
      <div className="flex items-center justify-between border-b border-border-subtle px-4 py-3">
        <h2 className="text-base font-medium">Filters <span className="font-normal text-text-muted">(simulated)</span></h2>
        <IconButton label="Close filters" onClick={onClose}><XIcon size={18} /></IconButton>
      </div>

      <div className="flex-1 overflow-y-auto px-4 py-4">
        <section aria-labelledby="filters-list" className="mb-6">
          <h3 id="filters-list" className="mb-2 text-sm font-semibold text-text-primary">Your filters</h3>
          <p className="mb-3 text-xs text-text-muted">
            Filters run in creation order on new simulated mail delivered to your inbox. Matching is plain text (no regex).
          </p>
          {loading ? <p className="text-sm text-text-muted">Loading filters…</p> : null}
          {!loading && filters.length === 0 ? (
            <p className="rounded-lg bg-bg-hover px-3 py-2.5 text-sm text-text-secondary">No filters yet. Create one below — e.g. mail from a sender gets a label and a star.</p>
          ) : null}
          <ul className="flex flex-col gap-2">
            {filters.map((f) => (
              <li key={f.id} className={`rounded-lg border border-border-subtle px-3 py-2.5 ${f.enabled ? "" : "opacity-60"}`}>
                <div className="flex items-start gap-2">
                  <p className="min-w-0 flex-1 text-sm text-text-primary">{describeFilter(f, labels)}</p>
                  <IconButton label={f.enabled ? "Disable filter" : "Enable filter"} onClick={() => void toggleEnabled(f)}>
                    <span className={`relative h-5 w-9 rounded-full transition ${f.enabled ? "bg-accent" : "bg-border-subtle"}`}>
                      <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white transition ${f.enabled ? "left-[18px]" : "left-0.5"}`} />
                    </span>
                  </IconButton>
                  <IconButton label="Delete filter" onClick={() => void remove(f)}><TrashIcon size={16} /></IconButton>
                </div>
                <button type="button" className="mt-1 text-xs font-medium text-accent hover:underline" onClick={() => void runNow(f)}>
                  Run on matching existing threads
                </button>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="filters-new">
          <h3 id="filters-new" className="mb-2 text-sm font-semibold text-text-primary">Create a filter</h3>
          <p className="mb-3 text-xs font-medium uppercase tracking-wide text-text-muted">Match incoming mail when</p>
          <div className="flex flex-col gap-2.5">
            <div>
              <label htmlFor="filter-from" className="mb-1 block text-xs font-medium text-text-secondary">From (contains)</label>
              <input id="filter-from" className={inputCls} value={from} onChange={(e) => setFrom(e.target.value)} placeholder="maya@northwind.test" />
            </div>
            <div>
              <label htmlFor="filter-to" className="mb-1 block text-xs font-medium text-text-secondary">To (contains)</label>
              <input id="filter-to" className={inputCls} value={to} onChange={(e) => setTo(e.target.value)} placeholder="me@mailbox.test" />
            </div>
            <div>
              <label htmlFor="filter-subject" className="mb-1 block text-xs font-medium text-text-secondary">Subject (contains)</label>
              <input id="filter-subject" className={inputCls} value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="receipt" />
            </div>
            <div>
              <label htmlFor="filter-words" className="mb-1 block text-xs font-medium text-text-secondary">Has the words</label>
              <input id="filter-words" className={inputCls} value={hasWords} onChange={(e) => setHasWords(e.target.value)} placeholder="invoice" />
            </div>
            <label className={checkCls}>
              <input type="checkbox" className="accent-[#0b57d0]" checked={hasAttachment} onChange={(e) => setHasAttachment(e.target.checked)} />
              Has attachment
            </label>
          </div>

          <p className="mb-2 mt-5 text-xs font-medium uppercase tracking-wide text-text-muted">Then</p>
          <div className="flex flex-col gap-2">
            <label className={checkCls}>
              <input type="checkbox" className="accent-[#0b57d0]" checked={skipInbox} onChange={(e) => setSkipInbox(e.target.checked)} />
              Skip Inbox (archive it)
            </label>
            {labels.length ? (
              <fieldset className="rounded-lg border border-border-subtle px-3 py-2">
                <legend className="px-1 text-xs font-medium text-text-secondary">Apply labels</legend>
                <div className="flex flex-col gap-1.5 py-1">
                  {labels.map((l) => (
                    <label key={l.id} className="flex cursor-pointer items-center gap-2 text-sm">
                      <input type="checkbox" className="accent-[#0b57d0]" checked={applyLabelIds.includes(l.id)} onChange={() => toggleLabel(l.id)} />
                      <span className="h-2.5 w-2.5 rounded-full" style={{ background: l.color }} />
                      {l.name}
                    </label>
                  ))}
                </div>
              </fieldset>
            ) : (
              <p className="text-xs text-text-muted">Create a label in the sidebar to apply it from a filter.</p>
            )}
            <label className={checkCls}>
              <input type="checkbox" className="accent-[#0b57d0]" checked={star} onChange={(e) => setStar(e.target.checked)} />
              Star it
            </label>
            <label className={checkCls}>
              <input type="checkbox" className="accent-[#0b57d0]" checked={markRead} onChange={(e) => setMarkRead(e.target.checked)} />
              Mark as read
            </label>
            <label className={checkCls}>
              <input type="checkbox" className="accent-[#0b57d0]" checked={mute} onChange={(e) => setMute(e.target.checked)} />
              Mute thread
            </label>
            <label className={checkCls}>
              <input type="checkbox" className="accent-[#0b57d0]" checked={moveToSpam} onChange={(e) => setMoveToSpam(e.target.checked)} />
              Move to Spam (simulated)
            </label>
            <label className={checkCls}>
              <input type="checkbox" className="accent-[#0b57d0]" checked={neverSpam} onChange={(e) => setNeverSpam(e.target.checked)} />
              Never send to Spam
            </label>
          </div>

          {error ? <p role="alert" className="mt-3 rounded bg-red-50 px-3 py-2 text-sm text-danger">{error}</p> : null}
          <p className="mt-3 text-xs text-text-muted">Simulated only: filters act on local fictional mail inside this mailbox. Nothing is forwarded anywhere.</p>
        </section>
      </div>

      <div className="flex justify-end gap-2 border-t border-border-subtle px-4 py-3">
        <button type="button" className="rounded-full px-4 py-2 text-sm font-medium text-accent hover:bg-bg-hover" onClick={onClose}>Close</button>
        <PrimaryButton onClick={create} loading={busy}>Create filter</PrimaryButton>
      </div>
    </div>
  );
}
