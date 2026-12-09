import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { auth } from "@/lib/auth";
import { profileBySlug } from "@/lib/artists/data";
import { bookPageHtml } from "@/lib/artists/render";
import { TCAB_CSS, TCAB_JS } from "@/lib/artists/assets";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const p = await profileBySlug((await params).slug);
  return p ? { title: `Book ${p.name}`, alternates: { canonical: `/artists/${p.slug}/book/` }, robots: { index: false } } : {};
}

export default async function BookPage({ params }: { params: Promise<{ slug: string }> }) {
  const p = await profileBySlug((await params).slug);
  if (!p) notFound();
  const s = await auth.api.getSession({ headers: await headers() }).catch(() => null);
  const html = await bookPageHtml(p, s ? { name: s.user.name, email: s.user.email } : null);
  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: TCAB_CSS }} />
      <div dangerouslySetInnerHTML={{ __html: html }} />
      <script dangerouslySetInnerHTML={{ __html: TCAB_JS }} />
    </>
  );
}
