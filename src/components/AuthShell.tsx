import { HelpCircle, Mail, ShieldCheck } from "lucide-react";
import Image from "next/image";
import Link from "next/link";

interface AuthShellProps {
  title: string;
  subtitle: string;
  children: React.ReactNode;
}

export function AuthShell({ title, subtitle, children }: AuthShellProps) {
  return (
    <div
      style={{
        minHeight: "100vh",
        display: "flex",
        flexDirection: "column",
        backgroundColor: "var(--bg)",
      }}
    >
      {/* Signature Better Pangasinan Sticky White Header */}
      <header
        style={{
          position: "sticky",
          top: 0,
          zIndex: 30,
          backgroundColor: "var(--paper)",
          borderBottom: "3px solid var(--blue-deep)",
          padding: "0.7rem 1rem",
        }}
      >
        <div
          style={{
            maxWidth: "74rem",
            margin: "0 auto",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "0.75rem",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "0.65rem", minWidth: 0 }}>
            <Image src="/logo.png" alt="Better Pangasinan" width={38} height={38} />
            <div style={{ minWidth: 0 }}>
              <div
                style={{
                  fontFamily: "var(--font-display)",
                  fontWeight: 700,
                  fontSize: "1.05rem",
                  lineHeight: 1.1,
                  color: "var(--blue-deep)",
                  whiteSpace: "nowrap",
                }}
              >
                Better Pangasinan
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

          <Link
            href="https://www.betterpangasinan.org/"
            target="_blank"
            rel="noopener noreferrer"
            className="bp-btn bp-btn-outline"
            style={{
              minHeight: "2.25rem",
              padding: "0.3rem 0.9rem",
              fontSize: "0.84rem",
              whiteSpace: "nowrap",
              flexShrink: 0,
            }}
          >
            Main Site
          </Link>
        </div>
      </header>

      {/* 2-Column Navy Wave Hero */}
      <main style={{ flex: 1, display: "flex", flexDirection: "column" }}>
        <section
          style={{
            position: "relative",
            backgroundColor: "var(--blue-deep)",
            color: "#ffffff",
            padding: "2rem 1.25rem 4.25rem",
          }}
        >
          <div className="bp-auth-grid" style={{ position: "relative", zIndex: 2 }}>
            {/* Header Copy */}
            <div className="bp-auth-header">
              <div
                style={{
                  fontFamily: "var(--font-display)",
                  fontSize: "0.75rem",
                  fontWeight: 700,
                  letterSpacing: "0.1em",
                  textTransform: "uppercase",
                  color: "var(--gold)",
                  marginBottom: "0.6rem",
                }}
              >
                Team Webmail Portal
              </div>
              <h1
                style={{
                  margin: "0 0 0.75rem",
                  fontSize: "clamp(1.9rem, 3.6vw, 2.6rem)",
                  fontWeight: 700,
                  letterSpacing: "-0.025em",
                  lineHeight: 1.16,
                  color: "#ffffff",
                }}
              >
                {title}
              </h1>
              <p
                style={{
                  margin: 0,
                  color: "#e3ecf8",
                  fontSize: "1.02rem",
                  lineHeight: 1.6,
                  maxWidth: "34rem",
                }}
              >
                {subtitle}
              </p>
            </div>

            {/* Translucent Snapshot Card (below form on mobile) */}
            <div className="bp-auth-snapshot">
              <div
                style={{
                  backgroundColor: "rgba(3, 28, 61, 0.72)",
                  border: "1px solid rgba(255, 255, 255, 0.22)",
                  borderRadius: "18px",
                  boxShadow: "0 16px 36px rgba(0, 18, 45, 0.2)",
                  backdropFilter: "blur(8px)",
                  padding: "0.25rem 1.25rem",
                  maxWidth: "33rem",
                }}
              >
                <SnapshotRow
                  icon={<Mail size={18} color="#fbc711" />}
                  label="Official Communications"
                  value="Verified @betterpangasinan.org team webmail"
                />
                <SnapshotRow
                  icon={<ShieldCheck size={18} color="#fbc711" />}
                  label="Authorized Access Only"
                  value="Restricted to approved Better Pangasinan team members"
                />
                <SnapshotRow
                  icon={<HelpCircle size={18} color="#fbc711" />}
                  label="Need Access?"
                  value="Contact your team administrator to be added"
                  last
                />
              </div>
            </div>

            {/* Clerk Sign-In / Sign-Up Card (above snapshot on mobile) */}
            <div className="bp-auth-form">{children}</div>
          </div>

          {/* Organic Wave Divider */}
          <div
            style={{
              position: "absolute",
              left: 0,
              right: 0,
              bottom: -1,
              height: "56px",
              backgroundImage: "url('/hero-wave.svg')",
              backgroundSize: "100% 100%",
              backgroundRepeat: "no-repeat",
              pointerEvents: "none",
            }}
          />
        </section>
      </main>

      {/* Clean White Civic Footer */}
      <footer
        style={{
          backgroundColor: "var(--paper)",
          borderTop: "1px solid var(--line)",
          padding: "1.25rem 1.5rem",
          fontSize: "0.84rem",
          color: "var(--ink-soft)",
        }}
      >
        <div
          style={{
            maxWidth: "74rem",
            margin: "0 auto",
            display: "flex",
            flexWrap: "wrap",
            justifyContent: "space-between",
            alignItems: "center",
            gap: "0.75rem",
          }}
        >
          <span>
            <strong style={{ color: "var(--blue-deep)" }}>Better Pangasinan</strong> —
            Independent civic technology. Not an official government portal.
          </span>
          <Link href="https://www.betterpangasinan.org/">
            www.betterpangasinan.org
          </Link>
        </div>
      </footer>
    </div>
  );
}

function SnapshotRow({
  icon,
  label,
  value,
  mono = false,
  last = false,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  mono?: boolean;
  last?: boolean;
}) {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: "0.9rem",
        padding: "0.9rem 0",
        borderBottom: last ? "none" : "1px solid rgba(255, 255, 255, 0.16)",
      }}
    >
      <div
        style={{
          width: "36px",
          height: "36px",
          borderRadius: "9999px",
          backgroundColor: "rgba(255, 255, 255, 0.12)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          flexShrink: 0,
        }}
      >
        {icon}
      </div>
      <div>
        <div
          style={{
            fontSize: "0.75rem",
            color: "#cbd9ec",
            fontWeight: 600,
          }}
        >
          {label}
        </div>
        <div
          className={mono ? "mono" : undefined}
          style={{
            fontSize: mono ? "0.84rem" : "0.92rem",
            color: "#ffffff",
            fontWeight: 600,
          }}
        >
          {value}
        </div>
      </div>
    </div>
  );
}
