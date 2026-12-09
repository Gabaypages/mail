"use client";

import { useEffect, useRef, useState } from "react";
import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Underline from "@tiptap/extension-underline";
import LinkExtension from "@tiptap/extension-link";
import {
  Bold,
  Clock,
  Italic,
  Link2,
  List,
  ListOrdered,
  Maximize2,
  Minimize2,
  Paperclip,
  Quote,
  Send,
  Underline as UnderlineIcon,
  X,
} from "lucide-react";

export interface StagedAttachment {
  r2Key: string;
  filename: string;
  contentType: string;
  sizeBytes: number;
}

export interface ComposePayload {
  mailboxId: string;
  to: string;
  cc?: string;
  bcc?: string;
  subject: string;
  htmlBody: string;
  textBody: string;
  inReplyTo?: string;
  references?: string[];
  draftId?: string;
  scheduledAt?: string;
  attachments: StagedAttachment[];
}

export interface ComposeMailboxOption {
  id: string;
  address: string;
  displayName: string;
  signatureHtml?: string | null;
}

interface RichComposeModalProps {
  mailboxes: ComposeMailboxOption[];
  initialMailboxId: string;
  userSignatureHtml?: string | null;
  initialDraftId?: string;
  initialTo?: string;
  initialCc?: string;
  initialSubject?: string;
  initialHtml?: string;
  initialQuotedHtml?: string;
  inReplyTo?: string;
  references?: string[];
  onClose: () => void;
  onDiscard?: () => void;
  onQueueSend: (payload: ComposePayload) => void;
}

