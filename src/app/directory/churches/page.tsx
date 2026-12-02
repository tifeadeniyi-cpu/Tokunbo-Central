import type { Metadata } from "next";
import DirectoryHub, { HUBS, type HubParams } from "@/components/DirectoryHub";

export const metadata: Metadata = {
  title: HUBS.church.title,
  description: "Find African-led and African diaspora churches near you, from Pentecostal parishes to Orthodox cathedrals.",
  alternates: { canonical: HUBS.church.path },
};

export default async function Page({ searchParams }: { searchParams: Promise<HubParams> }) {
  return <DirectoryHub kind="church" params={await searchParams} />;
}
