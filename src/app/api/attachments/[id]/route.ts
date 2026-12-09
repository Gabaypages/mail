import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb, getR2Bucket } from "@/db";
import { attachments, messages } from "@/db/schema";
import { getAuthorizedContext } from "@/lib/auth";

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

  const att = await db
    .select()
    .from(attachments)
    .where(eq(attachments.id, id))
    .get();

  if (!att) {
    return NextResponse.json({ error: "Attachment not found" }, { status: 404 });
  }

  const msg = await db
    .select({ mailboxId: messages.mailboxId })
    .from(messages)
    .where(eq(messages.id, att.messageId))
    .get();

  if (!msg || !ctx.mailboxes.some((m) => m.id === msg.mailboxId)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const r2 = await getR2Bucket();
  if (!r2) {
    return NextResponse.json(
      { error: "Attachment storage (R2) is not configured yet." },
      { status: 503 }
    );
  }
  const obj = await r2.get(att.r2Key);
  if (!obj) {
    return NextResponse.json({ error: "File missing from R2" }, { status: 404 });
  }

  const headers = new Headers();
  headers.set("Content-Type", att.contentType || "application/octet-stream");
  headers.set(
    "Content-Disposition",
    `${att.isInline ? "inline" : "attachment"}; filename="${att.filename.replace(/"/g, "")}"`
  );
  headers.set("X-Content-Type-Options", "nosniff");

  return new Response(obj.body, { headers });
}