export function RichComposeModal({
  mailboxes,
  initialMailboxId,
  userSignatureHtml,
  initialDraftId,
  initialTo = "",
  initialCc = "",
  initialSubject = "",
  initialHtml = "",
  initialQuotedHtml = "",
  inReplyTo,
  references,
  onClose,
  onDiscard,
  onQueueSend,
}: RichComposeModalProps) {
  const [selectedMailboxId, setSelectedMailboxId] = useState(
    initialMailboxId || mailboxes[0]?.id || ""
  );
  const selectedMailbox = mailboxes.find((m) => m.id === selectedMailboxId) ?? mailboxes[0];
  const activeSignatureHtml = userSignatureHtml || selectedMailbox?.signatureHtml || null;
  const [expanded, setExpanded] = useState(false);
  const [showCcBcc, setShowCcBcc] = useState(Boolean(initialCc));
  const [to, setTo] = useState(initialTo);
  const [cc, setCc] = useState(initialCc);
  const [bcc, setBcc] = useState("");
  const [subject, setSubject] = useState(initialSubject);
  const [draftId, setDraftId] = useState<string | undefined>(initialDraftId);
  const [draftStatus, setDraftStatus] = useState<string>("");
  const [attachments, setAttachments] = useState<StagedAttachment[]>([]);
  const [scheduledAt, setScheduledAt] = useState<string>("");
  const [showSchedule, setShowSchedule] = useState(false);
  const [includeSignature, setIncludeSignature] = useState(true);
  const [includeQuoted, setIncludeQuoted] = useState(Boolean(initialQuotedHtml));
  const [showQuotedPreview, setShowQuotedPreview] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Prevent background page from scrolling on mobile while compose modal is open
  useEffect(() => {
    if (typeof window === "undefined" || window.innerWidth > 768) return;
    const prevHtmlOverflow = document.documentElement.style.overflow;
    const prevBodyOverflow = document.body.style.overflow;
    const prevBodyOverscroll = document.body.style.overscrollBehavior;
    document.documentElement.style.overflow = "hidden";
    document.body.style.overflow = "hidden";
    document.body.style.overscrollBehavior = "none";
    return () => {
      document.documentElement.style.overflow = prevHtmlOverflow;
      document.body.style.overflow = prevBodyOverflow;
      document.body.style.overscrollBehavior = prevBodyOverscroll;
    };
  }, []);

  const editor = useEditor({
    extensions: [
      StarterKit,
      Underline,
      LinkExtension.configure({ openOnClick: false }),
    ],
    content: initialHtml || "<p></p>",
    immediatelyRender: false,
    editorProps: {
      attributes: {
        style:
          "min-height: 180px; max-height: 320px; overflow-y: auto; padding: 0.65rem 0.75rem; outline: none; font-family: var(--font-body); font-size: 0.94rem; line-height: 1.6; color: var(--ink);",
      },
    },
  });

  // Auto-save draft every 2.5 seconds when fields have content
  useEffect(() => {
    if (!editor) return;
    if (!to.trim() && !subject.trim() && editor.isEmpty) return;

    const timer = setTimeout(async () => {
      setDraftStatus("Saving...");
      try {
        const res = await fetch("/api/mail/drafts", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            id: draftId,
            mailboxId: selectedMailboxId,
            to,
            cc,
            bcc,
            subject,
            htmlBody: editor.getHTML(),
            textBody: editor.getText(),
          }),
        });
        if (res.ok) {
          const data = (await res.json()) as { id: string };
          if (!draftId) setDraftId(data.id);
          setDraftStatus("Draft saved");
        }
      } catch {
        setDraftStatus("");
      }
    }, 2500);

    return () => clearTimeout(timer);
  }, [to, cc, bcc, subject, editor, editor?.state.doc, selectedMailboxId, draftId]);

  async function handleFiles(files: FileList | null) {
    if (!files || files.length === 0) return;
    setUploading(true);
    setErrorMsg(null);
    try {
      for (const file of Array.from(files)) {
        const fd = new FormData();
        fd.append("mailboxId", selectedMailboxId);
        fd.append("file", file);
        const res = await fetch("/api/attachments/upload", {
          method: "POST",
          body: fd,
        });
        const data = (await res.json()) as StagedAttachment & { error?: string };
        if (!res.ok) {
          setErrorMsg(data.error ?? `Failed to upload ${file.name}`);
        } else {
          setAttachments((prev) => [...prev, data]);
        }
      }
    } finally {
      setUploading(false);
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!to.trim()) {
      setErrorMsg("Please enter at least one recipient.");
      return;
    }
    if (!editor) return;

    const sigBlock =
      includeSignature && activeSignatureHtml
        ? `<br/><div class="bp-signature">${activeSignatureHtml}</div>`
        : "";
    const quoteBlock =
      includeQuoted && initialQuotedHtml
        ? `<br/>${initialQuotedHtml}`
        : "";

    onQueueSend({
      mailboxId: selectedMailboxId,
      to,
      cc: cc || undefined,
      bcc: bcc || undefined,
      subject: subject || "(No subject)",
      htmlBody: `${editor.getHTML()}${sigBlock}${quoteBlock}`,
      textBody: editor.getText(),
      inReplyTo,
      references,
      draftId,
      scheduledAt: scheduledAt ? new Date(scheduledAt).toISOString() : undefined,
      attachments,
    });
  }

  async function handleDiscard() {
    if (draftId) {
      await fetch(`/api/mail/drafts?id=${encodeURIComponent(draftId)}`, {
        method: "DELETE",
      });
      onDiscard?.();
    } else {
      onClose();
    }
  }

  function addLink() {
    if (!editor) return;
    const url = window.prompt("Enter URL:");
    if (url) {
      editor.chain().focus().setLink({ href: url }).run();
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className={`bp-compose-modal${expanded ? " bp-compose-modal--expanded" : ""}`}
      style={{
        position: "fixed",
        right: expanded ? "50%" : "1.5rem",
        bottom: expanded ? "50%" : 0,
        transform: expanded ? "translate(50%, 50%)" : "none",
        width: expanded ? "min(52rem, calc(100vw - 2rem))" : "min(38rem, calc(100vw - 2rem))",
        zIndex: 50,
        boxShadow: "var(--shadow-card-hover)",
        borderRadius: expanded ? "1rem" : "1rem 1rem 0 0",
        backgroundColor: "var(--paper)",
        border: "1px solid var(--line)",
        overflow: "hidden",
        display: "flex",
        flexDirection: "column",
      }}
    >
      {/* Header */}
      <div
        style={{
          backgroundColor: "var(--blue-deep)",
          color: "#ffffff",
          padding: "0.7rem 1rem",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "0.65rem" }}>
          <span style={{ fontWeight: 700, fontSize: "0.92rem" }}>New Message</span>
          {draftStatus && (
            <span style={{ fontSize: "0.75rem", color: "#cbd9ec" }}>{draftStatus}</span>
          )}
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: "0.45rem" }}>
          <button
            type="button"
            className="bp-compose-expand-btn"
            onClick={() => setExpanded((v) => !v)}
            style={{
              background: "transparent",
              border: "none",
              color: "#ffffff",
              cursor: "pointer",
              display: "flex",
            }}
            aria-label="Toggle expand"
          >
            {expanded ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
          </button>
          <button
            type="button"
            onClick={onClose}
            style={{
              background: "transparent",
              border: "none",
              color: "#ffffff",
              cursor: "pointer",
              display: "flex",
            }}
            aria-label="Close compose"
          >
            <X size={18} />
          </button>
        </div>
      </div>

      <div
        style={{
          padding: "0.8rem 1rem",
          display: "flex",
          flexDirection: "column",
          gap: "0.5rem",
          flex: 1,
          minHeight: 0,
          overflowY: "auto",
        }}
      >
        {errorMsg && (
          <div
            style={{
              padding: "0.45rem 0.75rem",
              borderRadius: "var(--radius-sm)",
              backgroundColor: "var(--danger-soft)",
              color: "var(--danger-ink)",
              fontSize: "0.84rem",
            }}
          >
            {errorMsg}
          </div>
        )}

        {/* Aligned Form Header Grid (From / To / Cc / Bcc / Subject) */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "64px 1fr",
            gap: "0.5rem 0.65rem",
            alignItems: "center",
          }}
        >
          <label
            style={{
              fontSize: "0.84rem",
              fontWeight: 600,
              color: "var(--ink-soft)",
            }}
          >
            From:
          </label>
          <div style={{ display: "flex", alignItems: "center", gap: "0.65rem", minWidth: 0 }}>
            <select
              value={selectedMailboxId}
              onChange={(e) => setSelectedMailboxId(e.target.value)}
              aria-label="Send from mailbox"
              className="bp-input mono"
              style={{
                flex: 1,
                minWidth: 0,
                minHeight: "2.35rem",
                padding: "0.25rem 0.75rem",
                fontSize: "0.85rem",
                fontWeight: 600,
              }}
            >
              {mailboxes.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.address}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => setShowCcBcc((v) => !v)}
              style={{
                background: "transparent",
                border: "none",
                color: "var(--blue-bright)",
                cursor: "pointer",
                fontSize: "0.82rem",
                fontWeight: 600,
                flexShrink: 0,
                padding: "0.25rem 0",
              }}
            >
              {showCcBcc ? "Hide Cc/Bcc" : "Cc / Bcc"}
            </button>
          </div>

          <label
            style={{
              fontSize: "0.84rem",
              fontWeight: 600,
              color: "var(--ink-soft)",
            }}
          >
            To:
          </label>
          <input
            type="text"
            required
            placeholder="Comma-separated emails"
            className="bp-input"
            style={{ minHeight: "2.35rem" }}
            value={to}
            onChange={(e) => setTo(e.target.value)}
          />

          {showCcBcc && (
            <>
              <label
                style={{
                  fontSize: "0.84rem",
                  fontWeight: 600,
                  color: "var(--ink-soft)",
                }}
              >
                Cc:
              </label>
              <input
                type="text"
                placeholder="Comma-separated emails"
                className="bp-input"
                style={{ minHeight: "2.35rem" }}
                value={cc}
                onChange={(e) => setCc(e.target.value)}
              />

              <label
                style={{
                  fontSize: "0.84rem",
                  fontWeight: 600,
                  color: "var(--ink-soft)",
                }}
              >
                Bcc:
              </label>
              <input
                type="text"
                placeholder="Comma-separated emails"
                className="bp-input"
                style={{ minHeight: "2.35rem" }}
                value={bcc}
                onChange={(e) => setBcc(e.target.value)}
              />
            </>
          )}

          <label
            style={{
              fontSize: "0.84rem",
              fontWeight: 600,
              color: "var(--ink-soft)",
            }}
          >
            Subject:
          </label>
          <input
            type="text"
            placeholder="Subject"
            className="bp-input"
            style={{ minHeight: "2.35rem" }}
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
          />
        </div>

        {/* TipTap Rich Text Box */}
        <div
          className="bp-compose-editor-box"
          style={{
            border: "1px solid var(--line-strong)",
            borderRadius: "var(--radius-sm)",
            overflow: "hidden",
            display: "flex",
            flexDirection: "column",
            flex: expanded ? 1 : undefined,
            minHeight: expanded ? "240px" : undefined,
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "0.25rem",
              padding: "0.35rem 0.5rem",
              borderBottom: "1px solid var(--line)",
              backgroundColor: "var(--bg)",
            }}
          >
            <ToolbarBtn
              active={editor?.isActive("bold")}
              onClick={() => editor?.chain().focus().toggleBold().run()}
              title="Bold"
            >
              <Bold size={14} />
            </ToolbarBtn>
            <ToolbarBtn
              active={editor?.isActive("italic")}
              onClick={() => editor?.chain().focus().toggleItalic().run()}
              title="Italic"
            >
              <Italic size={14} />
            </ToolbarBtn>
            <ToolbarBtn
              active={editor?.isActive("underline")}
              onClick={() => editor?.chain().focus().toggleUnderline().run()}
              title="Underline"
            >
              <UnderlineIcon size={14} />
            </ToolbarBtn>
            <ToolbarBtn
              active={editor?.isActive("bulletList")}
              onClick={() => editor?.chain().focus().toggleBulletList().run()}
              title="Bullet list"
            >
              <List size={14} />
            </ToolbarBtn>
            <ToolbarBtn
              active={editor?.isActive("orderedList")}
              onClick={() => editor?.chain().focus().toggleOrderedList().run()}
              title="Numbered list"
            >
              <ListOrdered size={14} />
            </ToolbarBtn>
            <ToolbarBtn
              active={editor?.isActive("blockquote")}
              onClick={() => editor?.chain().focus().toggleBlockquote().run()}
              title="Quote"
            >
              <Quote size={14} />
            </ToolbarBtn>
            <ToolbarBtn
              active={editor?.isActive("link")}
              onClick={addLink}
              title="Insert link"
            >
              <Link2 size={14} />
            </ToolbarBtn>
          </div>
          <EditorContent editor={editor} />

          {/* Intact HTML Signature Preview (not stripped by TipTap) */}
          {includeSignature && activeSignatureHtml && (
            <div
              style={{
                borderTop: "1px dashed var(--line)",
                padding: "0.75rem",
                backgroundColor: "#ffffff",
                position: "relative",
                overflowX: "auto",
              }}
            >
              <button
                type="button"
                onClick={() => setIncludeSignature(false)}
                title="Remove signature from this email"
                style={{
                  position: "absolute",
                  top: "0.35rem",
                  right: "0.35rem",
                  background: "var(--bg)",
                  border: "1px solid var(--line)",
                  borderRadius: "9999px",
                  width: "20px",
                  height: "20px",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  cursor: "pointer",
                  color: "var(--ink-soft)",
                }}
              >
                <X size={12} />
              </button>
              <div
                style={{ transform: "scale(0.88)", transformOrigin: "top left" }}
                dangerouslySetInnerHTML={{ __html: activeSignatureHtml }}
              />
            </div>
          )}

          {/* Intact Quoted Thread History (Gmail-style collapsible below signature) */}
          {includeQuoted && initialQuotedHtml && (
            <div
              style={{
                borderTop: "1px dashed var(--line)",
                padding: "0.5rem 0.75rem",
                backgroundColor: "var(--bg)",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "0.5rem" }}>
                <button
                  type="button"
                  onClick={() => setShowQuotedPreview((v) => !v)}
                  className="bp-btn bp-btn-ghost"
                  style={{
                    minHeight: "1.6rem",
                    padding: "0.15rem 0.6rem",
                    fontSize: "0.78rem",
                    color: "var(--ink-soft)",
                    border: "1px solid var(--line)",
                    backgroundColor: "var(--paper)",
                  }}
                  title={showQuotedPreview ? "Hide quoted text" : "Show quoted text"}
                >
                  ••• {showQuotedPreview ? "Hide quoted text" : "Show quoted text"}
                </button>
                <button
                  type="button"
                  onClick={() => setIncludeQuoted(false)}
                  title="Remove quoted text"
                  style={{
                    background: "var(--paper)",
                    border: "1px solid var(--line)",
                    borderRadius: "9999px",
                    width: "20px",
                    height: "20px",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    cursor: "pointer",
                    color: "var(--ink-soft)",
                  }}
                >
                  <X size={12} />
                </button>
              </div>
              {showQuotedPreview && (
                <div
                  className="bp-email-body"
                  style={{
                    marginTop: "0.55rem",
                    maxHeight: "180px",
                    overflowY: "auto",
                    fontSize: "0.84rem",
                    lineHeight: 1.5,
                  }}
                  dangerouslySetInnerHTML={{ __html: initialQuotedHtml }}
                />
              )}
            </div>
          )}
        </div>

        {/* Staged Attachments */}
        {attachments.length > 0 && (
          <div style={{ display: "flex", flexWrap: "wrap", gap: "0.4rem" }}>
            {attachments.map((att, idx) => (
              <span
                key={att.r2Key}
                className="bp-badge bp-badge-blue"
                style={{ padding: "0.25rem 0.6rem" }}
              >
                <Paperclip size={12} />
                <span>{att.filename}</span>
                <button
                  type="button"
                  onClick={() =>
                    setAttachments((prev) => prev.filter((_, i) => i !== idx))
                  }
                  style={{
                    background: "transparent",
                    border: "none",
                    cursor: "pointer",
                    color: "var(--blue-deep)",
                    padding: 0,
                    display: "flex",
                  }}
                >
                  <X size={12} />
                </button>
              </span>
            ))}
          </div>
        )}

        {/* Footer Actions */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            paddingTop: "0.25rem",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "0.45rem", flexWrap: "wrap" }}>
            <button type="submit" disabled={uploading} className="bp-btn bp-btn-primary">
              <Send size={15} />
              <span>{scheduledAt ? "Schedule Send" : "Send"}</span>
            </button>
            <button
              type="button"
              onClick={() => setShowSchedule((v) => !v)}
              className="bp-btn bp-btn-ghost"
              title="Schedule send"
            >
              <Clock size={16} />
            </button>
            <input
              ref={fileInputRef}
              type="file"
              multiple
              style={{ display: "none" }}
              onChange={(e) => void handleFiles(e.target.files)}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={uploading}
              className="bp-btn bp-btn-ghost"
              title="Attach files"
            >
              <Paperclip size={16} />
              <span>{uploading ? "Uploading..." : "Attach"}</span>
            </button>
          </div>
          <button
            type="button"
            onClick={() => void handleDiscard()}
            className="bp-btn bp-btn-ghost"
          >
            Discard
          </button>
        </div>

        {showSchedule && (
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "0.5rem",
              paddingTop: "0.35rem",
              fontSize: "0.82rem",
              color: "var(--ink-soft)",
            }}
          >
            <span>Send at:</span>
            <input
              type="datetime-local"
              className="bp-input"
              style={{ minHeight: "2rem", width: "auto", fontSize: "0.82rem" }}
              value={scheduledAt}
              onChange={(e) => setScheduledAt(e.target.value)}
            />
            {scheduledAt && (
              <button
                type="button"
                onClick={() => setScheduledAt("")}
                className="bp-btn bp-btn-ghost"
                style={{ minHeight: "1.8rem", fontSize: "0.78rem" }}
              >
                Clear
              </button>
            )}
          </div>
        )}
      </div>
    </form>
  );
}

function ToolbarBtn({
  active,
  onClick,
  title,
  children,
}: {
  active?: boolean;
  onClick: () => void;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={title}
      style={{
        padding: "0.3rem 0.45rem",
        borderRadius: "6px",
        border: "none",
        backgroundColor: active ? "var(--blue-soft)" : "transparent",
        color: active ? "var(--blue-deep)" : "var(--ink-soft)",
        cursor: "pointer",
        display: "flex",
        alignItems: "center",
      }}
    >
      {children}
    </button>
  );
}
