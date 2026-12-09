// The iCount page (/i-count/, WordPress page 972): its own content and the snippets that dress it, copied verbatim.
// ICOUNT_HTML is the page content after snippet 66's regrouping (done once here, as WordPress did on every view),
// with snippet 66's hero in front. ICOUNT_FOOT holds snippets 96 (withdrawal code download), 101 (share badges),
// 121 (Google city search) and 146 (hometowns + large map); "__GKEY__" is replaced with the Google Maps browser key.
export const ICOUNT_HTML = String.raw`<section class="icx-hero"><div class="icx-hmap" id="icx-hmap" aria-hidden="true"></div><div class="icx-photo" style="background-image:url(/wp-content/uploads/2026/10/tokunbo-icount-hero.jpg)" aria-hidden="true"></div><div class="icx-hin"><div class="icx-hl"><p class="icx-pill"><span class="icx-live"><i></i>LIVE</span>A Global Community Counting</p><h1 class="icx-h1"><span class="icx-t1">The iCount Initiative</span><span class="icx-t2">Every African Abroad Has a Story.</span><span class="icx-t3">Every Story Counts.</span></h1><p class="icx-lead">A voluntary community initiative to better represent the African diaspora. No names, no ID, just where you live.</p><div class="icx-hrow"><button type="button" class="icx-btn" data-open>Count Me In <svg class="icx-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg></button><p class="icx-tag"><b>iCount:</b> The Global African Diaspora Count.<br>One diaspora, millions of stories, every voice matters.</p></div></div><div class="icx-seal"><img src="/wp-content/uploads/2026/10/icount-seal.webp" alt="iCount, the Global African Diaspora Count seal" width="190" height="190"></div><div class="icx-card"><div class="icx-ch"><span class="icx-ci"><svg class="icx-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v4M12 17v4M3 12h4M17 12h4M5.6 5.6l2.8 2.8M15.6 15.6l2.8 2.8M5.6 18.4l2.8-2.8M15.6 8.4l2.8-2.8"/><circle cx="12" cy="12" r="2.2"/></svg></span><b>Count yourself in.<br>It takes 30 seconds.</b></div><p>No name, no phone number, no ID. Just where you live. Voluntary, free and privacy first. 18+.</p><button type="button" class="icx-btn" data-open>Count Me In <svg class="icx-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg></button><ul class="icx-trust"><li><svg class="icx-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg><span>Private<br>and secure</span></li><li><svg class="icx-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16 19v-1a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v1"/><circle cx="9.5" cy="7" r="3.5"/><path d="M21 19v-1a4 4 0 0 0-3-3.87M15.5 3.13a3.5 3.5 0 0 1 0 6.75"/></svg><span>Community<br>powered</span></li><li><svg class="icx-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/></svg><span>A stronger<br>African diaspora</span></li></ul></div></div></section><style>
.ic{--g:#22301C;--d:#121a10;--w:#6E1D2D;--c:#FFF9EE;--s:#E2D3B8;--gold:#E8C48A;--m:#5E6455;font-family:Montserrat,sans-serif;color:var(--g)}
.ic *{box-sizing:border-box}
.ic-ban{margin:0 0 1.4rem;border-radius:18px;overflow:hidden;background:#FFF9EE;border:1px solid var(--s)}
.ic-ban>img{width:100%;display:block;cursor:pointer}
.ic-banbar{display:flex;align-items:center;gap:1rem;padding:1rem 1.2rem;flex-wrap:wrap}
.ic-banbar .ic-seal{width:64px;height:64px;border-radius:50%}
.ic-banbar div{flex:1;min-width:220px}.ic-banbar b{display:block;font-family:'Playfair Display',serif;font-size:1.2rem}.ic-banbar span{font-size:.84rem;color:var(--m)}
.ic-ac{position:relative}.ic-sug{position:absolute;left:0;right:0;top:100%;z-index:5;background:#fff;border:1.5px solid var(--s);border-radius:10px;margin-top:4px;max-height:220px;overflow:auto;display:none}
.ic-sug.on{display:block}.ic-sug div{padding:.55rem .8rem;cursor:pointer;font-size:.88rem}.ic-sug div:hover,.ic-sug div.act{background:#fbf0ec}
.ic-est{display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:1rem}
.ic-est .e{background:var(--c);border:1px solid var(--s);border-radius:14px;padding:1rem}
.ic-est small{font-size:.66rem;font-weight:700;letter-spacing:.12em;text-transform:uppercase;color:var(--m)}
.ic-est b{display:block;font:800 1.7rem 'Playfair Display',serif;color:var(--g);margin:.2rem 0}
.ic-est .bar{height:8px;background:#efe5d4;border-radius:99px;overflow:hidden;margin:.5rem 0 .3rem}.ic-est .bar i{display:block;height:100%;background:linear-gradient(90deg,var(--w),var(--gold));min-width:2px}
.ic-est p{margin:0;font-size:.78rem;color:var(--m);line-height:1.45}.ic-est a{color:var(--w)!important}
.ic-invite{background:linear-gradient(120deg,#22301C,#6E1D2D);color:#FFF9EE;border-radius:14px;padding:1rem;margin:.8rem 0}
.ic-invite b{font-family:'Playfair Display',serif;font-size:1.25rem;display:block;margin-bottom:.2rem}.ic-invite p{margin:0 0 .6rem;font-size:.85rem;opacity:.9}
.ic-invite .ic-share a,.ic-invite .ic-share button{border-color:#E8C48A}
.ic-hero{position:relative;overflow:hidden;background:radial-gradient(circle at 80% 10%,rgba(232,196,138,.35),transparent 40%),radial-gradient(circle at 10% 90%,rgba(110,29,45,.6),transparent 45%),linear-gradient(135deg,#0d130b 0%,#22301C 55%,#3a1520 100%);color:var(--c);border-radius:18px;padding:clamp(2rem,6vw,4.5rem) clamp(1.3rem,5vw,3.5rem);text-align:center;margin:0 0 1.4rem}
.ic-hero small{color:var(--gold);font-weight:700;letter-spacing:.22em;text-transform:uppercase;font-size:.72rem}
.ic-hero h1{font-family:'Playfair Display',serif;color:var(--c);font-size:clamp(3.2rem,11vw,6.5rem);line-height:.95;margin:.6rem 0 .3rem;letter-spacing:.02em}
.ic-hero h1 span{color:var(--gold)}
.ic-hero h2{font-family:'Playfair Display',serif;color:var(--c);font-size:clamp(1.2rem,3vw,1.7rem);margin:.4rem 0 .8rem;font-weight:600}
.ic-hero p{max-width:620px;margin:0 auto 1.4rem;opacity:.92;line-height:1.6}
.ic-btn{display:inline-flex;align-items:center;gap:.5rem;background:var(--gold);color:var(--g)!important;border:0;border-radius:12px;padding:1rem 1.6rem;font:800 1rem Montserrat,sans-serif;cursor:pointer;text-decoration:none!important;box-shadow:0 8px 24px rgba(232,196,138,.25)}
.ic-btn:hover{background:#f0d39f}
.ic-btn.dark{background:var(--g);color:var(--c)!important;box-shadow:none}
.ic-trust{margin-top:1rem;font-size:.78rem;opacity:.8;letter-spacing:.04em}
.ic-count{display:grid;grid-template-columns:1.4fr 1fr 1fr;gap:1rem;margin:0 0 2rem}
@media(max-width:760px){.ic-count{grid-template-columns:1fr}}
.ic-stat{background:var(--c);border:1px solid var(--s);border-radius:16px;padding:1.3rem}
.ic-stat small{font-size:.7rem;font-weight:700;letter-spacing:.14em;text-transform:uppercase;color:var(--m)}
.ic-stat b{display:block;font:800 clamp(2.2rem,6vw,3.4rem)/1.05 'Playfair Display',serif;color:var(--w);margin:.3rem 0}
.ic-stat.big b{font-size:clamp(3rem,9vw,4.6rem)}
.ic-stat span{font-size:.82rem;color:var(--m)}
.ic-bar{height:10px;background:#efe5d4;border-radius:99px;overflow:hidden;margin:.7rem 0 .4rem}
.ic-bar i{display:block;height:100%;background:linear-gradient(90deg,var(--w),var(--gold));border-radius:99px;width:0;transition:width 1.2s}
.ic h3.ic-h{font-family:'Playfair Display',serif;font-size:clamp(1.5rem,3.6vw,2.1rem);margin:2.4rem 0 .4rem}
.ic p.ic-sub{color:var(--m);margin:0 0 1rem;max-width:720px;line-height:1.6}
.ic-rows{display:flex;flex-direction:column;gap:.55rem}
.ic-row{display:grid;grid-template-columns:minmax(130px,220px) 1fr 70px;gap:.7rem;align-items:center;font-size:.9rem}
.ic-row .bar{height:12px;background:#efe5d4;border-radius:99px;overflow:hidden}
.ic-row .bar i{display:block;height:100%;background:var(--g);border-radius:99px}
.ic-row b{text-align:right;color:var(--w)}
.ic-empty{background:#fff;border:1.5px dashed var(--s);border-radius:14px;padding:1.2rem;color:var(--m);font-size:.92rem}
.ic-cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:1rem}
.ic-card{background:var(--c);border:1px solid var(--s);border-radius:14px;padding:1.1rem}
.ic-card b{display:block;font-family:'Playfair Display',serif;font-size:1.15rem;margin-bottom:.3rem}
.ic-card span{color:var(--m);font-size:.88rem;line-height:1.55}
.ic-priv{background:var(--d);color:var(--c);border-radius:16px;padding:1.6rem;margin-top:2.4rem}
.ic-priv h3{font-family:'Playfair Display',serif;color:var(--c);margin:0 0 .8rem;font-size:1.6rem}
.ic-priv ul{margin:0;padding-left:1.1rem;line-height:1.75;font-size:.92rem;opacity:.92}
.ic-priv a{color:var(--gold)!important}
.ic-map{background:var(--d);border-radius:18px;padding:1rem;position:relative;margin:0 0 .6rem}
.ic-map #ic-wmap{height:clamp(260px,46vw,480px)}
.ic-live{position:absolute;right:16px;top:14px;z-index:5;display:inline-flex;align-items:center;gap:.4rem;background:rgba(255,249,238,.12);color:var(--c);font:700 .7rem Montserrat,sans-serif;letter-spacing:.14em;padding:.4rem .7rem;border-radius:99px}
.ic-live i{width:8px;height:8px;border-radius:50%;background:#3ddc84;box-shadow:0 0 0 0 rgba(61,220,132,.7);animation:icp 1.6s infinite}
@keyframes icp{70%{box-shadow:0 0 0 10px rgba(61,220,132,0)}100%{box-shadow:0 0 0 0 rgba(61,220,132,0)}}
.ic-legend{display:flex;align-items:center;gap:.5rem;font-size:.76rem;color:var(--m);flex-wrap:wrap}
.ic-legend span.sw{width:120px;height:10px;border-radius:99px;background:linear-gradient(90deg,#f1dcc0,#E8C48A,#6E1D2D)}
.jvm-tooltip{font-family:Montserrat,sans-serif!important;background:#22301C!important;color:#FFF9EE!important;border-radius:8px!important;padding:.4rem .6rem!important;font-size:.8rem!important;z-index:100005}
.ic-faq details{background:var(--c);border:1px solid var(--s);border-radius:10px;padding:.85rem 1rem;margin:0 0 .6rem}
.ic-faq summary{cursor:pointer;font-weight:700}
.ic-faq p{margin:.6rem 0 0;color:var(--m);font-size:.92rem;line-height:1.6}
.ic-ov{position:fixed;inset:0;background:rgba(13,19,11,.82);z-index:100003;display:none;align-items:flex-start;justify-content:center;padding:16px;overflow-y:auto}
.ic-ov.on{display:flex}
.ic-modal{background:var(--c);border-radius:18px;max-width:560px;width:100%;margin:auto;position:relative;color:var(--g);font-family:Montserrat,sans-serif;box-shadow:0 30px 80px rgba(0,0,0,.4)}
.ic-mh{background:linear-gradient(120deg,#121a10,#22301C 60%,#6E1D2D);color:var(--c);border-radius:18px 18px 0 0;padding:1.2rem 1.4rem}
.ic-mh small{color:var(--gold);font-weight:700;letter-spacing:.18em;font-size:.66rem}
.ic-mh h4{font-family:'Playfair Display',serif;color:var(--c);font-size:1.7rem;margin:.2rem 0 .2rem}
.ic-mh p{margin:0;font-size:.85rem;opacity:.85}
.ic-x{position:absolute;right:12px;top:8px;border:0;background:none;color:var(--c);font-size:1.7rem;cursor:pointer}
.ic-mb{padding:1.2rem 1.4rem 1.4rem}
.ic-f{margin:0 0 1rem}
.ic-f>label,.ic-f>.lbl{display:block;font-weight:700;font-size:.9rem;margin-bottom:.4rem}
.ic-f .opt{font-weight:500;color:var(--m);font-size:.78rem}
.ic select,.ic input[type=email],.ic input[type=text]{width:100%;padding:.7rem .8rem;border:1.5px solid var(--s);border-radius:10px;font:500 .95rem Montserrat,sans-serif;background:#fff;color:var(--g)}
.ic-radio{display:grid;gap:.45rem}
.ic-radio label{display:flex;gap:.6rem;align-items:center;border:1.5px solid var(--s);border-radius:10px;padding:.65rem .8rem;cursor:pointer;background:#fff;font-size:.9rem}
.ic-radio label:has(input:checked){border-color:var(--w);background:#fbf0ec}
.ic-chips{display:flex;flex-wrap:wrap;gap:.35rem;margin-top:.5rem}
.ic-chips span{background:var(--g);color:var(--c);border-radius:99px;padding:.35rem .4rem .35rem .75rem;font-size:.8rem;display:inline-flex;align-items:center;gap:.3rem}
.ic-chips button{background:rgba(255,255,255,.18);border:0;color:#fff;border-radius:50%;width:20px;height:20px;cursor:pointer;line-height:1}
.ic-chk{display:flex;gap:.6rem;align-items:flex-start;font-size:.86rem;line-height:1.5;margin:0 0 .7rem}
.ic-chk input{margin-top:.25rem;flex:none;width:18px;height:18px;accent-color:#6E1D2D}
.ic-chk a{color:var(--w)!important}
.ic-hp{position:absolute;left:-9999px;width:1px;height:1px;overflow:hidden}
.ic-err{color:#a1122b;font-size:.85rem;margin:.4rem 0 0;min-height:1.1em}
.ic-note{font-size:.76rem;color:var(--m);margin:.6rem 0 0;line-height:1.5}
.ic-done{text-align:center}
.ic-done h4{font-family:'Playfair Display',serif;font-size:2.2rem;margin:.2rem 0;color:var(--w)}
.ic-code{display:inline-block;font:800 1.3rem monospace;letter-spacing:.12em;background:#fff;border:1.5px dashed var(--w);border-radius:10px;padding:.5rem 1rem;margin:.4rem 0}
.ic-badge{width:100%;max-width:320px;border-radius:14px;display:block;margin:1rem auto .6rem;box-shadow:0 10px 30px rgba(0,0,0,.2)}
.ic-share{display:flex;flex-wrap:wrap;gap:.45rem;justify-content:center;margin:.6rem 0}
.ic-share a,.ic-share button{border:1.5px solid var(--g);background:#fff;color:var(--g)!important;border-radius:9px;padding:.55rem .85rem;font:700 .8rem Montserrat,sans-serif;text-decoration:none!important;cursor:pointer}
.ic-share .pri{background:var(--g);color:var(--c)!important}
.ic-wd{display:flex;gap:.5rem;flex-wrap:wrap;max-width:520px}
.ic-wd input{flex:1;min-width:180px}
.ic-wd button{background:var(--w);color:#fff;border:0;border-radius:10px;padding:.7rem 1rem;font:700 .85rem Montserrat,sans-serif;cursor:pointer}
</style>
<div class="ic" id="ic">
<section class="ic-ban"><img src="/wp-content/uploads/2026/10/icount-banner.webp" alt="iCount: The Global African Diaspora Count. One diaspora, millions of stories, every voice matters." data-open><div class="ic-banbar"><img class="ic-seal" src="/wp-content/uploads/2026/10/icount-seal.webp" alt="iCount seal"><div><b>Count yourself in. It takes 30 seconds.</b><span>No name, no phone number, no ID. Just where you live. Voluntary, free and privacy first. 18+</span></div><button class="ic-btn" data-open>Count Me In &rarr;</button></div></section>

<div class="ic-count">
<div class="ic-stat big"><span class="icx-si"><svg class="icx-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16 19v-1a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v1"/><circle cx="9.5" cy="7" r="3.5"/><path d="M21 19v-1a4 4 0 0 0-3-3.87M15.5 3.13a3.5 3.5 0 0 1 0 6.75"/></svg></span><small>People counted so far</small><b id="ic-total">0</b><div class="ic-bar"><i id="ic-prog"></i></div><span id="ic-next">Next milestone: 100</span></div>
<div class="ic-stat"><span class="icx-si"><svg class="icx-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/></svg></span><small>Countries represented</small><b id="ic-nc">0</b><span>where our members live today</span></div>
<div class="ic-stat"><span class="icx-si icx-af"><svg class="icx-svg" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M8.2 2.5c1.6-.4 3.3.2 4.6.1 1-.1 1.7.6 2.2 1.5.4.8 1.4 1 2.3 1.2.9.3 1.2 1.4 1.8 2 .6.5 1.9.4 2.3 1.1-.3 1.3-1.4 2.2-2 3.3-.7 1.2-.5 2.7-1.2 3.9-.8 1.4-2.2 2.4-2.6 4-.3 1.2-1.3 2.2-2.6 2.2-1 0-1.4-1-1.6-1.9-.3-1.2-.2-2.5-.8-3.6-.5-.9-.4-2-.2-3-.9-.4-2-.2-3-.3-1.1-.1-2.1-.8-2.7-1.7-.6-.9-1.6-1.6-1.6-2.8 0-1.1.8-2 1.3-2.9.6-1 1.4-2 2.6-2.4z"/></svg></span><small>African roots represented</small><b id="ic-nr">0</b><span>of Africa's 54 countries</span></div>
</div>

<div class="icx-wrap"><div class="icx-r icx-r2"><div class="icx-p icx-cmp"><h3 class="ic-h"><span class="icx-hi"><svg class="icx-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 20v-8M11 20V5M17 20v-11M2 20h20"/></svg></span>How our count compares</h3>
<p class="ic-sub">Official estimates of the African diaspora, side by side with iCount. Official figures often miss people born abroad with African roots, so every person who counts in helps tell the fuller story.</p>
<div class="ic-est" id="ic-est"></div>
<p class="ic-note">Estimates: UN DESA International Migrant Stock 2024 (via SWP Berlin), Migration Policy Institute (US, 2023), ONS Census 2021 (England &amp; Wales, Black African identity), Statistics Canada Census 2021 (Black population). Definitions differ, so comparisons are approximate.</p>
</div><div class="icx-p icx-inv"><div class="ic-invite"><span class="icx-hi icx-shi"><svg class="icx-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4"/></svg></span><b>Bring your people with you</b><p>Every share brings us closer. Invite family and friends abroad to count themselves in.</p><div class="ic-share" id="ic-share2"></div></div>
</div></div><div class="icx-r icx-r3"><div class="icx-p icx-mapp"><h3 class="ic-h"><span class="icx-hi"><svg class="icx-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2zM9 4v14M15 6v14"/></svg></span>Live map</h3>
<p class="ic-sub">Every country lights up as its community joins. Updated live as people count themselves in.</p>
<div class="ic-map"><span class="ic-live"><i></i>LIVE</span><div id="ic-wmap"></div></div>
<div class="ic-legend"><span>Fewer</span><span class="sw"></span><span>More participants</span><span>· Every country lights up from its first participant, and a blinking pin marks each city where people have joined.</span></div>
</div><div class="icx-p icx-dia"><h3 class="ic-h"><span class="icx-hi"><svg class="icx-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/></svg></span>Our diaspora, across the world</h3>
<p class="ic-sub">Where members of the count live today. To protect privacy, we only ever show totals, never individual entries. Countries and cities are shown from the first participant, as totals only; African roots are shown once at least 10 people share them.</p>
<div class="ic-rows" id="ic-countries"></div>

</div><div class="icx-p icx-roots"><h3 class="ic-h"><span class="icx-hi"><svg class="icx-svg" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M8.2 2.5c1.6-.4 3.3.2 4.6.1 1-.1 1.7.6 2.2 1.5.4.8 1.4 1 2.3 1.2.9.3 1.2 1.4 1.8 2 .6.5 1.9.4 2.3 1.1-.3 1.3-1.4 2.2-2 3.3-.7 1.2-.5 2.7-1.2 3.9-.8 1.4-2.2 2.4-2.6 4-.3 1.2-1.3 2.2-2.6 2.2-1 0-1.4-1-1.6-1.9-.3-1.2-.2-2.5-.8-3.6-.5-.9-.4-2-.2-3-.9-.4-2-.2-3-.3-1.1-.1-2.1-.8-2.7-1.7-.6-.9-1.6-1.6-1.6-2.8 0-1.1.8-2 1.3-2.9.6-1 1.4-2 2.6-2.4z"/></svg></span>Our roots</h3>
<p class="ic-sub">The African countries our participants trace their roots to (optional, and shown only for groups of 10 or more).</p>
<div class="ic-rows" id="ic-roots"></div>

</div></div><div class="icx-p icx-why"><h3 class="ic-h"><span class="icx-hi"><svg class="icx-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16 19v-1a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v1"/><circle cx="9.5" cy="7" r="3.5"/><path d="M21 19v-1a4 4 0 0 0-3-3.87M15.5 3.13a3.5 3.5 0 0 1 0 6.75"/></svg></span>Why people are joining</h3>
<div class="ic-cards">
<div class="ic-card"><span class="icx-wi"><svg class="icx-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg></span><b>Make us visible</b><span>Show the size and reach of the African diaspora, one person at a time.</span></div>
<div class="ic-card"><span class="icx-wi"><svg class="icx-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16 19v-1a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v1"/><circle cx="9.5" cy="7" r="3.5"/><path d="M21 19v-1a4 4 0 0 0-3-3.87M15.5 3.13a3.5 3.5 0 0 1 0 6.75"/></svg></span><b>Celebrate our diversity</b><span>From Lagos to London, Accra to Toronto, Harare to Melbourne: every journey matters.</span></div>
<div class="ic-card"><span class="icx-wi"><svg class="icx-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 20v-8M11 20V5M17 20v-11M2 20h20"/></svg></span><b>Understand our experiences</b><span>Shared insights help build better resources, events and opportunities for Africans abroad.</span></div>
<div class="ic-card"><span class="icx-wi"><svg class="icx-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="4" r="2"/><circle cx="4" cy="12" r="2"/><circle cx="20" cy="12" r="2"/><circle cx="12" cy="20" r="2"/><path d="M10.6 5.4 5.4 10.6M13.4 5.4l5.2 5.2M5.4 13.4l5.2 5.2M18.6 13.4l-5.2 5.2"/></svg></span><b>Connect across borders</b><span>Find your people. See the communities growing in your city and country.</span></div>
</div>

</div><div class="icx-r icx-r4"><div class="icx-p icx-how"><h3 class="ic-h"><span class="icx-hi"><svg class="icx-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3.2"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1"/></svg></span>How it works</h3>
<div class="ic-cards">
<div class="ic-card icx-step"><i class="icx-n">1</i><b>Tap Count Me In</b><span>No account, no password, no ID documents.</span></div>
<div class="ic-card icx-step"><i class="icx-n">2</i><b>Answer 3 quick questions</b><span>Where you live, your connection to the diaspora and, if you like, your roots.</span></div>
<div class="ic-card icx-step"><i class="icx-n">3</i><b>You count!</b><span>Get your private withdrawal code and a shareable "iCount" badge, then invite others.</span></div>
</div>

</div><div class="icx-p icx-priv ic-priv">
<h3 class="ic-h"><span class="icx-hi"><svg class="icx-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="m9 12 2 2 4-4"/></svg></span>Our privacy promises</h3>
<ul>
<li>We never ask for names, passports, visa or immigration status, addresses, dates of birth or ID numbers.</li>
<li>Your individual answers are confidential and never shown publicly. We only publish combined totals, and hide any group smaller than 10.</li>
<li>Count data is kept separate from our newsletter, advertising and business records. It is never sold.</li>
<li>Joining the count never signs you up for marketing. Updates are a separate, optional choice.</li>
<li>You can withdraw at any time with your private code, or by emailing info@tokunbocentral.com.</li>
<li>This is a voluntary community count, not an official government census.</li>
</ul>
<p style="margin:1rem 0 0"><a href="/i-count-privacy/">Read the full iCount privacy notice &rarr;</a></p>
</div>

<div class="icx-p icx-faq"><h3 class="ic-h"><span class="icx-hi"><svg class="icx-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6V14M12 17h.01"/></svg></span>Questions</h3>
<div class="ic-faq">
<details><summary>Is this an official census?</summary><p>No. iCount is an independent, voluntary community count run by Tokunbo Central. It measures who chooses to take part, not the total number of Africans abroad, and it is not connected to any government.</p></details>
<details><summary>Who can take part?</summary><p>Any adult (18+) who feels connected to the African diaspora: people who moved abroad from Africa, people born abroad with African roots, and others with a connection to the diaspora.</p></details>
<details><summary>Is it anonymous?</summary><p>We don't collect your name, and your answers are stored with a random ID. If you choose to give an email for updates, it is stored separately, encrypted and not linked to your answers. Individual answers are confidential, and public results are combined totals only.</p></details>
<details><summary>Can I count my family?</summary><p>Each adult should count themselves, so everyone gives their own consent. Please share the page with family and friends instead. We don't count children.</p></details>
<details><summary>How do I withdraw?</summary><p>Use the private code you receive after joining in the box below, or email info@tokunbocentral.com.</p></details>
</div>

</div><div class="icx-col"><div class="icx-p icx-wd"><h3 class="ic-h"><span class="icx-hi"><svg class="icx-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 8h6M9 12h6M9 16h4"/></svg></span>Withdraw from the count</h3>
<p class="ic-sub">Changed your mind? Enter your private code to remove your entry.</p>
<div class="ic-wd"><input type="text" id="ic-wcode" placeholder="e.g. 3F9A2-B71C0" autocomplete="off"><button id="ic-wbtn">Remove my entry</button></div>
<p class="ic-err" id="ic-wmsg"></p>

<p class="icx-or"><span>or</span></p><button type="button" class="icx-cta" data-open><span class="icx-cti"><svg class="icx-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16 19v-1a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v1"/><circle cx="9.5" cy="7" r="3.5"/><path d="M21 19v-1a4 4 0 0 0-3-3.87M15.5 3.13a3.5 3.5 0 0 1 0 6.75"/></svg></span><span class="icx-ctt"><b>Count Me In <svg class="icx-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg></b><small>Be part of a stronger, more visible African diaspora.</small></span></button></div></div></div></div>
</div>

<div class="ic ic-ov" id="ic-ov" role="dialog" aria-modal="true" aria-labelledby="ic-mt">
<div class="ic-modal">
<button class="ic-x" id="ic-x" aria-label="Close">&times;</button>
<div class="ic-mh"><img src="/wp-content/uploads/2026/10/icount-seal.webp" alt="" style="width:46px;height:46px;border-radius:50%;float:right;margin:0 28px 0 8px"><small>TOKUNBO CENTRAL · iCount</small><h4 id="ic-mt">Count Me In!</h4><p>Help us celebrate the global African diaspora. No identity documents needed.</p></div>
<div class="ic-mb" id="ic-form">
<div class="ic-f"><label for="ic-live">Where do you currently live?</label><div class="ic-ac"><input type="text" id="ic-livein" placeholder="Start typing a country…" autocomplete="off"><div class="ic-sug" id="ic-livesug"></div></div><input type="hidden" id="ic-live"></div>
<div class="ic-f"><label for="ic-rsel">Which African country are your roots connected to? <span class="opt">(optional, up to 5)</span></label><div class="ic-ac"><input type="text" id="ic-rsel" placeholder="Type to search African countries…" autocomplete="off"><div class="ic-sug" id="ic-rsug"></div></div><div class="ic-chips" id="ic-rchips"></div></div>
<div class="ic-f"><label for="ic-city">Your city or town <span class="opt">(start typing and pick from the list)</span></label><div class="ic-ac"><input type="text" id="ic-city" placeholder="Choose your country first" autocomplete="off" disabled><div class="ic-sug" id="ic-csug"></div></div></div>
<div class="ic-f"><label for="ic-origin">Your hometown or city of origin <span class="opt">(where you or your family are from: start typing and pick from the list)</span></label><div class="ic-ac"><input type="text" id="ic-origin" placeholder="e.g. Ibadan, Kumasi, Enugu, Nairobi" autocomplete="off" required><div class="ic-sug" id="ic-osug"></div></div></div>
<div class="ic-f"><label for="ic-career">Your career or job title <span class="opt">(optional, e.g. Nurse, Software developer, Student)</span></label><input type="text" id="ic-career" maxlength="100" list="ic-careers" autocomplete="organization-title" placeholder="Type your career or job title"><datalist id="ic-careers"><option value="Accountant"><option value="Business owner"><option value="Care worker"><option value="Civil servant"><option value="Consultant"><option value="Doctor"><option value="Engineer"><option value="Entrepreneur"><option value="Healthcare assistant"><option value="IT / Software developer"><option value="Lawyer"><option value="Lecturer"><option value="Nurse"><option value="Pharmacist"><option value="Project manager"><option value="Retired"><option value="Sales / Marketing"><option value="Social worker"><option value="Student"><option value="Teacher"><option value="Trader"><option value="Driver"><option value="Banker"><option value="Data analyst"><option value="Pastor / Faith leader"><option value="Homemaker"><option value="Looking for work"></datalist></div>
<div class="ic-f"><span class="lbl">How do you identify with the diaspora?</span><div class="ic-radio">
<label><input type="radio" name="ic-conn" value="moved"> I moved abroad from Africa</label>
<label><input type="radio" name="ic-conn" value="born"> I was born abroad with African roots</label>
<label><input type="radio" name="ic-conn" value="other"> I have another connection to the African diaspora</label>
<label><input type="radio" name="ic-conn" value="none"> Prefer not to say</label></div></div>
<div class="ic-f"><label for="ic-age">Age range</label><select id="ic-age" required><option value="">Choose your age range</option><option>18-24</option><option>25-34</option><option>35-44</option><option>45-54</option><option>55-64</option><option>65+</option></select></div>
<div class="ic-hp" aria-hidden="true"><label>Website<input type="text" id="ic-website" tabindex="-1" autocomplete="off"></label></div>
<div class="ic-f" id="ic-emailwrap"><label for="ic-email">Email <span class="opt">(optional, for occasional iCount updates; stored separately and never linked to your answers)</span></label><input type="email" id="ic-email" placeholder="you@example.com" autocomplete="email"></div>
<label class="ic-chk"><input type="checkbox" id="ic-adult"> <span>I am 18 or older.</span></label>
<label class="ic-chk"><input type="checkbox" id="ic-consent"> <span>I agree to be counted in iCount. I understand my answers, including my optional African heritage, will be stored confidentially and used only for combined statistics, as explained in the <a href="/i-count-privacy/" target="_blank">iCount privacy notice</a>.</span></label>
<button class="ic-btn" id="ic-submit" style="width:100%;justify-content:center">Count Me In</button>
<p class="ic-err" id="ic-err"></p>
<p class="ic-note">Your individual answers are never shown publicly. We don't collect names, ID documents or addresses.</p>
</div>
<div class="ic-mb ic-done" id="ic-done" hidden>
<small style="color:#6E1D2D;font-weight:700;letter-spacing:.16em">YOU'RE PART OF IT</small>
<h4>You Count!</h4>
<p>Thank you for representing your community. You are one of <b id="ic-dtotal"></b> people counted so far.</p>
<div class="ic-invite"><b>Now invite your people</b><p>Share iCount with family and friends abroad. The more of us who count in, the more visible we become.</p><div class="ic-share" id="ic-share"></div></div>
<p style="margin:.8rem 0 .2rem;font-size:.85rem">Your private withdrawal code (save it somewhere safe):</p>
<div class="ic-code" id="ic-code"></div>
<p class="ic-note" style="margin-top:0">We can't show this code again. You only need it if you want to remove your entry.</p>
<canvas id="ic-canvas" width="1080" height="1080" hidden></canvas>
<img class="ic-badge" id="ic-badge" alt="iCount badge">
<label class="ic-chk" style="justify-content:center"><input type="checkbox" id="ic-showc"> <span>Show my countries on my badge</span></label>
</div>
</div>
</div>
<script>
(function(){
var ALL='AD AE AF AG AI AL AM AO AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BW BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HN HR HT HU ID IE IL IM IN IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG US UY UZ VA VC VE VG VI VN VU WF WS YE YT ZA ZM ZW'.split(' ');
var AF='DZ AO BJ BW BF BI CV CM CF TD KM CG CD CI DJ EG GQ ER SZ ET GA GM GH GN GW KE LS LR LY MG MW ML MR MU MA MZ NA NE NG RW ST SN SC SL SO ZA SS SD TZ TG TN UG ZM ZW'.split(' ');
var dn;try{dn=new Intl.DisplayNames(['en'],{type:'region'})}catch(e){dn={of:function(c){return c}}}
function nm(c){try{return dn.of(c)}catch(e){return c}}
function flag(c){return String.fromCodePoint.apply(null,c.split('').map(function(x){return 127397+x.charCodeAt(0)}))}
function byName(a){return a.slice().sort(function(x,y){return nm(x).localeCompare(nm(y))})}
var q=function(s){return document.getElementById(s)};
var TOP=['US','GB','CA','IE','DE','FR','IT','NL','AU','AE'];
var guess='';try{var tz=Intl.DateTimeFormat().resolvedOptions().timeZone||'';var M={'America/Toronto':'CA','America/Vancouver':'CA','America/Edmonton':'CA','America/Winnipeg':'CA','America/Halifax':'CA','Europe/London':'GB','Europe/Dublin':'IE','Europe/Berlin':'DE','Europe/Paris':'FR','Europe/Rome':'IT','Europe/Amsterdam':'NL','Europe/Brussels':'BE','Europe/Madrid':'ES','Europe/Lisbon':'PT','Europe/Stockholm':'SE','Europe/Oslo':'NO','Europe/Copenhagen':'DK','Europe/Zurich':'CH','Europe/Vienna':'AT','Asia/Dubai':'AE','Asia/Shanghai':'CN','Asia/Tokyo':'JP','Asia/Singapore':'SG'};guess=M[tz]||(/^America\/(New_York|Chicago|Denver|Los_Angeles|Phoenix|Detroit|Anchorage|Indiana)/.test(tz)?'US':(/^Australia\//.test(tz)?'AU':''))}catch(e){}
var ls=q('ic-live'),li=q('ic-livein'),CITY=null;
function ac(inp,box,list,pick){var act=-1;function show(){var v=inp.value.trim().toLowerCase();var L=list(v).slice(0,40);act=-1;box.innerHTML=L.map(function(x,i){return '<div data-i="'+i+'">'+x.label+'</div>'}).join('');box.classList.toggle('on',L.length>0);box._L=L}
inp.addEventListener('input',show);inp.addEventListener('focus',show);
inp.addEventListener('keydown',function(e){var n=box.children.length;if(!n)return;if(e.key==='ArrowDown'){act=(act+1)%n;mark();e.preventDefault()}else if(e.key==='ArrowUp'){act=(act-1+n)%n;mark();e.preventDefault()}else if(e.key==='Enter'){e.preventDefault();var i=act<0?0:act;sel(i)}});
function mark(){[].forEach.call(box.children,function(d,i){d.classList.toggle('act',i===act)})}
function sel(i){var x=box._L[i];if(x){pick(x);box.classList.remove('on')}}
box.addEventListener('mousedown',function(e){var d=e.target.closest('[data-i]');if(d){e.preventDefault();sel(+d.dataset.i)}});
inp.addEventListener('blur',function(){setTimeout(function(){box.classList.remove('on')},150)});return show}
var ALLN=byName(ALL).map(function(c){return {c:c,n:nm(c),label:flag(c)+' '+nm(c)}}),AFN=byName(AF).map(function(c){return {c:c,n:nm(c),label:flag(c)+' '+nm(c)}});
function filt(arr,v){if(!v)return arr;var a=arr.filter(function(x){return x.n.toLowerCase().indexOf(v)===0}),b=arr.filter(function(x){return x.n.toLowerCase().indexOf(v)>0});return a.concat(b)}
function setLive(c){ls.value=c;li.value=nm(c);var ci=q('ic-city');ci.disabled=false;ci.placeholder='Start typing your city…';if(CITY)if(CITY.cc!==c){CITY=null;ci.value=''}}
ac(li,q('ic-livesug'),function(v){return filt(TOP.map(function(c){return {c:c,n:nm(c),label:flag(c)+' '+nm(c)}}).concat(ALLN.filter(function(x){return TOP.indexOf(x.c)<0})),v)},function(x){setLive(x.c)});
li.addEventListener('change',function(){var v=li.value.trim().toLowerCase(),m=ALLN.filter(function(x){return x.n.toLowerCase()===v})[0];if(m)setLive(m.c)});
if(guess)setLive(guess);
var rs=q('ic-rsel');
ac(rs,q('ic-rsug'),function(v){return filt(AFN,v)},function(x){if(roots.indexOf(x.c)<0)if(roots.length<5)roots.push(x.c);rs.value='';chips()});
var roots=[];function chips(){q('ic-rchips').innerHTML=roots.map(function(c){return '<span>'+flag(c)+' '+nm(c)+'<button type="button" data-rm="'+c+'" aria-label="Remove">&times;</button></span>'}).join('')}
q('ic-rchips').addEventListener('click',function(e){var b=e.target.closest('[data-rm]');if(b){roots=roots.filter(function(c){return c!==b.dataset.rm});chips()}});
var ci=q('ic-city'),cbox=q('ic-csug'),ct=null,CR=[];
ci.addEventListener('input',function(){CITY=null;clearTimeout(ct);var v=ci.value.trim();if(window.IC_G&&v.length>=2){ct=setTimeout(function(){window.IC_G(v,ls.value,cbox,function(o){CITY=o;ci.value=o.label;cbox.classList.remove('on')})},250);return}if(v.length<2){cbox.classList.remove('on');return}ct=setTimeout(function(){fetch('https://geocoding-api.open-meteo.com/v1/search?count=8'+String.fromCharCode(38)+'language=en'+String.fromCharCode(38)+'format=json'+String.fromCharCode(38)+'name='+encodeURIComponent(v)+String.fromCharCode(38)+'countryCode='+ls.value).then(function(r){return r.json()}).then(function(j){CR=(j.results||[]).filter(function(g){return g.country_code===ls.value});cbox.innerHTML=CR.map(function(g,i){return '<div data-i="'+i+'">'+g.name+(g.admin1?', '+g.admin1:'')+'</div>'}).join('');cbox.classList.toggle('on',CR.length>0)}).catch(function(){})},250)});
cbox.addEventListener('mousedown',function(e){var d=e.target.closest('[data-i]');if(!d)return;e.preventDefault();var g=CR[+d.dataset.i];CITY={city:g.name,region:g.admin1||'',lat:g.latitude,lon:g.longitude,cc:ls.value};ci.value=g.name+(g.admin1?', '+g.admin1:'');cbox.classList.remove('on')});
ci.addEventListener('blur',function(){setTimeout(function(){cbox.classList.remove('on')},150)});
var opened=0,ov=q('ic-ov'),counted=false;try{counted=localStorage.getItem('tcICounted')==='1'}catch(e){}
function open(){if(counted)if(!confirm('This device has already been counted. Each adult should count themselves only once. Continue for a different person?'))return;ov.classList.add('on');opened=Date.now();document.body.style.overflow='hidden'}
function close(){ov.classList.remove('on');document.body.style.overflow=''}
[].forEach.call(document.querySelectorAll('[data-open]'),function(b){b.addEventListener('click',open)});
q('ic-x').addEventListener('click',close);ov.addEventListener('click',function(e){if(e.target===ov)close()});
document.addEventListener('keydown',function(e){if(e.key==='Escape')close()});
if(location.hash==='#join')setTimeout(open,400);
var MS=[100,500,1000,5000,10000,50000,100000,500000,1000000];
function stats(){fetch('/wp-json/tc/v1/icount/stats',{cache:'no-store'}).then(function(r){return r.json()}).then(function(d){
 var t=d.total||0,next=MS.filter(function(m){return m>t})[0]||t,prev=MS.filter(function(m){return m<=t}).pop()||0;
 anim(q('ic-total'),t);q('ic-nc').textContent=d.n_countries||0;q('ic-nr').textContent=d.n_roots||0;
 q('ic-next').textContent=t>=1000000?'Over a million strong':'Next milestone: '+next.toLocaleString();
 setTimeout(function(){q('ic-prog').style.width=Math.max(3,Math.min(100,(t-prev)/(next-prev)*100))+'%'},200);
 var C=d.countries||[],mx=C.length?C[0].n:1,rows=C.map(function(x){return row(flag(x.c)+' '+nm(x.c),x.n,mx)}).join('');
 if(d.other)rows+=row('🌍 Other countries',d.other,Math.max(mx,d.other));
 drawMap(d.countries||[],d.pins||d.cities||[]);est(d);
 q('ic-countries').innerHTML=C.length?rows:'<div class="ic-empty">The count has just begun. Country totals will appear here as soon as 10 people from a country have joined. <b>Be one of the first from yours.</b></div>';
 var R=d.roots||[],rm=R.length?R[0].n:1;q('ic-roots').innerHTML=R.length?R.map(function(x){return row(flag(x.c)+' '+nm(x.c),x.n,rm)}).join(''):'<div class="ic-empty">Roots will appear here as the count grows. Every African country is welcome.</div>';
})}
function row(l,n,mx){return '<div class="ic-row"><span>'+l+'</span><div class="bar"><i style="width:'+Math.max(2,n/mx*100)+'%"></i></div><b>'+n.toLocaleString()+'</b></div>'}
function anim(el,to){var s=0,st=null;function f(ts){if(!st)st=ts;var p=Math.min(1,(ts-st)/1200);el.textContent=Math.round(s+(to-s)*(1-Math.pow(1-p,3))).toLocaleString();if(p<1)requestAnimationFrame(f)}requestAnimationFrame(f)}
var MAP=null,MAPQ=null,MAPC=[],VALS={};function mk(){return MAPC.map(function(x){return {name:(x.city?x.city+', ':'')+nm(x.c)+': '+x.n.toLocaleString()+' counted',coords:[x.lat,x.lon]}})}
function loadMap(cb){if(window.jsVectorMap){cb();return}var l=document.createElement('link');l.rel='stylesheet';l.href='https://cdn.jsdelivr.net/npm/jsvectormap@1.5.3/dist/css/jsvectormap.min.css';document.head.appendChild(l);var s=document.createElement('script');s.src='https://cdn.jsdelivr.net/npm/jsvectormap@1.5.3/dist/js/jsvectormap.min.js';s.onload=function(){var w=document.createElement('script');w.src='https://cdn.jsdelivr.net/npm/jsvectormap@1.5.3/dist/maps/world.js';w.onload=cb;document.head.appendChild(w)};document.head.appendChild(s)}
function bk(v){var mx=0,k,o={};for(k in v){if(v[k]>mx)mx=v[k]}for(k in v){o[k]='l'+Math.max(1,Math.ceil(v[k]/mx*5))}return o}
function drawMap(C,CI){MAPQ=C;MAPC=CI||[];loadMap(function(){var vals={};MAPQ.forEach(function(x){vals[x.c]=x.n});VALS=vals;var KV=bk(vals);
 if(MAP){try{MAP.series.regions[0].clear();MAP.series.regions[0].setValues(KV);MAP.removeMarkers();MAP.addMarkers(mk())}catch(e){}return}
 MAP=new jsVectorMap({selector:'#ic-wmap',map:'world',zoomButtons:true,zoomOnScroll:false,markers:mk(),markerStyle:{initial:{fill:'#a3122a',stroke:'#a3122a',strokeWidth:0,r:6},hover:{fill:'#fff'}},backgroundColor:'transparent',
  regionStyle:{initial:{fill:'#d5dfcd',stroke:'#ffffff',strokeWidth:.4,fillOpacity:1},hover:{fillOpacity:.85,cursor:'pointer'}},
  series:{regions:[{attribute:'fill',scale:{l1:'#9db691',l2:'#7fa072',l3:'#5f8656',l4:'#456b45',l5:'#2f4f3a'},values:KV}]},
  onRegionTooltipShow:function(ev,tip,code){var n=VALS[code];tip.text(nm(code)+(n?': '+n.toLocaleString()+' counted':': be the first to put us on the map'),true)}});window.IC_MAP=MAP;document.dispatchEvent(new Event('ic:map'));})}
var EST=[['World','Africans living outside Africa',20700000,'',''],['Europe','Africans living in Europe',10600000,'EU',''],['US','African-born immigrants in the US',2790000,'US',''],['GB','Black African residents, England & Wales',1488387,'GB',''],['CA','Black population of Canada',1500000,'CA','']];
var EUC='AT BE BG HR CY CZ DK EE FI FR DE GR HU IE IT LV LT LU MT NL PL PT RO SK SI ES SE GB NO CH IS'.split(' ');
function fmtN(n){return n>=1e6?(Math.round(n/1e5)/10)+'M':n.toLocaleString()}
function est(d){var by={};(d.countries||[]).forEach(function(x){by[x.c]=x.n});var eu=0;EUC.forEach(function(c){eu+=by[c]||0});
 q('ic-est').innerHTML=EST.map(function(e){var ours=e[0]==='World'?(d.total||0):(e[3]==='EU'?eu:(by[e[3]]||0));var pct=ours/e[2]*100;var shown=(e[0]==='World'||ours)?ours.toLocaleString():'Under 10';
  return '<div class="e"><small>'+e[1]+'</small><b>'+fmtN(e[2])+'</b><div class="bar"><i style="width:'+Math.min(100,pct)+'%"></i></div><p>iCount so far: <strong>'+shown+'</strong>'+(ours?' ('+(pct<0.01?'<0.01':pct.toFixed(2))+'%)':'')+'</p></div>'}).join('')}
stats();setInterval(stats,60000);
(function(){var u=location.origin+'/i-count/',t='I count! Join iCount, the Global African Diaspora Count by Tokunbo Central. No name, no ID, just where you live. Count yourself in:',e=encodeURIComponent;
q('ic-share2').innerHTML='<a class="pri" target="_blank" rel="noopener" href="https://wa.me/?text='+e(t+' '+u)+'">WhatsApp</a><a target="_blank" rel="noopener" href="https://www.facebook.com/sharer/sharer.php?u='+e(u)+'">Facebook</a><a target="_blank" rel="noopener" href="https://twitter.com/intent/tweet?text='+e(t)+String.fromCharCode(38)+'url='+e(u)+'">X</a><a href="sms:?body='+e(t+' '+u)+'">Text</a><a href="mailto:?subject='+e('Count yourself in: iCount')+String.fromCharCode(38)+'body='+e(t+' '+u)+'">Email</a>'+(navigator.share?'<button id="ic-ns2">More…</button>':'');
if(navigator.share)q('ic-ns2').onclick=function(){navigator.share({title:'iCount',text:t,url:u}).catch(function(){})}})();
var last=null;
q('ic-submit').addEventListener('click',function(){
 var e=q('ic-err');e.textContent='';var conn=document.querySelector('input[name=ic-conn]:checked');
 if(!ls.value){e.textContent='Please pick the country you live in from the list.';return}
 if(!conn){e.textContent='Please choose how you identify with the diaspora.';return}
 if(!q('ic-adult').checked||!q('ic-consent').checked){e.textContent='Please confirm you are 18+ and agree to be counted.';return}
 if(!(CITY||q('ic-city').value.trim())){e.textContent='Please enter your city or town.';return}
 var OG=window.IC_O?IC_O():{city:((q('ic-origin')||{}).value||'').trim()};if(!OG||!OG.city){e.textContent='Please enter your hometown or city of origin.';return}
 if(!q('ic-age').value){e.textContent='Please choose your age range.';return}
 if(q('ic-email').value.trim()&&!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(q('ic-email').value.trim())){e.textContent='Please enter a valid email, or leave it blank.';return}
 var b=this;b.disabled=true;b.textContent='Counting you in…';
 fetch('/wp-json/tc/v1/icount/join',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({live:ls.value,roots:roots,conn:conn.value,age:q('ic-age').value,city:CITY?CITY.city:q('ic-city').value.trim(),region:CITY?CITY.region:'',lat:CITY?CITY.lat:'',lon:CITY?CITY.lon:'',career:((q('ic-career')||{}).value||'').trim(),ocity:OG.city,oregion:OG.region||'',ocountry:OG.cc||'',olat:OG.lat||'',olon:OG.lon||'',adult:1,consent:1,updates:q('ic-email').value.trim()?1:0,email:q('ic-email').value.trim(),website:q('ic-website').value,elapsed:Date.now()-opened})})
 .then(function(r){return r.json().then(function(j){return {ok:r.ok,j:j}})}).then(function(x){
  b.disabled=false;b.textContent='Count Me In';
  if(!x.ok||!x.j.ok){e.textContent=((x.j||{}).message)||'Something went wrong. Please try again.';return}
  try{localStorage.setItem('tcICounted','1')}catch(err){}counted=true;
  last={live:ls.value,roots:roots.slice(),city:CITY?CITY.city:''};
  q('ic-form').hidden=true;q('ic-done').hidden=false;q('ic-dtotal').textContent=x.j.total.toLocaleString();q('ic-code').textContent=x.j.code;
  badge();share();stats();
 }).catch(function(){b.disabled=false;b.textContent='Count Me In';e.textContent='Connection problem. Please try again.'});
});
q('ic-showc').addEventListener('change',badge);
function badge(){var cv=q('ic-canvas'),x=cv.getContext('2d'),W=1080;
 var g=x.createLinearGradient(0,0,W,W);g.addColorStop(0,'#0d130b');g.addColorStop(.55,'#22301C');g.addColorStop(1,'#6E1D2D');x.fillStyle=g;x.fillRect(0,0,W,W);
 var rg=x.createRadialGradient(860,180,10,860,180,520);rg.addColorStop(0,'rgba(232,196,138,.35)');rg.addColorStop(1,'rgba(232,196,138,0)');x.fillStyle=rg;x.fillRect(0,0,W,W);
 x.strokeStyle='rgba(232,196,138,.6)';x.lineWidth=6;x.strokeRect(40,40,W-80,W-80);
 x.textAlign='center';x.fillStyle='#E8C48A';x.font='700 34px Montserrat, Arial, sans-serif';x.fillText('A TOKUNBO CENTRAL INITIATIVE',W/2,190);
 x.fillStyle='#FFF9EE';x.font='800 210px "Playfair Display", Georgia, serif';x.fillText('iCount',W/2-20,470);x.fillStyle='#E8C48A';x.fillText('.',W/2+330,470);
 x.fillStyle='#FFF9EE';x.font='600 50px "Playfair Display", Georgia, serif';x.fillText('Part of the Global African',W/2,600);x.fillText('Diaspora Count',W/2,665);
 if(q('ic-showc').checked?last:false){x.font='600 40px Montserrat, Arial, sans-serif';x.fillStyle='#E8C48A';x.fillText('Living in '+(last.city?last.city+', ':'')+nm(last.live),W/2,790);if(last.roots.length)x.fillText('Roots: '+last.roots.map(nm).join(', ').slice(0,48),W/2,850)}
 x.fillStyle='rgba(255,249,238,.85)';x.font='600 34px Montserrat, Arial, sans-serif';x.fillText('Count yourself in: tokunbocentral.com/i-count',W/2,975);
 q('ic-badge').src=cv.toDataURL('image/png')}
function share(){var u=location.origin+'/i-count/',t='I count! I just joined iCount, the Global African Diaspora Count by Tokunbo Central. No name, no ID, just where you live. Count yourself in:',e=encodeURIComponent;
 q('ic-share').innerHTML=(navigator.share?'<button class="pri" id="ic-ns">Share now</button>':'')+'<button id="ic-dl">Download badge</button><a href="sms:?body='+e(t+' '+u)+'">Text</a><a target="_blank" rel="noopener" href="https://wa.me/?text='+e(t+' '+u)+'">WhatsApp</a><a target="_blank" rel="noopener" href="https://www.facebook.com/sharer/sharer.php?u='+e(u)+'">Facebook</a><a target="_blank" rel="noopener" href="https://twitter.com/intent/tweet?text='+e(t)+String.fromCharCode(38)+'url='+e(u)+'">X</a><button id="ic-cp">Copy link</button>';
 if(navigator.share)q('ic-ns').onclick=function(){var f=null;try{var bs=atob(q('ic-canvas').toDataURL('image/png').split(',')[1]),ar=new Uint8Array(bs.length);for(var i=0;i<bs.length;i++)ar[i]=bs.charCodeAt(i);f=new File([ar],'i-count.png',{type:'image/png'})}catch(x){}var o={title:'iCount',text:t,url:u};if(f)if(navigator.canShare)if(navigator.canShare({files:[f]}))o.files=[f];navigator.share(o).catch(function(){})};
 q('ic-dl').onclick=function(){var a=document.createElement('a');a.download='i-count-badge.png';a.href=q('ic-canvas').toDataURL('image/png');a.click()};
 q('ic-cp').onclick=function(){var b=this;(navigator.clipboard?navigator.clipboard.writeText(u):Promise.reject()).then(function(){b.textContent='Copied!'},function(){prompt('Copy this link',u)})}}
q('ic-wbtn').addEventListener('click',function(){var m=q('ic-wmsg'),c=q('ic-wcode').value.trim();if(!c){m.textContent='Please enter your code.';return}
 fetch('/wp-json/tc/v1/icount/withdraw',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({code:c})}).then(function(r){return r.json()}).then(function(j){m.textContent=j.ok?j.msg:(j.message||'Something went wrong.');if(j.ok){try{localStorage.removeItem('tcICounted')}catch(e){}counted=false;setTimeout(stats,1500)}})});
})();
</script>`;

