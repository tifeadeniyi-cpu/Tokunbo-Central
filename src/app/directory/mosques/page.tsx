import type { Metadata } from "next";
import DirectoryHub, { HUBS, type HubParams } from "@/components/DirectoryHub";

export const metadata: Metadata = {
  title: HUBS.mosque.title,
  description: "Find mosques and Islamic centers serving African Muslims abroad.",
  alternates: { canonical: HUBS.mosque.path },
};

export default async function Page({ searchParams }: { searchParams: Promise<HubParams> }) {
  return <DirectoryHub kind="mosque" params={await searchParams} />;
}
