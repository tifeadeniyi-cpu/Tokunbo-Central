import type { Metadata } from "next";
import { PostGrid, Pager } from "@/components/Cards";
import { MArrow, MSvg, MediaSubscribe, MovieTabs, VideoLightbox, YtTabs } from "@/components/MediaWidgets";
import { listPosts } from "@/lib/content";
import { cachedFeed, seedFromWordPress } from "@/lib/feeds/cache";
import { buildDiasporaFeed } from "@/lib/feeds/simple";
import { buildMusic } from "@/lib/feeds/music";
import { buildFashion } from "@/lib/feeds/fashion";
import { applyFeedOverrides } from "@/lib/feeds/overrides";
import { MV_MARKETS, YT_GROUPS, ago, mvWeek, readFeed, type Movies, type YtVideo } from "@/lib/feeds/media";
import { mediaPosts, type MPost } from "@/lib/media-page";
import { siteCss, up } from "@/lib/home";

// The Media page (blog index, /stories/), ported from the WordPress snippet "TC: Media page layout". Page 1 shows
// the magazine layout above "All Stories"; later pages show the archive only, as on WordPress.
export const revalidate = 600;
export const metadata: Metadata = {
  title: { absolute: "Stories, News & Culture for Africans Abroad | Tokunbo Central" },
  description: "African stories for a global audience: news, people, culture, music, movies and opportunities for Africans in the diaspora.",
  alternates: { canonical: "/stories/" },
};

type News = { title: string; link: string; src: string; img: string; t: number; kind: string };
type MVideo = { id: string; title: string; artist: string; t: number };
type MArtist = { name: string; img: string; links: Record<string, string>; release: { title: string; art: string; apple: string } | null };
type FArticle = { title: string; link: string; img: string; src: string; t: number };

const safe = <T,>(p: Promise<T>, fb: T) => p.catch(() => fb);
const feed = async <T extends object>(key: string, age: number, build: () => Promise<T | null>) => {
  const d = await cachedFeed(key, age, build, () => seedFromWordPress(key));
  return d ? ((await applyFeedOverrides(key, d as Record<string, unknown>)) as T) : null;
};
const trim = (s: string, n: number) => { const w = s.split(/\s+/); return w.length > n ? `${w.slice(0, n).join(" ")}…` : s; };
const meta = (p: MPost) => `${p.date} · ${p.mins} min read`;
const PLAY = '<path d="M8 5l11 7-11 7z"/>';

const BAR: [string, string, string][] = [
  ["All Media", "/stories/", '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>'],
  ["Latest News", "#tcmd-news", '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 8h10M7 12h10M7 16h6"/>'],
  ["Stories", "#tcmd-all", '<path d="M6 2h9l5 5v15H6z"/><path d="M14 2v6h6M9 13h8M9 17h6"/>'],
  ["Spotlight", "/category/spotlight/", '<path d="M12 3l2.6 5.6 6 .7-4.5 4.1 1.2 6-5.3-3-5.3 3 1.2-6L3.4 9.3l6-.7z"/>'],
  ["New Music", "/music/", '<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>'],
  ["Trending Videos", "#tcmd-yt", '<path d="M7 4l13 8-13 8z"/>'],
  ["Movies", "#tcmd-mv", '<rect x="2" y="5" width="20" height="15" rx="2"/><path d="M2 9h20M7 5l2 4M12 5l2 4M17 5l2 4"/>'],
  ["Folktales", "/folktales/", '<path d="M4 5a2 2 0 0 1 2-2h5v16H6a2 2 0 0 0-2 2zM20 5a2 2 0 0 0-2-2h-5v16h5a2 2 0 0 1 2 2z"/>'],
  ["Fashion & Beauty", "/fashion/", '<path d="M12 4a2 2 0 1 1 2 2c-1 0-2 .6-2 2l9 7H3l9-7"/>'],
  ["Food & Recipes", "/category/food/", '<path d="M7 3v8M5 3v5a2 2 0 0 0 4 0V3M7 11v10M17 3c-2 2-2 6 0 8v10"/>'],
  ["Culture & Lifestyle", "/category/culture/", '<circle cx="12" cy="12" r="9"/><path d="M8 10h.01M16 10h.01M8 15c2 2 6 2 8 0"/>'],
  ["Japa & Travel", "/category/japa/", '<path d="M2 16l20-8-6 12-3-5-5-2z"/>'],
];

