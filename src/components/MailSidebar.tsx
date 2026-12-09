"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  AlertOctagon,
  Clock,
  FileText,
  Inbox,
  Layers,
  Mail,
  Plus,
  Send,
  Settings,
  Star,
  Tag,
  Trash2,
  X,
} from "lucide-react";

export const FOLDERS = [
  { id: "all_inboxes", label: "All Inboxes", icon: Layers },
  { id: "inbox", label: "Primary", icon: Inbox },
  { id: "starred", label: "Starred", icon: Star },
  { id: "snoozed", label: "Snoozed", icon: Clock },
  { id: "sent", label: "Sent", icon: Send },
  { id: "drafts", label: "Drafts", icon: FileText },
  { id: "archive", label: "All Mail", icon: Mail },
  { id: "spam", label: "Spam", icon: AlertOctagon },
  { id: "trash", label: "Trash", icon: Trash2 },
] as const;

const LABEL_COLORS = ["#01407f", "#2c6e49", "#8a6400", "#74381c", "#6a4c93", "#167c80"];

interface MailboxOption {
  id: string;
  address: string;
  displayName: string;
}

interface LabelOption {
  id: string;
  name: string;
  colorHex: string;
}

export interface MailSidebarProps {
  mailboxes: MailboxOption[];
  activeMailboxId: string;
  onMailboxChange?: (id: string) => void;
  activeFolder?: string;
  onFolderSelect?: (folderId: string) => void;
  labels?: LabelOption[];
  activeLabelId?: string | null;
  onLabelSelect?: (labelId: string) => void;
  onCreateLabel?: (name: string, colorHex: string) => Promise<void>;
  isAdmin: boolean;
  activeRoute: "inbox" | "settings";
  folderCounts?: Record<string, number>;
}

