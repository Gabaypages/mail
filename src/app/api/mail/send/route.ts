import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { Resend } from "resend";
import { z } from "zod";
import { getDb, getR2Bucket } from "@/db";
import { attachments, contacts, messages } from "@/db/schema";
import { getAuthorizedContext } from "@/lib/auth";
import {
  extractSnippet,
  generateMessageId,
  parseEmailList,
  stripHtmlToText,
} from "@/lib/email-utils";
import { findOrCreateThread } from "@/lib/threading";

const sendSchema = z.object({
  mailboxId: z.string(),
  to: z.string().min(1),
  cc: z.string().optional(),
  bcc: z.string().optional(),
  subject: z.string().default("(No subject)"),
  htmlBody: z.string().optional(),
  textBody: z.string().optional(),
  inReplyTo: z.string().optional(),
  references: z.array(z.string()).optional(),
  scheduledAt: z.string().optional(),
  draftId: z.string().optional(),
  attachments: z
    .array(
      z.object({
        r2Key: z.string(),
        filename: z.string(),
        contentType: z.string(),
        sizeBytes: z.number(),
      })
    )
    .optional(),
});

export async function POST(req: Request) {
  const ctx = await getAuthorizedContext();
  if (ctx.status !== "authorized") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json();
  const parsed = sendSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid email payload", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const mailbox = ctx.mailboxes.find((m) => m.id === parsed.data.mailboxId);
  if (!mailbox || mailbox.memberRole === "viewer") {
    return NextResponse.json(
      { error: "You do not have permission to send from this mailbox." },
      { status: 403 }
    );
  }

  const toList = parseEmailList(parsed.data.to);
  if (toList.length === 0) {
    return NextResponse.json(
      { error: "At least one valid recipient email is required." },
      { status: 400 }
    );
  }
  const ccList = parsed.data.cc ? parseEmailList(parsed.data.cc) : [];
  const bccList = parsed.data.bcc ? parseEmailList(parsed.data.bcc) : [];

  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      { error: "RESEND_API_KEY is not configured on the server." },
      { status: 500 }
    );
  }

  const resend = new Resend(apiKey);
  const messageIdHeader = generateMessageId("betterpangasinan.org");
  const now = Date.now();

  const html =
    parsed.data.htmlBody?.trim() ||
    (parsed.data.textBody
      ? `<div style="font-family: Inter, Arial, sans-serif; line-height: 1.6; color: #13202c;">${parsed.data.textBody
          .replace(/&/g, "&amp;")
          .replace(/</g, "&lt;")
          .replace(/>/g, "&gt;")
          .replace(/\n/g, "<br/>")}</div>`
      : "<p></p>");
  const text = parsed.data.textBody?.trim() || stripHtmlToText(html);

  const customHeaders: Record<string, string> = {
    "Message-ID": messageIdHeader,
  };
  if (parsed.data.inReplyTo) {
    customHeaders["In-Reply-To"] = parsed.data.inReplyTo;
  }
  if (parsed.data.references && parsed.data.references.length > 0) {
    customHeaders["References"] = parsed.data.references.join(" ");
  }

  const fromHeader = `${mailbox.displayName} <${mailbox.address}>`;

  // Load any staged outbound attachments from Cloudflare R2
  const r2Attachments = parsed.data.attachments ?? [];
  const resendAttachments: Array<{ filename: string; content: Buffer }> = [];
  if (r2Attachments.length > 0) {
    const r2 = await getR2Bucket();
    if (r2) {
      for (const att of r2Attachments) {
        if (!att.r2Key.startsWith(`outbound/${mailbox.id}/`)) {
          return NextResponse.json({ error: "Invalid attachment key" }, { status: 403 });
        }
        const obj = await r2.get(att.r2Key);
        if (obj) {
          const arrBuf = await obj.arrayBuffer();
          resendAttachments.push({
            filename: att.filename,
            content: Buffer.from(arrBuf),
          });
        }
      }
    }
  }

  const { data: sentData, error: sendError } = await resend.emails.send({
    from: fromHeader,
    to: toList.map((p) => p.email),
    cc: ccList.length > 0 ? ccList.map((p) => p.email) : undefined,
    bcc: bccList.length > 0 ? bccList.map((p) => p.email) : undefined,
    subject: parsed.data.subject,
    html,
    text,
    headers: customHeaders,
    scheduledAt: parsed.data.scheduledAt,
    attachments: resendAttachments.length > 0 ? resendAttachments : undefined,
  });

  if (sendError || !sentData) {
    return NextResponse.json(
      { error: sendError?.message ?? "Failed to send email via Resend." },
      { status: 502 }
    );
  }

  const db = await getDb();
  const snippet = extractSnippet(text, html);
  const threadId = await findOrCreateThread({
    db,
    mailboxId: mailbox.id,
    subject: parsed.data.subject,
    snippet,
    inReplyTo: parsed.data.inReplyTo,
    references: parsed.data.references,
    hasAttachments: r2Attachments.length > 0,
    isUnread: false,
    timestamp: now,
    reopenArchived: false,
    initialFolder: "archive",
  });

  const msgId = crypto.randomUUID();
  await db.insert(messages).values({
    id: msgId,
    threadId,
    mailboxId: mailbox.id,
    resendEmailId: sentData.id,
    messageIdHeader,
    inReplyTo: parsed.data.inReplyTo ?? null,
    referencesJson: JSON.stringify(parsed.data.references ?? []),
    direction: "outbound",
    status: parsed.data.scheduledAt ? "queued" : "sent",
    fromAddress: mailbox.address,
    fromName: mailbox.displayName,
    toJson: JSON.stringify(toList),
    ccJson: JSON.stringify(ccList),
    bccJson: JSON.stringify(bccList),
    subject: parsed.data.subject,
    htmlBody: html,
    textBody: text,
    isRead: true,
    isDraft: false,
    scheduledAt: parsed.data.scheduledAt
      ? Date.parse(parsed.data.scheduledAt)
      : null,
    sentAt: now,
    createdAt: now,
  });

  for (const att of r2Attachments) {
    await db.insert(attachments).values({
      id: crypto.randomUUID(),
      messageId: msgId,
      filename: att.filename,
      contentType: att.contentType,
      sizeBytes: att.sizeBytes,
      r2Key: att.r2Key,
      isInline: false,
    });
  }

  // Remove draft if this send originated from a saved draft
  if (parsed.data.draftId) {
    await db.delete(messages).where(eq(messages.id, parsed.data.draftId));
  }

  // Record recipients in contacts
  for (const recipient of [...toList, ...ccList]) {
    await db.insert(contacts).values({
      id: crypto.randomUUID(),
      mailboxId: mailbox.id,
      email: recipient.email,
      name: recipient.name ?? null,
      lastContactedAt: now,
      frequency: 1,
    });
  }

  return NextResponse.json({
    ok: true,
    messageId: msgId,
    threadId,
    resendEmailId: sentData.id,
  });
}
