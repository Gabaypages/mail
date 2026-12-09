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
  if (ctx.user.role !== "admin") {
    redirect("/inbox");
  }

  const db = await getDb();
  const allUsers = await db.select().from(users).all();
  const allMailboxes = await db.select().from(mailboxes).all();
  const memberships = await db.select().from(mailboxMembers).all();

  const initialTeam = allUsers.map((u) => ({
    id: u.id,
    email: u.email,
    name: u.name,
    role: u.role,
    isActive: u.isActive,
    clerkUserId: u.clerkUserId,
    mailboxIds: memberships.filter((m) => m.userId === u.id).map((m) => m.mailboxId),
  }));

  return (
    <SettingsShellClient
      currentUserId={ctx.user.id}
      userRole={ctx.user.role}
      initialTeam={initialTeam}
      initialMailboxes={allMailboxes}
    />
  );
}
