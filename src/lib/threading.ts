import { and, desc, eq, inArray } from "drizzle-orm";
import type { DrizzleD1Database } from "drizzle-orm/d1";
import * as schema from "@/db/schema";
import { messages, threads } from "@/db/schema";
import { normalizeSubject } from "./email-utils";

interface FindOrCreateThreadParams {
  db: DrizzleD1Database<typeof schema>;
  mailboxId: string;
  subject: string;
  snippet: string;
  inReplyTo?: string | null;
  references?: string[];
  hasAttachments: boolean;
  isUnread: boolean;
  timestamp: number;
  reopenArchived?: boolean;
  initialFolder?: "inbox" | "archive";
}

export async function findOrCreateThread({
  db,
  mailboxId,
  subject,
  snippet,
  inReplyTo,
  references = [],
  hasAttachments,
  isUnread,
  timestamp,
  reopenArchived = true,
  initialFolder = "inbox",
}: FindOrCreateThreadParams): Promise<string> {
  const normalized = normalizeSubject(subject || "(No subject)");

  // 1. Match by RFC 2822 In-Reply-To or References headers
  const candidateIds = [
    ...(inReplyTo ? [inReplyTo.trim()] : []),
    ...references.map((r) => r.trim()),
  ].filter(Boolean);

  let existingThreadId: string | null = null;

  if (candidateIds.length > 0) {
    const matchedMsg = await db
      .select({ threadId: messages.threadId })
      .from(messages)
      .where(
        and(
          eq(messages.mailboxId, mailboxId),
          inArray(messages.messageIdHeader, candidateIds)
        )
      )
      .get();

    if (matchedMsg) {
      existingThreadId = matchedMsg.threadId;
    }
  }

  // 2. Fallback: match by normalized subject in the same mailbox
  if (!existingThreadId && normalized) {
    const matchedThread = await db
      .select({ id: threads.id })
      .from(threads)
      .where(
        and(
          eq(threads.mailboxId, mailboxId),
          eq(threads.normalizedSubject, normalized)
        )
      )
      .orderBy(desc(threads.lastMessageAt))
      .get();

    if (matchedThread) {
      existingThreadId = matchedThread.id;
    }
  }

  if (existingThreadId) {
    const current = await db
      .select()
      .from(threads)
      .where(eq(threads.id, existingThreadId))
      .get();

    if (current && current.folder !== "trash" && current.folder !== "spam") {
      await db
        .update(threads)
        .set({
          snippet: snippet || current.snippet,
          lastMessageAt: Math.max(current.lastMessageAt, timestamp),
          messageCount: current.messageCount + 1,
          hasAttachments: current.hasAttachments || hasAttachments,
          isUnread: current.isUnread || isUnread,
          folder:
            reopenArchived && current.folder === "archive"
              ? "inbox"
              : current.folder,
        })
        .where(eq(threads.id, existingThreadId));
      return existingThreadId;
    }
  }

  // 3. Create new thread
  const newThreadId = crypto.randomUUID();
  await db.insert(threads).values({
    id: newThreadId,
    mailboxId,
    subject: subject || "(No subject)",
    normalizedSubject: normalized || "(no subject)",
    snippet,
    lastMessageAt: timestamp,
    messageCount: 1,
    hasAttachments,
    isUnread,
    isStarred: false,
    folder: initialFolder,
  });

  return newThreadId;
}
