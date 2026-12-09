import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { mailboxes } from "@/db/schema";
import { getAuthorizedContext } from "@/lib/auth";

const createMailboxSchema = z.object({
  address: z
    .string()
    .email()
    .transform((v) => v.trim().toLowerCase())
    .refine((v) => v.endsWith("@betterpangasinan.org"), {
      message: "Mailbox address must end with @betterpangasinan.org",
    }),
  displayName: z.string().trim().min(2),
  type: z.enum(["shared", "personal", "alias"]).default("shared"),
});

export async function GET() {
  const ctx = await getAuthorizedContext();
  if (ctx.status !== "authorized" || ctx.user.role !== "admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const db = await getDb();
  const list = await db.select().from(mailboxes).all();
  return NextResponse.json({ mailboxes: list });
}

export async function POST(req: Request) {
  const ctx = await getAuthorizedContext();
  if (ctx.status !== "authorized" || ctx.user.role !== "admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await req.json();
  const parsed = createMailboxSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid mailbox", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const db = await getDb();
  const existing = await db
    .select()
    .from(mailboxes)
    .where(eq(mailboxes.address, parsed.data.address))
    .get();

  if (existing) {
    return NextResponse.json(
      { error: "This mailbox address already exists." },
      { status: 409 }
    );
  }

  const id = `mbx_${crypto.randomUUID().slice(0, 8)}`;
  await db.insert(mailboxes).values({
    id,
    address: parsed.data.address,
    displayName: parsed.data.displayName,
    type: parsed.data.type,
    createdAt: Date.now(),
  });

  return NextResponse.json(
    { id, address: parsed.data.address, displayName: parsed.data.displayName },
    { status: 201 }
  );
}
