import { redirect } from "next/navigation";
import { getDb } from "@/db";
import { mailboxes, mailboxMembers, users } from "@/db/schema";
import { getAuthorizedContext } from "@/lib/auth";
import { SettingsShellClient } from "@/components/SettingsShellClient";

export default async function SettingsPage() {
  const ctx = await getAuthorizedContext();

  if (ctx.status === "unauthenticated") {
    redirect("/sign-in");
  }
  if (ctx.status === "unauthorized") {
    redirect("/access-restricted");
  }

  const isAdmin = ctx.user.role === "admin";
  const db = await getDb();
  const allMailboxes = await db.select().from(mailboxes).all();

  let initialTeam: Array<{
    id: string;
    email: string;
    name: string | null;
    role: "admin" | "member";
    isActive: boolean;
    clerkUserId: string | null;
    mailboxIds: string[];
  }> = [];

  if (isAdmin) {
    const allUsers = await db.select().from(users).all();
    const memberships = await db.select().from(mailboxMembers).all();
    initialTeam = allUsers.map((u) => ({
      id: u.id,
      email: u.email,
      name: u.name,
      role: u.role,
      isActive: u.isActive,
      clerkUserId: u.clerkUserId,
      mailboxIds: memberships.filter((m) => m.userId === u.id).map((m) => m.mailboxId),
    }));
  }

  return (
    <SettingsShellClient
      currentUserId={ctx.user.id}
      currentUserName={ctx.user.name}
      currentUserEmail={ctx.user.email}
      currentUserSignature={ctx.user.signatureHtml}
      userRole={ctx.user.role}
      initialTeam={initialTeam}
      initialMailboxes={allMailboxes}
    />
  );
}
