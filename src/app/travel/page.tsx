import type { Metadata } from "next";
import TravelShell from "@/components/TravelShell";
import { hubHtml, travelData } from "@/lib/travel";

export const revalidate = 3600;
export const metadata: Metadata = {
  title: { absolute: "Travel to Africa: Cheap Flights, Visas and Passports | Tokunbo Central" },
  description: "Find cheap flights to Lagos, Accra, Nairobi, Johannesburg and more from the UK, US, Canada and Australia, plus the best time to travel, visa rules and passport guides.",
  alternates: { canonical: "/travel/" },
};

export default async function Travel() {
  return <TravelShell html={hubHtml(await travelData())} />;
}
