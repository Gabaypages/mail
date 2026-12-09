import { NextResponse } from "next/server";
import { asc, eq, inArray } from "drizzle-orm";
import { getDb } from "@/db";
import { attachments, messages, threads } from "@/db/schema";
import { getAuthorizedContext } from "@/lib/auth";
import { sanitizeEmailHtml } from "@/lib/email-utils";

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const ctx = await getAuthorizedContext();
  if (ctx.status !== "authorized") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const db = await getDb();

  const thread = await db
    .select()
    .from(threads)
    .where(eq(threads.id, id))
    .get();

  if (!thread || !ctx.mailboxes.some((m) => m.id === thread.mailboxId)) {
    return NextResponse.json({ error: "Thread not found" }, { status: 404 });
  }

  // Mark thread as read when opened
  if (thread.isUnread) {
    await db
      .update(threads)
      .set({ isUnread: false })
      .where(eq(threads.id, thread.id));
  }

  const threadMessages = await db
    .select()
    .from(messages)
    .where(eq(messages.threadId, thread.id))
    .orderBy(asc(messages.createdAt))
    .all();

  const msgIds = threadMessages.map((m) => m.id);
  const allAttachments =
    msgIds.length > 0
      ? await db
          .select()
          .from(attachments)
          .where(inArray(attachments.messageId, msgIds))
          .all()
      : [];

  const enrichedMessages = threadMessages.map((m) => ({
    ...m,
    htmlBody: m.htmlBody ? sanitizeEmailHtml(m.htmlBody) : null,
    attachments: allAttachments.filter((a) => a.messageId === m.id),
  }));

  return NextResponse.json({
    thread: { ...thread, isUnread: false },
    messages: enrichedMessages,
  });
}
