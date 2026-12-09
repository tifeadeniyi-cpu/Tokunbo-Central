import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { sql } from "@/lib/db";
import { dashboardHtml } from "@/lib/account/dashboard";
import { TCDB_CSS, TCRW_CSS, TCDR_CSS, TCRW_JS } from "@/lib/account/assets";
import { TCGB_CSS, TCGB_JS } from "@/lib/gigs/assets";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "My Account", robots: { index: false, follow: false }, alternates: { canonical: "/my-account/" } };

// Sign out from the sidebar link, the same way the header's account menu does.
const SIGNOUT_JS = `document.addEventListener('click',function(e){var a=e.target.closest('[data-tc-signout]');if(!a)return;e.preventDefault();fetch('/api/auth/sign-out',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}',credentials:'same-origin'}).finally(function(){location.href='/'})});document.body.classList.add('tcdb-on');`;

export default async function MyAccountPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const s = await auth.api.getSession({ headers: await headers() }).catch(() => null);
  if (!s) redirect(`/sign-in/?redirect_to=${encodeURIComponent("/my-account/")}`);
  const u = s.user as { id: string; name: string; email: string; image?: string | null; createdAt: Date | string; wpUserId?: number | null };
  const [p] = (await sql`select slug from member_profiles where user_id = ${u.id}`) as { slug: string }[];
  const sp = await searchParams;
  const q = Object.fromEntries(Object.entries(sp).map(([k, v]) => [k, Array.isArray(v) ? v[0] : v]));
  const html = await dashboardHtml({ id: u.id, name: u.name, email: u.email, image: u.image ?? null, created: new Date(u.createdAt).toISOString(), wpUserId: u.wpUserId ?? null, slug: p?.slug ?? "" }, q);
  return (
    <>
      <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Great+Vibes&family=Playfair+Display:wght@600;700&display=swap" />
      <style dangerouslySetInnerHTML={{ __html: `${TCDB_CSS}\n${TCRW_CSS}\n${TCDR_CSS}\n${TCGB_CSS}` }} />
      <div className="wrap" style={{ maxWidth: 1400 }} dangerouslySetInnerHTML={{ __html: html }} />
      <script dangerouslySetInnerHTML={{ __html: `${TCRW_JS}\n${TCGB_JS}\n${SIGNOUT_JS}` }} />
    </>
  );
}
