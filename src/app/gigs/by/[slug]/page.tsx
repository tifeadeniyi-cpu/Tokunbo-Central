import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { GigsShell } from "@/components/GigsShell";
import { sellerHtml } from "@/lib/gigs/dash";
import { sellerPage, uidBySlug, nameOf } from "@/lib/gigs/core";
import { viewer } from "@/lib/tickets/viewer";

export const dynamic = "force-dynamic";
type P = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { slug } = await params;
  const uid = await uidBySlug(decodeURIComponent(slug));
  if (!uid) return { title: "Gigs" };
  const s = await sellerPage(uid);
  return { title: `${s.name || (await nameOf(uid))} – Gigs`, alternates: { canonical: `/gigs/by/${slug}/` } };
}

export default async function SellerGigsPage({ params }: P) {
  const { slug } = await params;
  const uid = await uidBySlug(decodeURIComponent(slug));
  if (!uid) notFound();
  const html = await sellerHtml(uid, await viewer(await headers()));
  if (!html) notFound();
  return <GigsShell html={html} />;
}
