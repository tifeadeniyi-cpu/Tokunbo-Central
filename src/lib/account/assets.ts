// My account dashboard styles and script, copied verbatim from WordPress snippets 88 (tcdb), 175 (tcrw) and 210 (tcdr).
export const TCDB_CSS = String.raw`body.tcdb-on .content-container.site-container{max-width:1400px!important;padding:0!important}
body.tcdb-on .content-area,body.tcdb-on .site-main{margin:0!important;padding:0!important}
body.tcdb-on article.entry{margin:0!important;box-shadow:none!important;background:transparent!important}
body.tcdb-on .entry-content-wrap{padding:0!important}
body.tcdb-on .entry-content{max-width:none!important;margin:0!important}
body.tcdb-on .entry-hero,body.tcdb-on .entry-header,body.tcdb-on .tc-banner-sec,body.tcdb-on .tc-cxbar{display:none!important}
.tcdb{font-family:Arial,Helvetica,sans-serif;color:#29362d;max-width:1340px;margin:0 auto;padding:0 22px 36px;--g:#1f4a33;--r:#7a1a31;--ln:#ece6d6;--cr:#fffdf8}
.tcdb *{box-sizing:border-box}
.tcdb a{text-decoration:none!important}
.tcdb h1,.tcdb h2,.tcdb h3,.tcdb h4{margin:0;color:#1f2a22}
.tcdb-svg{width:20px;height:20px;flex:none}
.tcdb p{margin:0}
.tcdb form{margin:0}
/* hero */
.tcdb-hero{position:relative;margin:0 -22px;min-height:250px;background:linear-gradient(90deg,#163826 0%,#163826 46%,rgba(22,56,38,.75) 60%,rgba(22,56,38,0) 80%),var(--hi) 75% 30%/62% auto no-repeat,#163826;color:#e8efe9;display:flex;align-items:center;justify-content:space-between;overflow:hidden;padding:30px 44px}
.tcdb-hero:before{content:"";position:absolute;left:-40px;top:-40px;width:260px;height:330px;background:radial-gradient(circle at 30% 30%,rgba(255,255,255,.07),transparent 60%);pointer-events:none}
.tcdb-ht{display:flex;align-items:center;gap:26px;position:relative;z-index:1;max-width:640px}
.tcdb-av{width:150px;height:150px;border-radius:50%;border:5px solid #fff;object-fit:cover;flex:none;background:#ddd}
.tcdb-wb{font:400 22px Georgia,serif;color:#e3b04b}
.tcdb-nm{display:flex;align-items:center;gap:16px;flex-wrap:wrap;margin:2px 0 8px}
.tcdb-nm h1{color:#fff!important;font-size:clamp(2rem,3.4vw,2.8rem)!important;line-height:1.05!important}
.tcdb-ep{display:inline-flex;align-items:center;gap:7px;border:1.5px solid rgba(255,255,255,.75);color:#fff!important;border-radius:7px;padding:7px 13px;font-size:13.5px;font-weight:700}
.tcdb-ep:hover{background:#fff;color:var(--g)!important}
.tcdb-ep .tcdb-svg{width:16px;height:16px}
.tcdb-hm{display:flex;gap:22px;flex-wrap:wrap;font-size:14.5px}
.tcdb-hm span{display:flex;align-items:center;gap:6px}.tcdb-hm .tcdb-svg{width:17px;height:17px}
.tcdb-bio{margin-top:12px!important;font-size:14px;color:#cfdbd2}
.tcdb-bio a{color:#e3b04b!important;text-decoration:underline!important}
.tcdb-script{position:relative;z-index:1;font:italic 600 24px/1.25 Georgia,serif;color:#1f2a22;background:#fbf6ea;padding:14px 22px;border-radius:4px;transform:rotate(-6deg);box-shadow:0 8px 20px rgba(0,0,0,.25);text-align:right;flex:none}
.tcdb-note{background:#e9f4ec;border:1px solid #b9dcc4;border-radius:8px;padding:11px 14px;font-size:14px;margin:16px 0 0}
/* grid */
.tcdb-g{display:grid;grid-template-columns:230px minmax(0,1fr) 290px;gap:22px;margin-top:22px;align-items:start}
.tcdb-nav{grid-row:1/span 2}
.tcdb-stats{grid-column:2/4}
.tcdb-cards{margin-top:0!important}
.tcdb-nav nav{display:flex;flex-direction:column;gap:2px;position:sticky;top:20px}
.tcdb-nav a{display:flex;align-items:center;gap:11px;padding:10px 14px;border-radius:8px;color:#2b332d!important;font-size:14px}
.tcdb-nav a .tcdb-svg{color:#3e4a41}
.tcdb-nav a:hover{background:#f3f0e7}
.tcdb-nav a.on{background:#e8eee8;color:#1f2a22!important;font-weight:700}
.tcdb-nav a.red,.tcdb-nav a.red .tcdb-svg{color:var(--r)!important}
.tcdb-nav small{display:block;border-top:1px solid var(--ln);margin:12px 0 4px;padding:14px 14px 0;color:#7d857a;font-size:12px}
/* stats */
.tcdb-stats{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:14px}
.tcdb-st{display:flex;align-items:flex-start;gap:14px;border:1px solid var(--ln);border-radius:12px;padding:16px;background:#f3f7f3;color:#1f2a22!important}
.tcdb-st.y{background:#fdf6ea}.tcdb-st.r{background:#fdf1f1}.tcdb-st.o{background:#fdf5e8}
.tcdb-st .ic{width:48px;height:48px;border-radius:50%;display:flex;align-items:center;justify-content:center;flex:none;background:var(--g);color:#fff}
.tcdb-st.y .ic{background:#f5e3c4;color:#8a5a12}.tcdb-st.r .ic{background:var(--r)}.tcdb-st.o .ic{background:#e2a33a}
.tcdb-st .ic .tcdb-svg{width:24px;height:24px}
.tcdb-st b{display:block;font:700 28px/1 Georgia,serif}
.tcdb-st div>span{display:block;font-size:14.5px;margin:4px 0 10px}
.tcdb-st em{display:inline-flex;align-items:center;gap:5px;font-style:normal;font-weight:700;font-size:12.5px;color:var(--g)}
.tcdb-st.y em,.tcdb-st.r em,.tcdb-st.o em{color:var(--r)}
.tcdb-st em .tcdb-svg{width:14px;height:14px}
.tcdb-st:hover{box-shadow:0 8px 20px rgba(31,42,34,.08)}
/* cards */
.tcdb-cards{display:grid;grid-template-columns:1fr 1fr;gap:16px;margin-top:16px}
.tcdb-card{display:flex;background:#fff;border:1px solid var(--ln);border-radius:12px;overflow:hidden;min-height:200px;scroll-margin-top:110px}
.tcdb-card.wide{grid-column:1/-1;min-height:160px}
.tcdb-ci{width:34%;max-width:170px;flex:none;background:#eee 50% 50%/cover no-repeat}
.tcdb-card.wide .tcdb-ci{max-width:150px}
.tcdb-cb{padding:16px 18px;display:flex;flex-direction:column;flex:1;min-width:0}
.tcdb-cb h2{font-size:1.3rem!important;line-height:1.2;margin-bottom:6px!important}
.tcdb-meta{font-size:13.5px;color:#4f5751;margin-bottom:8px!important}
.tcdb-cb>p:not(.tcdb-meta){font-size:13.5px;line-height:1.45;color:#5b625c}
.tcdb-acts{margin-top:auto;padding-top:14px;display:flex;flex-wrap:wrap;align-items:center;gap:10px 14px}
.tcdb-b1,.tcdb-b2,.tcdb-b3{display:inline-flex;align-items:center;justify-content:center;gap:8px;border-radius:6px;padding:9px 16px;font:700 13.5px Arial,Helvetica,sans-serif;cursor:pointer;line-height:1.2}
.tcdb-b1{background:var(--g);color:#fff!important;border:0}.tcdb-b1:hover{background:#163826}
.tcdb-b1.red{background:var(--r)}.tcdb-b1.red:hover{background:#5e1225}
.tcdb-b1.full{width:100%;padding:12px}
.tcdb-b2{border:1.5px solid var(--r);color:var(--r)!important;background:#fff}.tcdb-b2:hover{background:var(--r);color:#fff!important}
.tcdb-b3{border:1.5px solid #1f2a22;color:#1f2a22!important;background:#fff}.tcdb-b3:hover{background:#1f2a22;color:#fff!important}
.tcdb-b3.red{border-color:var(--r);color:var(--r)!important}.tcdb-b3.red:hover{background:var(--r);color:#fff!important}
.tcdb-b1 .tcdb-svg,.tcdb-b2 .tcdb-svg,.tcdb-b3 .tcdb-svg{width:15px;height:15px}
.tcdb a.tcdb-ul,.tcdb .tcdb-bio a{text-decoration:underline!important}
.tcdb .tcdb-setg button.tcdb-b3{background:#fff!important;border:1.5px solid #1f2a22!important;color:#1f2a22!important;border-radius:6px!important;padding:9px 16px!important;box-shadow:none!important;font:700 13.5px Arial,Helvetica,sans-serif!important}
.tcdb .tcdb-setg button.tcdb-b3.red{border-color:#7a1a31!important;color:#7a1a31!important}
.tcdb .tcdb-setg button.tcdb-b3:hover{background:#1f2a22!important;color:#fff!important}.tcdb .tcdb-setg button.tcdb-b3.red:hover{background:#7a1a31!important;color:#fff!important}
.tcdb-ul{font-size:13px;font-weight:700;color:#1f2a22!important;text-decoration:underline!important}
.tcdb-ls{list-style:none;margin:2px 0 0;padding:0}
.tcdb-ls li{display:flex;flex-wrap:wrap;align-items:center;gap:2px 10px;padding:7px 0;border-bottom:1px solid #f1ece0;font-size:13px}
.tcdb-ls li>a,.tcdb-ls li>b{font-weight:700;color:#1f2a22!important}
.tcdb-ls small{color:#7d857a;font-size:12px}.tcdb-ls small a{color:var(--r)!important}
.tcdb-ls li>span{flex-basis:100%;color:#5b625c}
.tcdb-ls form{margin-left:auto}
.tcdb-ls button,.tcdb-mini{margin-left:auto;background:#f3efe4!important;color:#1f2a22!important;border:0!important;border-radius:5px!important;padding:4px 9px!important;font:700 11.5px Arial,sans-serif!important;cursor:pointer}
/* right */
.tcdb-r{display:flex;flex-direction:column;gap:18px}
.tcdb-box{background:#fff;border:1px solid var(--ln);border-radius:12px;padding:18px}
.tcdb-box h3{font-size:1.2rem!important;margin-bottom:12px!important}
.tcdb-box h3.qa{display:flex;align-items:center;gap:8px}.tcdb-box h3.qa .tcdb-svg{color:#e2a33a}
.tcdb-pc{text-align:center}
.tcdb-ring{position:relative;width:120px;height:120px;margin:4px auto 10px}
.tcdb-ring svg{width:100%;height:100%}
.tcdb-ring b{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font:700 24px Georgia,serif;color:#1f2a22}
.tcdb-pc h4{font-size:1.15rem!important}
.tcdb-pc>p{font-size:12.5px;color:#6b726d;margin:4px 0 12px!important}
.tcdb-todo{list-style:none;margin:0 0 14px;padding:0;text-align:left}
.tcdb-todo li{margin:0}
.tcdb-todo a{display:flex;align-items:center;gap:10px;padding:6px 2px;font-size:13.5px;color:#2b332d!important}
.tcdb-todo i{width:18px;height:18px;border-radius:50%;border:1.6px solid #6b726d;display:flex;align-items:center;justify-content:center;flex:none}
.tcdb-todo .done a{color:#7d857a!important;text-decoration:line-through!important}
.tcdb-todo .done i{background:var(--g);border-color:var(--g);color:#fff}.tcdb-todo .done i .tcdb-svg{width:12px;height:12px}
.tcdb-exp{display:block;border-radius:12px;padding:22px 18px 18px;min-height:200px;color:#fff!important;background:linear-gradient(90deg,rgba(22,38,30,.92) 0%,rgba(22,38,30,.7) 55%,rgba(22,38,30,.15)),var(--hi) 70% 30%/cover no-repeat,#163826}
.tcdb-exp h3{color:#fff!important;font-size:1.55rem!important;line-height:1.1;max-width:230px;hyphens:none;word-break:normal;overflow-wrap:normal}
.tcdb-exp p{font-size:13px;margin:8px 0 16px!important;max-width:190px;color:#e5ece6}
.tcdb-exp span{display:inline-flex;align-items:center;gap:8px;background:#fff;color:#1f2a22;border-radius:6px;padding:10px 16px;font-weight:700;font-size:13.5px}
.tcdb-exp span .tcdb-svg{width:15px;height:15px}
.tcdb-qa{list-style:none;margin:0;padding:0}
.tcdb-qa li{margin:0;border-bottom:1px solid #f1ece0}.tcdb-qa li:last-child{border:0}
.tcdb-qa a{display:flex;align-items:center;gap:12px;padding:9px 0;font-size:13.5px;color:#1f2a22!important}
.tcdb-qa a>.tcdb-svg{margin-left:auto;width:15px;height:15px;color:#7d857a}
.tcdb-qa a:hover>.tcdb-svg{color:var(--r)}
.tcdb-qa span{width:32px;height:32px;border-radius:50%;display:flex;align-items:center;justify-content:center;flex:none;background:#f6ead8;color:#8a5a12}
.tcdb-qa span.r{background:#f6e3d5;color:#8a4a12}.tcdb-qa span.p{background:#f8e6e8;color:var(--r)}.tcdb-qa span.g{background:var(--g);color:#fff}
.tcdb-qa span .tcdb-svg{width:17px;height:17px}
/* settings */
.tcdb-set{background:#fdf8ee;border:1px solid var(--ln);border-radius:14px;padding:22px 24px;margin-top:26px;scroll-margin-top:110px}
.tcdb-seth{display:flex;align-items:center;gap:16px;margin-bottom:18px}
.tcdb-seth>span{width:50px;height:50px;border-radius:50%;background:#fff;border:1px solid var(--ln);display:flex;align-items:center;justify-content:center;color:#1f2a22;flex:none}
.tcdb-seth h2{font-size:1.5rem!important}.tcdb-seth p{font-size:13.5px;color:#5b625c;margin-top:2px!important}
.tcdb-setg{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:14px}
.tcdb-setg>div{background:#fff;border:1px solid var(--ln);border-radius:10px;padding:16px;display:flex;flex-direction:column}
.tcdb-setg h3{display:flex;align-items:center;gap:10px;font:700 14px Arial,Helvetica,sans-serif!important;margin-bottom:8px!important}
.tcdb-setg h3 span{width:38px;height:38px;border-radius:50%;display:flex;align-items:center;justify-content:center;flex:none;background:#e7efe9;color:var(--g)}
.tcdb-setg h3 span.r{background:#f8e6e8;color:var(--r)}
.tcdb-setg p{font-size:12.5px;color:#5b625c;line-height:1.45;margin-bottom:14px!important;flex:1}
.tcdb-setg .tcdb-b3{width:100%}
.tcdb-help{display:flex;align-items:center;gap:26px;margin:26px -22px 0;padding:30px 44px;background:linear-gradient(90deg,#163826,#1f4a33 70%,#6e1d2d);color:#e5ece6}
.tcdb-help .ic{width:84px;height:84px;border-radius:50%;background:#e8b45a;color:#1f2a22;display:flex;align-items:center;justify-content:center;flex:none}
.tcdb-help .ic .tcdb-svg{width:40px;height:40px}
.tcdb-help h2{color:#fff!important;font-size:1.8rem!important}
.tcdb-help p{font-size:14.5px;margin-top:6px!important;max-width:560px}
.tcdb-help>a{margin-left:auto;flex:none;display:inline-flex;align-items:center;gap:10px;background:#fff;color:#1f2a22!important;border-radius:7px;padding:13px 28px;font-weight:700}
@media(max-width:1240px){.tcdb-stats{grid-column:2/3}.tcdb-g{grid-template-columns:210px minmax(0,1fr)}.tcdb-r{grid-column:1/-1;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));align-items:start}.tcdb-stats{grid-template-columns:repeat(2,minmax(0,1fr))}.tcdb-setg{grid-template-columns:repeat(2,minmax(0,1fr))}}
.tcdb [id]{scroll-margin-top:175px!important}body.admin-bar .tcdb [id]{scroll-margin-top:205px!important}
@media(max-width:900px){.tcdb-stats{grid-column:1/-1}.tcdb-g{grid-template-columns:1fr}.tcdb-nav{display:block;grid-row:auto;min-width:0;margin:0 0 6px;overflow-x:auto;-webkit-overflow-scrolling:touch;scrollbar-width:thin}.tcdb-nav nav{flex-direction:row;position:static;gap:6px;width:max-content;padding:2px 2px 10px}.tcdb-nav a{white-space:nowrap;padding:8px 13px;border:1px solid var(--ln);background:#fff;border-radius:999px;font-size:13px}.tcdb-nav a .tcdb-svg{width:15px;height:15px}.tcdb-nav small{display:none}.tcdb-cards{grid-template-columns:1fr}.tcdb-r{grid-template-columns:1fr}.tcdb-script{display:none}}
@media(max-width:760px){
.tcdb{padding:0 12px 24px}
.tcdb-hero{margin:0 -12px;padding:24px 16px;background:linear-gradient(0deg,#163826 45%,rgba(22,56,38,.55)),var(--hi) 70% 20%/cover no-repeat,#163826}
.tcdb-ht{flex-direction:column;align-items:flex-start;gap:14px}
.tcdb-av{width:96px;height:96px;border-width:4px}
.tcdb-stats{grid-template-columns:1fr 1fr;gap:10px}
.tcdb-st{flex-direction:column;gap:8px;padding:14px}
.tcdb-card{flex-direction:column}.tcdb-ci{width:100%;max-width:none!important;height:140px}
.tcdb-setg{grid-template-columns:1fr}
.tcdb-help{margin:22px -12px 0;padding:24px 16px;flex-direction:column;align-items:flex-start;gap:14px}.tcdb-help>a{margin-left:0}
}

/* 2026-10 dashboard refresh: hero stats, section tabs, badges, events, quick-action grid, recent table */
.tcdb-hs{display:flex;flex-wrap:wrap;margin:16px 0 0!important;padding:0!important;list-style:none}
.tcdb-hs li{padding:0 22px;border-left:1px solid rgba(255,255,255,.25);margin:0!important;list-style:none}
.tcdb-hs li:first-child{padding-left:0;border-left:0}
.tcdb-hs b{display:block;font:700 24px/1.1 Georgia,serif;color:#fff}
.tcdb-hs span{font-size:13px;color:#cfdbd2}
.tcdb-hq{position:relative;z-index:1;display:flex;flex-direction:column;align-items:flex-end;gap:18px;flex:none}
.tcdb-pub{display:inline-flex;align-items:center;gap:8px;background:#e3b04b;color:#1f2a22!important;font-weight:700;font-size:14px;padding:11px 20px;border-radius:999px}
.tcdb-pub:hover{background:#f0c25f}
.tcdb-pub .tcdb-svg{width:16px;height:16px}
.tcdb-tabs{display:flex;gap:8px;overflow-x:auto;margin:18px 0 0;padding:2px 0 6px;scrollbar-width:none}
.tcdb-tabs::-webkit-scrollbar{display:none}
.tcdb-tabs a{flex:none;display:inline-flex;align-items:center;gap:7px;padding:9px 16px;border:1px solid #e3dccb;border-radius:999px;background:#fff;color:#2b332d!important;font-size:13.5px;font-weight:600}
.tcdb-tabs a .tcdb-svg{width:16px;height:16px}
.tcdb-tabs a.on{background:#1f4a33;border-color:#1f4a33;color:#fff!important}
.tcdb-tabs a:hover:not(.on){background:#f6f2e8}
.tcdb-bdg{display:inline-grid;place-items:center;min-width:20px;height:20px;padding:0 6px;border-radius:999px;background:#7a1a31;color:#fff!important;font-size:11px;font-weight:700;margin-left:auto;line-height:1}
.tcdb-tabs .tcdb-bdg{margin-left:2px}
.tcdb-bh{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:10px}
.tcdb-bh a{color:#7a1a31!important;font-size:13px;font-weight:700;display:inline-flex;align-items:center;gap:4px}
.tcdb-bh a .tcdb-svg{width:15px;height:15px}
.tcdb-ev{list-style:none;margin:0!important;padding:0!important}
.tcdb-ev li{margin:0!important;border-top:1px solid #efe9dc;list-style:none}
.tcdb-ev li:first-child{border-top:0}
.tcdb-ev a{display:flex;gap:12px;align-items:center;padding:9px 0;color:#1f2a22!important}
.tcdb-ev .dt{flex:none;width:46px;text-align:center;border:1px solid #e7dfcf;border-radius:8px;padding:4px 0;line-height:1.1}
.tcdb-ev .dt small{display:block;font-size:10.5px;text-transform:uppercase;color:#7a1a31;font-weight:700}
.tcdb-ev .dt b{font:700 18px Georgia,serif}
.tcdb-ev .tx{min-width:0}
.tcdb-ev .tx b{display:block;font-size:13.5px;line-height:1.3}
.tcdb-ev .tx small{color:#6b716c;font-size:12.5px}
.tcdb-mt{color:#6b716c;font-size:13.5px}
.tcdb-mt a{color:#1f4a33!important;text-decoration:underline!important}
.tcdb-qg{display:grid!important;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;padding:0!important;margin:0!important;list-style:none}
.tcdb-qg a{overflow-wrap:normal;word-break:normal;hyphens:manual}
.tcdb-qg li{margin:0!important;border:0!important;padding:0!important}
.tcdb-qg a{display:flex!important;flex-direction:column!important;align-items:center!important;justify-content:center;text-align:center;gap:6px!important;padding:12px 4px!important;border:1px solid #ece6d8!important;border-radius:10px;font-size:12px!important;line-height:1.25;height:100%}
.tcdb-qg a:hover{background:#faf7f0}
.tcdb-qg span{position:relative}
.tcdb-qg .tcdb-bdg{position:absolute;top:-8px;right:-12px;min-width:18px;height:18px;font-size:10px;padding:0 5px}
.tcdb-tbl{background:#fff;border:1px solid #ece6d8;border-radius:14px;padding:18px 20px;margin-top:22px}
.tcdb-tbl h2{font:700 22px Georgia,serif}
.tcdb-tbl table{width:100%;border-collapse:collapse;font-size:13.5px;margin:0;border:0}
.tcdb-tbl th{text-align:left;font-weight:600;color:#6b716c;background:#faf7f0;padding:9px 10px;border:0}
.tcdb-tbl td{padding:11px 10px;border:0;border-top:1px solid #f0eadc;vertical-align:middle}
.tcdb-tbl td a{color:#7a1a31!important;font-weight:700;display:inline-flex;align-items:center;gap:3px;white-space:nowrap}
.tcdb-tbl td a .tcdb-svg{width:14px;height:14px}
.tcdb-pill{display:inline-block;padding:3px 10px;border-radius:999px;font-size:12px;font-weight:700}
.tcdb-pill.nw{background:#e3f1e6;color:#1f4a33}.tcdb-pill.rd{background:#f2efe8;color:#6b716c}
@media(max-width:1000px){.tcdb-hq{display:none}}
@media(max-width:900px){.tcdb-tabs{display:none}}
@media(max-width:700px){.tcdb-hs li{padding:0 12px}.tcdb-hs b{font-size:19px}.tcdb-hs span{font-size:12px}.tcdb-tbl{padding:14px}.tcdb-tbl thead{display:none}.tcdb-tbl tr{display:grid;grid-template-columns:1fr auto;gap:3px 10px;padding:10px 0;border-top:1px solid #f0eadc}.tcdb-tbl tr:first-child{border-top:0}.tcdb-tbl td{border:0;padding:0}.tcdb-tbl td:nth-child(1){grid-column:1;font-size:12px;color:#6b716c}.tcdb-tbl td:nth-child(2){grid-column:1/3;grid-row:2;font-weight:600}.tcdb-tbl td:nth-child(3){display:none}.tcdb-tbl td:nth-child(4){grid-row:1;grid-column:2}.tcdb-tbl td:nth-child(5){grid-column:1/3}}`;

