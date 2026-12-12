import type { Metadata } from "next";
import { ICOUNT_CSS, ICOUNT_FOOT, ICOUNT_HTML, ICOUNT_JS } from "@/lib/icount-assets";

export const metadata: Metadata = {
  title: "iCount: The Global African Diaspora Count",
  description: "Count yourself in: a voluntary, anonymous count of Africans living abroad. No name, no ID, just where you live.",
  alternates: { canonical: "/i-count/" },
};

// iCount (WordPress page 972). Content, layout, styles and scripts are WordPress's own (see icount-assets.ts).
export default function ICount() {
  const foot = ICOUNT_FOOT.replace(/"__GKEY__"/g, JSON.stringify(process.env.GOOGLE_MAPS_BROWSER_KEY ?? ""));
  return (
    <div className="tcic-wrap">
      {/* The site's 18px icon class (.ic) shares iCount's section class name; undo it inside iCount. */}
      <style dangerouslySetInnerHTML={{ __html: ICOUNT_CSS.replace(/body\.tcic-on/g, ".tcic-wrap") + ".tcic-wrap .ic{width:auto;height:auto}" }} />
      <div className="entry-content" dangerouslySetInnerHTML={{ __html: ICOUNT_HTML }} />
      <script dangerouslySetInnerHTML={{ __html: ICOUNT_JS }} />
      <div dangerouslySetInnerHTML={{ __html: foot }} />
    </div>
  );
}
