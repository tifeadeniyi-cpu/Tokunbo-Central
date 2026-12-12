import "server-only";
import { createPrivateKey, sign } from "node:crypto";

// Sign in with Apple settings (WordPress snippet 225). The iPhone app signs in with the app's bundle id; the website's
// "Continue with Apple" button uses a Services ID. Both use the same Sign in with Apple key (.p8), which the owner pastes
// into Vercel as APPLE_PRIVATE_KEY. Without the key, app sign-in still works; only the website button and the
// "cancel the Apple link when an account is deleted" step need it.
export const APPLE_TEAM_ID = process.env.APPLE_TEAM_ID || "49788YK9T5";
export const APPLE_KEY_ID = process.env.APPLE_KEY_ID || "T53CKU2SX9";
export const APPLE_BUNDLE_ID = process.env.APPLE_BUNDLE_ID || "com.tokunbocentral.app";
export const APPLE_SERVICE_ID = process.env.APPLE_SERVICE_ID || "";

const b64url = (b: Buffer | string) => Buffer.from(b).toString("base64url");

function privateKey() {
  const raw = (process.env.APPLE_PRIVATE_KEY || "").trim();
  if (!raw) return null;
  // Vercel may store the pasted key with literal "\n" or without line breaks; rebuild the PEM either way.
  const body = raw.replace(/\\n/g, "\n").replace(/-----(BEGIN|END) PRIVATE KEY-----/g, "").replace(/\s+/g, "");
  const pem = `-----BEGIN PRIVATE KEY-----\n${body.match(/.{1,64}/g)?.join("\n")}\n-----END PRIVATE KEY-----\n`;
  try { return createPrivateKey(pem); } catch { return null; }
}

export const appleKeyReady = () => !!privateKey();

/** Apple's "client secret": a short JWT signed with the .p8 key (ES256). Apple allows up to 6 months. */
export function appleClientSecret(clientId: string, ttlSec = 60 * 60 * 24 * 150): string {
  const key = privateKey();
  if (!key) return "";
  const now = Math.floor(Date.now() / 1000);
  const head = b64url(JSON.stringify({ alg: "ES256", kid: APPLE_KEY_ID }));
  const body = b64url(JSON.stringify({ iss: APPLE_TEAM_ID, iat: now, exp: now + ttlSec, aud: "https://appleid.apple.com", sub: clientId }));
  const sig = sign("sha256", Buffer.from(`${head}.${body}`), { key, dsaEncoding: "ieee-p1363" });
  return `${head}.${body}.${b64url(sig)}`;
}

/** Swaps the one-time code from the app for a refresh token, so the Apple link can be cancelled later. */
export async function appleRefreshToken(code: string, clientId = APPLE_BUNDLE_ID): Promise<string | null> {
  const secret = appleClientSecret(clientId, 3000);
  if (!secret || !code) return null;
  try {
    const r = await fetch("https://appleid.apple.com/auth/token", {
      method: "POST", signal: AbortSignal.timeout(12000),
      body: new URLSearchParams({ client_id: clientId, client_secret: secret, code, grant_type: "authorization_code" }),
    });
    const j = (await r.json()) as { refresh_token?: string };
    return j.refresh_token || null;
  } catch { return null; }
}

/** Tells Apple to cancel a member's Sign in with Apple link (Apple requires this when an account is deleted). */
export async function appleRevoke(refreshToken: string): Promise<boolean> {
  for (const clientId of [APPLE_BUNDLE_ID, APPLE_SERVICE_ID].filter(Boolean)) {
    const secret = appleClientSecret(clientId, 3000);
    if (!secret) return false;
    try {
      const r = await fetch("https://appleid.apple.com/auth/revoke", {
        method: "POST", signal: AbortSignal.timeout(12000),
        body: new URLSearchParams({ client_id: clientId, client_secret: secret, token: refreshToken, token_type_hint: "refresh_token" }),
      });
      if (r.ok) return true;
    } catch { /* try the next client id */ }
  }
  return false;
}