export const TCRW_CSS = String.raw`.tcrw-i{width:20px;height:20px;flex:none}
.tcdb-g > .tcrw-main{grid-column:2/3;grid-row:1/span 2}
@media(max-width:1240px){.tcdb-g > .tcrw-main{grid-row:auto}}
@media(max-width:900px){.tcdb-g > .tcrw-main{grid-column:1/-1}}
.tcrw-sw{display:flex;gap:8px;overflow-x:auto;padding:16px 2px 6px;margin:0 0 6px;scrollbar-width:thin}
.tcrw-sw a{display:inline-flex;align-items:center;gap:7px;padding:10px 16px;border-radius:999px;border:1px solid #e3dccb;background:#fff;color:#29362d!important;font:700 14px Arial,sans-serif;white-space:nowrap;position:relative}
.tcrw-sw a:hover{border-color:#1f4a33}
.tcrw-sw a.on{background:#1f4a33;border-color:#1f4a33;color:#fff!important}
.tcrw-sw a em{font:700 10.5px Arial,sans-serif;font-style:normal;text-transform:uppercase;letter-spacing:.05em;background:#fbf1dc;color:#7a5a12;border-radius:999px;padding:2px 7px}
.tcrw-sw a.add{border-style:dashed;color:#7a1a31!important;background:transparent}
.tcrw-sw .tcdb-bdg{position:static;margin-left:2px}
.tcrw-badges{display:flex;flex-wrap:wrap;gap:6px;margin:10px 0 0!important}
.tcrw-badges span{display:inline-flex;align-items:center;gap:5px;padding:5px 10px;border-radius:999px;background:rgba(255,255,255,.14);border:1px solid rgba(255,255,255,.25);color:#fff;font:700 12.5px Arial,sans-serif}
.tcrw-badges .tcrw-i{width:15px;height:15px}
.tcrw-btn{display:inline-flex;align-items:center;gap:8px;padding:11px 18px;border-radius:999px;font:700 14px/1 Arial,sans-serif;border:1.5px solid transparent;cursor:pointer;white-space:nowrap;text-decoration:none!important}
.tcrw-btn.green{background:#1f4a33;color:#fff!important}.tcrw-btn.green:hover{background:#163826}
.tcrw-btn.line{background:#fff;border-color:#1f4a33;color:#1f4a33!important}.tcrw-btn.line:hover{background:#eef3ef}
.tcrw-btn.sm{padding:7px 13px;font-size:13px}
.tcrw-goals{background:linear-gradient(135deg,#f6f1e4,#fffdf8);border:1px solid #e7dcc3;border-radius:18px;padding:22px;margin:0 0 18px}
.tcrw-gh h2{font:700 22px/1.25 'Playfair Display',Georgia,serif!important;margin:0 0 4px!important}
.tcrw-gh p{color:#55605a;font-size:14.5px}
.tcrw-gg{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:10px;margin:16px 0}
.tcrw-go{display:flex;align-items:center;gap:12px;padding:13px 14px;border:1.5px solid #e3dccb;border-radius:14px;background:#fff;cursor:pointer;position:relative}
.tcrw-go input{position:absolute;opacity:0;pointer-events:none}
.tcrw-go .ic{display:grid;place-items:center;width:40px;height:40px;border-radius:12px;background:#eef3ef;color:#1f4a33;flex:none}
.tcrw-go b{display:block;font-size:14.5px;color:#1f2a22}.tcrw-go small{display:block;font-size:12.5px;color:#6b756f;margin-top:2px}
.tcrw-go i{margin-left:auto;display:grid;place-items:center;width:24px;height:24px;border-radius:50%;border:1.5px solid #d6cdb8;color:transparent;flex:none}
.tcrw-go i .tcrw-i{width:15px;height:15px}
.tcrw-go:has(input:checked){border-color:#1f4a33;background:#f3f8f4}.tcrw-go:has(input:checked) i{background:#1f4a33;border-color:#1f4a33;color:#fff}
.tcrw-go.lock{opacity:.85;cursor:default}.tcrw-go.plain{cursor:default;background:#fbf9f3}
.tcrw-gs{margin:0!important}
.tcrw-home,.tcrw-grow{margin:0 0 18px}
.tcrw-hh{display:flex;justify-content:space-between;align-items:center;margin-bottom:10px}
.tcrw-hh h2{font:700 20px 'Playfair Display',Georgia,serif!important}
.tcrw-hh a{font:700 13.5px Arial,sans-serif;color:#1f4a33!important;display:inline-flex;align-items:center;gap:4px}.tcrw-hh .tcrw-i{width:16px;height:16px}
.tcrw-wc{display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:12px}
.tcrw-w{display:flex;align-items:flex-start;gap:12px;padding:16px;border:1px solid #ece6d6;border-radius:16px;background:#fff;color:#29362d!important;transition:border-color .15s,box-shadow .15s}
.tcrw-w:hover{border-color:#cdbf9f;box-shadow:0 8px 22px rgba(31,42,34,.07)}
.tcrw-w .ic{display:grid;place-items:center;width:44px;height:44px;border-radius:13px;background:#1f4a33;color:#fff;flex:none}
.tcrw-w .tx{flex:1;min-width:0}.tcrw-w small{display:block;font:700 11.5px Arial,sans-serif;text-transform:uppercase;letter-spacing:.06em;color:#7a1a31}
.tcrw-w b{display:block;font-size:16px;color:#1f2a22;margin:2px 0 4px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.tcrw-w .ln{display:block;font-size:13.5px;color:#55605a}.tcrw-w .ln .hot{display:inline;font-size:13.5px;color:#7a1a31;margin:0}
.tcrw-w > .tcrw-i{color:#9aa39d;margin-top:12px}
.pg{display:block;height:6px;border-radius:9px;background:#eee8da;overflow:hidden;margin:9px 0 5px}.pg i{display:block;height:100%;background:linear-gradient(90deg,#1f4a33,#4f8a5d);border-radius:9px}
.tcrw-w .sg{font-size:12px;color:#7c857f}
.tcrw-grow h3{font:700 16px Arial,sans-serif;margin:0 0 10px!important}
.tcrw-grow div{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:10px}
.tcrw-grow a{display:flex;gap:10px;align-items:flex-start;padding:13px;border:1px dashed #d9ccb0;border-radius:14px;background:#fffdf8;color:#29362d!important}
.tcrw-grow a:hover{border-style:solid;border-color:#1f4a33}.tcrw-grow .tcrw-i{color:#7a1a31;margin-top:2px}
.tcrw-grow b{display:block;font-size:14px}.tcrw-grow small{display:block;font-size:12.5px;color:#6b756f}
.tcrw-p{margin:0 0 18px}
.tcrw-ph{display:flex;align-items:center;gap:14px;flex-wrap:wrap;background:#fff;border:1px solid #ece6d6;border-radius:18px;padding:18px 20px}
.tcrw-ph > .ic{display:grid;place-items:center;width:54px;height:54px;border-radius:16px;background:#1f4a33;color:#fff;flex:none}.tcrw-ph > .ic .tcrw-i{width:26px;height:26px}
.tcrw-ph > div:nth-child(2){flex:1;min-width:200px}
.tcrw-ph small{font:700 11.5px Arial,sans-serif;text-transform:uppercase;letter-spacing:.07em;color:#7a1a31}
.tcrw-ph h2{font:700 24px/1.2 'Playfair Display',Georgia,serif!important;margin:3px 0!important}
.tcrw-ph p{color:#55605a;font-size:14px}
.tcrw-stg{min-width:220px;flex:0 1 260px}.tcrw-stg .lv{display:inline-block;font:700 12.5px Arial,sans-serif;padding:4px 10px;border-radius:999px;background:#eef3ef;color:#1f4a33}.tcrw-stg small{font:400 12.5px Arial,sans-serif;text-transform:none;letter-spacing:0;color:#6b756f}
.tcrw-pick{display:flex;gap:8px;flex-wrap:wrap;margin:12px 0 0}.tcrw-pick a{padding:7px 13px;border-radius:999px;border:1px solid #e3dccb;background:#fff;font:700 13px Arial,sans-serif;color:#29362d!important}.tcrw-pick a.on{background:#29362d;color:#fff!important;border-color:#29362d}
.tcrw-kpi{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px;margin:14px 0}
.tcrw-kpi > div{background:#fff;border:1px solid #ece6d6;border-radius:16px;padding:14px 16px;display:grid;grid-template-columns:auto 1fr;column-gap:12px;align-items:center}
.tcrw-kpi .ic{grid-row:span 2;display:grid;place-items:center;width:42px;height:42px;border-radius:12px}
.tcrw-kpi .g .ic{background:#e7f0ea;color:#1f4a33}.tcrw-kpi .r .ic{background:#f7e7ea;color:#7a1a31}.tcrw-kpi .y .ic{background:#fbf1dc;color:#8a6414}.tcrw-kpi .p .ic{background:#efeaf6;color:#5b3f86}
.tcrw-kpi b{font:700 24px/1 Arial,sans-serif;color:#1f2a22}.tcrw-kpi small{font-size:12.5px;color:#6b756f}
.tcrw-cols{display:grid;grid-template-columns:1.35fr 1fr;gap:14px}
@media (max-width:1180px){.tcrw-cols{grid-template-columns:1fr}}
.tcrw-box{background:#fff;border:1px solid #ece6d6;border-radius:18px;padding:18px}
.tcrw-box h3{display:flex;align-items:center;gap:8px;font:700 17px Arial,sans-serif!important;margin:0 0 10px!important;color:#1f2a22}.tcrw-box h3 .tcrw-i{color:#7a1a31}
.tcrw-box h3.mt{margin-top:18px!important}
.tcrw-mt{color:#6b756f;font-size:14px;padding:12px 14px;border:1px dashed #e3d9c2;border-radius:12px;background:#fffdf8}.tcrw-mt.sm{padding:0;border:0;background:none;margin-bottom:8px!important}
.tcrw-att{list-style:none!important;margin:0!important;padding:0!important;display:grid;gap:8px}
.tcrw-att li{display:flex;align-items:center;gap:12px;padding:11px 12px;border:1px solid #f0eadc;border-radius:13px;background:#fffdf8;margin:0!important}
.tcrw-att .ic{display:grid;place-items:center;width:36px;height:36px;border-radius:10px;background:#f7e7ea;color:#7a1a31;flex:none}
.tcrw-att .tx{flex:1;min-width:0}.tcrw-att b{display:block;font-size:14.5px;color:#1f2a22}.tcrw-att small{display:block;font-size:12.5px;color:#6b756f;overflow:hidden;text-overflow:ellipsis}
.tcrw-qa{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px}
.tcrw-qa a{display:flex;align-items:center;gap:9px;padding:11px 12px;border:1px solid #ece6d6;border-radius:12px;color:#29362d!important;font:700 13.5px Arial,sans-serif;background:#fff}.tcrw-qa a:hover{border-color:#1f4a33;background:#f3f8f4}.tcrw-qa .tcrw-i{color:#1f4a33}
.tcrw-steps{list-style:none!important;margin:0!important;padding:0!important;display:grid;gap:4px}
.tcrw-steps li{margin:0!important}.tcrw-steps a{display:flex;align-items:center;gap:10px;padding:9px 8px;border-radius:10px;color:#29362d!important;font-size:14px}
.tcrw-steps a:hover{background:#f6f2e8}.tcrw-steps a > .tcrw-i{margin-left:auto;width:16px;height:16px;color:#9aa39d}
.tcrw-steps i{display:grid;place-items:center;width:22px;height:22px;border-radius:50%;border:1.5px solid #d6cdb8;flex:none}.tcrw-steps i .tcrw-i{width:14px;height:14px}
.tcrw-steps .done a{color:#7c857f!important;text-decoration:line-through!important;text-decoration-color:#c9c2b2!important}.tcrw-steps .done i{background:#1f4a33;border-color:#1f4a33;color:#fff}
.tcrw-setup{background:#fff;border:1px solid #ece6d6;border-radius:18px;padding:18px 20px;margin-top:14px}
.tcrw-setup ol{list-style:none!important;margin:0 0 16px!important;padding:0!important;display:grid;gap:10px}
.tcrw-setup li{display:flex;align-items:center;gap:12px;font-size:15px;margin:0!important}.tcrw-setup li b{display:grid;place-items:center;width:30px;height:30px;border-radius:50%;background:#eef3ef;color:#1f4a33;font-size:14px;flex:none}
.tcrw-acts{display:flex;flex-wrap:wrap;gap:10px}
.tcrw-fine{font-size:13px;color:#7c857f;margin-top:14px!important}
.tcrw-ed{background:#fff;border:1px solid #ece6d6;border-radius:18px;padding:18px 20px;margin-top:14px}
.tcrw-edh{display:flex;justify-content:space-between;align-items:center}.tcrw-edh h3{display:flex;gap:8px;align-items:center;font:700 18px Arial,sans-serif!important;margin:0!important}
.tcrw-edn{display:flex;gap:6px;flex-wrap:wrap;margin:12px 0}.tcrw-edn a{padding:6px 12px;border-radius:999px;background:#f6f2e8;font:700 12.5px Arial,sans-serif;color:#29362d!important}
.tcrw-ed fieldset{border:1px solid #f0eadc;border-radius:14px;padding:12px 14px 4px;margin:0 0 12px;scroll-margin-top:120px}
.tcrw-ed legend{font:700 14px Arial,sans-serif;padding:0 6px;color:#7a1a31}
.tcrw-ed label{display:block;margin:0 0 10px}.tcrw-ed label span{display:block;font:700 13px Arial,sans-serif;margin-bottom:4px;color:#29362d}
.tcrw-ed input,.tcrw-ed textarea{width:100%;padding:10px 12px;border:1px solid #ddd4c0;border-radius:10px;font:400 14.5px Arial,sans-serif;background:#fffdf8}
.tcrw-ed input:focus,.tcrw-ed textarea:focus{outline:2px solid #1f4a33;outline-offset:1px;background:#fff}
.tcrw-eds{display:flex;gap:10px;flex-wrap:wrap}
.tcrw-toast{position:fixed;left:50%;bottom:24px;transform:translateX(-50%);background:#1f2a22;color:#fff;padding:10px 16px;border-radius:999px;font:700 14px Arial,sans-serif;z-index:99999}
@media (max-width:900px){.tcrw-kpi{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media (max-width:640px){.tcrw-ph{padding:16px}.tcrw-stg{flex:1 1 100%}.tcrw-att li{flex-wrap:wrap}.tcrw-att .tcrw-btn{margin-left:48px}}`;

