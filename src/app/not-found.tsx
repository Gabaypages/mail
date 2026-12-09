import Link from "next/link";

export default function NotFoundPage() {
  return (
    <main
      style={{
        minHeight: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: "var(--bg)",
        padding: "2rem",
      }}
    >
      <div
        className="bp-card bp-card-navy-top"
        style={{ maxWidth: "28rem", width: "100%", padding: "2rem", textAlign: "center" }}
      >
        <h1 style={{ margin: "0 0 0.5rem", color: "var(--blue-deep)" }}>Page Not Found</h1>
        <p style={{ margin: "0 0 1.25rem", color: "var(--ink-soft)" }}>
          The page you requested does not exist on Better Pangasinan Mail.
        </p>
        <Link href="/inbox" className="bp-btn bp-btn-primary">
          Go to Inbox
        </Link>
      </div>
    </main>
  );
}
