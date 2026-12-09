import type { Metadata } from "next";
import { Arrow, FxBox, NewsletterForm, Svg } from "@/components/HomeWidgets";
import { PosterRail } from "@/components/MediaWidgets";
import { readFeed, type Movies } from "@/lib/feeds/media";
import { topicPath } from "@/lib/forum";
import { PAGE_SEO } from "@/lib/seo";
import { homeHtml } from "@/lib/article/dz";
import { TCDZ_CSS, TCDZ_JS } from "@/lib/article/assets";
import {
  homeConvos, homeFx, homeMarkets, homeMusic, homePosts, homeTiles, homeTopics, pillClass, shortNum, siteCss, trimWords, up, type HomePost, type Tile,
} from "@/lib/home";

// The home page, ported from the WordPress snippet "TC: Home page layout" (v3). Same markup and class names; the
// stylesheet is the snippet's own, copied into site_css (db/095). Refreshes every 10 minutes.
export const revalidate = 600;
export const metadata: Metadata = {
  title: { absolute: PAGE_SEO.home[0] },
  description: PAGE_SEO.home[1],
  alternates: { canonical: "/" },
};

const I = {
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>',
  shop: '<path d="M3 9l1.5-5h15L21 9M3 9h18v11H3zM9 20v-6h6v6"/>',
  jobs: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 13h18"/>',
  cal: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  chat: '<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/>',
  play: '<circle cx="12" cy="12" r="9"/><path d="M10 8.5v7l5.5-3.5z" fill="currentColor" stroke="none"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
  check: '<path d="m5 12 4 4 10-10"/>',
};

const Head = ({ title, href, label }: { title: string; href: string; label: string }) => (
  <div className="tchp-hd"><h2>{title}</h2><a href={href}>{label} <Arrow /></a></div>
);
const Pill = ({ p }: { p: HomePost }) => <span className={`tchp-pill ${pillClass(p.catSlug)}`}>{p.cat}</span>;
const when = (p: HomePost) => `${p.date} · ${p.mins} min read`;
const Stats = ({ tiles, className }: { tiles: Tile[]; className: string }) =>
  tiles.length ? <div className={className}>{tiles.map((t) => <span key={t.key} title={t.src}><b>{shortNum(t.n)}</b>{t.label}</span>)}</div> : null;

function Hero({ tiles }: { tiles: Tile[] }) {
  const col: [string, string][] = [["tokunbo-story-london.jpg", "Life abroad"], ["tokunbo-events-gele.jpg", "Culture"], ["tokunbo-story-lagos.jpg", "Home"], ["tokunbo-artists-hero.jpg", "Music"]];
  return (
    <section className="tchp-hx">
      <div className="tchp-hxl">
        <h1 className="tchp-h1x">Rooted in Africa, <span>Thriving</span> Globally.</h1>
        <p className="tchp-sub">News. Culture. Opportunities. Community.</p>
        <p className="tchp-lead">Stories, guides and gist for Africans abroad, plus the directory, jobs and events that help you build a good life wherever you are.</p>
        <div className="tchp-ctas"><a className="tchp-btn" href="/stories/">Explore Stories <Arrow /></a><a className="tchp-btn ghost" href="/community/">Join the Community</a></div>
        <Stats tiles={tiles} className="tchp-hst" />
      </div>
      <div className="tchp-hxm" style={{ backgroundImage: `url(${up("tokunbo-home-hero.jpg")})` }} role="img" aria-label="Woman smiling in the city">
        <p className="tchp-ribbon" aria-hidden="true">Where Africans<br />Abroad Connect</p>
      </div>
      <div className="tchp-hxc">
        {col.map(([f, l]) => <span key={f} style={{ backgroundImage: `url(${up(f)})` }} role="img" aria-label={l} />)}
        <p className="tchp-hxn">People. Culture. Opportunities. <b>A Stronger Community.</b></p>
      </div>
    </section>
  );
}

