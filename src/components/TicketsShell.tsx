import Script from "next/script";
import { PageScript } from "@/components/PageScript";
import { TCTU_CSS, TCTU_JS, TCTV_CSS, TCTV_JS } from "@/lib/tickets/assets";
import { tctxJs } from "@/lib/tickets/ui";

// The new site's base styles colour paragraphs; the WordPress theme didn't, so the hero text on dark green needs its colour back.
const FIX = `.tctv-hero p,.tctu-hero p{color:inherit}`;

/** Wraps a ticketing page's HTML with the WordPress ticket styles and scripts (snippets 181 and 185). */
export function TicketsShell({ html, qr = false, scanner = false }: { html: string; qr?: boolean; scanner?: boolean }) {
  return (
    <>
      <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Great+Vibes&family=Playfair+Display:wght@600;700&display=swap" />
      <style dangerouslySetInnerHTML={{ __html: `${TCTU_CSS}\n${TCTV_CSS}\n${FIX}` }} />
      <div dangerouslySetInnerHTML={{ __html: html }} />
      {qr && <Script src="https://cdnjs.cloudflare.com/ajax/libs/qrcodejs/1.0.0/qrcode.min.js" strategy="afterInteractive" />}
      {scanner && <Script src="https://unpkg.com/html5-qrcode@2.3.8/html5-qrcode.min.js" strategy="afterInteractive" />}
      <PageScript code={`${tctxJs()}\n${TCTU_JS}\n${TCTV_JS}`} />
    </>
  );
}
