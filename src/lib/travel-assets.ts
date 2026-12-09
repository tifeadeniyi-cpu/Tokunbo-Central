// CSS and browser script for /travel/, /travel/visa/ and /travel/passport/, copied from the WordPress snippet
// "TC: Travel hub, Visa and Passport pages" (snippet 232).
export const TRAVEL_CSS = String.raw`body.tctv-on{overflow-x:clip}body.tctv-on .entry-header,body.tctv-on .page-title{display:none!important}
body.tctv-on .entry-content-wrap{padding:0!important}body.tctv-on .content-bg.single-entry{background:transparent!important;box-shadow:none!important}
body.tctv-on .content-container.site-container{max-width:none!important;padding-left:12px!important;padding-right:12px!important}
#tctv{--g:#1f4a33;--w:#7a1a31;--ink:#1d2a22;--m:#5c665f;--b:#e9e4d8;--bg:#faf8f3;--gd:#B8893E;background:var(--bg);color:var(--ink);padding:16px 0 48px}
html body #tctv,html body #tctv *{font-family:Arial,Helvetica,sans-serif!important;box-sizing:border-box}
html body #tctv h1,html body #tctv h2{font-family:Georgia,'Times New Roman',serif!important;color:var(--ink);letter-spacing:0}
#tctv a{text-decoration:none}#tctv [hidden]{display:none!important}
#tctv .tctv-i{width:18px;height:18px;flex:none}
#tctv .tctv-hero{max-width:min(1440px,calc(100% - 40px));margin:0 auto 14px;display:grid;grid-template-columns:minmax(0,1.6fr) minmax(0,1fr);border-radius:18px;overflow:hidden;background:linear-gradient(100deg,#fbf2e3 0%,#f8ecd8 55%,#f3e2c4 100%)}
#tctv .tctv-hi{padding:34px 40px 30px}
#tctv .tctv-eye{margin:0 0 8px;font-size:13px;letter-spacing:.3em;text-transform:uppercase;color:#a15a12;font-weight:700}
html body #tctv .tctv-hero h1{font-size:50px!important;line-height:1.05!important;margin:0 0 10px!important;color:#163a27!important;font-weight:700!important}
#tctv .tctv-sub{margin:0;font-size:18px;color:#29362d;max-width:720px;line-height:1.5}
#tctv .tctv-img{background-size:cover;background-position:center 30%;min-height:230px;-webkit-mask-image:linear-gradient(90deg,transparent 0,#000 30%);mask-image:linear-gradient(90deg,transparent 0,#000 30%)}
#tctv .tctv-tabs{max-width:min(1440px,calc(100% - 40px));margin:0 auto 20px;display:flex;gap:8px;overflow-x:auto;scrollbar-width:none}
#tctv .tctv-tabs a{flex:none;display:inline-flex;align-items:center;gap:8px;padding:10px 16px;border-radius:999px;border:1px solid var(--b);background:#fff;color:var(--ink)!important;font-weight:700;font-size:14.5px}
#tctv .tctv-tabs a.on{background:var(--g);border-color:var(--g);color:#fff!important}
#tctv .tctv-w{max-width:1480px;margin:0 auto;padding:0 20px}
#tctv .tctv-hubg{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px}
#tctv .tctv-hc{display:flex;flex-direction:column;gap:8px;padding:24px;border-radius:16px;background:#fff;border:1px solid #efebe1;box-shadow:0 2px 10px rgba(29,42,34,.04);color:var(--ink)!important;transition:box-shadow .15s,transform .15s}
#tctv .tctv-hc:hover{box-shadow:0 12px 30px rgba(29,42,34,.1);transform:translateY(-2px)}
#tctv .tctv-hc .ic{width:54px;height:54px;border-radius:14px;display:grid;place-items:center;background:#eef3ec;color:var(--g)}#tctv .tctv-hc .ic .tctv-i{width:28px;height:28px}
html body #tctv .tctv-hc h2{font-size:26px!important;margin:6px 0 0!important}
#tctv .tctv-hc p{margin:0;color:#3d4740;line-height:1.55;flex:1}
#tctv .tctv-hc .go{display:inline-flex;align-items:center;gap:6px;color:var(--w);font-weight:700}
#tctv .tctv-more{display:flex;align-items:center;justify-content:space-between;gap:16px;flex-wrap:wrap;margin:18px 0 0;padding:18px 22px;border-radius:14px;background:#fbf3e4;border:1px solid #f0e2c2}
html body #tctv .tctv-more h2{font-size:21px!important;margin:0 0 4px!important}#tctv .tctv-more p{margin:0;color:#3d4740}
#tctv .tctv-bar{display:flex;align-items:center;gap:14px;flex-wrap:wrap;margin:0 0 14px}
#tctv .tctv-q{position:relative;flex:1;max-width:460px}
#tctv .tctv-q .tctv-i{position:absolute;left:14px;top:50%;transform:translateY(-50%);color:#3f4a43}
html body #tctv .tctv-q input{width:100%;height:48px!important;border:1px solid var(--b)!important;border-radius:12px!important;background:#fff!important;padding:0 14px 0 44px!important;font-size:15px!important;color:var(--ink)!important;box-shadow:none!important}
#tctv .tctv-cnt{margin:0;color:var(--m);font-size:14px}
#tctv .tctv-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px;align-items:start}
#tctv .tctv-card{display:flex;flex-direction:column;gap:10px;background:#fff;border:1px solid #efebe1;border-radius:16px;padding:18px;box-shadow:0 2px 10px rgba(29,42,34,.04);text-align:left;color:var(--ink);scroll-margin-top:110px}
#tctv .tctv-ch{display:flex;align-items:center;gap:12px}
#tctv .tctv-flag{width:44px;height:30px;object-fit:cover;border-radius:5px;box-shadow:0 0 0 1px rgba(0,0,0,.08);flex:none}
html body #tctv .tctv-card h2{font-size:22px!important;margin:0!important;font-weight:700!important}
#tctv .tctv-ch b{display:block;font:700 20px Georgia,serif!important}#tctv .tctv-ch small{display:block;color:var(--m);font-size:12.5px;line-height:1.35;margin-top:2px}
#tctv .tctv-chips{display:flex;flex-wrap:wrap;gap:6px;margin:0}
#tctv .tctv-chips span{padding:3px 10px;border-radius:999px;background:#eef3ec;color:var(--g);font-size:12.5px;font-weight:700}
#tctv .tctv-sum{margin:0;font-size:14.5px;line-height:1.55;color:#2f3a33}
#tctv .tctv-req{border-top:1px solid #f1ece0;padding-top:8px}
#tctv .tctv-req summary{cursor:pointer;font-weight:700;font-size:14px;color:var(--g);list-style:none}#tctv .tctv-req summary::-webkit-details-marker{display:none}
#tctv .tctv-req summary::after{content:' +';color:var(--gd)}#tctv .tctv-req[open] summary::after{content:' –'}
#tctv .tctv-req ul{list-style:none;margin:8px 0 0;padding:0;display:grid;gap:6px}
#tctv .tctv-req li{display:flex;gap:8px;font-size:13.5px;line-height:1.45;color:#3d4740;margin:0}#tctv .tctv-req li .tctv-i{width:16px;height:16px;color:var(--g);margin-top:2px}
#tctv .tctv-note{margin:0;font-size:12.5px;line-height:1.45;color:var(--m);background:#faf6ec;border-radius:10px;padding:8px 10px}
#tctv .tctv-acts{display:flex;flex-wrap:wrap;gap:8px;margin-top:2px}
#tctv .tctv-btn{display:inline-flex;align-items:center;justify-content:center;gap:7px;min-height:42px;padding:0 15px;border-radius:10px;background:var(--g);color:#fff!important;font-weight:700;font-size:14px;border:1px solid var(--g);cursor:pointer}
#tctv .tctv-btn .tctv-i{width:15px;height:15px}
#tctv .tctv-btn.ghost{background:#fff;color:var(--g)!important}
#tctv .tctv-psl{margin:0;font-size:13.5px}#tctv .tctv-psl a{color:var(--w)!important;font-weight:700;display:inline-flex;align-items:center;gap:5px}#tctv .tctv-psl .tctv-i{width:14px;height:14px}
#tctv button.tctv-pc{font:inherit;cursor:pointer;width:100%;transition:box-shadow .15s,transform .15s;align-items:stretch}
#tctv button.tctv-pc:hover{box-shadow:0 12px 30px rgba(29,42,34,.1);transform:translateY(-2px)}
#tctv .tctv-pc .tctv-sum{display:block}
#tctv .tctv-meta{display:flex;align-items:center;gap:6px;font-size:12.5px;color:var(--m)}#tctv .tctv-meta .tctv-i{width:14px;height:14px}
#tctv .tctv-pc .tctv-btn{align-self:flex-start}
#tctv .tctv-empty{text-align:center;color:var(--m);padding:30px}
#tctv .tctv-fine{display:flex;gap:10px;margin:22px 0 0;padding:14px 16px;border-radius:12px;background:#fff;border:1px dashed #d9d2c2;font-size:13px;line-height:1.55;color:#5c665f}#tctv .tctv-fine .tctv-i{color:var(--gd);margin-top:1px}
#tctv .tctv-dlg{border:0;padding:0;border-radius:20px;width:min(860px,calc(100% - 24px));max-height:calc(100vh - 32px);background:#fffdf8;color:var(--ink);box-shadow:0 30px 80px rgba(0,0,0,.35)}
#tctv .tctv-dlg::backdrop{background:rgba(15,25,15,.6)}
#tctv .tctv-db{padding:26px 26px 22px;position:relative}
#tctv .tctv-x{position:absolute;right:12px;top:8px;border:0;background:none;font-size:30px;line-height:1;color:#6b716c;cursor:pointer;padding:4px 8px}
#tctv .tctv-dh{display:flex;align-items:center;gap:14px;margin:0 0 6px}#tctv .tctv-dh .tctv-flag{width:56px;height:38px}
html body #tctv .tctv-dh h2{font-size:28px!important;margin:0!important}#tctv .tctv-dh small{display:block;color:var(--m);font-size:13px}
#tctv .tctv-dg{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:18px;margin-top:14px}
#tctv .tctv-box{background:#fff;border:1px solid #efebe1;border-radius:14px;padding:16px}
html body #tctv .tctv-box h3{font:700 17px Georgia,serif!important;margin:0 0 10px!important;color:var(--ink)!important}
#tctv .tctv-box ul{list-style:none;margin:0;padding:0;display:grid;gap:7px}#tctv .tctv-box li{display:flex;gap:8px;font-size:14px;line-height:1.45;margin:0}#tctv .tctv-box li .tctv-i{width:16px;height:16px;color:var(--g);margin-top:2px}
#tctv .tctv-rt{display:flex;gap:6px;flex-wrap:wrap;margin:0 0 12px}
#tctv .tctv-rt button{border:1px solid var(--b);background:#fff;border-radius:999px;padding:7px 13px;font-weight:700;font-size:13.5px;cursor:pointer;color:var(--ink)}
#tctv .tctv-rt button.on{background:var(--g);border-color:var(--g);color:#fff}
#tctv .tctv-ms{display:grid;gap:8px}
#tctv .tctv-m{display:flex;justify-content:space-between;align-items:flex-start;gap:10px;padding:11px 12px;border-radius:12px;border:1px solid #efebe1;background:#fbfaf6}
#tctv .tctv-m b{display:block;font-size:14.5px}#tctv .tctv-m small{display:flex;align-items:center;gap:5px;color:var(--m);font-size:13px;margin-top:2px}#tctv .tctv-m small .tctv-i{width:14px;height:14px}
#tctv .tctv-m em{display:inline-block;margin-top:5px;font-style:normal;font-size:11.5px;font-weight:700;color:#14612f;background:#dcf5e3;border-radius:999px;padding:2px 8px}
#tctv .tctv-m a{flex:none;color:var(--w)!important;font-weight:700;font-size:13px;display:inline-flex;align-items:center;gap:4px}#tctv .tctv-m a .tctv-i{width:14px;height:14px}
#tctv .tctv-mn{margin:10px 0 0;font-size:13px;line-height:1.5;color:var(--m);background:#faf6ec;border-radius:10px;padding:9px 11px}
#tctv .tctv-src{margin:14px 0 0;font-size:12px;color:#7a827c;line-height:1.5;word-break:break-word}#tctv .tctv-src a{color:#7a827c!important;text-decoration:underline}
@media (max-width:1150px){#tctv .tctv-grid,#tctv .tctv-hubg{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media (max-width:900px){#tctv .tctv-hero{grid-template-columns:1fr;margin:0 16px 14px}#tctv .tctv-img{display:none}#tctv .tctv-tabs{max-width:none;margin:0 16px 16px}#tctv .tctv-dg{grid-template-columns:1fr}}
@media (max-width:700px){#tctv .tctv-hi{padding:24px 18px}html body #tctv .tctv-hero h1{font-size:34px!important}#tctv .tctv-sub{font-size:16px}#tctv .tctv-w{padding:0 16px}#tctv .tctv-grid,#tctv .tctv-hubg{grid-template-columns:minmax(0,1fr)}#tctv .tctv-db{padding:22px 16px 18px}}`;

