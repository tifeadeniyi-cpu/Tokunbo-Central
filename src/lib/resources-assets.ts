// CSS and browser script for /resources/, copied from the WordPress snippet "TC: Resources page" (snippet 204).
// The script's AJAX address now points at /api/resources/suggest/.
export const RES_FONTS = "https://fonts.googleapis.com/css2?family=Caveat:wght@600&display=swap";
export const RES_CSS = String.raw`
body.tcrs-on{overflow-x:clip}body.tcrs-on .content-container.site-container{max-width:none!important;padding-left:12px!important;padding-right:12px!important}body.tcrs-on .entry-header,body.tcrs-on .page-title{display:none!important}
body.tcrs-on .entry-content-wrap{padding:0!important}body.tcrs-on .content-bg.single-entry{background:transparent!important;box-shadow:none!important}
#tcrs{--g:#1f4a33;--g2:#163a27;--w:#7a1a31;--w2:#611427;--ink:#1d2a22;--m:#5c665f;--b:#e9e4d8;--bg:#faf8f3;width:100%;max-width:100%;margin-left:0;background:var(--bg);color:var(--ink);padding:16px 0 48px}
html body #tcrs,html body #tcrs *{font-family:Arial,Helvetica,sans-serif!important;box-sizing:border-box}
html body #tcrs h1,html body #tcrs h2,html body #tcrs h3{font-family:Georgia,'Times New Roman',serif!important;color:var(--ink);letter-spacing:0}
#tcrs a{text-decoration:none}#tcrs [hidden]{display:none!important}
#tcrs .tcrs-i{width:18px;height:18px;flex:none}
/* hero */
#tcrs .tcrs-hero{max-width:min(1440px,calc(100% - 40px));margin:0 auto 18px;display:grid;grid-template-columns:minmax(0,1.6fr) minmax(0,1fr);border-radius:18px;overflow:hidden;background:linear-gradient(100deg,#fbf2e3 0%,#f8ecd8 55%,#f3e2c4 100%);position:relative}
#tcrs .tcrs-hi{padding:38px 40px 34px;position:relative;z-index:2}
#tcrs .tcrs-eye{margin:0 0 10px;font-size:14px;letter-spacing:.32em;text-transform:uppercase;color:#a15a12;font-weight:700}
html body #tcrs .tcrs-hero h1{font-size:62px!important;line-height:1.02!important;margin:0 0 10px!important;color:#163a27!important;font-weight:700!important}
#tcrs .tcrs-sub{margin:0 0 22px;font-size:19px;color:#29362d}
#tcrs .tcrs-sf{display:grid;grid-template-columns:minmax(0,1.6fr) minmax(0,1fr) minmax(0,1fr) auto;gap:10px;background:#fff;padding:10px;border-radius:14px;box-shadow:0 10px 30px rgba(29,42,34,.1);max-width:960px}
#tcrs .tcrs-q,#tcrs .tcrs-sel{position:relative;display:block}
#tcrs .tcrs-q .tcrs-i,#tcrs .tcrs-sel>.tcrs-i:first-child{position:absolute;left:14px;top:50%;transform:translateY(-50%);color:#3f4a43;pointer-events:none}
#tcrs .tcrs-sel>.tcrs-i:last-child{position:absolute;right:12px;top:50%;transform:translateY(-50%);width:16px;height:16px;pointer-events:none}
html body #tcrs .tcrs-q input,html body #tcrs .tcrs-sel select{width:100%;height:48px!important;border:1px solid var(--b)!important;border-radius:10px!important;background:#fff!important;font-size:15px!important;color:var(--ink)!important;box-shadow:none!important;padding:0 14px 0 44px!important}
html body #tcrs .tcrs-sel select{appearance:none;-webkit-appearance:none;padding-right:36px!important;cursor:pointer}
html body #tcrs .tcrs-sf button{height:48px;padding:0 30px!important;border:0!important;border-radius:10px!important;background:var(--w)!important;color:#fff!important;font-weight:700!important;font-size:16px!important;cursor:pointer}
html body #tcrs .tcrs-sf button:hover{background:var(--w2)!important}
#tcrs .tcrs-img{background-size:cover;background-position:center 30%;position:relative;min-height:300px;-webkit-mask-image:linear-gradient(90deg,transparent 0,#000 30%);mask-image:linear-gradient(90deg,transparent 0,#000 30%)}
html body #tcrs .tcrs-script{position:absolute;right:28px;top:34px;font-family:'Caveat',cursive!important;font-size:30px;line-height:1.05;color:#fff;transform:rotate(-8deg);text-shadow:0 2px 10px rgba(0,0,0,.35);text-align:right}
/* tiles */
#tcrs .tcrs-tiles{max-width:1480px;margin:0 auto 22px;padding:0 20px;display:flex;gap:12px;overflow-x:auto;scrollbar-width:none}
#tcrs .tcrs-tiles::-webkit-scrollbar{display:none}
html body #tcrs .tcrs-tiles button{flex:0 0 auto;min-width:118px;display:flex;flex-direction:column;align-items:center;gap:8px;padding:14px 18px!important;border:1px solid var(--b)!important;border-radius:12px!important;background:#fff!important;color:var(--ink)!important;font-size:14px!important;font-weight:600!important;cursor:pointer;box-shadow:none!important;line-height:1.25!important}
#tcrs .tcrs-tiles .tcrs-i{width:28px;height:28px;color:var(--g)}
html body #tcrs .tcrs-tiles button:hover{border-color:#cfc8b8!important}
html body #tcrs .tcrs-tiles button.on{background:var(--g)!important;border-color:var(--g)!important;color:#fff!important}#tcrs .tcrs-tiles button.on .tcrs-i{color:#fff}
/* grid */
#tcrs .tcrs-grid{max-width:1480px;margin:0 auto;padding:0 20px;display:grid;grid-template-columns:minmax(0,1fr) 360px;gap:22px;align-items:start}
#tcrs .tcrs-hd{display:flex;align-items:flex-end;gap:16px;flex-wrap:wrap;margin-bottom:12px}
html body #tcrs .tcrs-hd h2{font-size:28px!important;margin:0!important;font-weight:700!important}#tcrs .tcrs-hd i{display:block;width:70px;height:4px;border-radius:4px;background:var(--g);margin-top:8px}
#tcrs .tcrs-hd p{flex:1;margin:0 0 4px;font-size:14px;color:var(--m);min-width:220px}
#tcrs .tcrs-sel.sm{width:170px}html body #tcrs .tcrs-sel.sm select{height:40px!important;padding-left:14px!important;font-size:14px!important}
#tcrs .tcrs-count{margin:0 0 12px;font-size:13.5px;color:var(--m)}
#tcrs .tcrs-cards{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px}
#tcrs .tcrs-card{display:flex;flex-direction:column;background:#fff;border:1px solid #efebe1;border-radius:14px;padding:16px;box-shadow:0 2px 10px rgba(29,42,34,.04);transition:box-shadow .15s}
#tcrs .tcrs-card:hover{box-shadow:0 10px 26px rgba(29,42,34,.1)}
#tcrs .tcrs-ch{display:grid;grid-template-columns:72px minmax(0,1fr);gap:14px;align-items:center;margin-bottom:10px}
#tcrs .tcrs-logo{position:relative;width:72px;height:72px;border-radius:16px;background:#f4f1ea;border:1px solid #ece6d8;display:grid;place-items:center;overflow:hidden}
#tcrs .tcrs-logo img{position:relative;z-index:2;width:46px;height:46px;object-fit:contain;background:#fff;border-radius:10px}
#tcrs .tcrs-logo b{position:absolute;inset:0;display:grid;place-items:center;font:700 28px Georgia,serif!important;color:var(--g)}
#tcrs .tcrs-logo.noimg img{display:none}
html body #tcrs .tcrs-card h3{font-size:19px!important;line-height:1.2!important;margin:0 0 6px!important;font-weight:700!important;word-break:break-word}
#tcrs .tcrs-pill{display:inline-flex;align-items:center;gap:6px;padding:4px 10px;border-radius:999px;font-size:12.5px;font-weight:600;background:#e8f1ea;color:var(--g)}
#tcrs .tcrs-pill .tcrs-i{width:14px;height:14px}
#tcrs .tcrs-pill.c-homebank{background:#e3f0ef;color:#1d5c57}#tcrs .tcrs-pill.c-calling{background:#fdf0dc;color:#a35a00}#tcrs .tcrs-pill.c-banking{background:#e6eef8;color:#1f4f86}#tcrs .tcrs-pill.c-immigration{background:#f1eafa;color:#5d3a8e}
#tcrs .tcrs-pill.c-travel{background:#fdf0dc;color:#9a5a14}#tcrs .tcrs-pill.c-education{background:#e4f1fb;color:#1b5f8c}#tcrs .tcrs-pill.c-careers{background:#efeae1;color:#6a4b1f}
#tcrs .tcrs-pill.c-shopping{background:#fbeaea;color:#8c2a2a}#tcrs .tcrs-pill.c-media{background:#fbe8f0;color:#7a1a31}#tcrs .tcrs-pill.c-community{background:#e8f1ea;color:#1f4a33}
#tcrs .tcrs-d{margin:0 0 8px;font-size:14px;line-height:1.5;color:#3d4740;flex:1}
#tcrs .tcrs-w{display:flex;align-items:center;gap:6px;margin:0 0 12px;font-size:12.5px;color:var(--m)}#tcrs .tcrs-w .tcrs-i{width:14px;height:14px}
#tcrs .tcrs-go{display:flex;align-items:center;justify-content:center;gap:8px;min-height:42px;border:1px solid var(--b);border-radius:10px;color:var(--w)!important;font-weight:700;font-size:15px;background:#fff}
#tcrs .tcrs-go:hover{border-color:var(--w);background:#fdf6f7}#tcrs .tcrs-go .tcrs-i{width:16px;height:16px}
#tcrs .tcrs-empty{background:#fff;border:1px dashed #d9d2c2;border-radius:14px;padding:34px;text-align:center;color:var(--m)}
html body #tcrs .tcrs-empty button{margin-top:6px;border:0!important;border-radius:9px!important;background:var(--g)!important;color:#fff!important;padding:11px 18px!important;font-weight:700!important;cursor:pointer}
#tcrs .tcrs-fine{margin:18px 0 0;font-size:12.5px;line-height:1.55;color:#7a827c}
/* rail */
#tcrs .tcrs-rail{display:grid;gap:14px;position:sticky;top:90px}
#tcrs .tcrs-box{display:grid;grid-template-columns:48px 1fr;gap:12px;padding:20px;border-radius:14px;border:1px solid #e6e1d5}
#tcrs .tcrs-box>.tcrs-i{width:44px;height:44px}
#tcrs .tcrs-box.g{background:#eef3ec;border-color:#dfe8db}#tcrs .tcrs-box.g>.tcrs-i{color:var(--g)}
#tcrs .tcrs-box.r{background:#fbecee;border-color:#f1d9dd}#tcrs .tcrs-box.r>.tcrs-i{color:#fff;background:var(--w);border-radius:50%;padding:9px}
#tcrs .tcrs-box.y{background:#fbf3e4;border-color:#f0e2c2}#tcrs .tcrs-box.y>.tcrs-i{color:var(--g)}
html body #tcrs .tcrs-box h2{font-size:21px!important;margin:0 0 6px!important;font-weight:700!important}#tcrs .tcrs-box.r h2{color:var(--w)!important}
#tcrs .tcrs-box p{margin:0 0 14px;font-size:14.5px;line-height:1.5;color:#3d4740}
html body #tcrs .tcrs-box button,#tcrs .tcrs-box a{display:flex;align-items:center;justify-content:center;gap:8px;width:100%;min-height:44px;border:0!important;border-radius:10px!important;background:var(--g)!important;color:#fff!important;font-weight:700!important;font-size:15px!important;cursor:pointer;padding:0 14px!important}
html body #tcrs .tcrs-box.r button{background:var(--w)!important}
html body #tcrs .tcrs-box.y a{background:#fff!important;color:var(--g)!important;border:1px solid var(--g)!important}
/* modal */
#tcrs .tcrs-modal{position:fixed;inset:0;z-index:100000;background:rgba(18,26,21,.55);display:flex;align-items:flex-start;justify-content:center;padding:50px 14px;overflow:auto}
#tcrs .tcrs-mb{position:relative;width:100%;max-width:540px;background:#fff;border-radius:16px;padding:26px 24px;display:grid;gap:12px;box-shadow:0 30px 70px rgba(0,0,0,.3)}
html body #tcrs .tcrs-mb h2{font-size:24px!important;margin:0!important}#tcrs .tcrs-ms{margin:0;font-size:14px;color:var(--m)}
#tcrs .tcrs-mb label{display:grid;gap:5px;font-size:13.5px;font-weight:700}
html body #tcrs .tcrs-mb input:not([type=checkbox]),html body #tcrs .tcrs-mb select,html body #tcrs .tcrs-mb textarea{width:100%;border:1px solid #ddd6c6!important;border-radius:9px!important;padding:10px 12px!important;font-size:15px!important;background:#fff!important;font-weight:400;box-shadow:none!important;color:var(--ink)!important}
#tcrs .tcrs-mb label.ck{display:flex;gap:10px;align-items:center;font-weight:400}
html body #tcrs .tcrs-mb button[type=submit]{min-height:46px;border:0!important;border-radius:10px!important;background:var(--w)!important;color:#fff!important;font-weight:700!important;font-size:15px!important;cursor:pointer}
html body #tcrs .tcrs-x{position:absolute;right:12px;top:10px;width:36px;height:36px;border:0!important;background:none!important;font-size:26px!important;color:var(--m)!important;cursor:pointer;padding:0!important;box-shadow:none!important}
#tcrs .tcrs-hp{position:absolute;left:-9999px;width:1px;height:1px;opacity:0}
#tcrs .tcrs-msg{margin:0;font-weight:700;font-size:14px}#tcrs .tcrs-msg.ok{color:var(--g)}#tcrs .tcrs-msg.err{color:var(--w)}
body.tcrs-lock{overflow:hidden}
@media (max-width:1300px){#tcrs .tcrs-cards{grid-template-columns:repeat(2,minmax(0,1fr))}html body #tcrs .tcrs-hero h1{font-size:50px!important}}
@media (max-width:1060px){#tcrs .tcrs-hero{grid-template-columns:1fr;margin:0 16px 18px}#tcrs .tcrs-img{display:none}#tcrs .tcrs-grid{grid-template-columns:minmax(0,1fr)}#tcrs .tcrs-rail{position:static;grid-template-columns:repeat(auto-fit,minmax(260px,1fr))}}
@media (max-width:760px){#tcrs{padding-top:8px}#tcrs .tcrs-hi{padding:24px 18px}html body #tcrs .tcrs-hero h1{font-size:36px!important}#tcrs .tcrs-sub{font-size:16px}#tcrs .tcrs-eye{font-size:12px}
#tcrs .tcrs-sf{grid-template-columns:1fr}#tcrs .tcrs-q{grid-column:1/-1}html body #tcrs .tcrs-sf button{grid-column:1/-1}
#tcrs .tcrs-cards{grid-template-columns:minmax(0,1fr)}#tcrs .tcrs-tiles{padding:0 16px}html body #tcrs .tcrs-tiles button{min-width:104px;padding:12px!important;font-size:13px!important}#tcrs .tcrs-grid{padding:0 16px}#tcrs .tcrs-sel.sm{width:100%}}
`;

