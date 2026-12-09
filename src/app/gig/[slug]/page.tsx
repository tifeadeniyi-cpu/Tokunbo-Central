import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { GigsShell } from "@/components/GigsShell";
import { single, trimWords } from "@/lib/gigs/ui";
import { gigBySlug, bookingReturn, gigUrl } from "@/lib/gigs/core";
import { viewer } from "@/lib/tickets/viewer";

export const dynamic = "force-dynamic";
type P = { params: Promise<{ slug: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };
const s1 = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] ?? "" : v ?? "");

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { slug } = await params;
  const g = await gigBySlug(decodeURIComponent(slug));
  if (!g || !["published", "paused"].includes(g.publication)) return { title: "Gig not found" };
  return { title: `${g.title} – Gigs`, description: g.meta.short || trimWords(g.description, 30), alternates: { canonical: gigUrl(g.slug) }, openGraph: g.cover ? { images: [g.cover] } : undefined };
}

export default async function GigPage({ params, searchParams }: P) {
  const { slug } = await params;
  const p = await searchParams;
  const u = await viewer(await headers());
  const g = await gigBySlug(decodeURIComponent(slug));
  // Published gigs are public; the seller can preview their own draft or hidden gig.
  if (!g || (g.publication !== "published" && g.seller !== u?.id)) notFound();
  const gb = s1(p.gb), oid = Number(s1(p.o)) || 0;
  if (oid && (gb === "done" || gb === "cancel")) await bookingReturn(u?.id ?? null, oid, gb, s1(p.session_id));
  return <GigsShell html={await single(g, u, p)} wrap />;
}
