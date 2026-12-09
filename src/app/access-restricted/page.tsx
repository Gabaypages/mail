import { SignOutButton } from "@clerk/nextjs";
import { ShieldAlert } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getAuthorizedContext } from "@/lib/auth";

export default async function AccessRestrictedPage() {
  const ctx = await getAuthorizedContext();

  if (ctx.status === "unauthenticated") {
    redirect("/sign-in");
  }
  if (ctx.status === "authorized") {
    redirect("/inbox");
  }

  return (
    <main
      style={{
        minHeight: "100vh",
        display: "flex",
        flexDirection: "column",
        backgroundColor: "var(--bg)",
      }}
    >
      <header
        style={{
          backgroundColor: "var(--paper)",
          borderBottom: "3px solid var(--blue-deep)",
          padding: "0.9rem 1.5rem",
        }}
      >
        <div
          style={{
            maxWidth: "78rem",
            margin: "0 auto",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
            <Image src="/logo.png" alt="Better Pangasinan" width={40} height={40} />
            <div>
              <div
                style={{
                  fontFamily: "var(--font-display)",
                  fontWeight: 700,
                  fontSize: "1.05rem",
                  color: "var(--blue-deep)",
                }}
              >
                Better Pangasinan Mail
              </div>
              <div
                style={{
                  fontSize: "0.72rem",
                  fontStyle: "italic",
                  color: "var(--ink-soft)",
                }}
              >
                Independent Civic Technology
              </div>
            </div>
          </div>
          <Link href="https://www.betterpangasinan.org/" className="bp-btn bp-btn-outline">
            Main Site
          </Link>
        </div>
      </header>

      <div
        style={{
          flex: 1,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          padding: "2rem 1rem",
        }}
      >
        <div
          className="bp-card bp-card-gold-top"
          style={{ maxWidth: "34rem", width: "100%", padding: "2rem" }}
        >
          <div
            style={{
              width: "48px",
              height: "48px",
              borderRadius: "12px",
              backgroundColor: "var(--danger-soft)",
              color: "var(--danger-ink)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              marginBottom: "1rem",
            }}
          >
            <ShieldAlert size={24} />
          </div>

          <h1
            style={{
              margin: "0 0 0.5rem",
              fontSize: "1.45rem",
              color: "var(--blue-deep)",
            }}
          >
            Access Restricted
          </h1>
          <p style={{ margin: "0 0 1rem", color: "var(--ink-soft)" }}>
            Your account (
            <span className="mono" style={{ color: "var(--ink)", fontWeight: 600 }}>
              {ctx.email ?? "unknown email"}
            </span>
            ) is not currently on the authorized team list for{" "}
            <strong>mail.betterpangasinan.org</strong>.
          </p>

          <div className="bp-notice" style={{ marginBottom: "1.5rem" }}>
            Only email addresses explicitly added by an administrator in{" "}
            <strong>Subdomain Settings → Team &amp; Roles</strong> can access Better
            Pangasinan mailboxes.
          </div>

          <div style={{ display: "flex", gap: "0.75rem", flexWrap: "wrap" }}>
            <SignOutButton redirectUrl="/sign-in">
              <button type="button" className="bp-btn bp-btn-primary">
                Sign Out &amp; Switch Account
              </button>
            </SignOutButton>
            <Link href="https://www.betterpangasinan.org/" className="bp-btn bp-btn-ghost">
              Return to betterpangasinan.org
            </Link>
          </div>
        </div>
      </div>
    </main>
  );
}
