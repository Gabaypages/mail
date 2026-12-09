import { NextResponse } from "next/server";
import { getR2Bucket } from "@/db";
import { getAuthorizedContext } from "@/lib/auth";

const MAX_BYTES = 25 * 1024 * 1024; // 25 MB

export async function POST(req: Request) {
  const ctx = await getAuthorizedContext();
  if (ctx.status !== "authorized") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const formData = await req.formData();
  const mailboxId = formData.get("mailboxId");
  const file = formData.get("file");

  if (typeof mailboxId !== "string" || !(file instanceof File)) {
    return NextResponse.json({ error: "Missing mailboxId or file" }, { status: 400 });
  }

  const mailbox = ctx.mailboxes.find((m) => m.id === mailboxId);
  if (!mailbox || mailbox.memberRole === "viewer") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  if (file.size > MAX_BYTES) {
    return NextResponse.json(
      { error: "File exceeds 25 MB attachment limit." },
      { status: 413 }
    );
  }

  const r2 = await getR2Bucket();
  if (!r2) {
    return NextResponse.json(
      { error: "Attachment storage (R2) is not configured yet." },
      { status: 503 }
    );
  }
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
  const r2Key = `outbound/${mailbox.id}/${crypto.randomUUID()}-${safeName}`;
  const buffer = await file.arrayBuffer();

  await r2.put(r2Key, buffer, {
    httpMetadata: {
      contentType: file.type || "application/octet-stream",
    },
  });

  return NextResponse.json({
    r2Key,
    filename: file.name,
    contentType: file.type || "application/octet-stream",
    sizeBytes: file.size,
  });
}
