import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { mailboxes } from "@/db/schema";
import { getAuthorizedContext } from "@/lib/auth";
import { sanitizeEmailHtml } from "@/lib/email-utils";

const signatureSchema = z.object({
  mailboxId: z.string(),
  signatureHtml: z.string().max(10000),
});

export async function PATCH(req: Request) {
  const ctx = await getAuthorizedContext();
  if (ctx.status !== "authorized") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json();
  const parsed = signatureSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  const mailbox = ctx.mailboxes.find((m) => m.id === parsed.data.mailboxId);
  if (!mailbox || mailbox.memberRole === "viewer") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const db = await getDb();
  const cleanHtml = sanitizeEmailHtml(parsed.data.signatureHtml);
  await db
    .update(mailboxes)
    .set({ signatureHtml: cleanHtml })
    .where(eq(mailboxes.id, mailbox.id));

  return NextResponse.json({ ok: true, signatureHtml: cleanHtml });
}
