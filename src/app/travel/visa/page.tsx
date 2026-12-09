import type { Metadata } from "next";
import TravelShell from "@/components/TravelShell";
import { travelData, visaHtml } from "@/lib/travel";

export const revalidate = 3600;
export const metadata: Metadata = {
  title: { absolute: "Visa Requirements for Africa: Nigeria, Ghana, Kenya and More – Tokunbo Central" },
  alternates: { canonical: "/travel/visa/" },
};

export default async function Visa() {
  return <TravelShell html={visaHtml(await travelData())} />;
}