type ColItem = { u: string; img: string; t: string; m: string; ext: boolean };
function Col({ title, link, items }: { title: string; link: string; items: ColItem[] }) {
  const [f, ...rest] = items;
  if (!f) return null;
  const ext = (x: ColItem) => (x.ext ? { target: "_blank", rel: "noopener nofollow" } : {});
  return (
    <section className="tcmd-sec">
      <div className="tcmd-sh"><h2 className="tcmd-h2">{title}</h2><a className="tcmd-va" href={link}>View all <MArrow /></a></div>
      <a className="tcmd-cbig" href={f.u} {...ext(f)} style={{ backgroundImage: `linear-gradient(180deg,rgba(0,0,0,0) 35%,rgba(0,0,0,.82)),url(${f.img})` }}><b>{f.t}</b><small>{f.m}</small></a>
      <ul className="tcmd-cl">{rest.map((x) => <li key={x.u}><a href={x.u} {...ext(x)}><img src={x.img} alt="" loading="lazy" /><span>{x.t}<small>{x.m}</small></span></a></li>)}</ul>
    </section>
  );
}

function MoviesSection({ d }: { d: Movies }) {
  const mks = Object.entries(MV_MARKETS);
  return (
    <section className="tcmd-sec tcmd-mv" id="tcmd-mv">
      <div className="tcmd-sh">
        <h2 className="tcmd-h2"><MSvg d='<rect x="2" y="5" width="20" height="15" rx="2"/><path d="M2 9h20M7 5l2 4M12 5l2 4M17 5l2 4"/>' />Trending African Movies</h2>
        <MovieTabs markets={mks.map(([k, m]) => [k, m.l])} />
      </div>
      {mks.map(([slug, mk], i) => {
        const x = d.m[slug];
        return (
          <div key={slug} className="tcmd-mvl" data-k={slug} hidden={i > 0}>
            {!mk.nf ? (
              <><h3 className="tcmd-mvh"><i className="tcmd-nfb">N</i>On Netflix <small>Netflix does not publish a Top 10 chart for Ghana</small></h3>
                <p className="tcmd-mve">Netflix&apos;s official Top 10 covers Nigeria and South Africa but not Ghana. <button type="button" className="tcmd-mvgo" data-k="nigeria">See African films trending in Nigeria</button></p></>
            ) : !x?.nf ? (
              <><h3 className="tcmd-mvh"><i className="tcmd-nfb">N</i>On Netflix <small>Top 10 movies</small></h3><p className="tcmd-mve">Netflix chart not available right now. Please check back soon.</p></>
            ) : (
              <><h3 className="tcmd-mvh"><i className="tcmd-nfb">N</i>On Netflix <small>African films in Netflix&apos;s Top 10 movies in {mk.l}{x.nf.week ? `, week of ${mvWeek(x.nf.week)}` : ""}</small></h3>
                {x.nf.items.length ? (
                  <ol className="tcmd-nfr">
                    {x.nf.items.map((it) => (
                      <li key={it.id}><a className="tcmd-nfc" href={`https://www.netflix.com/title/${it.id}`} target="_blank" rel="noopener nofollow">
                        <span className="tcmd-nfn">{it.r}</span>
                        <span className="tcmd-nfi" style={{ backgroundImage: `url(${it.img})` }}>{it.logo && <img src={it.logo} alt="" loading="lazy" />}</span>
                        <b>{it.t}</b><small>#{it.r} in {mk.l}{it.w ? ` · ${it.w} ${it.w === 1 ? "week" : "weeks"} in Top 10` : ""}</small>
                      </a></li>
                    ))}
                  </ol>
                ) : <p className="tcmd-mve">No African films made {mk.l}&apos;s Netflix Top 10 movies this week.</p>}</>
            )}
            <h3 className="tcmd-mvh"><MSvg d='<path d="M3 8l18-5v4L3 12zM3 12h18v8H3z"/>' />In Cinemas <small>African films now showing at {mk.src}</small></h3>
            {x?.cin?.length ? (
              <div className="tcmd-cnr">
                {x.cin.map((it) => (
                  <a key={it.u + it.t} className="tcmd-cnc" href={it.u} target="_blank" rel="noopener nofollow">
                    <span className="tcmd-cni">{it.img && <img src={it.img} alt="" loading="lazy" />}<span className="tcmd-cnb">Now Showing</span></span>
                    <b>{it.t}</b><small>{[it.g, it.rt ? `${it.rt} mins` : ""].filter(Boolean).join(" · ")}</small><span className="tcmd-cnl">Showtimes ↗</span>
                  </a>
                ))}
              </div>
            ) : <p className="tcmd-mve">{Array.isArray(x?.cin) ? "No African films are listed as now showing at the moment." : "Cinema listings not available right now."} <a href={mk.home} target="_blank" rel="noopener nofollow">See all showtimes ↗</a></p>}
          </div>
        );
      })}
      <div className="tcmd-mvl" data-k="soon" hidden>
        <h3 className="tcmd-mvh"><MSvg d='<rect x="3" y="4" width="18" height="17" rx="2"/><path d="M3 10h18M8 2v4M16 2v4"/>' />Coming Soon <small>African films opening soon in cinemas in Nigeria, Ghana and South Africa</small></h3>
        {d.soon?.length ? (
          <div className="tcmd-cnr">
            {d.soon.map((it) => (
              <a key={it.u + it.t} className="tcmd-cnc" href={it.u} target="_blank" rel="noopener nofollow">
                <span className="tcmd-cni">{it.img && <img src={it.img} alt="" loading="lazy" />}<span className="tcmd-cnb" style={{ background: "#7a2e3a" }}>{it.rd ? `Opens ${new Date(it.rd * 1000).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" })}` : "Date TBC"}</span></span>
                <b>{it.t}</b><small>{[it.mk, it.g, it.rt ? `${it.rt} mins` : ""].filter(Boolean).join(" · ")}</small><span className="tcmd-cnl">Details ↗</span>
              </a>
            ))}
          </div>
        ) : <p className="tcmd-mve">{Array.isArray(d.soon) ? "No upcoming African cinema releases have been announced yet. Please check back soon." : "Upcoming releases are not available right now. Please check back soon."}</p>}
      </div>
      <p className="tcmd-mvx">Netflix rankings come from Netflix&apos;s official weekly Top 10; a film counts as African when Netflix lists it under African, Nollywood or another African genre. Cinema listings come from the cinemas&apos; own websites and are updated twice a day. Coming Soon lists African films with an announced cinema release in Nigeria, Ghana and South Africa. Tokunbo Central is not affiliated with Netflix, Silverbird or Nu Metro.</p>
    </section>
  );
}

