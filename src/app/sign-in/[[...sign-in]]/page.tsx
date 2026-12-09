import { SignIn } from "@clerk/nextjs";
import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { AuthShell } from "@/components/AuthShell";

export default async function SignInPage() {
  const { userId } = await auth();
  if (userId) {
    redirect("/inbox");
  }

  return (
    <AuthShell
      title="Better Pangasinan Mail"
      subtitle="Sign in with your authorized team account to access mailboxes."
    >
      <SignIn
        path="/sign-in"
        routing="path"
        signUpUrl="/sign-up"
        forceRedirectUrl="/inbox"
      />
    </AuthShell>
  );
}
