"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  Archive,
  ArrowLeft,
  Check,
  Clock,
  Columns2,
  Forward,
  Inbox,
  Keyboard,
  MailOpen,
  Paperclip,
  PenSquare,
  Printer,
  RefreshCw,
  Reply,
  ReplyAll,
  Star,
  Tag,
  Trash2,
  X,
} from "lucide-react";
import { AppHeader } from "./AppHeader";
import { FOLDERS, MailSidebar, MobileSidebarDrawer } from "./MailSidebar";
import { type ComposePayload, RichComposeModal } from "./RichComposeModal";

interface MailboxItem {
  id: string;
  address: string;
  displayName: string;
  signatureHtml?: string | null;
  memberRole: "owner" | "editor" | "viewer";
}

interface LabelItem {
  id: string;
  mailboxId: string;
  name: string;
  colorHex: string;
}

interface ThreadItem {
  id: string;
  mailboxId: string;
  subject: string;
  snippet: string;
  lastMessageAt: number;
  messageCount: number;
  hasAttachments: boolean;
  isUnread: boolean;
  isStarred: boolean;
  folder: string;
  senderLabel?: string;
  labelIds?: string[];
}

interface AttachmentItem {
  id: string;
  filename: string;
  contentType: string;
  sizeBytes: number;
  isInline: boolean;
}

interface MessageItem {
  id: string;
  threadId: string;
  messageIdHeader: string | null;
  referencesJson: string | null;
  direction: "inbound" | "outbound";
  status: string;
  fromAddress: string;
  fromName: string | null;
  toJson: string;
  ccJson: string | null;
  subject: string;
  htmlBody: string | null;
  textBody: string | null;
  isDraft?: boolean;
  createdAt: number;
  attachments: AttachmentItem[];
}

interface InboxShellClientProps {
  user: {
    id: string;
    email: string;
    name: string | null;
    role: "admin" | "member";
    signatureHtml?: string | null;
  };
  mailboxes: MailboxItem[];
}

function formatTimestamp(ms: number): string {
  const date = new Date(ms);
  const now = new Date();
  if (date.toDateString() === now.toDateString()) {
    return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  }
  return date.toLocaleDateString([], { month: "short", day: "numeric" });
}

function splitQuotedHtml(html: string): { mainHtml: string; quotedHtml: string | null } {
  const lower = html.toLowerCase();
  const markers = ['<div class="gmail_quote"', "<div class='gmail_quote'", '<blockquote class="gmail_quote"'];
  let splitIdx = -1;
  for (const marker of markers) {
    const idx = lower.indexOf(marker);
    if (idx !== -1 && (splitIdx === -1 || idx < splitIdx)) {
      splitIdx = idx;
    }
  }
  if (splitIdx === -1) return { mainHtml: html, quotedHtml: null };
  return {
    mainHtml: html.slice(0, splitIdx),
    quotedHtml: html.slice(splitIdx),
  };
}

