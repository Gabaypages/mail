import { redirect } from "next/navigation";
import { getAuthorizedContext } from "@/lib/auth";

export default async function HomePage() {
  const ctx = await getAuthorizedContext();

  if (ctx.status === "unauthenticated") {
    redirect("/sign-in");
  }
  if (ctx.status === "unauthorized") {
    redirect("/access-restricted");
  }

  redirect("/inbox");
}
