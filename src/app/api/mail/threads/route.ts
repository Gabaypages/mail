import { NextResponse } from "next/server";
import { and, asc, desc, eq, inArray, isNotNull, sql } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { messages, threadLabels, threads } from "@/db/schema";
import { getAuthorizedContext } from "@/lib/auth";
import { parseSearchQuery } from "@/lib/search-parser";

export async function GET(req: Request) {
  const ctx = await getAuthorizedContext();
  if (ctx.status !== "authorized") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const mailboxId = searchParams.get("mailboxId");
  const folder = searchParams.get("folder") || "inbox";
  const labelId = searchParams.get("labelId");
  const q = searchParams.get("q")?.trim() || "";

  if (folder !== "all_inboxes") {
    if (!mailboxId || !ctx.mailboxes.some((m) => m.id === mailboxId)) {
      return NextResponse.json({ error: "Forbidden mailbox" }, { status: 403 });
    }
  }

  const db = await getDb();

  async function attachLabels(rows: Array<typeof threads.$inferSelect>) {
    if (rows.length === 0) return [];
    const tIds = rows.map((r) => r.id);
    const [links, msgSenders] = await Promise.all([
      db
        .select()
        .from(threadLabels)
        .where(inArray(threadLabels.threadId, tIds))
        .all(),
      db
        .select({
          threadId: messages.threadId,
          direction: messages.direction,
          fromName: messages.fromName,
          fromAddress: messages.fromAddress,
          createdAt: messages.createdAt,
        })
        .from(messages)
        .where(inArray(messages.threadId, tIds))
        .orderBy(asc(messages.createdAt))
        .all(),
    ]);
    return rows.map((r) => {
      const threadMsgs = msgSenders.filter((m) => m.threadId === r.id);
      const participants: string[] = [];
      for (const m of threadMsgs) {
        const label =
          m.direction === "outbound"
            ? "me"
            : m.fromName?.trim() || m.fromAddress.split("@")[0] || m.fromAddress;
        if (!participants.includes(label)) {
          participants.push(label);
        }
      }
      const senderLabel =
        participants.length > 2
          ? `${participants.slice(0, 2).join(", ")}, …`
          : participants.join(", ");
      return {
        ...r,
        senderLabel: senderLabel || undefined,
        labelIds: links.filter((l) => l.threadId === r.id).map((l) => l.labelId),
      };
    });
  }

  // "All Inboxes" aggregates received (inbound) inbox threads across all accessible mailboxes
  if (folder === "all_inboxes") {
    const accessibleIds = ctx.mailboxes.map((m) => m.id);
    if (accessibleIds.length === 0) {
      return NextResponse.json({ threads: [] });
    }
    const inboundRows = await db
      .select({ threadId: messages.threadId })
      .from(messages)
      .where(
        and(
          inArray(messages.mailboxId, accessibleIds),
          eq(messages.direction, "inbound")
        )
      )
      .all();
    const inboundIds = [...new Set(inboundRows.map((r) => r.threadId))];
    if (inboundIds.length === 0) {
      return NextResponse.json({ threads: [] });
    }
    const rows = await db
      .select()
      .from(threads)
      .where(
        and(
          inArray(threads.mailboxId, accessibleIds),
          eq(threads.folder, "inbox"),
          inArray(threads.id, inboundIds)
        )
      )
      .orderBy(desc(threads.lastMessageAt))
      .limit(50)
      .all();
    return NextResponse.json({ threads: await attachLabels(rows) });
  }

  if (!mailboxId) {
    return NextResponse.json({ error: "Forbidden mailbox" }, { status: 403 });
  }

  if (labelId) {
    const links = await db
      .select({ threadId: threadLabels.threadId })
      .from(threadLabels)
      .where(eq(threadLabels.labelId, labelId))
      .all();
    const ids = links.map((l) => l.threadId);
    if (ids.length === 0) {
      return NextResponse.json({ threads: [] });
    }
    const rows = await db
      .select()
      .from(threads)
      .where(and(eq(threads.mailboxId, mailboxId), inArray(threads.id, ids)))
      .orderBy(desc(threads.lastMessageAt))
      .limit(50)
      .all();
    return NextResponse.json({ threads: await attachLabels(rows) });
  }

  // If search query is provided, parse Gmail operators + query D1 FTS5
  if (q) {
    const parsedQ = parseSearchQuery(q);
    let candidateThreadIds: string[] | null = null;

    const ftsTerms: string[] = [
      ...parsedQ.textTerms,
      ...(parsedQ.from ? [parsedQ.from] : []),
      ...(parsedQ.to ? [parsedQ.to] : []),
      ...(parsedQ.subject ? [parsedQ.subject] : []),
    ];

    const safeFtsQuery = ftsTerms
      .join(" ")
      .replace(/["*]/g, " ")
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .map((term) => `"${term}"*`)
      .join(" ");

    if (safeFtsQuery) {
      const ftsRows = await db.all<{ thread_id: string }>(
        sql`SELECT DISTINCT thread_id FROM messages_fts WHERE mailbox_id = ${mailboxId} AND messages_fts MATCH ${safeFtsQuery} LIMIT 100`
      );
      candidateThreadIds = ftsRows.map((r) => r.thread_id);
      if (candidateThreadIds.length === 0) {
        return NextResponse.json({ threads: [] });
      }
    }

    const conditions = [eq(threads.mailboxId, mailboxId)];
    if (candidateThreadIds) {
      conditions.push(inArray(threads.id, candidateThreadIds));
    }
    if (parsedQ.hasAttachment) {
      conditions.push(eq(threads.hasAttachments, true));
    }
    if (parsedQ.isUnread) {
      conditions.push(eq(threads.isUnread, true));
    }
    if (parsedQ.isStarred) {
      conditions.push(eq(threads.isStarred, true));
    }
    if (
      parsedQ.folder &&
      ["inbox", "archive", "spam", "trash"].includes(parsedQ.folder)
    ) {
      conditions.push(
        eq(
          threads.folder,
          parsedQ.folder as "inbox" | "archive" | "spam" | "trash"
        )
      );
    }

    const rows = await db
      .select()
      .from(threads)
      .where(and(...conditions))
      .orderBy(desc(threads.lastMessageAt))
      .limit(50)
      .all();

    return NextResponse.json({ threads: await attachLabels(rows) });
  }

  // Folder queries
  if (folder === "starred") {
    const rows = await db
      .select()
      .from(threads)
      .where(and(eq(threads.mailboxId, mailboxId), eq(threads.isStarred, true)))
      .orderBy(desc(threads.lastMessageAt))
      .limit(50)
      .all();
    return NextResponse.json({ threads: await attachLabels(rows) });
  }

  if (folder === "snoozed") {
    const rows = await db
      .select()
      .from(threads)
      .where(
        and(eq(threads.mailboxId, mailboxId), isNotNull(threads.snoozedUntil))
      )
      .orderBy(desc(threads.lastMessageAt))
      .limit(50)
      .all();
    return NextResponse.json({ threads: await attachLabels(rows) });
  }

  if (folder === "sent" || folder === "drafts") {
    const msgRows = await db
      .select({ threadId: messages.threadId })
      .from(messages)
      .where(
        and(
          eq(messages.mailboxId, mailboxId),
          folder === "sent"
            ? and(eq(messages.direction, "outbound"), eq(messages.isDraft, false))
            : eq(messages.isDraft, true)
        )
      )
      .all();

    const ids = [...new Set(msgRows.map((m) => m.threadId))];
    if (ids.length === 0) {
      return NextResponse.json({ threads: [] });
    }
    const rows = await db
      .select()
      .from(threads)
      .where(and(eq(threads.mailboxId, mailboxId), inArray(threads.id, ids)))
      .orderBy(desc(threads.lastMessageAt))
      .limit(50)
      .all();
    return NextResponse.json({ threads: await attachLabels(rows) });
  }

  if (folder === "archive") {
    const rows = await db
      .select()
      .from(threads)
      .where(eq(threads.mailboxId, mailboxId))
      .orderBy(desc(threads.lastMessageAt))
      .limit(50)
      .all();
    return NextResponse.json({ threads: await attachLabels(rows) });
  }

  const targetFolder = (
    ["inbox", "spam", "trash"].includes(folder) ? folder : "inbox"
  ) as "inbox" | "spam" | "trash";

  if (targetFolder === "inbox") {
    const inboundRows = await db
      .select({ threadId: messages.threadId })
      .from(messages)
      .where(
        and(
          eq(messages.mailboxId, mailboxId),
          eq(messages.direction, "inbound")
        )
      )
      .all();
    const inboundIds = [...new Set(inboundRows.map((r) => r.threadId))];
    if (inboundIds.length === 0) {
      return NextResponse.json({ threads: [] });
    }
    const rows = await db
      .select()
      .from(threads)
      .where(
        and(
          eq(threads.mailboxId, mailboxId),
          eq(threads.folder, "inbox"),
          inArray(threads.id, inboundIds)
        )
      )
      .orderBy(desc(threads.lastMessageAt))
      .limit(50)
      .all();
    return NextResponse.json({ threads: await attachLabels(rows) });
  }

  const rows = await db
    .select()
    .from(threads)
    .where(
      and(eq(threads.mailboxId, mailboxId), eq(threads.folder, targetFolder))
    )
    .orderBy(desc(threads.lastMessageAt))
    .limit(50)
    .all();

  return NextResponse.json({ threads: await attachLabels(rows) });
}

const bulkActionSchema = z.object({
  mailboxId: z.string(),
  threadIds: z.array(z.string()).min(1),
  action: z.enum([
    "archive",
    "trash",
    "spam",
    "inbox",
    "markRead",
    "markUnread",
    "star",
    "unstar",
    "snooze",
    "unsnooze",
  ]),
  snoozedUntil: z.number().optional(),
});

export async function PATCH(req: Request) {
  const ctx = await getAuthorizedContext();
  if (ctx.status !== "authorized") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json();
  const parsed = bulkActionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  const writableIds = ctx.mailboxes
    .filter((m) => m.memberRole !== "viewer")
    .map((m) => m.id);

  if (parsed.data.mailboxId !== "all") {
    const mailbox = ctx.mailboxes.find((m) => m.id === parsed.data.mailboxId);
    if (!mailbox || mailbox.memberRole === "viewer") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
  } else if (writableIds.length === 0) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const db = await getDb();
  const condition = and(
    parsed.data.mailboxId === "all"
      ? inArray(threads.mailboxId, writableIds)
      : eq(threads.mailboxId, parsed.data.mailboxId),
    inArray(threads.id, parsed.data.threadIds)
  );

  switch (parsed.data.action) {
    case "archive":
      await db.update(threads).set({ folder: "archive" }).where(condition);
      break;
    case "trash":
      await db.update(threads).set({ folder: "trash" }).where(condition);
      break;
    case "spam":
      await db.update(threads).set({ folder: "spam" }).where(condition);
      break;
    case "inbox":
      await db.update(threads).set({ folder: "inbox" }).where(condition);
      break;
    case "markRead":
      await db.update(threads).set({ isUnread: false }).where(condition);
      break;
    case "markUnread":
      await db.update(threads).set({ isUnread: true }).where(condition);
      break;
    case "star":
      await db.update(threads).set({ isStarred: true }).where(condition);
      break;
    case "unstar":
      await db.update(threads).set({ isStarred: false }).where(condition);
      break;
    case "snooze":
      await db
        .update(threads)
        .set({
          folder: "archive",
          snoozedUntil:
            parsed.data.snoozedUntil ?? Date.now() + 24 * 60 * 60 * 1000,
        })
        .where(condition);
      break;
    case "unsnooze":
      await db
        .update(threads)
        .set({ folder: "inbox", snoozedUntil: null })
        .where(condition);
      break;
  }

  return NextResponse.json({ ok: true });
}