export const TRAVEL_JS = String.raw`(function(){
var R=document.getElementById('tctv');if(!R)return;
var q=R.querySelector('[data-tctv-q]'),cards=[].slice.call(R.querySelectorAll('.tctv-grid .tctv-card')),em=R.querySelector('.tctv-empty');
if(q){var clr=function(){if(document.activeElement!==q)q.value=''};clr();setTimeout(clr,400);setTimeout(clr,1500);q.addEventListener('input',function(){var t=q.value.trim().toLowerCase(),n=0;cards.forEach(function(c){var ok=!t||c.dataset.name.indexOf(t)>-1;c.hidden=!ok;if(ok)n++});if(em)em.hidden=n>0})}
var J=document.getElementById('tctv-json');if(!J)return;var D=JSON.parse(J.textContent),dlg=document.getElementById('tctv-dlg'),box=dlg.querySelector('.tctv-db');
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
var SV=function(p){return '<svg class="tctv-i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+p+'</svg>'};
var I={chk:SV('<path d="m5 12 4 4 10-10"/>'),pin:SV('<path d="M12 21s-6-5.6-6-11a6 6 0 1 1 12 0c0 5.4-6 11-6 11z"/><circle cx="12" cy="10" r="2.2"/>'),ext:SV('<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>')};
var RN={US:'United States',UK:'United Kingdom',CA:'Canada',AU:'Australia'};
function okUrl(u){return /^https?:\/\//i.test(u||'')?u:''}
function host(u){try{return new URL(u).hostname.replace(/^www\./,'')}catch(e){return ''}}
function missions(p,k){var ms=(p.missions&&p.missions[k])||[];if(!ms.length)return '<p class="tctv-mn">No mission for this country is listed in '+RN[k]+'.'+(p.missions_note?' '+esc(p.missions_note):' Contact the nearest embassy or the passport authority.')+'</p>';
 var h='<div class="tctv-ms">'+ms.map(function(m){var u=okUrl(m.url);return '<div class="tctv-m"><div><b>'+esc(m.name)+'</b><small>'+I.pin+esc(m.city||'')+'</small>'+(m.passports===true?'<em>Passport services confirmed</em>':'')+'</div>'+(u?'<a href="'+esc(u)+'" target="_blank" rel="noopener nofollow">Website '+I.ext+'</a>':'')+'</div>'}).join('')+'</div>';
 if(p.missions_note)h+='<p class="tctv-mn">'+esc(p.missions_note)+'</p>';return h}
function open(i){var c=D.c[i];if(!c)return;var p=c.passport||{},req=p.requirements||[],u=okUrl(p.official_page),k=D.home;
 if(!(p.missions&&p.missions[k]&&p.missions[k].length)){['US','UK','CA','AU'].some(function(x){if(p.missions&&p.missions[x]&&p.missions[x].length){k=x;return true}})}
 var h='<button type="button" class="tctv-x" data-x aria-label="Close">×</button><div class="tctv-dh"><img class="tctv-flag" src="https://flagcdn.com/w160/'+esc(String(c.iso).toLowerCase())+'.png" alt="" width="56" height="38"><div><h2 id="tctv-dh">'+esc(c.name)+' passport</h2><small>'+esc(p.authority||'')+'</small></div></div>';
 h+='<p class="tctv-sum">'+esc(p.summary||'')+'</p>';
 if(u)h+='<p class="tctv-acts"><a class="tctv-btn" href="'+esc(u)+'" target="_blank" rel="noopener nofollow">Official passport page '+I.ext+'</a><a class="tctv-btn ghost" href="'+esc(D.visa)+'#visa-'+esc(String(c.iso).toLowerCase())+'">Visa rules for '+esc(c.name)+'</a></p>';
 h+='<div class="tctv-dg"><section class="tctv-box"><h3>What you’ll typically need</h3><ul>'+req.map(function(x){return '<li>'+I.chk+'<span>'+esc(x)+'</span></li>'}).join('')+'</ul></section>';
 h+='<section class="tctv-box"><h3>Where to renew</h3><div class="tctv-rt" role="tablist">'+['US','UK','CA','AU'].map(function(x){var n=(p.missions&&p.missions[x]||[]).length;return '<button type="button" role="tab" data-k="'+x+'" class="'+(x===k?'on':'')+'" aria-selected="'+(x===k)+'">'+RN[x]+(n?' ('+n+')':'')+'</button>'}).join('')+'</div><div class="tctv-mw">'+missions(p,k)+'</div></section></div>';
 var src=(c.sources||[]).filter(okUrl).slice(0,8);if(src.length)h+='<p class="tctv-src">Sources checked: '+src.map(function(s){return '<a href="'+esc(s)+'" target="_blank" rel="noopener nofollow">'+esc(host(s))+'</a>'}).join(' · ')+'. Always confirm details with the mission before you travel or post documents.</p>';
 box.innerHTML=h;box.querySelector('.tctv-rt').addEventListener('click',function(e){var b=e.target.closest('[data-k]');if(!b)return;[].forEach.call(this.children,function(x){x.classList.toggle('on',x===b);x.setAttribute('aria-selected',x===b)});box.querySelector('.tctv-mw').innerHTML=missions(p,b.dataset.k)});
 dlg.showModal();try{history.replaceState(null,'','#'+String(c.iso).toLowerCase())}catch(e){}}
R.addEventListener('click',function(e){var b=e.target.closest('.tctv-pc');if(b)open(+b.dataset.i)});
dlg.addEventListener('click',function(e){if(e.target===dlg||e.target.closest('[data-x]'))dlg.close()});
dlg.addEventListener('close',function(){try{history.replaceState(null,'',location.pathname+location.search)}catch(e){}});
var h=location.hash.slice(1).toLowerCase();if(h){var el=R.querySelector('#pp-'+h);if(el)open(+el.dataset.i)}
})();`;
