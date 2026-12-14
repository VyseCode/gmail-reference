"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { api, type ApiUser, type Counts, type LabelInfo, type MessageInfo, type ThreadSummary } from "./api";
import { AuthScreen } from "./AuthScreen";
import { Sidebar, type FolderView } from "./Sidebar";
import { ThreadList } from "./ThreadList";
import { ThreadView } from "./ThreadView";
import { ComposeWindow, type ComposeState } from "./ComposeWindow";
import { SettingsPanel } from "./SettingsPanel";
import { FiltersPanel } from "./FiltersPanel";
import { Avatar, Badge, EmptyState, IconButton, PrimaryButton, SkeletonRows, TextButton } from "./ui";
import {
  LogoMark, MenuIcon, SearchIcon, GearIcon, HelpIcon, XIcon, ChevronLeftIcon,
  ArchiveIcon, TrashIcon, ClockIcon, TagIcon, MailOpenIcon, MailIcon, StarIcon, CheckIcon,
} from "./icons";

type View = FolderView | { labelId: string };

const FOLDER_TITLES: Record<string, string> = {
  inbox: "Inbox", starred: "Starred", snoozed: "Snoozed", sent: "Sent", drafts: "Drafts",
  outbox: "Outbox", spam: "Spam", trash: "Trash", all: "All Mail",
};

const EMPTY_COPY: Record<string, { title: string; hint: string }> = {
  inbox: { title: "Inbox zero", hint: "Nothing here. New simulated mail will appear in your inbox." },
  starred: { title: "No starred threads", hint: "Star a thread to pin it here for quick access." },
  snoozed: { title: "Nothing snoozed", hint: "Snooze a thread and it will resurface here at the chosen time." },
  sent: { title: "No sent mail yet", hint: "Compose a message and it will show up here." },
  drafts: { title: "No drafts", hint: "Drafts you save while composing will live here." },
  outbox: { title: "Outbox is empty", hint: "Mail to external (non-local) addresses is recorded here as simulated delivery." },
  spam: { title: "No spam", hint: "Simulated spam classification keeps this folder tidy." },
  trash: { title: "Trash is empty", hint: "Deleted threads rest here before permanent deletion." },
  all: { title: "No mail", hint: "All of your simulated mail will appear here." },
  label: { title: "No threads with this label", hint: "Apply this label to a thread to see it here." },
  search: { title: "No results found", hint: "Try different keywords, or operators like from:, subject:, is:unread." },
};

interface Toast {
  id: number;
  message: string;
  actionLabel?: string;
  onAction?: () => void;
}