function Featured({ top, latest }: { top: HomePost[]; latest: HomePost[] }) {
  const [b, ...rest] = top;
  if (!b) return null;
  return (
    <section className="tchp-ft">
      <Head title="Featured This Week" href="/stories/" label="View all stories" />
      <div className="tchp-ftg">
        <a className="tchp-big" href={b.path} style={{ backgroundImage: `url(${b.cover})` }}>
          <div><Pill p={b} /><h3>{b.title}</h3>{b.excerpt && <p>{trimWords(b.excerpt, 22)}</p>}<small>Tokunbo Central · {when(b)}</small></div>
        </a>
        <div className="tchp-side3">
          {rest.map((p) => (
            <a key={p.id} className="tchp-row" href={p.path}><span className="tchp-ri" style={{ backgroundImage: `url(${p.cover})` }} /><div><Pill p={p} /><b>{p.title}</b><small>{when(p)}</small></div></a>
          ))}
        </div>
      </div>
      <div className="tchp-ftt">
        {latest.map((p) => (
          <a key={p.id} className="tchp-tile" href={p.path} style={{ backgroundImage: `url(${p.cover})` }}><div><Pill p={p} /><b>{p.title}</b><small>{when(p)}</small></div></a>
        ))}
      </div>
    </section>
  );
}

function Stocks({ stocks }: { stocks: { s: string; n: string; p: number; c: number }[] }) {
  return (
    <div className="tchp-box tchp-mk">
      <div className="tchp-bh"><h2>Trending Stocks</h2></div>
      <div className="tchp-tabs one"><button type="button" className="on">U.S. Market</button></div>
      <ul>
        {stocks.slice(0, 5).map((x) => {
          const upd = x.c >= 0;
          return (
            <li key={x.s}><span className="tchp-tk">{x.s.slice(0, 1)}</span><span className="tchp-tn"><b>{x.s}</b><em>{x.n}</em></span>
              <span className="tchp-px">${x.p.toFixed(2)}<i className={upd ? "up" : "dn"}>{upd ? "▲ +" : "▼ "}{x.c.toFixed(2)}%</i></span></li>
          );
        })}
      </ul>
      <p className="tchp-fxu">Most-watched US stocks today. Prices may be delayed. Not investment advice.</p>
    </div>
  );
}

function Convos({ rows }: { rows: Awaited<ReturnType<typeof homeConvos>> }) {
  return (
    <div className="tchp-box tchp-cv">
      <div className="tchp-bh"><h2><Svg className="tchp-svg fire" d='<path d="M12 3c1 3 5 5 5 10a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-4-1-6 1-9z"/>' />Trending Conversations</h2></div>
      <ol>
        {!rows.length && <li className="tchp-empty">No conversations yet.</li>}
        {rows.map((t, n) => (
          <li key={t.id}><b>{n + 1}</b><div><a href={topicPath(t)}>{trimWords(t.title, 11)}</a><span><Svg d={I.chat} />{t.replies} {t.replies === 1 ? "reply" : "replies"}</span></div></li>
        ))}
      </ol>
      <a className="tchp-more" href="/community/">Join the conversation <Arrow /></a>
    </div>
  );
}

const HUBS: [string, string, string[], string, string, string, string][] = [
  ["Business Directory", "Find and support African-owned businesses near you or online.", ["Restaurants & Caterers", "Beauty & Hair", "Legal & Immigration", "Grocery Stores", "And many more…"], "/directory/", "Search Directory", "tokunbo-ad-hero-owner.jpg", I.shop],
  ["Jobs & Opportunities", "Find jobs, post opportunities and grow your career.", ["Full-time & Part-time", "Remote Opportunities", "Internships", "Resume Builder", "And more…"], "/community/jobs/", "Explore Jobs", "tokunbo-home-jobs.jpg", I.jobs],
  ["Events", "Discover events, owambes, conferences and more.", ["Cultural Events", "Conferences & Meetups", "Music & Entertainment", "Worship & Community", "And more…"], "/events/", "Browse Events", "tokunbo-home-events.jpg", I.cal],
];

const CTA4: [string, string, string, string, string][] = [
  ["iCount", "Be counted. A voluntary census for Africans abroad.", "/i-count/", "Join iCount", I.globe],
  ["Promote With Us", "Put your business, music, event or brand in front of the diaspora.", "/advertise/", "View options", '<path d="M3 11v2a1 1 0 0 0 1 1h2l5 4V6L6 10H4a1 1 0 0 0-1 1zM15 9a3 3 0 0 1 0 6M18 6a7 7 0 0 1 0 12"/>'],
  ["Submit Your Story", "Your japa journey, your wahala, your win. Tell it here.", "/share-your-story/", "Share your story", '<path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>'],
];

