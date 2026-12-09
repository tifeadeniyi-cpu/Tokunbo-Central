import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound, permanentRedirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { desc, profileBySlug } from "@/lib/artists/data";
import { singleHtml } from "@/lib/artists/render";
import { TCAP_CSS, TCAP_JS } from "@/lib/artists/assets";

export const dynamic = "force-dynamic";
// WordPress artist posts whose address differs from the profile's.
const SLUG_ALIAS: Record<string, string> = { "tolulope-bdaniel": "tolulope-b-daniel", "blessing-offor-2": "blessing-offor" };

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const p = await profileBySlug((await params).slug);
  if (!p) return {};
  return { title: `${p.name}`, description: desc(p), alternates: { canonical: `/artists/${p.slug}/` }, openGraph: { title: p.name, description: desc(p), images: p.img ? [p.img] : [] } };
}

export default async function ArtistPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const p = await profileBySlug(slug);
  if (!p) {
    if (SLUG_ALIAS[slug]) permanentRedirect(`/artists/${SLUG_ALIAS[slug]}/`);
    notFound();
  }
  const s = await auth.api.getSession({ headers: await headers() }).catch(() => null);
  const html = await singleHtml(p, s ? { name: s.user.name, email: s.user.email } : null);
  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: TCAP_CSS }} />
      <div dangerouslySetInnerHTML={{ __html: html }} />
      <script dangerouslySetInnerHTML={{ __html: TCAP_JS }} />
    </>
  );
}
