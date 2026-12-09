import { NextResponse } from "next/server";
import { eq, inArray } from "drizzle-orm";
import { getDb, getR2Bucket } from "@/db";
import {
  attachments,
  contacts,
  mailboxes,
  messages,
  webhookEvents,
} from "@/db/schema";
import {
  extractSnippet,
  parseEmailAddress,
  parseEmailList,
  stripHtmlToText,
} from "@/lib/email-utils";
import { verifySvixSignature } from "@/lib/svix";
import { findOrCreateThread } from "@/lib/threading";

interface ResendWebhookPayload {
  type: string;
  created_at?: string;
  data: {
    email_id?: string;
    from?: string;
    to?: string[];
    cc?: string[];
    bcc?: string[];
    subject?: string;
    message_id?: string;
    attachments?: Array<{
      id: string;
      filename: string;
      content_type: string;
      size?: number;
    }>;
  };
}

interface ResendReceivedEmailResponse {
  id: string;
  from: string;
  to: string[];
  cc?: string[];
  bcc?: string[];
  reply_to?: string[];
  subject: string;
  html?: string | null;
  text?: string | null;
  headers?: Record<string, string>;
  message_id?: string;
  attachments?: Array<{
    id: string;
    filename: string;
    content_type: string;
    size?: number;
    content_id?: string;
    download_url?: string;
  }>;
}

