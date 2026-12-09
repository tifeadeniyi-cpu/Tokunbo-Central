/* Article page from WordPress snippets 75 (TC: Article page layout) and 100 (TC: Discussions everywhere), copied verbatim
   except: theme overrides dropped, body.tcar-on scoped to the .tcar-on wrapper. */
export const TCAR_CSS = String.raw`.tcar-on .entry-related{background:transparent!important;padding-left:0!important;padding-right:0!important}
.tcar{font-family:Arial,Helvetica,sans-serif;color:#29362d}
.tcar *{box-sizing:border-box}
.tcar a{text-decoration:none}
.tcar-svg{width:18px;height:18px;flex:none}
.tcar-crumbs{display:flex;flex-wrap:wrap;gap:6px;align-items:center;font-size:13px;color:#7d857a;margin:0 0 18px}
.tcar-crumbs a{color:#5b665e!important}
.tcar-crumbs em{font-style:normal;color:#7d857a}
.tcar-col{min-width:0}
.tcar-pill{display:inline-block;background:#1f4a33;color:#fff!important;font-size:12px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;padding:6px 11px;border-radius:5px}
.tcar-on .tcar-title:not(#x){margin:14px 0 10px!important;font:700 clamp(2rem,3.4vw,2.85rem)/1.12 Georgia,"Times New Roman",serif!important;color:#1f2a22!important;letter-spacing:-.012em}
.tcar-on .tcar-dek{margin:0 0 18px!important;font-size:18px;line-height:1.55;color:#3d4a40}
.tcar-by{display:flex;align-items:center;gap:12px;flex-wrap:wrap;padding:0 0 18px}
.tcar-av{width:48px;height:48px;border-radius:50%;object-fit:cover;flex:none;background:#f1ece0}
.tcar-byw{display:flex;flex-direction:column;gap:3px;font-size:13px;color:#6b7368}
.tcar-byw b{color:#1f2a22;font-size:14px}
.tcar-byw b a{color:#1f2a22!important}
.tcar-meta{margin-left:auto;display:flex;align-items:center;gap:18px;font-size:13px;color:#5b665e}
.tcar-meta>*{display:inline-flex;align-items:center;gap:6px;color:#5b665e!important}
.tcar-on .tcar-save{background:none!important;border:0!important;padding:0!important;color:#7a1a31!important;font:700 13px Arial,sans-serif!important;cursor:pointer;display:inline-flex;align-items:center;gap:6px;box-shadow:none!important}
.tcar-save.on svg{fill:currentColor}
.tcar-hero{margin:0 0 26px!important}
.tcar-hero img{width:100%;height:auto;max-height:520px;object-fit:cover;border-radius:12px;display:block}
.tcar-hero figcaption{font-size:12px;color:#7d857a;margin-top:6px}
.tcar-grid{display:grid;grid-template-columns:minmax(0,1fr) 320px;gap:36px;align-items:start}
.tcar-main{display:grid;grid-template-columns:52px minmax(0,1fr);gap:20px;align-items:start}
.tcar-share{position:sticky;top:110px;display:flex;flex-direction:column;align-items:center;gap:10px;font-size:12px;color:#5b665e}
.tcar-share a,.tcar-on .tcar-share button{width:40px;height:40px;border-radius:50%;display:grid;place-items:center;color:#fff!important;border:0!important;padding:0!important;cursor:pointer;box-shadow:none!important}
.tcar-share .fb{background:#1877f2}.tcar-share .x{background:#111}.tcar-share .wa{background:#25d366}.tcar-share .li{background:#0a66c2}
.tcar-on .tcar-share .cp{background:#2f3a33!important}
.tcar-share .tcar-svg{width:19px;height:19px}
.tcar-body{min-width:0;font-size:17px;line-height:1.75;color:#2f3a33}
.tcar-on .tcar-body h2{font:700 1.5rem/1.3 Georgia,serif!important;color:#1f2a22!important;margin:1.8em 0 .5em!important}
.tcar-on .tcar-body h3{font:700 1.18rem/1.35 Georgia,serif!important;color:#1f2a22!important;margin:1.4em 0 .4em!important}
.tcar-on .tcar-body blockquote{position:relative;margin:1.6em 0!important;padding:18px 22px 18px 62px!important;background:#f3f1ea!important;border:0!important;border-left:5px solid #1f4a33!important;border-radius:0 10px 10px 0;font-style:normal!important}
.tcar-on .tcar-body blockquote:before{content:"\201C";position:absolute;left:18px;top:6px;font:700 3.2rem/1 Georgia,serif;color:#1f4a33}
.tcar-on .tcar-body blockquote p{font-size:17px;line-height:1.6;color:#3d4a40;margin:0!important}
.tcar-ask{display:flex;align-items:center;gap:16px;background:#eef3ee;border:1px solid #dfe8df;border-radius:12px;padding:18px 20px;margin:1.8em 0}
.tcar-aski{width:40px;height:40px;padding:9px;border-radius:50%;background:#fff;color:#1f4a33;flex:none}
.tcar-ask div{flex:1;display:flex;flex-direction:column;gap:3px;font-size:14px;line-height:1.45;color:#4d574f}
.tcar-ask b{font-size:16px;color:#1f2a22}
.tcar-btn,.tcar-on .tcar-btn:not(#x){display:inline-flex;align-items:center;justify-content:center;gap:8px;padding:11px 18px;border-radius:6px;background:#1f4a33!important;color:#fff!important;border:1px solid #1f4a33!important;font:700 14px/1 Arial,sans-serif!important;cursor:pointer;white-space:nowrap;text-decoration:none!important;box-shadow:none!important}
.tcar-on .tcar-btn.ghost:not(#x){background:#fff!important;color:#7a1a31!important;border-color:#7a1a31!important}
.tcar-on .tcar-btn.gold:not(#x){background:#e8c48a!important;border-color:#e8c48a!important;color:#1f2a22!important}
.tcar-tags{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin:2em 0 1.2em;font-size:14px}
.tcar-tags a{background:#f1eee6;color:#3d4a40!important;padding:7px 13px;border-radius:20px;font-size:13px}
.tcar-author{display:flex;align-items:center;gap:16px;border:1px solid #ece6d6;border-radius:12px;padding:18px 20px;background:#fff;margin-bottom:10px}
.tcar-author .tcar-av{width:64px;height:64px}
.tcar-author div{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px;font-size:13px;color:#6b7368}
.tcar-author b{font-size:16px;color:#1f2a22}
.tcar-on .tcar-author p{margin:4px 0 0!important;font-size:14px;line-height:1.5;color:#4d574f}
.tcar-side{display:flex;flex-direction:column;gap:18px}
.tcar-box{background:#faf8f3;border:1px solid #efe9da;border-radius:12px;padding:18px}
.tcar-on .tcar-side h2{font:700 1.2rem/1.25 Georgia,serif!important;color:#1f2a22!important;margin:0 0 12px!important}
.tcar-side ul,.tcar-side ol{list-style:none;margin:0!important;padding:0!important}
.tcar-rel li{display:flex;gap:12px;padding:8px 0}
.tcar-mi{flex:none;width:96px;height:84px;border-radius:8px;background-size:cover;background-position:center}
.tcar-rel li div{display:flex;flex-direction:column;gap:5px;min-width:0}
.tcar-rel li div a{color:#1f2a22!important;font-weight:700;font-size:14px;line-height:1.35}
.tcar-rel li span{font-size:12px;color:#7d857a}
.tcar-tr li{display:flex;align-items:center;gap:12px;padding:8px 0;border-bottom:1px solid #efe9da}
.tcar-tr li:last-child{border-bottom:0}
.tcar-tr b{flex:none;width:30px;height:30px;border-radius:50%;background:#1f4a33;color:#fff;display:grid;place-items:center;font-size:13px}
.tcar-tr a{color:#1f2a22!important;font-size:14px;line-height:1.35}
.tcar-on .tcar-nl p{margin:0 0 12px!important;font-size:14px;color:#5b665e;line-height:1.5}
.tcar-nf{display:flex;flex-direction:column;gap:10px}
.tcar-nf input[type=email]{width:100%;padding:11px 12px;border:1px solid #d9d3c3;border-radius:6px;font-size:14px;background:#fff}
.tcar-nf label{display:flex;gap:8px;align-items:flex-start;font-size:12px;color:#5b665e;line-height:1.4}
.tcar-nf label input{margin-top:2px}
.tcar-hp{position:absolute!important;left:-9999px!important;width:1px;height:1px;opacity:0}
.tcar-on .tcar-msg{margin:0!important;font-size:13px;color:#1f4a33}
.tcar-join{position:relative;min-height:330px;border-radius:12px;overflow:hidden;background-size:cover;background-position:center;display:flex;align-items:flex-end}
.tcar-join:before{content:"";position:absolute;inset:0;background:linear-gradient(0deg,rgba(20,44,30,.95) 0%,rgba(20,44,30,.6) 55%,rgba(20,44,30,.1) 100%)}
.tcar-join div{position:relative;padding:22px;display:flex;flex-direction:column;gap:10px;align-items:flex-start}
.tcar-on .tcar-join h2{color:#fff!important;font-size:1.5rem!important;margin:0!important}
.tcar-on .tcar-join p{color:#e5ece6;font-size:14px;line-height:1.5;margin:0!important}
@media(max-width:1024px){.tcar-grid{grid-template-columns:1fr}.tcar-side{position:static;display:grid;grid-template-columns:1fr 1fr}}
@media(max-width:720px){.tcar-main{grid-template-columns:1fr}.tcar-share{position:static;flex-direction:row;justify-content:flex-start;order:2;margin-top:6px}.tcar-body{order:1;font-size:16.5px}.tcar-meta{margin-left:0;width:100%;gap:14px}.tcar-side{grid-template-columns:1fr}.tcar-ask{flex-direction:column;align-items:flex-start}.tcar-author{flex-wrap:wrap}.tcar-on .tcar-dek{font-size:16.5px}}
.tcar{max-width:1240px;margin:0 auto;padding:22px 20px 48px}
.tcar-body img{max-width:100%;height:auto;border-radius:8px}
.tcar-body iframe{max-width:100%}
.tcar-body a{color:#7a1a31;text-decoration:underline}
.tcar-col .tcdz-cms{margin-top:28px}`;

