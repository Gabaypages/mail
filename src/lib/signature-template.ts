export interface SignatureTemplateFields {
  name: string;
  role: string;
  phone: string;
  email: string;
  website: string;
  privacyNotice: string;
  logoUrl?: string;
}

export const DEFAULT_PRIVACY_NOTICE =
  "PRIVACY NOTICE: In compliance with the Philippine Data Privacy Act of 2012, any personal details you share in this communication are strictly kept confidential and processed solely by the Better Pangasinan team.";

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/**
 * Generates an email-client-safe HTML table signature matching Better Pangasinan branding.
 */
export function buildSignatureHtml(fields: SignatureTemplateFields): string {
  const logoSrc =
    fields.logoUrl ||
    `${process.env.NEXT_PUBLIC_APP_URL || "https://mail.betterpangasinan.org"}/logo.png`;

  const name = escapeHtml(fields.name.trim() || "BETTER PANGASINAN");
  const role = escapeHtml(fields.role.trim() || "Independent Civic Technology | Better Pangasinan");
  const phone = escapeHtml(fields.phone.trim());
  const email = escapeHtml(fields.email.trim());
  const website = escapeHtml(fields.website.trim() || "betterpangasinan.org");
  const privacy = escapeHtml(fields.privacyNotice.trim() || DEFAULT_PRIVACY_NOTICE);

  const websiteHref = website.startsWith("http") ? website : `https://${website}`;

  return `<table cellpadding="0" cellspacing="0" border="0" style="font-family: 'Plus Jakarta Sans', Inter, Arial, sans-serif; color: #13202c; max-width: 620px; border-collapse: collapse;">
  <tr>
    <td style="vertical-align: middle; padding: 6px 16px 6px 0;">
      <img src="${escapeHtml(logoSrc)}" alt="Better Pangasinan" width="96" height="96" style="display: block; width: 96px; height: 96px; object-fit: contain;" />
    </td>
    <td style="border-left: 2px solid #01407f; padding: 4px 0 4px 16px; vertical-align: middle;">
      <div style="font-size: 16px; font-weight: 800; letter-spacing: 0.02em; color: #01407f; text-transform: uppercase; line-height: 1.2;">${name}</div>
      <div style="font-size: 13px; font-weight: 600; color: #4b5b6b; margin-top: 2px;">${role}</div>
      <div style="font-size: 12px; color: #13202c; margin-top: 8px; line-height: 1.5;">
        ${phone ? `<span style="margin-right: 12px;">&#9742; ${phone}</span>` : ""}
        ${email ? `<span>&#9993; <a href="mailto:${email}" style="color: #01407f; text-decoration: none;">${email}</a></span>` : ""}
      </div>
      <div style="font-size: 12px; margin-top: 4px;">
        &#128279; <a href="${websiteHref}" style="color: #1a6fd1; text-decoration: none; font-weight: 600;">${website}</a>
      </div>
      <div style="border-top: 1px solid #dbe3ec; margin-top: 10px; padding-top: 8px; font-size: 10.5px; line-height: 1.45; color: #4b5b6b;">
        ${privacy}
      </div>
    </td>
  </tr>
</table>`;
}
