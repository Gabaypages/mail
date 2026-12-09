-- Better Pangasinan Webmail — Initial D1 Schema + FTS5 + Default Mailboxes

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  clerk_user_id TEXT UNIQUE,
  email TEXT NOT NULL UNIQUE,
  name TEXT,
  avatar_url TEXT,
  role TEXT NOT NULL DEFAULT 'member' CHECK (role IN ('admin', 'member')),
  is_active INTEGER NOT NULL DEFAULT 1,
  invited_by TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);

CREATE TABLE IF NOT EXISTS mailboxes (
  id TEXT PRIMARY KEY,
  address TEXT NOT NULL UNIQUE,
  display_name TEXT NOT NULL,
  type TEXT NOT NULL DEFAULT 'shared' CHECK (type IN ('shared', 'personal', 'alias')),
  signature_html TEXT,
  auto_reply_enabled INTEGER NOT NULL DEFAULT 0,
  auto_reply_subject TEXT,
  auto_reply_body TEXT,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS mailbox_members (
  mailbox_id TEXT NOT NULL REFERENCES mailboxes(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role TEXT NOT NULL DEFAULT 'editor' CHECK (role IN ('owner', 'editor', 'viewer')),
  created_at INTEGER NOT NULL,
  PRIMARY KEY (mailbox_id, user_id)
);

CREATE TABLE IF NOT EXISTS threads (
  id TEXT PRIMARY KEY,
  mailbox_id TEXT NOT NULL REFERENCES mailboxes(id) ON DELETE CASCADE,
  subject TEXT NOT NULL,
  normalized_subject TEXT NOT NULL,
  snippet TEXT NOT NULL DEFAULT '',
  last_message_at INTEGER NOT NULL,
  message_count INTEGER NOT NULL DEFAULT 1,
  has_attachments INTEGER NOT NULL DEFAULT 0,
  is_unread INTEGER NOT NULL DEFAULT 1,
  is_starred INTEGER NOT NULL DEFAULT 0,
  folder TEXT NOT NULL DEFAULT 'inbox' CHECK (folder IN ('inbox', 'archive', 'spam', 'trash')),
  snoozed_until INTEGER
);
CREATE INDEX IF NOT EXISTS idx_threads_mailbox_folder_date
  ON threads(mailbox_id, folder, last_message_at);

CREATE TABLE IF NOT EXISTS messages (
  id TEXT PRIMARY KEY,
  thread_id TEXT NOT NULL REFERENCES threads(id) ON DELETE CASCADE,
  mailbox_id TEXT NOT NULL REFERENCES mailboxes(id) ON DELETE CASCADE,
  resend_email_id TEXT UNIQUE,
  message_id_header TEXT,
  in_reply_to TEXT,
  references_json TEXT,
  direction TEXT NOT NULL CHECK (direction IN ('inbound', 'outbound')),
  status TEXT NOT NULL CHECK (status IN ('draft', 'queued', 'sent', 'delivered', 'bounced', 'failed')),
  from_address TEXT NOT NULL,
  from_name TEXT,
  to_json TEXT NOT NULL,
  cc_json TEXT,
  bcc_json TEXT,
  reply_to TEXT,
  subject TEXT NOT NULL,
  html_body TEXT,
  text_body TEXT,
  raw_headers_json TEXT,
  auth_results_json TEXT,
  is_read INTEGER NOT NULL DEFAULT 0,
  is_draft INTEGER NOT NULL DEFAULT 0,
  scheduled_at INTEGER,
  sent_at INTEGER,
  received_at INTEGER,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_messages_thread ON messages(thread_id, created_at);
CREATE INDEX IF NOT EXISTS idx_messages_message_id_header ON messages(message_id_header);

-- D1 FTS5 full-text search index for messages
CREATE VIRTUAL TABLE IF NOT EXISTS messages_fts USING fts5(
  message_id UNINDEXED,
  thread_id UNINDEXED,
  mailbox_id UNINDEXED,
  subject,
  text_body,
  from_address,
  from_name,
  to_json
);

CREATE TRIGGER IF NOT EXISTS messages_fts_insert AFTER INSERT ON messages BEGIN
  INSERT INTO messages_fts (
    message_id, thread_id, mailbox_id, subject, text_body, from_address, from_name, to_json
  ) VALUES (
    NEW.id, NEW.thread_id, NEW.mailbox_id, NEW.subject, COALESCE(NEW.text_body, ''), NEW.from_address, COALESCE(NEW.from_name, ''), NEW.to_json
  );
END;

CREATE TRIGGER IF NOT EXISTS messages_fts_delete AFTER DELETE ON messages BEGIN
  DELETE FROM messages_fts WHERE message_id = OLD.id;
END;

CREATE TRIGGER IF NOT EXISTS messages_fts_update AFTER UPDATE ON messages BEGIN
  DELETE FROM messages_fts WHERE message_id = OLD.id;
  INSERT INTO messages_fts (
    message_id, thread_id, mailbox_id, subject, text_body, from_address, from_name, to_json
  ) VALUES (
    NEW.id, NEW.thread_id, NEW.mailbox_id, NEW.subject, COALESCE(NEW.text_body, ''), NEW.from_address, COALESCE(NEW.from_name, ''), NEW.to_json
  );
END;

CREATE TABLE IF NOT EXISTS attachments (
  id TEXT PRIMARY KEY,
  message_id TEXT NOT NULL REFERENCES messages(id) ON DELETE CASCADE,
  filename TEXT NOT NULL,
  content_type TEXT NOT NULL,
  size_bytes INTEGER NOT NULL,
  r2_key TEXT NOT NULL,
  content_id TEXT,
  is_inline INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS labels (
  id TEXT PRIMARY KEY,
  mailbox_id TEXT NOT NULL REFERENCES mailboxes(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  color_hex TEXT NOT NULL DEFAULT '#01407f'
);

CREATE TABLE IF NOT EXISTS thread_labels (
  thread_id TEXT NOT NULL REFERENCES threads(id) ON DELETE CASCADE,
  label_id TEXT NOT NULL REFERENCES labels(id) ON DELETE CASCADE,
  PRIMARY KEY (thread_id, label_id)
);

CREATE TABLE IF NOT EXISTS contacts (
  id TEXT PRIMARY KEY,
  mailbox_id TEXT NOT NULL REFERENCES mailboxes(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  name TEXT,
  last_contacted_at INTEGER NOT NULL,
  frequency INTEGER NOT NULL DEFAULT 1
);
CREATE INDEX IF NOT EXISTS idx_contacts_mailbox_email ON contacts(mailbox_id, email);

CREATE TABLE IF NOT EXISTS filter_rules (
  id TEXT PRIMARY KEY,
  mailbox_id TEXT NOT NULL REFERENCES mailboxes(id) ON DELETE CASCADE,
  criteria_json TEXT NOT NULL,
  actions_json TEXT NOT NULL,
  is_enabled INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS webhook_events (
  svix_id TEXT PRIMARY KEY,
  provider TEXT NOT NULL CHECK (provider IN ('resend', 'clerk')),
  event_type TEXT NOT NULL,
  processed_at INTEGER NOT NULL
);

-- Seed initial shared Better Pangasinan mailboxes
INSERT OR IGNORE INTO mailboxes (id, address, display_name, type, created_at)
VALUES
  ('mbx_support', 'support@betterpangasinan.org', 'Better Pangasinan Support', 'shared', unixepoch() * 1000),
  ('mbx_partnerships', 'partnerships@betterpangasinan.org', 'Better Pangasinan Partnerships', 'shared', unixepoch() * 1000),
  ('mbx_notifications', 'notifications@betterpangasinan.org', 'Better Pangasinan Notifications', 'shared', unixepoch() * 1000);
