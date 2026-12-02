import { footerCols, legalLinks, LOGO, FOOTER_ART } from "@/lib/menu";

const Arrow = () => (
  <svg className="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
);

export function SiteFooter() {
  return (
    <footer className="tcft" role="contentinfo">
      <section className="tcft-band" aria-label="Stay connected">
        <div className="tcft-bandin">
          <div>
            <p className="tcft-eyebrow">Stay connected</p>
            <h2 className="tcft-h">Get the Latest from Tokunbo Central</h2>
            <p className="tcft-sub">Stories, opportunities, events and resources, straight to your inbox.</p>
          </div>
          {/* Newsletter sign-up still posts to WordPress until subscribers move over. */}
          <a className="tcft-btn" href="/#subscribe">Subscribe <Arrow /></a>
          <div className="tcft-join">
            <h3>Join Our Community</h3>
            <p>Be part of a global community of Africans informing, connecting and creating opportunities.</p>
            <a className="tcft-btn light" href="/sign-in/">Join Now <Arrow /></a>
          </div>
        </div>
      </section>
      <section className="tcft-main">
        <div className="tcft-mainin">
          <div className="tcft-brand">
            <a href="/">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={LOGO} width={480} height={205} alt="Tokunbo Central: African Roots. Global Living. The Best of Both Worlds." loading="lazy" />
            </a>
            <p>Tokunbo Central is a global media, community, and resource platform for Africans in the diaspora. We inform, connect, inspire and empower our people, bridging cultures and creating opportunities worldwide.</p>
            <ul className="tcft-soc">
              <li><a href="https://www.instagram.com/tokunbo_central" target="_blank" rel="noopener me">Instagram</a></li>
              <li><a href="https://www.tiktok.com/@tokunbocentral" target="_blank" rel="noopener me">TikTok</a></li>
              <li><a href="https://www.facebook.com/tokunbocentral" target="_blank" rel="noopener me">Facebook</a></li>
            </ul>
          </div>
          <nav className="tcft-cols" aria-label="Footer">
            {footerCols.map((col) => (
              <div key={col.title}>
                <h3>{col.title}</h3>
                <ul>{col.links.map(([l, h]) => <li key={h + l}><a href={h}>{l}</a></li>)}</ul>
              </div>
            ))}
          </nav>
          <div className="tcft-art">
            <p className="tcft-eyebrow">Get involved</p>
            <p className="tcft-ctah">Be part of the story</p>
            <div className="tcft-chips">
              <a href="/share-your-story/">Share Your Story</a>
              <a href="/list-your-business/">List Your Business</a>
              <a href="/i-count/">Take the iCount</a>
            </div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={FOOTER_ART} width={640} height={317} alt="Smiling members of the global African community beside a map of Africa." loading="lazy" />
          </div>
        </div>
      </section>
      <section className="tcft-bar">
        <div className="tcft-barin">
          <div>
            <p>&copy; {new Date().getFullYear()} Tokunbo Central. All rights reserved.</p>
            <p className="tcft-tag">African Roots. Global Living. The Best of Both Worlds.</p>
          </div>
          <ul>{legalLinks.map(([l, h]) => <li key={h}><a href={h}>{l}</a></li>)}</ul>
          <a href="#">Back to Top</a>
        </div>
      </section>
    </footer>
  );
}
