# Mailbox — Gmail-inspired reference clone

An independent reference implementation inspired by Gmail's desktop web client, built for learning. **Not affiliated with or endorsed by Google.** All people, companies, and mail are fictional (`.test` domains). No real logos or assets are used; the visual language (light theme, left label sidebar, top search bar, thread rows, bottom-right compose window) is recreated from observation.

**Simulation boundary (important): no real email is ever sent.** Sending is simulated locally: messages to local users appear in their inbox; messages to external addresses are recorded in a clearly-labeled **Outbox** view. See [Simulation boundary](#simulation-boundary).

## Features

**Auth** — register / login / logout / session restore (`/me` returns `{user:null}` with 200 when signed out), bcryptjs (cost 12) password hashing, `jose` JWT in an httpOnly cookie, display name + deterministic avatar color.

**Mail core** — threads + messages model (thread grouping by subject/participants, from/to/cc/bcc, timestamps, snippets, message counts). Compose window (bottom-right, minimize/expand, Cc/Bcc reveal, simulated attachments metadata), save draft / autosave-on-close / discard, send draft, reply / reply-all / forward prefill.

**Folders & views** — Inbox (unread counts), Starred, Snoozed (simulated snooze-until dates; expired snoozes resurface), Sent, Drafts, Trash, Spam (simulated), All Mail, Outbox (simulated external delivery).

**Thread actions** — mark read/unread (opening a thread marks it read), star/unstar, archive, move to trash, restore, delete forever (Trash only, 409 elsewhere), snooze (tomorrow / next week), mute (simulated), report spam / not spam, bulk actions with per-id results, undo toasts.

**Labels** — create (name + color), rename, delete, apply/remove per thread, label filter views with counts.

**Search** — free text across subject/body/from with `escapeRegex` safety, plus operators `from:`, `subject:`, `is:unread`, `is:starred`, `in:<folder>`.

**Settings** — display density (comfortable/compact row-height token), profile edit (name, avatar color), vacation responder toggle (simulated — stored, banner shown, no auto-replies sent).

**Polish** — keyboard shortcuts (`c`, `j`/`k`, `x`, `e`, `/`, `?`, `Esc`), loading skeletons mirroring row geometry, empty/error states with retry, toasts, print stylesheet, responsive layout (icon rail <1024px, drawer nav + FAB compose on mobile), inline SVG icon system (no emoji chrome).

## Scalability notes

- **Modular monolith**: thin routes (validate → `requireUser` → service → envelope) <80 lines; services own business logic + authorization; repositories/models separate (`src/lib/models.ts`, `src/lib/services/*`).
- **Indexes match queries**: compound `{ownerId, folder, lastMessageAt:-1, _id:-1}` for folder feeds, `{ownerId, isStarred, lastMessageAt}` for Starred, `{ownerId, labelIds, lastMessageAt}` for label views, `{threadId, createdAt, _id}` for thread messages.
- **Cursor pagination** (opaque base64 `{lastAt,_id}`) with server-side clamp `limit ∈ [1,100]`; fetch `limit+1` to compute `nextCursor`.
- **Lean queries + batched hydration**: `.lean()` + projections everywhere, labels hydrated with one `$in` query + `Map` (no `.populate()`, no N+1). ≤5 queries per request.
- **Stateless auth**: JWT cookie sessions, no server memory; ownership-hiding 404s enforced in services (only the owner sees a thread).
- **Zod `.strict()` at every boundary**; PATCH schemas lock identity fields (`ownerId`, `email`, `id`, …) by omission → 400; empty PATCHes rejected.
- **Central error envelope** `{ok, data, meta}` / `{ok:false, error:{code,message,details}}` with 400/401/403/404/409 mapping; Mongoose 11000 → 409, CastError → 400.
- **Event seam**: services `publish()` event-shaped payloads (`lib/events.ts`) — currently a logged no-op; a realtime gateway can fan out later without touching services/routes.
- **Adapter seam**: `SimulatedMailAdapter` (`lib/services/mail-adapter.ts`) implements the `MailAdapter` interface; a real SMTP/API adapter drops in without route changes.
- For production: swap local Mongo for Atlas/sharding via `lib/db.ts` only, add rate limiting on auth/search, real mail adapter, object storage for attachments, and SSE/WebSocket behind `publish()`.

## Setup

Prerequisites: Node 22+, local MongoDB running on `127.0.0.1:27017`.

```bash
npm install
cp .env.example .env.local   # edit JWT_SECRET (≥32 chars)
npm run seed                 # idempotent; safe to run twice
npm run dev                  # http://127.0.0.1:4003
# or: npm run build && npm start
```

## Environment

| Variable | Required | Example | Purpose |
|----------|----------|---------|---------|
| `MONGODB_URI` | yes | `mongodb://127.0.0.1:27017/gmail_ref` | Mongo connection string (own `<slug>_ref` DB) |
| `JWT_SECRET` | yes (≥32 chars) | `dev-only-secret-change-me-before-deploying-32chars` | Signs session JWTs |
| `PORT` | no (default 4003) | `4003` | Assigned port for this clone |

## Demo accounts

Seeded by `npm run seed` (bcrypt-hashed; plaintext shown here only):

| Email | Password | Role | Try first |
|-------|----------|------|-----------|
| `demo@mailbox.test` | `Demo1234!` | Mailbox owner (Alex Rivera) | Browse Inbox (9 unread), open "Q3 planning kickoff", star/snooze/label a thread |
| `maya@northwind.test` | `Demo1234!` | Second local user (Maya Chen) | Send mail from demo to Maya and watch it land in her inbox |

Seeded world: **40 threads / 44 messages** for the demo user across Inbox, Starred, Snoozed, Sent, Drafts, Trash, Spam, All Mail; 3 labels (Work, Personal, Receipts); 12 fictional senders. Running `npm run seed` twice is a no-op (upsert by `seedKey`).

## Checks

```bash
npm run lint && npm run typecheck && npm test && npm run build && npm run seed && npm run seed
npm start &  # port 4003
BASE_URL=http://127.0.0.1:4003 npm run smoke   # 65 HTTP assertions
```

## API

| Method | Path | Auth | Summary |
|--------|------|------|---------|
| GET | `/api/health` | no | `{status:"healthy"}` (503 if DB down) |
| POST | `/api/auth/register` | no | Create account → 201 + cookie; duplicate → 409 |
| POST | `/api/auth/login` | no | Login → cookie; bad credentials → 401 |
| POST | `/api/auth/logout` | cookie | Clear session cookie |
| GET | `/api/auth/me` | optional | `{user}` or `{user:null}` (always 200) |
| PATCH | `/api/auth/me` | yes | Profile/density/vacation settings (locked fields → 400) |
| GET | `/api/threads?folder=&labelId=&q=&limit=&cursor=` | yes | Paginated thread list + `meta.nextCursor` |
| GET | `/api/threads/:id` | yes (owner) | Thread + messages; marks read; others → 404 |
| PATCH | `/api/threads/:id` | yes (owner) | `{read,starred,muted,folder,snoozedUntil,labelIds}` |
| DELETE | `/api/threads/:id` | yes (owner) | Delete forever (Trash only, else 409) |
| POST | `/api/threads` | yes | Bulk actions `{ids, action}` → per-id results |
| POST | `/api/messages` | yes | Compose `{to,cc,bcc,subject,body,mode,threadId,attachments}` → send or draft |
| PATCH | `/api/messages/:id` | yes (owner) | Edit draft |
| DELETE | `/api/messages/:id` | yes (owner) | Delete message/draft (thread removed when empty) |
| POST | `/api/messages/:id` | yes (owner) | `{action:"send"}` sends a draft |
| GET/POST | `/api/labels` | yes | List / create labels (duplicate name → 409) |
| PATCH/DELETE | `/api/labels/:id` | yes (owner) | Rename/recolor / delete label |
| GET | `/api/counts` | yes | Folder unread/total counts + label counts |

Errors: `{ok:false, error:{code,message,details?}}` — 400 validation, 401 unauthenticated, 403 forbidden, 404 not found **or hidden by ownership**, 409 conflict, 503 DB unavailable.

## Simulation boundary

- **Real**: auth (bcrypt + JWT cookie), authorization/ownership hiding, thread/message/label CRUD, search parsing, pagination, counts, settings persistence.
- **Simulated**: mail *delivery* (local inbox copies + Outbox records via `SimulatedMailAdapter` — no SMTP, no network mail), snooze resurfacing (date comparison on read), spam classification (manual move only), mute (flag only), vacation responder (stored + banner; no auto-replies), attachments (filename/size metadata only, no upload/storage), undo-send (client toast window).
- The seam is `src/lib/services/mail-adapter.ts` (`MailAdapter` interface) and `src/lib/events.ts` (`publish()`).

## Known limitations

- No realtime push: counts poll every 30s; lists refresh on navigation/actions.
- Search is regex/substring over a bounded page window (≤100 threads scanned per page), not a full-text index.
- Attachments store metadata only; file bytes are never uploaded or persisted.
- Snooze expiry is evaluated lazily on list reads (no background job).
- Single-device sessions: logout clears the cookie; a copied JWT remains valid until expiry (7 days).
- Print uses the browser print stylesheet; no PDF generation.
