import type { Metadata } from "next";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { resourcesHtml } from "@/lib/resources";
import { RES_CSS, RES_FONTS, RES_JS } from "@/lib/resources-assets";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: { absolute: "Resources for Africans Abroad: Money Transfer, Calling, Banking, Immigration and More – Tokunbo Central" },
  description: "Useful apps, platforms and services for Africans abroad: send money home, call family, bank and build credit, immigration help, travel, education, careers and more.",
  alternates: { canonical: "/resources/" },
};

// Resources page (WordPress page with [tc_resources], snippet 204). Markup, styles and script are WordPress's own.
export default async function Resources({ searchParams }: { searchParams: Promise<{ cat?: string }> }) {
  const sp = await searchParams;
  const s = await auth.api.getSession({ headers: await headers() }).catch(() => null);
  const html = await resourcesHtml(String(sp.cat ?? ""), !!s?.user);
  return (
    <div className="wrap tcrs-wrap">
      <link rel="stylesheet" href={RES_FONTS} />
      <style dangerouslySetInnerHTML={{ __html: RES_CSS }} />
      <div dangerouslySetInnerHTML={{ __html: html }} />
      <script dangerouslySetInnerHTML={{ __html: RES_JS }} />
    </div>
  );
}