const ICF: [string, string][] = [
  ["People", '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-7 8-7s8 3 8 7"/>'],
  ["Communities", '<circle cx="8" cy="9" r="3"/><circle cx="16" cy="9" r="3"/><path d="M2 20c0-3 3-5 6-5s6 2 6 5M10 20c0-3 3-5 6-5s6 2 6 5"/>'],
  ["Opportunities", '<path d="M12 21s-7-4.5-7-11a7 7 0 0 1 14 0c0 6.5-7 11-7 11z"/><path d="m9 10 2 2 4-4"/>'],
  ["Greater Impact", '<rect x="4" y="7" width="16" height="13" rx="2"/><path d="M8 7V4h8v3M9 13h6"/>'],
];

const safe = <T,>(p: Promise<T>, fallback: T) => p.catch(() => fallback);

type Poster = { t: string; img: string; u: string; k: string; b: string; l: string };
/** Trending Movies rail (tchp_movies): Netflix and cinema titles for Nigeria, South Africa and Ghana, then Coming Soon. */
function posters(mv: Movies | null): Poster[] {
  if (!mv) return [];
  const out: Poster[] = [], seen = new Set<string>();
  for (const [slug, code] of [["nigeria", "NG"], ["south-africa", "ZA"], ["ghana", "GH"]] as const) {
    const m = mv.m[slug];
    if (!m) continue;
    for (const x of m.nf?.items ?? []) { const k = x.t.toLowerCase(); if (seen.has(k) || !x.img) continue; seen.add(k); out.push({ t: x.t, img: x.img, u: `https://www.netflix.com/title/${x.id}`, k: "nf", b: `Trending on Netflix ${code}`, l: "On Netflix" }); }
    for (const x of m.cin ?? []) { const k = x.t.toLowerCase(); if (seen.has(k) || !x.img) continue; seen.add(k); out.push({ t: x.t, img: x.img, u: x.u || "/stories/#tcmd-mv", k: "cin", b: `In cinemas · ${code}`, l: "Now Showing" }); }
  }
  const ccm: Record<string, string> = { Nigeria: "NG", Ghana: "GH", "South Africa": "ZA" };
  const soon = (mv.soon ?? []).filter((x) => x.img).map((x) => {
    const codes = x.mk.split(" & ").map((n) => ccm[n]).filter(Boolean);
    const when = x.rd ? `Opens ${new Date(x.rd * 1000).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" })}` : "Coming soon";
    return { t: x.t, img: x.img, u: x.u, k: "soon", b: when + (codes.length ? ` · ${codes.join(" · ")}` : ""), l: "Coming Soon" };
  });
  return [...out.slice(0, 12), ...soon.slice(0, 8)];
}