export const TCDR_CSS = String.raw`.tcdb-hs .tcdr-hs a{display:flex;flex-direction:column;color:inherit!important;text-decoration:none!important}.tcdb-hs .tcdr-hs b{color:#e8c46a!important}
.tcdr-nav .tcdr-nb{margin-left:auto;background:#fcefd2;color:#8a5f0d;border-radius:999px;padding:1px 8px;font-size:12px;font-weight:700}
.tcdr{display:grid;grid-template-columns:minmax(210px,.8fr) minmax(0,1.5fr);gap:14px;margin:0 0 22px;font-family:Arial,Helvetica,sans-serif}
@media(min-width:900px){.tcdb-hs{flex-wrap:nowrap!important}.tcdb-hs li{flex:none!important;padding-right:15px!important}}
.tcdr *{box-sizing:border-box}.tcdr p{margin:0}.tcdr ul{list-style:none!important;margin:0!important;padding:0!important}.tcdr li{margin:0!important}
.tcdr h2,.tcdr h3{font-family:'Playfair Display',Georgia,serif!important;color:#14201a!important;margin:0!important;text-transform:none!important;letter-spacing:0!important}
.tcdr-tok{display:flex;align-items:center;gap:16px;padding:20px;border-radius:16px;background:linear-gradient(140deg,#1f4a33,#15301f);color:#fff!important;text-decoration:none!important}
.tcdr-coin{width:84px;height:84px;flex:none}.tcdr-tok small{display:block;font:700 14px 'Playfair Display',Georgia,serif;color:#f1e6c8}
.tcdr-tok b{display:block;font:700 40px/1.05 'Playfair Display',Georgia,serif;color:#fff;margin:2px 0 6px}.tcdr-tok em{font-style:normal;font-size:12.5px;color:#e8c46a}
.tcdr-pk{grid-column:1/-1}.tcdr-pk .tcdr-ph{display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:8px}.tcdr-pk ul{display:grid!important;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}
.tcdr-st,.tcdr-pk{background:#fff;border:1px solid #ece6d6;border-radius:16px;padding:18px 20px}
.tcdr-st .hd{display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap}.tcdr-st h2{font-size:21px!important}
.tcdr-pill{display:inline-flex;padding:4px 12px;border-radius:999px;color:#fff;font:700 12.5px Arial,sans-serif}
.tcdr-pb{height:10px;border-radius:999px;background:#ece9e1;margin:16px 0 8px;overflow:hidden}.tcdr-pb i{display:block;height:100%;min-width:4px;border-radius:999px;background:linear-gradient(90deg,#1f4a33,#2c6b46)}
.tcdr-st p{font-size:14px;color:#3c4a41}.tcdr-st p span{color:#6b756f}.tcdr-st .tcdr-tip{font-size:12.5px;color:#6b756f;margin-top:10px}
.tcdr-pk h3{font-size:17px!important}.tcdr-pk li a{display:flex;align-items:center;gap:10px;padding:10px;border:1px solid #f0ebe0;border-radius:12px;background:#fdfbf6;color:#29362d!important;text-decoration:none!important;height:100%}.tcdr-pk li a:hover{border-color:#d9d2c1}
.tcdr-pk li .tcdr-i{width:30px;height:30px;padding:6px;border-radius:9px;background:#f8e0e4;color:#7a1a31;flex:none}.tcdr-pk li:nth-child(2) .tcdr-i{background:#fcefd2;color:#a36a00}.tcdr-pk li:nth-child(3) .tcdr-i{background:#e3f0e6;color:#1f4a33}
.tcdr-pk li span{flex:1;font-size:14px;font-weight:600;min-width:0}.tcdr-pk li small{display:block;font-weight:400;font-size:12px;color:#6b756f}.tcdr-pk li em{font-style:normal;font:700 13px Arial,sans-serif;color:#7a1a31;white-space:nowrap}.tcdr-pk li em:after{content:" tokens";font-weight:400;color:#6b756f}.tcdr-pk li em.ok{color:#1f7a45}
.tcdr-bt{display:flex;gap:8px;flex-wrap:wrap}.tcdr-btn{display:inline-flex;align-items:center;gap:7px;padding:9px 14px;border-radius:10px;background:#7a1a31;color:#fff!important;font:700 13.5px Arial,sans-serif;text-decoration:none!important;border:1.5px solid #7a1a31}.tcdr-btn.ln{background:#fff;color:#14201a!important;border-color:#cfc7b4}.tcdr-btn .tcdr-i{width:15px;height:15px}
@media(max-width:700px){.tcdr{grid-template-columns:minmax(0,1fr)}.tcdr-pk ul{grid-template-columns:minmax(0,1fr)}.tcdr-tok b{font-size:36px}}`;

export const TCRW_JS = String.raw`document.addEventListener('click',function(e){var a=e.target.closest('[data-tcrw-copy]');if(!a)return;e.preventDefault();var u=a.getAttribute('data-tcrw-copy');var done=function(){var t=document.createElement('div');t.className='tcrw-toast';t.textContent='Link copied';document.body.appendChild(t);setTimeout(function(){t.remove()},1800)};if(navigator.share){navigator.share({url:u}).catch(function(){})}else if(navigator.clipboard){navigator.clipboard.writeText(u).then(done)}});`;
