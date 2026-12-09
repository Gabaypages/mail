import { auth, currentUser } from "@clerk/nextjs/server";
import { eq, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { mailboxes, mailboxMembers, users } from "@/db/schema";

export type AuthorizedContext =
  | {
      status: "unauthenticated";
    }
  | {
      status: "unauthorized";
      email: string | null;
    }
  | {
      status: "authorized";
      user: typeof users.$inferSelect;
      mailboxes: Array<
        typeof mailboxes.$inferSelect & { memberRole: "owner" | "editor" | "viewer" }
      >;
    };

/**
 * Verifies Clerk authentication AND enforces the Admin Team Roles allowlist in D1.
 * Also handles bootstrapping the very first admin (or ADMIN_BOOTSTRAP_EMAIL).
 */
export async function getAuthorizedContext(): Promise<AuthorizedContext> {
  const { userId } = await auth();
  if (!userId) {
    return { status: "unauthenticated" };
  }

  const clerkUser = await currentUser();
  if (!clerkUser) {
    return { status: "unauthenticated" };
  }

  const primaryEmail =
    clerkUser.emailAddresses
      .find((e) => e.id === clerkUser.primaryEmailAddressId)
      ?.emailAddress.toLowerCase() ??
    clerkUser.emailAddresses[0]?.emailAddress.toLowerCase() ??
    null;

  if (!primaryEmail) {
    return { status: "unauthorized", email: null };
  }

  const db = await getDb();
  const now = Date.now();
  const fullName =
    [clerkUser.firstName, clerkUser.lastName].filter(Boolean).join(" ").trim() ||
    clerkUser.username ||
    primaryEmail;

  let existing = await db
    .select()
    .from(users)
    .where(eq(users.email, primaryEmail))
    .get();

  // Bootstrap check: if no admin exists yet and either this is the first user
  // or it matches ADMIN_BOOTSTRAP_EMAIL, auto-promote to admin.
  if (!existing) {
    const adminCountRow = await db
      .select({ count: sql<number>`count(*)` })
      .from(users)
      .where(eq(users.role, "admin"))
      .get();

    const bootstrapEmail = process.env.ADMIN_BOOTSTRAP_EMAIL?.trim().toLowerCase();
    const isBootstrap =
      (adminCountRow?.count ?? 0) === 0 &&
      (!bootstrapEmail || bootstrapEmail === primaryEmail);

    if (isBootstrap) {
      const newUserId = crypto.randomUUID();
      await db.insert(users).values({
        id: newUserId,
        clerkUserId: clerkUser.id,
        email: primaryEmail,
        name: fullName,
        avatarUrl: clerkUser.imageUrl,
        role: "admin",
        isActive: true,
        invitedBy: "system-bootstrap",
        createdAt: now,
        updatedAt: now,
      });

      // Grant owner access to all seeded/existing mailboxes
      const allMailboxes = await db.select().from(mailboxes).all();
      for (const mbx of allMailboxes) {
        await db
          .insert(mailboxMembers)
          .values({
            mailboxId: mbx.id,
            userId: newUserId,
            role: "owner",
            createdAt: now,
          })
          .onConflictDoNothing();
      }

      existing = await db.select().from(users).where(eq(users.id, newUserId)).get();
    }
  }

  if (!existing || !existing.isActive) {
    return { status: "unauthorized", email: primaryEmail };
  }

  // Sync Clerk profile fields on login
  if (
    existing.clerkUserId !== clerkUser.id ||
    existing.name !== fullName ||
    existing.avatarUrl !== clerkUser.imageUrl
  ) {
    await db
      .update(users)
      .set({
        clerkUserId: clerkUser.id,
        name: fullName,
        avatarUrl: clerkUser.imageUrl,
        updatedAt: now,
      })
      .where(eq(users.id, existing.id));

    existing = {
      ...existing,
      clerkUserId: clerkUser.id,
      name: fullName,
      avatarUrl: clerkUser.imageUrl,
      updatedAt: now,
    };
  }

  // All allowlisted team members have access to all @betterpangasinan.org mailboxes
  const allMbx = await db.select().from(mailboxes).all();
  const accessibleMailboxes = allMbx.map((m) => ({
    ...m,
    memberRole: "owner" as const,
  }));

  return {
    status: "authorized",
    user: existing,
    mailboxes: accessibleMailboxes,
  };
}
