# Mailbox — Feature Matrix

Fictional brand **Mailbox** (inspired by Gmail, not affiliated). All mail is simulated locally; no real email is ever sent. `.test` domains only.

Tiers: 0 = core loop, 1 = product completeness, 2 = depth, 3 = polish.

| # | Feature | Actor | Workflow steps | Data / API | UI surface | Edge cases | Tier |
|---|---------|-------|----------------|------------|------------|------------|------|
| 1 | Register | Guest | Enter name/email/password → 201 + httpOnly cookie → inbox | `POST /api/auth/register` (bcrypt cost 12, jose JWT) | Auth screen | Duplicate email 409; weak password 400; unknown fields 400 (`.strict()`) | 0 |
| 2 | Login | Guest | Email/password → cookie → inbox | `POST /api/auth/login` | Auth screen | Wrong password 401 (generic message); missing fields 400 | 0 |
| 3 | Logout | User | Click avatar menu → Logout → cookie cleared → auth screen | `POST /api/auth/logout` | Account menu | Reusing old cookie after logout still valid JWT-wise but UI re-checks `/me`; server stateless | 0 |
| 4 | Session restore (`/me`) | User | App boot → `GET /me` → `{user}` or `{user:null}` 200 | `GET /api/auth/me` | Boot gate | Never 401 on `/me` (load-bearing for client boot) | 0 |
| 5 | Inbox list | Owner | Open Inbox → threads newest first, unread bold, snippet, date | `GET /api/threads?folder=inbox` cursor paginated | Thread list rows | Empty inbox → empty state; trashed/spam excluded | 0 |
| 6 | Thread view | Owner | Click row → subject header, messages stacked, reply bar | `GET /api/threads/:id` | Thread view | Other user's thread → 404 (ownership hiding); marks read | 0 |
| 7 | Compose new mail | Owner | Compose → To/Cc/Bcc/Subject/Body → Send | `POST /api/messages` (send) | Compose window bottom-right | Missing recipient 400; invalid email 400 | 0 |
| 8 | Save draft | Owner | Compose → Close/Save → draft in Drafts | `POST /api/messages` (draft) / `PATCH /api/messages/:id` | Compose window, Drafts folder | Empty draft allowed; discard deletes | 0 |
| 9 | Send → Sent + delivery | Owner | Send → appears in Sent; local recipient gets Inbox copy; external → Outbox (simulated) | `POST /api/messages` + adapter | Sent folder, Outbox view badge | Self-send; multiple recipients; Bcc hidden from recipients | 0 |
| 10 | Reply / Reply-all / Forward | Owner | Thread view → Reply → prefilled compose → Send appends to thread | `POST /api/messages` with `threadId` | Thread view actions | Reply-all includes Cc; forward prefixes `Fwd:` | 0 |
| 11 | Mark read / unread | Owner | Row checkbox/menu or thread view → toggle | `PATCH /api/threads/:id` `{read}` | Row + toolbar | Opening thread auto-marks read | 0 |
| 12 | Star / unstar | Owner | Star icon on row or thread → Starred view updates | `PATCH /api/threads/:id` `{starred}` | Row star, Starred folder | Starred survives archive/trash moves | 0 |
| 13 | Archive | Owner | Archive button → leaves Inbox, stays in All Mail | `PATCH /api/threads/:id` `{folder:"all"}` | Toolbar, row hover | Archived thread still searchable | 0 |
| 14 | Move to Trash | Owner | Trash button → Trash folder | `PATCH /api/threads/:id` `{folder:"trash"}` | Toolbar | Trash auto-purge simulated (30d label) | 0 |
| 15 | Restore from Trash | Owner | Trash view → Restore → back to previous folder (Inbox) | `PATCH /api/threads/:id` `{folder:"inbox"}` | Trash view | Restore from Spam → Inbox | 0 |
| 16 | Delete forever | Owner | Trash view → Delete forever → gone | `DELETE /api/threads/:id` | Trash view | Only allowed from Trash; elsewhere 409 | 0 |
| 17 | Folders: Inbox/Starred/Snoozed/Sent/Drafts/Trash/Spam/All Mail/Outbox | Owner | Sidebar click → filtered list + unread counts | `GET /api/threads?folder=…`, `GET /api/counts` | Left sidebar with counts | Snoozed hidden from Inbox until `snoozeUntil`; Spam simulated | 0 |
| 18 | Snooze (tomorrow / next week) | Owner | Snooze menu → thread leaves Inbox, reappears at date | `PATCH /api/threads/:id` `{snoozedUntil}` | Row clock menu, Snoozed folder | Snoozed past-due returns to Inbox on read | 1 |
| 19 | Labels CRUD | Owner | Create label (name+color) → rename/delete via menu | `POST/PATCH/DELETE /api/labels` | Sidebar labels + manage menu | Duplicate name 409; system labels locked | 1 |
| 20 | Apply/remove label per thread | Owner | Label menu on row/thread → toggle | `PATCH /api/threads/:id` `{labelIds}` | Row/thread label menu | Unknown label id 400 | 1 |
| 21 | Label filter view | Owner | Click label in sidebar → threads with label | `GET /api/threads?labelId=…` | Sidebar | Empty label → empty state | 1 |
| 22 | Search (free text) | Owner | Type in top bar → results across subject/body/from | `GET /api/threads?q=…` escaped regex, ≤50 | Top search bar | `q=".*"` treated literally; min 2 chars | 1 |
| 23 | Search operators | Owner | `from:`, `subject:`, `is:unread`, `is:starred`, `in:inbox` subset | Same endpoint, parsed server-side | Search bar | Unknown operator falls back to free text | 1 |
| 24 | Bulk actions | Owner | Select checkboxes → Archive/Trash/Read/Star/Label bar | `POST /api/threads/bulk` | Selection toolbar | Partial failures reported per-id | 1 |
| 25 | Mute thread (simulated) | Owner | Thread menu → Mute → badge "Muted", auto-archive new mail simulated | `PATCH /api/threads/:id` `{muted}` | Thread view menu | Unmute restores | 2 |
| 26 | Move to Spam / Not spam | Owner | Report spam → Spam folder; Not spam → Inbox | `PATCH /api/threads/:id` `{folder:"spam"}` | Thread menu | Simulated classification only | 2 |
| 27 | Density toggle | Owner | Settings → Display density Comfortable/Compact | `PATCH /api/auth/me` settings | Settings panel | Row height token switches | 2 |
| 28 | Profile edit | Owner | Settings → display name, avatar color | `PATCH /api/auth/me` | Settings panel, avatar | Name 1–60 chars | 1 |
| 29 | Vacation responder (simulated toggle) | Owner | Settings → on/off + subject/message stored, banner shown | `PATCH /api/auth/me` settings | Settings panel, banner | No real auto-replies sent (simulated) | 2 |
| 30 | Settings panel (quick) | Owner | Gear icon → density, theme note, profile link | UI panel over `PATCH /me` | Top bar gear | — | 2 |
| 31 | Keyboard shortcuts | Owner | `c` compose, `j/k` navigate, `x` select, `e` archive, `/` search, `g i` inbox | Client-only over same APIs | Global | Ignored while typing in inputs | 3 |
| 32 | Undo send (simulated toast) | Owner | Send → toast with Undo (5s) → retracts to draft | `DELETE` sent message / draft restore | Toast | After window, stays sent | 3 |
| 33 | Toasts for actions | Owner | Archive/star/delete confirmations | Client toast system | Bottom-left | Errors surface server message | 3 |
| 34 | Loading skeletons | Owner | List/thread loading mirrors geometry | Client | List + thread | — | 3 |
| 35 | Empty states | Owner | Every folder/label/search empty → icon + copy + CTA | Client | List area | — | 3 |
| 36 | Error states + retry | Owner | Failed fetch → panel error + Retry | Client | List area | 401 → back to auth screen | 3 |
| 37 | Pagination (Load more) | Owner | Scroll/button → next cursor page, no dupes | Cursor `{lastAt,_id}` base64 | List footer | Clamp limit 1–100 server-side | 1 |
| 38 | Unread counts | Owner | Sidebar badges update after actions | `GET /api/counts` | Sidebar | Drafts count = drafts; Trash count | 1 |
| 39 | Attachments (simulated metadata) | Owner | Compose attach (filename/size simulated) → shown in thread | `attachments[]` on message | Compose + thread | No real upload; size capped simulated | 2 |
| 40 | Print thread (simulated) | Owner | Thread menu → Print → print stylesheet view | Client `window.print` | Thread view | — | 3 |
| 41 | Help / shortcuts panel | Owner | `?` button → shortcuts list dialog | Client | Top bar | — | 3 |
| 42 | Health endpoint | Ops | `GET /api/health` → `{ok:true}` | `GET /api/health` | — | DB down → 503 | 1 |
| 43 | Ownership hiding | Attacker | Other user's thread id → 404 everywhere | Service-layer owner check | — | No existence leak | 0 |
| 44 | Validation envelope | Client | Bad body → 400 `{error:{code,message,details}}` | Zod `.strict()` everywhere | Forms show field errors | Locked PATCH fields → 400 | 0 |
| 45 | Seed world | Demo user | `npm run seed` ×2 idempotent; 30–50 threads, 12 senders, labels, drafts, sent, spam, snoozed | `scripts/seed.ts` upsert by `seedKey` | First load alive | Second run = no-op counts | 0 |
| 46 | Responsive layout | Owner | <1024px icon rail; <768px single pane + back nav | CSS tokens/breakpoints | All screens | Touch targets ≥40px on mobile | 2 |
| 47 | Avatar colors | Owner | Deterministic hue from email/name initials | Client `Avatar` | Rows, thread, settings | — | 3 |
| 48 | Date formatting | Owner | Today → time; week → weekday; older → date | Client util | Rows | — | 3 |
| 49 | Cc/Bcc fields toggle | Owner | Compose → Cc/Bcc links reveal fields | Client + API | Compose window | Bcc stripped for recipients | 1 |
| 50 | Discard draft | Owner | Compose trash icon → confirm → draft deleted | `DELETE /api/messages/:id` | Compose window | Unsent new compose just closes | 1 |
| 51 | Filters and rules engine (simulated) | Owner | Settings → Filters → create filter (criteria + actions) → new simulated mail arrives labelled/starred/archived per rules; "Filter messages like this" from thread menu; Run on matching existing threads | `GET/POST /api/filters`, `PATCH/DELETE /api/filters/:id`, `POST /api/filters/:id/run`; evaluated in `message-service` on local delivery | Filters panel (funnel icon), thread More menu | Owner-scoped; unknown label id 400; disabled filters stop applying; creation-order evaluation; escaped substring matching only | 1 |
| 52 | Multiple signatures | Owner | Settings → Signatures → create/edit/delete (max 3), set new-mail and reply defaults → compose appends default signature, footer picker switches/removes | `PATCH /api/auth/me` `{signatures, defaultSignatureId, defaultReplySignatureId}` | Settings panel, compose footer | >3 or duplicate ids 400; defaults must reference existing ids; empty list = no insertion; drafts round-trip body unchanged | 1 |
