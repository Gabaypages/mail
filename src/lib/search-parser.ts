export interface ParsedSearchQuery {
  from?: string;
  to?: string;
  subject?: string;
  hasAttachment?: boolean;
  isUnread?: boolean;
  isStarred?: boolean;
  folder?: "inbox" | "sent" | "drafts" | "archive" | "spam" | "trash";
  textTerms: string[];
}

/**
 * Parses Gmail-style search operators (from:, to:, subject:, has:attachment,
 * is:unread, is:starred, in:inbox|sent|trash|spam) plus free-text terms.
 */
export function parseSearchQuery(raw: string): ParsedSearchQuery {
  const result: ParsedSearchQuery = { textTerms: [] };
  const tokenRegex = /(\w+:"[^"]+"|\w+:[^\s]+|"[^"]+"|\S+)/g;
  const tokens = raw.match(tokenRegex) ?? [];

  for (const token of tokens) {
    const colonIdx = token.indexOf(":");
    if (colonIdx > 0) {
      const key = token.slice(0, colonIdx).toLowerCase();
      const val = token.slice(colonIdx + 1).replace(/^"|"$/g, "").trim();
      if (!val) continue;

      if (key === "from") result.from = val.toLowerCase();
      else if (key === "to") result.to = val.toLowerCase();
      else if (key === "subject") result.subject = val;
      else if (key === "has" && val.toLowerCase() === "attachment") {
        result.hasAttachment = true;
      } else if (key === "is") {
        if (val.toLowerCase() === "unread") result.isUnread = true;
        if (val.toLowerCase() === "starred") result.isStarred = true;
      } else if (key === "in") {
        const lower = val.toLowerCase();
        if (
          lower === "inbox" ||
          lower === "sent" ||
          lower === "drafts" ||
          lower === "archive" ||
          lower === "spam" ||
          lower === "trash"
        ) {
          result.folder = lower;
        }
      } else {
        result.textTerms.push(token);
      }
    } else {
      result.textTerms.push(token.replace(/^"|"$/g, ""));
    }
  }

  return result;
}