export function InboxShellClient({ user, mailboxes }: InboxShellClientProps) {
  const [activeMailboxId, setActiveMailboxId] = useState<string>(mailboxes[0]?.id ?? "");
  const [activeFolder, setActiveFolder] = useState<string>("inbox");
  const [activeLabelId, setActiveLabelId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [splitPane, setSplitPane] = useState(false);

  const [threads, setThreads] = useState<ThreadItem[]>([]);
  const [labels, setLabels] = useState<LabelItem[]>([]);
  const [folderCounts, setFolderCounts] = useState<Record<string, number>>({});
  const [loadingThreads, setLoadingThreads] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [hoveredRowId, setHoveredRowId] = useState<string | null>(null);
  const [focusedIdx, setFocusedIdx] = useState<number>(-1);
  const [showShortcuts, setShowShortcuts] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Label menu popover
  const [showLabelMenu, setShowLabelMenu] = useState(false);

  // Active thread reading view
  const [activeThread, setActiveThread] = useState<ThreadItem | null>(null);
  const [threadMessages, setThreadMessages] = useState<MessageItem[]>([]);
  const [expandedMsgIds, setExpandedMsgIds] = useState<string[]>([]);
  const [expandedQuoteIds, setExpandedQuoteIds] = useState<string[]>([]);
  const [loadingThread, setLoadingThread] = useState(false);

  // Rich Compose modal state
  const [composeOpen, setComposeOpen] = useState(false);
  const [composeInit, setComposeInit] = useState<{
    draftId?: string;
    to?: string;
    cc?: string;
    subject?: string;
    html?: string;
    quotedHtml?: string;
    inReplyTo?: string;
    references?: string[];
  }>({});

  // Undo Send + Toast state
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [pendingSend, setPendingSend] = useState<ComposePayload | null>(null);
  const undoTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const activeMailbox = mailboxes.find((m) => m.id === activeMailboxId);

  const fetchLabels = useCallback(async () => {
    if (!activeMailboxId) return;
    const res = await fetch(
      `/api/mail/labels?mailboxId=${encodeURIComponent(activeMailboxId)}`
    );
    if (res.ok) {
      const data = (await res.json()) as { labels: LabelItem[] };
      setLabels(data.labels);
    }
  }, [activeMailboxId]);

  const fetchCounts = useCallback(async () => {
    if (!activeMailboxId) return;
    const res = await fetch(
      `/api/mail/counts?mailboxId=${encodeURIComponent(activeMailboxId)}`
    );
    if (res.ok) {
      const data = (await res.json()) as { counts: Record<string, number> };
      setFolderCounts(data.counts);
    }
  }, [activeMailboxId]);

  const fetchThreads = useCallback(async (opts?: { silent?: boolean }) => {
    if (!activeMailboxId) return;
    if (!opts?.silent) setLoadingThreads(true);
    try {
      const params = new URLSearchParams({
        mailboxId: activeMailboxId,
        folder: activeFolder,
      });
      if (activeLabelId) params.set("labelId", activeLabelId);
      if (searchQuery.trim()) params.set("q", searchQuery.trim());

      const res = await fetch(`/api/mail/threads?${params.toString()}`);
      if (res.ok) {
        const data = (await res.json()) as { threads: ThreadItem[] };
        setThreads((prev) => {
          if (
            prev.length === data.threads.length &&
            prev.every(
              (t, idx) =>
                t.id === data.threads[idx].id &&
                t.lastMessageAt === data.threads[idx].lastMessageAt &&
                t.isUnread === data.threads[idx].isUnread &&
                t.isStarred === data.threads[idx].isStarred &&
                t.messageCount === data.threads[idx].messageCount &&
                t.folder === data.threads[idx].folder
            )
          ) {
            return prev;
          }
          return data.threads;
        });
      }
    } finally {
      if (!opts?.silent) setLoadingThreads(false);
    }
  }, [activeMailboxId, activeFolder, activeLabelId, searchQuery]);

  useEffect(() => {
    setActiveThread(null);
    setSelectedIds([]);
    void fetchLabels();
    void fetchThreads();
    void fetchCounts();
  }, [fetchLabels, fetchThreads, fetchCounts]);

  // 30-second live inbox polling when tab is visible (silent, no loading flash)
  useEffect(() => {
    const interval = setInterval(() => {
      if (document.visibilityState === "visible") {
        void fetchThreads({ silent: true });
        void fetchCounts();
      }
    }, 30000);
    return () => clearInterval(interval);
  }, [fetchThreads, fetchCounts]);

  async function openThread(threadId: string) {
    setLoadingThread(true);
    try {
      const res = await fetch(`/api/mail/threads/${encodeURIComponent(threadId)}`);
      if (res.ok) {
        const data = (await res.json()) as {
          thread: ThreadItem;
          messages: MessageItem[];
        };
        setActiveThread(data.thread);
        setThreadMessages(data.messages);
        const latest = data.messages[data.messages.length - 1];
        setExpandedMsgIds(latest ? [latest.id] : []);
        setExpandedQuoteIds([]);
        setThreads((prev) =>
          prev.map((t) => (t.id === threadId ? { ...t, isUnread: false } : t))
        );
      }
    } finally {
      setLoadingThread(false);
    }
  }

  async function runBulkAction(
    action:
      | "archive"
      | "trash"
      | "spam"
      | "inbox"
      | "markRead"
      | "markUnread"
      | "star"
      | "unstar"
      | "snooze"
      | "unsnooze",
    ids: string[] = selectedIds
  ) {
    if (!activeMailboxId || ids.length === 0) return;
    await fetch("/api/mail/threads", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        mailboxId: activeFolder === "all_inboxes" ? "all" : activeMailboxId,
        threadIds: ids,
        action,
      }),
    });
    setSelectedIds([]);
    if (
      activeThread &&
      ids.includes(activeThread.id) &&
      ["archive", "trash", "spam", "snooze"].includes(action)
    ) {
      setActiveThread(null);
    }
    await fetchThreads();
    await fetchCounts();
  }

  async function handleCreateLabel(name: string, colorHex: string) {
    if (!activeMailboxId) return;
    const res = await fetch("/api/mail/labels", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        mailboxId: activeMailboxId,
        name,
        colorHex,
      }),
    });
    if (res.ok) {
      await fetchLabels();
    }
  }

  async function applyLabel(labelId: string) {
    const targetIds =
      selectedIds.length > 0 ? selectedIds : activeThread ? [activeThread.id] : [];
    if (!activeMailboxId || targetIds.length === 0) return;
    await fetch("/api/mail/labels", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        mailboxId: activeMailboxId,
        labelId,
        threadIds: targetIds,
        action: "add",
      }),
    });
    setShowLabelMenu(false);
    await fetchThreads();
    await fetchCounts();
  }

  function openNewCompose() {
    setComposeInit({});
    setComposeOpen(true);
  }

  function renderSenderAvatar(fromAddress: string, fromName: string | null) {
    if (fromAddress.endsWith("@betterpangasinan.org")) {
      return (
        <img
          src="/logo.png"
          alt="Better Pangasinan"
          width={36}
          height={36}
          style={{
            width: "36px",
            height: "36px",
            borderRadius: "9999px",
            objectFit: "contain",
            backgroundColor: "var(--bg)",
            border: "1px solid var(--line)",
            flexShrink: 0,
          }}
        />
      );
    }
    return (
      <div
        style={{
          width: "36px",
          height: "36px",
          borderRadius: "9999px",
          backgroundColor: "var(--blue-soft)",
          color: "var(--blue-deep)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          fontWeight: 700,
          fontSize: "0.88rem",
          flexShrink: 0,
        }}
      >
        {(fromName || fromAddress).charAt(0).toUpperCase()}
      </div>
    );
  }

  function escapeHtml(text: string): string {
    return text
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function buildReplyQuoteHtml(msg: MessageItem): string {
    const sender = msg.fromName
      ? `${escapeHtml(msg.fromName)} &lt;${escapeHtml(msg.fromAddress)}&gt;`
      : escapeHtml(msg.fromAddress);
    const dateStr = new Date(msg.createdAt).toLocaleString();
    const bodyHtml = msg.htmlBody
      ? msg.htmlBody
      : `<pre style="white-space:pre-wrap;font-family:inherit;margin:0;">${escapeHtml(msg.textBody ?? "")}</pre>`;
    return `<div class="gmail_quote"><div style="color:#4b5b6b;font-size:0.85em;margin-bottom:0.4rem;">On ${escapeHtml(dateStr)}, ${sender} wrote:</div><blockquote style="margin:0 0 0 0.8ex;border-left:2px solid #96b4d9;padding-left:1ex;">${bodyHtml}</blockquote></div>`;
  }

  function buildNextReferences(msg: MessageItem): string[] | undefined {
    const existingRefs = msg.referencesJson
      ? (JSON.parse(msg.referencesJson) as string[])
      : [];
    const nextRefs = msg.messageIdHeader
      ? [...existingRefs, msg.messageIdHeader]
      : existingRefs;
    return nextRefs.length > 0 ? nextRefs : undefined;
  }

  function openReply(msg: MessageItem) {
    const replyTarget =
      msg.direction === "inbound"
        ? msg.fromAddress
        : (JSON.parse(msg.toJson) as Array<{ email: string }>)[0]?.email ?? "";

    setComposeInit({
      to: replyTarget,
      subject: msg.subject.toLowerCase().startsWith("re:")
        ? msg.subject
        : `Re: ${msg.subject}`,
      quotedHtml: buildReplyQuoteHtml(msg),
      inReplyTo: msg.messageIdHeader ?? undefined,
      references: buildNextReferences(msg),
    });
    setComposeOpen(true);
  }

  function openReplyAll(msg: MessageItem) {
    const toList = JSON.parse(msg.toJson) as Array<{ email: string }>;
    const ccList = msg.ccJson
      ? (JSON.parse(msg.ccJson) as Array<{ email: string }>)
      : [];
    const allRecipients = [
      msg.fromAddress,
      ...toList.map((p) => p.email),
    ]
      .filter((e) => e !== activeMailbox?.address)
      .filter((v, idx, arr) => arr.indexOf(v) === idx)
      .join(", ");
    const ccRecipients = ccList
      .map((p) => p.email)
      .filter((e) => e !== activeMailbox?.address)
      .filter((v, idx, arr) => arr.indexOf(v) === idx)
      .join(", ");

    setComposeInit({
      to: allRecipients,
      cc: ccRecipients,
      subject: msg.subject.toLowerCase().startsWith("re:")
        ? msg.subject
        : `Re: ${msg.subject}`,
      quotedHtml: buildReplyQuoteHtml(msg),
      inReplyTo: msg.messageIdHeader ?? undefined,
      references: buildNextReferences(msg),
    });
    setComposeOpen(true);
  }

  function openForward(msg: MessageItem) {
    const quoted = `<br/><br/>---------- Forwarded message ---------<br/>From: ${
      msg.fromName ? `${msg.fromName} &lt;${msg.fromAddress}&gt;` : msg.fromAddress
    }<br/>Subject: ${msg.subject}<br/><br/>${msg.htmlBody || msg.textBody || ""}`;
    setComposeInit({
      to: "",
      subject: msg.subject.toLowerCase().startsWith("fwd:")
        ? msg.subject
        : `Fwd: ${msg.subject}`,
      html: quoted,
    });
    setComposeOpen(true);
  }

  async function dispatchSend(payload: ComposePayload) {
    const res = await fetch("/api/mail/send", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      setToastMsg("Message sent via Resend.");
      setTimeout(() => setToastMsg(null), 3500);
      await fetchThreads();
      await fetchCounts();
      if (activeThread) {
        await openThread(activeThread.id);
      }
    } else {
      const data = (await res.json()) as { error?: string };
      setToastMsg(data.error ?? "Failed to send message.");
      setTimeout(() => setToastMsg(null), 5000);
    }
  }

  function handleQueueSend(payload: ComposePayload) {
    setComposeOpen(false);
    setPendingSend(payload);
    if (undoTimerRef.current) clearTimeout(undoTimerRef.current);
    undoTimerRef.current = setTimeout(() => {
      setPendingSend(null);
      void dispatchSend(payload);
    }, 6000);
  }

  function handleUndoSend() {
    if (undoTimerRef.current) {
      clearTimeout(undoTimerRef.current);
      undoTimerRef.current = null;
    }
    if (pendingSend) {
      setComposeInit({
        to: pendingSend.to,
        subject: pendingSend.subject,
        html: pendingSend.htmlBody,
        inReplyTo: pendingSend.inReplyTo,
        references: pendingSend.references,
      });
      setPendingSend(null);
      setComposeOpen(true);
    }
  }

  // Gmail-parity keyboard shortcuts
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName) ||
          target.isContentEditable)
      ) {
        return;
      }

      if (e.key === "?") {
        e.preventDefault();
        setShowShortcuts((v) => !v);
      } else if (e.key === "c" && !e.metaKey && !e.ctrlKey) {
        e.preventDefault();
        openNewCompose();
      } else if (e.key === "u" && activeThread) {
        e.preventDefault();
        setActiveThread(null);
      } else if (e.key === "j" && threads.length > 0) {
        e.preventDefault();
        setFocusedIdx((i) => Math.min(threads.length - 1, i + 1));
      } else if (e.key === "k" && threads.length > 0) {
        e.preventDefault();
        setFocusedIdx((i) => Math.max(0, i - 1));
      } else if (
        (e.key === "o" || e.key === "Enter") &&
        !activeThread &&
        focusedIdx >= 0 &&
        threads[focusedIdx]
      ) {
        e.preventDefault();
        void openThread(threads[focusedIdx].id);
      } else if (e.key === "e") {
        const ids =
          selectedIds.length > 0
            ? selectedIds
            : activeThread
              ? [activeThread.id]
              : focusedIdx >= 0 && threads[focusedIdx]
                ? [threads[focusedIdx].id]
                : [];
        if (ids.length > 0) {
          e.preventDefault();
          void runBulkAction("archive", ids);
        }
      } else if (e.key === "#") {
        const ids =
          selectedIds.length > 0
            ? selectedIds
            : activeThread
              ? [activeThread.id]
              : [];
        if (ids.length > 0) {
          e.preventDefault();
          void runBulkAction("trash", ids);
        }
      } else if (e.key === "s" && activeThread) {
        e.preventDefault();
        void runBulkAction(activeThread.isStarred ? "unstar" : "star", [
          activeThread.id,
        ]);
      } else if (e.key === "r" && activeThread && threadMessages.length > 0) {
        e.preventDefault();
        openReply(threadMessages[threadMessages.length - 1]);
      } else if (e.key === "f" && activeThread && threadMessages.length > 0) {
        e.preventDefault();
        openForward(threadMessages[threadMessages.length - 1]);
      }
    }

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });

  const swipeStartRef = useRef<{ x: number; y: number; time: number } | null>(null);
  const allSelected = threads.length > 0 && selectedIds.length === threads.length;
  const showList = !activeThread || splitPane;
  const showReader = Boolean(activeThread);
  const mobileReaderMode = showReader && !splitPane;

  return (
    <div
      onTouchStart={(e) => {
        if (e.touches.length !== 1 || typeof window === "undefined" || window.innerWidth > 768) {
          swipeStartRef.current = null;
          return;
        }
        const touch = e.touches[0];
        const target = e.target as HTMLElement | null;
        const emailBody = target?.closest?.(".bp-email-body") as HTMLElement | null;
        if (emailBody && emailBody.scrollWidth > emailBody.clientWidth && touch.clientX > 36) {
          swipeStartRef.current = null;
          return;
        }
        swipeStartRef.current = {
          x: touch.clientX,
          y: touch.clientY,
          time: Date.now(),
        };
      }}
      onTouchEnd={(e) => {
        const start = swipeStartRef.current;
        swipeStartRef.current = null;
        if (!start || mobileMenuOpen || e.changedTouches.length !== 1) return;
        const touch = e.changedTouches[0];
        const dx = touch.clientX - start.x;
        const dy = touch.clientY - start.y;
        const dt = Date.now() - start.time;
        if (dt < 600 && dx > 55 && Math.abs(dx) > Math.abs(dy) * 1.5) {
          if (start.x <= 48 || !activeThread) {
            setMobileMenuOpen(true);
          }
        }
      }}
      style={{
        minHeight: "100vh",
        display: "flex",
        flexDirection: "column",
        backgroundColor: "var(--bg)",
      }}
    >
      <AppHeader
        userRole={user.role}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        onMenuToggle={() => setMobileMenuOpen(true)}
        className={mobileReaderMode ? "bp-hide-header-mobile" : undefined}
      />

      <MobileSidebarDrawer
        open={mobileMenuOpen}
        onClose={() => setMobileMenuOpen(false)}
        mailboxes={mailboxes}
        activeMailboxId={activeMailboxId}
        onMailboxChange={setActiveMailboxId}
        activeFolder={activeFolder}
        onFolderSelect={(folderId) => {
          setActiveLabelId(null);
          setActiveFolder(folderId);
        }}
        labels={labels}
        activeLabelId={activeLabelId}
        onLabelSelect={setActiveLabelId}
        onCreateLabel={handleCreateLabel}
        isAdmin={user.role === "admin"}
        activeRoute="inbox"
        folderCounts={folderCounts}
      />

      {/* Undo Send / Status Toast */}
      {(pendingSend || toastMsg) && (
        <div
          style={{
            position: "fixed",
            bottom: "1.25rem",
            left: "1.25rem",
            zIndex: 60,
            backgroundColor: "var(--blue-deep)",
            color: "#ffffff",
            padding: "0.7rem 1.15rem",
            borderRadius: "var(--radius-pill)",
            boxShadow: "var(--shadow-card-hover)",
            fontSize: "0.88rem",
            fontWeight: 600,
            display: "flex",
            alignItems: "center",
            gap: "0.85rem",
          }}
        >
          <span>{pendingSend ? "Sending message..." : toastMsg}</span>
          {pendingSend && (
            <button
              type="button"
              onClick={handleUndoSend}
              style={{
                backgroundColor: "var(--gold)",
                color: "var(--gold-on-text)",
                border: "none",
                borderRadius: "var(--radius-pill)",
                padding: "0.2rem 0.7rem",
                fontWeight: 700,
                cursor: "pointer",
                fontSize: "0.8rem",
              }}
            >
              Undo
            </button>
          )}
        </div>
      )}

      <div className={mobileReaderMode ? "bp-app-grid bp-app-grid-reader-mobile" : "bp-app-grid"}>
        {/* Left Navigation Rail */}
        <MailSidebar
          mailboxes={mailboxes}
          activeMailboxId={activeMailboxId}
          onMailboxChange={setActiveMailboxId}
          activeFolder={activeFolder}
          onFolderSelect={(folderId) => {
            setActiveLabelId(null);
            setActiveFolder(folderId);
          }}
          labels={labels}
          activeLabelId={activeLabelId}
          onLabelSelect={setActiveLabelId}
          onCreateLabel={handleCreateLabel}
          isAdmin={user.role === "admin"}
          activeRoute="inbox"
          folderCounts={folderCounts}
        />

        {/* Main Workspace */}
        <main
          className={mobileReaderMode ? "bp-card bp-reader-main-mobile" : "bp-card"}
          style={{
            display: "flex",
            flexDirection: "column",
            overflow: "hidden",
            minHeight: "calc(100vh - 6.5rem)",
            minWidth: 0,
          }}
        >
          {/* Toolbar */}
          <div
            className={mobileReaderMode ? "bp-toolbar-sticky-mobile" : undefined}
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              flexWrap: "wrap",
              gap: "0.35rem",
              padding: "0.55rem 0.85rem",
              borderBottom: "1px solid var(--line)",
              backgroundColor: "var(--paper)",
              position: "relative",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "0.4rem" }}>
              {activeThread && !splitPane && (
                <button
                  type="button"
                  onClick={() => setActiveThread(null)}
                  className="bp-btn bp-btn-ghost"
                  title="Back to list"
                >
                  <ArrowLeft size={16} />
                  <span>Back</span>
                </button>
              )}

              {showList && (
                <>
                  <input
                    type="checkbox"
                    checked={allSelected}
                    onChange={(e) =>
                      setSelectedIds(e.target.checked ? threads.map((t) => t.id) : [])
                    }
                    aria-label="Select all threads"
                  />
                  <button
                    type="button"
                    onClick={() => void fetchThreads()}
                    className="bp-btn bp-btn-ghost"
                    title="Refresh"
                  >
                    <RefreshCw size={16} />
                  </button>
                </>
              )}

              {(selectedIds.length > 0 || activeThread) && (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      void runBulkAction(
                        "archive",
                        selectedIds.length > 0 ? selectedIds : [activeThread!.id]
                      )
                    }
                    className="bp-btn bp-btn-ghost"
                    title="Archive"
                  >
                    <Archive size={16} />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      void runBulkAction(
                        "trash",
                        selectedIds.length > 0 ? selectedIds : [activeThread!.id]
                      )
                    }
                    className="bp-btn bp-btn-ghost"
                    title="Delete"
                  >
                    <Trash2 size={16} />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      void runBulkAction(
                        "markRead",
                        selectedIds.length > 0 ? selectedIds : [activeThread!.id]
                      )
                    }
                    className="bp-btn bp-btn-ghost"
                    title="Mark as read"
                  >
                    <MailOpen size={16} />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      void runBulkAction(
                        "snooze",
                        selectedIds.length > 0 ? selectedIds : [activeThread!.id]
                      )
                    }
                    className="bp-btn bp-btn-ghost"
                    title="Snooze for 24h"
                  >
                    <Clock size={16} />
                  </button>
                  <div style={{ position: "relative" }}>
                    <button
                      type="button"
                      onClick={() => setShowLabelMenu((v) => !v)}
                      className="bp-btn bp-btn-ghost"
                      title="Apply label"
                    >
                      <Tag size={16} />
                    </button>
                    {showLabelMenu && (
                      <div
                        className="bp-card"
                        style={{
                          position: "absolute",
                          top: "100%",
                          left: 0,
                          zIndex: 40,
                          minWidth: "180px",
                          padding: "0.4rem",
                        }}
                      >
                        {labels.length === 0 ? (
                          <div style={{ padding: "0.4rem", fontSize: "0.82rem", color: "var(--ink-soft)" }}>
                            No labels yet
                          </div>
                        ) : (
                          labels.map((lbl) => (
                            <button
                              key={lbl.id}
                              type="button"
                              onClick={() => void applyLabel(lbl.id)}
                              style={{
                                display: "flex",
                                alignItems: "center",
                                gap: "0.5rem",
                                width: "100%",
                                padding: "0.4rem 0.6rem",
                                border: "none",
                                background: "transparent",
                                cursor: "pointer",
                                fontSize: "0.85rem",
                                textAlign: "left",
                              }}
                            >
                              <Tag size={13} color={lbl.colorHex} />
                              <span>{lbl.name}</span>
                            </button>
                          ))
                        )}
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
              <button
                type="button"
                onClick={() => setShowShortcuts(true)}
                className="bp-btn bp-btn-ghost bp-hide-mobile"
                style={{ minHeight: "2.1rem", padding: "0.25rem 0.6rem" }}
                title="Keyboard shortcuts (?)"
              >
                <Keyboard size={15} />
              </button>
              <button
                type="button"
                onClick={() => setSplitPane((v) => !v)}
                className="bp-btn bp-btn-ghost bp-hide-mobile"
                style={{
                  minHeight: "2.1rem",
                  padding: "0.25rem 0.7rem",
                  backgroundColor: splitPane ? "var(--blue-soft)" : "transparent",
                  color: splitPane ? "var(--blue-deep)" : "var(--ink-soft)",
                  fontSize: "0.82rem",
                }}
                title="Toggle split pane"
              >
                <Columns2 size={15} />
                <span>{splitPane ? "Split View" : "List View"}</span>
              </button>
              {activeMailbox && (
                <span className="bp-badge bp-badge-blue mono bp-hide-mobile">
                  {activeMailbox.address}
                </span>
              )}
            </div>
          </div>

          {/* Content Area (Single or Split-Pane) */}
          <div
            style={{
              flex: 1,
              display: "grid",
              gridTemplateColumns:
                splitPane && showReader ? "minmax(320px, 42%) 1fr" : "1fr",
              overflow: "hidden",
            }}
          >
            {showList && (
              <div
                style={{
                  borderRight:
                    splitPane && showReader ? "1px solid var(--line)" : "none",
                  overflowY: "auto",
                  display: "flex",
                  flexDirection: "column",
                }}
              >
                {loadingThreads ? (
                  <div style={{ padding: "2rem", color: "var(--ink-soft)" }}>
                    Loading {activeFolder}...
                  </div>
                ) : threads.length === 0 ? (
                  <div
                    style={{
                      flex: 1,
                      display: "flex",
                      flexDirection: "column",
                      alignItems: "center",
                      justifyContent: "center",
                      padding: "3rem 1.5rem",
                      textAlign: "center",
                    }}
                  >
                    <div
                      style={{
                        width: "56px",
                        height: "56px",
                        borderRadius: "16px",
                        backgroundColor: "var(--blue-soft)",
                        color: "var(--blue-deep)",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        marginBottom: "1rem",
                      }}
                    >
                      <Inbox size={28} />
                    </div>
                    <h2 style={{ margin: "0 0 0.4rem", fontSize: "1.2rem", color: "var(--blue-deep)" }}>
                      No messages in{" "}
                      {activeLabelId
                        ? "this label"
                        : FOLDERS.find((f) => f.id === activeFolder)?.label ?? activeFolder}
                    </h2>
                    <p style={{ margin: "0 0 1.25rem", color: "var(--ink-soft)", maxWidth: "26rem", fontSize: "0.9rem" }}>
                      {activeFolder === "all_inboxes" ? (
                        "Incoming messages across all your Better Pangasinan mailboxes will appear here."
                      ) : (
                        <>
                          Messages sent to or from{" "}
                          <span className="mono">{activeMailbox?.address ?? "this mailbox"}</span>{" "}
                          will appear here automatically.
                        </>
                      )}
                    </p>
                  </div>
                ) : (
                  threads.map((t) => {
                    const checked = selectedIds.includes(t.id);
                    const hovered = hoveredRowId === t.id;
                    const rowLabels = labels.filter((l) => t.labelIds?.includes(l.id));
                    return (
                      <div
                        key={t.id}
                        className="bp-thread-row"
                        onMouseEnter={() => setHoveredRowId(t.id)}
                        onMouseLeave={() => setHoveredRowId(null)}
                        style={{
                          backgroundColor:
                            activeThread?.id === t.id
                              ? "var(--blue-soft)"
                              : checked
                                ? "var(--blue-soft)"
                                : hovered
                                  ? "var(--surface-muted)"
                                  : t.isUnread
                                    ? "var(--paper)"
                                    : "#f9fbfd",
                        }}
                      >
                        <input
                          type="checkbox"
                          className="bp-thread-checkbox"
                          checked={checked}
                          onChange={(e) =>
                            setSelectedIds((prev) =>
                              e.target.checked
                                ? [...prev, t.id]
                                : prev.filter((id) => id !== t.id)
                            )
                          }
                          aria-label={`Select ${t.subject}`}
                        />
                        <button
                          type="button"
                          className="bp-mobile-avatar-select"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedIds((prev) =>
                              checked
                                ? prev.filter((id) => id !== t.id)
                                : [...prev, t.id]
                            );
                          }}
                          style={{
                            backgroundColor: checked ? "var(--blue-deep)" : "var(--blue-soft)",
                            color: checked ? "#ffffff" : "var(--blue-deep)",
                          }}
                          aria-label={`Select ${t.subject}`}
                        >
                          {checked ? (
                            <Check size={16} strokeWidth={2.75} />
                          ) : (
                            (t.subject.trim().match(/[A-Za-z0-9]/)?.[0] ?? "M").toUpperCase()
                          )}
                        </button>
                        <button
                          type="button"
                          className="bp-thread-star-btn"
                          onClick={() =>
                            void runBulkAction(t.isStarred ? "unstar" : "star", [t.id])
                          }
                          style={{
                            background: "transparent",
                            border: "none",
                            cursor: "pointer",
                            padding: 0,
                            display: "flex",
                          }}
                          aria-label="Toggle star"
                        >
                          <Star
                            size={16}
                            color={t.isStarred ? "#fbc711" : "#9caab7"}
                            fill={t.isStarred ? "#fbc711" : "none"}
                          />
                        </button>

                        <div
                          className="bp-thread-sender"
                          onClick={() => void openThread(t.id)}
                          style={{
                            fontWeight: t.isUnread ? 700 : 400,
                            color: "var(--ink)",
                          }}
                        >
                          <span>{t.senderLabel || "—"}</span>
                          {t.messageCount > 1 && (
                            <span
                              style={{
                                fontSize: "0.75rem",
                                color: "var(--ink-soft)",
                                marginLeft: "0.35rem",
                                fontWeight: 400,
                              }}
                            >
                              {t.messageCount}
                            </span>
                          )}
                        </div>

                        <div
                          className="bp-thread-content"
                          onClick={() => void openThread(t.id)}
                        >
                          {activeFolder === "all_inboxes" && (
                            <span
                              className="bp-badge bp-badge-gold mono"
                              style={{ marginRight: "0.45rem", fontSize: "0.7rem" }}
                            >
                              {mailboxes.find((m) => m.id === t.mailboxId)?.address.split("@")[0]}@
                            </span>
                          )}
                          {rowLabels.map((lbl) => (
                            <span
                              key={lbl.id}
                              style={{
                                display: "inline-block",
                                fontSize: "0.7rem",
                                fontWeight: 700,
                                padding: "0.08rem 0.45rem",
                                borderRadius: "6px",
                                backgroundColor: `${lbl.colorHex}1a`,
                                color: lbl.colorHex,
                                marginRight: "0.4rem",
                              }}
                            >
                              {lbl.name}
                            </span>
                          ))}
                          <span
                            style={{
                              fontWeight: t.isUnread ? 700 : 500,
                              color: "var(--ink)",
                              marginRight: "0.45rem",
                            }}
                          >
                            {t.subject}
                          </span>
                          {t.messageCount > 1 && (
                            <span className="bp-badge bp-badge-blue bp-show-mobile-inline" style={{ marginRight: "0.45rem" }}>
                              {t.messageCount}
                            </span>
                          )}
                          <span
                            className="bp-thread-snippet"
                            style={{ color: "var(--ink-soft)", fontSize: "0.86rem" }}
                          >
                            <span className="bp-hide-mobile">- </span>
                            {t.snippet}
                          </span>
                        </div>

                        {/* Row Hover Quick Actions (desktop) + Timestamp (always visible on mobile) */}
                        {hovered && (
                          <div className="bp-thread-meta bp-hide-mobile" style={{ display: "flex", alignItems: "center", gap: "0.25rem" }}>
                            <button
                              type="button"
                              onClick={() => void runBulkAction("archive", [t.id])}
                              className="bp-btn bp-btn-ghost"
                              style={{ minHeight: "1.8rem", padding: "0.2rem 0.4rem" }}
                              title="Archive"
                            >
                              <Archive size={14} />
                            </button>
                            <button
                              type="button"
                              onClick={() => void runBulkAction("trash", [t.id])}
                              className="bp-btn bp-btn-ghost"
                              style={{ minHeight: "1.8rem", padding: "0.2rem 0.4rem" }}
                              title="Delete"
                            >
                              <Trash2 size={14} />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                void runBulkAction(
                                  t.isUnread ? "markRead" : "markUnread",
                                  [t.id]
                                )
                              }
                              className="bp-btn bp-btn-ghost"
                              style={{ minHeight: "1.8rem", padding: "0.2rem 0.4rem" }}
                              title={t.isUnread ? "Mark read" : "Mark unread"}
                            >
                              <MailOpen size={14} />
                            </button>
                          </div>
                        )}
                        <div
                          className={hovered ? "bp-thread-meta bp-show-mobile-flex" : "bp-thread-meta"}
                          style={{ display: "flex", alignItems: "center", gap: "0.45rem" }}
                        >
                          {t.hasAttachments && <Paperclip size={14} color="#4b5b6b" />}
                          <span
                            className="mono"
                            style={{
                              fontSize: "0.78rem",
                              fontWeight: t.isUnread ? 700 : 400,
                              color: t.isUnread ? "var(--ink)" : "var(--ink-soft)",
                            }}
                          >
                            {formatTimestamp(t.lastMessageAt)}
                          </span>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            )}

            {/* Thread Reader */}
            {showReader && activeThread && (
              <div className="bp-reader-scroll" style={{ overflowY: "auto", padding: "1.35rem", minWidth: 0, maxWidth: "100%" }}>
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: "1rem",
                    marginBottom: "1.1rem",
                  }}
                >
                  <h1 style={{ margin: 0, fontSize: "1.35rem", color: "var(--blue-deep)" }}>
                    {activeThread.subject}
                  </h1>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="bp-btn bp-btn-ghost bp-hide-mobile"
                    style={{ minHeight: "2rem", padding: "0.25rem 0.6rem" }}
                    title="Print conversation"
                  >
                    <Printer size={15} />
                  </button>
                </div>
                {loadingThread ? (
                  <p style={{ color: "var(--ink-soft)" }}>Loading conversation...</p>
                ) : (
                  <div style={{ display: "flex", flexDirection: "column", minWidth: 0 }}>
                    {threadMessages.map((msg) => {
                      const toList = JSON.parse(msg.toJson) as Array<{ email: string }>;
                      const ccList = msg.ccJson
                        ? (JSON.parse(msg.ccJson) as Array<{ email: string }>)
                        : [];
                      const isExpanded = expandedMsgIds.includes(msg.id);

                      if (!isExpanded) {
                        return (
                          <div
                            key={msg.id}
                            onClick={() =>
                              setExpandedMsgIds((prev) => [...prev, msg.id])
                            }
                            style={{
                              padding: "0.75rem 0.25rem",
                              borderBottom: "1px solid var(--line)",
                              cursor: "pointer",
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "space-between",
                              gap: "0.85rem",
                              minWidth: 0,
                              maxWidth: "100%",
                              overflow: "hidden",
                            }}
                          >
                            <div
                              style={{
                                display: "flex",
                                alignItems: "center",
                                gap: "0.75rem",
                                minWidth: 0,
                                flex: 1,
                              }}
                            >
                              {renderSenderAvatar(msg.fromAddress, msg.fromName)}
                              <div
                                style={{
                                  overflow: "hidden",
                                  whiteSpace: "nowrap",
                                  textOverflow: "ellipsis",
                                  fontSize: "0.88rem",
                                  minWidth: 0,
                                  flex: 1,
                                }}
                              >
                                <strong style={{ color: "var(--ink)", marginRight: "0.5rem" }}>
                                  {msg.fromName || msg.fromAddress}
                                </strong>
                                <span style={{ color: "var(--ink-soft)" }}>
                                  {msg.textBody?.replace(/\s+/g, " ").trim().slice(0, 110) ?? ""}
                                </span>
                              </div>
                            </div>
                            <span
                              className="mono"
                              style={{ fontSize: "0.78rem", color: "var(--ink-soft)", flexShrink: 0 }}
                            >
                              {formatTimestamp(msg.createdAt)}
                            </span>
                          </div>
                        );
                      }

                      const quoteParts = msg.htmlBody ? splitQuotedHtml(msg.htmlBody) : null;
                      const quoteExpanded = expandedQuoteIds.includes(msg.id);

                      return (
                        <article
                          key={msg.id}
                          className="bp-msg-card"
                          style={{
                            padding: "1rem 0.25rem",
                            borderBottom: "1px solid var(--line)",
                            minWidth: 0,
                            maxWidth: "100%",
                            overflow: "hidden",
                          }}
                        >
                          <div
                            onClick={() => {
                              if (threadMessages.length > 1) {
                                setExpandedMsgIds((prev) =>
                                  prev.filter((id) => id !== msg.id)
                                );
                              }
                            }}
                            style={{
                              display: "flex",
                              justifyContent: "space-between",
                              alignItems: "flex-start",
                              flexWrap: "wrap",
                              gap: "0.75rem",
                              marginBottom: "0.75rem",
                              cursor: threadMessages.length > 1 ? "pointer" : "default",
                            }}
                          >
                            <div style={{ display: "flex", alignItems: "flex-start", gap: "0.75rem", minWidth: 0, flex: "1 1 200px" }}>
                              {renderSenderAvatar(msg.fromAddress, msg.fromName)}
                              <div style={{ minWidth: 0, flex: 1 }}>
                                <div
                                  style={{
                                    fontWeight: 700,
                                    color: "var(--ink)",
                                    whiteSpace: "nowrap",
                                    overflow: "hidden",
                                    textOverflow: "ellipsis",
                                  }}
                                >
                                  {msg.fromName || msg.fromAddress}
                                  {msg.fromName && msg.fromName !== msg.fromAddress && (
                                    <>
                                      {" "}
                                      <span className="mono" style={{ fontWeight: 400, fontSize: "0.82rem", color: "var(--ink-soft)" }}>
                                        &lt;{msg.fromAddress}&gt;
                                      </span>
                                    </>
                                  )}
                                  {msg.isDraft && (
                                    <span className="bp-badge bp-badge-gold" style={{ marginLeft: "0.5rem" }}>
                                      Draft
                                    </span>
                                  )}
                                </div>
                                <div
                                  style={{
                                    fontSize: "0.82rem",
                                    color: "var(--ink-soft)",
                                    whiteSpace: "nowrap",
                                    overflow: "hidden",
                                    textOverflow: "ellipsis",
                                  }}
                                >
                                  To: {toList.map((p) => p.email).join(", ")}
                                  {ccList.length > 0 && ` · Cc: ${ccList.map((p) => p.email).join(", ")}`}
                                </div>
                              </div>
                            </div>
                            <div
                              onClick={(e) => e.stopPropagation()}
                              className={msg.isDraft ? undefined : "bp-hide-mobile"}
                              style={{ display: "flex", alignItems: "center", gap: "0.35rem", flexShrink: 0 }}
                            >
                              <span className="mono" style={{ fontSize: "0.78rem", color: "var(--ink-soft)" }}>
                                {formatTimestamp(msg.createdAt)}
                              </span>
                              {msg.isDraft && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setComposeInit({
                                      draftId: msg.id,
                                      to: toList.map((p) => p.email).join(", "),
                                      cc: ccList.map((p) => p.email).join(", "),
                                      subject: msg.subject,
                                      html: msg.htmlBody ?? msg.textBody ?? "",
                                    });
                                    setComposeOpen(true);
                                  }}
                                  className="bp-btn bp-btn-primary"
                                  style={{ minHeight: "2rem", padding: "0.2rem 0.75rem", fontSize: "0.78rem" }}
                                >
                                  Resume Draft
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => openReply(msg)}
                                className="bp-btn bp-btn-ghost"
                                style={{ minHeight: "2rem", padding: "0.25rem 0.55rem" }}
                                title="Reply"
                              >
                                <Reply size={15} />
                              </button>
                              {(toList.length > 1 || ccList.length > 0) && (
                                <button
                                  type="button"
                                  onClick={() => openReplyAll(msg)}
                                  className="bp-btn bp-btn-ghost"
                                  style={{ minHeight: "2rem", padding: "0.25rem 0.55rem" }}
                                  title="Reply All"
                                >
                                  <ReplyAll size={15} />
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => openForward(msg)}
                                className="bp-btn bp-btn-ghost"
                                style={{ minHeight: "2rem", padding: "0.25rem 0.55rem" }}
                                title="Forward"
                              >
                                <Forward size={15} />
                              </button>
                            </div>
                          </div>

                          <div className="bp-msg-body-indent">
                            {msg.htmlBody && quoteParts ? (
                              <>
                                <div
                                  className="bp-email-body"
                                  style={{ fontSize: "0.94rem", lineHeight: 1.65 }}
                                  dangerouslySetInnerHTML={{ __html: quoteParts.mainHtml }}
                                />
                                {quoteParts.quotedHtml && (
                                  <div>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setExpandedQuoteIds((prev) =>
                                          prev.includes(msg.id)
                                            ? prev.filter((id) => id !== msg.id)
                                            : [...prev, msg.id]
                                        )
                                      }
                                      className="bp-quote-toggle"
                                      title={quoteExpanded ? "Hide trimmed content" : "Show trimmed content"}
                                      aria-label={quoteExpanded ? "Hide trimmed content" : "Show trimmed content"}
                                    >
                                      •••
                                    </button>
                                    {quoteExpanded && (
                                      <div
                                        className="bp-email-body"
                                        style={{ fontSize: "0.9rem", lineHeight: 1.6, marginTop: "0.65rem" }}
                                        dangerouslySetInnerHTML={{ __html: quoteParts.quotedHtml }}
                                      />
                                    )}
                                  </div>
                                )}
                              </>
                            ) : (
                              <pre
                                className="bp-email-body"
                                style={{ whiteSpace: "pre-wrap", fontFamily: "var(--font-body)", fontSize: "0.94rem", margin: 0 }}
                              >
                                {msg.textBody}
                              </pre>
                            )}
                          </div>

                          {msg.attachments.length > 0 && (
                            <div
                              style={{
                                marginTop: "0.9rem",
                                paddingTop: "0.7rem",
                                borderTop: "1px solid var(--line)",
                                display: "flex",
                                flexWrap: "wrap",
                                gap: "0.5rem",
                              }}
                            >
                              {msg.attachments.map((att) => (
                                <a
                                  key={att.id}
                                  href={`/api/attachments/${encodeURIComponent(att.id)}`}
                                  className="bp-badge bp-badge-blue"
                                  style={{ padding: "0.35rem 0.75rem" }}
                                >
                                  <Paperclip size={13} />
                                  <span>{att.filename}</span>
                                </a>
                              ))}
                            </div>
                          )}
                        </article>
                      );
                    })}
                    {threadMessages.length > 0 &&
                      activeMailbox?.memberRole !== "viewer" && (() => {
                        const latestMsg = threadMessages[threadMessages.length - 1];
                        const latestTo = JSON.parse(latestMsg.toJson) as Array<{ email: string }>;
                        const latestCc = latestMsg.ccJson
                          ? (JSON.parse(latestMsg.ccJson) as Array<{ email: string }>)
                          : [];
                        return (
                          <div className="bp-desktop-reply-bar">
                            <button
                              type="button"
                              onClick={() => openReply(latestMsg)}
                              className="bp-btn bp-btn-outline"
                              style={{ minHeight: "2.25rem", padding: "0.35rem 1rem", fontSize: "0.86rem" }}
                            >
                              <Reply size={15} />
                              <span>Reply</span>
                            </button>
                            {(latestCc.length > 0 || latestTo.length > 1) && (
                              <button
                                type="button"
                                onClick={() => openReplyAll(latestMsg)}
                                className="bp-btn bp-btn-outline"
                                style={{ minHeight: "2.25rem", padding: "0.35rem 1rem", fontSize: "0.86rem" }}
                              >
                                <ReplyAll size={15} />
                                <span>Reply all</span>
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => openForward(latestMsg)}
                              className="bp-btn bp-btn-outline"
                              style={{ minHeight: "2.25rem", padding: "0.35rem 1rem", fontSize: "0.86rem" }}
                            >
                              <Forward size={15} />
                              <span>Forward</span>
                            </button>
                          </div>
                        );
                      })()}
                  </div>
                )}
              </div>
            )}
          </div>

          {mobileReaderMode &&
            threadMessages.length > 0 &&
            activeMailbox?.memberRole !== "viewer" && (() => {
              const latestMsg = threadMessages[threadMessages.length - 1];
              const latestTo = JSON.parse(latestMsg.toJson) as Array<{ email: string }>;
              const latestCc = latestMsg.ccJson
                ? (JSON.parse(latestMsg.ccJson) as Array<{ email: string }>)
                : [];
              return (
                <div className="bp-mobile-reply-bar">
                  <button
                    type="button"
                    onClick={() => openReply(latestMsg)}
                    className="bp-btn bp-btn-outline"
                    style={{ flex: 1, minHeight: "2.45rem", fontSize: "0.86rem", justifyContent: "center" }}
                  >
                    <Reply size={15} />
                    <span>Reply</span>
                  </button>
                  {(latestCc.length > 0 || latestTo.length > 1) && (
                    <button
                      type="button"
                      onClick={() => openReplyAll(latestMsg)}
                      className="bp-btn bp-btn-outline"
                      style={{ flex: 1, minHeight: "2.45rem", fontSize: "0.86rem", justifyContent: "center" }}
                    >
                      <ReplyAll size={15} />
                      <span>Reply all</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => openForward(latestMsg)}
                    className="bp-btn bp-btn-outline"
                    style={{ flex: 1, minHeight: "2.45rem", fontSize: "0.86rem", justifyContent: "center" }}
                  >
                    <Forward size={15} />
                    <span>Forward</span>
                  </button>
                </div>
              );
            })()}
        </main>
      </div>

      {/* Floating Compose Button (hidden when compose form is open) */}
      {!composeOpen && activeMailbox && activeMailbox.memberRole !== "viewer" && (
        <button
          type="button"
          onClick={openNewCompose}
          className={
            mobileReaderMode
              ? "bp-btn bp-btn-primary bp-fab-compose bp-fab-compose--hidden-mobile"
              : "bp-btn bp-btn-primary bp-fab-compose"
          }
          style={{
            position: "fixed",
            right: "1.5rem",
            bottom: "1.5rem",
            zIndex: 45,
            padding: "0.85rem 1.4rem",
            fontSize: "0.95rem",
            boxShadow: "var(--shadow-card-hover)",
          }}
        >
          <PenSquare size={18} />
          <span>Compose</span>
        </button>
      )}

      {/* Rich TipTap Compose Modal */}
      {composeOpen && activeMailbox && (
        <RichComposeModal
          mailboxes={mailboxes.filter((m) => m.memberRole !== "viewer")}
          initialMailboxId={activeMailbox.id}
          userSignatureHtml={user.signatureHtml}
          initialDraftId={composeInit.draftId}
          initialTo={composeInit.to}
          initialCc={composeInit.cc}
          initialSubject={composeInit.subject}
          initialHtml={composeInit.html}
          initialQuotedHtml={composeInit.quotedHtml}
          inReplyTo={composeInit.inReplyTo}
          references={composeInit.references}
          onClose={() => {
            setComposeOpen(false);
            void fetchThreads();
          }}
          onDiscard={() => {
            setComposeOpen(false);
            void fetchThreads();
          }}
          onQueueSend={handleQueueSend}
        />
      )}

      {/* Keyboard Shortcuts Modal */}
      {showShortcuts && (
        <div
          onClick={() => setShowShortcuts(false)}
          style={{
            position: "fixed",
            inset: 0,
            backgroundColor: "rgba(1, 28, 61, 0.45)",
            zIndex: 70,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "1rem",
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bp-card bp-card-navy-top"
            style={{ maxWidth: "30rem", width: "100%", padding: "1.5rem" }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: "1rem",
              }}
            >
              <h2 style={{ margin: 0, fontSize: "1.15rem", color: "var(--blue-deep)" }}>
                Keyboard Shortcuts
              </h2>
              <button
                type="button"
                onClick={() => setShowShortcuts(false)}
                className="bp-btn bp-btn-ghost"
                style={{ minHeight: "2rem", padding: "0.2rem" }}
              >
                <X size={18} />
              </button>
            </div>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "auto 1fr",
                gap: "0.55rem 1.25rem",
                fontSize: "0.88rem",
              }}
            >
              {[
                ["c", "Compose new message"],
                ["j / k", "Move down / up in thread list"],
                ["o / Enter", "Open focused thread"],
                ["u", "Return to thread list"],
                ["e", "Archive thread"],
                ["#", "Move thread to Trash"],
                ["s", "Star / unstar thread"],
                ["r", "Reply to latest message"],
                ["f", "Forward latest message"],
                ["?", "Show / hide shortcuts"],
              ].map(([key, desc]) => (
                <div key={key} style={{ display: "contents" }}>
                  <kbd
                    className="mono"
                    style={{
                      backgroundColor: "var(--bg)",
                      border: "1px solid var(--line-strong)",
                      borderRadius: "6px",
                      padding: "0.1rem 0.45rem",
                      fontSize: "0.8rem",
                      fontWeight: 600,
                      textAlign: "center",
                    }}
                  >
                    {key}
                  </kbd>
                  <span style={{ color: "var(--ink)" }}>{desc}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
