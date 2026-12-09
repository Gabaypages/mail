export interface EmailParticipant {
  email: string;
  name?: string;
}

export function normalizeSubject(subject: string): string {
  return subject
    .replace(/^(\s*(re|fwd|fw)\s*:\s*)+/i, "")
    .trim()
    .toLowerCase();
}

export function stripHtmlToText(html: string): string {
  return html
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/\s+/g, " ")
    .trim();
}

export function extractSnippet(textBody?: string | null, htmlBody?: string | null): string {
  const raw = textBody?.trim() || (htmlBody ? stripHtmlToText(htmlBody) : "");
  const clean = raw.replace(/\s+/g, " ").trim();
  return clean.length > 140 ? `${clean.slice(0, 137)}...` : clean;
}

/**
 * Lightweight Edge-safe HTML sanitizer for inbound email rendering.
 * Strips scripts, iframes, object/embed tags, inline event handlers, and javascript: URIs.
 */
export function sanitizeEmailHtml(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<iframe[\s\S]*?<\/iframe>/gi, "")
    .replace(/<object[\s\S]*?<\/object>/gi, "")
    .replace(/<embed[\s\S]*?>/gi, "")
    .replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "")
    .replace(/(href|src)\s*=\s*("|\')\s*javascript:[^"\']*\2/gi, '$1="#"');
}

export function generateMessageId(domain = "betterpangasinan.org"): string {
  return `<${crypto.randomUUID()}@${domain}>`;
}

export function parseEmailAddress(raw: string): EmailParticipant {
  const trimmed = raw.trim();
  const match = trimmed.match(/^(?:"?([^"]*)"?\s*)?<([^>]+)>$/);
  if (match) {
    return {
      name: match[1]?.trim() || undefined,
      email: match[2].trim().toLowerCase(),
    };
  }
  return { email: trimmed.toLowerCase() };
}

export function parseEmailList(input: string | string[]): EmailParticipant[] {
  const items = Array.isArray(input)
    ? input
    : input
        .split(/[,;]+/)
        .map((s) => s.trim())
        .filter(Boolean);

  return items.map(parseEmailAddress).filter((p) => p.email.includes("@"));
}
