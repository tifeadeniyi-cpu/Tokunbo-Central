import type { Metadata } from "next";
import { headers } from "next/headers";
import { GigsShell } from "@/components/GigsShell";
import { browse } from "@/lib/gigs/ui";
import { viewer } from "@/lib/tickets/viewer";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Gigs – Find Services. Support Our People.",
  description: "Discover, book and pay for trusted services by Africans, for Africans, anywhere in the world: babysitting, cleaning, hair braiding, gele, catering, photography and more.",
  alternates: { canonical: "/gigs/" },
};

export default async function GigsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const p = await searchParams;
  const u = await viewer(await headers());
  return <GigsShell html={await browse(u, p, "/gigs/")} />;
}
