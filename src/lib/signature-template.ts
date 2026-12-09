export interface SignatureTemplateFields {
  name: string;
  role: string;
  phone: string;
  email: string;
  website: string;
  privacyNotice: string;
  logoUrl?: string;
  facebookUrl?: string;
  messengerUrl?: string;
}

export const DEFAULT_FACEBOOK_URL =
  "https://www.facebook.com/profile.php?id=61596354275679";
export const DEFAULT_MESSENGER_URL = "https://m.me/61596354275679";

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
  const baseOrigin =
    fields.logoUrl?.replace(/\/logo\.png$/, "") ||
    process.env.NEXT_PUBLIC_APP_URL ||
    "https://mail.betterpangasinan.org";
  const logoSrc = fields.logoUrl || `${baseOrigin}/logo.png`;
  const fbIconSrc = `${baseOrigin}/icons/facebook.png`;
  const msgIconSrc = `${baseOrigin}/icons/messenger.png`;
  const phoneIconSrc = `${baseOrigin}/icons/phone.png`;
  const emailIconSrc = `${baseOrigin}/icons/email.png`;
  const linkIconSrc = `${baseOrigin}/icons/link.png`;

  const fbUrl = escapeHtml(fields.facebookUrl?.trim() || DEFAULT_FACEBOOK_URL);
  const msgUrl = escapeHtml(fields.messengerUrl?.trim() || DEFAULT_MESSENGER_URL);

  const name = escapeHtml(fields.name.trim() || "BETTER PANGASINAN");
  const role = escapeHtml(fields.role.trim() || "Independent Civic Technology | Better Pangasinan");
  const phone = escapeHtml(fields.phone.trim());
  const email = escapeHtml(fields.email.trim());
  const website = escapeHtml(fields.website.trim() || "betterpangasinan.org");
  const privacy = escapeHtml(fields.privacyNotice.trim() || DEFAULT_PRIVACY_NOTICE);

  const websiteHref = website.startsWith("http") ? website : `https://${website}`;

  return `<table cellpadding="0" cellspacing="0" border="0" style="font-family: 'Plus Jakarta Sans', Inter, Arial, sans-serif; color: #13202c; width: 100%; max-width: 600px; border-collapse: collapse;">
  <tr>
    <td style="vertical-align: middle; padding: 6px 16px 6px 0;">
      <img src="${escapeHtml(logoSrc)}" alt="Better Pangasinan" width="96" height="96" style="display: block; width: 96px; height: 96px; object-fit: contain;" />
    </td>
    <td style="border-left: 2px solid #01407f; padding: 4px 0 4px 16px; vertical-align: middle;">
      <div style="font-size: 16px; font-weight: 800; letter-spacing: 0.02em; color: #01407f; text-transform: uppercase; line-height: 1.2;">${name}</div>
      <div style="font-size: 13px; font-weight: 600; color: #4b5b6b; margin-top: 2px;">${role}</div>
      <div style="font-size: 12px; color: #13202c; margin-top: 8px; line-height: 1.5;">
        ${phone ? `<span style="margin-right: 12px; display: inline-block; vertical-align: middle;"><img src="${escapeHtml(phoneIconSrc)}" alt="Phone" width="14" height="14" style="display: inline-block; width: 14px; height: 14px; vertical-align: middle; margin-right: 4px;" /><span style="vertical-align: middle;">${phone}</span></span>` : ""}
        ${email ? `<span style="display: inline-block; vertical-align: middle;"><img src="${escapeHtml(emailIconSrc)}" alt="Email" width="14" height="14" style="display: inline-block; width: 14px; height: 14px; vertical-align: middle; margin-right: 4px;" /><a href="mailto:${email}" style="color: #01407f; text-decoration: none; vertical-align: middle;">${email}</a></span>` : ""}
      </div>
      <div style="font-size: 12px; margin-top: 6px;">
        <a href="${fbUrl}" target="_blank" rel="noopener noreferrer" style="text-decoration: none; display: inline-block; vertical-align: middle; margin-right: 6px;">
          <img src="${escapeHtml(fbIconSrc)}" alt="Facebook" width="16" height="16" style="display: block; width: 16px; height: 16px;" />
        </a>
        <a href="${msgUrl}" target="_blank" rel="noopener noreferrer" style="text-decoration: none; display: inline-block; vertical-align: middle; margin-right: 8px;">
          <img src="${escapeHtml(msgIconSrc)}" alt="Messenger" width="16" height="16" style="display: block; width: 16px; height: 16px;" />
        </a>
        <span style="display: inline-block; vertical-align: middle;"><img src="${escapeHtml(linkIconSrc)}" alt="Website" width="15" height="15" style="display: inline-block; width: 15px; height: 15px; vertical-align: middle; margin-right: 4px;" /><a href="${websiteHref}" style="color: #1a6fd1; text-decoration: none; font-weight: 600; vertical-align: middle;">${website}</a></span>
      </div>
      <div style="border-top: 1px solid #dbe3ec; margin-top: 10px; padding-top: 8px; font-size: 10.5px; line-height: 1.45; color: #4b5b6b;">
        ${privacy}
      </div>
    </td>
  </tr>
</table>`;
}
