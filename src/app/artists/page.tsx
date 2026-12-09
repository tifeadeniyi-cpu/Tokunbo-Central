import type { Metadata } from "next";
import { archiveHtml } from "@/lib/artists/render";
import { TCAP_CSS, TCAP_JS } from "@/lib/artists/assets";

export const revalidate = 600;
export const metadata: Metadata = {
  title: "All Artists",
  description: "Discover African and diaspora artists on Tokunbo Central: new music, videos, events and booking requests.",
  alternates: { canonical: "/artists/" },
};

export default async function ArtistsPage() {
  const html = await archiveHtml();
  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: TCAP_CSS }} />
      <div dangerouslySetInnerHTML={{ __html: html }} />
      <script dangerouslySetInnerHTML={{ __html: TCAP_JS }} />
    </>
  );
}