export const ICOUNT_CSS = String.raw`body.tcic-on{background:#f3f1e8}
body.tcic-on .tcs-band,body.tcic-on .ic-ban,body.tcic-on .entry-hero{display:none!important}
body.tcic-on .content-container.site-container{max-width:none!important;padding:0!important}
body.tcic-on #primary.content-area{margin:0!important}
body.tcic-on .entry-content-wrap{padding:0!important}
body.tcic-on article.entry{background:transparent!important;box-shadow:none!important}
body.tcic-on .entry-content{margin:0!important}
body.tcic-on .site-main{background:#f7f5ee}
.icx-svg{width:1em;height:1em;display:block}
/* hero */
.icx-hero{position:relative;overflow:hidden;background:radial-gradient(ellipse at 55% 45%,#2f4a33 0%,#1f3324 45%,#142219 100%);color:#fff;min-height:330px}
.icx-hero .icx-hmap{position:absolute!important;left:30%!important;right:20%!important;top:6%!important;bottom:4%!important;width:auto!important;height:auto!important;pointer-events:none;opacity:.95}
.icx-hmap .jvm-marker{filter:drop-shadow(0 0 4px #ffcf6e)}
.icx-hmap .jvm-line{filter:drop-shadow(0 0 2px #ffcf6e)}
.icx-photo{position:absolute;top:0;right:0;bottom:0;width:30%;background-size:cover;background-position:30% 20%;-webkit-mask-image:linear-gradient(90deg,transparent,#000 45%);mask-image:linear-gradient(90deg,transparent,#000 45%);opacity:.92}
.icx-hin{position:relative;z-index:2;max-width:1320px;margin:0 auto;padding:26px 32px 30px;display:grid;grid-template-columns:minmax(0,1.35fr) 210px minmax(280px,340px);gap:26px;align-items:center}
.icx-pill{display:inline-flex;align-items:center;gap:10px;border:1px solid rgba(255,255,255,.35);border-radius:30px;padding:4px 14px 4px 4px;font-size:12.5px;margin:0 0 18px!important;color:#f3ecd9;background:rgba(0,0,0,.18)}
.icx-live{display:inline-flex;align-items:center;gap:6px;background:#a3122a;color:#fff;border-radius:20px;padding:3px 10px;font-weight:700;font-size:11px;letter-spacing:.06em}
.icx-live i{width:7px;height:7px;border-radius:50%;background:#fff;animation:icxp 1.6s infinite}
@keyframes icxp{50%{opacity:.25}}
body.tcic-on .icx-h1:not(#tcx){font-family:Georgia,"Times New Roman",serif!important;color:#fff!important;margin:0 0 14px!important;line-height:1.02;letter-spacing:-.01em}
.icx-h1 span:not(#tcx){display:block;font-family:Georgia,"Times New Roman",serif!important;color:#fff!important}.icx-t1,.icx-t3{font-size:clamp(2.1rem,3.9vw,3.25rem);font-weight:700}.icx-t2{font-size:clamp(1.3rem,2.3vw,1.85rem);font-weight:700;margin:4px 0 6px}
.icx-lead{font-size:15.5px;line-height:1.45;color:#eef2ea!important;margin:0 0 18px!important;max-width:560px}
.icx-hrow{display:flex;align-items:center;gap:22px;flex-wrap:wrap}
.icx-tag{margin:0!important;font-size:13px;line-height:1.45;color:#e6eadf!important}.icx-tag b{font-family:Georgia,serif;font-size:16px;color:#fff}
.icx-btn{display:inline-flex;align-items:center;justify-content:center;gap:10px;background:#711c35!important;color:#fff!important;border:1px solid #c79aa8!important;border-radius:6px!important;padding:12px 26px!important;font:700 16px/1 Georgia,serif!important;cursor:pointer;box-shadow:0 6px 18px rgba(0,0,0,.25);transition:background .2s}
.icx-btn:hover{background:#5c1629!important}.icx-btn .icx-svg{width:18px;height:18px}
.icx-seal{display:flex;justify-content:center}
.icx-seal img{width:190px;height:190px;border-radius:50%;box-shadow:0 0 0 4px rgba(232,196,138,.35),0 0 40px rgba(255,207,110,.35)}
.icx-card{background:rgba(255,253,247,.96);color:#29362d;border-radius:10px;padding:20px 20px 16px;box-shadow:0 12px 34px rgba(0,0,0,.3)}
.icx-ch{display:flex;gap:12px;align-items:center;margin-bottom:10px}.icx-ch b{font:700 19px/1.2 Georgia,serif;color:#29362d}
.icx-ci{flex:none;width:38px;height:38px;border-radius:50%;background:#7a5a2a;color:#f8e7c2;display:flex;align-items:center;justify-content:center;font-size:22px}
.icx-card p{font-size:13.5px;line-height:1.45;color:#4c564f!important;margin:0 0 14px!important}
.icx-card .icx-btn{box-shadow:none;padding:11px 22px!important}
.icx-trust{list-style:none!important;margin:14px 0 0!important;padding:0!important;display:flex;gap:12px;justify-content:space-between}
.icx-trust li{display:flex;align-items:center;gap:6px;font-size:10.5px;line-height:1.2;color:#4c564f;margin:0!important}.icx-trust .icx-svg{width:20px;height:20px;color:#29362d;flex:none}
/* page body */
body.tcic-on .ic{max-width:1320px;margin:0 auto;padding:16px 24px 34px;font-family:Arial,Helvetica,sans-serif}
body.tcic-on .ic-count{display:grid!important;grid-template-columns:repeat(3,1fr)!important;gap:14px!important;margin:0 0 14px!important}
body.tcic-on .ic-stat{position:relative;display:grid!important;grid-template-columns:64px 1fr;grid-template-rows:auto auto auto;column-gap:14px;align-items:center;background:#fff!important;border:1px solid #e6e2d6!important;border-radius:8px!important;padding:12px 18px!important;box-shadow:none!important;text-align:left!important;color:#29362d}
body.tcic-on .ic-stat>*{grid-column:2}
body.tcic-on .icx-si{grid-column:1!important;grid-row:1/4;width:56px;height:56px;border-radius:50%;background:#f1efe6;color:#29362d;display:flex;align-items:center;justify-content:center;font-size:28px}
body.tcic-on .icx-si.icx-af{color:#2f4f3a}
body.tcic-on .ic-stat small{font-size:12.5px!important;font-weight:600!important;letter-spacing:0!important;text-transform:none!important;color:#29362d!important}
body.tcic-on .ic-stat b{font:700 32px/1.05 Georgia,serif!important;color:#711c35!important;margin:2px 0!important}
body.tcic-on .ic-stat span:not(.icx-si){font-size:12px;color:#69756d}
body.tcic-on .ic-stat .ic-bar{height:4px!important;margin:3px 0 4px!important;max-width:220px;background:#eee9dc!important}
body.tcic-on .ic-stat .ic-bar i{background:#711c35!important}
.icx-wrap{display:flex;flex-direction:column;gap:14px}
.icx-r{display:grid;gap:14px;align-items:stretch}
.icx-r2{grid-template-columns:minmax(0,2.45fr) minmax(300px,1fr)}
.icx-r3{grid-template-columns:minmax(0,1.2fr) minmax(0,1fr) minmax(0,1fr)}
.icx-r4{grid-template-columns:repeat(4,minmax(0,1fr))}
.icx-col{display:flex;flex-direction:column;gap:14px}
body.tcic-on .icx-p{background:#fff!important;border:1px solid #e6e2d6!important;border-radius:8px!important;padding:16px 18px!important;margin:0!important;box-shadow:none!important;min-width:0}
body.tcic-on .icx-p h3.ic-h:not(#tcx),body.tcic-on .ic-invite>b{display:flex;align-items:center;gap:10px;font:700 19px/1.2 Georgia,"Times New Roman",serif!important;color:#1f2a22!important;margin:0 0 6px!important;padding:0!important;border:0!important;text-align:left}
body.tcic-on .icx-p h3.ic-h::before,body.tcic-on .icx-p h3.ic-h::after{display:none!important}
.icx-hi{flex:none;width:28px;height:28px;display:flex;align-items:center;justify-content:center;color:#7a5a2a;font-size:24px}
body.tcic-on .icx-p .ic-sub{font-size:12.5px!important;line-height:1.45;color:#5b665e!important;margin:0 0 12px!important;max-width:none!important}
body.tcic-on .icx-p .ic-note{font-size:10.5px!important;color:#7d877f!important;margin:10px 0 0!important}
/* estimates */
body.tcic-on .ic-est{display:grid!important;grid-template-columns:repeat(5,minmax(0,1fr))!important;gap:8px!important}
body.tcic-on .ic-est .e{position:relative;background:#fff!important;border:1px solid #ebe7dc!important;border-radius:6px!important;padding:12px 12px 10px 12px!important;min-height:112px}
body.tcic-on .ic-est .e::before{content:"";float:left;width:28px;height:28px;margin:0 8px 4px 0;border-radius:50%;background:#f1efe6 center/cover no-repeat}
body.tcic-on .ic-est .e:nth-child(1)::before{background:#fff url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%2329362d' stroke-width='1.6'%3E%3Ccircle cx='12' cy='12' r='9'/%3E%3Cpath d='M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18'/%3E%3C/svg%3E") center/24px no-repeat}
body.tcic-on .ic-est .e:nth-child(2)::before{background-image:url(https://flagcdn.com/w80/eu.png)}
body.tcic-on .ic-est .e:nth-child(3)::before{background-image:url(https://flagcdn.com/w80/us.png)}
body.tcic-on .ic-est .e:nth-child(4)::before{background-image:url(https://flagcdn.com/w80/gb.png)}
body.tcic-on .ic-est .e:nth-child(5)::before{background-image:url(https://flagcdn.com/w80/ca.png)}
body.tcic-on .ic-est .e small{display:block;font-size:11.5px!important;font-weight:600!important;letter-spacing:0!important;text-transform:none!important;color:#29362d!important;line-height:1.3;min-height:30px}
body.tcic-on .ic-est .e b{clear:both;font:700 27px/1.1 Georgia,serif!important;color:#1f2a22!important;margin:6px 0 2px!important}
body.tcic-on .ic-est .e .bar{display:none!important}
body.tcic-on .ic-est .e p{font-size:11.5px!important;color:#a3122a!important;margin:0!important}
body.tcic-on .ic-est .e p strong{color:#a3122a}
/* share */
body.tcic-on .ic-invite{background:transparent!important;border:0!important;padding:0!important;margin:0!important;text-align:left!important}
body.tcic-on .icx-inv{position:relative}
body.tcic-on .icx-shi{position:absolute;left:18px;top:16px}
body.tcic-on .icx-inv .ic-invite>b{padding-left:38px!important}
body.tcic-on .icx-inv .ic-invite p{font-size:12.5px;color:#5b665e;margin:0 0 14px 38px!important}
body.tcic-on .ic-share{display:grid!important;grid-template-columns:repeat(3,1fr);gap:8px!important;justify-content:stretch!important}
body.tcic-on .ic-share a,body.tcic-on .ic-share button{display:flex!important;align-items:center;justify-content:center;min-height:40px;border-radius:5px!important;font-size:13px!important;font-weight:700;text-decoration:none!important;border:1px solid #d9d5c9!important;background:#fff!important;color:#29362d!important;padding:8px!important;margin:0!important}
body.tcic-on .ic-share a:nth-child(1){background:#1f9d55!important;border-color:#1f9d55!important;color:#fff!important}
body.tcic-on .ic-share a:nth-child(2){background:#1877f2!important;border-color:#1877f2!important;color:#fff!important}
body.tcic-on .ic-share a:nth-child(3){background:#111!important;border-color:#111!important;color:#fff!important}
/* map + rows */
body.tcic-on .icx-mapp{position:relative}
body.tcic-on .ic-map{background:#fff!important;border:0!important;border-radius:6px!important;height:260px!important;min-height:0!important;padding:0!important;position:relative}
body.tcic-on .ic-map #ic-wmap{height:100%!important}
body.tcic-on .ic-live{position:absolute!important;display:inline-flex!important;align-items:center;gap:5px;width:auto!important;right:auto!important;z-index:2;padding:3px 8px!important;font-size:10px!important;font-weight:700;background:#a3122a!important;color:#fff!important;border-radius:4px!important;top:6px!important;left:6px!important}
body.tcic-on .ic-legend{font-size:10.5px!important;color:#69756d!important;justify-content:center;margin:6px 0 0!important}
body.tcic-on .ic-legend .sw{background:linear-gradient(90deg,#d5dfcd,#9db691,#2f4f3a)!important}
body.tcic-on .jvm-zoom-btn{background:#fff!important;color:#29362d!important;border:1px solid #d9d5c9;width:22px!important;height:22px!important;line-height:20px!important;border-radius:3px!important}
body.tcic-on .ic-empty{position:relative;background:#fbfaf6!important;border:1px solid #efece3!important;border-radius:6px!important;padding:78px 18px 26px!important;text-align:center;color:#4c564f!important;font-size:13px!important;line-height:1.5;overflow:hidden;min-height:200px}
body.tcic-on #ic-countries .ic-empty::before{content:"";position:absolute;top:18px;left:50%;margin-left:-24px;width:48px;height:48px;border-radius:50%;background:#efede4 url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%232f4f3a' stroke-width='1.5'%3E%3Ccircle cx='12' cy='12' r='9'/%3E%3Cpath d='M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18'/%3E%3C/svg%3E") center/30px no-repeat}
body.tcic-on .ic-empty b{display:block;color:#29362d}
body.tcic-on #ic-roots .ic-empty{padding:26px 16px 26px 52%!important;text-align:left;font:400 15px/1.45 Georgia,serif!important;color:#29362d!important;min-height:220px;display:flex;align-items:center}
.ic-empty .icx-afmap{position:absolute!important;left:0!important;top:0!important;bottom:0!important;width:46%!important;height:auto!important;pointer-events:none}
/* why */
body.tcic-on .icx-why .ic-cards{display:grid!important;grid-template-columns:repeat(4,1fr)!important;gap:12px!important;margin:6px 0 0!important}
body.tcic-on .icx-why .ic-card{display:grid!important;grid-template-columns:56px 1fr;column-gap:12px;align-items:start;background:#fff!important;border:1px solid #efece3!important;border-radius:6px!important;padding:12px!important;box-shadow:none!important;text-align:left!important}
body.tcic-on .icx-wi{grid-row:1/3;font-size:38px;color:#7a5a2a;display:flex;justify-content:center;padding-top:4px}
body.tcic-on .icx-why .ic-card b{font:700 15px/1.25 Georgia,serif!important;color:#1f2a22!important;margin:0 0 3px!important}
body.tcic-on .icx-why .ic-card span:not(.icx-wi){font-size:12px;line-height:1.4;color:#5b665e}
/* how */
body.tcic-on .icx-how .ic-cards{display:flex!important;flex-direction:column;gap:12px!important;margin:8px 0 0!important}
body.tcic-on .icx-step{display:grid!important;grid-template-columns:36px 1fr;column-gap:12px;background:transparent!important;border:0!important;padding:0!important;box-shadow:none!important;text-align:left!important}
body.tcic-on .icx-n{grid-row:1/3;width:34px;height:34px;border-radius:50%;background:#2f4f3a;color:#fff;display:flex;align-items:center;justify-content:center;font:700 16px Georgia,serif;font-style:normal}
body.tcic-on .icx-step b{font:700 14px/1.3 Georgia,serif!important;color:#1f2a22!important;margin:0!important}
body.tcic-on .icx-step span{font-size:11.5px;line-height:1.4;color:#5b665e}
/* privacy */
body.tcic-on .icx-priv ul{list-style:none!important;margin:6px 0 0!important;padding:0!important}
body.tcic-on .icx-priv li{position:relative;padding-left:22px!important;margin:0 0 7px!important;font-size:11.5px!important;line-height:1.4;color:#4c564f!important}
body.tcic-on .icx-priv li::before{content:"";position:absolute;left:2px;top:3px;width:11px;height:6px;border-left:2px solid #2f4f3a;border-bottom:2px solid #2f4f3a;transform:rotate(-45deg)}
body.tcic-on .icx-priv p a{color:#711c35!important;font-weight:700;font-size:12.5px}
/* faq */
body.tcic-on .icx-faq .ic-faq details{border:1px solid #e6e2d6!important;border-radius:4px!important;margin:0 0 7px!important;background:#fff!important;padding:0!important}
body.tcic-on .icx-faq summary{list-style:none;cursor:pointer;display:flex;justify-content:space-between;align-items:center;padding:8px 12px!important;font-size:12.5px!important;font-weight:600;color:#29362d!important}
body.tcic-on .icx-faq summary::-webkit-details-marker{display:none}
body.tcic-on .icx-faq summary::after{content:"+";font-size:18px;color:#711c35;font-weight:400;line-height:1}
body.tcic-on .icx-faq details[open] summary::after{content:"\2212"}
body.tcic-on .icx-faq details p{padding:0 12px 10px!important;margin:0!important;font-size:12px!important;color:#5b665e!important;line-height:1.45}
/* withdraw + cta */
body.tcic-on .ic-wd{display:flex!important;gap:8px!important;margin:0!important}
body.tcic-on .ic-wd input{flex:1;min-width:0;border:1px solid #d9d5c9!important;border-radius:4px!important;padding:9px 10px!important;font-size:13px}
body.tcic-on .ic-wd button{background:#711c35!important;color:#fff!important;border:0!important;border-radius:4px!important;padding:9px 14px!important;font-weight:700;font-size:12.5px;white-space:nowrap}
.icx-or{text-align:center;font-size:11px;color:#8b948d;margin:8px 0 0!important}
.icx-cta{position:relative;overflow:hidden;display:flex;align-items:center;gap:14px;width:100%;text-align:left;border:0;border-radius:8px;padding:18px 18px!important;cursor:pointer;color:#fff;background:linear-gradient(90deg,#1f3324 45%,rgba(31,51,36,.55)),url(/wp-content/uploads/2026/10/tokunbo-icount-hero.jpg) right 30%/cover no-repeat;min-height:96px}
.icx-cta:hover{filter:brightness(1.08)}
.icx-cti{flex:none;font-size:42px;color:#fff}
.icx-ctt b{display:flex;align-items:center;gap:8px;font:700 19px/1.2 Georgia,serif;color:#fff}.icx-ctt b .icx-svg{width:18px;height:18px}
.icx-ctt small{display:block;font-size:12px;line-height:1.4;color:#e6eadf;margin-top:4px;max-width:210px}
body.tcic-on .icx-h1 span:not(#tcx):not(#tcy),body.tcic-on .icx-ch b:not(#tcx):not(#tcy),body.tcic-on .icx-tag b:not(#tcx):not(#tcy),body.tcic-on .icx-btn:not(#tcx):not(#tcy),body.tcic-on .ic-stat b:not(#tcx):not(#tcy),body.tcic-on .ic-est .e b:not(#tcx):not(#tcy),body.tcic-on .icx-why .ic-card b:not(#tcx):not(#tcy),body.tcic-on .icx-step b:not(#tcx):not(#tcy),body.tcic-on .icx-n:not(#tcx):not(#tcy),body.tcic-on .icx-ctt b:not(#tcx):not(#tcy),body.tcic-on #ic-roots .ic-empty:not(#tcx):not(#tcy),body.tcic-on .icx-p h3.ic-h:not(#tcx):not(#tcy),body.tcic-on .ic-invite>b:not(#tcx):not(#tcy){font-family:Georgia,"Times New Roman",serif!important}
/* responsive */
@media(max-width:1180px){.icx-hin{grid-template-columns:minmax(0,1fr) minmax(280px,340px)}.icx-seal{display:none}.icx-hero .icx-hmap{left:20%!important;right:10%!important}.icx-r2{grid-template-columns:1fr}.icx-r3{grid-template-columns:1fr 1fr}.icx-r3 .icx-mapp{grid-column:1/-1}.icx-r4{grid-template-columns:1fr 1fr}body.tcic-on .ic-est{grid-template-columns:repeat(3,minmax(0,1fr))!important}body.tcic-on .icx-why .ic-cards{grid-template-columns:repeat(2,1fr)!important}}
@media(max-width:760px){.icx-hin{grid-template-columns:1fr;padding:22px 16px 24px}.icx-photo{display:none}.icx-hero .icx-hmap{left:0!important;right:0!important;opacity:.45}.icx-hrow{gap:12px}body.tcic-on .ic{padding:14px 12px 28px}body.tcic-on .ic-count,.icx-r3,.icx-r4{grid-template-columns:1fr!important}body.tcic-on .ic-est{grid-template-columns:repeat(2,minmax(0,1fr))!important}body.tcic-on .icx-why .ic-cards{grid-template-columns:1fr!important}body.tcic-on #ic-roots .ic-empty{padding-left:18px!important;padding-top:150px!important}.ic-empty .icx-afmap{width:100%!important;height:140px!important;bottom:auto!important}.icx-trust li{font-size:10px}}`;

