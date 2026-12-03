import type { Metadata } from "next";
import { createHash } from "node:crypto";
import { headers } from "next/headers";
import { sql } from "@/lib/db";
import { auth } from "@/lib/auth";
import { PRESETS, type Preset } from "@/lib/admin/permissions";
import { acceptInvite } from "./actions";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Staff invitation", robots: { index: false } };

const box = { maxWidth: 520, margin: "64px auto", padding: "0 16px" } as const;

/** Landing page for an admin invitation link. Shows nothing about the invitation until the token checks out. */
export default async function StaffInvite({ searchParams }: { searchParams: Promise<{ t?: string; err?: string }> }) {
  const { t = "", err } = await searchParams;
  const session = await auth.api.getSession({ headers: await headers() });
  const hash = createHash("sha256").update(t).digest("hex");
  const [inv] = (t.length >= 20 ? await sql`select email, preset, status, expires_at > now() live from admin_invites where token_hash = ${hash}` : []) as { email: string; preset: Preset; status: string; live: boolean }[];
  if (!inv || inv.status !== "pending" || !inv.live) return <main style={box}><h1>Invitation unavailable</h1><p>This link has expired, was replaced by a newer one, or has already been used. Ask the administrator who invited you for a new link.</p></main>;
  if (!session) return <main style={box}><h1>Staff invitation</h1><p>Sign in with your Tokunbo Central account to accept. Use the account for the email address the invitation was sent to.</p><p><a href={`/sign-in/?redirect_to=${encodeURIComponent(`/staff-invite/?t=${t}`)}`}>Sign in</a></p></main>;
  const u = session.user as { email: string };
  if (u.email.toLowerCase() !== inv.email.toLowerCase()) return <main style={box}><h1>Different account</h1><p>This invitation is for another email address. Sign out and sign in with the invited account, or ask for an invitation to the email on this account.</p></main>;
  return (
    <main style={box}>
      <h1>Join the Tokunbo Central admin team</h1>
      {err && <p role="alert">That didn&apos;t work: the invitation may have just expired or been revoked.</p>}
      <p>You&apos;ve been invited as <b>{PRESETS[inv.preset]?.label ?? inv.preset}</b>. Accepting adds this role to your existing account; nothing else about your account changes.</p>
      <form action={acceptInvite}><input type="hidden" name="t" value={t} /><button type="submit">Accept invitation</button></form>
    </main>
  );
}
