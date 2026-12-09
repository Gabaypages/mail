import { SignUp } from "@clerk/nextjs";
import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { AuthShell } from "@/components/AuthShell";

export default async function SignUpPage() {
  const { userId } = await auth();
  if (userId) {
    redirect("/inbox");
  }

  return (
    <AuthShell
      title="Team Account Setup"
      subtitle="Only email addresses invited by an administrator can access mailboxes."
    >
      <SignUp
        path="/sign-up"
        routing="path"
        signInUrl="/sign-in"
        forceRedirectUrl="/inbox"
      />
    </AuthShell>
  );
}
