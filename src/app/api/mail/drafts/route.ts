import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { messages } from "@/db/schema";
import { getAuthorizedContext } from "@/lib/auth";
import { extractSnippet, parseEmailList, stripHtmlToText } from "@/lib/email-utils";
import { findOrCreateThread } from "@/lib/threading";

const draftSchema = z.object({
  id: z.string().optional(),
  mailboxId: z.string(),
  to: z.string().default(""),
  cc: z.string().default(""),
  bcc: z.string().default(""),
  subject: z.string().default(""),
  htmlBody: z.string().default(""),
  textBody: z.string().default(""),
});

export async function POST(req: Request) {
  const ctx = await getAuthorizedContext();
  if (ctx.status !== "authorized") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json();
  const parsed = draftSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid draft" }, { status: 400 });
  }

  const mailbox = ctx.mailboxes.find((m) => m.id === parsed.data.mailboxId);
  if (!mailbox || mailbox.memberRole === "viewer") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const db = await getDb();
  const now = Date.now();
  const text = parsed.data.textBody || stripHtmlToText(parsed.data.htmlBody);
  const snippet = extractSnippet(text, parsed.data.htmlBody);
  const toList = parseEmailList(parsed.data.to);
  const ccList = parseEmailList(parsed.data.cc);
  const bccList = parseEmailList(parsed.data.bcc);

  if (parsed.data.id) {
    await db
      .update(messages)
      .set({
        toJson: JSON.stringify(toList),
        ccJson: JSON.stringify(ccList),
        bccJson: JSON.stringify(bccList),
        subject: parsed.data.subject || "(No subject)",
        htmlBody: parsed.data.htmlBody,
        textBody: text,
      })
      .where(
        and(
          eq(messages.id, parsed.data.id),
          eq(messages.mailboxId, mailbox.id),
          eq(messages.isDraft, true)
        )
      );
    return NextResponse.json({ id: parsed.data.id });
  }

  const threadId = await findOrCreateThread({
    db,
    mailboxId: mailbox.id,
    subject: parsed.data.subject || "(Draft)",
    snippet,
    hasAttachments: false,
    isUnread: false,
    timestamp: now,
    reopenArchived: false,
    initialFolder: "archive",
  });

  const draftId = crypto.randomUUID();
  await db.insert(messages).values({
    id: draftId,
    threadId,
    mailboxId: mailbox.id,
    direction: "outbound",
    status: "draft",
    fromAddress: mailbox.address,
    fromName: mailbox.displayName,
    toJson: JSON.stringify(toList),
    ccJson: JSON.stringify(ccList),
    bccJson: JSON.stringify(bccList),
    subject: parsed.data.subject || "(No subject)",
    htmlBody: parsed.data.htmlBody,
    textBody: text,
    isRead: true,
    isDraft: true,
    createdAt: now,
  });

  return NextResponse.json({ id: draftId, threadId }, { status: 201 });
}

export async function DELETE(req: Request) {
  const ctx = await getAuthorizedContext();
  if (ctx.status !== "authorized") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "Missing draft id" }, { status: 400 });
  }

  const db = await getDb();
  const draft = await db
    .select()
    .from(messages)
    .where(and(eq(messages.id, id), eq(messages.isDraft, true)))
    .get();

  if (!draft || !ctx.mailboxes.some((m) => m.id === draft.mailboxId)) {
    return NextResponse.json({ error: "Draft not found" }, { status: 404 });
  }

  await db.delete(messages).where(eq(messages.id, id));
  return NextResponse.json({ ok: true });
}
