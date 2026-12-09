import type { Metadata } from "next";
import { headers } from "next/headers";
import { GigsShell } from "@/components/GigsShell";
import { dashboard } from "@/lib/gigs/dash";
import { viewer } from "@/lib/tickets/viewer";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "My Gigs", robots: { index: false }, alternates: { canonical: "/gigs/manage/" } };

export default async function ManageGigsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const p = await searchParams;
  const u = await viewer(await headers());
  const html = await dashboard(u, p);
  const wizard = html.includes('id="tcgw"');
  return <GigsShell html={html} wrap={!wizard} wizard={wizard} />;
}
