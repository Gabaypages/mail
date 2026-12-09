"use client";

import { useState } from "react";
import { AppHeader } from "./AppHeader";
import { MailSidebar, MobileSidebarDrawer } from "./MailSidebar";
import { TeamSettingsClient } from "./TeamSettingsClient";

interface SettingsShellClientProps {
  currentUserId: string;
  userRole: "admin" | "member";
  initialTeam: Array<{
    id: string;
    email: string;
    name: string | null;
    role: "admin" | "member";
    isActive: boolean;
    clerkUserId: string | null;
    mailboxIds: string[];
  }>;
  initialMailboxes: Array<{
    id: string;
    address: string;
    displayName: string;
    type: "shared" | "personal" | "alias";
    signatureHtml: string | null;
  }>;
}

export function SettingsShellClient({
  currentUserId,
  userRole,
  initialTeam,
  initialMailboxes,
}: SettingsShellClientProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <div
      style={{
        minHeight: "100vh",
        display: "flex",
        flexDirection: "column",
        backgroundColor: "var(--bg)",
      }}
    >
      <AppHeader
        userRole={userRole}
        onMenuToggle={() => setMobileMenuOpen(true)}
      />

      <MobileSidebarDrawer
        open={mobileMenuOpen}
        onClose={() => setMobileMenuOpen(false)}
        mailboxes={initialMailboxes}
        activeMailboxId={initialMailboxes[0]?.id ?? ""}
        isAdmin={true}
        activeRoute="settings"
      />

      <div className="bp-app-grid">
        <MailSidebar
          mailboxes={initialMailboxes}
          activeMailboxId={initialMailboxes[0]?.id ?? ""}
          isAdmin={true}
          activeRoute="settings"
        />

        <TeamSettingsClient
          currentUserId={currentUserId}
          initialTeam={initialTeam}
          initialMailboxes={initialMailboxes}
        />
      </div>
    </div>
  );
}
