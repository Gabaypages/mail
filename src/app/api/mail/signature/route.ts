import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { users } from "@/db/schema";
import { getAuthorizedContext } from "@/lib/auth";
import { sanitizeEmailHtml } from "@/lib/email-utils";

const signatureSchema = z.object({
  signatureHtml: z.string().max(15000),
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

  const db = await getDb();
  const cleanHtml = sanitizeEmailHtml(parsed.data.signatureHtml);
  await db
    .update(users)
    .set({ signatureHtml: cleanHtml, updatedAt: Date.now() })
    .where(eq(users.id, ctx.user.id));

  return NextResponse.json({ ok: true, signatureHtml: cleanHtml });
}