export const ICOUNT_JS = String.raw`(function(){
var AF='DZ AO BJ BW BF BI CV CM CF TD KM CG CD CI DJ EG GQ ER SZ ET GA GM GH GN GW KE LS LR LY MG MW ML MR MU MA MZ NA NE NG RW ST SN SC SL SO ZA SS SD TZ TG TN UG ZM ZW EH'.split(' ');
function ready(cb,n){n=n||0;if(window.jsVectorMap){cb();return}if(n===25&&!document.querySelector('script[src*="jsvectormap"]')){var s=document.createElement('script');s.src='https://cdn.jsdelivr.net/npm/jsvectormap@1.5.3/dist/js/jsvectormap.min.js';s.onload=function(){var w=document.createElement('script');w.src='https://cdn.jsdelivr.net/npm/jsvectormap@1.5.3/dist/maps/world.js';document.head.appendChild(w)};document.head.appendChild(s);var l=document.createElement('link');l.rel='stylesheet';l.href='https://cdn.jsdelivr.net/npm/jsvectormap@1.5.3/dist/css/jsvectormap.min.css';document.head.appendChild(l)}if(n<80)setTimeout(function(){ready(cb,n+1)},150)}
function hero(){var el=document.getElementById('icx-hmap');if(!el||el.dataset.done)return;el.dataset.done=1;
 var C=[['Lagos',6.52,3.38],['Accra',5.6,-0.19],['Nairobi',-1.29,36.82],['Johannesburg',-26.2,28.05],['Cairo',30.04,31.24],['Addis Ababa',9.03,38.74],['Dakar',14.72,-17.47],['Kinshasa',-4.44,15.27],['London',51.5,-0.13],['Paris',48.86,2.35],['Berlin',52.52,13.4],['Madrid',40.42,-3.7],['Rome',41.9,12.5],['Amsterdam',52.37,4.9],['New York',40.71,-74],['Houston',29.76,-95.37],['Atlanta',33.75,-84.39],['Toronto',43.65,-79.38],['Los Angeles',34.05,-118.24],['Sao Paulo',-23.55,-46.63],['Salvador',-12.97,-38.5],['Dubai',25.2,55.27],['Melbourne',-37.81,144.96],['Sydney',-33.87,151.2],['Mumbai',19.08,72.88],['Beijing',39.9,116.4]];
 var L=[['NORTH AMERICA',52,-104],['SOUTH AMERICA',-12,-60],['EUROPE',58,18],['AFRICA',3,21],['ASIA',52,92],['AUSTRALIA',-27,133]];
 var mk=C.map(function(c){return {name:c[0],coords:[c[1],c[2]]}}).concat(L.map(function(c){return {name:c[0],coords:[c[1],c[2]],lbl:c[0],style:{initial:{r:0,fill:'transparent',stroke:'transparent'}}}}));
 var lines=[];['London','Paris','New York','Houston','Toronto','Atlanta','Dubai','Berlin','Sao Paulo','Melbourne','Beijing','Mumbai'].forEach(function(t){lines.push({from:'Lagos',to:t})});
 [['Accra','London'],['Accra','New York'],['Nairobi','London'],['Nairobi','Dubai'],['Nairobi','Sydney'],['Johannesburg','Sydney'],['Johannesburg','London'],['Dakar','Paris'],['Dakar','New York'],['Addis Ababa','Los Angeles'],['Kinshasa','Paris'],['Kinshasa','Amsterdam'],['Cairo','Rome'],['Salvador','Accra']].forEach(function(p){lines.push({from:p[0],to:p[1]})});
 try{new jsVectorMap({selector:'#icx-hmap',map:'world',zoomButtons:false,zoomOnScroll:false,zoomMax:1,draggable:false,showTooltip:false,backgroundColor:'transparent',
  regionStyle:{initial:{fill:'#5f7f58',fillOpacity:.5,stroke:'#9fbf8c',strokeWidth:.35,strokeOpacity:.6},hover:{fillOpacity:.5,cursor:'default'}},
  markers:mk,markerStyle:{initial:{fill:'#ffd77d',stroke:'#fff3c9',strokeWidth:1,r:2.6},hover:{fill:'#ffd77d',stroke:'#fff3c9',cursor:'default'}},
  labels:{markers:{render:function(m){return m.lbl||''}}},
  markerLabelStyle:{initial:{fontFamily:'Arial, sans-serif',fontSize:10,fontWeight:700,fill:'#f4ead0'}},
  lines:lines,lineStyle:{stroke:'#ffcf6e',strokeWidth:.8,strokeOpacity:.55,strokeDasharray:'3 3',animation:true}})}catch(e){}
}
function roots(){var e=document.querySelector('#ic-roots .ic-empty');if(!e||e.querySelector('.icx-afmap'))return;var d=document.createElement('div');d.className='icx-afmap';d.id='icx-afmap';e.insertBefore(d,e.firstChild);
 var v={};AF.forEach(function(c){v[c]=1});
 try{new jsVectorMap({selector:'#icx-afmap',map:'world',zoomButtons:false,zoomOnScroll:false,draggable:false,showTooltip:false,backgroundColor:'transparent',focusOn:{regions:['MA','ZA','SO','SN','EG'],animate:false},
  regionStyle:{initial:{fill:'#f6f3ea',stroke:'#f6f3ea',strokeWidth:.4},hover:{cursor:'default'}},
  series:{regions:[{attribute:'fill',scale:{1:'#e6d6b4'},values:v}]}})}catch(x){}}
function go(){ready(function(){hero();var t=0,iv=setInterval(function(){t++;roots();if(document.querySelector('.icx-afmap')||t>40)clearInterval(iv)},300)})}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',go);else go();
})();`;

