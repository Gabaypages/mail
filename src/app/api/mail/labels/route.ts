import { NextResponse } from "next/server";
import { and, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { labels, threadLabels, threads } from "@/db/schema";
import { getAuthorizedContext } from "@/lib/auth";

export async function GET(req: Request) {
  const ctx = await getAuthorizedContext();
  if (ctx.status !== "authorized") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const mailboxId = searchParams.get("mailboxId");
  if (!mailboxId || !ctx.mailboxes.some((m) => m.id === mailboxId)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const db = await getDb();
  const list = await db
    .select()
    .from(labels)
    .where(eq(labels.mailboxId, mailboxId))
    .all();

  return NextResponse.json({ labels: list });
}

const createLabelSchema = z.object({
  mailboxId: z.string(),
  name: z.string().trim().min(1).max(32),
  colorHex: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/)
    .default("#01407f"),
});

export async function POST(req: Request) {
  const ctx = await getAuthorizedContext();
  if (ctx.status !== "authorized") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json();
  const parsed = createLabelSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid label" }, { status: 400 });
  }

  const mailbox = ctx.mailboxes.find((m) => m.id === parsed.data.mailboxId);
  if (!mailbox || mailbox.memberRole === "viewer") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const db = await getDb();
  const id = `lbl_${crypto.randomUUID().slice(0, 8)}`;
  await db.insert(labels).values({
    id,
    mailboxId: mailbox.id,
    name: parsed.data.name,
    colorHex: parsed.data.colorHex,
  });

  return NextResponse.json(
    { id, mailboxId: mailbox.id, name: parsed.data.name, colorHex: parsed.data.colorHex },
    { status: 201 }
  );
}

const assignLabelSchema = z.object({
  mailboxId: z.string(),
  labelId: z.string(),
  threadIds: z.array(z.string()).min(1),
  action: z.enum(["add", "remove"]),
});

export async function PATCH(req: Request) {
  const ctx = await getAuthorizedContext();
  if (ctx.status !== "authorized") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json();
  const parsed = assignLabelSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  const mailbox = ctx.mailboxes.find((m) => m.id === parsed.data.mailboxId);
  if (!mailbox || mailbox.memberRole === "viewer") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const db = await getDb();
  const validThreads = await db
    .select({ id: threads.id })
    .from(threads)
    .where(
      and(
        eq(threads.mailboxId, mailbox.id),
        inArray(threads.id, parsed.data.threadIds)
      )
    )
    .all();

  const validIds = validThreads.map((t) => t.id);
  if (validIds.length === 0) {
    return NextResponse.json({ ok: true });
  }

  if (parsed.data.action === "add") {
    for (const tid of validIds) {
      await db
        .insert(threadLabels)
        .values({ threadId: tid, labelId: parsed.data.labelId })
        .onConflictDoNothing();
    }
  } else {
    await db
      .delete(threadLabels)
      .where(
        and(
          eq(threadLabels.labelId, parsed.data.labelId),
          inArray(threadLabels.threadId, validIds)
        )
      );
  }

  return NextResponse.json({ ok: true });
}

export async function DELETE(req: Request) {
  const ctx = await getAuthorizedContext();
  if (ctx.status !== "authorized") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  const mailboxId = searchParams.get("mailboxId");
  if (!id || !mailboxId) {
    return NextResponse.json({ error: "Missing parameters" }, { status: 400 });
  }

  const mailbox = ctx.mailboxes.find((m) => m.id === mailboxId);
  if (!mailbox || mailbox.memberRole === "viewer") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const db = await getDb();
  await db
    .delete(labels)
    .where(and(eq(labels.id, id), eq(labels.mailboxId, mailbox.id)));

  return NextResponse.json({ ok: true });
}
