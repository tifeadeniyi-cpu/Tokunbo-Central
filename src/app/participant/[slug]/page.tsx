import { TCIR_CSS } from "@/lib/account/nudge-assets";
import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { auth } from "@/lib/auth";
import { personBySlug, profileHtml, isFollowing } from "@/lib/members/profile";
import { TCPF_CSS, TCPF_JS, TCFL_CSS, TCFL_JS } from "@/lib/members/profile-assets";
import { TCML_CSS } from "@/lib/members/settings-assets";
import { strip } from "@/lib/write/core";
import { profileWithGigs } from "@/lib/gigs/dash";
import { viewer as gigViewer } from "@/lib/tickets/viewer";
import { TCGP_CSS, TCGS_CSS, TCGX_CSS, TCGX_JS, TCGR_CSS, TCGB_CSS } from "@/lib/gigs/assets";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const p = await personBySlug(decodeURIComponent((await params).slug));
  if (!p) return { title: "Member not found", robots: { index: false } };
  const desc = strip(p.headline || p.bio).slice(0, 160) || `${p.name} is a member of the Tokunbo Central community.`;
  return { title: `${p.name} (@${p.slug})`, description: desc, alternates: { canonical: `/participant/${encodeURIComponent(p.slug)}/` }, openGraph: { type: "profile", title: p.name, description: desc } };
}

export default async function ProfilePage({ params }: { params: Promise<{ slug: string }> }) {
  const p = await personBySlug(decodeURIComponent((await params).slug));
  if (!p) notFound();
  const s = await auth.api.getSession({ headers: await headers() }).catch(() => null);
  const viewer = s?.user.id ?? null;
  const h = await headers();
  const html = await profileWithGigs(await profileHtml(p, viewer, await isFollowing(viewer, p.id)), p.id, await gigViewer(h));
  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: `${TCPF_CSS}\n${TCFL_CSS}\n${TCML_CSS}\n${TCIR_CSS}\n${TCGP_CSS}\n${TCGS_CSS}\n${TCGX_CSS}\n${TCGR_CSS}\n${TCGB_CSS}` }} />
      <div dangerouslySetInnerHTML={{ __html: html }} />
      <script dangerouslySetInnerHTML={{ __html: `${TCPF_JS}\n${TCFL_JS}\n${TCGX_JS}` }} />
    </>
  );
}