export const ICOUNT_FOOT = String.raw`<style>
.icwc-row{display:flex;flex-wrap:wrap;gap:8px;justify-content:center;margin:.6rem 0 .4rem}
.icwc-row button{display:inline-flex;align-items:center;gap:6px;padding:9px 16px;border-radius:999px;border:1.5px solid #6E1D2D;background:#fff;color:#6E1D2D;font-weight:700;font-size:.9rem;cursor:pointer;font-family:inherit}
.icwc-row button.pri{background:#6E1D2D;color:#fff}
.icwc-row button:hover{filter:brightness(1.08)}
</style>
<script>
(function(){
var code=document.getElementById('ic-code');if(!code)return;
var row=document.createElement('div');row.className='icwc-row';
row.innerHTML='<button type="button" class="pri" id="icwc-dl">&#8681; Download code</button><button type="button" id="icwc-cp">Copy code</button>';
code.parentNode.insertBefore(row,code.nextSibling);
function val(){return (code.textContent||'').trim();}
function fileText(c){
 var btn=document.getElementById('ic-wbtn'),lbl=btn?btn.textContent.trim():'the remove button';
 var d=new Date(),ds=d.toLocaleDateString(undefined,{year:'numeric',month:'long',day:'numeric'});
 return ['Tokunbo Central - iCount','The Global African Diaspora Count','',
 'Your private withdrawal code:','    '+c,'','Counted on: '+ds,'',
 'Keep this code private. You only need it if you ever want to remove your entry from iCount.','',
 'To remove your entry:',
 '  1. Go to https://tokunbocentral.com/i-count/#ic-wcode',
 '  2. Enter this code in the withdrawal box',
 '  3. Press "'+lbl+'"','',
 'We cannot show or recover this code for you, because we do not store your name or contact details with your entry.','',
 'iCount privacy notice: https://tokunbocentral.com/i-count-privacy/',
 'Questions: info@tokunbocentral.com',''].join('\r\n');}
document.getElementById('icwc-dl').addEventListener('click',function(){
 var c=val();if(!c)return;
 var blob=new Blob([fileText(c)],{type:'text/plain;charset=utf-8'});
 var a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='iCount-withdrawal-code-'+c+'.txt';
 document.body.appendChild(a);a.click();setTimeout(function(){URL.revokeObjectURL(a.href);a.remove();},1500);
 this.innerHTML='&#10003; Downloaded';
});
document.getElementById('icwc-cp').addEventListener('click',function(){
 var b=this,c=val();if(!c)return;
 (navigator.clipboard?navigator.clipboard.writeText(c):Promise.reject()).then(function(){b.textContent='Copied!';},function(){prompt('Copy your withdrawal code',c);});
});
new MutationObserver(function(){var d=document.getElementById('icwc-dl'),p=document.getElementById('icwc-cp');if(d)d.innerHTML='&#8681; Download code';if(p)p.textContent='Copy code';}).observe(code,{childList:true,characterData:true,subtree:true});
})();
</script>
	<style>
#ic-done .ic-badge{display:block;max-width:250px;width:62%;margin:1rem auto .4rem;border-radius:16px;box-shadow:0 10px 30px rgba(34,48,28,.25)}
.icb-box{margin:.4rem 0 1rem;text-align:center}
.icb-box h5{margin:.6rem 0 .2rem;font-family:"Playfair Display",Georgia,serif;font-size:1.2rem;color:#22301C}
.icb-box p{margin:0 0 .6rem;font-size:.85rem;color:#5b6157}
.icb-row{display:flex;flex-wrap:wrap;gap:8px;justify-content:center}
.icb-row button{display:inline-flex;align-items:center;gap:6px;padding:10px 16px;border-radius:999px;border:1.5px solid #22301C;background:#fff;color:#22301C;font-weight:700;font-size:.9rem;cursor:pointer;font-family:inherit}
.icb-row button.pri{background:#6E1D2D;border-color:#6E1D2D;color:#fff}
.icb-row button.alt{border-color:#C9A24A;color:#6E1D2D}
#ic-share #ic-dl{display:none!important}
</style>
<script>
(function(){
var BANK=["/wp-content/uploads/2026/10/IMG_1432.webp", "/wp-content/uploads/2026/10/IMG_1431.webp", "/wp-content/uploads/2026/10/IMG_1430.webp", "/wp-content/uploads/2026/10/IMG_1429.webp", "/wp-content/uploads/2026/10/IMG_1428.webp", "/wp-content/uploads/2026/10/IMG_1427.webp"];
var q=function(id){return document.getElementById(id)};
var done=q('ic-done'),cv=q('ic-canvas'),img=q('ic-badge');if(!done||!cv||!img||!BANK.length)return;
for(var i=BANK.length-1;i>0;i--){var j=Math.floor(Math.random()*(i+1)),t=BANK[i];BANK[i]=BANK[j];BANK[j]=t;}
var pos=0,cache={},mine=false,storyURL='',squareURL='';
function load(u){if(cache[u])return cache[u];cache[u]=new Promise(function(res,rej){var im=new Image();im.crossOrigin='anonymous';im.onload=function(){res(im)};im.onerror=rej;im.src=u});return cache[u];}
load(BANK[0]);
cv.width=1080;cv.height=1920;
function places(){
 if(!q('ic-showc')||!q('ic-showc').checked)return null;
 var live=(q('ic-livein')&&q('ic-livein').value||'').trim(),city=(q('ic-city')&&q('ic-city').value||'').trim();
 var roots=[].map.call(document.querySelectorAll('#ic-rchips span'),function(s){return (s.firstChild&&s.firstChild.nodeValue||'').replace(/[\u{1F1E6}-\u{1F1FF}]/gu,'').trim()}).filter(Boolean);
 return {live:(city&&city.toLowerCase().indexOf(live.toLowerCase())<0?city+', ':'')+live,roots:roots};
}
function bg(x,W,H){
 var g=x.createLinearGradient(0,0,W,H);g.addColorStop(0,'#FFFBF2');g.addColorStop(1,'#F1E4C8');x.fillStyle=g;x.fillRect(0,0,W,H);
 var r=x.createRadialGradient(W/2,H*0.42,40,W/2,H*0.42,W*0.75);r.addColorStop(0,'rgba(201,162,74,.28)');r.addColorStop(1,'rgba(201,162,74,0)');x.fillStyle=r;x.fillRect(0,0,W,H);
 x.fillStyle='#22301C';x.fillRect(0,0,W,14);x.fillStyle='#6E1D2D';x.fillRect(0,H-14,W,14);
 x.strokeStyle='rgba(201,162,74,.75)';x.lineWidth=4;x.strokeRect(34,34,W-68,H-68);
}
function fit(x,im,cx,cy,box){var s=Math.min(box/im.width,box/im.height),w=im.width*s,h=im.height*s;x.save();x.shadowColor='rgba(34,48,28,.28)';x.shadowBlur=40;x.shadowOffsetY=16;x.drawImage(im,cx-w/2,cy-h/2,w,h);x.restore();}
function pill(x,cx,cy,w,h,fill){x.beginPath();var r=h/2,l=cx-w/2,t=cy-h/2;x.moveTo(l+r,t);x.arcTo(l+w,t,l+w,t+h,r);x.arcTo(l+w,t+h,l,t+h,r);x.arcTo(l,t+h,l,t,r);x.arcTo(l,t,l+w,t,r);x.closePath();x.fillStyle=fill;x.fill();}
function clip(x,s,max){while(x.measureText(s).width>max&&s.length>4)s=s.slice(0,-2);return s;}
function drawStory(im,c){
 var x=c.getContext('2d'),W=1080,H=1920;c.width=W;c.height=H;bg(x,W,H);x.textAlign='center';
 x.fillStyle='#6E1D2D';x.font='700 34px Montserrat, Arial, sans-serif';x.fillText('A TOKUNBO CENTRAL INITIATIVE',W/2,290);
 x.fillStyle='#22301C';x.font='800 118px "Playfair Display", Georgia, serif';x.fillText('I Count!',W/2,430);
 fit(x,im,W/2,905,780);
 var p=places(),y=1395;
 x.fillStyle='#22301C';x.font='600 50px "Playfair Display", Georgia, serif';x.fillText('Proud to be part of the',W/2,y);x.fillText('Global African Diaspora Count',W/2,y+64);
 if(p){x.fillStyle='#6E1D2D';x.font='700 38px Montserrat, Arial, sans-serif';y=y+142;if(p.live){x.fillText(clip(x,'Living in '+p.live,W-160),W/2,y);y+=54}if(p.roots.length){x.fillText(clip(x,'Roots: '+p.roots.join(', '),W-160),W/2,y)}}
 pill(x,W/2,1712,760,104,'#22301C');x.fillStyle='#FFF9EE';x.font='700 42px Montserrat, Arial, sans-serif';x.fillText('Count yourself in',W/2,1727);
 x.fillStyle='#6E1D2D';x.font='700 40px Montserrat, Arial, sans-serif';x.fillText('tokunbocentral.com/i-count',W/2,1820);
}
function drawSquare(im){
 var c=document.createElement('canvas'),x=c.getContext('2d'),W=1080;c.width=W;c.height=W;bg(x,W,W);x.textAlign='center';
 x.fillStyle='#22301C';x.font='800 84px "Playfair Display", Georgia, serif';x.fillText('I Count!',W/2,170);
 fit(x,im,W/2,560,640);
 x.fillStyle='#6E1D2D';x.font='700 36px Montserrat, Arial, sans-serif';x.fillText('Count yourself in: tokunbocentral.com/i-count',W/2,980);
 return c.toDataURL('image/png');
}
function render(){
 var u=BANK[pos%BANK.length];
 return Promise.all([load(u),document.fonts&&document.fonts.load?Promise.all([document.fonts.load('800 60px "Playfair Display"'),document.fonts.load('700 30px Montserrat')]).catch(function(){}):null]).then(function(r){
  var im=r[0];drawStory(im,cv);storyURL=cv.toDataURL('image/png');squareURL=drawSquare(im);mine=true;img.src=storyURL;img.alt='Your iCount badge';setTimeout(function(){mine=false},0);
  if(BANK.length>1)load(BANK[(pos+1)%BANK.length]);
 }).catch(function(){});
}
function fileOf(url,name){var bs=atob(url.split(',')[1]),a=new Uint8Array(bs.length);for(var i=0;i<bs.length;i++)a[i]=bs.charCodeAt(i);return new File([a],name,{type:'image/png'});}
function dl(url,name){var a=document.createElement('a');a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();}
var box=document.createElement('div');box.className='icb-box';
var canFiles=false;try{canFiles=!!(navigator.canShare&&navigator.canShare({files:[new File([new Uint8Array(1)],'t.png',{type:'image/png'})]}));}catch(e){}
box.innerHTML='<h5>Post your badge</h5><p>'+(canFiles?'Share it to your Instagram or Facebook Story, or your WhatsApp Status.':'Download it, then post it to your Instagram or Facebook Story or WhatsApp Status. On your phone, the Share button posts it straight to your Story or Status.')+'</p><div class="icb-row">'+(canFiles?'<button type="button" class="pri" id="icb-share">Share to Story / Status</button>':'')+'<button type="button" class="'+(canFiles?'':'pri')+'" id="icb-dls">&#8681; Story image</button><button type="button" id="icb-dlq">&#8681; Square post</button><button type="button" class="alt" id="icb-next">&#8635; Try another badge</button></div>';
img.parentNode.insertBefore(box,img.nextSibling);
if(BANK.length<2)q('icb-next').style.display='none';
if(q('icb-share'))q('icb-share').onclick=function(){if(!storyURL)return;navigator.share({files:[fileOf(storyURL,'i-count-story.png')]}).catch(function(){});};
q('icb-dls').onclick=function(){if(storyURL)dl(storyURL,'i-count-story.png');};
q('icb-dlq').onclick=function(){if(squareURL)dl(squareURL,'i-count-post.png');};
q('icb-next').onclick=function(){pos++;render();};
new MutationObserver(function(){if(!mine)render();}).observe(img,{attributes:true,attributeFilter:['src']});
if(q('ic-showc'))q('ic-showc').addEventListener('change',function(){setTimeout(render,30)});
if(!done.hidden)render();
})();
</script>
	<style>#ic-csug .ic-gattr{display:block;padding:6px 12px;font-size:11px;color:#777;text-align:right;border-top:1px solid #eee}</style>
<script>
window.IC_G=(function(){var KEY="__GKEY__",load=null,tok=null,PR=[];
function esc(s){return String(s).replace(/[&<>"]/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]})}
function boot(){if(load)return load;if(window.__icgP)return load=window.__icgP;load=window.__icgP=new Promise(function(res,rej){window.__icgInit=function(){google.maps.importLibrary('places').then(res,rej)};var s=document.createElement('script');s.src='https://maps.googleapis.com/maps/api/js?key='+encodeURIComponent(KEY)+'&loading=async&v=weekly&callback=__icgInit';s.async=true;s.onerror=rej;document.head.appendChild(s)});return load}
function comp(cs,t){for(var i=0;i<cs.length;i++){if((cs[i].types||[]).indexOf(t)>-1)return cs[i].longText||''}return ''}
return function(v,cc,box,done){boot().then(function(l){if(!tok)tok=new l.AutocompleteSessionToken();var req={input:v,sessionToken:tok,includedPrimaryTypes:['(cities)']};if(cc)req.includedRegionCodes=[String(cc).toLowerCase()];return l.AutocompleteSuggestion.fetchAutocompleteSuggestions(req)}).then(function(r){
 PR=(r.suggestions||[]).map(function(s){return s.placePrediction}).filter(Boolean);
 box.innerHTML=PR.map(function(p,i){return '<div data-g="'+i+'">'+esc(p.text&&p.text.text||'')+'</div>'}).join('')+(PR.length?'<small class="ic-gattr">Powered by Google</small>':'');
 box.classList.toggle('on',PR.length>0);
 box.onmousedown=function(e){var d=e.target.closest('[data-g]');if(!d)return;e.preventDefault();var pl=PR[+d.dataset.g].toPlace();
  pl.fetchFields({fields:['addressComponents','location','displayName']}).then(function(){var cs=pl.addressComponents||[];var city=comp(cs,'locality')||comp(cs,'postal_town')||comp(cs,'administrative_area_level_2')||pl.displayName||'';var reg=comp(cs,'administrative_area_level_1');tok=null;
   done({city:city,region:reg,lat:pl.location?pl.location.lat():'',lon:pl.location?pl.location.lng():'',cc:cc,label:city+(reg?', '+reg:'')})}).catch(function(){})};
}).catch(function(e){if(window.console)console.warn('iCount: Google city search unavailable, using the free search instead.',e);window.IC_G=null})}
})();
</script>
	<style id="icj-css">
.icj-ov{position:absolute;left:0;top:0;width:100%;height:100%;pointer-events:none;z-index:1;overflow:visible}
.icj-ov path.f{fill:none;stroke-linecap:round;stroke-dasharray:5 4;animation:icj-dash 1.4s linear infinite}
@keyframes icj-dash{to{stroke-dashoffset:-9}}
@media(prefers-reduced-motion:reduce){.icj-ov path.f{animation:none}}
path.jvm-region.icj-orig{fill:#f2b84b!important;fill-opacity:1!important;filter:drop-shadow(0 0 3px rgba(246,201,92,.9))}
.icj-m .icj-ov path.f{pointer-events:stroke;cursor:help}
.icj-m .icj-ov g.b{pointer-events:all;cursor:help}
#ic-wmap .jvm-zoom-btn,#icj-map .jvm-zoom-btn{z-index:3}
.icj-host{position:relative}
.icj-big{position:absolute;right:10px;top:10px;z-index:4;display:inline-flex;align-items:center;gap:6px;padding:7px 12px;border:0;border-radius:999px;background:rgba(255,255,255,.94);color:#1f4a33;font:700 13px/1 Arial,sans-serif;box-shadow:0 2px 10px rgba(0,0,0,.18);cursor:pointer}
.icj-big:hover{background:#fff}.icj-big svg{width:14px;height:14px}
.icx-hero .icj-big{top:auto;bottom:14px;right:14px;z-index:5}
.icj-leg{display:flex;flex-wrap:wrap;gap:6px 16px;align-items:center;margin:10px 2px 0;font:13px/1.4 Arial,sans-serif;color:#4a4f48}
.icj-leg i{display:inline-block;vertical-align:middle;margin-right:6px}
.icj-leg .a{width:26px;height:0;border-top:2px dashed #e2a62b;position:relative}.icj-leg .a:after{content:"";position:absolute;right:-2px;top:-5px;border:4px solid transparent;border-left:7px solid #e2a62b}
.icj-leg .c{width:16px;height:11px;border-radius:3px;background:#f2b84b;box-shadow:0 0 4px rgba(246,201,92,.9)}
.icj-leg .o{width:10px;height:10px;border-radius:50%;border:2px solid #e2a62b;background:#fff}
.icj-leg .d{width:10px;height:10px;border-radius:50%;background:#a3122a}
.icj-m{position:fixed;inset:0;z-index:100000;background:rgba(10,18,12,.72);display:flex;align-items:center;justify-content:center;padding:20px}
.icj-m[hidden]{display:none}
.icj-box{background:#fbf9f4;border-radius:16px;width:min(1180px,100%);height:min(820px,100%);display:grid;grid-template-rows:auto 1fr;overflow:hidden;box-shadow:0 20px 60px rgba(0,0,0,.4)}
.icj-hd{display:flex;align-items:center;gap:12px;flex-wrap:wrap;padding:12px 16px;background:#1f4a33;color:#fff}
.icj-hd h3{margin:0;font:700 18px/1.2 Georgia,serif;color:#fff}
.icj-tabs{display:flex;gap:4px;background:rgba(255,255,255,.12);padding:3px;border-radius:10px;margin-left:auto}
.icj-tabs button{border:0;background:transparent;color:#fff;font:700 13px/1 Arial,sans-serif;padding:8px 12px;border-radius:8px;cursor:pointer}
.icj-tabs button.on{background:#fff;color:#1f4a33}
.icj-x{border:0;background:transparent;color:#fff;font-size:28px;line-height:1;cursor:pointer;padding:0 4px}
.icj-bd{display:grid;grid-template-columns:1fr 300px;min-height:0}
.icj-mw{position:relative;min-height:0;background:#e9efe4}
#icj-map{position:absolute;inset:0}
.icj-side{overflow:auto;padding:14px 16px;border-left:1px solid #e6dfcf;font:14px/1.45 Arial,sans-serif;color:#29362d}
.icj-side h4{margin:0 0 6px;font:700 15px/1.3 Georgia,serif;color:#1f2a22}
.icj-side p{margin:0 0 10px;color:#5b615a;font-size:13px}
.icj-side ol{margin:0 0 14px;padding:0;list-style:none}
.icj-side li{display:flex;justify-content:space-between;gap:10px;padding:6px 0;border-bottom:1px solid #eee7d7}
.icj-side li b{color:#1f4a33;white-space:nowrap}
.icj-empty{padding:10px 12px;border-radius:10px;background:#f1ece1;color:#4a4f48;font-size:13px}
.icj-tot{display:flex;gap:10px;margin:0 0 12px}.icj-tot div{flex:1;background:#fff;border:1px solid #e6dfcf;border-radius:10px;padding:8px 10px}.icj-tot b{display:block;font:700 20px/1.1 Georgia,serif;color:#1f4a33}.icj-tot small{color:#6b716c;font-size:12px}
@media(max-width:820px){.icj-m{padding:0}.icj-box{border-radius:0;height:100%}.icj-bd{grid-template-columns:1fr;grid-template-rows:58vh auto}.icj-side{border-left:0;border-top:1px solid #e6dfcf}.icj-tabs{margin-left:0;order:3;width:100%}.icj-tabs button{flex:1;padding:8px 4px}}
body.icj-lock{overflow:hidden}
#ic-osug .ic-gattr{display:block;padding:6px 12px;font-size:11px;color:#777;text-align:right;border-top:1px solid #eee}
</style>
<div class="icj-m" id="icj-m" hidden role="dialog" aria-modal="true" aria-labelledby="icj-t"><div class="icj-box">
<div class="icj-hd"><h3 id="icj-t">iCount map</h3><div class="icj-tabs" role="tablist"><button type="button" data-v="live" role="tab">Where we live</button><button type="button" data-v="from" role="tab">Where we&rsquo;re from</button><button type="button" data-v="flow" role="tab">Journeys</button></div><button type="button" class="icj-x" aria-label="Close">&times;</button></div>
<div class="icj-bd"><div class="icj-mw"><div id="icj-map"></div></div><div class="icj-side" id="icj-side"></div></div>
</div></div>
<script id="icj-js">
(function(){
var KEY="__GKEY__",NS='http://www.w3.org/2000/svg',D=null,O=null;
function q(i){return document.getElementById(i)}
function esc(s){return String(s==null?'':s).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})}
var DN=null;try{DN=new Intl.DisplayNames(['en'],{type:'region'})}catch(e){}
function nm(c){try{return DN?DN.of(c):c}catch(e){return c}}
function fmt(n){return (+n||0).toLocaleString()}

/* ---------- hometown field ---------- */
var oi=q('ic-origin'),ob=q('ic-osug');
window.IC_O=function(){if(!oi)return null;var v=oi.value.trim();if(O&&O.label===v)return O;var p=v.split(',');return {city:p[0].trim(),region:p.length>2?p[1].trim():'',cc:'',lat:'',lon:'',label:v}};
function gboot(){if(!KEY)return Promise.reject();if(window.__icgP)return window.__icgP;if(window.google&&google.maps&&google.maps.importLibrary)return window.__icgP=google.maps.importLibrary('places');
 window.__icgP=new Promise(function(res,rej){window.__icgInit=function(){google.maps.importLibrary('places').then(res,rej)};var s=document.createElement('script');s.src='https://maps.googleapis.com/maps/api/js?key='+encodeURIComponent(KEY)+'&loading=async&v=weekly&callback=__icgInit';s.async=true;s.onerror=rej;document.head.appendChild(s)});return window.__icgP}
var GOK=!!KEY,tok=null,seq=0;
function comp(cs,t,sh){for(var i=0;i<cs.length;i++){if((cs[i].types||[]).indexOf(t)>-1)return sh?(cs[i].shortText||''):(cs[i].longText||'')}return ''}
function render(L,attr){ob._L=L;ob.innerHTML=L.map(function(x,i){return '<div data-o="'+i+'">'+esc(x.label)+'</div>'}).join('')+(L.length&&attr?'<small class="ic-gattr">Powered by Google</small>':'');ob.classList.toggle('on',L.length>0)}
function osm(v,my){fetch('/wp-json/tc/v1/geo/find?q='+encodeURIComponent(v)).then(function(r){return r.json()}).then(function(R){if(my!==seq)return;render((R||[]).map(function(g){return {city:g.ci||g.rg,region:g.ci?g.rg:'',cc:g.cc,lat:g.la,lon:g.lo,label:[g.ci,g.rg,g.co].filter(Boolean).join(', ')}}),false)}).catch(function(){})}
function search(){var v=oi.value.trim(),my=++seq;if(v.length<2){render([]);return}
 if(!GOK){osm(v,my);return}
 gboot().then(function(l){if(!tok)tok=new l.AutocompleteSessionToken();return l.AutocompleteSuggestion.fetchAutocompleteSuggestions({input:v,sessionToken:tok,includedPrimaryTypes:['(cities)']})}).then(function(r){if(my!==seq)return;
  render((r.suggestions||[]).map(function(s){return s.placePrediction}).filter(Boolean).map(function(p){return {gp:p,label:p.text&&p.text.text||''}}),true)}).catch(function(){GOK=false;osm(v,my)})}
function pick(x){if(!x)return;ob.classList.remove('on');
 if(x.gp){var pl=x.gp.toPlace();pl.fetchFields({fields:['addressComponents','location','displayName']}).then(function(){var cs=pl.addressComponents||[];tok=null;
  var city=comp(cs,'locality')||comp(cs,'postal_town')||comp(cs,'administrative_area_level_2')||pl.displayName||'';var reg=comp(cs,'administrative_area_level_1');var cc=comp(cs,'country',true);
  O={city:city,region:reg,cc:cc,lat:pl.location?pl.location.lat():'',lon:pl.location?pl.location.lng():'',label:[city,reg,cc?nm(cc):''].filter(Boolean).join(', ')};oi.value=O.label}).catch(function(){O=null;oi.value=x.label});return}
 O=x;oi.value=x.label}
if(oi&&ob){var t=null,act=-1;
 oi.addEventListener('input',function(){O=null;clearTimeout(t);t=setTimeout(search,250)});
 oi.addEventListener('keydown',function(e){var n=(ob._L||[]).length;if(!n||!ob.classList.contains('on'))return;if(e.key==='ArrowDown'||e.key==='ArrowUp'){act=(act+(e.key==='ArrowDown'?1:n-1))%n;[].forEach.call(ob.querySelectorAll('[data-o]'),function(d,i){d.classList.toggle('act',i===act)});e.preventDefault()}else if(e.key==='Enter'){e.preventDefault();pick(ob._L[act<0?0:act])}});
 ob.addEventListener('mousedown',function(e){var d=e.target.closest('[data-o]');if(d){e.preventDefault();pick(ob._L[+d.dataset.o])}});
 oi.addEventListener('blur',function(){setTimeout(function(){ob.classList.remove('on')},150)})}

/* ---------- arrows overlay ---------- */
function overlay(map,el,mode){var svg=document.createElementNS(NS,'svg');svg.setAttribute('class','icj-ov');svg.setAttribute('aria-hidden','true');el.appendChild(svg);
 var o=map._applyTransform;map._applyTransform=function(){o.apply(map,arguments);draw()};
 function pt(la,lo){try{return map.coordsToPoint(+la,+lo)}catch(e){return null}}
 function draw(){var W=el.clientWidth,H=el.clientHeight;if(!W||!D)return;svg.setAttribute('viewBox','0 0 '+W+' '+H);var m=typeof mode==='function'?mode():mode,h='<defs><marker id="icj-ah-'+el.id+'" viewBox="0 0 10 10" refX="8.5" refY="5" markerUnits="userSpaceOnUse" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="#e2a62b"/></marker></defs>';
  var F=D.flows||[],mx=1;F.forEach(function(f){if(f.n>mx)mx=f.n});
  if(m==='flow'||m==='arrows'){var ends={};F.forEach(function(f){var a=pt(f.ola,f.olo),b=pt(f.la,f.lo);if(!a||!b)return;var dx=b.x-a.x,dy=b.y-a.y,L=Math.sqrt(dx*dx+dy*dy);if(L<3)return;
    var nx=-dy/L,ny=dx/L;if(ny>0){nx=-nx;ny=-ny}var k=Math.min(.32,40/L+.12)*L,cx=(a.x+b.x)/2+nx*k,cy=(a.y+b.y)/2+ny*k,w=(0.7+0.6*Math.sqrt(f.n/mx)).toFixed(2);
    h+='<path class="f" d="M'+a.x.toFixed(1)+','+a.y.toFixed(1)+' Q'+cx.toFixed(1)+','+cy.toFixed(1)+' '+b.x.toFixed(1)+','+b.y.toFixed(1)+'" stroke="#e2a62b" stroke-opacity=".85" stroke-width="'+w+'" marker-end="url(#icj-ah-'+el.id+')"><title>'+esc(f.ocity+', '+nm(f.oc)+' → '+f.city+', '+nm(f.c)+': '+fmt(f.n)+' counted')+'</title></path>';
    ends[a.x.toFixed(0)+','+a.y.toFixed(0)]=a});
   for(var e in ends){h+='<circle cx="'+ends[e].x.toFixed(1)+'" cy="'+ends[e].y.toFixed(1)+'" r="2.8" fill="#fff" stroke="#e2a62b" stroke-width="1.5"/>'}}
  if(m==='live'||m==='from'){var P=m==='live'?(D.cities||[]):(D.origins||[]),pm=1;P.forEach(function(x){if(x.n>pm)pm=x.n});var col=m==='live'?'#a3122a':'#c98a12';
   P.slice().sort(function(a,b){return b.n-a.n}).reverse().forEach(function(x){var p=pt(x.lat,x.lon);if(!p)return;var r=(9+13*Math.sqrt(x.n/pm)).toFixed(1);
    h+='<g class="b"><title>'+esc((x.city?x.city+', ':'')+nm(x.c)+': '+fmt(x.n)+(m==='live'?' living here':' from here'))+'</title><circle cx="'+p.x.toFixed(1)+'" cy="'+p.y.toFixed(1)+'" r="'+r+'" fill="'+col+'" fill-opacity=".86" stroke="#fff" stroke-width="1.5"/><text x="'+p.x.toFixed(1)+'" y="'+(p.y+4).toFixed(1)+'" text-anchor="middle" font-family="Arial,sans-serif" font-size="11" font-weight="700" fill="#fff">'+fmt(x.n)+'</text></g>'})}
  svg.innerHTML=h;
  var OC={};if(m==='flow'||m==='arrows'){F.forEach(function(f){if(f.oc)OC[f.oc]=1});(D.origins||[]).forEach(function(x){if(x.c)OC[x.c]=1})}
  [].forEach.call(el.querySelectorAll('path.jvm-region[data-code]'),function(p){var on=!!OC[p.getAttribute('data-code')];if(p.classList.contains('icj-orig')!==on)p.classList.toggle('icj-orig',on)})}
 return {draw:draw}}

/* ---------- data ---------- */
var OVS=[];
function load(){return fetch('/wp-json/tc/v1/icount/stats').then(function(r){return r.json()}).then(function(d){D=d;OVS.forEach(function(v){v.draw()});legend();if(!q('icj-m').hidden)view(CUR)}).catch(function(){})}
function legend(){var w=q('ic-wmap');if(!w||!D)return;var g=q('icj-leg');var has=(D.flows||[]).length>0;
 if(!g){g=document.createElement('div');g.id='icj-leg';g.className='icj-leg';var an=w.closest('.ic-map'),lg=an&&an.parentNode.querySelector('.ic-legend'),ref=lg||an||w;ref.parentNode.insertBefore(g,ref.nextSibling)}
 g.innerHTML=has?'<span><i class="a"></i>Hometown → where people live now</span><span><i class="c"></i>Home country</span><span><i class="o"></i>Hometown</span><span><i class="d"></i>Where we live</span><span>Tap the map to see the counts in a larger view.</span>':'<span>Tap the map to see the counts in a larger view. Journey arrows from hometowns appear as people count themselves in.</span>'}
var ICON='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"/></svg>';
function clicky(el,v,label){if(!el||el.dataset.icj)return;el.dataset.icj=1;var host=el.closest('.icx-hero')||el;
 var b=document.createElement('button');b.type='button';b.className='icj-big';b.innerHTML=ICON+(label||'Enlarge map');b.addEventListener('click',function(e){e.stopPropagation();open(v)});
 if(host===el){el.classList.add('icj-host');if(getComputedStyle(el).position==='static')el.style.position='relative'}host.appendChild(b);
 if(host!==el)return;var sx=0,sy=0;el.style.cursor='zoom-in';
 el.addEventListener('pointerdown',function(e){sx=e.clientX;sy=e.clientY});
 el.addEventListener('click',function(e){if(e.target.closest('.jvm-zoom-btn,.icj-big'))return;if(Math.abs(e.clientX-sx)>6||Math.abs(e.clientY-sy)>6)return;open(v)})}
function hook(){var w=q('ic-wmap');if(w&&window.IC_MAP&&!w._icj){w._icj=1;OVS.push(overlay(window.IC_MAP,w,'arrows'))}
 clicky(w,'auto','Enlarge map');
 var af=q('icx-afmap');if(af){var box=af.closest('.ic-empty')||af;if(!box.dataset.icj){box.dataset.icj=1;box.style.cursor='zoom-in';box.addEventListener('click',function(e){if(e.target.closest('a,button'))return;open('from')})}}
 clicky(q('icx-hmap'),'auto','Open the live map')}
document.addEventListener('ic:map',function(){hook();OVS.forEach(function(v){v.draw()})});
var tries=0;(function wait(){hook();if(!(window.IC_MAP&&q('ic-wmap')&&q('ic-wmap')._icj)&&tries++<80)setTimeout(wait,250)})();
load();setInterval(load,60000);

/* ---------- large map viewer ---------- */
var M=null,MOV=null,CUR='live',MV={};
function jvm(cb,n){n=n||0;if(window.jsVectorMap&&(window.IC_MAP||window.__icjWorld||document.querySelector('#icx-hmap svg,#icx-afmap svg'))){cb();return}
 if(n===0&&!document.querySelector('script[src*="jsvectormap"]')){var l=document.createElement('link');l.rel='stylesheet';l.href='https://cdn.jsdelivr.net/npm/jsvectormap@1.5.3/dist/css/jsvectormap.min.css';document.head.appendChild(l);var s=document.createElement('script');s.src='https://cdn.jsdelivr.net/npm/jsvectormap@1.5.3/dist/js/jsvectormap.min.js';s.onload=function(){var w=document.createElement('script');w.src='https://cdn.jsdelivr.net/npm/jsvectormap@1.5.3/dist/maps/world.js';w.onload=function(){window.__icjWorld=1};document.head.appendChild(w)};document.head.appendChild(s)}
 if(n<120)setTimeout(function(){jvm(cb,n+1)},100)}
function vals(v){var o={};if(!D)return o;if(v==='from'){(D.origins||[]).forEach(function(x){o[x.c]=(o[x.c]||0)+x.n})}else{(D.countries||[]).forEach(function(x){o[x.c]=x.n})}return o}
function bk(v){var mx=0,k,o={};for(k in v){if(v[k]>mx)mx=v[k]}for(k in v){o[k]='l'+Math.max(1,Math.ceil(v[k]/mx*5))}return o}
function list(arr,f){return arr.length?'<ol>'+arr.slice(0,25).map(function(x){return '<li><span>'+f(x)+'</span><b>'+fmt(x.n)+'</b></li>'}).join('')+'</ol>':''}
function side(v){var s=q('icj-side');if(!D){s.innerHTML='<p>Loading…</p>';return}var h='';
 if(v==='live'){var C=(D.countries||[]).slice().sort(function(a,b){return b.n-a.n});h='<div class="icj-tot"><div><b>'+fmt(D.total)+'</b><small>counted</small></div><div><b>'+fmt(D.n_countries||C.length)+'</b><small>countries</small></div><div><b>'+fmt(D.n_cities||0)+'</b><small>cities</small></div></div><h4>Countries</h4>'+(list(C,function(x){return esc(nm(x.c))})||'<p class="icj-empty">No one counted yet.</p>')+((D.cities||[]).length?'<h4>Cities</h4>'+list(D.cities,function(x){return esc(x.city+', '+nm(x.c))}):'')+((D.careers||[]).length?'<h4>Careers</h4><p>Shown once at least '+(D.min||10)+' people share a career.</p>'+list(D.careers,function(x){return esc(x.career)}):'')}
 else if(v==='from'){var V=vals('from'),A=Object.keys(V).map(function(c){return {c:c,n:V[c]}}).sort(function(a,b){return b.n-a.n});h='<h4>Hometowns</h4><p>Where people who counted themselves in are from.</p>'+(list(D.origins||[],function(x){return esc(x.city+', '+nm(x.c))})||'<p class="icj-empty">No hometowns recorded yet. Hometowns are collected from new entries, so this map fills up as people count themselves in.</p>')+(A.length?'<h4>Countries of origin</h4>'+list(A,function(x){return esc(nm(x.c))}):'')}
 else{h='<h4>Journeys</h4><p>Each dashed line runs from a hometown to the city where people live now. Home countries are lit up in gold.</p>'+(list(D.flows||[],function(x){return esc(x.ocity+' → '+x.city)+'<br><small style="color:#6b716c">'+esc(nm(x.oc)+' → '+nm(x.c))+'</small>'})||'<p class="icj-empty">No journeys yet. Arrows appear as people add their hometown when they count themselves in.</p>')}
 s.innerHTML=h}
function view(v){CUR=v;[].forEach.call(document.querySelectorAll('.icj-tabs button'),function(b){b.classList.toggle('on',b.dataset.v===v);b.setAttribute('aria-selected',b.dataset.v===v?'true':'false')});side(v);MV=vals(v==='flow'?'live':v);
 if(!M)return;try{M.series.regions[0].clear();M.series.regions[0].setValues(bk(MV))}catch(e){}if(MOV)MOV.draw()}
function open(v){var m=q('icj-m');m.hidden=false;document.body.classList.add('icj-lock');if(v==='auto')v=(D&&(D.flows||[]).length)?'flow':'live';view(v);
 jvm(function(){if(M){M.updateSize();if(MOV)MOV.draw();return}
  M=new jsVectorMap({selector:'#icj-map',map:'world',zoomButtons:true,zoomOnScroll:true,zoomMax:14,backgroundColor:'transparent',
   regionStyle:{initial:{fill:'#c9d3c2',stroke:'#fff',strokeWidth:.4,fillOpacity:1},hover:{fillOpacity:.85,cursor:'pointer'}},
   series:{regions:[{attribute:'fill',scale:{l1:'#9db691',l2:'#7fa072',l3:'#5f8656',l4:'#456b45',l5:'#2f4f3a'},values:bk(MV)}]},
   onRegionTooltipShow:function(ev,tip,code){var n=MV[code];tip.text(nm(code)+(n?': '+fmt(n)+(CUR==='from'?' from here':' counted'):''),true)}});
  MOV=overlay(M,q('icj-map'),function(){return CUR});MOV.draw()});
 setTimeout(function(){var x=m.querySelector('.icj-x');if(x)x.focus()},50)}
function close(){q('icj-m').hidden=true;document.body.classList.remove('icj-lock')}
q('icj-m').addEventListener('click',function(e){if(e.target.id==='icj-m'||e.target.closest('.icj-x'))close();var b=e.target.closest('.icj-tabs button');if(b)view(b.dataset.v)});
document.addEventListener('keydown',function(e){if(e.key==='Escape'&&!q('icj-m').hidden)close()});
window.icjOpen=open;
})();
</script>
	`;
