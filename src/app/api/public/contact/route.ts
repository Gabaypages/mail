import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { contacts, mailboxes, messages } from "@/db/schema";
import { extractSnippet } from "@/lib/email-utils";
import { findOrCreateThread } from "@/lib/threading";

const contactSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(120),
  email: z.string().trim().email("Please enter a valid email address").max(200),
  topic: z.enum(["general", "correction", "partnership"]).default("general"),
  subject: z.string().trim().max(200).optional(),
  message: z.string().trim().min(10, "Message must be at least 10 characters").max(5000),
  pageUrl: z.string().trim().max(500).optional(),
  // Honeypot field: bots fill it, humans leave it blank
  bp_hp_check: z.string().optional(),
});

function getCorsHeaders(origin: string | null): Record<string, string> {
  const allowedOrigins = new Set([
    "https://betterpangasinan.org",
    "https://www.betterpangasinan.org",
    "https://jadolation.github.io",
  ]);
  const isLocal =
    origin !== null &&
    (origin.startsWith("http://localhost:") || origin.startsWith("http://127.0.0.1:"));

  const allowOrigin =
    origin && (allowedOrigins.has(origin) || isLocal)
      ? origin
      : "https://www.betterpangasinan.org";

  return {
    "Access-Control-Allow-Origin": allowOrigin,
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Max-Age": "86400",
    Vary: "Origin",
  };
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export async function OPTIONS(req: Request) {
  const cors = getCorsHeaders(req.headers.get("origin"));
  return new NextResponse(null, { status: 204, headers: cors });
}

export async function POST(req: Request) {
  const cors = getCorsHeaders(req.headers.get("origin"));

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON payload" },
      { status: 400, headers: cors }
    );
  }

  const parsed = contactSchema.safeParse(body);
  if (!parsed.success) {
    const firstErr = parsed.error.issues[0]?.message ?? "Invalid form submission";
    return NextResponse.json(
      { error: firstErr },
      { status: 400, headers: cors }
    );
  }

  const data = parsed.data;

  // Silently accept honeypot triggers so bots think it succeeded
  if (data.bp_hp_check && data.bp_hp_check.trim().length > 0) {
    return NextResponse.json({ ok: true }, { status: 200, headers: cors });
  }

  const db = await getDb();
  const targetAddress =
    data.topic === "partnership"
      ? "partnerships@betterpangasinan.org"
      : "support@betterpangasinan.org";

  let mailbox = await db
    .select()
    .from(mailboxes)
    .where(eq(mailboxes.address, targetAddress))
    .get();

  if (!mailbox) {
    mailbox = await db
      .select()
      .from(mailboxes)
      .where(eq(mailboxes.address, "support@betterpangasinan.org"))
      .get();
  }

  if (!mailbox) {
    return NextResponse.json(
      { error: "No receiving mailbox configured" },
      { status: 500, headers: cors }
    );
  }

  const topicPrefix =
    data.topic === "correction"
      ? "[Correction]"
      : data.topic === "partnership"
        ? "[Partnership]"
        : "[Contact]";

  const subject = data.subject?.trim()
    ? `${topicPrefix} ${data.subject.trim()}`
    : `${topicPrefix} Message from ${data.name}`;

  const textParts = [
    `Name: ${data.name}`,
    `Email: ${data.email}`,
    `Topic: ${data.topic}`,
    data.pageUrl ? `Page URL: ${data.pageUrl}` : null,
    "",
    data.message,
  ].filter((part): part is string => part !== null);

  const textBody = textParts.join("\n");
  const htmlBody = `
    <div style="font-family: 'Plus Jakarta Sans', Inter, Arial, sans-serif; color: #13202c; line-height: 1.6;">
      <p style="margin: 0 0 8px;"><strong>From:</strong> ${escapeHtml(data.name)} &lt;${escapeHtml(data.email)}&gt;</p>
      <p style="margin: 0 0 8px;"><strong>Topic:</strong> ${escapeHtml(data.topic)}</p>
      ${data.pageUrl ? `<p style="margin: 0 0 8px;"><strong>Page URL:</strong> ${escapeHtml(data.pageUrl)}</p>` : ""}
      <hr style="border: none; border-top: 1px solid #dbe3ec; margin: 12px 0;" />
      <p style="white-space: pre-wrap; margin: 0;">${escapeHtml(data.message)}</p>
    </div>
  `.trim();

  const now = Date.now();
  const snippet = extractSnippet(textBody, htmlBody);

  const threadId = await findOrCreateThread({
    db,
    mailboxId: mailbox.id,
    subject,
    snippet,
    inReplyTo: null,
    references: [],
    hasAttachments: false,
    isUnread: true,
    timestamp: now,
  });

  const msgId = crypto.randomUUID();
  await db.insert(messages).values({
    id: msgId,
    threadId,
    mailboxId: mailbox.id,
    resendEmailId: `contact:${msgId}`,
    messageIdHeader: `<contact-${msgId}@betterpangasinan.org>`,
    inReplyTo: null,
    referencesJson: "[]",
    direction: "inbound",
    status: "delivered",
    fromAddress: data.email.toLowerCase(),
    fromName: data.name,
    toJson: JSON.stringify([{ email: mailbox.address, name: mailbox.displayName }]),
    ccJson: "[]",
    bccJson: "[]",
    replyTo: data.email.toLowerCase(),
    subject,
    htmlBody,
    textBody,
    rawHeadersJson: JSON.stringify({ source: "website-contact-form", topic: data.topic }),
    authResultsJson: JSON.stringify({ source: "website-contact-form" }),
    isRead: false,
    isDraft: false,
    receivedAt: now,
    createdAt: now,
  });

  await db.insert(contacts).values({
    id: crypto.randomUUID(),
    mailboxId: mailbox.id,
    email: data.email.toLowerCase(),
    name: data.name,
    lastContactedAt: now,
    frequency: 1,
  });

  return NextResponse.json(
    { ok: true, id: msgId },
    { status: 201, headers: cors }
  );
}
