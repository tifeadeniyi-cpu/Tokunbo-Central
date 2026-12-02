import type { Metadata } from "next";
import { PAGE_SEO } from "@/lib/seo";
import DirectoryHub, { HUBS, type HubParams } from "@/components/DirectoryHub";

export const metadata: Metadata = {
  title: { absolute: PAGE_SEO.mosque[0] },
  description: PAGE_SEO.mosque[1],
  alternates: { canonical: HUBS.mosque.path },
  openGraph: { title: PAGE_SEO.mosque[0], description: PAGE_SEO.mosque[1], url: HUBS.mosque.path },
};

export default async function Page({ searchParams }: { searchParams: Promise<HubParams> }) {
  return <DirectoryHub kind="mosque" params={await searchParams} />;
}