export const TCDZ_CSS = String.raw`.tcdz{--g:#1f4a33;--r:#7a1a31;--y:#c98a1b;--ln:#ece6d6;--cr:#fbf6ec;--tx:#29362d;--mu:#6b716c;font-family:Arial,Helvetica,sans-serif;color:var(--tx);box-sizing:border-box}
.tcdz *{box-sizing:border-box}.tcdz [hidden]{display:none!important}.tcdz p{margin:0}.tcdz ul{list-style:none;margin:0;padding:0}.tcdz li{margin:0}.tcdz a{text-decoration:none!important}
.tcdz h2,.tcdz h3{margin:0;color:#1f2a22}
.tcdz-i{width:16px;height:16px;flex:none}
.tcdz-av{width:40px;height:40px;border-radius:50%;object-fit:cover;flex:none;background:#eee5d6}
.tcdz-avph{display:grid;place-items:center;color:var(--mu)}
.tcdz-pill{display:inline-flex;align-items:center;max-width:100%;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:11.5px;font-weight:600;line-height:1;padding:5px 9px;border-radius:999px;color:var(--c);background:color-mix(in srgb,var(--c) 11%,#fff);border:1px solid color-mix(in srgb,var(--c) 18%,#fff)}
.tcdz-st{display:inline-flex;gap:16px;align-items:center;color:var(--mu);font-size:13px;white-space:nowrap}.tcdz-st span{display:inline-flex;align-items:center;gap:5px}.tcdz-st span:nth-child(2) .tcdz-i{color:var(--r)}
.tcdz-tabs{display:flex;gap:8px;flex-wrap:wrap}
.tcdz-tabs button{background:#f1ede4!important;color:#2b332d!important;border:0;border-radius:999px;padding:10px 20px;font:inherit;font-size:15px;cursor:pointer;line-height:1}
.tcdz-tabs button[aria-selected=true]{background:var(--g)!important;color:#fff!important}
.tcdz-tabs.sm button{padding:8px 15px;font-size:13.5px}
.tcdz-more{display:inline-flex;align-items:center;gap:6px;color:var(--r)!important;font-weight:600;font-size:14.5px;white-space:nowrap}
.tcdz-btn{display:inline-flex;align-items:center;justify-content:center;gap:7px;border-radius:7px;padding:11px 18px;font:inherit;font-size:14px;font-weight:700;cursor:pointer;border:0;line-height:1.1;white-space:nowrap}
.tcdz-btn.green{background:var(--g)!important;color:#fff!important}.tcdz-btn.red{background:var(--r)!important;color:#fff!important}
.tcdz-all{display:flex;align-items:center;justify-content:center;gap:8px;width:100%;margin-top:14px;padding:13px;border-radius:8px;background:var(--cr)!important;border:1px solid var(--ln);color:var(--r)!important;font:inherit;font-size:14px;font-weight:600;cursor:pointer}
.tcdz-empty{padding:18px;color:var(--mu);font-size:14px;text-align:center}
.tcdz-sub{font-size:13.5px;color:var(--mu);margin:4px 0 14px!important}
/* 1 homepage */
.tcdz-home{background:linear-gradient(180deg,#f8f3e8,#fbf8f1);border-radius:16px;padding:30px 30px 34px;margin:34px 0}
.tcdz-hh{display:flex;justify-content:space-between;align-items:flex-start;gap:16px;margin-bottom:18px}
.tcdz-home h2{font-size:clamp(1.7rem,2.6vw,2.2rem)!important;color:var(--g)!important;line-height:1.1!important}
.tcdz-hh p{font-size:16px;margin-top:6px!important;color:#2b332d}
.tcdz-cards{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px;margin-top:20px}
.tcdz-card{background:#fff;border:1px solid var(--ln);border-radius:12px;padding:18px;display:flex;flex-direction:column;gap:10px;min-width:0}
.tcdz-card h3{font-size:19px!important;line-height:1.25!important}.tcdz-card h3 a{color:#1f2a22!important}.tcdz-card h3 a:hover{color:var(--r)!important}
.tcdz-ex{font-size:13.5px;color:var(--mu);line-height:1.45;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.tcdz-by{display:flex;gap:10px;align-items:center;margin-top:auto;padding-bottom:12px;border-bottom:1px solid var(--ln)}.tcdz-by .tcdz-av{width:36px;height:36px}
.tcdz-by span{display:flex;flex-direction:column;font-size:14px}.tcdz-by small{color:var(--mu);font-size:12.5px}
/* rows (category + all) */
.tcdz-rows{display:block}
.tcdz-row{display:flex;align-items:center;gap:14px;padding:14px 4px;border-bottom:1px solid var(--ln)}
.tcdz-row:last-child{border-bottom:0}
.tcdz-rm{flex:1;min-width:0}
.tcdz-rt{display:flex;align-items:flex-start;gap:10px}.tcdz-rt .tcdz-pill,.tcdz-rt .tcdz-pin,.tcdz-rt .tcdz-ans{flex:none;margin-top:1px}.tcdz-rt a{min-width:0}.tcdz-rt a{color:#1f2a22!important;font-size:15px;font-weight:600;line-height:1.3}.tcdz-rt a:hover{color:var(--r)!important}
.tcdz-rb{display:flex;align-items:center;gap:6px;color:var(--mu);font-size:12.5px;margin-top:4px}.tcdz-rb .tcdz-av{width:16px;height:16px}
.tcdz-pinic{color:var(--r)}
.tcdz-pin{display:inline-flex;align-items:center;gap:4px;background:var(--g);color:#fff;font-size:11.5px;font-weight:700;padding:4px 8px;border-radius:5px}.tcdz-pin .tcdz-i{width:12px;height:12px}
.tcdz-ans{display:inline-flex;align-items:center;gap:3px;color:var(--g);font-size:12px;font-weight:600}.tcdz-ans .tcdz-i{width:13px;height:13px}
.tcdz-row .tcdz-ex{margin-top:3px!important}
.tcdz-thumb{width:52px;height:40px;border-radius:6px;background:#eee5d6 center/cover;flex:none}
.tcdz-date{width:46px;flex:none;text-align:center;border:1px solid var(--ln);border-radius:8px;font-size:11px;text-transform:uppercase;color:var(--r);padding:4px 0}.tcdz-date b{display:block;font-size:17px;color:#1f2a22}
.tcdz-res a{display:flex;justify-content:space-between;align-items:center;width:100%;color:#1f2a22!important;font-weight:600}
/* 2 category panel */
.tcdz-wrap{max-width:1290px;margin:10px auto 40px;padding:0 20px}
.tcdz-catp{background:#fff;border:1px solid var(--ln);border-radius:14px;overflow:hidden}
.tcdz-cph{display:flex;justify-content:space-between;gap:20px;align-items:flex-end;padding:26px 26px 22px;background:linear-gradient(110deg,#1f4a33,#2d5a40 60%,#5c2333);color:#fff}
.tcdz-cph h2{color:#fff!important;font-size:clamp(1.5rem,2.4vw,2rem)!important}.tcdz-cph p{color:#e9efe9;margin-top:6px!important;font-size:15px}
.tcdz-cpf{display:flex;flex-direction:column;align-items:flex-end;gap:8px}.tcdz-cpf small{color:#e9efe9;font-size:12.5px;white-space:nowrap}
.tcdz-follow{display:inline-flex;align-items:center;gap:6px;background:var(--r)!important;color:#fff!important;border:0;border-radius:7px;padding:9px 16px;font:inherit;font-size:14px;font-weight:600;cursor:pointer}
.tcdz-follow.on{background:#fff!important;color:var(--g)!important}
.tcdz-cpbar{display:flex;justify-content:space-between;align-items:center;gap:12px;padding:10px 22px;border-bottom:1px solid var(--ln);flex-wrap:wrap}
.tcdz-utabs{display:flex;gap:4px}.tcdz-utabs button{background:none!important;border:0;border-bottom:2px solid transparent;color:#3b423d!important;font:inherit;font-size:14px;padding:12px 12px;cursor:pointer}
.tcdz-utabs button[aria-selected=true]{color:var(--r)!important;border-color:var(--r);font-weight:600}
.tcdz-catp [data-panel]{padding:6px 22px 22px}
/* 3 comments */
.tcdz-cms{background:#fff;border:1px solid var(--ln);border-radius:14px;padding:22px;margin:26px 0 10px}
.tcdz-cmsh{display:flex;align-items:center;gap:10px}.tcdz-cmsh h2{display:flex;align-items:center;gap:9px;font-size:22px!important;color:var(--g)!important}.tcdz-cmsh .tcdz-i{width:24px;height:24px}
.tcdz-badge{background:var(--r);color:#fff;font-size:12px;font-weight:700;border-radius:999px;padding:3px 9px}
.tcdz-new{display:flex;gap:12px;align-items:flex-start}
.tcdz-newb{flex:1;min-width:0}.tcdz-newb textarea{width:100%;min-height:62px;border:1px solid #ddd5c5;border-radius:8px;padding:11px 12px;font:inherit;font-size:14px;resize:vertical;background:#fff}
.tcdz-newb textarea:focus{outline:2px solid rgba(31,74,51,.2);border-color:var(--g)}
.tcdz-replying{font-size:12.5px;color:var(--mu);margin-top:5px!important}.tcdz-replying button{background:none!important;border:0;color:var(--r)!important;cursor:pointer;font:inherit;font-size:12.5px;text-decoration:underline}
.tcdz-new .tcdz-btn{align-self:stretch;padding:0 20px;min-height:62px}
.tcdz-note{font-size:13px;color:var(--mu);margin-top:10px!important}.tcdz-note a{color:var(--r)!important;font-weight:600}
.tcdz-cmbar{display:flex;justify-content:space-between;align-items:center;gap:10px;margin:22px 0 6px;flex-wrap:wrap}
.tcdz-sort{font-size:13px;color:var(--mu);border:1px solid var(--ln);border-radius:7px;padding:6px 10px;display:flex;align-items:center;gap:6px}.tcdz-sort select{border:0;font:inherit;font-size:13px;background:none;color:#1f2a22;padding:0}
.tcdz-cml>li{border-bottom:1px solid var(--ln)}.tcdz-cml>li:last-child{border-bottom:0}
.tcdz-cm{display:flex;gap:12px;padding:16px 0}
.tcdz-cmb{flex:1;min-width:0}
.tcdz-cmh{display:flex;align-items:center;gap:8px}.tcdz-cmh b{font-size:14.5px;color:#1f2a22}.tcdz-cmh small{color:var(--mu);font-size:12.5px}
.tcdz-dots{margin-left:auto;color:var(--mu)!important;display:inline-flex}
.tcdz-cmt{font-size:14px;line-height:1.5;color:#3b423d;margin-top:3px;overflow-wrap:anywhere}.tcdz-cmt p{margin:0 0 6px!important}
.tcdz-cma{display:flex;gap:18px;margin-top:8px}
.tcdz-cma button{display:inline-flex;align-items:center;gap:5px;background:none!important;border:0;padding:0;color:#3b423d!important;font:inherit;font-size:13px;cursor:pointer}
.tcdz-like.on{color:var(--r)!important}.tcdz-like.on .tcdz-i{fill:currentColor}
ul.tcdz-kids{margin:4px 0 0!important;border-left:2px solid var(--ln);padding-left:14px!important}.tcdz-cm.reply{padding:10px 0}
/* 4 all discussions */
.tcdz-board{display:grid;grid-template-columns:250px minmax(0,1fr);gap:20px;margin:22px 0 30px;align-items:start}.tcdz-board>*{min-width:0}
.tcdz-cats{background:#fff;border:1px solid var(--ln);border-radius:12px;padding:16px 12px;position:sticky;top:96px}
.tcdz-cats h3{font-size:16px!important;padding:0 8px 10px;font-family:inherit!important}
.tcdz-cats a{display:flex;align-items:center;gap:10px;padding:9px 10px;border-radius:8px;color:#2b332d!important;font-size:14px}
.tcdz-cats a:hover{background:#f6f2e9}.tcdz-cats a.on{background:#eef3ef;color:var(--g)!important;font-weight:700;box-shadow:inset 3px 0 0 var(--g)}
.tcdz-cats span{flex:1;min-width:0;line-height:1.25}.tcdz-cats em{font-style:normal;font-size:12.5px;color:var(--mu)}
.tcdz-ci{width:18px;text-align:center;color:var(--c,var(--g));font-size:14px;flex:none;display:inline-flex;justify-content:center}.tcdz-ci .tcdz-i{width:16px;height:16px}
.tcdz-allm{background:#fff;border:1px solid var(--ln);border-radius:12px;overflow:hidden}
.tcdz-allh{display:flex;justify-content:space-between;align-items:center;gap:16px;padding:22px 22px 18px;background:linear-gradient(180deg,#eef3ec,#f7f8f2)}
.tcdz-allh h2{font-size:clamp(1.5rem,2.3vw,1.95rem)!important;color:var(--g)!important;line-height:1.1!important}.tcdz-allh p{color:#2b332d;margin-top:5px!important;font-size:15px}
.tcdz-filt{display:grid;grid-template-columns:minmax(0,1fr) 150px 140px 42px;gap:10px;padding:14px 22px;border-bottom:1px solid var(--ln)}
.tcdz-filt select,.tcdz-srch{border:1px solid #ddd5c5;border-radius:7px;background:#fff;font:inherit;font-size:14px;color:#1f2a22;height:42px}
.tcdz-filt select{padding:0 10px}
.tcdz-srch{display:flex;align-items:center;gap:8px;padding:0 12px;flex-direction:row-reverse}.tcdz-srch input{border:0!important;outline:0;flex:1;min-width:0;font:inherit;font-size:14px;background:none;padding:0!important;height:40px;box-shadow:none!important}
.tcdz-view{border:1px solid #ddd5c5;border-radius:7px;background:#fff!important;color:var(--g)!important;cursor:pointer;display:grid;place-items:center;padding:0}
.tcdz-view[aria-pressed=true]{background:#eef3ef!important}
.tcdz-allrows{padding:4px 22px 6px!important;margin:0!important}.tcdz-filt{margin:0!important}
.tcdz-allrows.compact .tcdz-av{display:none}.tcdz-allrows.compact .tcdz-row{padding:10px 4px}.tcdz-allrows.compact .tcdz-ex{display:none}
.tcdz-allm>.tcdz-all{width:auto;margin:6px 22px 22px}
.tcdz-allrows .tcdz-rt .tcdz-pill{flex:none}
body.tcdz-forum #wpforo .wpforo-content>*:not(.wpf-topic-create),body.tcdz-forum #wpforo .wpforo-subtop,body.tcdz-forum #wpforo .wpf-head-bar,body.tcdz-forum #wpforo .wpfl-3,body.tcdz-forum #wpforo .wpf-sbtn,body.tcdz-forum #wpforo .wpf-subforum-sep,body.tcdz-forum #wpforo #wpforo-menu,body.tcdz-forum #wpforo #wpforo-footer,body.tcdz-forum #wpforo .wpf-clear{display:none!important}
body.tcdz-forum .tcdz-wpf #wpforo{margin-top:0}
body.tcdz-forum .content-container.site-container{max-width:1340px!important}body.tcdz-forum article.entry{box-shadow:none!important;background:transparent!important}body.tcdz-forum .entry-content-wrap{padding-left:0!important;padding-right:0!important}body.tcdz-forum .entry-content{max-width:none!important;margin-left:0!important;margin-right:0!important}
/* 5 + 6 boxes */
.tcdz-box{background:#fff;border:1px solid var(--ln);border-radius:12px;padding:18px;margin:0 0 18px}
.tcdz-bh{display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:6px}
.tcdz-bh h2{display:flex;align-items:center;gap:8px;font-size:20px!important;color:var(--g)!important}.tcdz-bh h2 .tcdz-i{width:22px;height:22px}
.tcdz-bh a{display:inline-flex;align-items:center;gap:5px;color:var(--r)!important;font-size:13px;font-weight:600}
.tcdz-recent li{display:grid;grid-template-columns:34px minmax(0,1fr) auto;grid-template-areas:"av t c" "av p c";gap:4px 10px;padding:12px 0;border-bottom:1px solid var(--ln);align-items:start}
.tcdz-recent li:last-child{border-bottom:0}
.tcdz-recent .tcdz-av{grid-area:av;width:34px;height:34px}
.tcdz-recent li>a{grid-area:t;color:#1f2a22!important;font-size:13.5px;font-weight:600;line-height:1.3;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.tcdz-recent .tcdz-pill{grid-area:p;justify-self:start;font-size:10.5px;padding:4px 7px}
.tcdz-rc{grid-area:c;display:flex;flex-direction:column;align-items:flex-end;gap:3px;font-size:12px;color:var(--mu)}.tcdz-rc span{display:inline-flex;gap:3px;align-items:center}.tcdz-rc .tcdz-i{width:14px;height:14px}
.tcdz-rel li a{display:flex;align-items:center;gap:12px;padding:13px 4px;border-bottom:1px solid var(--ln);color:#1f2a22!important}
.tcdz-rel li:last-child a{border-bottom:0}
.tcdz-rel li span{flex:1;min-width:0;display:flex;flex-direction:column;gap:3px}.tcdz-rel b{font-size:14.5px;line-height:1.3;font-weight:600}.tcdz-rel small{font-size:12.5px;color:var(--mu)}
.tcdz-rel li .tcdz-i{color:var(--mu)}.tcdz-rel .tcdz-av{width:38px;height:38px}
.tcdz-relwrap{max-width:760px;margin:28px 0 10px}
.tcdz-toast{position:fixed;left:50%;bottom:28px;transform:translateX(-50%) translateY(16px);background:#1f2a22;color:#fff;padding:10px 16px;border-radius:8px;font:14px Arial,sans-serif;opacity:0;pointer-events:none;transition:.25s;z-index:100001}.tcdz-toast.show{opacity:1;transform:translateX(-50%)}
@media(max-width:980px){.tcdz-cards{grid-template-columns:1fr 1fr}.tcdz-board{grid-template-columns:minmax(0,1fr)}.tcdz-cats{position:static}.tcdz-cats ul{display:flex;overflow-x:auto;gap:6px;padding-bottom:4px}.tcdz-cats li{flex:none}.tcdz-cats a{white-space:nowrap;border:1px solid var(--ln)}.tcdz-cats a.on{box-shadow:none}.tcdz-cats h3{display:none}}
@media(max-width:700px){.tcdz-home{padding:22px 16px;margin:24px 0}.tcdz-hh{flex-direction:column}.tcdz-cards{grid-template-columns:1fr}.tcdz-cph{flex-direction:column;align-items:flex-start}.tcdz-cpf{align-items:flex-start}.tcdz-filt{grid-template-columns:1fr 1fr}.tcdz-srch{grid-column:1/-1}.tcdz-view{display:none}.tcdz-row{flex-wrap:wrap}.tcdz-rt{flex-wrap:wrap;gap:6px}.tcdz-row>.tcdz-st{width:100%;padding-left:54px;gap:14px}.tcdz-allh{flex-direction:column;align-items:flex-start}.tcdz-new{flex-wrap:wrap}.tcdz-new .tcdz-btn{min-height:44px;width:100%}.tcdz-new>.tcdz-av{display:none}.tcdz-utabs button{padding:10px 8px}.tcdz-cpbar .tcdz-btn{width:100%}}`;

