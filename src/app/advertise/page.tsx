import type { Metadata } from "next";
import { SiteForm } from "@/components/SiteForm";
import { PageScript } from "@/components/PageScript";
import { getSiteForm } from "@/lib/site-forms";
import { payReady } from "@/lib/pay";
import { TCPR_CSS, TCPR_HTML, TCPR_JS } from "@/lib/advertise/assets";

// Rendered per request so the booking form (it reads the query string) hydrates with the page, before the page script runs.
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: { absolute: "Promote Your Brand to the African Diaspora | Tokunbo Central" },
  description: "Promote your business, brand, music, event or achievement to the African diaspora: Instagram stories and posts, website banners, email and SMS campaigns. Pick your promotion and pay securely online.",
  alternates: { canonical: "/advertise/" },
  openGraph: { type: "website", url: "/advertise/", title: "Promote Your Brand to the African Diaspora | Tokunbo Central", images: ["/wp-content/uploads/2026/10/tokunbo-ad-hero-owner.jpg"] },
};

const PAID_NOTE = "Card payment isn’t switched on for the new site yet. We save your booking and our team emails you a secure payment link.";

// The "Book & pay" pop-up from the WordPress page (its style and open/close script), holding the rebuilt Forminator form 923.
const MODAL_CSS = `.tc-modal{position:fixed;top:0;right:0;bottom:0;left:0;z-index:100000;display:none}.tc-modal.open{display:block}.tc-modal-backdrop{position:absolute;top:0;right:0;bottom:0;left:0;background:rgba(43,14,26,.62)}.tc-modal-box{position:relative;width:calc(100% - 24px);max-width:720px;margin:3vh auto;max-height:94vh;overflow-y:auto;background:#fff;border-radius:16px;padding:1.6rem 1.4rem 1.2rem;box-shadow:0 20px 60px rgba(0,0,0,.35)}.tc-modal-x{position:absolute;top:.6rem;right:.7rem;width:40px;height:40px;border-radius:50%;border:0;background:#f4ece6;color:#562036;font-size:1.6rem;line-height:1;cursor:pointer}.tc-modal-title{font-family:Georgia,serif;font-size:1.7rem;color:#562036;margin:0 2.5rem .2rem 0}.tc-modal-sub{color:#5E6455;margin:0 0 1rem;font-size:.95rem}html.tc-modal-lock,html.tc-modal-lock body{overflow:hidden}.tc-paynote{background:#FFF9EE;border-left:4px solid #E8C48A;border-radius:8px;padding:.8rem 1rem;font-size:.9rem}.tc-modal .tcf-sec{color:#562036}`;
const MODAL_JS = `(function(){var m=document.getElementById('tc-book-modal');if(!m)return;function op(e){if(e)e.preventDefault();m.classList.add('open');m.setAttribute('aria-hidden','false');document.documentElement.classList.add('tc-modal-lock');var x=m.querySelector('.tc-modal-x');if(x)x.focus();}function cl(){m.classList.remove('open');m.setAttribute('aria-hidden','true');document.documentElement.classList.remove('tc-modal-lock');}document.addEventListener('click',function(e){var a=e.target.closest('a[href="#book"]');if(a){op(e);return;}if(e.target.closest('[data-close]')){cl();}});document.addEventListener('keydown',function(e){if(e.key==='Escape'){cl();}});if(location.hash==='#book'||/[?&](sent|ferr)=923\\b/.test(location.search)){op();}})();`;

export default function AdvertisePage() {
  const def = getSiteForm("923")!;
  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: TCPR_CSS + MODAL_CSS }} />
      <div dangerouslySetInnerHTML={{ __html: TCPR_HTML }} />
      <div id="tc-book-modal" className="tc-modal" aria-hidden="true" role="dialog" aria-modal="true" aria-labelledby="tc-book-title">
        <div className="tc-modal-backdrop" data-close="" />
        <div className="tc-modal-box">
          <button type="button" className="tc-modal-x" data-close="" aria-label="Close">&times;</button>
          <p className="tc-modal-title" id="tc-book-title">Book &amp; pay</p>
          <p className="tc-modal-sub">3 quick steps: choose your promotion, share your details and content, then pay securely.</p>
          <SiteForm def={def} paidNote={payReady() ? undefined : PAID_NOTE} />
          <p className="tc-paynote"><strong>Questions or a custom package?</strong> Email <a href="mailto:info@tokunbocentral.com">info@tokunbocentral.com</a>. If we cannot run your promotion after review, we refund you in full.</p>
        </div>
      </div>
      <PageScript code={MODAL_JS + TCPR_JS} />
    </>
  );
}
