import { NextResponse } from "next/server";
import { and, eq, inArray, isNotNull, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { messages, threads } from "@/db/schema";
import { getAuthorizedContext } from "@/lib/auth";

export async function GET(req: Request) {
  const ctx = await getAuthorizedContext();
  if (ctx.status !== "authorized") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const mailboxId = searchParams.get("mailboxId");
  if (!mailboxId || !ctx.mailboxes.some((m) => m.id === mailboxId)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const db = await getDb();
  const accessibleIds = ctx.mailboxes.map((m) => m.id);

  // Inbound thread IDs across all mailboxes and for selected mailbox
  const allInboundRows =
    accessibleIds.length > 0
      ? await db
          .select({ threadId: messages.threadId })
          .from(messages)
          .where(
            and(
              inArray(messages.mailboxId, accessibleIds),
              eq(messages.direction, "inbound")
            )
          )
          .all()
      : [];
  const allInboundIds = [...new Set(allInboundRows.map((r) => r.threadId))];

  const mbxInboundRows = await db
    .select({ threadId: messages.threadId })
    .from(messages)
    .where(and(eq(messages.mailboxId, mailboxId), eq(messages.direction, "inbound")))
    .all();
  const mbxInboundIds = [...new Set(mbxInboundRows.map((r) => r.threadId))];

  const sentRows = await db
    .select({ threadId: messages.threadId })
    .from(messages)
    .where(
      and(
        eq(messages.mailboxId, mailboxId),
        eq(messages.direction, "outbound"),
        eq(messages.isDraft, false)
      )
    )
    .all();
  const sentIds = [...new Set(sentRows.map((r) => r.threadId))];

  const draftRows = await db
    .select({ threadId: messages.threadId })
    .from(messages)
    .where(and(eq(messages.mailboxId, mailboxId), eq(messages.isDraft, true)))
    .all();
  const draftIds = [...new Set(draftRows.map((r) => r.threadId))];

  const allInboxesCount =
    allInboundIds.length > 0
      ? (
          await db
            .select({ count: sql<number>`count(*)` })
            .from(threads)
            .where(
              and(
                inArray(threads.mailboxId, accessibleIds),
                eq(threads.folder, "inbox"),
                eq(threads.isUnread, true),
                inArray(threads.id, allInboundIds)
              )
            )
            .get()
        )?.count ?? 0
      : 0;

  const primaryCount =
    mbxInboundIds.length > 0
      ? (
          await db
            .select({ count: sql<number>`count(*)` })
            .from(threads)
            .where(
              and(
                eq(threads.mailboxId, mailboxId),
                eq(threads.folder, "inbox"),
                eq(threads.isUnread, true),
                inArray(threads.id, mbxInboundIds)
              )
            )
            .get()
        )?.count ?? 0
      : 0;

  const sentCount =
    sentIds.length > 0
      ? (
          await db
            .select({ count: sql<number>`count(*)` })
            .from(threads)
            .where(
              and(
                eq(threads.mailboxId, mailboxId),
                eq(threads.isUnread, true),
                inArray(threads.id, sentIds)
              )
            )
            .get()
        )?.count ?? 0
      : 0;

  const [starredRow, snoozedRow, archiveRow, spamRow, trashRow] = await Promise.all([
    db
      .select({ count: sql<number>`count(*)` })
      .from(threads)
      .where(and(eq(threads.mailboxId, mailboxId), eq(threads.isStarred, true), eq(threads.isUnread, true)))
      .get(),
    db
      .select({ count: sql<number>`count(*)` })
      .from(threads)
      .where(and(eq(threads.mailboxId, mailboxId), isNotNull(threads.snoozedUntil), eq(threads.isUnread, true)))
      .get(),
    db
      .select({ count: sql<number>`count(*)` })
      .from(threads)
      .where(and(eq(threads.mailboxId, mailboxId), eq(threads.isUnread, true)))
      .get(),
    db
      .select({ count: sql<number>`count(*)` })
      .from(threads)
      .where(and(eq(threads.mailboxId, mailboxId), eq(threads.folder, "spam"), eq(threads.isUnread, true)))
      .get(),
    db
      .select({ count: sql<number>`count(*)` })
      .from(threads)
      .where(and(eq(threads.mailboxId, mailboxId), eq(threads.folder, "trash"), eq(threads.isUnread, true)))
      .get(),
  ]);

  return NextResponse.json({
    counts: {
      all_inboxes: allInboxesCount,
      inbox: primaryCount,
      starred: starredRow?.count ?? 0,
      snoozed: snoozedRow?.count ?? 0,
      sent: sentCount,
      drafts: draftIds.length,
      archive: archiveRow?.count ?? 0,
      spam: spamRow?.count ?? 0,
      trash: trashRow?.count ?? 0,
    },
  });
}
