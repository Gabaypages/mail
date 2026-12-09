"use client";

import { useState } from "react";
import {
  FileSignature,
  MailPlus,
  ShieldCheck,
  Sparkles,
  Trash2,
  UserPlus,
  Users,
} from "lucide-react";
import { buildSignatureHtml, DEFAULT_PRIVACY_NOTICE } from "@/lib/signature-template";

interface TeamUser {
  id: string;
  email: string;
  name: string | null;
  role: "admin" | "member";
  isActive: boolean;
  clerkUserId: string | null;
  mailboxIds: string[];
}

interface TeamSettingsClientProps {
  currentUserId: string;
  currentUserName: string | null;
  currentUserEmail: string;
  currentUserSignature: string | null;
  isAdmin: boolean;
  initialTeam: TeamUser[];
}

export function TeamSettingsClient({
  currentUserId,
  currentUserName,
  currentUserEmail,
  currentUserSignature,
  isAdmin,
  initialTeam,
}: TeamSettingsClientProps) {
  const [team, setTeam] = useState<TeamUser[]>(initialTeam);

  // Invite form state
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteName, setInviteName] = useState("");
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // New mailbox form state
  const [newAddress, setNewAddress] = useState("");
  const [newDisplayName, setNewDisplayName] = useState("");

  // Per-user personal signature state
  const defaultDisplayName = (currentUserName || currentUserEmail.split("@")[0]).toUpperCase();
  const [tplName, setTplName] = useState<string>(defaultDisplayName);
  const [tplRole, setTplRole] = useState<string>("Team Member | Better Pangasinan");
  const [tplPhone, setTplPhone] = useState<string>("");
  const [tplEmail, setTplEmail] = useState<string>(currentUserEmail);
  const [tplWebsite, setTplWebsite] = useState<string>("betterpangasinan.org");
  const [tplPrivacy, setTplPrivacy] = useState<string>(DEFAULT_PRIVACY_NOTICE);
  const [showRawHtml, setShowRawHtml] = useState<boolean>(false);

  const [sigHtml, setSigHtml] = useState<string>(
    currentUserSignature ||
      buildSignatureHtml({
        name: defaultDisplayName,
        role: "Team Member | Better Pangasinan",
        phone: "",
        email: currentUserEmail,
        website: "betterpangasinan.org",
        privacyNotice: DEFAULT_PRIVACY_NOTICE,
        logoUrl: "/logo.png",
      })
  );

  async function refreshTeam() {
    const res = await fetch("/api/admin/team");
    if (res.ok) {
      const data = (await res.json()) as { team: TeamUser[] };
      setTeam(data.team);
    }
  }

  async function handleInvite(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const res = await fetch("/api/admin/team", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: inviteEmail,
          name: inviteName,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setErrorMsg(data.error ?? "Failed to add team member.");
      } else {
        setInviteEmail("");
        setInviteName("");
        setStatusMsg("Team member added to the login allowlist.");
        await refreshTeam();
      }
    } finally {
      setBusy(false);
    }
  }

  async function toggleActive(member: TeamUser) {
    setErrorMsg(null);
    const res = await fetch("/api/admin/team", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId: member.id, isActive: !member.isActive }),
    });
    if (!res.ok) {
      const d = (await res.json()) as { error?: string };
      setErrorMsg(d.error ?? "Could not update user status.");
      return;
    }
    await refreshTeam();
  }

  async function removeMember(userId: string) {
    setErrorMsg(null);
    const res = await fetch(`/api/admin/team?userId=${encodeURIComponent(userId)}`, {
      method: "DELETE",
    });
    if (!res.ok) {
      const d = (await res.json()) as { error?: string };
      setErrorMsg(d.error ?? "Could not remove user.");
      return;
    }
    await refreshTeam();
  }

  async function handleCreateMailbox(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const res = await fetch("/api/admin/mailboxes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          address: newAddress,
          displayName: newDisplayName,
          type: "shared",
        }),
      });
      const d = (await res.json()) as { error?: string };
      if (!res.ok) {
        setErrorMsg(d.error ?? "Could not create mailbox.");
      } else {
        setNewAddress("");
        setNewDisplayName("");
        setStatusMsg("Mailbox created.");
        await refreshTeam();
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveSignature(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const res = await fetch("/api/mail/signature", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          signatureHtml: sigHtml,
        }),
      });
      const d = (await res.json()) as { signatureHtml?: string; error?: string };
      if (!res.ok) {
        setErrorMsg(d.error ?? "Could not save signature.");
      } else {
        if (d.signatureHtml !== undefined) setSigHtml(d.signatureHtml);
        setStatusMsg("Your personal email signature has been saved.");
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <main
      className="bp-card"
      style={{
        display: "flex",
        flexDirection: "column",
        overflow: "hidden",
        minHeight: "calc(100vh - 6.5rem)",
        minWidth: 0,
      }}
    >
      {/* Unified Workspace Toolbar */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "0.75rem 1.25rem",
          borderBottom: "1px solid var(--line)",
          backgroundColor: "var(--paper)",
          flexWrap: "wrap",
          gap: "0.5rem",
        }}
      >
        <div>
          <h1 style={{ margin: 0, fontSize: "1.2rem", color: "var(--blue-deep)" }}>
            Settings{isAdmin ? " — Team & Personal Signature" : " — Email Signature"}
          </h1>
          <p style={{ margin: "0.15rem 0 0", fontSize: "0.84rem", color: "var(--ink-soft)" }}>
            {isAdmin
              ? "Customize your personal signature, manage allowlisted logins, and create @betterpangasinan.org mailboxes."
              : "Customize your personal Better Pangasinan email signature."}
          </p>
        </div>
        {isAdmin && (
          <span className="bp-badge bp-badge-blue">
            <ShieldCheck size={14} /> Allowlist Active
          </span>
        )}
      </div>

      <div style={{ padding: "1.25rem", overflowY: "auto", flex: 1 }}>
        {statusMsg && (
          <div className="bp-notice" style={{ marginBottom: "1.25rem" }}>
            {statusMsg}
          </div>
        )}
        {errorMsg && (
          <div
            style={{
              marginBottom: "1.25rem",
              padding: "0.85rem 1rem",
              borderRadius: "var(--radius-sm)",
              backgroundColor: "var(--danger-soft)",
              color: "var(--danger-ink)",
              borderLeft: "3px solid var(--danger)",
            }}
          >
            {errorMsg}
          </div>
        )}

        {/* Personal Email Signature Card (Available to All Team Members) */}
        <form
          onSubmit={handleSaveSignature}
          className="bp-card bp-card-gold-top"
          style={{ padding: "1.5rem", marginBottom: isAdmin ? "1.75rem" : 0 }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              flexWrap: "wrap",
              gap: "0.75rem",
              marginBottom: "1rem",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "0.6rem" }}>
              <FileSignature size={20} color="#01407f" />
              <h2 style={{ margin: 0, fontSize: "1.1rem", color: "var(--blue-deep)" }}>
                Your Personal Email Signature
              </h2>
            </div>
            <button
              type="button"
              onClick={() => {
                const appOrigin =
                  typeof window !== "undefined" ? window.location.origin : "";
                setSigHtml(
                  buildSignatureHtml({
                    name: tplName,
                    role: tplRole,
                    phone: tplPhone,
                    email: tplEmail,
                    website: tplWebsite,
                    privacyNotice: tplPrivacy,
                    logoUrl: `${appOrigin}/logo.png`,
                  })
                );
              }}
              className="bp-btn bp-btn-outline"
              style={{ minHeight: "2.2rem", padding: "0.3rem 0.9rem", fontSize: "0.82rem" }}
            >
              <Sparkles size={14} />
              <span>Generate from Template</span>
            </button>
          </div>

          <div style={{ display: "grid", gap: "0.85rem" }}>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
                gap: "0.7rem",
                padding: "0.9rem",
                backgroundColor: "var(--bg)",
                borderRadius: "var(--radius-sm)",
                border: "1px solid var(--line)",
              }}
            >
              <div>
                <label style={{ display: "block", fontSize: "0.78rem", fontWeight: 600, marginBottom: "0.25rem" }}>
                  Full Name
                </label>
                <input
                  type="text"
                  className="bp-input"
                  style={{ minHeight: "2.25rem", fontSize: "0.85rem" }}
                  value={tplName}
                  onChange={(e) => setTplName(e.target.value)}
                />
              </div>
              <div>
                <label style={{ display: "block", fontSize: "0.78rem", fontWeight: 600, marginBottom: "0.25rem" }}>
                  Role &amp; Organization
                </label>
                <input
                  type="text"
                  className="bp-input"
                  style={{ minHeight: "2.25rem", fontSize: "0.85rem" }}
                  value={tplRole}
                  onChange={(e) => setTplRole(e.target.value)}
                />
              </div>
              <div>
                <label style={{ display: "block", fontSize: "0.78rem", fontWeight: 600, marginBottom: "0.25rem" }}>
                  Phone
                </label>
                <input
                  type="text"
                  className="bp-input"
                  style={{ minHeight: "2.25rem", fontSize: "0.85rem" }}
                  placeholder="0975 752 2427"
                  value={tplPhone}
                  onChange={(e) => setTplPhone(e.target.value)}
                />
              </div>
              <div>
                <label style={{ display: "block", fontSize: "0.78rem", fontWeight: 600, marginBottom: "0.25rem" }}>
                  Contact Email
                </label>
                <input
                  type="email"
                  className="bp-input"
                  style={{ minHeight: "2.25rem", fontSize: "0.85rem" }}
                  value={tplEmail}
                  onChange={(e) => setTplEmail(e.target.value)}
                />
              </div>
              <div>
                <label style={{ display: "block", fontSize: "0.78rem", fontWeight: 600, marginBottom: "0.25rem" }}>
                  Website
                </label>
                <input
                  type="text"
                  className="bp-input"
                  style={{ minHeight: "2.25rem", fontSize: "0.85rem" }}
                  value={tplWebsite}
                  onChange={(e) => setTplWebsite(e.target.value)}
                />
              </div>
              <div style={{ gridColumn: "1 / -1" }}>
                <label style={{ display: "block", fontSize: "0.78rem", fontWeight: 600, marginBottom: "0.25rem" }}>
                  Privacy Notice
                </label>
                <input
                  type="text"
                  className="bp-input"
                  style={{ minHeight: "2.25rem", fontSize: "0.84rem" }}
                  value={tplPrivacy}
                  onChange={(e) => setTplPrivacy(e.target.value)}
                />
              </div>
            </div>

            <div>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  marginBottom: "0.35rem",
                }}
              >
                <span style={{ fontSize: "0.82rem", fontWeight: 600 }}>Live Preview</span>
                <button
                  type="button"
                  onClick={() => setShowRawHtml((v) => !v)}
                  style={{
                    background: "transparent",
                    border: "none",
                    color: "var(--blue-bright)",
                    fontSize: "0.8rem",
                    fontWeight: 600,
                    cursor: "pointer",
                  }}
                >
                  {showRawHtml ? "Hide HTML" : "Edit Raw HTML"}
                </button>
              </div>
              <div
                style={{
                  padding: "1rem",
                  borderRadius: "var(--radius-sm)",
                  border: "1px solid var(--line)",
                  backgroundColor: "#ffffff",
                  overflowX: "auto",
                }}
                dangerouslySetInnerHTML={{ __html: sigHtml }}
              />
            </div>

            {showRawHtml && (
              <div>
                <label
                  style={{
                    display: "block",
                    fontSize: "0.82rem",
                    fontWeight: 600,
                    marginBottom: "0.3rem",
                  }}
                >
                  Signature HTML
                </label>
                <textarea
                  rows={5}
                  className="bp-input mono"
                  style={{ resize: "vertical", paddingTop: "0.65rem", fontSize: "0.8rem" }}
                  value={sigHtml}
                  onChange={(e) => setSigHtml(e.target.value)}
                />
              </div>
            )}

            <div>
              <button type="submit" disabled={busy} className="bp-btn bp-btn-primary">
                <FileSignature size={16} />
                <span>Save Signature</span>
              </button>
            </div>
          </div>
        </form>

        {/* Admin-Only Team & Mailbox Management */}
        {isAdmin && (
          <>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))",
                gap: "1.5rem",
                marginBottom: "1.75rem",
              }}
            >
              {/* Add Team Member Form */}
              <form
                onSubmit={handleInvite}
                className="bp-card bp-card-navy-top"
                style={{ padding: "1.5rem" }}
              >
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "0.6rem",
                    marginBottom: "1rem",
                  }}
                >
                  <UserPlus size={20} color="#01407f" />
                  <h2 style={{ margin: 0, fontSize: "1.15rem", color: "var(--blue-deep)" }}>
                    Allowlist a Team Email
                  </h2>
                </div>

                <div style={{ display: "grid", gap: "0.85rem" }}>
                  <div>
                    <label
                      style={{
                        display: "block",
                        fontSize: "0.82rem",
                        fontWeight: 600,
                        marginBottom: "0.3rem",
                      }}
                    >
                      Clerk Login Email Address
                    </label>
                    <input
                      type="email"
                      required
                      className="bp-input"
                      placeholder="volunteer@gmail.com"
                      value={inviteEmail}
                      onChange={(e) => setInviteEmail(e.target.value)}
                    />
                  </div>

                  <div>
                    <label
                      style={{
                        display: "block",
                        fontSize: "0.82rem",
                        fontWeight: 600,
                        marginBottom: "0.3rem",
                      }}
                    >
                      Display Name
                    </label>
                    <input
                      type="text"
                      className="bp-input"
                      placeholder="Maria Santos"
                      value={inviteName}
                      onChange={(e) => setInviteName(e.target.value)}
                    />
                  </div>

                  <button type="submit" disabled={busy} className="bp-btn bp-btn-primary">
                    <UserPlus size={16} />
                    <span>Add to Team Allowlist</span>
                  </button>
                </div>
              </form>

              {/* Create New @betterpangasinan.org Mailbox */}
              <form
                onSubmit={handleCreateMailbox}
                className="bp-card bp-card-navy-top"
                style={{ padding: "1.5rem" }}
              >
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "0.6rem",
                    marginBottom: "1rem",
                  }}
                >
                  <MailPlus size={20} color="#01407f" />
                  <h2 style={{ margin: 0, fontSize: "1.15rem", color: "var(--blue-deep)" }}>
                    Create @betterpangasinan.org Address
                  </h2>
                </div>

                <div style={{ display: "grid", gap: "0.85rem" }}>
                  <div>
                    <label
                      style={{
                        display: "block",
                        fontSize: "0.82rem",
                        fontWeight: 600,
                        marginBottom: "0.3rem",
                      }}
                    >
                      Email Address
                    </label>
                    <input
                      type="email"
                      required
                      className="bp-input"
                      placeholder="press@betterpangasinan.org"
                      value={newAddress}
                      onChange={(e) => setNewAddress(e.target.value)}
                    />
                  </div>

                  <div>
                    <label
                      style={{
                        display: "block",
                        fontSize: "0.82rem",
                        fontWeight: 600,
                        marginBottom: "0.3rem",
                      }}
                    >
                      Sender Display Name
                    </label>
                    <input
                      type="text"
                      required
                      className="bp-input"
                      placeholder="Better Pangasinan Press Desk"
                      value={newDisplayName}
                      onChange={(e) => setNewDisplayName(e.target.value)}
                    />
                  </div>

                  <button type="submit" disabled={busy} className="bp-btn bp-btn-outline">
                    <MailPlus size={16} />
                    <span>Create Mailbox</span>
                  </button>
                </div>
              </form>
            </div>

            {/* Team Members Table */}
            <section className="bp-card bp-card-navy-top" style={{ overflow: "hidden" }}>
              <div
                style={{
                  padding: "1.15rem 1.5rem",
                  borderBottom: "1px solid var(--line)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: "0.6rem" }}>
                  <Users size={19} color="#01407f" />
                  <h2 style={{ margin: 0, fontSize: "1.1rem", color: "var(--blue-deep)" }}>
                    Authorized Team Members ({team.length})
                  </h2>
                </div>
                <span className="bp-badge bp-badge-blue">
                  <ShieldCheck size={14} /> Clerk Allowlist Active
                </span>
              </div>

              <div style={{ overflowX: "auto" }}>
                <table
                  style={{
                    width: "100%",
                    borderCollapse: "collapse",
                    fontSize: "0.9rem",
                  }}
                >
                  <thead>
                    <tr
                      style={{
                        backgroundColor: "var(--bg)",
                        borderBottom: "1px solid var(--line)",
                        textAlign: "left",
                        color: "var(--ink-soft)",
                        fontSize: "0.78rem",
                        textTransform: "uppercase",
                        letterSpacing: "0.05em",
                      }}
                    >
                      <th style={{ padding: "0.75rem 1.25rem" }}>User</th>
                      <th style={{ padding: "0.75rem 1rem" }}>Status</th>
                      <th style={{ padding: "0.75rem 1.25rem", textAlign: "right" }}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {team.map((member) => (
                      <tr key={member.id} style={{ borderBottom: "1px solid var(--line)" }}>
                        <td style={{ padding: "0.9rem 1.25rem" }}>
                          <div style={{ fontWeight: 600, color: "var(--ink)" }}>
                            {member.name || "Pending first sign-in"}
                          </div>
                          <div className="mono" style={{ fontSize: "0.82rem", color: "var(--ink-soft)" }}>
                            {member.email}
                          </div>
                        </td>
                        <td style={{ padding: "0.9rem 1rem" }}>
                          <span
                            className={`bp-badge ${
                              member.isActive ? "bp-badge-success" : "bp-badge-danger"
                            }`}
                          >
                            {member.isActive ? "Active" : "Suspended"}
                          </span>
                        </td>
                        <td style={{ padding: "0.9rem 1.25rem", textAlign: "right" }}>
                          {member.id !== currentUserId && (
                            <div
                              style={{
                                display: "inline-flex",
                                alignItems: "center",
                                gap: "0.4rem",
                              }}
                            >
                              <button
                                type="button"
                                onClick={() => toggleActive(member)}
                                className="bp-btn bp-btn-ghost"
                                style={{ minHeight: "2rem", padding: "0.25rem 0.7rem", fontSize: "0.8rem" }}
                              >
                                {member.isActive ? "Suspend" : "Activate"}
                              </button>
                              <button
                                type="button"
                                onClick={() => removeMember(member.id)}
                                className="bp-btn bp-btn-danger"
                                style={{ minHeight: "2rem", padding: "0.25rem 0.6rem" }}
                                title="Remove from allowlist"
                              >
                                <Trash2 size={14} />
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </>
        )}
      </div>
    </main>
  );
}
