import { PageScript } from "@/components/PageScript";
import { TCG_CSS, TCGW_CSS, TCGW_JS, TCGP_CSS, TCGP_JS, TCGB_CSS, TCGB_JS, TCGS_CSS, TCGX_CSS, TCGX_JS, TCGU_CSS, TCGU_JS, TCGR_CSS } from "@/lib/gigs/assets";
import { SX_CSS } from "@/lib/gigs/ui";

// The WordPress theme held these pages in a 1240px column and didn't colour hero paragraphs; the new base styles do.
const FIX = `.tcg-wrap{max-width:1240px;margin:16px auto 0;padding:0 16px}.tcgp-hero p,.tcgw-hero p,.tcgu-cover p{color:inherit}`;

/** Wraps a gigs page's HTML with the WordPress gig styles and scripts (snippets 235, 240, 249–254). */
export function GigsShell({ html, wrap = false, wizard = false }: { html: string; wrap?: boolean; wizard?: boolean }) {
  return (
    <>
      <link rel="stylesheet" href={`https://fonts.googleapis.com/css2?family=Playfair+Display:wght@600;700;800${wizard ? "&family=Caveat:wght@600" : ""}&display=swap`} />
      <style dangerouslySetInnerHTML={{ __html: `${TCG_CSS}\n${TCGP_CSS}\n${TCGS_CSS}\n${TCGX_CSS}\n${TCGU_CSS}\n${TCGR_CSS}\n${TCGB_CSS}\n${SX_CSS}\n${wizard ? TCGW_CSS : ""}\n${FIX}` }} />
      <div data-gig-html className={wrap ? "tcg-wrap" : undefined} dangerouslySetInnerHTML={{ __html: html.replace(/<script>/g, '<script type="text/x-gig">') }} />
      <PageScript code={`${runInline}\n${TCGP_JS}\n${TCGX_JS}\n${TCGU_JS}\n${TCGB_JS}\n${wizard ? TCGW_JS : ""}`} />
    </>
  );
}
/** Small scripts inside the HTML (snippets 250–252) are marked inert so the browser doesn't run them while parsing; they run once here, also after client-side navigation. */
const runInline = `[].forEach.call(document.querySelectorAll("[data-gig-html] script[type='text/x-gig']"),function(s){try{new Function(s.textContent)()}catch(e){console.error(e)}});`;