async function StoriesArchive({ page }: { page: number }) {
  const { rows, total, size } = await listPosts({ page });
  return (
    <>
      <PostGrid rows={rows} />
      <Pager base="/stories/" params={{}} page={page} total={total} size={size} />
    </>
  );
}

export default async function Stories({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const page = Math.max(1, Number((await searchParams).page) || 1);
  if (page > 1) {
    return <div className="wrap"><p className="crumbs"><a href="/">Home</a> / <a href="/stories/">Stories</a></p><h1>All Stories</h1><StoriesArchive page={page} /></div>;
  }
  const [css, feat, nf, mf, ff, yt, mv] = await Promise.all([
    safe(siteCss("media"), ""), safe(mediaPosts({ limit: 3 }), []),
    safe(feed<{ items?: News[] }>("diaspora-feed", 3600, buildDiasporaFeed as () => Promise<{ items?: News[] } | null>), null),
    safe(feed<{ videos?: MVideo[]; artists?: MArtist[] }>("music", 43200, buildMusic as unknown as () => Promise<{ videos?: MVideo[]; artists?: MArtist[] } | null>), null),
    safe(feed<{ articles?: FArticle[] }>("fashion", 21600, buildFashion as unknown as () => Promise<{ articles?: FArticle[] } | null>), null),
    safe(readFeed<{ videos: YtVideo[]; updated: number }>("yt"), null), safe(readFeed<Movies>("mv"), null),
  ]);
  const used = feat.map((p) => p.id);
  const [folk, food, cult] = await Promise.all([
    safe(mediaPosts({ cats: ["folktales"], limit: 4 }), []),
    safe(mediaPosts({ cats: ["food", "recipes"], exclude: used, limit: 4 }), []),
    safe(mediaPosts({ cats: ["culture", "culture-learning"], notCats: ["folktales"], exclude: used, limit: 4 }), []),
  ]);
  const news = (nf?.items ?? []).filter((x) => x.kind === "news" && x.img).slice(0, 3);
  const mvids = (mf?.videos ?? []).slice(0, 3);
  const arts = (mf?.artists ?? []).filter((a) => a.img).slice(0, 2);
  const fart = (ff?.articles ?? []).filter((x) => x.img).slice(0, 4);
  const ytv = yt?.videos ?? [];
  const pm = (ps: MPost[]): ColItem[] => ps.map((p) => ({ u: p.path, img: p.cover, t: p.title, m: meta(p), ext: false }));
  const [big, ...side] = feat;
  return (
    <div className="tcmd-on">
      <style dangerouslySetInnerHTML={{ __html: css }} />
      {/* eslint-disable-next-line @next/next/no-page-custom-font */}
      <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Caveat:wght@600&display=swap" />
      <section className="tcmd-hero" style={{ ["--tcmdh" as string]: `url(${up("tokunbo-media-hero.jpg")})` }}>
        <div className="tcmd-hin">
          <p className="tcmd-eye">Media <i /></p>
          <h1 className="tcmd-h1"><span>African Stories</span><span className="g">For A Global Audience</span></h1>
          <p className="tcmd-lead">News. People. Culture. Opportunities. Everything that matters to Africans in the diaspora.</p>
          <p className="tcmd-hbtn"><a className="tcmd-btn" href="#tcmd-latest">Explore Latest Stories <MArrow /></a><a className="tcmd-btn tcmd-ghost" href="/share-your-story/#submit">Submit Your Content</a></p>
        </div>
        <div className="tcmd-hphoto" aria-hidden="true" />
        <p className="tcmd-card" aria-hidden="true">People.<br />Culture.<br />Stories.<br />Opportunities.</p>
        <p className="tcmd-brush" aria-hidden="true">Africa. Here.<br />Everywhere.</p>
      </section>
      <div className="tcmd">
        <nav className="tcmd-bar" aria-label="Media sections">
          {BAR.map(([l, href, d], i) => <a key={l} className={`tcmd-bi${i === 0 ? " on" : ""}`} href={href}><MSvg d={d} /><span>{l}</span></a>)}
        </nav>

        <section className="tcmd-sec" id="tcmd-latest">
          <div className="tcmd-sh"><h2 className="tcmd-h2">Featured Stories</h2><a className="tcmd-va" href="#tcmd-all">View all <MArrow /></a></div>
          <div className="tcmd-feat">
            {big && (
              <>
                <a className="tcmd-big" href={big.path} style={{ backgroundImage: `linear-gradient(90deg,rgba(15,22,17,.88) 0%,rgba(15,22,17,.55) 48%,rgba(15,22,17,.05) 80%),url(${big.cover})` }}>
                  <span className="tcmd-chip r">{big.cat}</span><b>{big.title}</b><span className="tcmd-ex">{trim(big.excerpt, 22)}</span><small>{meta(big)}</small>
                </a>
                <div className="tcmd-side">
                  {side.map((p) => <a key={p.id} className="tcmd-sc" href={p.path}><img src={p.cover} alt="" loading="lazy" /><span><span className="tcmd-chip r">{p.cat}</span><b>{p.title}</b><small className="tcmd-meta">{meta(p)}</small></span></a>)}
                </div>
              </>
            )}
            <MediaSubscribe />
          </div>
        </section>

        <div className="tcmd-two">
          <section className="tcmd-sec" id="tcmd-news">
            <div className="tcmd-sh"><h2 className="tcmd-h2">Latest News</h2><span className="tcmd-src">From trusted African and diaspora newsrooms</span></div>
            <div className="tcmd-g3">
              {news.map((x) => (
                <a key={x.link} className="tcmd-nc" href={x.link} target="_blank" rel="noopener nofollow">
                  <span className="tcmd-ni"><img src={x.img.replace("/standard/240/", "/standard/480/")} alt="" loading="lazy" /><span className="tcmd-chip">{x.src}</span></span>
                  <b>{x.title}</b><small className="tcmd-meta">{ago(x.t)} · opens {x.src} ↗</small>
                </a>
              ))}
            </div>
          </section>
          <section className="tcmd-sec">
            <div className="tcmd-sh"><h2 className="tcmd-h2">New Music Videos</h2><a className="tcmd-va" href="/music-videos/">View all <MArrow /></a></div>
            <div className="tcmd-g3">
              {mvids.map((x) => (
                <button key={x.id} type="button" className="tcmd-vc" data-yt={x.id} data-t={x.title}>
                  <span className="tcmd-vi"><img src={`https://i.ytimg.com/vi/${x.id}/hqdefault.jpg`} alt="" loading="lazy" /><i className="tcmd-play"><MSvg d={PLAY} fill /></i></span>
                  <b>{x.title}</b><small className="tcmd-meta">{x.artist} · {ago(x.t)}</small>
                </button>
              ))}
            </div>
          </section>
        </div>

        {ytv.length > 0 && (
          <section className="tcmd-sec tcmd-yt" id="tcmd-yt">
            <div className="tcmd-sh">
              <h2 className="tcmd-h2"><span className="tcmd-ytl"><MSvg fill d='<path d="M23 7.5a3 3 0 0 0-2.1-2.1C19 5 12 5 12 5s-7 0-8.9.4A3 3 0 0 0 1 7.5 31 31 0 0 0 .6 12a31 31 0 0 0 .4 4.5 3 3 0 0 0 2.1 2.1C5 19 12 19 12 19s7 0 8.9-.4a3 3 0 0 0 2.1-2.1 31 31 0 0 0 .4-4.5 31 31 0 0 0-.4-4.5zM9.8 15.1V8.9L15.5 12z"/>' /></span>Trending on YouTube</h2>
              <span className="tcmd-src">Most-watched new videos from popular African channels in the last 30 days · updated {ago(yt!.updated)}</span>
            </div>
            <YtTabs tabs={YT_GROUPS.filter(([k]) => k === "all" || ytv.some((x) => x.g === k))}>
              {ytv.map((x, i) => (
                <button key={x.id} type="button" className="tcmd-vc tcmd-ytc" data-g={x.g} data-yt={x.id} data-t={x.t} {...(i >= 8 ? { "data-more": "1" } : {})}>
                  <span className="tcmd-vi"><img src={`https://i.ytimg.com/vi/${x.id}/mqdefault.jpg`} alt="" loading="lazy" /><i className="tcmd-play"><MSvg d={PLAY} fill /></i><span className="tcmd-rank">#{i + 1}</span></span>
                  <b>{x.t}</b><small className="tcmd-meta">{x.ch}</small><small className="tcmd-meta">{x.vt} · {x.age}</small>
                </button>
              ))}
            </YtTabs>
          </section>
        )}

        {mv && Object.keys(mv.m).length > 0 && <MoviesSection d={mv} />}

        <div className="tcmd-two">
          <section className="tcmd-sec">
            <div className="tcmd-sh"><h2 className="tcmd-h2">New Music Highlights</h2><a className="tcmd-va" href="/music/">View all <MArrow /></a></div>
            <div className="tcmd-g3">
              {arts.map((a) => (
                <div key={a.name} className="tcmd-mc">
                  <img src={a.release?.art || a.img} alt="" loading="lazy" /><b>{a.name}</b><small>{a.release?.title || "Latest music"}</small>
                  <a href={a.links.spotify || a.release?.apple || "/music/"} target="_blank" rel="noopener"><MSvg d='<circle cx="12" cy="12" r="10"/><path d="M7 10c3-1 7-.5 10 1M7.5 13c2.5-.8 5.5-.4 8 .8M8 16c2-.5 4-.3 6 .6"/>' />Listen Now</a>
                </div>
              ))}
              <div className="tcmd-mc tcmd-mall"><span className="tcmd-mico"><MSvg d='<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>' /></span><b>Latest Releases</b><small>Gospel. Afrobeats. Soul.</small><a href="/music/"><MSvg d={PLAY} fill />Explore All</a></div>
            </div>
          </section>
          <section className="tcmd-sec">
            <div className="tcmd-sh"><h2 className="tcmd-h2">African Folktales</h2><a className="tcmd-va" href="/folktales/">View all <MArrow /></a></div>
            <div className="tcmd-g4">
              {folk.map((p) => <a key={p.id} className="tcmd-poster" href={p.path} style={{ backgroundImage: `linear-gradient(180deg,rgba(0,0,0,.1) 40%,rgba(0,0,0,.85)),url(${p.cover})` }}><span className="tcmd-chip r">Folktale</span><b>{p.title}</b></a>)}
            </div>
          </section>
        </div>

        <div className="tcmd-three">
          <Col title="Fashion & Beauty" link="/fashion/" items={fart.map((x) => ({ u: x.link, img: x.img, t: x.title, m: `${x.src} · ${ago(x.t)} ↗`, ext: true }))} />
          <Col title="Food & Recipes" link="/category/food/" items={pm(food)} />
          <Col title="Culture & Lifestyle" link="/category/culture/" items={pm(cult)} />
        </div>

        <section className="tcmd-cta" style={{ ["--tcmdh" as string]: `url(${up("tokunbo-media-hero.jpg")})` }}>
          <div><h2>Have a story to tell?</h2><p>Share your experience, insight or idea with us, or submit your content for a chance to be featured on our website and social media.</p></div>
          <a className="tcmd-btn" href="/share-your-story/">Share Your Story <MArrow /></a>
        </section>
        <div className="tcmd-allh" id="tcmd-all"><h2 className="tcmd-h2">All Stories</h2></div>
        <StoriesArchive page={1} />
      </div>
      <VideoLightbox />
    </div>
  );
}
