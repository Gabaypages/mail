import { redirect } from "next/navigation";
import { getAuthorizedContext } from "@/lib/auth";
import { InboxShellClient } from "@/components/InboxShellClient";

export default async function InboxPage() {
  const ctx = await getAuthorizedContext();

  if (ctx.status === "unauthenticated") {
    redirect("/sign-in");
  }
  if (ctx.status === "unauthorized") {
    redirect("/access-restricted");
  }

  return (
    <InboxShellClient
      user={{
        id: ctx.user.id,
        email: ctx.user.email,
        name: ctx.user.name,
        role: ctx.user.role,
        signatureHtml: ctx.user.signatureHtml,
      }}
      mailboxes={ctx.mailboxes.map((m) => ({
        id: m.id,
        address: m.address,
        displayName: m.displayName,
        signatureHtml: m.signatureHtml,
        memberRole: m.memberRole,
      }))}
    />
  );
}
