# `mail.betterpangasinan.org` — System & Visual Design Reference

> **Project:** Better Pangasinan Webmail (`mail.betterpangasinan.org`)  
> **Parent Brand:** [Better Pangasinan](https://www.betterpangasinan.org/) (`Independent civic technology`)  
> **Core Stack:** Next.js (App Router, TypeScript) · Cloudflare Pages · Cloudflare D1 (SQLite + FTS5) · Cloudflare R2 · Drizzle ORM · Clerk (Auth & Admin Allowlist) · Resend (Send & Receive)

---

## 1. Executive Summary & Goals

`mail.betterpangasinan.org` is a full-featured, Gmail-caliber webmail client for the **Better Pangasinan** civic technology initiative. It enables authorized team members to **send, receive, compose, thread, search, and organize** emails for `@betterpangasinan.org` mailboxes (such as `support@betterpangasinan.org`, `partnerships@betterpangasinan.org`, and `notifications@betterpangasinan.org`) using **Resend** as the email transport/receiving provider and **Clerk** for authentication.

Its visual identity, color system, typography, spacing, and editorial civic-tech tone must be **100% consistent** with `https://www.betterpangasinan.org/`.

---

## 2. Brand & Visual Design System (Parity with `betterpangasinan.org`)

`www.betterpangasinan.org` uses a clean, authoritative **modern civic-tech** aesthetic: a cool slate-white canvas (`#f3f6fa`), crisp white cards (`#ffffff`) with subtle navy-tinted shadows, institutional deep navy (`#01407f`) headers/heroes, and warm sunlit Pangasinan gold (`#fbc711`) primary CTAs.

### 2.1 Color Palette & CSS Custom Properties

All UI components in `mail.betterpangasinan.org` must use these exact design tokens extracted from `betterpangasinan.org` (`assets/style.css` & `assets/design-system/tokens.css`):

| Token Name | Hex / Value | Role & Usage in `mail.betterpangasinan.org` |
|---|---|---|
| `--blue-deep` / `--bp-primary` | `#01407f` | Header `3px` bottom border, active nav text, primary headings, thread view badges, auth hero backdrop, default avatar bg |
| `--blue-bright` / `--bp-primary-bright` | `#1a6fd1` | Unread dot indicator, hyperlinks, checked checkboxes, active inline icons, focus/hover accents |
| `--gold` / `--bp-accent` | `#fbc711` | Primary **Compose** button fill, primary modal CTAs, starred icon active fill, hero eyebrow, `--focus-ring-on-dark` |
| `--gold-hover` | `#ffd63c` | Hover state for `.btn-primary` and Compose button |
| `--gold-on-text` | `#2b1f00` | High-contrast dark ink used on `#fbc711` buttons |
| `--gold-ink` | `#8a6400` | Accessible gold text/borders, active label/status chips, `--focus-ring`, callout left borders |
| `--gold-soft` | `#fdf1cd` | Active sidebar folder/nav pill background, important/notice banners, search filter chips |
| `--brown-earth` | `#74381c` | Secondary civic accent, archive/community label tags, notice medallion icons |
| `--brown-soft` | `#f3e6dd` | Soft earth notice banner background (paired with `#e6d0bf` border) |
| `--bg` | `#f3f6fa` | Global application shell canvas (`<body>` background) |
| `--paper` | `#ffffff` | Top header, email list surface, reading pane, compose modal, dropdowns, inputs |
| `--surface-muted` | `#e8eef4` | Hovered email rows, secondary toolbars, attachment chips, collapsed message headers |
| `--blue-soft` | `#e9eff7` | Selected email row tint, icon containers, active sub-nav items, security/SPF chips |
| `--ink` | `#13202c` | Primary text (unread subjects, sender names, email body copy, input values) |
| `--ink-soft` | `#4b5b6b` | Secondary text (read snippets, timestamps, CC/BCC metadata, helper text) |
| `--line` | `#dbe3ec` | Hairline `1px` borders between email rows, panes, cards, and table dividers |
| `--line-strong` | `#9caab7` | Form inputs, search bar border, checkboxes, dashed attachment dropzones |

#### Semantic & Status Colors (Aligned with `betterpangasinan.org`)
- **Danger / Bounce / Spam / Delete:** `#b92f2a` (banner) / `#c9342f` (alert icon), `#fbe1df` (soft fill), `#a52621` (text on soft)
- **Success / Delivered / Verified:** `#2c6e49` (text/icon), `#e6f4ec` (soft fill)
- **Warning / External Sender / Unverified:** `#976300` (amber text), `#fdf1cd` (soft fill)
- **Scheduled / Snoozed:** `#6a4c93` (purple badge), `#f2eef8` (soft fill)
- **Teal / Civic Desk:** `#167c80`

> **Theme Mode:** Light-mode first (`#f3f6fa` canvas, `#ffffff` surfaces), matching `betterpangasinan.org`. Inverted `#01407f` deep-navy surfaces are used for the Sign-In hero and brand headers with `#ffffff` / `#e3ecf8` text.

---

### 2.2 Typography

Match the Google Fonts stack loaded on `betterpangasinan.org`:

- **Display / UI / Headings (`--font-display`):** `"Plus Jakarta Sans", "Helvetica Neue", Arial, sans-serif` (weights: `500, 600, 700, 800`)
  - Used for: App wordmark, buttons, sidebar folders, email subjects, modal titles, form controls, navigation tabs.
- **Body / Reading (`--font-body`):** `"Inter", "Helvetica Neue", Arial, sans-serif` (weights: `400, 500, 600, 700`)
  - Used for: Email reading pane body (`15px–16px`, `line-height: 1.65`), message snippets, compose editor, italic tagline (`11.5px`).
  - Apply `-webkit-font-smoothing: antialiased`.
- **Monospace (`--font-mono`):** `"Roboto Mono", ui-monospace, SFMono-Regular, Consolas, monospace` (weights: `400, 500, 600`)
  - Used for: Email timestamps (`font-variant-numeric: tabular-nums`), raw RFC 2822 headers, `Message-ID`s, SPF/DKIM/DMARC verification details, and file sizes.

---

### 2.3 Spacing, Radii, Controls & Elevation

| Property | Token / Value | Application |
|---|---|---|
| **Border Radius (Small)** | `--radius-sm: 0.5rem` (`8px`) | Inputs, checkboxes, dropdown items, label badges |
| **Border Radius (Medium)** | `--radius-md: 0.75rem` (`12px`) | Sidebar nav items, icon boxes, attachment cards, search bar |
| **Border Radius (Large)** | `--radius-lg: 1rem` (`16px`) | Main email list card, reading pane, compose modal, auth card |
| **Border Radius (Pill)** | `--radius-pill: 9999px` | **Compose** CTA, `.btn` buttons, filter pills, status chips |
| **Control Height** | `44px` (`2.75rem`) / `48px` (`3rem`) | Search bar, primary buttons, form inputs |
| **Card Shadow** | `0 8px 24px rgba(1, 64, 127, 0.08)` | Email workspace panels, popovers |
| **Elevated Shadow** | `0 12px 28px rgba(1, 64, 127, 0.14)` | Floating Compose window, modals, hovered cards |
| **Transitions** | `150ms` fast / `200ms` normal | Hover lifts (`translateY(-1px)` / `-2px`), respecting `prefers-reduced-motion` |

---

### 2.4 Brand Assets & Sign-In Experience

- **Header Lockup:**
  - Circular emblem `logo.svg` (`40x40px`) + `"Better Pangasinan"` (`18px`, `700`, `#01407f`, Plus Jakarta Sans) + `"Mail"` pill badge (`#fdf1cd` bg, `#8a6400` text) + italic `"Independent civic technology"` (`11.5px`, `#4b5b6b`).
- **Sign-In Page (`/sign-in` via Clerk):**
  - Full-bleed `#01407f` navy hero section with the signature organic white wave divider (`hero-wave.svg`) at the bottom and low-opacity (`0.18–0.24`) background artwork (`hero-boats.png` / `capitol-building.png`).
  - Centered translucent/paper Clerk `<SignIn />` card styled via Clerk `appearance.variables` mapped directly to `--blue-deep` (`#01407f`), `--gold` (`#fbc711`), `--ink` (`#13202c`), `--line` (`#dbe3ec`), and `Plus Jakarta Sans` / `Inter`.
  - Footer disclaimer matching `betterpangasinan.org` (`Independent civic technology · Not an official government portal`).

---

## 3. Gmail-Caliber Feature Specification

### 3.1 Core Email Capabilities
- **Send & Receive:** Full two-way email via `@betterpangasinan.org` (and supported aliases/shared desks).
- **Rich Compose:**
  - Floating bottom-right Gmail-style compose window (minimizable, expandable to full-screen, supports multiple concurrent drafts).
  - Auto-saving drafts to PostgreSQL every 2 seconds (and on blur).
  - `To`, `Cc`, `Bcc` multi-recipient chip input with contact & team directory autocomplete.
  - Rich-text editor (TipTap / ProseMirror): bold, italic, underline, strikethrough, headings, bulleted/numbered lists, blockquotes, code blocks, links, text color, inline images, and clear formatting.
  - **Attachments:** Drag-and-drop & file picker, upload progress, inline image embedding (`cid:` or hosted URL), max size validation (e.g., 25 MB total per message).
  - **Undo Send:** Configurable 5–10 second cancellation toast before dispatching the API call to Resend.
  - **Schedule Send:** Pick date/time (e.g., "Tomorrow 8:00 AM PHT") mapped to Resend's `scheduledAt` parameter or background job.

### 3.2 Organization, Threading & Triage
- **Conversation Threading:** Messages grouped into threads using RFC 2822 `Message-ID`, `In-Reply-To`, and `References` headers (with normalized `Subject` fallback).
- **System Folders:**
  - `Inbox` (with unread count badge)
  - `Starred`
  - `Snoozed` (temporarily hides thread until `snoozedUntil` timestamp, then returns to Inbox as unread)
  - `Sent`
  - `Drafts`
  - `Scheduled`
  - `All Mail`
  - `Spam`
  - `Trash` (auto-purge after 30 days)
- **Custom Labels:** User/desk-created color-coded labels (multiple labels per thread), with quick "Move to" and "Labels" popovers.
- **Bulk Actions:** Select All / None / Read / Unread / Starred, bulk Archive, Delete, Mark Read/Unread, Move to Label, Report Spam.
- **Row Hover Quick Actions:** Archive, Delete, Mark Read/Unread, Snooze directly on row hover.
- **Split-Pane & Density Modes:**
  - Reading Pane: `No split` (full-width list -> full-width thread), `Right of inbox`, or `Below inbox`.
  - Density: `Default`, `Comfortable`, `Compact`.

### 3.3 Search & Filtering (Gmail Operator Syntax)
Global search bar in the sticky top header supporting both free-text full-text search and structured operators:
- `from:juan@example.com`
- `to:transparency@betterpangasinan.org`
- `subject:"budget report"`
- `has:attachment`
- `is:unread` / `is:read` / `is:starred`
- `in:inbox` / `in:sent` / `in:drafts` / `in:trash` / `in:spam` / `label:dpwh`
- `after:2026-01-01` / `before:2026-12-31`

### 3.4 Reading Pane & Security Controls
- **Collapsible Thread Stack:** Older read messages collapse to a compact 1-line summary (Sender, snippet, timestamp); newest/unread messages expand automatically.
- **Safe HTML Rendering:** Strict sanitization via `DOMPurify`, rendered in a scoped container or sandboxed iframe so external email CSS cannot break the app shell.
- **Privacy Guard:** External tracking pixels/images blocked by default for unknown senders with a `"Display images below"` banner.
- **Quoted Text Trimmer:** Collapses `>` / `.gmail_quote` / previous replies behind a `...` toggle button.
- **Security & Auth Inspection:** Popover showing `From`, `Reply-To`, `Mailed-by`, `Signed-by`, and SPF/DKIM/DMARC pass/fail status from inbound headers.
- **Print & Raw Source:** `"Print"` view and `"Show original"` (raw headers + text/HTML source in `Roboto Mono`).

### 3.5 Productivity & Settings
- **Keyboard Shortcuts (Gmail-parity):**
  - `c` Compose · `/` Focus search · `j` / `k` Next/Prev thread · `o` or `Enter` Open · `u` Back to list
  - `e` Archive · `#` Delete · `s` Star · `r` Reply · `a` Reply All · `f` Forward
  - `Shift+I` Mark read · `Shift+U` Mark unread · `?` Shortcuts help modal
- **Email Signatures:** Rich-text signature editor per mailbox/alias, automatically appended to new messages and replies.
- **Vacation / Auto-Responder:** Out-of-office date range and auto-reply message.
- **Filter Rules:** Auto-label, auto-archive, mark read, or star incoming mail matching sender/subject criteria.
- **Contacts Directory:** Auto-populated from sent/received correspondents + manual contact management.

---

## 4. Technical Architecture (Cloudflare Pages + D1 + R2)

```
┌─────────────────────────────────────────────────────────────────────────┐
│               Browser (Next.js App Router on Cloudflare Pages)          │
│  Clerk <UserButton/> · Split-Pane Inbox · TipTap Compose · Shortcuts    │
└───────────────┬─────────────────────────────────────────┬───────────────┘
                │ HTTPS / Server Actions / REST           │ Polling / SSE
                ▼                                         │ (Live Inbox)
┌─────────────────────────────────────────────────────────┴───────────────┐
│              Cloudflare Pages Functions (Edge / OpenNext)               │
│  · Clerk Middleware + Admin Allowlist Gate (Team Roles)                 │
│  · Mail API (Threads, Messages, FTS5 Search, Labels, Drafts, Settings)  │
│  · Outbound Dispatcher (Resend SDK + RFC 2822 Thread Headers)           │
│  · Webhook Handlers: /api/webhooks/resend & /api/webhooks/clerk (Svix)  │
└──────┬──────────────────────┬──────────────────────────┬────────────────┘
       │                      │                          │
       ▼                      ▼                          ▼
┌──────────────┐      ┌───────────────┐         ┌──────────────────┐
│Cloudflare D1 │      │    Resend     │         │  Cloudflare R2   │
│(Drizzle ORM  │      │  Send + Recv  │         │  (R2_BUCKET      │
│ + FTS5 Search│      │  Webhooks/MX  │         │   Attachments)   │
└──────────────┘      └───────────────┘         └──────────────────┘
```

### 4.1 Authentication, Admin Promotion & Allowlist Gate (Clerk)
- **Provider:** Clerk (`@clerk/nextjs`) running on Cloudflare Pages Edge runtime.
- **Bootstrap & Admin Promotion:**
  - The project owner signs up with their Clerk account and is promoted to `admin` (via Clerk `publicMetadata: { role: "admin" }` or initial seed/CLI D1 update).
- **Strict Team Allowlist Gate:**
  - Any user who signs in via Clerk is checked against the D1 `team_invites` / `users` allowlist (managed in **Subdomain Settings -> Team & Roles**).
  - **Only email addresses explicitly added by the Admin** (plus the Admin themselves) can access `/inbox`, `/thread/*`, `/settings`, or `/api/mail/*`.
  - Unlisted Clerk users are blocked at the server/middleware boundary and shown a branded `Access Restricted` screen (`#01407f` header + `#fdf1cd` notice card) explaining that `mail.betterpangasinan.org` is invite-only.
- **Team Roles & Mailbox Access:**
  - **Admin (`admin`):** Full access to Subdomain Settings (add/remove allowed login emails, create/manage `@betterpangasinan.org` mailboxes like `support@`, `partnerships@`, `notifications@`, assign mailbox permissions).
  - **Member (`member`):** Accesses only the `@betterpangasinan.org` mailboxes assigned to them (`owner` / `editor` / `viewer` role per mailbox).
  - Clerk webhook (`user.created`, `user.updated`) syncs profile data (`name`, `avatarUrl`, `clerkUserId`) when an invited email signs up.

### 4.2 Email Transport & Receiving (Resend)
- **DNS & Domain Setup (`betterpangasinan.org`):**
  - **Sending:** SPF (`TXT`), DKIM (`TXT`/`CNAME`), DMARC (`TXT`) configured in Resend for `betterpangasinan.org`.
  - **Receiving:** Enable **Resend Inbound** with `MX` records on `betterpangasinan.org` pointing to Resend's inbound servers (for `support@betterpangasinan.org`, `partnerships@betterpangasinan.org`, `notifications@betterpangasinan.org`, and any future addresses).
- **Outbound Flow:**
  1. Client submits message (after Undo Send window expires, or immediately if bypassed).
  2. Server verifies Clerk session, allowlist status, and `owner`/`editor` permission on the selected `from` mailbox.
  3. Server generates a unique `Message-ID` (`<uuid@betterpangasinan.org>`) and attaches `In-Reply-To` + `References` if replying/forwarding.
  4. Server calls `resend.emails.send({ from, to, cc, bcc, replyTo, subject, html, text, headers, attachments, scheduledAt })`.
  5. Persists `resendEmailId` in D1 and updates `status` asynchronously via Resend delivery webhooks (`email.sent`, `email.delivered`, `email.bounced`, `email.complained`).
- **Inbound Flow:**
  1. External sender emails `support@betterpangasinan.org` (or `partnerships@`, `notifications@`, etc.).
  2. Resend receives the message and sends an `email.received` webhook to `POST /api/webhooks/resend`.
  3. Handler verifies `svix-id`, `svix-timestamp`, `svix-signature` headers using Web Crypto (Edge-compatible) and `RESEND_WEBHOOK_SECRET`.
  4. Handler fetches the full email payload (HTML, text, headers, attachment metadata) via Resend's Receiving API (`resend.emails.receiving.get(emailId)`).
  5. Attachments are downloaded and uploaded directly to **Cloudflare R2** (`env.R2_BUCKET.put(...)`); inline `cid:` references are rewritten to authenticated `/api/attachments/[id]` URLs.
  6. Thread matching runs in D1 via `In-Reply-To` / `References` -> fallback to normalized `Subject` + participant overlap.
  7. Filter rules execute (auto-label, auto-archive, spam check).
  8. Message is inserted into D1 and indexed in **FTS5**; connected clients receive live updates.

---

## 5. Database Schema (Cloudflare D1 / SQLite + Drizzle ORM)

Core tables in D1 (using `drizzle-orm/d1` with SQLite types and ISO-8601/integer timestamps):

1. **`users`** (Team Allowlist & Clerk Sync)
   - `id` (TEXT UUID, PK), `clerkUserId` (TEXT, unique nullable until first login), `email` (TEXT, unique, lowercase — **the allowlisted login email**), `name` (TEXT), `avatarUrl` (TEXT), `role` (`admin` | `member`), `isActive` (INTEGER boolean), `invitedBy` (TEXT), `createdAt`, `updatedAt`
2. **`mailboxes`**
   - `id` (TEXT UUID, PK), `address` (TEXT, unique — e.g. `support@betterpangasinan.org`, `partnerships@betterpangasinan.org`, `notifications@betterpangasinan.org`), `displayName` (TEXT), `type` (`shared` | `personal` | `alias`), `signatureHtml` (TEXT), `autoReplyEnabled` (INTEGER), `autoReplySubject` (TEXT), `autoReplyBody` (TEXT), `createdAt`
3. **`mailbox_members`**
   - `mailboxId` (FK), `userId` (FK), `role` (`owner` | `editor` | `viewer`)
4. **`threads`**
   - `id` (TEXT UUID, PK), `mailboxId` (FK), `subject` (TEXT), `normalizedSubject` (TEXT), `snippet` (TEXT), `lastMessageAt` (INTEGER unix ms), `messageCount` (INTEGER), `hasAttachments` (INTEGER), `isUnread` (INTEGER), `isStarred` (INTEGER), `folder` (`inbox` | `archive` | `spam` | `trash`), `snoozedUntil` (INTEGER nullable)
5. **`messages`**
   - `id` (TEXT UUID, PK), `threadId` (FK), `mailboxId` (FK), `resendEmailId` (TEXT unique nullable), `messageIdHeader` (TEXT indexed), `inReplyTo` (TEXT), `referencesJson` (TEXT JSON array), `direction` (`inbound` | `outbound`), `status` (`draft` | `queued` | `sent` | `delivered` | `bounced` | `failed`), `fromAddress` (TEXT), `fromName` (TEXT), `toJson` (TEXT), `ccJson` (TEXT), `bccJson` (TEXT), `replyTo` (TEXT), `subject` (TEXT), `htmlBody` (TEXT), `textBody` (TEXT), `rawHeadersJson` (TEXT), `authResultsJson` (TEXT: SPF/DKIM/DMARC), `isRead` (INTEGER), `isDraft` (INTEGER), `scheduledAt` (INTEGER nullable), `sentAt` (INTEGER nullable), `receivedAt` (INTEGER nullable), `createdAt` (INTEGER)
   - **Full-Text Search:** D1 `FTS5` virtual table `messages_fts` indexing `messageId`, `threadId`, `mailboxId`, `subject`, `textBody`, `fromAddress`, `fromName`, `toJson`, kept in sync via SQLite triggers.
6. **`attachments`**
   - `id` (TEXT UUID, PK), `messageId` (FK), `filename` (TEXT), `contentType` (TEXT), `sizeBytes` (INTEGER), `r2Key` (TEXT), `contentId` (TEXT nullable for inline `cid:` images), `isInline` (INTEGER)
7. **`labels` & `thread_labels`**
   - `labels`: `id`, `mailboxId`, `name`, `colorHex`
   - `thread_labels`: `threadId`, `labelId`
8. **`contacts`**
   - `id` (TEXT UUID, PK), `mailboxId`, `email`, `name`, `lastContactedAt`, `frequency`
9. **`filter_rules`**
   - `id` (TEXT UUID, PK), `mailboxId`, `criteriaJson` (from/to/subject/hasAttachment), `actionsJson` (applyLabelId/archive/markRead/star/trash), `isEnabled`
10. **`webhook_events`**
    - `svixId` (TEXT PK, for idempotency), `provider` (`resend` | `clerk`), `eventType` (TEXT), `processedAt` (INTEGER)

---

## 6. Security, Privacy & Reliability Checklist

- **Webhook Verification:** Mandatory Svix signature verification on `/api/webhooks/resend` and `/api/webhooks/clerk`.
- **Idempotency:** Deduplicate webhooks by `svix-id` and `resendEmailId` so retries never create duplicate messages.
- **XSS Prevention:** Sanitize all inbound HTML with `DOMPurify` (stripping `<script>`, `<iframe>`, `on*` handlers, dangerous `data:` URIs) and render in a style-isolated container.
- **Attachment Safety:** Serve downloads with `Content-Disposition: attachment` and `X-Content-Type-Options: nosniff`; restrict executable uploads/previews.
- **Authorization:** Every thread, message, attachment, and send action must verify that the authenticated Clerk `userId` is a member of the owning `mailboxId`.
- **Rate Limiting:** Protect outbound send and search endpoints against abuse.

---

## 7. Implementation Roadmap (Phased)

1. **Phase 1 — Foundation, Branded Shell & Clerk Allowlist:** Next.js + Cloudflare Pages (`@opennextjs/cloudflare` / `wrangler.toml` with D1 + R2 bindings), `betterpangasinan.org` CSS design tokens, Clerk auth + `#01407f` wave-hero `/sign-in`, D1 Drizzle schema + migrations + FTS5 triggers, Admin bootstrap + **Subdomain Settings (Team Roles & Mailbox Management)** allowlist gate.
2. **Phase 2 — Core Mail Engine (Resend Send & Receive):** Domain/MX setup for `support@`, `partnerships@`, `notifications@betterpangasinan.org`, `/api/webhooks/resend` inbound ingestion (Edge Svix verification), thread matching, outbound `resend.emails.send` with RFC 2822 headers, R2 attachment storage.
3. **Phase 3 — Gmail-Caliber UI:** Split-pane workspace, collapsible thread stack, TipTap rich compose modal with drafts & Undo Send, labels/folders, bulk actions.
4. **Phase 4 — Search, Productivity & Polish:** D1 FTS5 + Gmail operator parser, keyboard shortcuts (`?`, `c`, `e`, `j/k`, `r/a/f`), snooze & schedule send, signatures, filter rules, live inbox updates.
