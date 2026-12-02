import type { Metadata } from "next";
import { PAGE_SEO } from "@/lib/seo";
import DirectoryHub, { HUBS, type HubParams } from "@/components/DirectoryHub";

export const metadata: Metadata = {
  title: { absolute: PAGE_SEO.business[0] },
  description: PAGE_SEO.business[1],
  alternates: { canonical: HUBS.business.path },
  openGraph: { title: PAGE_SEO.business[0], description: PAGE_SEO.business[1], url: HUBS.business.path },
};

export default async function Page({ searchParams }: { searchParams: Promise<HubParams> }) {
  return <DirectoryHub kind="business" params={await searchParams} />;
}
