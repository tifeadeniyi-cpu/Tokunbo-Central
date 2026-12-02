import type { Metadata } from "next";
import { PAGE_SEO } from "@/lib/seo";
import DirectoryHub, { HUBS, type HubParams } from "@/components/DirectoryHub";

export const metadata: Metadata = {
  title: { absolute: PAGE_SEO.church[0] },
  description: PAGE_SEO.church[1],
  alternates: { canonical: HUBS.church.path },
  openGraph: { title: PAGE_SEO.church[0], description: PAGE_SEO.church[1], url: HUBS.church.path },
};

export default async function Page({ searchParams }: { searchParams: Promise<HubParams> }) {
  return <DirectoryHub kind="church" params={await searchParams} />;
}
