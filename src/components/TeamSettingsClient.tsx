"use client";

import { useState } from "react";
import { FileSignature, MailPlus, ShieldCheck, Sparkles, Trash2, UserPlus, Users } from "lucide-react";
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

interface MailboxItem {
  id: string;
  address: string;
  displayName: string;
  type: "shared" | "personal" | "alias";
  signatureHtml: string | null;
}

interface TeamSettingsClientProps {
  currentUserId: string;
  initialTeam: TeamUser[];
  initialMailboxes: MailboxItem[];
}

export function TeamSettingsClient({
  currentUserId,
  initialTeam,
  initialMailboxes,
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

  // Signature editor state
  const [mailboxesState, setMailboxesState] = useState<MailboxItem[]>(initialMailboxes);
  const [sigMailboxId, setSigMailboxId] = useState<string>(initialMailboxes[0]?.id ?? "");
  const [sigHtml, setSigHtml] = useState<string>(
    initialMailboxes[0]?.signatureHtml ||
      buildSignatureHtml({
        name: initialMailboxes[0]?.displayName || "BETTER PANGASINAN",
        role: "Civic Desk | Better Pangasinan",
        phone: "",
        email: initialMailboxes[0]?.address || "support@betterpangasinan.org",
        website: "betterpangasinan.org",
        privacyNotice: DEFAULT_PRIVACY_NOTICE,
        logoUrl: "/logo.png",
      })
  );

  // Template builder fields
  const [tplName, setTplName] = useState<string>(
    initialMailboxes[0]?.displayName || "BETTER PANGASINAN"
  );
  const [tplRole, setTplRole] = useState<string>("Head Project Manager | Better Pangasinan");
  const [tplPhone, setTplPhone] = useState<string>("");
  const [tplEmail, setTplEmail] = useState<string>(
    initialMailboxes[0]?.address || "support@betterpangasinan.org"
  );
  const [tplWebsite, setTplWebsite] = useState<string>("betterpangasinan.org");
  const [tplPrivacy, setTplPrivacy] = useState<string>(DEFAULT_PRIVACY_NOTICE);
  const [showRawHtml, setShowRawHtml] = useState<boolean>(false);

  async function refreshTeam() {
    const res = await fetch("/api/admin/team");
    if (res.ok) {
      const data = (await res.json()) as { team: TeamUser[]; mailboxes: MailboxItem[] };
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
      const d = (await res.json()) as { id?: string; address?: string; displayName?: string; error?: string };
      if (!res.ok) {
        setErrorMsg(d.error ?? "Could not create mailbox.");
      } else {
        setNewAddress("");
        setNewDisplayName("");
        setStatusMsg("Mailbox created.");
        if (d.id && d.address && d.displayName) {
          setMailboxesState((prev) => [
            ...prev,
            {
              id: d.id!,
              address: d.address!,
              displayName: d.displayName!,
              type: "shared",
              signatureHtml: null,
            },
          ]);
        }
        await refreshTeam();
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveSignature(e: React.FormEvent) {
    e.preventDefault();
    if (!sigMailboxId) return;
    setBusy(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const res = await fetch("/api/mail/signature", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mailboxId: sigMailboxId,
          signatureHtml: sigHtml,
        }),
      });
      const d = (await res.json()) as { signatureHtml?: string; error?: string };
      if (!res.ok) {
        setErrorMsg(d.error ?? "Could not save signature.");
      } else {
        setMailboxesState((prev) =>
          prev.map((m) =>
            m.id === sigMailboxId
              ? { ...m, signatureHtml: d.signatureHtml ?? sigHtml }
              : m
          )
        );
        setStatusMsg("Mailbox signature saved.");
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
        }}
      >
        <div>
          <h1 style={{ margin: 0, fontSize: "1.2rem", color: "var(--blue-deep)" }}>
            Settings — Team Roles &amp; Mailboxes
          </h1>
          <p style={{ margin: "0.15rem 0 0", fontSize: "0.84rem", color: "var(--ink-soft)" }}>
            Manage allowlisted Clerk login emails and{" "}
            <span className="mono">@betterpangasinan.org</span> mailbox access.
          </p>
        </div>
        <span className="bp-badge bp-badge-blue">
          <ShieldCheck size={14} /> Allowlist Active
        </span>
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

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))",
          gap: "1.5rem",
          marginBottom: "2rem",
        }}
      >
        {/* Add Team Member Form */}
        <form
          onSubmit={handleInvite}
          className="bp-card bp-card-gold-top"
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

      {/* Mailbox Signatures Card */}
      <form
        onSubmit={handleSaveSignature}
        className="bp-card bp-card-gold-top"
        style={{ padding: "1.5rem", marginTop: "1.5rem" }}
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
              Mailbox Signatures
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
          <div>
            <label
              style={{
                display: "block",
                fontSize: "0.82rem",
                fontWeight: 600,
                marginBottom: "0.3rem",
              }}
            >
              Select Mailbox
            </label>
            <select
              className="bp-input mono"
              value={sigMailboxId}
              onChange={(e) => {
                const nextId = e.target.value;
                setSigMailboxId(nextId);
                const found = mailboxesState.find((m) => m.id === nextId);
                if (found) {
                  setTplName(found.displayName);
                  setTplEmail(found.address);
                  setSigHtml(
                    found.signatureHtml ||
                      buildSignatureHtml({
                        name: found.displayName,
                        role: tplRole,
                        phone: tplPhone,
                        email: found.address,
                        website: tplWebsite,
                        privacyNotice: tplPrivacy,
                        logoUrl: "/logo.png",
                      })
                  );
                }
              }}
            >
              {mailboxesState.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.address}
                </option>
              ))}
            </select>
          </div>

          {/* Pre-Created Template Fields */}
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))",
              gap: "0.7rem",
              padding: "0.9rem",
              backgroundColor: "var(--bg)",
              borderRadius: "var(--radius-sm)",
              border: "1px solid var(--line)",
            }}
          >
            <div>
              <label style={{ display: "block", fontSize: "0.78rem", fontWeight: 600, marginBottom: "0.25rem" }}>
                Full Name / Desk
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
                Email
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

          {/* Live Preview */}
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
      </div>
    </main>
  );
}