export async function POST(req: Request) {
  const rawBody = await req.text();
  const secret = process.env.RESEND_WEBHOOK_SECRET ?? "";

  const { valid, svixId } = await verifySvixSignature(rawBody, req.headers, secret);
  if (!valid) {
    return NextResponse.json({ error: "Invalid webhook signature" }, { status: 401 });
  }

  const db = await getDb();

  // Idempotency check
  if (svixId) {
    const seen = await db
      .select()
      .from(webhookEvents)
      .where(eq(webhookEvents.svixId, svixId))
      .get();
    if (seen) {
      return NextResponse.json({ ok: true, duplicate: true });
    }
  }

  const event = JSON.parse(rawBody) as ResendWebhookPayload;
  const now = Date.now();

  try {
    if (event.type === "email.received" && event.data.email_id) {
      await handleInboundEmail(event.data.email_id, now);
    } else if (
      event.data.email_id &&
      ["email.sent", "email.delivered", "email.bounced", "email.complained"].includes(
        event.type
      )
    ) {
      const statusMap: Record<string, "sent" | "delivered" | "bounced" | "failed"> = {
        "email.sent": "sent",
        "email.delivered": "delivered",
        "email.bounced": "bounced",
        "email.complained": "failed",
      };
      const nextStatus = statusMap[event.type];
      if (nextStatus) {
        await db
          .update(messages)
          .set({ status: nextStatus })
          .where(eq(messages.resendEmailId, event.data.email_id));
      }
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error("Resend webhook error:", msg);
    return NextResponse.json({ error: msg }, { status: 500 });
  }

  if (svixId) {
    await db
      .insert(webhookEvents)
      .values({
        svixId,
        provider: "resend",
        eventType: event.type,
        processedAt: now,
      })
      .onConflictDoNothing();
  }

  return NextResponse.json({ ok: true });
}

async function handleInboundEmail(resendEmailId: string, now: number) {
  const db = await getDb();
  const r2 = await getR2Bucket();

  // Deduplicate by resendEmailId
  const existingMsg = await db
    .select({ id: messages.id })
    .from(messages)
    .where(eq(messages.resendEmailId, resendEmailId))
    .get();
  if (existingMsg) return;

  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    throw new Error("Missing RESEND_API_KEY");
  }

  // Fetch full inbound email body, headers, and attachment download URLs
  const res = await fetch(
    `https://api.resend.com/emails/receiving/${encodeURIComponent(resendEmailId)}`,
    {
      headers: {
        Authorization: `Bearer ${apiKey}`,
      },
    }
  );

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(`Resend receiving API failed (${res.status}): ${errText}`);
  }

  const email = (await res.json()) as ResendReceivedEmailResponse;
  const sender = parseEmailAddress(email.from || "");
  const toList = parseEmailList(email.to ?? []);
  const ccList = parseEmailList(email.cc ?? []);
  const bccList = parseEmailList(email.bcc ?? []);

  const recipientAddresses = [
    ...toList.map((p) => p.email),
    ...ccList.map((p) => p.email),
    ...bccList.map((p) => p.email),
  ];

  let targetMailboxes =
    recipientAddresses.length > 0
      ? await db
          .select()
          .from(mailboxes)
          .where(inArray(mailboxes.address, recipientAddresses))
          .all()
      : [];

  if (targetMailboxes.length === 0) {
    const fallback = await db
      .select()
      .from(mailboxes)
      .where(eq(mailboxes.address, "support@betterpangasinan.org"))
      .get();
    if (fallback) targetMailboxes = [fallback];
  }

  const headers = email.headers ?? {};
  const inReplyTo = headers["in-reply-to"] || headers["In-Reply-To"] || null;
  const rawRefs = headers["references"] || headers["References"] || "";
  const references = (
    Array.isArray(rawRefs) ? rawRefs : String(rawRefs).split(/\s+/)
  )
    .map((r) => String(r).trim())
    .filter(Boolean);
  const messageIdHeader =
    email.message_id || headers["message-id"] || headers["Message-ID"] || null;
  const replyToHeader = Array.isArray(email.reply_to)
    ? (email.reply_to[0] ?? null)
    : (email.reply_to ?? null);

  const textBody =
    email.text?.trim() || (email.html ? stripHtmlToText(email.html) : "");
  const snippet = extractSnippet(textBody, email.html);
  const hasAttachments = (email.attachments?.length ?? 0) > 0;

  for (const mbx of targetMailboxes) {
    const threadId = await findOrCreateThread({
      db,
      mailboxId: mbx.id,
      subject: email.subject || "(No subject)",
      snippet,
      inReplyTo,
      references,
      hasAttachments,
      isUnread: true,
      timestamp: now,
    });

    const msgId = crypto.randomUUID();
    await db.insert(messages).values({
      id: msgId,
      threadId,
      mailboxId: mbx.id,
      resendEmailId: targetMailboxes.length === 1 ? resendEmailId : `${resendEmailId}:${mbx.id}`,
      messageIdHeader,
      inReplyTo,
      referencesJson: JSON.stringify(references),
      direction: "inbound",
      status: "delivered",
      fromAddress: sender.email,
      fromName: sender.name ?? null,
      toJson: JSON.stringify(toList),
      ccJson: JSON.stringify(ccList),
      bccJson: JSON.stringify(bccList),
      replyTo: replyToHeader,
      subject: email.subject || "(No subject)",
      htmlBody: email.html ?? null,
      textBody,
      rawHeadersJson: JSON.stringify(headers),
      authResultsJson: JSON.stringify({
        authenticationResults: headers["authentication-results"] ?? null,
      }),
      isRead: false,
      isDraft: false,
      receivedAt: now,
      createdAt: now,
    });

    // Store attachments in Cloudflare R2 (when configured)
    if (r2 && email.attachments && email.attachments.length > 0) {
      for (const att of email.attachments) {
        if (!att.download_url) continue;
        const attRes = await fetch(att.download_url);
        if (!attRes.ok) continue;
        const buffer = await attRes.arrayBuffer();
        const r2Key = `${mbx.id}/${msgId}/${att.id}-${att.filename}`;
        await r2.put(r2Key, buffer, {
          httpMetadata: { contentType: att.content_type },
        });
        await db.insert(attachments).values({
          id: crypto.randomUUID(),
          messageId: msgId,
          filename: att.filename,
          contentType: att.content_type,
          sizeBytes: att.size ?? buffer.byteLength,
          r2Key,
          contentId: att.content_id ?? null,
          isInline: Boolean(att.content_id),
        });
      }
    }

    // Upsert contact
    await db.insert(contacts).values({
      id: crypto.randomUUID(),
      mailboxId: mbx.id,
      email: sender.email,
      name: sender.name ?? null,
      lastContactedAt: now,
      frequency: 1,
    });
  }
}
