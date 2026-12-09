import type { Metadata } from "next";
import { headers } from "next/headers";
import { TicketsShell } from "@/components/TicketsShell";
import { myTickets } from "@/lib/tickets/ui";
import { viewer } from "@/lib/tickets/viewer";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "My Tickets", robots: { index: false, follow: false }, alternates: { canonical: "/my-tickets/" } };

export default async function MyTicketsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const qs = Object.fromEntries(Object.entries(sp).map(([k, v]) => [k, Array.isArray(v) ? v[0] : v]));
  const u = await viewer(await headers());
  return <TicketsShell html={await myTickets(u, qs)} qr={Boolean(qs.o)} />;
}
