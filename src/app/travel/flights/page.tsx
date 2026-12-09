import type { Metadata } from "next";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { flightsHtml } from "@/lib/flights";
import { FLY_CSS, FLY_FONTS, FLY_JS } from "@/lib/flights-assets";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: { absolute: "Cheap Flights to Africa: Compare Fares | Tokunbo Central" },
  description: "Flights to Africa from your nearest airport, the best time to visit major African cities, and travel tips for trips home.",
  alternates: { canonical: "/travel/flights/" },
};

// Flights (WordPress page with [tc_travel], snippet 213). Markup, styles and script are WordPress's own.
export default async function Flights() {
  const s = await auth.api.getSession({ headers: await headers() }).catch(() => null);
  return (
    <div className="wrap tcfly-wrap">
      <link rel="stylesheet" href={FLY_FONTS} />
      <style dangerouslySetInnerHTML={{ __html: FLY_CSS }} />
      <div dangerouslySetInnerHTML={{ __html: flightsHtml(!!s?.user) }} />
      <script dangerouslySetInnerHTML={{ __html: FLY_JS }} />
    </div>
  );
}
