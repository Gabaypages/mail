/**
 * Edge-compatible Svix webhook signature verification using Web Crypto API.
 * Compatible with Cloudflare Pages / Workers without Node-only crypto dependencies.
 */
export async function verifySvixSignature(
  payload: string,
  headers: Headers,
  secret: string
): Promise<{ valid: boolean; svixId: string | null }> {
  const svixId = headers.get("svix-id");
  const svixTimestamp = headers.get("svix-timestamp");
  const svixSignature = headers.get("svix-signature");

  if (!svixId || !svixTimestamp || !svixSignature || !secret) {
    return { valid: false, svixId };
  }

  // Reject timestamps older than 5 minutes to prevent replay attacks
  const timestampSec = Number(svixTimestamp);
  if (!Number.isFinite(timestampSec)) {
    return { valid: false, svixId };
  }
  const nowSec = Math.floor(Date.now() / 1000);
  if (Math.abs(nowSec - timestampSec) > 300) {
    return { valid: false, svixId };
  }

  const secretBase64 = secret.startsWith("whsec_") ? secret.slice(6) : secret;
  const secretBytes = Uint8Array.from(atob(secretBase64), (c) => c.charCodeAt(0));

  const key = await crypto.subtle.importKey(
    "raw",
    secretBytes,
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );

  const signedContent = `${svixId}.${svixTimestamp}.${payload}`;
  const signatureBuffer = await crypto.subtle.sign(
    "HMAC",
    key,
    new TextEncoder().encode(signedContent)
  );
  const expectedBase64 = btoa(
    String.fromCharCode(...new Uint8Array(signatureBuffer))
  );

  // Svix sends space-separated versioned signatures, e.g. "v1,abc= v1,def="
  const candidates = svixSignature.split(" ");
  for (const candidate of candidates) {
    const [version, sig] = candidate.split(",");
    if (version === "v1" && sig && timingSafeEqual(sig, expectedBase64)) {
      return { valid: true, svixId };
    }
  }

  return { valid: false, svixId };
}

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}
