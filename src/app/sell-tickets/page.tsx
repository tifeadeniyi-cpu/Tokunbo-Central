import type { Metadata } from "next";
import { headers } from "next/headers";
import { TicketsShell } from "@/components/TicketsShell";
import { sellLanding } from "@/lib/tickets/ui";
import { viewer } from "@/lib/tickets/viewer";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Sell Tickets to Your Event",
  description: "Create your event page in minutes, sell tickets or take free registrations, check people in at the door, and get paid straight into your own Stripe account.",
  alternates: { canonical: "/sell-tickets/" },
};

export default async function SellTicketsPage() {
  const u = await viewer(await headers());
  return <TicketsShell html={sellLanding(u)} />;
}
