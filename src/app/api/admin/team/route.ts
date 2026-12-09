import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { mailboxes, mailboxMembers, users } from "@/db/schema";
import { getAuthorizedContext } from "@/lib/auth";

const createMemberSchema = z.object({
  email: z.string().email().transform((v) => v.trim().toLowerCase()),
  name: z.string().trim().optional(),
  role: z.enum(["admin", "member"]).default("member"),
  mailboxIds: z.array(z.string()).default([]),
});

const updateMemberSchema = z.object({
  userId: z.string(),
  role: z.enum(["admin", "member"]).optional(),
  isActive: z.boolean().optional(),
  mailboxIds: z.array(z.string()).optional(),
});

export async function GET() {
  const ctx = await getAuthorizedContext();
  if (ctx.status !== "authorized" || ctx.user.role !== "admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const db = await getDb();
  const allUsers = await db.select().from(users).all();
  const allMailboxes = await db.select().from(mailboxes).all();
  const memberships = await db.select().from(mailboxMembers).all();

  const team = allUsers.map((u) => ({
    ...u,
    mailboxIds: memberships
      .filter((m) => m.userId === u.id)
      .map((m) => m.mailboxId),
  }));

  return NextResponse.json({ team, mailboxes: allMailboxes });
}

export async function POST(req: Request) {
  const ctx = await getAuthorizedContext();
  if (ctx.status !== "authorized" || ctx.user.role !== "admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await req.json();
  const parsed = createMemberSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid request", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const db = await getDb();
  const now = Date.now();

  const existing = await db
    .select()
    .from(users)
    .where(eq(users.email, parsed.data.email))
    .get();

  if (existing) {
    return NextResponse.json(
      { error: "This email is already in the team allowlist." },
      { status: 409 }
    );
  }

  const newUserId = crypto.randomUUID();
  await db.insert(users).values({
    id: newUserId,
    email: parsed.data.email,
    name: parsed.data.name || null,
    role: parsed.data.role,
    isActive: true,
    invitedBy: ctx.user.email,
    createdAt: now,
    updatedAt: now,
  });

  for (const mailboxId of parsed.data.mailboxIds) {
    await db
      .insert(mailboxMembers)
      .values({
        mailboxId,
        userId: newUserId,
        role: parsed.data.role === "admin" ? "owner" : "editor",
        createdAt: now,
      })
      .onConflictDoNothing();
  }

  return NextResponse.json({ id: newUserId, email: parsed.data.email }, { status: 201 });
}

export async function PATCH(req: Request) {
  const ctx = await getAuthorizedContext();
  if (ctx.status !== "authorized" || ctx.user.role !== "admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await req.json();
  const parsed = updateMemberSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid request", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const db = await getDb();
  const { userId, role, isActive, mailboxIds } = parsed.data;

  // Prevent admin from locking themselves out
  if (userId === ctx.user.id && isActive === false) {
    return NextResponse.json(
      { error: "You cannot deactivate your own admin account." },
      { status: 400 }
    );
  }

  const updates: Partial<typeof users.$inferInsert> = { updatedAt: Date.now() };
  if (role !== undefined) updates.role = role;
  if (isActive !== undefined) updates.isActive = isActive;

  await db.update(users).set(updates).where(eq(users.id, userId));

  if (mailboxIds !== undefined) {
    await db.delete(mailboxMembers).where(eq(mailboxMembers.userId, userId));
    const now = Date.now();
    for (const mailboxId of mailboxIds) {
      await db.insert(mailboxMembers).values({
        mailboxId,
        userId,
        role: role === "admin" ? "owner" : "editor",
        createdAt: now,
      });
    }
  }

  return NextResponse.json({ ok: true });
}

export async function DELETE(req: Request) {
  const ctx = await getAuthorizedContext();
  if (ctx.status !== "authorized" || ctx.user.role !== "admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { searchParams } = new URL(req.url);
  const userId = searchParams.get("userId");
  if (!userId) {
    return NextResponse.json({ error: "Missing userId" }, { status: 400 });
  }
  if (userId === ctx.user.id) {
    return NextResponse.json(
      { error: "You cannot remove your own admin account." },
      { status: 400 }
    );
  }

  const db = await getDb();
  await db.delete(users).where(eq(users.id, userId));
  return NextResponse.json({ ok: true });
}
