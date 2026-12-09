import type { Metadata } from "next";
import { fxTodayHtml } from "@/lib/fx-today";
import { FX_CSS, FX_JS } from "@/lib/fx-today-assets";

export const revalidate = 3600;
export const metadata: Metadata = {
  title: "FX Today",
  description: "Track exchange rates, compare trends, and stay informed: daily reference rates for the naira, cedi, shilling, rand and more against the dollar, pound, euro and Canadian dollar, with a converter and trend charts.",
  alternates: { canonical: "/fx-today/" },
};

// FX Today (WordPress page 2696, shortcode tc_fx_today). The markup, styles and browser script are WordPress's own.
export default async function FxToday() {
  const fx = await fxTodayHtml().catch(() => null);
  if (!fx) return <div className="wrap"><p>Exchange rates are temporarily unavailable. Please check back shortly.</p></div>;
  return (
    <div className="wrap fx-wrap">
      <style dangerouslySetInnerHTML={{ __html: FX_CSS }} />
      <div dangerouslySetInnerHTML={{ __html: fx.html }} />
      <script dangerouslySetInnerHTML={{ __html: `window.TCFX=${JSON.stringify(fx.data).replace(/</g, "\\u003c")};` }} />
      <script dangerouslySetInnerHTML={{ __html: FX_JS }} />
    </div>
  );
}
