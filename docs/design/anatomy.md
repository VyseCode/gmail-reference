# Mailbox — Anatomy Map (Gmail-inspired desktop web)

Fictional brand "Mailbox". Visual language recreated from observation; no copied assets.

## Layout regions
- **Top bar (64px)**: left — hamburger + logo mark + "Mailbox" wordmark; center — pill search bar (max-width ~720px, `#f0f4f9` bg, 24px radius); right — help, settings gear, avatar.
- **Left sidebar (256px, `#f6f8fc` app bg)**: Compose button (pill, `#c2e7ff` bg, shadow), nav list (Inbox, Starred, Snoozed, Sent, Drafts, Outbox, Spam, Trash, All Mail) with 20px icons, unread count pills right-aligned; Labels section below with color dots + "Manage labels".
- **Main panel (white, 16px radius top-left)**: toolbar row (back, archive, trash, snooze, labels, more; selection bar replaces it when rows selected), then thread rows.
- **Thread rows**: 40px comfortable / 32px compact; checkbox, star, avatar/sender (225px), subject + snippet, label chips, date right. Unread = bold + white bg; read = `#f2f6fc` bg. Hover reveals trailing actions (archive/trash/snooze).
- **Thread view**: subject 22px, message cards with avatar, name, "to me" line, date; reply/forward buttons bottom.
- **Compose window**: fixed bottom-right, 500px wide, header `#f2f6fc` with minimize/close, To/Cc/Bcc/Subject fields, body textarea, Send pill button (`#0b57d0`) + attach/discard icons.
- **Settings panel**: right slide-over 320px (density, profile, vacation responder simulated).
- **Toasts**: bottom-left dark pills.

## Tokens (globals.css `:root`, light theme)
- `--bg-app:#f6f8fc`, `--bg-panel:#ffffff`, `--bg-hover:#f2f6fc`, `--bg-active:#d3e3fd`, `--bg-search:#f0f4f9`
- `--text-primary:#1f1f1f`, `--text-secondary:#444746`, `--text-muted:#5f6368`
- `--border-subtle:#e3e8f0`, `--accent:#0b57d0`, `--accent-soft:#c2e7ff`, `--danger:#b3261e`, `--star:#f4b400`
- Font: system sans stack (Roboto-like metrics via system-ui). Radius: rows 0, panels 16px, pills 24px, compose 8px top.
- Density: `--row-h:40px` comfortable, `32px` compact (settings toggle).

## Icons
Inline SVG 24px grid, 20px in nav/rows, stroke 1.8, `currentColor`. No emoji chrome.

## Responsive
≥1024 full sidebar; 768–1023 icon-only rail (56px); <768 single pane, sidebar becomes drawer via hamburger, compose full-screen.
