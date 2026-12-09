import { sqliteTable, text, integer, primaryKey, index } from "drizzle-orm/sqlite-core";

/**
 * Team users & strict login allowlist.
 * Only emails present in this table with isActive = 1 can access the webmail app.
 */
export const users = sqliteTable(
  "users",
  {
    id: text("id").primaryKey(),
    clerkUserId: text("clerk_user_id").unique(),
    email: text("email").notNull().unique(),
    name: text("name"),
    avatarUrl: text("avatar_url"),
    role: text("role", { enum: ["admin", "member"] }).notNull().default("member"),
    isActive: integer("is_active", { mode: "boolean" }).notNull().default(true),
    signatureHtml: text("signature_html"),
    invitedBy: text("invited_by"),
    createdAt: integer("created_at", { mode: "number" }).notNull(),
    updatedAt: integer("updated_at", { mode: "number" }).notNull(),
  },
  (table) => [index("idx_users_email").on(table.email)]
);

/**
 * Shared or personal @betterpangasinan.org mailboxes
 * (e.g. support@, partnerships@, notifications@).
 */
export const mailboxes = sqliteTable("mailboxes", {
  id: text("id").primaryKey(),
  address: text("address").notNull().unique(),
  displayName: text("display_name").notNull(),
  type: text("type", { enum: ["shared", "personal", "alias"] }).notNull().default("shared"),
  signatureHtml: text("signature_html"),
  autoReplyEnabled: integer("auto_reply_enabled", { mode: "boolean" }).notNull().default(false),
  autoReplySubject: text("auto_reply_subject"),
  autoReplyBody: text("auto_reply_body"),
  createdAt: integer("created_at", { mode: "number" }).notNull(),
});

/**
 * Maps allowlisted team users to the @betterpangasinan.org mailboxes they can access.
 */
export const mailboxMembers = sqliteTable(
  "mailbox_members",
  {
    mailboxId: text("mailbox_id")
      .notNull()
      .references(() => mailboxes.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    role: text("role", { enum: ["owner", "editor", "viewer"] }).notNull().default("editor"),
    createdAt: integer("created_at", { mode: "number" }).notNull(),
  },
  (table) => [primaryKey({ columns: [table.mailboxId, table.userId] })]
);

export const threads = sqliteTable(
  "threads",
  {
    id: text("id").primaryKey(),
    mailboxId: text("mailbox_id")
      .notNull()
      .references(() => mailboxes.id, { onDelete: "cascade" }),
    subject: text("subject").notNull(),
    normalizedSubject: text("normalized_subject").notNull(),
    snippet: text("snippet").notNull().default(""),
    lastMessageAt: integer("last_message_at", { mode: "number" }).notNull(),
    messageCount: integer("message_count", { mode: "number" }).notNull().default(1),
    hasAttachments: integer("has_attachments", { mode: "boolean" }).notNull().default(false),
    isUnread: integer("is_unread", { mode: "boolean" }).notNull().default(true),
    isStarred: integer("is_starred", { mode: "boolean" }).notNull().default(false),
    folder: text("folder", { enum: ["inbox", "archive", "spam", "trash"] })
      .notNull()
      .default("inbox"),
    snoozedUntil: integer("snoozed_until", { mode: "number" }),
  },
  (table) => [
    index("idx_threads_mailbox_folder_date").on(
      table.mailboxId,
      table.folder,
      table.lastMessageAt
    ),
  ]
);

export const messages = sqliteTable(
  "messages",
  {
    id: text("id").primaryKey(),
    threadId: text("thread_id")
      .notNull()
      .references(() => threads.id, { onDelete: "cascade" }),
    mailboxId: text("mailbox_id")
      .notNull()
      .references(() => mailboxes.id, { onDelete: "cascade" }),
    resendEmailId: text("resend_email_id").unique(),
    messageIdHeader: text("message_id_header"),
    inReplyTo: text("in_reply_to"),
    referencesJson: text("references_json"),
    direction: text("direction", { enum: ["inbound", "outbound"] }).notNull(),
    status: text("status", {
      enum: ["draft", "queued", "sent", "delivered", "bounced", "failed"],
    }).notNull(),
    fromAddress: text("from_address").notNull(),
    fromName: text("from_name"),
    toJson: text("to_json").notNull(),
    ccJson: text("cc_json"),
    bccJson: text("bcc_json"),
    replyTo: text("reply_to"),
    subject: text("subject").notNull(),
    htmlBody: text("html_body"),
    textBody: text("text_body"),
    rawHeadersJson: text("raw_headers_json"),
    authResultsJson: text("auth_results_json"),
    isRead: integer("is_read", { mode: "boolean" }).notNull().default(false),
    isDraft: integer("is_draft", { mode: "boolean" }).notNull().default(false),
    scheduledAt: integer("scheduled_at", { mode: "number" }),
    sentAt: integer("sent_at", { mode: "number" }),
    receivedAt: integer("received_at", { mode: "number" }),
    createdAt: integer("created_at", { mode: "number" }).notNull(),
  },
  (table) => [
    index("idx_messages_thread").on(table.threadId, table.createdAt),
    index("idx_messages_message_id_header").on(table.messageIdHeader),
  ]
);

export const attachments = sqliteTable("attachments", {
  id: text("id").primaryKey(),
  messageId: text("message_id")
    .notNull()
    .references(() => messages.id, { onDelete: "cascade" }),
  filename: text("filename").notNull(),
  contentType: text("content_type").notNull(),
  sizeBytes: integer("size_bytes", { mode: "number" }).notNull(),
  r2Key: text("r2_key").notNull(),
  contentId: text("content_id"),
  isInline: integer("is_inline", { mode: "boolean" }).notNull().default(false),
});

export const labels = sqliteTable("labels", {
  id: text("id").primaryKey(),
  mailboxId: text("mailbox_id")
    .notNull()
    .references(() => mailboxes.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  colorHex: text("color_hex").notNull().default("#01407f"),
});

export const threadLabels = sqliteTable(
  "thread_labels",
  {
    threadId: text("thread_id")
      .notNull()
      .references(() => threads.id, { onDelete: "cascade" }),
    labelId: text("label_id")
      .notNull()
      .references(() => labels.id, { onDelete: "cascade" }),
  },
  (table) => [primaryKey({ columns: [table.threadId, table.labelId] })]
);

export const contacts = sqliteTable(
  "contacts",
  {
    id: text("id").primaryKey(),
    mailboxId: text("mailbox_id")
      .notNull()
      .references(() => mailboxes.id, { onDelete: "cascade" }),
    email: text("email").notNull(),
    name: text("name"),
    lastContactedAt: integer("last_contacted_at", { mode: "number" }).notNull(),
    frequency: integer("frequency", { mode: "number" }).notNull().default(1),
  },
  (table) => [index("idx_contacts_mailbox_email").on(table.mailboxId, table.email)]
);

export const filterRules = sqliteTable("filter_rules", {
  id: text("id").primaryKey(),
  mailboxId: text("mailbox_id")
    .notNull()
    .references(() => mailboxes.id, { onDelete: "cascade" }),
  criteriaJson: text("criteria_json").notNull(),
  actionsJson: text("actions_json").notNull(),
  isEnabled: integer("is_enabled", { mode: "boolean" }).notNull().default(true),
});

export const webhookEvents = sqliteTable("webhook_events", {
  svixId: text("svix_id").primaryKey(),
  provider: text("provider", { enum: ["resend", "clerk"] }).notNull(),
  eventType: text("event_type").notNull(),
  processedAt: integer("processed_at", { mode: "number" }).notNull(),
});
