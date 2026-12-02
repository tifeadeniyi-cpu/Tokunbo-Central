import type { Metadata } from "next";
import DirectoryHub, { HUBS, type HubParams } from "@/components/DirectoryHub";

export const metadata: Metadata = {
  title: HUBS.business.title,
  description: "Find African-owned and community-loved businesses and services, wherever you are.",
  alternates: { canonical: HUBS.business.path },
};

export default async function Page({ searchParams }: { searchParams: Promise<HubParams> }) {
  return <DirectoryHub kind="business" params={await searchParams} />;
}
