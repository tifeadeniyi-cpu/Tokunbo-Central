// Verbatim styles and scripts from the WordPress Rewards (snippets 199, 207) and Recognition (216) pages.
// Rewards page script posts to /wp-json/tc/v1/tokens/; Recognition script uses window.TCRG (set by the page).
/* eslint-disable */
export const TCRZ_CSS = String.raw`body.tcrz-on .content-container.site-container{max-width:1560px!important}body.tcrz-on .entry-hero,body.tcrz-on .entry-header{display:none!important}
body.tcrz-on article.entry{box-shadow:none!important;background:transparent!important}body.tcrz-on .entry-content-wrap{padding:0!important}
.tcrz{--g:#1f4a33;--gd:#15301f;--r:#7a1a31;--y:#e2b04a;--ln:#ece6d6;--mu:#6b756f;display:grid;grid-template-columns:240px minmax(0,1fr);gap:22px;font-family:Arial,Helvetica,sans-serif;color:#29362d;font-size:15px;padding:10px 0 30px}
.tcrz *{box-sizing:border-box}.tcrz a{text-decoration:none!important}.tcrz p{margin:0}.tcrz ul,.tcrz ol{list-style:none!important;margin:0!important;padding:0!important}.tcrz li{margin:0!important}.tcrz [hidden]{display:none!important}
body.tc-sage main#main .tcrz h1,body.tc-sage main#main .tcrz h2,body.tc-sage main#main .tcrz h3,.tcrz h1,.tcrz h2,.tcrz h3{font-family:'Playfair Display',Georgia,serif!important;color:#14201a;margin:0;letter-spacing:0;text-transform:none}
.tcrz-i{width:18px;height:18px;flex:none}
.tcrz-btn{display:inline-flex!important;align-items:center;justify-content:center;gap:8px;padding:11px 18px!important;border-radius:10px!important;font:700 14px/1.1 Arial,sans-serif!important;border:1.5px solid transparent!important;cursor:pointer;box-shadow:none!important;text-transform:none!important;letter-spacing:0!important;white-space:nowrap}
.tcrz-btn .tcrz-i{width:16px;height:16px}.tcrz-btn.green{background:var(--gd)!important;color:#fff!important}.tcrz-btn.bur{background:var(--r)!important;color:#fff!important}.tcrz-btn.bur:hover{background:#5f1426!important}.tcrz-btn.gold{background:var(--y)!important;color:#14201a!important}
.tcrz-btn.line{background:#fff!important;color:#14201a!important;border-color:#cfc7b4!important}.tcrz-btn.ghost{background:transparent!important;color:#fff!important;border-color:rgba(255,255,255,.7)!important}.tcrz-btn.sm{padding:8px 12px!important;font-size:13px!important}
.tcrz-btn.off{opacity:.55}.tcrz-btn[disabled]{opacity:.5;cursor:not-allowed}
.tcrz-ab{display:flex;gap:10px;flex-wrap:wrap;margin-top:14px}
/* sidebar */
.tcrz-side{display:flex;flex-direction:column;gap:16px;align-self:start;position:sticky;top:90px}
.tcrz-me,.tcrz-nav{background:#f6f3eb;border-radius:16px}.tcrz-me{display:flex;gap:12px;align-items:center;padding:16px}.tcrz-me img{width:56px;height:56px;border-radius:50%;object-fit:cover;flex:none}
.tcrz-me b{display:block;font:700 16px 'Playfair Display',Georgia,serif;color:#14201a}.tcrz-me small{display:block;font-size:12.5px;color:var(--mu);margin:2px 0 6px}.tcrz-me a{display:inline-flex;align-items:center;gap:6px;font:700 13px Arial,sans-serif;color:var(--g)!important}.tcrz-me a .tcrz-i{width:14px;height:14px}
.tcrz-mei{display:grid;place-items:center;width:56px;height:56px;border-radius:50%;background:#e3f0e6;color:var(--g);flex:none}
.tcrz-nav{display:flex;flex-direction:column;padding:8px;margin-top:-6px}.tcrz-nav a{display:flex;align-items:center;gap:14px;padding:11px 12px;border-radius:10px;color:#29362d!important;font-size:14.5px}.tcrz-nav a:hover{background:#ece6d6}.tcrz-nav a.on{background:#e3eadf;color:var(--g)!important;font-weight:700}
.tcrz-eng{background:#f8efd8;border-radius:16px;padding:18px;display:flex;flex-direction:column;gap:10px;overflow:hidden}.tcrz-eng .tr{display:grid;place-items:center;width:48px;height:48px;border-radius:50%;background:#f0cf74;color:#7a5410}
.tcrz-eng h3{font-size:20px!important;line-height:1.15}.tcrz-eng p{font-size:13.5px;color:#4c574f;line-height:1.5}.tcrz-eng .ph{height:150px;border-radius:12px;background:#ddd center/cover;margin:4px 0}.tcrz-eng .tcrz-btn{width:100%}
.tcrz-main{min-width:0;display:flex;flex-direction:column;gap:20px}
/* hero */
.tcrz-hero{position:relative;display:flex;justify-content:space-between;align-items:center;gap:20px;min-height:200px;padding:30px 34px;border-radius:18px;overflow:hidden;color:#fff;background:linear-gradient(90deg,#10291b 0%,rgba(16,41,27,.95) 34%,rgba(16,41,27,.55) 62%,rgba(16,41,27,.25)),var(--bg) center 35%/cover no-repeat}
body.tc-sage main#main .tcrz-hero h1,.tcrz-hero h1{color:#fff!important;font-size:50px!important;line-height:1.05!important}.tcrz-hero h1 span{color:#e8c46a}
.tcrz-hero .tx > p{font:600 22px/1.3 'Playfair Display',Georgia,serif;margin:8px 0 18px!important;max-width:420px}
.tcrz-hero ul{display:flex;flex-wrap:wrap;gap:10px 26px}.tcrz-hero li{display:flex;align-items:center;gap:8px;font-size:14.5px}.tcrz-hero li .tcrz-i{width:28px;height:28px;padding:5px;border-radius:50%;background:rgba(255,255,255,.12);color:#e8c46a}
.tcrz-hero .sc{font-size:34px;line-height:1.1;text-align:right;transform:rotate(-8deg);text-shadow:0 2px 12px rgba(0,0,0,.45);flex:none}
/* top row */
.tcrz-top{display:grid;grid-template-columns:minmax(260px,1fr) minmax(0,2fr) minmax(220px,.9fr);gap:16px}.tcrz-top.out{grid-template-columns:minmax(280px,1.2fr) minmax(0,2fr)}
.tcrz-tok{display:flex;gap:18px;align-items:flex-start;background:linear-gradient(140deg,#1f4a33,#15301f);color:#fff;border-radius:16px;padding:22px}.tcrz-coinxl{width:96px;height:96px;flex:none}
.tcrz-tok small{display:block;font:700 15px 'Playfair Display',Georgia,serif;color:#f1e6c8}.tcrz-tok b{display:block;font:700 46px/1.05 'Playfair Display',Georgia,serif;color:#fff;margin:4px 0 8px}.tcrz-tok b.sm{font-size:26px}
.tcrz-tok p{font-size:13.5px;color:#d9e4dc;line-height:1.45}.tcrz-tok .mt{display:flex;flex-wrap:wrap;gap:6px 14px;margin-top:12px;font-size:12.5px;color:#e8c46a}
.tcrz-card{background:#fff;border:1px solid var(--ln);border-radius:16px;padding:20px}.tcrz-card h2{font-size:21px!important}.tcrz-card .hd{display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:14px}.tcrz-card .hd h2{display:flex;align-items:center;gap:8px}
.tcrz-pill{display:inline-flex;padding:5px 12px;border-radius:999px;background:var(--c);color:#fff;font:700 12.5px Arial,sans-serif}
.tcrz-trk{position:relative;padding:2px 0 0}.tcrz-track{position:relative;display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:4px}
.tcrz-track:before,.tcrz-track:after{content:"";position:absolute;top:21px;left:10%;right:10%;height:4px;border-radius:4px;background:#e9e5da}.tcrz-track:after{right:auto;width:calc(80% * var(--w) / 100);background:var(--g)}
.tcrz-tn{position:relative;z-index:1;display:flex;flex-direction:column;align-items:center;text-align:center;gap:4px}.tcrz-tn b{font-size:13px;color:#14201a;line-height:1.2}.tcrz-tn small{font-size:11.5px;color:var(--mu)}
.tcrz-md{display:grid;place-items:center;width:44px;height:44px;border-radius:50%;background:#fff;border:3px solid #e2ddd0;color:#a7aba5}.tcrz-md .tcrz-i{width:20px;height:20px}
.tcrz-tn.done .tcrz-md,.tcrz-tn.now .tcrz-md{border-color:var(--c);color:#fff;background:var(--c)}.tcrz-tn.now .tcrz-md{box-shadow:0 0 0 5px color-mix(in srgb,var(--c) 22%,transparent);transform:scale(1.08)}.tcrz-tn.now b{color:var(--g)}
.out .tcrz-md{border-color:var(--c);color:var(--c)}
.tcrz-pb{height:10px;border-radius:999px;background:#ece9e1;margin:18px 0 8px;overflow:hidden}.tcrz-pb i{display:block;height:100%;border-radius:999px;background:linear-gradient(90deg,#1f4a33,#2c6b46)}
.tcrz-pl{display:flex;justify-content:space-between;gap:10px;font-size:13.5px;color:#3c4a41}.tcrz-pl em{font-style:normal;color:var(--mu)}.tcrz-pl > b{color:#14201a}
.tcrz-fine{font-size:12.5px;color:var(--mu);margin-top:8px!important;line-height:1.5}
.tcrz-imp{background:#fbf8f0}.tcrz-imp ul{display:flex;flex-direction:column;gap:12px;margin-top:12px!important}.tcrz-imp li{display:grid;grid-template-columns:44px 1fr;column-gap:12px;align-items:center}.tcrz-imp .ic{grid-row:span 2;display:grid;place-items:center;width:44px;height:44px;border-radius:50%;background:#e3f0e6;color:var(--g)}
.tcrz-imp b{font:700 22px/1.1 'Playfair Display',Georgia,serif;color:#14201a}.tcrz-imp small{font-size:13px;color:#4c574f}
/* sections */
.tcrz-sh{display:flex;justify-content:space-between;align-items:flex-end;gap:12px;flex-wrap:wrap;margin-bottom:12px}.tcrz-sh h2{font-size:26px!important}.tcrz-sh p{font-size:14px;color:#4c574f;margin-top:4px!important}
.tcrz-ways{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:14px}
.tcrz-way{display:flex;gap:14px;align-items:flex-start;padding:18px;border-radius:16px;border:1px solid transparent;color:#29362d!important;transition:transform .15s}.tcrz-way:hover{transform:translateY(-2px)}
.tcrz-way.g{background:#eef4ef}.tcrz-way.y{background:#fbf3e1}.tcrz-way.r{background:#f8e7ea}.tcrz-way.g2{background:#edf2ee}
.tcrz-way .ic{display:grid;place-items:center;width:52px;height:52px;border-radius:50%;background:var(--gd);color:#fff;flex:none}.tcrz-way.r .ic{background:var(--r)}.tcrz-way .ic .tcrz-i{width:24px;height:24px}
.tcrz-way .tx{display:flex;flex-direction:column;gap:5px;min-width:0}.tcrz-way b{font:700 16px 'Playfair Display',Georgia,serif;color:#14201a}.tcrz-way small{font-size:13px;color:#4c574f;line-height:1.45}
.tcrz-way em{font-style:normal;display:inline-flex;align-self:flex-start;padding:3px 9px;border-radius:999px;background:#fff;color:var(--g);font:700 12.5px Arial,sans-serif}.tcrz-way.r em{color:var(--r)}
.tcrz-way .go{display:inline-flex;align-items:center;gap:6px;font:700 13.5px Arial,sans-serif;color:#14201a;margin-top:4px}.tcrz-way .go .tcrz-i{width:15px;height:15px}
.tcrz-all{margin-top:14px;background:#fff;border:1px solid var(--ln);border-radius:16px;padding:18px}.tcrz-all ul{display:grid;grid-template-columns:1fr 1fr;gap:4px 24px}.tcrz-all li{display:flex;align-items:center;gap:10px;padding:9px 0;border-bottom:1px solid #f2ede2}.tcrz-all li span{flex:1;font-size:14px}.tcrz-all li a{color:#29362d!important;text-decoration:underline!important;text-decoration-color:#d9d2c1!important}.tcrz-all li b{color:var(--g)}.tcrz-all .tcrz-i{color:var(--g)}
.tcrz-perks{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px}
.tcrz-perk{display:flex;gap:14px;align-items:flex-start;background:#fff;border:1px solid var(--ln);border-radius:16px;padding:18px}.tcrz-perk .ic{display:grid;place-items:center;width:64px;height:64px;border-radius:14px;flex:none}.tcrz-perk .ic .tcrz-i{width:30px;height:30px}
.tcrz-perk .ic.r{background:#f8e0e4;color:var(--r)}.tcrz-perk .ic.y{background:#fcefd2;color:#a36a00}.tcrz-perk .ic.g{background:#e3f0e6;color:var(--g)}
.tcrz-perk > div{display:flex;flex-direction:column;gap:6px;min-width:0;flex:1}.tcrz-perk b{font:700 16px 'Playfair Display',Georgia,serif;color:#14201a}.tcrz-perk small{font-size:13px;color:#4c574f;line-height:1.45}
.tcrz-perk em{font-style:normal;display:flex;align-items:center;gap:6px;font:700 14px Arial,sans-serif;color:var(--r)}.tcrz-coins{width:22px;height:22px;flex:none}.tcrz-perk .need{font-size:12.5px;color:var(--mu)}.tcrz-perk .tcrz-btn{align-self:stretch;margin-top:4px}
.tcrz-panel{margin-top:14px;background:#fff;border:1.5px solid #d9d2c1;border-radius:16px;padding:18px}.tcrz-panel .ph{display:flex;justify-content:space-between;align-items:center;margin-bottom:12px}.tcrz-panel h3{display:flex;align-items:center;gap:8px;font-size:19px!important}
.tcrz-panel .x{background:none!important;border:0!important;padding:4px!important;cursor:pointer;color:#4c574f!important;box-shadow:none!important}
.tcrz-rf{display:grid;grid-template-columns:1fr 1.6fr auto;gap:12px;align-items:end}.tcrz-rf label{display:flex;flex-direction:column;gap:6px;font-weight:600;font-size:13.5px;position:relative}.tcrz-rf input,.tcrz-rf textarea{border:1px solid #d9d2c1!important;border-radius:10px!important;padding:11px 13px!important;font:15px Arial,sans-serif!important;background:#fff!important}.tcrz-rf textarea{min-height:46px;height:46px;resize:vertical}
.tcrz .tctk-sug{position:absolute;top:100%;left:0;right:0;z-index:30;background:#fff;border:1px solid #d9d2c1;border-radius:10px;box-shadow:0 8px 24px rgba(0,0,0,.12);margin-top:4px!important;max-height:240px;overflow:auto}.tcrz .tctk-sug li{display:flex;align-items:center;gap:10px;padding:8px 12px!important;cursor:pointer;font-weight:400}.tcrz .tctk-sug li:hover{background:#f3f7f4}.tcrz .tctk-sug img{width:28px!important;height:28px!important;border-radius:50%;object-fit:cover;flex:none}
.tcrz-subs li{display:flex;justify-content:space-between;align-items:center;gap:10px;padding:10px 0;border-top:1px solid #f2ede2}.tcrz-subs li:first-child{border-top:0}.tcrz-subs small{display:block;color:var(--mu);font-size:12.5px}.tcrz-subs em{font-style:normal;font-size:13px;color:var(--mu)}.tcrz-subs em.ok{color:var(--g);font-weight:700}
/* row 3 */
.tcrz-row3{display:grid;grid-template-columns:minmax(0,1.25fr) minmax(0,1fr) minmax(0,1fr);gap:16px;align-items:start}.tcrz-row2{display:grid;grid-template-columns:1fr 1fr;gap:16px;align-items:start}
.tcrz .lk{display:inline-flex;align-items:center;gap:6px;background:none!important;border:0!important;padding:0!important;color:var(--r)!important;font:600 13.5px Arial,sans-serif!important;cursor:pointer;box-shadow:none!important;text-transform:none!important}.tcrz .lk .tcrz-i{width:14px;height:14px}
.tcrz-t{width:100%;border-collapse:collapse!important;font-size:13.5px;border:0!important;margin:0!important}.tcrz-t th{background:#f8f6f0!important;color:#3c4a41;font-weight:600;text-align:left;padding:9px 8px!important;border:0!important;font-size:12.5px}
.tcrz-t td{padding:10px 8px!important;border:0!important;border-top:1px solid #f0ebe0!important;background:#fff!important;vertical-align:middle}.tcrz-t td:first-child{white-space:nowrap;color:#4c574f}.tcrz-t td.pos{color:#1f7a45;font-weight:700}.tcrz-t td.neg{color:#b42318;font-weight:700}
.tcrz-st{display:inline-block;padding:3px 9px;border-radius:999px;font:600 12px Arial,sans-serif;background:#e5f2e8;color:#1f5a3a;white-space:nowrap}.tcrz-st.sp{background:#f8e0e4;color:var(--r)}.tcrz-st.neg{background:#fde3e1;color:#b42318}.tcrz-st.rf{background:#e1ecf7;color:#245683}.tcrz-st.bn{background:#fcefd2;color:#8a5f0d}
.tcrz-ref p{font-size:14px;color:#4c574f;line-height:1.5;margin:8px 0 12px!important}.tcrz-link{display:flex;gap:8px;border:1px solid #d9d2c1;border-radius:12px;padding:5px 5px 5px 12px;background:#fbf9f3}.tcrz-link input{flex:1;min-width:0;border:0!important;background:transparent!important;box-shadow:none!important;font:13.5px Arial,sans-serif!important;padding:6px 0!important}
.tcrz-shr{display:flex;align-items:center;gap:7px;margin-top:14px;flex-wrap:wrap}.tcrz-shr span{font-size:13.5px;color:#4c574f}.tcrz-shr a{display:grid;place-items:center;width:34px;height:34px;flex:none;border-radius:50%;color:#fff!important}.tcrz-shr svg{width:18px;height:18px}
.tcrz-shr .wa{background:#25D366}.tcrz-shr .fb{background:#1877F2}.tcrz-shr .xx{background:#111}.tcrz-shr .li{background:#0A66C2}.tcrz-shr .em{background:var(--r)}
.tcrz-faq details{border:1px solid var(--ln);border-radius:10px;margin-top:8px;background:#fff}.tcrz-faq summary{display:flex;justify-content:space-between;align-items:center;gap:10px;padding:12px 14px;cursor:pointer;font-size:14px;color:#14201a;list-style:none}.tcrz-faq summary::-webkit-details-marker{display:none}
.tcrz-faq details[open] summary .tcrz-i{transform:rotate(180deg)}.tcrz-faq details p{padding:0 14px 14px;font-size:13.5px;color:#4c574f;line-height:1.55}.tcrz-faq h2{margin-bottom:6px!important}
.tcrz-empty{color:#4c574f;background:#fbf9f3;border:1px dashed #e3d9c2;border-radius:12px;padding:14px;text-align:center;line-height:1.5;font-size:14px}
.tcrz-lb .hd small{color:var(--mu);font-size:12.5px}.tcrz-lb li{display:flex;align-items:center;gap:12px;padding:9px 6px;border-top:1px solid #f2ede2}.tcrz-lb li:first-child{border-top:0}.tcrz-lb li.me{background:#f3f7f4;border-radius:10px}
.tcrz-lb .rk{display:grid;place-items:center;width:26px;height:26px;border-radius:50%;background:#efece4;font:700 12px Arial,sans-serif;color:#4c574f;flex:none}.tcrz-lb .rk.r1{background:#e8c46a;color:#3f2c05}.tcrz-lb .rk.r2{background:#d7d9dc}.tcrz-lb .rk.r3{background:#e6b48a}
.tcrz-lb a{display:flex;align-items:center;gap:10px;flex:1;min-width:0;color:#14201a!important}.tcrz-lb img{width:38px;height:38px;border-radius:50%;object-fit:cover}.tcrz-lb a span{display:flex;flex-direction:column;min-width:0}.tcrz-lb small{font-size:12px;font-weight:700}
.tcrz-lb em{font-style:normal;display:flex;align-items:center;gap:5px;font:700 14px Arial,sans-serif;color:#14201a}
.tcrz-wall li{display:flex;gap:12px;padding:12px 0;border-top:1px solid #f2ede2}.tcrz-wall li:first-child{border-top:0}.tcrz-wall img{width:36px;height:36px;border-radius:50%;flex:none}.tcrz-wall p{font-size:13.5px}.tcrz-wall small{color:var(--mu)}.tcrz-wall q{display:block;margin-top:4px;font-size:14px;color:#29362d;font-style:italic}
.tcrz-toast{position:fixed;left:50%;bottom:24px;transform:translateX(-50%);background:#14201a;color:#fff;padding:12px 18px;border-radius:10px;font-size:14px;z-index:99999}
@media(max-width:1360px){.tcrz-top{grid-template-columns:minmax(0,1fr) minmax(0,1.5fr)}.tcrz-imp{grid-column:1/-1}.tcrz-imp ul{flex-direction:row;flex-wrap:wrap}.tcrz-imp li{flex:1 1 180px}.tcrz-ways{grid-template-columns:repeat(2,minmax(0,1fr))}.tcrz-row3{grid-template-columns:1fr 1fr}.tcrz-faq{grid-column:1/-1}}
@media(max-width:1000px){.tcrz{grid-template-columns:minmax(0,1fr)}.tcrz-side{position:static;order:2}.tcrz-main{order:1}.tcrz-top,.tcrz-top.out{grid-template-columns:minmax(0,1fr)}.tcrz-perks{grid-template-columns:minmax(0,1fr)}.tcrz-row3,.tcrz-row2{grid-template-columns:minmax(0,1fr)}.tcrz-hero .sc{display:none}.tcrz-rf{grid-template-columns:1fr}}
@media(max-width:640px){.tcrz-hero{padding:22px 18px;min-height:0}body.tc-sage main#main .tcrz-hero h1,.tcrz-hero h1{font-size:34px!important}.tcrz-hero .tx > p{font-size:18px}.tcrz-ways,.tcrz-all ul{grid-template-columns:minmax(0,1fr)}
.tcrz-tok{padding:18px;gap:14px}.tcrz-coinxl{width:72px;height:72px}.tcrz-tok b{font-size:40px}.tcrz-track{grid-template-columns:repeat(5,minmax(0,1fr))}.tcrz-tn small{display:none}.tcrz-tn b{font-size:10px;word-break:normal!important;overflow-wrap:normal!important;hyphens:none}.tcrz-track{gap:2px}.tcrz-md{width:36px;height:36px}.tcrz-track:before,.tcrz-track:after{top:17px}
.tcrz-t thead{display:none}.tcrz-t tr{display:grid;grid-template-columns:1fr auto;gap:2px 10px;padding:10px 0;border-top:1px solid #f0ebe0}.tcrz-t td{border:0!important;padding:0!important}.tcrz-t td:nth-child(2){grid-column:1/-1;order:-1;font-weight:600}.tcrz-sh h2{font-size:22px!important}.tcrz-perk{flex-direction:column}}`;
export const TCRZ_JS = String.raw`(function(){
var R=document.querySelector('.tcrz');if(!R)return;
function toast(t){var x=document.getElementById('tcrz-toast');if(!x){x=document.createElement('div');x.id='tcrz-toast';x.className='tcrz-toast';x.setAttribute('role','status');document.body.appendChild(x)}x.textContent=t;x.hidden=false;clearTimeout(x._t);x._t=setTimeout(function(){x.hidden=true},3200)}
R.addEventListener('click',function(e){
 var w=e.target.closest('[data-tcrz-ways]');if(w){var a=document.getElementById('ways');a.hidden=!a.hidden;w.setAttribute('aria-expanded',a.hidden?'false':'true');if(!a.hidden)a.scrollIntoView({behavior:'smooth',block:'nearest'});return}
 var o=e.target.closest('[data-tcrz-open]');if(o){var k=o.getAttribute('data-tcrz-open');R.querySelectorAll('[data-tcrz-panel]').forEach(function(p){p.hidden=p.getAttribute('data-tcrz-panel')!==k});var p=document.getElementById('tcrz-p-'+k);if(p){p.scrollIntoView({behavior:'smooth',block:'center'});var f=p.querySelector('input,textarea,button[data-tctk-share]');if(f)setTimeout(function(){f.focus()},350)}R.querySelectorAll('[data-tcrz-open]').forEach(function(b){b.setAttribute('aria-expanded',b===o?'true':'false')});return}
 var c=e.target.closest('[data-tcrz-close]');if(c){c.closest('[data-tcrz-panel]').hidden=true;return}
 var m=e.target.closest('[data-tcrz-more]');if(m){R.querySelectorAll('.tcrz-t tr.more').forEach(function(r){r.hidden=false});m.remove();return}
 var cp=e.target.closest('[data-tcrz-copy]');if(cp){var v=cp.getAttribute('data-tcrz-copy');(navigator.clipboard?navigator.clipboard.writeText(v):Promise.reject()).then(function(){toast('Invite link copied')}).catch(function(){var i=R.querySelector('.tcrz-link input');i.select();try{document.execCommand('copy');toast('Invite link copied')}catch(x){}})}
});
if(location.hash==='#recognise'){var b=R.querySelector('[data-tcrz-open="recog"]');if(b)b.click()}
if(location.hash==='#ways'){var wb=R.querySelector('[data-tcrz-ways]');if(wb)wb.click()}
})();`;
export const TCTK_CSS = String.raw`.tctk-coin{width:18px;height:18px;flex:none;vertical-align:-4px}.tctk-coinl{width:44px;height:44px;flex:none}.tctk-coinxl{width:58px;height:58px;flex:none}
.tctk-nomc{margin:0 0 26px;padding:20px 22px;border-radius:14px;background:#fffaf0;border:1px solid #f0dcb4;font-family:Arial,Helvetica,sans-serif;color:#1d2a22}
.tctk-nh{display:flex;gap:14px;align-items:center;flex-wrap:wrap}.tctk-nh>div{flex:1;min-width:220px}
html body .tctk-nomc h2{font-size:20px!important;margin:0 0 4px!important;color:#1d2a22!important}.tctk-nomc p{margin:0;font-size:14.5px;line-height:1.55;color:#4b554e}.tctk-nomc a{color:#1f4a33;font-weight:700}
html body .tctk-nbtn{display:inline-flex;align-items:center;justify-content:center;min-height:46px;padding:0 22px!important;border:0!important;border-radius:10px!important;background:#7a1a31!important;color:#fff!important;font-weight:700!important;font-size:15px!important;cursor:pointer}
html body .tctk-nbtn:hover{background:#611427!important}
.tctk-nf{margin-top:18px;display:grid;gap:12px}.tctk-nf fieldset{border:1px solid #efe3c8;border-radius:12px;padding:14px;margin:0;display:grid;gap:10px;background:#fff}.tctk-nf legend{font-weight:700;padding:0 6px}
.tctk-nf label{display:grid;gap:4px;font-size:13.5px;font-weight:600}.tctk-nf .g2{display:grid;grid-template-columns:1fr 1fr;gap:10px}
html body .tctk-nf input:not([type=checkbox]),html body .tctk-nf select,html body .tctk-nf textarea{width:100%;border:1px solid #ddd6c6!important;border-radius:9px!important;padding:10px 12px!important;font-size:15px!important;background:#fff!important;font-weight:400;box-shadow:none!important}
.tctk-nf label.ck{display:flex;gap:10px;align-items:flex-start;font-weight:400}.tctk-nf .ck input{margin-top:3px}
.tctk-nf .tctk-fine{margin:0;font-size:12.5px;color:#6b716c}.tctk-msg{margin:0;font-weight:700}.tctk-msg.ok{color:#1f4a33}.tctk-msg.err{color:#7a1a31}
@media (max-width:760px){#tcrp .tctk-wallet{grid-template-columns:1fr}.tctk-nf .g2{grid-template-columns:1fr}#tcrp .tctk-intro{flex-direction:column}}`;
export const TCTK_JS = String.raw`(function(){
var AJ='/wp-json/tc/v1/tokens/',NC='1';
function toast(t){var x=document.getElementById('tcrp-toast');if(!x){x=document.createElement('div');x.id='tcrp-toast';x.setAttribute('role','status');document.body.appendChild(x)}x.textContent=t;x.hidden=false;clearTimeout(x._t);x._t=setTimeout(function(){x.hidden=true},4200)}
function send(d){var fd=d instanceof FormData?d:new FormData();if(!(d instanceof FormData))for(var k in d)fd.append(k,d[k]);fd.append('action','tctk');fd.append('nonce',NC);return fetch(AJ,{method:'POST',credentials:'same-origin',body:fd}).then(function(r){return r.json()})}
var rf=document.querySelector('[data-tctk-recog]');
if(rf){var inp=rf.querySelector('[name=to]'),sug=rf.querySelector('.tctk-sug'),tm;
 inp.addEventListener('input',function(){clearTimeout(tm);var q=inp.value.replace(/^@/,'');if(q.length<2){sug.hidden=true;return}tm=setTimeout(function(){send({op:'find',q:q}).then(function(j){sug.innerHTML='';(j.list||[]).forEach(function(u){var li=document.createElement('li');var im=document.createElement('img');im.src=u.a;im.alt='';li.appendChild(im);li.appendChild(document.createTextNode('@'+u.u));li.addEventListener('mousedown',function(e){e.preventDefault();inp.value=u.u;sug.hidden=true});sug.appendChild(li)});sug.hidden=!(j.list||[]).length})},250)});
 inp.addEventListener('blur',function(){setTimeout(function(){sug.hidden=true},150)});
 rf.addEventListener('submit',function(e){e.preventDefault();var b=rf.querySelector('button');b.disabled=true;send({op:'recognise',to:inp.value,msg:rf.msg.value}).then(function(j){toast(j.msg||'Something went wrong.');if(j.ok){setTimeout(function(){location.reload()},1600)}else b.disabled=false}).catch(function(){toast('Something went wrong. Please try again.');b.disabled=false})});
 if(inp.value&&location.hash==='#recognise'){rf.msg.focus()}
}
document.querySelectorAll('[data-tctk-share]').forEach(function(b){b.addEventListener('click',function(){if(!confirm('Use a Guaranteed Share credit on this submission? The tokens are refunded if we can’t share it.'))return;b.disabled=true;send({op:'share',pid:b.dataset.tctkShare}).then(function(j){toast(j.msg||'Something went wrong.');if(j.ok)setTimeout(function(){location.reload()},1800);else b.disabled=false})})});
var nf=document.querySelector('[data-tctk-nom]'),ob=document.querySelector('[data-tctk-open]');
if(nf&&ob){ob.addEventListener('click',function(){nf.hidden=false;ob.hidden=true;nf.querySelector('input[name=nnf]').focus()});if(location.hash==='#tctk-nom'){nf.hidden=false;ob.hidden=true}
 nf.addEventListener('submit',function(e){e.preventDefault();var m=nf.querySelector('.tctk-msg'),b=nf.querySelector('button[type=submit]');b.disabled=true;m.className='tctk-msg';m.textContent='Sending…';var fd=new FormData(nf);fd.append('op','nominate');send(fd).then(function(j){m.textContent=j.msg||'Something went wrong.';m.className='tctk-msg '+(j.ok?'ok':'err');if(j.ok){nf.querySelectorAll('fieldset,label.ck').forEach(function(x){x.hidden=true});b.hidden=true}else b.disabled=false}).catch(function(){m.textContent='Something went wrong. Please try again.';m.className='tctk-msg err';b.disabled=false})});
}
})();`;
export const TCRG_CSS = String.raw`body.tcrg-on{background:#f7f6f1}
body.tcrg-on .entry-hero,body.tcrg-on .page-title{display:none!important}
body.tcrg-on .content-container.site-container{max-width:none!important;padding:0!important}
body.tcrg-on .entry-content-wrap,body.tcrg-on .entry.single-entry{padding:0!important;background:transparent!important;box-shadow:none!important}
body.tcrg-on .entry-content{max-width:none!important}
body.tcrg-on .content-area{margin-top:0;margin-bottom:0}
.tcrg{--g:#1f4d36;--g2:#2e6b4b;--gl:#e4efe7;--w:#7a1a31;--au:#e7c873;--ink:#1d2a22;--mu:#6b7268;--ln:#ebe7dd;max-width:1460px;margin:0 auto;padding:14px 20px 48px;font-family:Montserrat,system-ui,sans-serif;color:var(--ink);box-sizing:border-box}
.tcrg *,.tcrg *:before,.tcrg *:after{box-sizing:border-box}
.tcrg [hidden]{display:none!important}
.tcrg a{text-decoration:none;color:inherit}
.tcrg button{font-family:inherit;cursor:pointer}
.tcrg .tcrg-i{width:18px;height:18px;flex:none}
.tcrg h1,.tcrg h2,.tcrg h3{text-transform:none!important;letter-spacing:normal!important;margin:0!important}
.tcrg .btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;height:46px;padding:0 22px;border-radius:10px;border:0;font-weight:600;font-size:15px;white-space:nowrap}
.tcrg .btn .tcrg-i{width:17px;height:17px}
.tcrg .btn.g{background:var(--g);color:#fff!important}.tcrg .btn.g:hover{background:#163b29}
.tcrg .btn.o{background:#fff;border:1px solid #d6d2c6;color:var(--ink)!important}
.tcrg .btn:disabled{opacity:.6;cursor:default}
/* hero */
.tcrg-hero{position:relative;display:flex;align-items:center;justify-content:space-between;gap:20px;min-height:190px;padding:28px 40px 28px 270px;border-radius:16px;overflow:hidden;color:#fff;background:linear-gradient(90deg,#163b29 0%,#1f4d36 46%,rgba(31,77,54,.55) 70%,rgba(31,77,54,.75) 100%),var(--img,linear-gradient(120deg,#2e6b4b,#163b29)) right center/cover no-repeat}
.tcrg-hero h1{font:700 clamp(30px,3.6vw,50px)/1.05 "Playfair Display",Georgia,serif!important;color:#fff!important}
.tcrg-hero .tx>p{margin:8px 0 0;font-size:clamp(15px,1.4vw,19px);color:#eef3ee}
.tcrg-hero ul{list-style:none;display:flex;flex-wrap:wrap;gap:12px 28px;margin:18px 0 0!important;padding:0!important}
.tcrg-hero li{display:flex;align-items:center;gap:10px;max-width:240px;font-size:14px;line-height:1.3;color:#f2f5f1;margin:0!important}
.tcrg-hero li span{width:40px;height:40px;border-radius:50%;border:1.5px solid var(--au);color:var(--au);display:grid;place-items:center;flex:none}
.tcrg-hero .sc{margin:0;font:700 clamp(22px,2.2vw,32px)/1.05 Caveat,cursive;color:#fff;transform:rotate(-8deg);text-align:center;text-shadow:0 2px 10px rgba(0,0,0,.35)}
/* grid */
.tcrg-grid{display:grid;grid-template-columns:240px minmax(0,1fr) 330px;gap:24px;align-items:start}
.tcrg-l{position:relative;margin-top:-170px;z-index:2;display:flex;flex-direction:column;gap:14px}
.tcrg-l .pc{display:flex;flex-direction:column;align-items:flex-start;padding:0 6px}
.tcrg-l .av{position:relative;display:block;width:190px;height:190px;border-radius:50%;padding:6px;background:#fff;box-shadow:0 6px 22px rgba(0,0,0,.18)}
.tcrg-l .av img{width:100%;height:100%;border-radius:50%;object-fit:cover;display:block}
.tcrg-l .av .ed{position:absolute;right:12px;bottom:14px;width:36px;height:36px;border-radius:50%;background:#fff;display:grid;place-items:center;box-shadow:0 2px 8px rgba(0,0,0,.18)}
.tcrg-l .av .ed .tcrg-i{width:16px;height:16px}
.tcrg-l .pc h2{margin-top:12px!important;font:700 23px/1.2 "Playfair Display",Georgia,serif!important;color:var(--ink)!important}
.tcrg-l .pc small{font-size:14px;color:var(--mu)}
.tcrg-l .bg{display:flex;flex-wrap:wrap;gap:8px;margin-top:12px}
.tcrg-l .b{display:inline-flex;align-items:center;gap:6px;height:34px;padding:0 14px;border-radius:999px;background:var(--g);color:#fff!important;font-size:13px;font-weight:600}
.tcrg-l .b .tcrg-i{width:16px;height:16px;color:var(--au)}
.tcrg-l .mn{display:flex;flex-direction:column;gap:2px;padding-top:12px;border-top:1px solid var(--ln)}
.tcrg-l .mn a{display:flex;align-items:center;gap:14px;padding:11px 14px;border-radius:10px;font-size:15px;color:#2a332c}
.tcrg-l .mn a:hover{background:#efede6}
.tcrg-l .mn a.on{background:var(--gl);color:var(--g);font-weight:700}
.tcrg-l .jn{margin-top:150px;background:#fff;border:1px solid var(--ln);border-radius:14px;padding:18px;display:flex;flex-direction:column;gap:10px;align-items:flex-start}
.tcrg-l .jn .ci{width:44px;height:44px;border-radius:50%;background:#fbefd5;color:#a36a00;display:grid;place-items:center}
.tcrg-l .jn h2{font:700 19px "Playfair Display",Georgia,serif!important}
.tcrg-l .jn p{margin:0;font-size:13.5px;color:#4a524b;line-height:1.5}
.tcrg-l .jn .lnk{font-size:13.5px;font-weight:600;color:var(--g)}
.tcrg-mid{min-width:0;display:flex;flex-direction:column;gap:16px;padding-top:14px}
.tcrg-tabs{display:flex;gap:6px;overflow-x:auto;scrollbar-width:none;border-bottom:1px solid var(--ln)}
.tcrg-tabs::-webkit-scrollbar{display:none}
.tcrg-tabs a{flex:none;padding:12px 16px;font-size:14.5px;color:#3d4740;border-bottom:3px solid transparent;margin-bottom:-1px}
.tcrg-tabs a.on,.tcrg-tabs a:hover{color:var(--g);border-bottom-color:var(--g);font-weight:600}
.tcrg-note{display:flex;align-items:center;gap:10px;padding:12px 16px;border-radius:12px;background:#fbefd5;color:#5b3d00;font-size:14px}
.tcrg-note.ok{background:var(--gl);color:var(--g)}
.tcrg-note a{font-weight:700;text-decoration:underline}
.tcrg-band{display:flex;align-items:center;gap:18px;padding:22px 24px;border-radius:14px;background:#eef3ec;border:1px solid #dde8de}
.tcrg-band .md{width:60px;height:60px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#f4d27a,#c8962a);color:#fff;display:grid;place-items:center;flex:none;box-shadow:0 4px 10px rgba(168,120,20,.3)}
.tcrg-band .md .tcrg-i{width:30px;height:30px}
.tcrg-band>div{flex:1;min-width:0}
.tcrg-band h2{font:700 24px/1.2 "Playfair Display",Georgia,serif!important;color:#14251b!important}
.tcrg-band p{margin:4px 0 0;font-size:15px;color:#3d4740}
.tcrg-band small{display:block;margin-top:4px;font-size:12.5px;color:var(--mu)}
.tcrg-box{background:#fff;border:1px solid var(--ln);border-radius:14px;padding:18px}
.tcrg-box .sh{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;margin-bottom:14px}
.tcrg-box .sh h2{display:flex;align-items:center;gap:10px;font:700 21px/1.2 "Playfair Display",Georgia,serif!important;color:#14251b!important}
.tcrg-box .sh h2 .tcrg-i{width:22px;height:22px;color:#c8962a}
.tcrg-box .sh p{margin:4px 0 0 32px;font-size:13.5px;color:var(--mu)}
.tcrg-box .sh a{display:inline-flex;align-items:center;gap:6px;font-size:13.5px;font-weight:600;color:var(--g);white-space:nowrap}
.tcrg .cards{display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:14px}
.tcrg .rc{display:flex;flex-direction:column;border:1px solid var(--ln);border-radius:12px;overflow:hidden;background:#fff}
.tcrg .rc .ph{position:relative;display:grid;place-items:center;aspect-ratio:16/10;background:#e9efe7 center/cover no-repeat}
.tcrg .rc .ini{font:700 44px "Playfair Display",Georgia,serif;color:var(--g)}
.tcrg .rc .em{position:absolute;right:10px;top:10px;width:38px;height:38px;border-radius:10px;background:rgba(255,255,255,.92);display:grid;place-items:center;font-size:20px;box-shadow:0 2px 8px rgba(0,0,0,.12)}
.tcrg .rc .pv{position:absolute;left:10px;top:10px;display:inline-flex;align-items:center;gap:5px;padding:4px 10px;border-radius:999px;background:rgba(29,42,34,.8);color:#fff;font-size:11.5px;font-weight:600}
.tcrg .rc .pv .tcrg-i{width:13px;height:13px}
.tcrg .rc .bd{display:flex;flex-direction:column;flex:1;padding:12px 14px 14px}
.tcrg .rc .tp{display:flex;align-items:center;justify-content:space-between;gap:8px}
.tcrg .rc .kd{display:inline-flex;align-items:center;height:24px;padding:0 10px;border-radius:999px;background:var(--c);color:#fff;font-size:11.5px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:70%}
.tcrg .lk{display:inline-flex;align-items:center;gap:5px;border:0;background:none;padding:4px 6px;border-radius:8px;color:#9a2d43;font-size:13px}
.tcrg .lk .tcrg-i{width:17px;height:17px}
.tcrg .lk.on .tcrg-i{fill:currentColor}
.tcrg .lk:hover{background:#f8eef0}
.tcrg .rc h3{margin-top:10px!important;font:700 17px/1.3 "Playfair Display",Georgia,serif!important;color:#14251b!important}
.tcrg .rc .to{margin:4px 0 0;font-size:13px;color:var(--mu)}
.tcrg .rc .to b{color:var(--ink)}
.tcrg .rc .msg{margin:8px 0 0;font-size:14px;line-height:1.5;color:#4a524b;display:-webkit-box;-webkit-line-clamp:4;-webkit-box-orient:vertical;overflow:hidden;flex:1}
.tcrg .rc .ft{display:flex;align-items:flex-end;justify-content:space-between;gap:8px;margin-top:12px}
.tcrg .rc .by{display:flex;align-items:center;gap:8px;font-size:13px;color:var(--ink);min-width:0}
.tcrg .rc .by img{width:30px;height:30px;border-radius:50%}
.tcrg .rc .by small{display:block;font-size:11.5px;color:var(--mu)}
.tcrg .rc time{font-size:12px;color:var(--mu);white-space:nowrap}
.tcrg .fl{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px;margin-bottom:14px}
.tcrg .chips{display:flex;gap:8px;overflow-x:auto;scrollbar-width:none}
.tcrg .chips::-webkit-scrollbar{display:none}
.tcrg .chips button{flex:none;height:36px;padding:0 14px;border-radius:999px;border:1px solid #dcd8cc;background:#fff;font-size:13px;color:#2a332c}
.tcrg .chips button.on{background:var(--g);border-color:var(--g);color:#fff}
.tcrg .so{position:relative;display:inline-flex;align-items:center}
.tcrg .so .tcrg-i{position:absolute;left:12px;width:16px;height:16px;pointer-events:none}
.tcrg .so select{height:38px;padding:0 30px 0 36px;border:1px solid #dcd8cc;border-radius:8px;background:#fff;font:500 13px Montserrat,sans-serif;color:var(--ink)}
.tcrg .empty{text-align:center;padding:30px 10px}
.tcrg .empty .em,.tcrg-gate .em{font-size:40px}
.tcrg .empty h3{margin-top:8px!important;font:700 19px "Playfair Display",Georgia,serif!important}
.tcrg .empty p,.tcrg .none{color:var(--mu);font-size:14px}
.tcrg .gd details{border-top:1px solid var(--ln);padding:12px 2px}
.tcrg .gd details:first-child{border-top:0}
.tcrg .gd summary{cursor:pointer;font-weight:600;font-size:15px;list-style-position:outside}
.tcrg .gd p{margin:8px 0 0;font-size:14px;line-height:1.6;color:#4a524b}
.tcrg .gd a{color:var(--g);text-decoration:underline}
/* right */
.tcrg-r{display:flex;flex-direction:column;gap:16px;padding-top:14px}
.tcrg-r h2{display:flex;align-items:center;gap:8px;font:700 19px/1.25 "Playfair Display",Georgia,serif!important;color:#14251b!important}
.tcrg-r h2 .tcrg-i{width:20px;height:20px;color:#c8962a}
.tcrg-r .why .ch{display:flex;gap:12px}
.tcrg-r .why .ci{width:52px;height:52px;border-radius:50%;background:var(--gl);color:var(--g);display:grid;place-items:center;flex:none}
.tcrg-r .why .ci .tcrg-i{width:26px;height:26px}
.tcrg-r .why p{margin:6px 0 0;font-size:14px;color:#4a524b;line-height:1.5}
.tcrg-r ul{list-style:none;margin:14px 0 0!important;padding:0!important;display:flex;flex-direction:column;gap:10px}
.tcrg-r li{display:flex;align-items:flex-start;gap:10px;margin:0!important;font-size:14px;line-height:1.4;color:#2a332c}
.tcrg-r .why li .tcrg-i{width:22px;height:22px;padding:4px;border-radius:50%;background:var(--g);color:#fff;flex:none}
.tcrg-r .rl{display:flex;flex-wrap:wrap;gap:8px;margin-top:12px}
.tcrg-r .rl button{display:inline-flex;align-items:center;gap:6px;height:34px;padding:0 12px;border-radius:999px;border:1px solid #e3dfd3;background:#faf8f2;font-size:13px;color:#2a332c}
.tcrg-r .rl button:hover{border-color:var(--g);background:#fff}
.tcrg-r .ty li .ki{width:40px;height:40px;border-radius:50%;background:var(--cb);color:var(--c);display:grid;place-items:center;flex:none}
.tcrg-r .ty li b{display:block;font-size:14px}
.tcrg-r .ty li small{display:block;font-size:12.5px;color:var(--mu)}
.tcrg-r .pr table{width:100%;border-collapse:collapse;margin-top:12px;font-size:13.5px}
.tcrg-r .pr th{text-align:right;font-size:12px;color:var(--mu);font-weight:600;padding:4px 0}
.tcrg-r .pr td{padding:7px 0;border-top:1px solid var(--ln)}
.tcrg-r .pr td+td,.tcrg-r .pr th+th{text-align:right;padding-left:10px;white-space:nowrap}
.tcrg-r .pr p{margin:12px 0 0;font-size:13px;color:#4a524b}
.tcrg-r .pr a{color:var(--g);font-weight:600}
/* single + gate */
.tcrg-back{margin:6px 0 14px;font-size:14px}.tcrg-back a{color:var(--g);font-weight:600}
.tcrg-one{display:grid;grid-template-columns:minmax(0,420px) minmax(0,1fr);gap:24px;align-items:start;max-width:980px}
.tcrg-one .rc .msg{-webkit-line-clamp:unset}
.tcrg-one aside{background:#fff;border:1px solid var(--ln);border-radius:14px;padding:20px;display:flex;flex-direction:column;gap:10px;align-items:flex-start}
.tcrg-one aside h2{display:flex;gap:8px;align-items:center;font:700 22px "Playfair Display",Georgia,serif!important}
.tcrg-one aside p{margin:0;font-size:14px;color:#4a524b;line-height:1.5}
.tcrg-gate{max-width:620px;margin:40px auto;text-align:center;background:#fff;border:1px solid var(--ln);border-radius:16px;padding:36px 26px}
.tcrg-gate h1{margin-top:10px!important;font:700 30px/1.2 "Playfair Display",Georgia,serif!important}
.tcrg-gate p{margin:10px 0 18px;font-size:15px;color:#4a524b}
.tcrg-gate .bt{display:flex;flex-wrap:wrap;gap:10px;justify-content:center}
.tcrg-gate small{display:block;margin-top:14px;color:var(--mu);font-size:12.5px}
/* modal */
.tcrg-m{position:fixed;inset:0;z-index:100000;background:rgba(18,28,22,.55);display:flex;align-items:center;justify-content:center;padding:20px}
.tcrg-m .bx{position:relative;width:min(720px,100%);max-height:92vh;overflow:auto;background:#fffdf8;border-radius:18px;padding:24px 26px;box-shadow:0 24px 60px rgba(0,0,0,.3)}
.tcrg-m .x{position:absolute;right:14px;top:14px;width:38px;height:38px;border:0;border-radius:50%;background:#f1efe8;display:grid;place-items:center;color:#1d2a22!important;padding:0}
.tcrg-m h2{display:flex;align-items:center;gap:10px;font:700 24px "Playfair Display",Georgia,serif!important;margin-bottom:6px!important}
.tcrg-m h2 .tcrg-i{width:24px;height:24px;color:#c8962a}
.tcrg-m fieldset{border:0;margin:16px 0 0;padding:0;min-width:0}
.tcrg-m legend{font-weight:700;font-size:14.5px;margin-bottom:8px;padding:0}
.tcrg-m legend small{font-weight:400;color:var(--mu)}
.tcrg-m input[type=text],.tcrg-m input[type=email],.tcrg-m textarea{width:100%;border:1px solid #d9d6cc!important;border-radius:10px!important;padding:11px 13px!important;font:14.5px Montserrat,sans-serif!important;background:#fff!important;box-shadow:none!important;color:var(--ink)}
.tcrg-m textarea{resize:vertical;min-height:96px}
.tcrg-m .cnt{display:block;text-align:right;color:var(--mu);font-size:12px;margin-top:4px}
.tcrg-m .seg{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.tcrg-m .seg label,.tcrg-m .kinds label,.tcrg-m .rsn label{position:relative;cursor:pointer;margin:0}
.tcrg-m .seg input,.tcrg-m .kinds input,.tcrg-m .rsn input,.tcrg-m .op input{position:absolute;opacity:0;pointer-events:none}
.tcrg-m .seg span{display:flex;flex-wrap:wrap;align-items:center;gap:4px 8px;height:100%;padding:12px 14px;border:1.5px solid #e1ddd1;border-radius:12px;background:#fff;font-size:14px}
.tcrg-m .seg span small{flex-basis:100%;font-size:12px;color:var(--mu);padding-left:26px}
.tcrg-m .seg input:checked+span,.tcrg-m .kinds input:checked+span,.tcrg-m .rsn input:checked+span{border-color:var(--g);background:#f1f7f1;box-shadow:0 0 0 2px rgba(31,77,54,.12)}
.tcrg-m .seg input:focus-visible+span,.tcrg-m .kinds input:focus-visible+span,.tcrg-m .rsn input:focus-visible+span,.tcrg-m .op input:focus-visible+span{outline:2px solid var(--g);outline-offset:2px}
.tcrg-m .kinds,.tcrg-m .rsn{display:flex;flex-wrap:wrap;gap:8px}
.tcrg-m .kinds span,.tcrg-m .rsn span{display:inline-flex;align-items:center;gap:7px;height:38px;padding:0 13px;border:1.5px solid #e1ddd1;border-radius:999px;background:#fff;font-size:13.5px}
.tcrg-m .kinds span .tcrg-i{width:16px;height:16px}
.tcrg-m .rsn i{font-style:normal}
.tcrg-m .ac{position:relative;margin-top:10px}
.tcrg-m .ac .si{position:absolute;left:12px;top:12px;color:var(--mu)}
.tcrg-m .ac input.uq{padding-left:40px!important}
.tcrg-m .sug{position:absolute;left:0;right:0;top:48px;z-index:5;list-style:none;margin:0!important;padding:6px!important;background:#fff;border:1px solid var(--ln);border-radius:12px;box-shadow:0 12px 28px rgba(0,0,0,.12)}
.tcrg-m .sug li{margin:0!important}
.tcrg-m .sug button{display:flex;align-items:center;gap:10px;width:100%;border:0;background:none;padding:8px;border-radius:8px;text-align:left;font-size:14px}
.tcrg-m .sug button:hover,.tcrg-m .sug button:focus{background:#f1f7f1}
.tcrg-m .sug img{width:30px;height:30px;border-radius:50%}
.tcrg-m .sug small{color:var(--mu)}
.tcrg-m .two{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:10px}
.tcrg-m .hint{display:flex;align-items:center;gap:8px;margin:8px 0 0;font-size:12.5px;color:var(--mu)}
.tcrg-m .hint .tcrg-i{width:15px;height:15px}
.tcrg-m .op{position:relative;display:block;margin:0 0 8px;cursor:pointer}
.tcrg-m .op span{display:flex;flex-direction:column;padding:11px 14px 11px 44px;border:1.5px solid #e1ddd1;border-radius:12px;background:#fff;font-size:14px}
.tcrg-m .op span:before{content:"";position:absolute;left:14px;top:14px;width:18px;height:18px;border:1.5px solid #b9b5a8;border-radius:5px;background:#fff}
.tcrg-m .op input:checked+span{border-color:var(--g);background:#f1f7f1}
.tcrg-m .op input:checked+span:before{background:var(--g) url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='white' stroke-width='3'%3E%3Cpath d='M5 12l5 5 9-10'/%3E%3C/svg%3E") center/12px no-repeat;border-color:var(--g)}
.tcrg-m .op small{font-size:12px;color:var(--mu)}
.tcrg-m .op em{position:absolute;right:14px;top:12px;font-style:normal;font-size:12.5px;font-weight:600;color:var(--g)}
.tcrg-m .pro.off{opacity:.55}
.tcrg-m .tot{display:flex;align-items:center;justify-content:space-between;margin-top:16px;padding:14px 16px;border-radius:12px;background:#f1f7f1;font-size:15px}
.tcrg-m .tot b{font-size:18px;color:var(--g)}
.tcrg-m .msgx{margin:10px 0 0;font-size:13.5px;color:#b3261e;min-height:0}
.tcrg-m .fb{display:flex;justify-content:flex-end;gap:10px;margin-top:14px}
html.tcrg-lock{overflow:hidden}
/* responsive */
@media (max-width:1280px){.tcrg-grid{grid-template-columns:220px minmax(0,1fr) 300px;gap:18px}.tcrg-hero{padding-left:250px}}
@media (max-width:1080px){.tcrg-grid{grid-template-columns:220px minmax(0,1fr)}.tcrg-r{grid-column:1/-1;display:grid;grid-template-columns:repeat(2,minmax(0,1fr))}.tcrg-hero .sc{display:none}}
@media (max-width:820px){
 .tcrg{padding:10px 14px 40px}
 .tcrg-hero{padding:24px 20px;min-height:0;background:linear-gradient(90deg,#163b29,rgba(31,77,54,.9)),var(--img,#1f4d36) center/cover}
 .tcrg-hero ul{flex-direction:column;gap:10px}
 .tcrg-grid{grid-template-columns:minmax(0,1fr)}
 .tcrg-l{margin-top:0}
 .tcrg-l .pc{flex-direction:row;flex-wrap:wrap;align-items:center;gap:4px 14px}
 .tcrg-l .av{width:76px;height:76px;padding:3px}.tcrg-l .av .ed{display:none}
 .tcrg-l .pc h2{margin-top:0!important;font-size:19px!important}
 .tcrg-l .bg{flex-basis:100%;margin-top:4px}
 .tcrg-l .mn{flex-direction:row;overflow-x:auto;scrollbar-width:none;margin:0 -14px;padding:12px 14px 0}
 .tcrg-l .mn::-webkit-scrollbar{display:none}
 .tcrg-l .mn a{flex:none;padding:9px 14px;background:#fff;border:1px solid var(--ln)}
 .tcrg-l .jn{margin-top:0}
 .tcrg-band{flex-direction:column;align-items:flex-start}
 .tcrg-band .btn{width:100%}
 .tcrg .cards{grid-template-columns:1fr 1fr}
 .tcrg-r{grid-template-columns:1fr}
 .tcrg-one{grid-template-columns:1fr}
 .tcrg-m{padding:0;align-items:flex-end}
 .tcrg-m .bx{border-radius:18px 18px 0 0;max-height:94vh;padding:20px 16px}
 .tcrg-m .two,.tcrg-m .seg{grid-template-columns:1fr}
 .tcrg-m .op em{position:static;margin-top:4px}
}
@media (max-width:480px){.tcrg .cards{grid-template-columns:1fr}}`;
export const TCRG_JS = String.raw`(function(){
var R=document.querySelector('.tcrg');if(!R)return;var C=window.TCRG,M=document.getElementById('tcrg-m');
function post(d){var fd=d instanceof FormData?d:new FormData();if(!(d instanceof FormData)){for(var k in d)fd.append(k,d[k])}fd.append('nonce',C.nonce);return fetch(C.ajax,{method:'POST',body:fd,credentials:'same-origin'}).then(function(r){return r.json()})}
/* browse filters */
var list=R.querySelector('[data-list]'),kind='all';
function apply(){if(!list)return;var n=0;list.querySelectorAll('.rc').forEach(function(c){var ok=kind==='all'||c.getAttribute('data-k')===kind;c.hidden=!ok;if(ok)n++});var e=list.parentNode.querySelector('.empty');if(e&&list.children.length){e.hidden=n>0;e.querySelector('h3').textContent='Nothing here yet'}}
R.querySelectorAll('#browse .chips button').forEach(function(b){b.addEventListener('click',function(){R.querySelectorAll('#browse .chips button').forEach(function(x){x.classList.remove('on')});b.classList.add('on');kind=b.getAttribute('data-k');apply()})});
var so=R.querySelector('#browse .so select');if(so)so.addEventListener('change',function(){var k=so.value;[].slice.call(list.children).sort(function(a,b){return (+b.getAttribute('data-'+k))-(+a.getAttribute('data-'+k))}).forEach(function(x){list.appendChild(x)})});
R.querySelectorAll('#mine .chips button').forEach(function(b){b.addEventListener('click',function(){R.querySelectorAll('#mine .chips button').forEach(function(x){x.classList.remove('on')});b.classList.add('on');R.querySelectorAll('#mine .cards').forEach(function(c){c.hidden=c.getAttribute('data-m')!==b.getAttribute('data-m')})})});
/* tabs highlight */
R.querySelectorAll('.tcrg-tabs a').forEach(function(a){a.addEventListener('click',function(){R.querySelectorAll('.tcrg-tabs a').forEach(function(x){x.classList.remove('on')});a.classList.add('on')})});
/* likes */
document.addEventListener('click',function(e){var b=e.target.closest('.tcrg .lk');if(!b)return;e.preventDefault();if(!C.nonce){location.href=C.signin;return}if(b.dataset.busy)return;b.dataset.busy=1;post({action:'tcrg_like',r:b.getAttribute('data-r')}).then(function(j){if(!j.ok)return;R.querySelectorAll('.lk[data-r="'+b.getAttribute('data-r')+'"]').forEach(function(x){x.classList.toggle('on',j.on);x.setAttribute('aria-pressed',j.on?'true':'false');x.querySelector('b').textContent=j.n;var c=x.closest('.rc');if(c)c.setAttribute('data-l',j.n)})}).catch(function(){}).then(function(){delete b.dataset.busy})});
/* modal */
if(!M){document.addEventListener('click',function(e){if(e.target.closest('.tcrg [data-open]')){e.preventDefault();location.href=C.signin}});return}
var F=M.querySelector('form'),last=null;
function open(reason){last=document.activeElement;M.hidden=false;document.documentElement.classList.add('tcrg-lock');if(reason){var r=F.querySelector('input[name=reason][value="'+reason+'"]');if(r)r.checked=true}upd();setTimeout(function(){var f=F.querySelector('input[name=to]').value?F.querySelector('textarea'):F.querySelector('.uq');f.focus()},60)}
function close(){M.hidden=true;document.documentElement.classList.remove('tcrg-lock');if(last)last.focus()}
document.addEventListener('click',function(e){var o=e.target.closest('.tcrg [data-open]');if(o){e.preventDefault();open(o.getAttribute('data-reason'));return}if(e.target.closest('#tcrg-m [data-close]')||e.target===M){close()}});
document.addEventListener('keydown',function(e){if(e.key==='Escape'&&!M.hidden)close()});

var who=function(){return F.querySelector('input[name=who]:checked').value};
F.querySelectorAll('input[name=who]').forEach(function(i){i.addEventListener('change',function(){F.querySelector('.wm').hidden=who()!=='member';F.querySelector('.wo').hidden=who()!=='outside'})});
/* member search */
var uq=F.querySelector('.uq'),to=F.querySelector('input[name=to]'),sug=F.querySelector('.sug'),tm;
uq.addEventListener('input',function(){to.value='';clearTimeout(tm);var q=uq.value.trim();if(q.length<2){sug.hidden=true;return}tm=setTimeout(function(){fetch(C.ajax+'?action=tcrg_users&nonce='+encodeURIComponent(C.nonce)+'&q='+encodeURIComponent(q),{credentials:'same-origin'}).then(function(r){return r.json()}).then(function(a){sug.innerHTML='';if(!a.length){sug.innerHTML='<li><small style="padding:8px;display:block">No members found. Choose “Someone not on Tokunbo yet” to invite them.</small></li>';sug.hidden=false;return}a.forEach(function(u){var li=document.createElement('li'),b=document.createElement('button');b.type='button';var im=document.createElement('img');im.src=u.a;im.alt='';var s=document.createElement('span');s.textContent=u.n+' ';var sm=document.createElement('small');sm.textContent='@'+u.h;s.appendChild(sm);b.appendChild(im);b.appendChild(s);b.addEventListener('click',function(){to.value=u.id;uq.value=u.n;sug.hidden=true;F.querySelector('textarea').focus()});li.appendChild(b);sug.appendChild(li)});sug.hidden=false})},220)});
document.addEventListener('click',function(e){if(!e.target.closest('.ac'))sug.hidden=true});
/* totals */
var ta=F.querySelector('textarea'),cnt=F.querySelector('.cnt b'),tot=F.querySelector('.tot'),pro=F.querySelector('.pro');
ta.addEventListener('input',function(){cnt.textContent=ta.value.length});
function upd(){var pub=F.querySelector('input[name=vis]:checked').value==='public';pro.classList.toggle('off',!pub);pro.querySelectorAll('input').forEach(function(i){i.disabled=!pub;if(!pub)i.checked=false});
 var t=+tot.getAttribute('data-bt'),u=+tot.getAttribute('data-bu');pro.querySelectorAll('input:checked').forEach(function(i){t+=+i.getAttribute('data-t');u+=+i.getAttribute('data-u')});
 var card=F.querySelector('input[name=pay]:checked').value==='card',bal=+tot.getAttribute('data-bal');
 tot.querySelector('b').textContent=card?('$'+u.toFixed(2)):(t+' tokens'+(t>bal?' (you have '+bal+')':''));
 F.querySelector('.go').firstChild.textContent=card?'Continue to payment ':'Send Recognition '}
F.addEventListener('change',upd);
F.addEventListener('submit',function(e){e.preventDefault();var m=F.querySelector('.msgx'),go=F.querySelector('.go');m.textContent='';
 if(who()==='member'&&!to.value){m.textContent='Please choose a member from the list, or invite someone not on Tokunbo yet.';uq.focus();return}
 if(who()==='outside'&&(!F.querySelector('[name=name]').value.trim()||!/\S+@\S+\.\S+/.test(F.querySelector('[name=email]').value))){m.textContent='Please add their name and a valid email.';return}
 if(!F.querySelector('input[name=reason]:checked')){m.textContent='Please choose what you are recognising them for.';return}
 if(ta.value.trim().length<10){m.textContent='Please write a short message (at least 10 characters).';ta.focus();return}
 var fd=new FormData(F);fd.append('action','tcrg_send');go.disabled=true;
 post(fd).then(function(j){if(!j.ok){m.textContent=j.msg||'Something went wrong. Please try again.';go.disabled=false;return}if(j.pay){location.href=j.pay;return}location.href=j.url}).catch(function(){m.textContent='Network problem. Please try again.';go.disabled=false})});
upd();
if(location.hash==='#send'||/[?&]to=./.test(location.search))open();
})();`;
