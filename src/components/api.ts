export interface ApiUser {
  id: string;
  email: string;
  name: string;
  avatarColor: string;
  density: "comfortable" | "compact";
  vacationEnabled: boolean;
  vacationSubject: string;
  vacationMessage: string;
  createdAt: string;
}

export interface LabelInfo {
  id: string;
  name: string;
  color: string;
  count?: number;
}

export interface ThreadSummary {
  id: string;
  subject: string;
  participants: string[];
  folder: string;
  isRead: boolean;
  isStarred: boolean;
  isMuted: boolean;
  snoozedUntil: string | null;
  labelIds: string[];
  labels: LabelInfo[];
  lastMessageAt: string;
  lastFromName: string;
  lastFromEmail: string;
  snippet: string;
  messageCount: number;
}

export interface AttachmentInfo {
  filename: string;
  sizeBytes: number;
  mime: string;
}

export interface MessageInfo {
  id: string;
  threadId: string;
  fromEmail: string;
  fromName: string;
  toEmails: string[];
  ccEmails: string[];
  bccEmails: string[];
  subject: string;
  body: string;
  kind: string;
  attachments: AttachmentInfo[];
  createdAt: string;
}

export interface FilterCriteriaInfo {
  from: string;
  to: string;
  subject: string;
  hasWords: string;
  hasAttachment: boolean;
}

export interface FilterActionsInfo {
  skipInbox: boolean;
  applyLabelIds: string[];
  star: boolean;
  markRead: boolean;
  mute: boolean;
  moveToSpam: boolean;
  neverSpam: boolean;
}

export interface FilterInfo {
  id: string;
  criteria: FilterCriteriaInfo;
  actions: FilterActionsInfo;
  enabled: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Counts {
  inboxUnread: number;
  starred: number;
  snoozed: number;
  sent: number;
  drafts: number;
  trash: number;
  spam: number;
  outbox: number;
  labels: LabelInfo[];
}

interface Envelope<T> {
  ok: boolean;
  data?: T;
  meta?: { nextCursor?: string | null };
  error?: { code: string; message: string; details?: unknown };
}

export async function apiFetch<T>(path: string, init?: RequestInit): Promise<{ data: T; meta?: Envelope<T>["meta"] }> {
  const res = await fetch(path, {
    credentials: "same-origin",
    headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
    ...init,
  });
  const body = (await res.json().catch(() => null)) as Envelope<T> | null;
  if (!res.ok || !body?.ok) {
    const msg = body?.error?.message ?? `Request failed (${res.status})`;
    throw new Error(msg);
  }
  return { data: body.data as T, meta: body.meta };
}

export const api = {
  me: () => apiFetch<{ user: ApiUser | null }>("/api/auth/me"),
  register: (name: string, email: string, password: string) =>
    apiFetch<{ user: ApiUser }>("/api/auth/register", { method: "POST", body: JSON.stringify({ name, email, password }) }),
  login: (email: string, password: string) =>
    apiFetch<{ user: ApiUser }>("/api/auth/login", { method: "POST", body: JSON.stringify({ email, password }) }),
  logout: () => apiFetch<{ loggedOut: boolean }>("/api/auth/logout", { method: "POST", body: "{}" }),
  patchMe: (patch: Record<string, unknown>) =>
    apiFetch<{ user: ApiUser }>("/api/auth/me", { method: "PATCH", body: JSON.stringify(patch) }),
  threads: (folder: string, opts?: { labelId?: string; q?: string; cursor?: string; limit?: number }) => {
    const sp = new URLSearchParams({ folder, limit: String(opts?.limit ?? 25) });
    if (opts?.labelId) sp.set("labelId", opts.labelId);
    if (opts?.q) sp.set("q", opts.q);
    if (opts?.cursor) sp.set("cursor", opts.cursor);
    return apiFetch<ThreadSummary[]>(`/api/threads?${sp.toString()}`);
  },
  thread: (id: string) => apiFetch<{ thread: ThreadSummary; messages: MessageInfo[] }>(`/api/threads/${id}`),
  patchThread: (id: string, patch: Record<string, unknown>) =>
    apiFetch<{ thread: ThreadSummary }>(`/api/threads/${id}`, { method: "PATCH", body: JSON.stringify(patch) }),
  deleteThread: (id: string) => apiFetch<{ id: string; deleted: boolean }>(`/api/threads/${id}`, { method: "DELETE" }),
  bulk: (ids: string[], action: string) =>
    apiFetch<{ results: { id: string; ok: boolean; error?: string }[] }>("/api/threads", {
      method: "POST",
      body: JSON.stringify({ ids, action }),
    }),
  counts: () => apiFetch<Counts>("/api/counts"),
  labels: () => apiFetch<LabelInfo[]>("/api/labels"),
  createLabel: (name: string, color: string) =>
    apiFetch<{ label: LabelInfo }>("/api/labels", { method: "POST", body: JSON.stringify({ name, color }) }),
  patchLabel: (id: string, patch: Record<string, unknown>) =>
    apiFetch<{ label: LabelInfo }>(`/api/labels/${id}`, { method: "PATCH", body: JSON.stringify(patch) }),
  deleteLabel: (id: string) => apiFetch<{ id: string; deleted: boolean }>(`/api/labels/${id}`, { method: "DELETE" }),
  createMessage: (payload: Record<string, unknown>) =>
    apiFetch<{ message: MessageInfo; threadId: string; delivery: { deliveredLocally: string[]; simulatedExternal: string[] } | null }>(
      "/api/messages",
      { method: "POST", body: JSON.stringify(payload) }
    ),
  patchDraft: (id: string, patch: Record<string, unknown>) =>
    apiFetch<{ message: MessageInfo }>(`/api/messages/${id}`, { method: "PATCH", body: JSON.stringify(patch) }),
  deleteMessage: (id: string) => apiFetch<{ id: string; deleted: boolean }>(`/api/messages/${id}`, { method: "DELETE" }),
  sendDraft: (id: string) =>
    apiFetch<{ message: MessageInfo; threadId: string }>(`/api/messages/${id}`, {
      method: "POST",
      body: JSON.stringify({ action: "send" }),
    }),
  filters: () => apiFetch<FilterInfo[]>("/api/filters"),
  createFilter: (payload: { criteria: FilterCriteriaInfo; actions: FilterActionsInfo; enabled?: boolean }) =>
    apiFetch<{ filter: FilterInfo }>("/api/filters", { method: "POST", body: JSON.stringify(payload) }),
  patchFilter: (id: string, patch: Record<string, unknown>) =>
    apiFetch<{ filter: FilterInfo }>(`/api/filters/${id}`, { method: "PATCH", body: JSON.stringify(patch) }),
  deleteFilter: (id: string) => apiFetch<{ id: string; deleted: boolean }>(`/api/filters/${id}`, { method: "DELETE" }),
  runFilter: (id: string) =>
    apiFetch<{ id: string; matched: number; updated: number }>(`/api/filters/${id}/run`, { method: "POST", body: "{}" }),
};