export default async function Home() {
  const [css, tiles, posts, convos, fx, markets, music, topics, mv, dz] = await Promise.all([
    safe(siteCss("home"), ""), safe(homeTiles(), []), safe(homePosts(), { top: [], latest: [] }), safe(homeConvos(), []),
    safe(homeFx(), null), safe(homeMarkets(), null), safe(homeMusic(), []), safe(homeTopics(), []),
    safe(readFeed<Movies>("mv"), null), safe(homeHtml(), ""),
  ]);
  const movies = posters(mv);
  const stocks = markets?.stocks ?? [];
  return (
    <div className="tchp-on">
      <style dangerouslySetInnerHTML={{ __html: css }} />
      <div className="tchp tchp3">
        <Hero tiles={tiles} />
        <div className="tchp-wrap1">
          <div className="tchp-dash">
            <div className="tchp-dfx">{fx?.r?.ngn ? <FxBox r={fx.r} p={fx.p} date={fx.date} /> : null}</div>
            <div className="tchp-dmk">{stocks.length ? <Stocks stocks={stocks} /> : null}</div>
            <div className="tchp-dcv">
              <Convos rows={convos} />
              <a className="tchp-ask" href="/community/"><Svg d={`${I.chat}<path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .8-1 1.5M12 16h.01"/>`} /><span><b>Have a question?</b>Ask Africans abroad who have been there.</span></a>
            </div>
            <div className="tchp-dft"><Featured top={posts.top} latest={posts.latest} /></div>
          </div>

          {dz ? <>
            <style dangerouslySetInnerHTML={{ __html: TCDZ_CSS }} />
            <div dangerouslySetInnerHTML={{ __html: dz }} />
            <script dangerouslySetInnerHTML={{ __html: `window.TCDZ=${JSON.stringify({ ajax: "/api/dz/", nonce: "", in: false, signin: "/sign-in/?redirect_to=%2F" })};${TCDZ_JS}` }} />
          </> : null}

          <section className="tchp-hubs">
            {HUBS.map(([t, d, items, href, label, img, icon]) => (
              <div key={t} className="tchp-hub" style={{ ["--hi" as string]: `url(${up(img)})` }}>
                <div className="tchp-hubt"><span className="tchp-hi"><Svg d={icon} /></span><div><h3>{t}</h3><p>{d}</p></div></div>
                <ul>{items.map((x) => <li key={x}><Svg d={I.check} />{x}</li>)}</ul>
                <a className="tchp-btn sm" href={href}>{label} <Arrow /></a>
                <span className="tchp-hubi" aria-hidden="true" />
              </div>
            ))}
          </section>

          {(music.length > 0 || movies.length > 0) && (
            <section className="tchp-mm">
              {music.length > 0 && <div className="tchp-mu">
                <Head title="New Music Highlights" href="/music/" label="View all music" />
                <div className="tchp-mug">
                  {music.map((m) => (
                    <div key={m.name} className="tchp-mc">
                      <span className="tchp-mi" style={{ backgroundImage: `url(${m.img})` }} />
                      <div><b>{m.name}</b><span>{m.title}{m.soon ? ` · Out ${m.out}` : ""}</span>
                        <a className="tchp-listen" href={m.href} target="_blank" rel="noopener"><Svg d={I.play} />{m.soon ? "Follow" : "Listen Now"}</a></div>
                    </div>
                  ))}
                  <div className="tchp-mc more">
                    <span className="tchp-mi" style={{ backgroundImage: `url(${up("tokunbo-home-call.jpg")})` }} />
                    <div><b>Latest Releases</b><span>Gospel. Afrobeats. Soul.</span><a className="tchp-listen" href="/music/"><Svg d={I.play} />Explore All</a></div>
                  </div>
                </div>
              </div>}
              {movies.length > 0 && (
                <div className="tchp-mv">
                  <Head title="Trending Movies" href="/stories/#tcmd-mv" label="View all movies" />
                  <PosterRail>
                    {movies.map((x) => (
                      <a key={x.k + x.t} className={`tchp-poster ${x.k}`} data-k={x.k} href={x.u} target="_blank" rel="noopener" style={{ backgroundImage: `url(${x.img})` }}>
                        <em>{x.b}</em><span><b>{x.t}</b><small>{x.l}</small></span>
                      </a>
                    ))}
                  </PosterRail>
                </div>
              )}
            </section>
          )}

          <section className="tchp-icsec">
            <div className="tchp-ic" style={{ ["--hi" as string]: `url(${up("tokunbo-home-icount.jpg")})` }}>
              <div className="tchp-icin">
                <h2><Svg className="tchp-svg globe" d={I.globe} />iCount</h2>
                <p className="tchp-ict">Be Counted. <span>Build a Stronger Future.</span></p>
                <p>A voluntary census for Africans abroad. Help us understand, represent and support our community.</p>
                <a className="tchp-btn" href="/i-count/">Join iCount <Arrow /></a>
              </div>
              <div className="tchp-icf">{ICF.map(([l, d]) => <span key={l}><Svg d={d} />{l}</span>)}</div>
            </div>
          </section>
        </div>

        <section className="tchp-c4" id="subscribe">
          <div className="tchp-c4in">
            {CTA4.map(([t, d, href, label, icon]) => (
              <div key={t} className="tchp-c4c"><span className="tchp-c4i"><Svg d={icon} /></span><div><h3>{t}</h3><p>{d}</p><a href={href}>{label} <Arrow /></a></div></div>
            ))}
            <div className="tchp-c4c nl"><span className="tchp-c4i"><Svg d={I.mail} /></span><div><h3>Join Our Newsletter</h3><p>The best stories and opportunities, once a week.</p><NewsletterForm /></div></div>
          </div>
        </section>

        {topics.length > 0 && (
          <div className="tchp-wrap1">
            <section className="tchp-tp">
              <Head title="Explore by Topic" href="/stories/" label="All stories" />
              <div className="tchp-tpg">
                {topics.map((x) => <a key={x.href} href={x.href} style={{ backgroundImage: `url(${x.img})` }}><span><b>{x.label}</b><small>{x.n} {x.n === 1 ? "story" : "stories"}</small></span></a>)}
              </div>
            </section>
          </div>
        )}
      </div>
    </div>
  );
}