export const RES_JS = String.raw`(function(){
var R=document.getElementById('tcrs');if(!R)return;
var AJ='/api/resources/suggest/',NC='';
var q=R.querySelector('[data-tcrs-q]'),wh=R.querySelector('[data-tcrs-where]'),cs=R.querySelector('[data-tcrs-catsel]'),so=R.querySelector('[data-tcrs-sort]'),box=R.querySelector('.tcrs-cards'),cards=[].slice.call(R.querySelectorAll('.tcrs-card')),cnt=R.querySelector('.tcrs-count'),em=R.querySelector('.tcrs-empty'),tiles=R.querySelectorAll('[data-tcrs-cat]');
var cat=R.dataset.cat||'';
R.querySelectorAll('[data-tcrs-logo]').forEach(function(i){function chk(){if(!i.naturalWidth||i.naturalWidth<24)i.parentNode.classList.add('noimg')}i.addEventListener('error',function(){i.parentNode.classList.add('noimg')});if(i.complete)chk();else i.addEventListener('load',chk)});
function apply(){var t=(q.value||'').trim().toLowerCase(),w=wh.value,n=0;cards.forEach(function(c){var ok=(!cat||c.dataset.cat===cat)&&(!w||!c.dataset.where||c.dataset.where.split(',').indexOf(w)>-1)&&(!t||t.split(/\s+/).every(function(x){return c.dataset.text.indexOf(x)>-1}));c.hidden=!ok;if(ok)n++});
 var s=so.value,arr=cards.slice();arr.sort(function(a,b){if(s==='az')return a.dataset.name.localeCompare(b.dataset.name);if(s==='cat')return a.dataset.cat.localeCompare(b.dataset.cat)||a.dataset.name.localeCompare(b.dataset.name);return (b.dataset.f-a.dataset.f)||(a.dataset.o-b.dataset.o)});arr.forEach(function(c){box.appendChild(c)});
 cnt.textContent=n+(n===1?' resource':' resources')+(cat?' in '+R.querySelector('[data-tcrs-cat="'+cat+'"] span').textContent:'')+(w?' for '+wh.options[wh.selectedIndex].text:'');em.hidden=n>0;
 tiles.forEach(function(b){var on=b.dataset.tcrsCat===cat;b.classList.toggle('on',on);b.setAttribute('aria-pressed',on?'true':'false')});cs.value=cat;
 try{var u=new URL(location.href);if(cat)u.searchParams.set('cat',cat);else u.searchParams.delete('cat');history.replaceState(null,'',u)}catch(e){}}
tiles.forEach(function(b){b.addEventListener('click',function(){cat=b.dataset.tcrsCat;apply()})});
cs.addEventListener('change',function(){cat=cs.value;apply()});wh.addEventListener('change',apply);so.addEventListener('change',apply);
var tm;q.addEventListener('input',function(){clearTimeout(tm);tm=setTimeout(apply,150)});
R.querySelector('[data-tcrs-go]').addEventListener('click',function(){apply();box.scrollIntoView({behavior:'smooth',block:'start'})});
apply();
/* modal */
var m=document.getElementById('tcrs-modal'),f=m.querySelector('[data-tcrs-form]'),msg=f.querySelector('.tcrs-msg'),last;
function open(p){last=document.activeElement;m.hidden=false;document.body.classList.add('tcrs-lock');f.reset();msg.textContent='';msg.className='tcrs-msg';f.querySelectorAll('label,button[type=submit]').forEach(function(x){x.hidden=false});f.provider.checked=p==='1';m.querySelector('#tcrs-mh').textContent=p==='1'?'Submit Your Platform':'Suggest a Resource';if(cat)f.cat.value=cat;f.name.focus()}
function close(){m.hidden=true;document.body.classList.remove('tcrs-lock');if(last)last.focus()}
R.querySelectorAll('[data-tcrs-open]').forEach(function(b){b.addEventListener('click',function(){open(b.dataset.tcrsOpen)})});
m.addEventListener('click',function(e){if(e.target===m||e.target.closest('.tcrs-x'))close()});document.addEventListener('keydown',function(e){if(e.key==='Escape'&&!m.hidden)close()});
f.addEventListener('submit',function(e){e.preventDefault();var b=f.querySelector('button[type=submit]');b.disabled=true;msg.className='tcrs-msg';msg.textContent='Sending…';var fd=new FormData(f);fd.append('action','tcrs_suggest');fd.append('nonce',NC);
 fetch(AJ,{method:'POST',credentials:'same-origin',body:fd}).then(function(r){return r.json()}).then(function(j){msg.textContent=j.msg||'Something went wrong.';msg.className='tcrs-msg '+(j.ok?'ok':'err');if(j.ok){f.querySelectorAll('label,button[type=submit]').forEach(function(x){x.hidden=true})}b.disabled=false}).catch(function(){msg.textContent='Something went wrong. Please try again.';msg.className='tcrs-msg err';b.disabled=false})});
})();
`;
