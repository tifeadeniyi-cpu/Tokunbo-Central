import type { Metadata } from "next";
import { headers } from "next/headers";
import { TicketsShell } from "@/components/TicketsShell";
import { organizerDashboard } from "@/lib/tickets/ui";
import { viewer } from "@/lib/tickets/viewer";

export const dynamic = "force-dynamic";
export const maxDuration = 30;
export const metadata: Metadata = { title: "Organiser Dashboard", robots: { index: false, follow: false }, alternates: { canonical: "/organizer-dashboard/" } };

export default async function OrganizerDashboardPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const qs = Object.fromEntries(Object.entries(sp).map(([k, v]) => [k, Array.isArray(v) ? v[0] : v]));
  const u = await viewer(await headers());
  return <TicketsShell html={await organizerDashboard(u, qs)} scanner={qs.view === "checkin"} />;
}