/* window.TCDZ = {ajax, nonce, in, signin}; ajax now points at /api/dz/ which speaks the same action protocol. */
export const TCDZ_JS = String.raw`(function(){var C=window.TCDZ||{};
function toast(t){var b=document.querySelector(".tcdz-toast");if(!b){b=document.createElement("div");b.className="tcdz-toast";b.setAttribute("role","status");document.body.appendChild(b)}b.textContent=t;b.classList.add("show");clearTimeout(b._t);b._t=setTimeout(function(){b.classList.remove("show")},2800)}
function post(action,data){var fd=new FormData();fd.append("action",action);fd.append("nonce",C.nonce);Object.keys(data).forEach(function(k){fd.append(k,data[k])});return fetch(C.ajax,{method:"POST",body:fd,credentials:"same-origin"}).then(function(r){return r.json()})}
function get(params){return fetch(C.ajax+"?"+new URLSearchParams(params).toString(),{credentials:"same-origin"}).then(function(r){return r.json()})}
/* tabs */
document.querySelectorAll("[data-tcdz-tabs]").forEach(function(box){box.addEventListener("click",function(e){var b=e.target.closest("[data-tab]");if(!b||!box.contains(b))return;var bar=b.parentNode;bar.querySelectorAll("[data-tab]").forEach(function(x){x.setAttribute("aria-selected",x===b?"true":"false")});box.querySelectorAll(":scope > [data-panel], :scope > .tcdz-cards[data-panel]").forEach(function(p){p.hidden=p.dataset.panel!==b.dataset.tab})})});
/* start a discussion */
document.addEventListener("click",function(e){var s=e.target.closest("[data-tcdz-start]");if(!s)return;var nb=document.getElementById("add_wpftopic");if(nb&&document.body.classList.contains("tcdz-forum")){e.preventDefault();nb.click();var fw=document.querySelector(".wpf-topic-create");if(fw)setTimeout(function(){fw.scrollIntoView({behavior:"smooth",block:"start"})},150);return}if(openM()){e.preventDefault()}});
function openM(){var M=document.querySelector(".tc-cx-modal");if(!M)return false;var ty=M.querySelector(".tc-cx-mtype");if(ty)ty.textContent="discussion";M.querySelectorAll(".tc-cx-mlist a").forEach(function(l){var base=l.getAttribute("data-base")||l.href;l.href=base+"?tc_post=discussion"});M.hidden=false;return true}
/* follow */
document.addEventListener("click",function(e){var b=e.target.closest("[data-tcdz-follow]");if(!b)return;b.disabled=true;post("tcdz_follow",{fid:b.dataset.tcdzFollow}).then(function(r){b.disabled=false;if(!r.ok)return toast("Something went wrong. Please try again.");b.classList.toggle("on",r.on);b.setAttribute("aria-pressed",r.on);b.querySelector("span").textContent=r.on?"Following":"Follow";var n=b.parentNode.querySelector("[data-tcdz-fn]");if(n)n.textContent=r.n;toast(r.on?"You'll get an email when someone starts a new discussion here.":"You've unfollowed this category.")}).catch(function(){b.disabled=false})});
/* all discussions filter */
document.querySelectorAll(".tcdz-allm").forEach(function(m){var root=m.closest("[data-fid]"),f=m.querySelector("[data-tcdz-filt]"),list=m.querySelector(".tcdz-allrows"),more=m.querySelector("[data-tcdz-loadmore]"),page=0,tm;
function load(reset){if(reset)page=0;var p={action:"tcdz_list",fid:root.dataset.fid||0,q:f.q.value,type:f.type.value,sort:f.sort.value,page:page};list.style.opacity=".5";get(p).then(function(r){list.style.opacity="";if(reset)list.innerHTML=r.html||'<li class="tcdz-empty">No discussions match. Try another search or start a new discussion.</li>';else list.insertAdjacentHTML("beforeend",r.html);more.hidden=!r.more})}
f.addEventListener("submit",function(e){e.preventDefault();load(true)});f.q.addEventListener("input",function(){clearTimeout(tm);tm=setTimeout(function(){load(true)},350)});f.type.addEventListener("change",function(){load(true)});f.sort.addEventListener("change",function(){load(true)});
more.addEventListener("click",function(){page++;load(false)});
var v=m.querySelector("[data-tcdz-view]");v.addEventListener("click",function(){var on=v.getAttribute("aria-pressed")!=="true";v.setAttribute("aria-pressed",on);list.classList.toggle("compact",on)});
});
if(location.hash==="#start"&&C.in)setTimeout(openM,300);
/* comments */
document.querySelectorAll(".tcdz-cms").forEach(function(box){var pid=box.dataset.pid,form=box.querySelector("[data-tcdz-new]"),ta=form.querySelector("textarea"),list=box.querySelector(".tcdz-cml"),all=box.querySelector("[data-tcdz-allc]"),rep=form.querySelector(".tcdz-replying"),parent=0,sort="top";
function setSort(s){sort=s;box.querySelectorAll("[data-csort]").forEach(function(b){b.setAttribute("aria-selected",b.dataset.csort===(s==="old"?"new":s)?"true":"false")});box.querySelector("[data-csel]").value=s;get({action:"tcdz_cms",pid:pid,sort:s}).then(function(r){if(r.html){list.innerHTML=r.html;all.hidden=r.roots<=3}})}
box.addEventListener("click",function(e){var b=e.target.closest("button,[data-signin]");if(!b||!box.contains(b))return;
if(b.dataset.signin){e.preventDefault();location.href=C.signin+encodeURIComponent("#tcdz-comments");return}
if(b.dataset.csort){setSort(b.dataset.csort);return}
if(b.hasAttribute("data-tcdz-allc")){list.querySelectorAll(".tcdz-xtra").forEach(function(x){x.hidden=false});b.hidden=true;return}
if(b.dataset.tcdzLike){b.disabled=true;post("tcdz_like",{postid:b.dataset.tcdzLike}).then(function(r){b.disabled=false;if(!r.ok)return;b.classList.toggle("on",r.on);b.setAttribute("aria-pressed",r.on);b.querySelector("span").textContent=r.n}).catch(function(){b.disabled=false});return}
if(b.dataset.tcdzReply){parent=+b.dataset.tcdzReply;rep.hidden=false;rep.innerHTML="Replying to <b></b> · <button type=\"button\" data-cancel=\"1\">Cancel</button>";rep.querySelector("b").textContent=b.dataset.name;ta.focus();form.scrollIntoView({behavior:"smooth",block:"center"});return}
if(b.dataset.cancel){parent=0;rep.hidden=true;return}});
box.querySelector("[data-csel]").addEventListener("change",function(e){setSort(e.target.value)});
form.addEventListener("submit",function(e){e.preventDefault();var t=ta.value.trim();if(t.length<2){ta.focus();return toast("Please write a comment first.")}var btn=form.querySelector("button[type=submit]");btn.disabled=true;btn.textContent="Posting…";post("tcdz_comment",{pid:pid,body:t,parent:parent,sort:"new"}).then(function(r){btn.disabled=false;btn.textContent="Post Comment";if(!r.ok)return toast(r.msg||"Couldn't post. Please try again.");ta.value="";parent=0;rep.hidden=true;if(r.html){list.innerHTML=r.html;sort="new";box.querySelectorAll("[data-csort]").forEach(function(b){b.setAttribute("aria-selected",b.dataset.csort==="new"?"true":"false")});box.querySelector("[data-csel]").value="new";all.hidden=r.roots<=3}box.querySelector("[data-tcdz-n]").textContent=r.n;toast(r.msg||"Thanks for joining the conversation!")}).catch(function(){btn.disabled=false;btn.textContent="Post Comment";toast("Couldn't post. Please try again.")})});
if(location.hash==="#tcdz-comments"&&C.in)setTimeout(function(){ta.focus()},400)});
})();`;
