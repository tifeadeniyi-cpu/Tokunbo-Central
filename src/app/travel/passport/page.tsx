import type { Metadata } from "next";
import TravelShell from "@/components/TravelShell";
import { passportHtml, travelData } from "@/lib/travel";

export const revalidate = 3600;
export const metadata: Metadata = {
  title: { absolute: "Renew Your African Passport Abroad: Embassies and Official Portals – Tokunbo Central" },
  alternates: { canonical: "/travel/passport/" },
};

// WordPress picks the dialog's starting country tab from a signed-in member's country; this cached page uses the US
// default, and the script lets visitors switch.
export default async function Passport() {
  return <TravelShell html={passportHtml(await travelData(), "US")} />;
}