export function MailboxApp() {
  const [user, setUser] = useState<ApiUser | null>(null);
  const [booting, setBooting] = useState(true);
  const [view, setView] = useState<View>("inbox");
  const [threads, setThreads] = useState<ThreadSummary[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [listError, setListError] = useState<string | null>(null);
  const [counts, setCounts] = useState<Counts | null>(null);
  const [labels, setLabels] = useState<LabelInfo[]>([]);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [openThread, setOpenThread] = useState<ThreadSummary | null>(null);
  const [openMessages, setOpenMessages] = useState<MessageInfo[]>([]);
  const [compose, setCompose] = useState<ComposeState | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [filterPrefill, setFilterPrefill] = useState<{ from?: string; subject?: string } | null>(null);
  const [helpOpen, setHelpOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileNav, setMobileNav] = useState(false);
  const [searchInput, setSearchInput] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [focusIndex, setFocusIndex] = useState(-1);
  const toastId = useRef(0);
  const searchRef = useRef<HTMLInputElement>(null);

  const notify = useCallback((message: string, actionLabel?: string, onAction?: () => void) => {
    const id = ++toastId.current;
    setToasts((prev) => [...prev.slice(-2), { id, message, actionLabel, onAction }]);
    window.setTimeout(() => setToasts((prev) => prev.filter((t) => t.id !== id)), 6000);
  }, []);

  const refreshCounts = useCallback(async () => {
    try {
      const [c, l] = await Promise.all([api.counts(), api.labels()]);
      setCounts(c.data);
      setLabels(c.data.labels?.length ? c.data.labels : l.data);
    } catch {
      /* counts are best-effort */
    }
  }, []);

  const loadThreads = useCallback(
    async (append = false) => {
      setLoading(true);
      setListError(null);
      try {
        const folder = typeof view === "string" ? view : "inbox";
        const opts: { labelId?: string; q?: string; cursor?: string } = {};
        if (typeof view === "object") opts.labelId = view.labelId;
        if (searchQuery) opts.q = searchQuery;
        if (append && nextCursor) opts.cursor = nextCursor;
        const res = await api.threads(folder, opts);
        setThreads((prev) => (append ? [...prev, ...res.data] : res.data));
        setNextCursor(res.meta?.nextCursor ?? null);
        if (!append) setSelected(new Set());
      } catch (e) {
        setListError(e instanceof Error ? e.message : "Could not load mail");
      } finally {
        setLoading(false);
      }
    },
    [view, searchQuery, nextCursor]
  );

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await api.me();
        if (!cancelled) setUser(res.data.user);
      } catch {
        if (!cancelled) setUser(null);
      } finally {
        if (!cancelled) setBooting(false);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    const timer = window.setTimeout(() => {
      if (cancelled) return;
      void loadThreads(false);
      void refreshCounts();
    }, 0);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, view, searchQuery]);

  useEffect(() => {
    if (!user) return;
    const t = window.setInterval(() => { void refreshCounts(); }, 30000);
    return () => window.clearInterval(t);
  }, [user, refreshCounts]);

  const density = user?.density ?? "comfortable";

  useEffect(() => {
    document.documentElement.dataset.density = density;
  }, [density]);

  const viewTitle = useMemo(() => {
    if (searchQuery) return `Search: ${searchQuery}`;
    if (typeof view === "object") return labels.find((l) => l.id === view.labelId)?.name ?? "Label";
    return FOLDER_TITLES[view] ?? "Inbox";
  }, [view, searchQuery, labels]);

  async function openThreadById(t: ThreadSummary) {
    try {
      const res = await api.thread(t.id);
      setOpenThread(res.data.thread);
      setOpenMessages(res.data.messages);
      setThreads((prev) => prev.map((x) => (x.id === t.id ? { ...x, isRead: true } : x)));
      void refreshCounts();
    } catch (e) {
      notify(e instanceof Error ? e.message : "Could not open thread");
    }
  }

  async function patchThreadLocal(id: string, patch: Record<string, unknown>) {
    const res = await api.patchThread(id, patch);
    setThreads((prev) => prev.map((x) => (x.id === id ? { ...x, ...res.data.thread } : x)));
    if (openThread?.id === id) setOpenThread({ ...openThread, ...res.data.thread });
    void refreshCounts();
    return res.data.thread;
  }

  async function handleToggleStar(t: ThreadSummary) {
    try {
      await patchThreadLocal(t.id, { starred: !t.isStarred });
    } catch (e) {
      notify(e instanceof Error ? e.message : "Could not star thread");
    }
  }

  async function handleQuickAction(t: ThreadSummary, action: "archive" | "trash" | "snooze") {
    try {
      if (action === "archive") {
        await patchThreadLocal(t.id, { folder: "all" });
        notify("Thread archived", "Undo", () => void patchThreadLocal(t.id, { folder: "inbox" }));
      } else if (action === "trash") {
        await patchThreadLocal(t.id, { folder: "trash" });
        notify("Moved to trash", "Undo", () => void patchThreadLocal(t.id, { folder: "inbox" }));
      } else {
        const until = new Date(Date.now() + 86400000).toISOString();
        await patchThreadLocal(t.id, { snoozedUntil: until });
        notify("Snoozed until tomorrow", "Undo", () => void patchThreadLocal(t.id, { snoozedUntil: null }));
      }
      if (typeof view === "string" && (view === "inbox" || view === "starred")) {
        setThreads((prev) => prev.filter((x) => x.id !== t.id));
      }
      void loadThreads(false);
    } catch (e) {
      notify(e instanceof Error ? e.message : "Action failed");
    }
  }

  async function handleThreadAction(action: string, payload?: unknown) {
    if (!openThread) return;
    const t = openThread;
    try {
      switch (action) {
        case "archive":
          await patchThreadLocal(t.id, { folder: "all" });
          notify("Thread archived", "Undo", () => void patchThreadLocal(t.id, { folder: "inbox" }));
          setOpenThread(null);
          break;
        case "trash":
          await patchThreadLocal(t.id, { folder: "trash" });
          notify("Moved to trash", "Undo", () => void patchThreadLocal(t.id, { folder: "inbox" }));
          setOpenThread(null);
          break;
        case "restore":
          await patchThreadLocal(t.id, { folder: "inbox" });
          notify("Thread restored to inbox");
          setOpenThread(null);
          break;
        case "deleteForever":
          await api.deleteThread(t.id);
          notify("Thread deleted forever");
          setOpenThread(null);
          break;
        case "snooze":
          await patchThreadLocal(t.id, { snoozedUntil: payload as string });
          notify("Thread snoozed");
          setOpenThread(null);
          break;
        case "unsnooze":
          await patchThreadLocal(t.id, { snoozedUntil: null });
          notify("Snooze removed");
          break;
        case "toggleRead":
          await patchThreadLocal(t.id, { read: !t.isRead });
          notify(t.isRead ? "Marked as unread" : "Marked as read");
          break;
        case "toggleMute":
          await patchThreadLocal(t.id, { muted: !t.isMuted });
          notify(t.isMuted ? "Thread unmuted" : "Thread muted (simulated)");
          break;
        case "spam":
          await patchThreadLocal(t.id, { folder: "spam" });
          notify("Reported as spam (simulated)");
          setOpenThread(null);
          break;
        case "toggleLabel": {
          const labelId = payload as string;
          const next = t.labelIds.includes(labelId) ? t.labelIds.filter((x) => x !== labelId) : [...t.labelIds, labelId];
          await patchThreadLocal(t.id, { labelIds: next });
          break;
        }
        case "filterLikeThis": {
          const last = openMessages[openMessages.length - 1];
          setFilterPrefill({
            from: last?.fromEmail ?? t.lastFromEmail,
            subject: t.subject,
          });
          setFiltersOpen(true);
          break;
        }
      }
      void loadThreads(false);
      void refreshCounts();
    } catch (e) {
      notify(e instanceof Error ? e.message : "Action failed");
    }
  }

  async function handleBulk(action: string) {
    const ids = [...selected];
    if (!ids.length) return;
    try {
      await api.bulk(ids, action);
      notify(`${ids.length} thread(s) updated`);
      setSelected(new Set());
      void loadThreads(false);
      void refreshCounts();
    } catch (e) {
      notify(e instanceof Error ? e.message : "Bulk action failed");
    }
  }

  function toggleSelect(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function openCompose(prefill?: Partial<ComposeState>) {
    setCompose({
      to: "", cc: "", bcc: "", subject: "", body: "", attachments: [],
      ...prefill,
    });
  }

  function handleReply(mode: "reply" | "replyAll" | "forward", msg: MessageInfo) {
    if (!openThread || !user) return;
    if (mode === "forward") {
      openCompose({
        to: "",
        subject: msg.subject.startsWith("Fwd:") ? msg.subject : `Fwd: ${msg.subject}`,
        body: `\n\n---------- Forwarded message ----------\nFrom: ${msg.fromName} <${msg.fromEmail}>\nSubject: ${msg.subject}\n\n${msg.body}`,
      });
      return;
    }
    const toList = [msg.fromEmail];
    const ccList = mode === "replyAll" ? [...msg.toEmails.filter((e) => e.toLowerCase() !== user.email.toLowerCase()), ...msg.ccEmails] : [];
    openCompose({
      threadId: openThread.id,
      to: [...new Set(toList)].join(", "),
      cc: [...new Set(ccList)].join(", "),
      subject: msg.subject.startsWith("Re:") ? msg.subject : `Re: ${msg.subject}`,
      body: `\n\nOn ${new Date(msg.createdAt).toLocaleString()}, ${msg.fromName} wrote:\n> ${msg.body.replace(/\n/g, "\n> ")}`,
    });
  }

  async function handleLogout() {
    try {
      await api.logout();
    } catch {
      /* ignore */
    }
    setUser(null);
    setOpenThread(null);
    setThreads([]);
    setAccountOpen(false);
  }

  async function handleCreateLabel(name: string, color: string) {
    try {
      await api.createLabel(name, color);
      notify(`Label "${name}" created`);
      void refreshCounts();
    } catch (e) {
      notify(e instanceof Error ? e.message : "Could not create label");
    }
  }

  async function handleRenameLabel(id: string, name: string) {
    try {
      await api.patchLabel(id, { name });
      notify("Label renamed");
      void refreshCounts();
    } catch (e) {
      notify(e instanceof Error ? e.message : "Could not rename label");
    }
  }

  async function handleDeleteLabel(id: string) {
    try {
      await api.deleteLabel(id);
      notify("Label deleted");
      if (typeof view === "object" && view.labelId === id) setView("inbox");
      void refreshCounts();
      void loadThreads(false);
    } catch (e) {
      notify(e instanceof Error ? e.message : "Could not delete label");
    }
  }

  async function handleSaveSettings(patch: Record<string, unknown>) {
    const res = await api.patchMe(patch);
    setUser(res.data.user);
  }

  // Keyboard shortcuts
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const target = e.target as HTMLElement;
      const typing = target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable;
      if (e.key === "/" && !typing) {
        e.preventDefault();
        searchRef.current?.focus();
        return;
      }
      if (typing || !user) return;
      if (e.key === "c") openCompose();
      else if (e.key === "j") setFocusIndex((i) => Math.min(threads.length - 1, i + 1));
      else if (e.key === "k") setFocusIndex((i) => Math.max(0, i - 1));
      else if (e.key === "x" && focusIndex >= 0 && threads[focusIndex]) toggleSelect(threads[focusIndex].id);
      else if (e.key === "e" && focusIndex >= 0 && threads[focusIndex]) void handleQuickAction(threads[focusIndex], "archive");
      else if (e.key === "Enter" && focusIndex >= 0 && threads[focusIndex]) void openThreadById(threads[focusIndex]);
      else if (e.key === "?") setHelpOpen((v) => !v);
      else if (e.key === "Escape") {
        setHelpOpen(false);
        setSettingsOpen(false);
        setAccountOpen(false);
        if (openThread) setOpenThread(null);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, threads, focusIndex, openThread]);

  if (booting) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-bg-app">
        <div className="flex items-center gap-3 text-text-secondary">
          <LogoMark size={32} />
          <span className="text-sm">Loading Mailbox…</span>
        </div>
      </div>
    );
  }

  if (!user) return <AuthScreen onAuthed={setUser} />;

  const emptyKey = searchQuery ? "search" : typeof view === "object" ? "label" : view;
  const empty = EMPTY_COPY[emptyKey] ?? EMPTY_COPY.inbox;
  const inTrashView = view === "trash";
  const inDraftsView = view === "drafts";

  return (
    <div className="flex h-screen flex-col bg-bg-app" data-density={density}>
      {/* Top bar */}
      <header className="no-print flex h-16 shrink-0 items-center gap-2 px-3 sm:gap-4 sm:px-4">
        <div className="flex items-center gap-1">
          <IconButton label={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"} onClick={() => { if (window.innerWidth < 768) setMobileNav((v) => !v); else setSidebarCollapsed((v) => !v); }}>
            <MenuIcon size={22} />
          </IconButton>
          <button type="button" className="flex items-center gap-2 rounded-full px-1 py-1 hover:bg-bg-hover" onClick={() => { setView("inbox"); setSearchQuery(""); setSearchInput(""); setOpenThread(null); }} aria-label="Mailbox home">
            <LogoMark size={30} />
            <span className="hidden text-[22px] font-normal tracking-tight text-text-secondary md:block">Mailbox</span>
          </button>
        </div>

        <form
          className="mx-auto flex w-full max-w-[720px] flex-1 items-center gap-2 rounded-full bg-bg-search px-4 py-2.5 focus-within:bg-white focus-within:shadow-[0_1px_6px_rgba(0,0,0,0.18)]"
          onSubmit={(e) => { e.preventDefault(); setSearchQuery(searchInput.trim()); setOpenThread(null); }}
          role="search"
        >
          <SearchIcon size={20} />
          <label htmlFor="mail-search" className="sr-only">Search mail</label>
          <input
            id="mail-search"
            ref={searchRef}
            className="min-w-0 flex-1 bg-transparent text-[15px] text-text-primary placeholder:text-text-muted focus:outline-none"
            placeholder="Search mail — try from:, subject:, is:unread"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
          />
          {searchInput ? (
            <button type="button" aria-label="Clear search" className="text-text-secondary hover:text-text-primary" onClick={() => { setSearchInput(""); setSearchQuery(""); }}>
              <XIcon size={18} />
            </button>
          ) : null}
        </form>

        <div className="flex items-center gap-0.5 sm:gap-1">
          <span className="relative hidden lg:block">
            <IconButton label="Help and shortcuts" onClick={() => setHelpOpen((v) => !v)}><HelpIcon size={22} /></IconButton>
          </span>
          <IconButton label="Filters" onClick={() => { setFilterPrefill(null); setFiltersOpen((v) => !v); }}>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M22 3H2l8 9.46V19l4 2v-8.54L22 3z" /></svg>
          </IconButton>
          <IconButton label="Settings" onClick={() => setSettingsOpen((v) => !v)}><GearIcon size={22} /></IconButton>
          <div className="relative">
            <button type="button" aria-label={`Account: ${user.name}`} aria-haspopup="menu" aria-expanded={accountOpen} onClick={() => setAccountOpen((v) => !v)} className="ml-1 rounded-full">
              <Avatar name={user.name} email={user.email} size={34} color={user.avatarColor} />
            </button>
            {accountOpen ? (
              <div role="menu" className="absolute right-0 top-12 z-40 w-72 rounded-2xl bg-white p-4 shadow-[0_4px_16px_rgba(0,0,0,0.18)]">
                <div className="flex flex-col items-center gap-1 text-center">
                  <Avatar name={user.name} email={user.email} size={56} color={user.avatarColor} />
                  <p className="mt-1 text-base font-medium">{user.name}</p>
                  <p className="text-sm text-text-secondary">{user.email}</p>
                  <Badge tone="accent">Simulated mailbox</Badge>
                </div>
                <div className="mt-4 flex flex-col gap-1 border-t border-border-subtle pt-3">
                  <button type="button" role="menuitem" className="rounded-full px-3 py-2 text-left text-sm hover:bg-bg-hover" onClick={() => { setSettingsOpen(true); setAccountOpen(false); }}>Profile &amp; settings</button>
                  <button type="button" role="menuitem" className="rounded-full px-3 py-2 text-left text-sm text-danger hover:bg-red-50" onClick={handleLogout}>Sign out</button>
                </div>
              </div>
            ) : null}
          </div>
        </div>
      </header>

      {user.vacationEnabled ? (
        <div className="no-print mx-4 mb-2 flex items-center gap-2 rounded-lg bg-accent-soft px-3 py-2 text-sm text-text-primary" role="status">
          <MailIcon size={16} />
          <span><strong>Vacation responder on (simulated):</strong> {user.vacationSubject || "Out of office"} — no automatic replies are actually sent.</span>
          <button type="button" className="ml-auto font-medium text-accent hover:underline" onClick={() => setSettingsOpen(true)}>Manage</button>
        </div>
      ) : null}

      <div className="flex min-h-0 flex-1">
        {/* Sidebar */}
        <aside className={`no-print hidden shrink-0 md:block ${sidebarCollapsed ? "w-16" : "w-64"}`} aria-label="Folders">
          <Sidebar
            view={view}
            counts={counts}
            labels={labels}
            collapsed={sidebarCollapsed}
            onNavigate={(v) => { setView(v); setOpenThread(null); setSearchQuery(""); setSearchInput(""); }}
            onCompose={() => openCompose()}
            onCreateLabel={handleCreateLabel}
            onRenameLabel={handleRenameLabel}
            onDeleteLabel={handleDeleteLabel}
          />
        </aside>

        {mobileNav ? (
          <div className="fixed inset-0 z-40 md:hidden">
            <button type="button" aria-label="Close navigation" className="absolute inset-0 bg-black/40" onClick={() => setMobileNav(false)} />
            <div className="absolute inset-y-0 left-0 w-72 bg-bg-app shadow-xl">
              <Sidebar
                view={view}
                counts={counts}
                labels={labels}
                collapsed={false}
                onNavigate={(v) => { setView(v); setOpenThread(null); setMobileNav(false); }}
                onCompose={() => { openCompose(); setMobileNav(false); }}
                onCreateLabel={handleCreateLabel}
                onRenameLabel={handleRenameLabel}
                onDeleteLabel={handleDeleteLabel}
              />
            </div>
          </div>
        ) : null}

        {/* Main panel */}
        <main className="flex min-w-0 flex-1 flex-col overflow-hidden rounded-tl-2xl bg-white">
          {openThread ? (
            <ThreadView
              thread={openThread}
              messages={openMessages}
              labels={labels}
              currentEmail={user.email}
              onBack={() => setOpenThread(null)}
              onAction={(a, p) => void handleThreadAction(a, p)}
              onReply={handleReply}
              onToggleStar={() => void handleToggleStar(openThread)}
            />
          ) : (
            <>
              <div className="no-print flex h-12 shrink-0 items-center gap-1 border-b border-border-subtle px-3">
                {selected.size > 0 ? (
                  <>
                    <span className="mr-1 text-sm font-medium">{selected.size} selected</span>
                    <IconButton label="Archive selected" onClick={() => void handleBulk("archive")}><ArchiveIcon size={19} /></IconButton>
                    <IconButton label="Move selected to trash" onClick={() => void handleBulk("trash")}><TrashIcon size={19} /></IconButton>
                    <IconButton label="Mark selected as read" onClick={() => void handleBulk("read")}><MailOpenIcon size={19} /></IconButton>
                    <IconButton label="Mark selected as unread" onClick={() => void handleBulk("unread")}><MailIcon size={19} /></IconButton>
                    <IconButton label="Star selected" onClick={() => void handleBulk("star")}><StarIcon size={19} /></IconButton>
                    {inTrashView ? <IconButton label="Restore selected" onClick={() => void handleBulk("restore")}><RestoreIconBtn /></IconButton> : null}
                    {inTrashView ? (
                      <button type="button" className="ml-1 rounded-full bg-red-50 px-3 py-1.5 text-sm font-medium text-danger hover:bg-red-100" onClick={() => void handleBulk("deleteForever")}>
                        Delete forever
                      </button>
                    ) : null}
                    <button type="button" className="ml-auto text-sm text-accent hover:underline" onClick={() => setSelected(new Set())}>Clear</button>
                  </>
                ) : (
                  <>
                    <h1 className="text-base font-medium text-text-primary">{viewTitle}</h1>
                    {searchQuery ? <Badge tone="accent">Search</Badge> : null}
                    {view === "outbox" ? <Badge tone="accent">Simulated delivery</Badge> : null}
                    <span className="ml-auto flex items-center gap-1">
                      <IconButton label="Refresh" onClick={() => void loadThreads(false)}><RefreshGlyph /></IconButton>
                      <span className="hidden text-xs text-text-muted sm:block">{threads.length} shown</span>
                    </span>
                  </>
                )}
              </div>

              <div className="min-h-0 flex-1 overflow-y-auto">
                {loading && threads.length === 0 ? (
                  <SkeletonRows count={10} />
                ) : listError ? (
                  <div className="flex flex-col items-center gap-3 px-6 py-20 text-center">
                    <p className="text-base font-medium text-danger">Could not load mail</p>
                    <p className="text-sm text-text-muted">{listError}</p>
                    <PrimaryButton onClick={() => void loadThreads(false)}>Retry</PrimaryButton>
                  </div>
                ) : threads.length === 0 ? (
                  <EmptyState
                    title={empty.title}
                    hint={empty.hint}
                    action={
                      view === "inbox" && !searchQuery ? (
                        <TextButton onClick={() => openCompose()}>Compose a message</TextButton>
                      ) : searchQuery ? (
                        <TextButton onClick={() => { setSearchQuery(""); setSearchInput(""); }}>Clear search</TextButton>
                      ) : undefined
                    }
                  />
                ) : (
                  <>
                    <ThreadList
                      threads={threads}
                      selected={selected}
                      density={density}
                      onToggleSelect={toggleSelect}
                      onOpen={(t) => {
                        if (inDraftsView) {
                          const draftMsg = openMessages; // placeholder, replaced below
                          void draftMsg;
                          void openDraftThread(t);
                        } else {
                          void openThreadById(t);
                        }
                      }}
                      onToggleStar={(t) => void handleToggleStar(t)}
                      onQuickAction={(t, a) => void handleQuickAction(t, a)}
                    />
                    {nextCursor ? (
                      <div className="flex justify-center py-4">
                        <button
                          type="button"
                          className="rounded-full border border-border-subtle px-4 py-2 text-sm font-medium text-accent hover:bg-bg-hover disabled:opacity-50"
                          disabled={loading}
                          onClick={() => void loadThreads(true)}
                        >
                          {loading ? "Loading…" : "Load more"}
                        </button>
                      </div>
                    ) : null}
                  </>
                )}
              </div>
            </>
          )}
        </main>
      </div>

      {/* Mobile compose FAB */}
      <button
        type="button"
        aria-label="Compose"
        className="no-print fixed bottom-5 right-5 z-40 flex h-14 w-14 items-center justify-center rounded-2xl bg-accent-soft text-text-primary shadow-lg md:hidden"
        onClick={() => openCompose()}
      >
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M12 20h9" /><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z" /></svg>
      </button>

      {compose ? (
        <ComposeWindow
          initial={compose}
          onClose={() => setCompose(null)}
          onDraftSaved={() => { void loadThreads(false); void refreshCounts(); }}
          onSent={({ simulatedExternal }) => {
            setCompose(null);
            notify(
              simulatedExternal.length
                ? `Message sent (simulated to ${simulatedExternal.join(", ")})`
                : "Message sent"
            );
            void loadThreads(false);
            void refreshCounts();
            if (openThread) void openThreadById(openThread);
          }}
          notify={notify}
        />
      ) : null}

      {settingsOpen ? (
        <SettingsPanel user={user} onClose={() => setSettingsOpen(false)} onSave={handleSaveSettings} notify={notify} />
      ) : null}

      {filtersOpen ? (
        <FiltersPanel
          labels={labels}
          prefill={filterPrefill}
          onClose={() => { setFiltersOpen(false); setFilterPrefill(null); }}
          onChanged={() => { void loadThreads(false); void refreshCounts(); }}
          notify={notify}
        />
      ) : null}

      {helpOpen ? (
        <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4" role="dialog" aria-label="Keyboard shortcuts">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-medium">Keyboard shortcuts</h2>
              <IconButton label="Close help" onClick={() => setHelpOpen(false)}><XIcon size={18} /></IconButton>
            </div>
            <dl className="flex flex-col gap-2 text-sm">
              {[
                ["c", "Compose new message"],
                ["j / k", "Move through thread list"],
                ["x", "Select focused thread"],
                ["e", "Archive focused thread"],
                ["Enter", "Open focused thread"],
                ["/", "Focus search"],
                ["?", "Toggle this help"],
                ["Esc", "Close dialog / go back"],
              ].map(([k, desc]) => (
                <div key={k} className="flex items-center justify-between">
                  <dt className="text-text-secondary">{desc}</dt>
                  <dd><kbd className="rounded border border-border-subtle bg-bg-hover px-2 py-0.5 font-mono text-xs">{k}</kbd></dd>
                </div>
              ))}
            </dl>
            <p className="mt-4 text-xs text-text-muted">Mailbox is a fictional reference clone. All mail is simulated locally; nothing is sent to real inboxes.</p>
          </div>
        </div>
      ) : null}

      {/* Toasts */}
      <div className="no-print fixed bottom-5 left-5 z-[60] flex flex-col gap-2" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} role="status" className="toast-in flex items-center gap-3 rounded-lg bg-[#202124] px-4 py-3 text-sm text-white shadow-lg">
            <span>{t.message}</span>
            {t.actionLabel ? (
              <button
                type="button"
                className="font-medium text-accent-soft hover:underline"
                onClick={() => { t.onAction?.(); setToasts((prev) => prev.filter((x) => x.id !== t.id)); }}
              >
                {t.actionLabel}
              </button>
            ) : null}
            <button type="button" aria-label="Dismiss notification" onClick={() => setToasts((prev) => prev.filter((x) => x.id !== t.id))}>
              <XIcon size={14} />
            </button>
          </div>
        ))}
      </div>

      {/* Focus hint for keyboard nav */}
      {focusIndex >= 0 && threads[focusIndex] && !openThread ? (
        <div className="no-print fixed bottom-5 right-5 z-30 hidden rounded-full bg-white px-3 py-1.5 text-xs text-text-secondary shadow md:block" role="status">
          Focused: {threads[focusIndex].subject || "(no subject)"} — Enter opens, x selects, e archives
        </div>
      ) : null}
    </div>
  );

  async function openDraftThread(t: ThreadSummary) {
    try {
      const res = await api.thread(t.id);
      const draft = res.data.messages.find((m) => m.kind === "draft") ?? res.data.messages[0];
      if (!draft) return;
      setCompose({
        draftId: draft.id,
        threadId: t.id,
        to: draft.toEmails.join(", "),
        cc: draft.ccEmails.join(", "),
        bcc: draft.bccEmails.join(", "),
        subject: draft.subject,
        body: draft.body,
        attachments: draft.attachments ?? [],
      });
    } catch (e) {
      notify(e instanceof Error ? e.message : "Could not open draft");
    }
  }
}

function RefreshGlyph() {
  return (
    <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M21 12a9 9 0 1 1-2.64-6.36L21 8" /><path d="M21 3v5h-5" />
    </svg>
  );
}

function RestoreIconBtn() {
  return (
    <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" /><path d="M3 3v5h5" />
    </svg>
  );
}

// Re-exported for tree-shaking clarity in tests
export { ChevronLeftIcon as _ChevronLeftIcon, CheckIcon as _CheckIcon, ClockIcon as _ClockIcon, TagIcon as _TagIcon };