function SidebarInner({
  mailboxes,
  activeMailboxId,
  onMailboxChange,
  activeFolder = "inbox",
  onFolderSelect,
  labels = [],
  activeLabelId = null,
  onLabelSelect,
  onCreateLabel,
  activeRoute,
  folderCounts = {},
  onNavigate,
}: MailSidebarProps & { onNavigate?: () => void }) {
  const [creatingLabel, setCreatingLabel] = useState(false);
  const [newLabelName, setNewLabelName] = useState("");
  const [newLabelColor, setNewLabelColor] = useState(LABEL_COLORS[0]);

  async function handleSaveLabel(e: React.FormEvent) {
    e.preventDefault();
    if (!newLabelName.trim() || !onCreateLabel) return;
    await onCreateLabel(newLabelName.trim(), newLabelColor);
    setNewLabelName("");
    setCreatingLabel(false);
  }

  return (
    <>
      {/* Mailbox Switcher */}
      <div className="bp-card" style={{ padding: "0.75rem" }}>
        <div
          style={{
            fontSize: "0.72rem",
            fontWeight: 700,
            textTransform: "uppercase",
            letterSpacing: "0.08em",
            color: "var(--ink-soft)",
            marginBottom: "0.45rem",
            paddingLeft: "0.25rem",
          }}
        >
          Active Mailbox
        </div>
        <select
          className="bp-input"
          value={activeMailboxId}
          onChange={(e) => onMailboxChange?.(e.target.value)}
          disabled={!onMailboxChange}
          style={{
            minHeight: "2.35rem",
            fontSize: "0.84rem",
            fontFamily: "var(--font-mono)",
          }}
        >
          {mailboxes.map((m) => (
            <option key={m.id} value={m.id}>
              {m.address}
            </option>
          ))}
        </select>
      </div>

      {/* System Folders */}
      <nav
        aria-label="Mail folders"
        style={{ display: "flex", flexDirection: "column", gap: "0.2rem" }}
      >
        {FOLDERS.map((folder) => {
          const Icon = folder.icon;
          const isActive =
            activeRoute === "inbox" && !activeLabelId && activeFolder === folder.id;

          if (activeRoute === "settings" || !onFolderSelect) {
            return (
              <Link
                key={folder.id}
                href={`/inbox?folder=${encodeURIComponent(folder.id)}`}
                onClick={onNavigate}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "0.75rem",
                  padding: "0.55rem 0.9rem",
                  borderRadius: "var(--radius-pill)",
                  color: "var(--ink)",
                  fontWeight: 500,
                  fontSize: "0.9rem",
                  textDecoration: "none",
                }}
              >
                <Icon size={17} color="#4b5b6b" />
                <span>{folder.label}</span>
              </Link>
            );
          }

          return (
            <button
              key={folder.id}
              type="button"
              onClick={() => {
                onFolderSelect(folder.id);
                onNavigate?.();
              }}
              style={{
                display: "flex",
                alignItems: "center",
                gap: "0.75rem",
                padding: "0.55rem 0.9rem",
                borderRadius: "var(--radius-pill)",
                border: "none",
                backgroundColor: isActive ? "var(--gold-soft)" : "transparent",
                color: isActive ? "var(--blue-deep)" : "var(--ink)",
                fontWeight: isActive ? 700 : 500,
                fontSize: "0.9rem",
                cursor: "pointer",
                textAlign: "left",
              }}
            >
              <Icon size={17} color={isActive ? "#01407f" : "#4b5b6b"} />
              <span style={{ flex: 1 }}>{folder.label}</span>
              {(folderCounts[folder.id] ?? 0) > 0 && (
                <span
                  className="mono"
                  style={{
                    fontSize: "0.75rem",
                    fontWeight: 700,
                    color: isActive ? "var(--blue-deep)" : "var(--ink-soft)",
                  }}
                >
                  {folderCounts[folder.id]}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Custom Labels */}
      {activeRoute === "inbox" && (
        <div style={{ paddingTop: "0.5rem", borderTop: "1px solid var(--line)" }}>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              padding: "0 0.5rem 0.4rem",
            }}
          >
            <span
              style={{
                fontSize: "0.75rem",
                fontWeight: 700,
                textTransform: "uppercase",
                letterSpacing: "0.08em",
                color: "var(--ink-soft)",
              }}
            >
              Labels
            </span>
            {onCreateLabel && (
              <button
                type="button"
                onClick={() => setCreatingLabel((v) => !v)}
                style={{
                  background: "transparent",
                  border: "none",
                  cursor: "pointer",
                  color: "var(--blue-deep)",
                  display: "flex",
                }}
                title="Create label"
              >
                <Plus size={16} />
              </button>
            )}
          </div>

          {creatingLabel && (
            <form
              onSubmit={handleSaveLabel}
              className="bp-card"
              style={{
                padding: "0.65rem",
                marginBottom: "0.5rem",
                display: "grid",
                gap: "0.45rem",
              }}
            >
              <input
                type="text"
                placeholder="Label name"
                className="bp-input"
                style={{ minHeight: "2rem", fontSize: "0.84rem" }}
                value={newLabelName}
                onChange={(e) => setNewLabelName(e.target.value)}
              />
              <div style={{ display: "flex", gap: "0.35rem" }}>
                {LABEL_COLORS.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => setNewLabelColor(hex)}
                    style={{
                      width: "18px",
                      height: "18px",
                      borderRadius: "9999px",
                      backgroundColor: hex,
                      border: newLabelColor === hex ? "2px solid #13202c" : "none",
                      cursor: "pointer",
                    }}
                  />
                ))}
              </div>
              <button
                type="submit"
                className="bp-btn bp-btn-primary"
                style={{ minHeight: "2rem", fontSize: "0.8rem" }}
              >
                Save Label
              </button>
            </form>
          )}

          <div style={{ display: "flex", flexDirection: "column", gap: "0.15rem" }}>
            {labels.map((lbl) => {
              const isActive = activeLabelId === lbl.id;
              return (
                <button
                  key={lbl.id}
                  type="button"
                  onClick={() => {
                    onLabelSelect?.(lbl.id);
                    onNavigate?.();
                  }}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "0.65rem",
                    padding: "0.48rem 0.9rem",
                    borderRadius: "var(--radius-pill)",
                    border: "none",
                    backgroundColor: isActive ? "var(--blue-soft)" : "transparent",
                    color: isActive ? "var(--blue-deep)" : "var(--ink)",
                    fontWeight: isActive ? 700 : 500,
                    fontSize: "0.87rem",
                    cursor: "pointer",
                    textAlign: "left",
                  }}
                >
                  <Tag size={14} color={lbl.colorHex} />
                  <span>{lbl.name}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Settings Link in Sidebar (Visible to all team members) */}
      <div style={{ paddingTop: "0.5rem", borderTop: "1px solid var(--line)" }}>
        <Link
          href="/settings"
          onClick={onNavigate}
          style={{
            display: "flex",
            alignItems: "center",
            gap: "0.75rem",
            padding: "0.55rem 0.9rem",
            borderRadius: "var(--radius-pill)",
            backgroundColor:
              activeRoute === "settings" ? "var(--gold-soft)" : "transparent",
            color: activeRoute === "settings" ? "var(--blue-deep)" : "var(--ink)",
            fontWeight: activeRoute === "settings" ? 700 : 500,
            fontSize: "0.9rem",
            textDecoration: "none",
          }}
        >
          <Settings
            size={17}
            color={activeRoute === "settings" ? "#01407f" : "#4b5b6b"}
          />
          <span>Settings</span>
        </Link>
      </div>
    </>
  );
}

export function MailSidebar(props: MailSidebarProps) {
  return (
    <aside className="bp-desktop-sidebar">
      <SidebarInner {...props} />
    </aside>
  );
}

export function MobileSidebarDrawer({
  open,
  onClose,
  ...sidebarProps
}: MailSidebarProps & { open: boolean; onClose: () => void }) {
  const touchStartRef = useRef<{ x: number; y: number; time: number } | null>(null);

  if (!open) return null;

  return (
    <div
      onClick={onClose}
      onTouchStart={(e) => {
        if (e.touches.length !== 1) return;
        touchStartRef.current = {
          x: e.touches[0].clientX,
          y: e.touches[0].clientY,
          time: Date.now(),
        };
      }}
      onTouchEnd={(e) => {
        const start = touchStartRef.current;
        touchStartRef.current = null;
        if (!start || e.changedTouches.length !== 1) return;
        const dx = e.changedTouches[0].clientX - start.x;
        const dy = e.changedTouches[0].clientY - start.y;
        const dt = Date.now() - start.time;
        if (dt < 600 && dx < -50 && Math.abs(dx) > Math.abs(dy) * 1.3) {
          onClose();
        }
      }}
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 80,
        backgroundColor: "rgba(1, 28, 61, 0.45)",
        display: "flex",
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: "min(290px, 84vw)",
          height: "100%",
          backgroundColor: "var(--bg)",
          padding: "1rem",
          overflowY: "auto",
          boxShadow: "var(--shadow-card-hover)",
          display: "flex",
          flexDirection: "column",
          gap: "0.85rem",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            paddingBottom: "0.65rem",
            borderBottom: "1px solid var(--line)",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "0.6rem" }}>
            <Image src="/logo.png" alt="Better Pangasinan" width={34} height={34} />
            <div>
              <div
                style={{
                  fontFamily: "var(--font-display)",
                  fontWeight: 700,
                  color: "var(--blue-deep)",
                  fontSize: "0.98rem",
                  lineHeight: 1.1,
                }}
              >
                Better Pangasinan
              </div>
              <div
                style={{
                  fontSize: "0.68rem",
                  fontStyle: "italic",
                  color: "var(--ink-soft)",
                }}
              >
                Independent Civic Technology
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="bp-btn bp-btn-ghost"
            style={{ minHeight: "2rem", padding: "0.25rem" }}
            aria-label="Close menu"
          >
            <X size={18} />
          </button>
        </div>
        <SidebarInner {...sidebarProps} onNavigate={onClose} />
      </div>
    </div>
  );
}
