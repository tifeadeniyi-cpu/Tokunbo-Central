// Ported verbatim from WordPress snippets 82 (profile), 227 (follow), 182 (community layout) and 183 (members list).
export const TCPF_CSS = String.raw`.tcpf{font-family:Arial,Helvetica,sans-serif;color:#29362d;width:min(1400px,calc(100vw - 16px));margin-left:50%;transform:translateX(-50%);padding:0 0 40px}
.tcpf *{box-sizing:border-box}.tcpf a{text-decoration:none}
.tcpf-svg{width:20px;height:20px;flex:none}
body .tcpf h1,body .tcpf h2,body .tcpf h3{font-family:Georgia,"Times New Roman",serif!important;color:#1f2a22!important;margin:0!important;font-weight:700!important}
body .tcpf p{margin:0!important}
.tcpf-cover{height:200px;background:#1f2a22 center 40%/cover no-repeat;position:relative;border-radius:0 0 14px 14px}
.tcpf-cover:before{content:"";position:absolute;inset:0;background:linear-gradient(90deg,rgba(0,0,0,0) 40%,rgba(0,0,0,.55));border-radius:inherit}
.tcpf-cover p{position:absolute;right:8%;top:50%;transform:translateY(-50%);color:#f3e6c8;font:400 1.35rem/1.2 Georgia,serif;letter-spacing:.06em;text-transform:uppercase;text-align:center}
.tcpf-g{display:grid;grid-template-columns:260px minmax(0,1fr) 300px;gap:20px;padding:0 20px;align-items:start}
.tcpf-l,.tcpf-r{display:flex;flex-direction:column;gap:16px;min-width:0}
.tcpf-av{position:relative;margin-top:-90px;width:200px;height:200px;align-self:center}
.tcpf-av img{width:200px;height:200px;border-radius:50%;border:6px solid #fff;box-shadow:0 6px 20px rgba(0,0,0,.15);object-fit:cover;background:#f0ebde}
.tcpf-cam{position:absolute;right:12px;bottom:12px;width:44px;height:44px;border-radius:50%;background:#1f2a22;color:#fff!important;display:grid;place-items:center;border:3px solid #fff}
.tcpf-box{background:#fff;border:1px solid #ece6d6;border-radius:12px;padding:18px}
body .tcpf .tcpf-box h3{display:flex;align-items:center;gap:8px;font-size:1.1rem!important;margin-bottom:10px!important}
.tcpf-box>p{font-size:13.5px;line-height:1.55;color:#4d574f}
.tcpf-facts{list-style:none;margin:12px 0 0;padding:12px 0 0;border-top:1px solid #f0ebde;display:flex;flex-direction:column;gap:10px}
.tcpf-facts li{display:flex;align-items:center;gap:10px;font-size:13.5px;color:#2f3a33;flex-wrap:wrap}
.tcpf-facts .tcpf-svg{width:17px;height:17px;color:#5b665e}
.tcpf-facts a{color:#1f4a33!important;text-decoration:underline!important}
.tcpf-facts li.priv em{font-style:normal;font-size:11px;color:#7a1a31;background:#fbf0f1;padding:2px 6px;border-radius:4px}
.tcpf-chips{display:flex;flex-wrap:wrap;gap:8px}
.tcpf-chips a{font-size:12.5px;color:#2f3a33!important;background:#f3efe4;border-radius:20px;padding:6px 11px}
.tcpf-chips i{font-style:normal;color:#7d857a;margin-left:3px}
.tcpf-m{min-width:0;display:flex;flex-direction:column;gap:16px;padding-top:18px}
.tcpf-head{display:flex;justify-content:space-between;gap:16px;align-items:flex-start;flex-wrap:wrap}
.tcpf-hl{min-width:0;flex:1}
body .tcpf .tcpf-head h1{font-size:2rem!important;line-height:1.15!important;display:flex;align-items:center;gap:8px}
.tcpf-vf{width:24px;height:24px;border-radius:50%;background:#1f4a33;color:#fff;display:inline-grid;place-items:center}.tcpf-vf .tcpf-svg{width:15px;height:15px;stroke-width:2.6}
.tcpf-meta{display:flex;flex-wrap:wrap;gap:16px;margin-top:4px!important;font-size:14px;color:#5b665e}
.tcpf-meta span{display:inline-flex;align-items:center;gap:5px}.tcpf-meta .tcpf-svg{width:16px;height:16px}
.tcpf-bio{font-size:14.5px;line-height:1.55;color:#2f3a33;margin-top:10px!important;max-width:620px}
.tcpf-badges{display:flex;flex-wrap:wrap;gap:8px;margin-top:12px}
.tcpf-badges span{display:inline-flex;align-items:center;gap:6px;font-size:12.5px;font-weight:700;padding:6px 12px;border-radius:20px}
.tcpf-badges .tcpf-svg{width:15px;height:15px}
.tcpf-badges .g{background:#1f4a33;color:#fff}.tcpf-badges .y{background:#fbf3e3;color:#8a6a1f;border:1px solid #ecd9a8}.tcpf-badges .v{background:#eaf3ec;color:#1f4a33;border:1px solid #cfe0d4}.tcpf-badges .r{background:#fbf0f1;color:#7a1a31;border:1px solid #efd9dc}
.tcpf-act{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
.tcpf-btn,.tcpf-btn:not(#x):not(#y){display:inline-flex;align-items:center;justify-content:center;gap:7px;padding:10px 16px;border-radius:7px;background:#1f4a33!important;border:1px solid #1f4a33!important;color:#fff!important;font:700 13.5px/1 Arial,sans-serif!important;cursor:pointer;box-shadow:none!important;white-space:nowrap}
.tcpf-btn.ghost:not(#x):not(#y){background:#fff!important;color:#1f2a22!important;border-color:#ddd6c4!important}
.tcpf-btn.red:not(#x):not(#y){background:#7a1a31!important;border-color:#7a1a31!important}
.tcpf-btn.sm:not(#x):not(#y){padding:8px 12px;font-size:12.5px!important}
.tcpf-btn.wide:not(#x):not(#y){width:100%;padding:12px}
.tcpf-btn .tcpf-svg{width:16px;height:16px}
.tcpf-follow:empty{display:none}
.tcpf-follow a,.tcpf-follow button,.tcpf-follow span[class*=follow]{display:inline-flex!important;align-items:center;gap:6px;padding:10px 16px!important;border-radius:7px!important;background:#7a1a31!important;color:#fff!important;font:700 13.5px/1 Arial,sans-serif!important;border:0!important;cursor:pointer}
.tcpf-stats{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));row-gap:14px;background:#fff;border:1px solid #ece6d6;border-radius:12px;padding:14px 6px}
.tcpf-stats>*{min-width:0;display:flex;align-items:center;gap:10px;padding:4px 14px;border-left:1px solid #f0ebde;color:#2f3a33!important}
.tcpf-stats>*:nth-child(4n+1){border-left:0}
.tcpf-stats .tcpf-svg{width:24px;height:24px;color:#1f2a22}
.tcpf-stats span{display:flex;flex-direction:column;font-size:12px;color:#5b665e}.tcpf-stats b{font:700 1.15rem/1.15 Georgia,serif;color:#1f2a22}
.tcpf-tabs{display:flex;gap:4px;border-bottom:1px solid #ece6d6;overflow-x:auto;scrollbar-width:none}
.tcpf-tabs::-webkit-scrollbar{display:none}
body .tcpf .tcpf-tabs button,.tcpf-tabs a{background:none!important;border:0!important;border-bottom:3px solid transparent!important;border-radius:0!important;box-shadow:none!important;padding:12px 16px!important;font:600 14.5px Arial,sans-serif!important;color:#5b665e!important;cursor:pointer;white-space:nowrap;margin-bottom:-1px}
body .tcpf .tcpf-tabs button.on{color:#7a1a31!important;border-bottom-color:#7a1a31!important;font-family:Georgia,serif!important;font-size:16px!important;font-weight:700!important}
.tcpf-pane[hidden]{display:none}
.tcpf-pane{display:flex;flex-direction:column;gap:22px}
.tcpf-hd{display:flex;justify-content:space-between;align-items:center;margin-bottom:12px}
body .tcpf .tcpf-hd h2{display:flex;align-items:center;gap:8px;font-size:1.25rem!important}
.tcpf-hd a,.tcpf-lnk,.tcpf-bh a{display:inline-flex;align-items:center;gap:5px;color:#1f4a33!important;font-weight:700;font-size:13px}
.tcpf-hd a .tcpf-svg,.tcpf-lnk .tcpf-svg{width:15px;height:15px}
.tcpf-lnk{margin-top:10px}
.tcpf-g3{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px}
.tcpf-dc{display:flex;flex-direction:column;gap:10px;padding:14px;border:1px solid #ece6d6;border-radius:12px;background:#fff;color:#1f2a22!important}
.tcpf-dc:hover,.tcpf-pc:hover{box-shadow:0 6px 18px rgba(31,42,34,.1)}
.tcpf-dch{display:flex;align-items:center;gap:8px}.tcpf-dch img{width:32px;height:32px;border-radius:50%;object-fit:cover}
.tcpf-dch span{display:flex;flex-direction:column;font-size:13px}.tcpf-dch small{font-size:11.5px;color:#7d857a}
.tcpf-dct{font:700 1.02rem/1.3 Georgia,serif}
.tcpf-dcf{display:flex;gap:16px;margin-top:auto;font-size:12.5px;color:#5b665e}.tcpf-dcf span{display:inline-flex;align-items:center;gap:5px}.tcpf-dcf .tcpf-svg{width:15px;height:15px}
.tcpf-pc{display:flex;flex-direction:column;border:1px solid #ece6d6;border-radius:12px;overflow:hidden;background:#fff;color:#1f2a22!important}
.tcpf-pi{position:relative;aspect-ratio:16/9;background:#f0ebde center/cover no-repeat}
.tcpf-pi em{position:absolute;left:10px;top:10px;font-style:normal;font-size:10.5px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;background:#fbf3e3;color:#7a1a31;padding:4px 7px;border-radius:4px}
.tcpf-pt{display:flex;flex-direction:column;gap:6px;padding:12px 14px 14px}
.tcpf-pt b{font:700 1rem/1.3 Georgia,serif}.tcpf-pt small{font-size:12px;color:#7d857a}.tcpf-pt small.ex{font-size:13px;line-height:1.45;color:#4d574f}
.tcpf-empty{font-size:14px;color:#5b665e;background:#fbf8f0;border:1px dashed #ddd6c4;border-radius:10px;padding:16px}
.tcpf-empty a{color:#1f4a33!important;font-weight:700;text-decoration:underline!important}
.tcpf-privnote{font-size:12px;color:#7a1a31;margin-top:8px!important}
.tcpf-r{padding-top:18px}
.tcpf-bh{display:flex;justify-content:space-between;align-items:center;margin-bottom:6px}
body .tcpf .tcpf-bh h3{margin-bottom:0!important;font-size:1.02rem!important}
.tcpf-ring{display:flex;align-items:center;gap:14px;margin-bottom:12px;position:relative}
.tcpf-ring svg{width:84px;height:84px;flex:none}
.tcpf-ring>b{position:absolute;left:0;width:84px;text-align:center;font:700 1.2rem Georgia,serif;color:#1f2a22}
.tcpf-ring p{font-size:12.5px;line-height:1.45;color:#4d574f}.tcpf-ring p b{font-size:13.5px;color:#1f2a22}
.tcpf-todo{margin:0 0 12px 18px;padding:0;font-size:12.5px;color:#5b665e;line-height:1.7}
.tcpf-share{background:#fbf3e8;border-color:#f0e2c8}
.tcpf-share b{display:flex;align-items:center;gap:8px;font-size:14.5px;color:#1f2a22}
.tcpf-share p{font-size:13px;color:#4d574f;margin:6px 0 10px!important}
.tcpf-tr,.tcpf-cm,.tcpf-ev{list-style:none;margin:0;padding:0}
.tcpf-tr li{display:flex;gap:10px;padding:10px 0;border-bottom:1px solid #f3efe4}.tcpf-tr li:last-child{border-bottom:0}
.tcpf-tr li>b{width:26px;height:26px;flex:none;border-radius:50%;background:#f3efe4;display:grid;place-items:center;font-size:12px}
.tcpf-tr a{display:block;font-size:13.5px;line-height:1.35;font-weight:600;color:#1f2a22!important}.tcpf-tr small{font-size:12px;color:#7d857a}
.tcpf-svg.fire,.tcpf-box h3 .tcpf-svg{color:#1f4a33}
.tcpf-cm li{display:flex;align-items:center;gap:10px;padding:8px 0}
.tcpf-cmi{width:38px;height:38px;flex:none;border-radius:50%;color:#fff;display:grid;place-items:center;font:700 15px Georgia,serif}
.tcpf-cm li>div{flex:1;min-width:0;display:flex;flex-direction:column}.tcpf-cm b{font-size:13.5px}.tcpf-cm small{font-size:12px;color:#7d857a}
.tcpf-cm a{font-size:12.5px;font-weight:700;color:#1f2a22!important;border:1px solid #ddd6c4;border-radius:6px;padding:6px 12px}
.tcpf-ev li{display:flex;gap:12px;align-items:center;padding:8px 0}
.tcpf-evd{width:48px;flex:none;text-align:center;border:1px solid #ece6d6;border-radius:8px;padding:5px 0;display:flex;flex-direction:column;line-height:1.1}
.tcpf-evd small{font-size:10.5px;font-weight:700;text-transform:uppercase;color:#7a1a31}.tcpf-evd b{font:700 1.3rem Georgia,serif}
.tcpf-ev a{display:block;font-size:13.5px;font-weight:700;line-height:1.3;color:#1f2a22!important}.tcpf-ev small{display:flex;align-items:center;gap:4px;font-size:12px;color:#7d857a;margin-top:3px}.tcpf-ev .tcpf-svg{width:13px;height:13px}
@media(max-width:1250px){.tcpf-g{grid-template-columns:240px minmax(0,1fr)}.tcpf-r{grid-column:1/-1;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));padding-top:0}.tcpf-g3{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media(max-width:860px){.tcpf-g{grid-template-columns:minmax(0,1fr);padding:0 12px}.tcpf-av{margin-top:-80px;width:150px;height:150px}.tcpf-av img{width:150px;height:150px}.tcpf-m{padding-top:0;order:-2}.tcpf-l{display:contents}.tcpf-av{order:-3;justify-self:center}.tcpf-head{flex-direction:column;align-items:stretch}.tcpf-hl{flex:none}.tcpf-r{grid-template-columns:minmax(0,1fr)}.tcpf-g3{grid-template-columns:minmax(0,1fr)}.tcpf-cover{height:150px;border-radius:0}.tcpf-cover p{font-size:.95rem;right:16px}.tcpf-stats{grid-template-columns:repeat(2,minmax(0,1fr))}.tcpf-stats>*{border-left:0!important;padding:4px 12px}body .tcpf .tcpf-head h1{font-size:1.6rem!important}}`;
export const TCPF_JS = String.raw`(function(){var r=document.querySelector('.tcpf');if(!r)return;
function show(k){r.querySelectorAll('[data-tcpf-tab]').forEach(function(b){var on=b.getAttribute('data-tcpf-tab')===k;b.classList.toggle('on',on);b.setAttribute('aria-selected',on?'true':'false')});r.querySelectorAll('[data-tcpf-pane]').forEach(function(p){var on=p.getAttribute('data-tcpf-pane')===k;p.hidden=!on;p.classList.toggle('on',on)});}
r.querySelectorAll('[data-tcpf-tab]').forEach(function(b){b.addEventListener('click',function(){show(b.getAttribute('data-tcpf-tab'))})});
r.querySelectorAll('[data-tcpf-go]').forEach(function(a){a.addEventListener('click',function(e){e.preventDefault();show(a.getAttribute('data-tcpf-go'));var t=r.querySelector('.tcpf-tabs');if(t)t.scrollIntoView({behavior:'smooth',block:'start'})})});
var sh=r.querySelector('[data-tcpf-share]');if(sh)sh.addEventListener('click',function(){var u=sh.getAttribute('data-tcpf-share');if(navigator.share){navigator.share({title:document.title,url:u}).catch(function(){});}else if(navigator.clipboard){navigator.clipboard.writeText(u).then(function(){var t=sh.lastChild;var o=t.textContent;t.textContent='Link copied';setTimeout(function(){t.textContent=o},1800)});}});
})();`;
export const TCFL_CSS = String.raw`.tcfl-b{display:inline-flex;align-items:center;justify-content:center;gap:7px;cursor:pointer}
.tcfl-b svg .c{display:none}.tcfl-b.on svg .p{display:none}.tcfl-b.on svg .c{display:inline}
html body .tcmb-cn.tcfl-b{background:var(--g,#1f4d36)!important;color:#fff!important}
html body .tcmb-cn.tcfl-b.on,html body #tcrp .tcmb-cn.tcfl-b.on:not(#x){background:#fff!important;color:var(--g,#1f4d36)!important;border-color:var(--g,#1f4d36)!important}
html body .tcmb-cn.tcfl-b .tcrp-i{display:none}
html body .tcpf-follow .tcfl-b{display:inline-flex!important;align-items:center;gap:6px;padding:10px 16px!important;border-radius:7px!important;background:#7a1a31!important;color:#fff!important;border:1.5px solid #7a1a31!important;font-weight:700!important;font-size:14px!important}
html body .tcpf-follow .tcfl-b.on{background:#fff!important;color:#7a1a31!important}
.tcfl-b[disabled]{opacity:.6;cursor:wait}
.tcfl-toast{position:fixed;left:50%;bottom:24px;transform:translateX(-50%);background:#1d2a22;color:#fff;padding:11px 16px;border-radius:12px;font:600 14px Montserrat,system-ui,sans-serif;z-index:99999;opacity:0;transition:.2s;pointer-events:none}
.tcfl-toast.on{opacity:1}
/* profile badges on one line */
html body .tcpf-badges{display:flex!important;flex-wrap:nowrap!important;gap:6px!important;align-items:center;overflow-x:auto;scrollbar-width:none;max-width:100%}
html body .tcpf-badges::-webkit-scrollbar{display:none}
html body .tcpf-badges>*{flex:none!important;height:30px!important;font-size:12px!important;white-space:nowrap!important;margin:0!important;box-sizing:border-box}
html body .tcpf-badges>.g{padding:4px 10px!important}
html body .tcpf-badges>.tcir-b{padding:3px 9px 3px 3px!important}
html body .tcpf-badges>.tcir-b img{width:22px!important;height:22px!important}
html body .tcpf-badges>.tctx-st{padding:2px 9px 2px 3px!important}
html body .tcpf-badges svg{width:15px!important;height:15px!important}
html body .tcpf-badges>.tctx-st .tcbg-m{width:22px!important;height:22px!important}
html body .tcpf-badges>.tcir-b em{display:none!important}
html body .tcpf-head .tcpf-act{flex:0 0 auto!important;display:flex!important;flex-wrap:nowrap!important;gap:8px!important;align-items:center!important;justify-content:flex-end!important;align-self:flex-start}
html body .tcpf-head .tcpf-act>div:has(.tcdm-msgbtn){display:contents!important}
html body .tcpf-head .tcpf-act .tcdm-msgbtn,html body .tcpf-head .tcpf-act .tcpf-btn,html body .tcpf-head .tcpf-act .tcfl-b{height:40px!important;min-height:40px!important;padding:0 16px!important;margin:0!important;width:100%!important;box-sizing:border-box!important;display:inline-flex!important;align-items:center!important;justify-content:center!important;gap:6px!important;border-radius:8px!important;font-size:14px!important;white-space:nowrap!important}
html body .tcpf-head .tcpf-act:has(>:nth-child(4)),html body .tcpf-head .tcpf-act:has(.tcdm-msgbtn){display:grid!important;grid-template-columns:repeat(2,auto)!important;align-content:start;justify-content:end!important}
html body .tcpf-head .tcpf-act>a,html body .tcpf-head .tcpf-act>button{white-space:nowrap!important}
html body .tcpf-head .tcpf-act>*{margin:0!important;width:100%!important;justify-content:center!important;box-sizing:border-box}
html body .tcpf-head .tcpf-act>.tcpf-follow:empty{display:none!important}
html body .tcpf-head .tcpf-act>.tcpf-follow{display:block!important}
html body .tcpf-head .tcpf-act>.tcpf-follow .tcfl-b{width:100%!important;justify-content:center}
@media (max-width:700px){html body .tcpf-head .tcpf-act{justify-content:stretch!important;width:100%!important;grid-template-columns:1fr 1fr!important}}`;
export const TCFL_JS = String.raw`(function(){
var API='/wp-json/tc/v1/follow/',T;
function toast(m){if(!T){T=document.createElement('div');T.className='tcfl-toast';T.setAttribute('role','status');document.body.appendChild(T);}T.textContent=m;T.classList.add('on');clearTimeout(T._t);T._t=setTimeout(function(){T.classList.remove('on');},3000);}
document.addEventListener('click',function(e){var b=e.target.closest('[data-tcfl]');if(!b)return;e.preventDefault();e.stopPropagation();
 var on=b.getAttribute('aria-pressed')!=='true',u=b.getAttribute('data-tcfl');b.disabled=true;
 fetch(API,{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({user:u,on:on?1:0})}).then(function(r){return r.json().then(function(j){if(!r.ok)throw new Error(j&&j.message||'Something went wrong. Please try again.');return j;});})
 .then(function(j){document.querySelectorAll('[data-tcfl="'+u+'"]').forEach(function(x){x.classList.toggle('on',j.following);x.setAttribute('aria-pressed',j.following?'true':'false');x.querySelector('span').textContent=j.following?'Following':'Follow';});
  var c=document.querySelector('[data-tcfl-fol]');if(c)c.textContent=j.followers;toast(j.following?'You’re now following this member.':'Unfollowed.');})
 .catch(function(err){toast(err.message);}).then(function(){b.disabled=false;});},true);
})();`;
export const TCRP_CSS = String.raw`#tcrp{--g:#1f4a33;--g2:#163a27;--w:#7a1a31;--w2:#611427;--ink:#1d2a22;--m:#5c665f;--b:#e9e4d8;--bg:#faf8f3;--card:#fff;width:100vw;max-width:100vw;margin-left:calc(50% - 50vw);background:var(--bg);color:var(--ink);padding:0 0 48px}
html body #tcrp,html body #tcrp *{font-family:Arial,Helvetica,sans-serif!important;box-sizing:border-box}
html body #tcrp .tcrp-h1,html body #tcrp h2{font-family:Georgia,'Times New Roman',serif!important;color:var(--ink);letter-spacing:0}
#tcrp a{color:inherit;text-decoration:none}
html body #tcrp i[class*="fa-"]{font-family:"Font Awesome 6 Free","Font Awesome 5 Free","FontAwesome"!important;font-weight:900!important;font-style:normal}
#tcrp .tcrp-i{width:18px;height:18px;flex:none}
#tcrp [hidden]{display:none!important}
/* hero */
#tcrp .tcrp-hero{position:relative;background:linear-gradient(90deg,rgba(22,58,39,.97) 0%,rgba(22,58,39,.9) 38%,rgba(22,58,39,.45) 70%,rgba(22,58,39,.2) 100%),var(--img) center 60%/cover no-repeat;color:#fff;min-height:188px}
#tcrp .tcrp-hw{max-width:1440px;margin:0 auto;padding:22px 28px 26px 321px;position:relative;min-height:188px}
#tcrp .tcrp-bc{display:flex;gap:8px;align-items:center;font-size:14px;color:rgba(255,255,255,.88)}#tcrp .tcrp-bc a:hover{color:#fff;text-decoration:underline}
html body #tcrp .tcrp-h1{color:#fff!important;font-size:50px!important;line-height:1.05!important;margin:16px 0 8px!important;font-weight:700!important}
#tcrp .tcrp-sub{margin:0;font-size:18px;color:rgba(255,255,255,.92)}
html body #tcrp .tcrp-script{font-family:'Caveat',cursive!important;position:absolute;right:300px;top:30px;font-size:30px;line-height:1.05;color:#fff;transform:rotate(-8deg);text-shadow:0 2px 10px rgba(0,0,0,.35)}
#tcrp .tcrp-script::after{content:"";display:block;width:110px;height:3px;border-radius:3px;background:#e0a33a;margin:6px 0 0 10px;transform:rotate(-4deg)}
#tcrp .tcrp-start{position:absolute;right:28px;bottom:26px;display:inline-flex;align-items:center;gap:10px;background:var(--w);color:#fff!important;border:2px solid rgba(255,255,255,.85);border-radius:10px;padding:13px 22px;font-size:16px;font-weight:700;box-shadow:0 8px 22px rgba(0,0,0,.25)}
#tcrp .tcrp-start:hover{background:var(--w2)}
/* grid */
#tcrp .tcrp-grid{max-width:1440px;margin:0 auto;padding:0 28px;display:grid;grid-template-columns:265px minmax(0,1fr) 340px;gap:24px;align-items:start}
/* nav */
#tcrp .tcrp-nav{background:var(--card);border-radius:0 0 16px 16px;margin-top:-40px;position:relative;z-index:2;padding:22px 14px 18px;box-shadow:0 10px 30px rgba(29,42,34,.08);position:sticky;top:90px}
#tcrp .tcrp-nh{display:flex;align-items:center;gap:10px;font-weight:700;font-size:16px;padding:0 10px 10px;color:var(--ink)}#tcrp .tcrp-nh .tcrp-i{width:22px;height:22px;color:var(--g)}
#tcrp .tcrp-nh2{margin-top:14px;padding-top:16px;border-top:1px solid var(--b)}
#tcrp .tcrp-nl{list-style:none;margin:0;padding:0}
#tcrp .tcrp-nl2{margin-top:10px;padding-top:10px;border-top:1px solid var(--b)}
#tcrp .tcrp-nl a{display:flex;align-items:center;gap:12px;padding:9px 10px;border-radius:9px;font-size:14px;color:#2b362f}
#tcrp .tcrp-nl a:hover{background:#f3f4ef}
#tcrp .tcrp-nl a.on{background:#e8ede5;color:var(--g);font-weight:700}
#tcrp .tcrp-nl a .tcrp-i{color:#3f4a43}#tcrp .tcrp-nl a.on .tcrp-i{color:var(--g)}
#tcrp .tcrp-nl a span{flex:1;min-width:0}
#tcrp .tcrp-nl b{min-width:22px;height:22px;border-radius:11px;background:var(--w);color:#fff;font-size:12px;display:grid;place-items:center;padding:0 6px}
#tcrp .tcrp-nl a .tcrp-ci{flex:none;width:22px;display:grid;place-items:center;color:var(--c);font-size:16px}#tcrp .tcrp-ci .tcrp-i{color:var(--c)!important}
#tcrp .tcrp-join{margin:12px 4px 0;padding:14px;border-radius:12px;background:#f3f1ea;font-size:13.5px;color:var(--m)}#tcrp .tcrp-join p{margin:0 0 10px}
#tcrp .tcrp-join a{display:block;text-align:center;background:var(--g);color:#fff!important;border-radius:8px;padding:10px;font-weight:700}
/* main */
#tcrp .tcrp-main{padding-top:20px;min-width:0}
#tcrp .tcrp-bar{display:flex;align-items:center;justify-content:space-between;gap:14px;margin:0 0 16px}
#tcrp .tcrp-tabs{display:flex;gap:8px;flex-wrap:wrap}
#tcrp .tcrp-tabs a{display:inline-flex;align-items:center;gap:8px;padding:9px 15px;border:1px solid var(--b);border-radius:11px;background:#fff;font-size:14px;white-space:nowrap;font-weight:600;color:#2b362f}
#tcrp .tcrp-tabs a .tcrp-i{color:var(--w)}
#tcrp .tcrp-tabs a:hover{border-color:#cfc8b8}
#tcrp .tcrp-tabs a.on{background:var(--g);border-color:var(--g);color:#fff}#tcrp .tcrp-tabs a.on .tcrp-i{color:#fff}
#tcrp .tcrp-sort{position:relative;flex:none}
html body #tcrp .tcrp-sort select{appearance:none;-webkit-appearance:none;border:1px solid var(--b)!important;border-radius:10px!important;background:#fff!important;padding:11px 44px 11px 16px!important;font-size:14.5px!important;color:var(--ink)!important;min-width:170px;cursor:pointer;height:auto!important;box-shadow:none!important}
#tcrp .tcrp-sort .tcrp-i{position:absolute;right:14px;top:50%;transform:translateY(-50%);pointer-events:none}
/* cards */
#tcrp .tcrp-card{display:grid;grid-template-columns:56px minmax(0,1fr) 200px;gap:18px;background:#fff;border:1px solid #efebe1;border-radius:14px;padding:18px 20px;margin-bottom:14px;box-shadow:0 2px 10px rgba(29,42,34,.04);transition:box-shadow .15s}
#tcrp .tcrp-card:hover{box-shadow:0 8px 24px rgba(29,42,34,.09)}
#tcrp .tcrp-av{width:56px;height:56px;border-radius:50%;object-fit:cover;display:block;background:#eee5d6}
#tcrp .tcrp-meta{display:flex;flex-wrap:wrap;align-items:center;gap:8px 14px;font-size:13.5px}
#tcrp .tcrp-nm{font-weight:700;color:var(--ink)}#tcrp a.tcrp-nm:hover{color:var(--w)}
#tcrp .tcrp-ago{color:var(--m)}
#tcrp .tcrp-pill{display:inline-flex;align-items:center;gap:6px;padding:4px 11px;border-radius:999px;font-size:12.5px;font-weight:600;color:var(--c);background:color-mix(in srgb,var(--c) 11%,#fff)}
#tcrp .tcrp-pill i{font-size:11px}
#tcrp .tcrp-solved{padding:4px 10px;border-radius:999px;font-size:12px;font-weight:700;color:var(--g);background:#e6efe6}
html body #tcrp .tcrp-t{font-size:20px!important;line-height:1.3!important;margin:8px 0 6px!important;font-weight:700!important}
#tcrp .tcrp-t a:hover{color:var(--w)}
#tcrp .tcrp-ex{margin:0 0 12px;font-size:14.5px;line-height:1.55;color:var(--m);display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
#tcrp .tcrp-ex a{color:var(--g);font-weight:700}
#tcrp .tcrp-st{display:flex;gap:24px;font-size:14px;color:var(--m)}
#tcrp .tcrp-st>*{display:inline-flex;align-items:center;gap:7px}
#tcrp .tcrp-st a:hover{color:var(--g)}
#tcrp .tcrp-lk .tcrp-i{color:var(--w)}
#tcrp .tcrp-side{display:flex;flex-direction:column;gap:12px}
#tcrp .tcrp-act{display:flex;justify-content:flex-end;align-items:center;gap:8px}
html body #tcrp .tcrp-fol{display:inline-flex;align-items:center;justify-content:center;min-width:72px;padding:6px 16px!important;border:1px solid #cfd6cc!important;border-radius:8px!important;background:#fff!important;color:var(--ink)!important;font-size:13.5px!important;font-weight:600!important;cursor:pointer;line-height:1.3!important;box-shadow:none!important}
html body #tcrp .tcrp-fol:hover{border-color:var(--g)!important;color:var(--g)!important}
html body #tcrp .tcrp-fol.on{background:#e8ede5!important;border-color:#bccbb9!important;color:var(--g)!important}
#tcrp .tcrp-more{position:relative}
html body #tcrp .tcrp-mb{width:34px;height:34px;display:grid;place-items:center;border:0!important;background:none!important;color:var(--ink)!important;cursor:pointer;border-radius:8px!important;padding:0!important;box-shadow:none!important}
html body #tcrp .tcrp-mb:hover{background:#f1f0ea!important}
#tcrp .tcrp-menu{position:absolute;right:0;top:38px;z-index:20;min-width:220px;background:#fff;border:1px solid var(--b);border-radius:12px;box-shadow:0 16px 40px rgba(0,0,0,.14);padding:6px}
html body #tcrp .tcrp-menu a,html body #tcrp .tcrp-menu button{display:flex;width:100%;align-items:center;gap:10px;padding:10px 12px!important;border-radius:8px!important;font-size:14px!important;color:var(--ink)!important;background:none!important;border:0!important;text-align:left;cursor:pointer;font-weight:400!important;box-shadow:none!important}
html body #tcrp .tcrp-menu a:hover,html body #tcrp .tcrp-menu button:hover{background:#f3f4ef!important}
#tcrp .tcrp-menu .tcrp-i{width:16px;height:16px;color:var(--g)}
#tcrp .tcrp-ph{display:block;border-radius:10px;overflow:hidden;aspect-ratio:16/10;background:#eee5d6}
#tcrp .tcrp-ph img{width:100%;height:100%;object-fit:cover;display:block;transition:transform .3s}
#tcrp .tcrp-card:hover .tcrp-ph img{transform:scale(1.03)}
#tcrp .tcrp-empty{background:#fff;border:1px dashed #d9d2c2;border-radius:14px;padding:40px 24px;text-align:center;color:var(--m)}
#tcrp .tcrp-empty>.tcrp-i{width:34px;height:34px;color:var(--w)}
html body #tcrp .tcrp-empty h2{font-size:22px!important;margin:10px 0 6px!important}#tcrp .tcrp-empty p{margin:0 0 16px}
#tcrp .tcrp-btn{display:inline-block;background:var(--g);color:#fff!important;border-radius:9px;padding:11px 20px;font-weight:700}
#tcrp .tcrp-pg{display:flex;justify-content:space-between;align-items:center;margin-top:20px;font-size:14px;color:var(--m)}
#tcrp .tcrp-pg a{padding:10px 18px;border:1px solid var(--b);border-radius:10px;background:#fff;font-weight:700;color:var(--g)}
#tcrp .tcrp-pg a:hover{border-color:var(--g)}
/* rail */
#tcrp .tcrp-rail{padding-top:20px;display:grid;gap:16px}
#tcrp .tcrp-box{background:#fff;border:1px solid #efebe1;border-radius:14px;padding:18px}
#tcrp .tcrp-bh{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:12px}
html body #tcrp .tcrp-bh h2{display:flex;align-items:center;gap:8px;font-size:16px!important;margin:0!important;white-space:nowrap;font-family:Arial,Helvetica,sans-serif!important;font-weight:700!important}
#tcrp .tcrp-bh h2 .tcrp-i{width:21px;height:21px;color:var(--ink)}
#tcrp .tcrp-bh a{white-space:nowrap;display:inline-flex;align-items:center;gap:5px;font-size:13.5px;font-weight:600;color:var(--w)}#tcrp .tcrp-bh a .tcrp-i{width:15px;height:15px}
#tcrp .tcrp-tr{list-style:none;margin:0;padding:0}
#tcrp .tcrp-tr li{display:flex;align-items:center;gap:10px;padding:10px 0}
#tcrp .tcrp-tr li+li{border-top:1px solid #f0ece2}
#tcrp .tcrp-n{width:26px;height:26px;border-radius:50%;background:#f4ecdc;color:#3b2d12;font-size:13px;font-weight:700;display:grid;place-items:center;flex:none}
#tcrp .tcrp-tr a{display:flex;gap:12px;align-items:flex-start;min-width:0;flex:1}
#tcrp .tcrp-tr img{width:56px;height:50px;border-radius:8px;object-fit:cover;flex:none}
#tcrp .tcrp-tr strong{display:block;font-size:14px;line-height:1.35;font-weight:600;color:var(--ink)}
#tcrp .tcrp-tr a:hover strong{color:var(--w)}
#tcrp .tcrp-tr small{display:block;margin-top:3px;font-size:12.5px;color:var(--m)}
#tcrp .tcrp-gl{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}
#tcrp .tcrp-gl>div{display:flex;flex-direction:column;align-items:center;text-align:center;gap:3px}
#tcrp .tcrp-gi{margin-bottom:4px;width:36px;height:36px;border-radius:50%;display:grid;place-items:center;color:var(--c);background:color-mix(in srgb,var(--c) 13%,#fff)}
#tcrp .tcrp-gi .tcrp-i{width:18px;height:18px}
#tcrp .tcrp-gl b{font-size:17px;line-height:1.1}#tcrp .tcrp-gl small{font-size:12px;color:var(--m)}
#tcrp .tcrp-ic{border-radius:14px;overflow:hidden;background:linear-gradient(90deg,#faf6ee 0%,#faf6ee 50%,rgba(250,246,238,.6) 70%,rgba(250,246,238,0) 100%),var(--img) right center/cover no-repeat;border:1px solid #efe6d2}
#tcrp .tcrp-icb{padding:20px 18px;max-width:78%}
#tcrp .tcrp-ich{display:flex;align-items:center;gap:8px;font-size:22px;font-weight:700;color:var(--w)}
#tcrp .tcrp-ich img{width:34px;height:34px;object-fit:contain}
html body #tcrp .tcrp-ic h2{font-size:19px!important;line-height:1.25!important;margin:10px 0 8px!important}
#tcrp .tcrp-ic p{font-size:13.5px;line-height:1.5;color:#3d4740;margin:0 0 14px}
#tcrp .tcrp-ic a{display:inline-flex;align-items:center;justify-content:center;gap:8px;background:var(--w);color:#fff!important;border-radius:9px;padding:11px 18px;font-weight:700;font-size:15px}
#tcrp .tcrp-ic a:hover{background:var(--w2)}
#tcrp-toast{position:fixed;left:50%;bottom:24px;transform:translateX(-50%);background:#1d2a22;color:#fff;padding:12px 18px;border-radius:10px;font:14px Arial,sans-serif;z-index:100000;box-shadow:0 10px 30px rgba(0,0,0,.25)}
/* responsive */
@media (max-width:1240px){#tcrp .tcrp-grid{grid-template-columns:230px minmax(0,1fr)}#tcrp .tcrp-rail{grid-column:2;grid-template-columns:1fr 1fr}#tcrp .tcrp-rail>.tcrp-box:first-child{grid-row:span 2}#tcrp .tcrp-hw{padding-left:286px}html body #tcrp .tcrp-script{right:290px}}
@media (max-width:980px){#tcrp .tcrp-hw{padding:20px 20px 24px}html body #tcrp .tcrp-script{display:none}
#tcrp .tcrp-grid{grid-template-columns:minmax(0,1fr);padding:0 16px;gap:0}
#tcrp .tcrp-nav{position:static;margin:0 -16px;border-radius:0;box-shadow:none;border-bottom:1px solid var(--b);padding:10px 16px;display:flex;gap:4px;overflow-x:auto;scrollbar-width:none}
#tcrp .tcrp-nav::-webkit-scrollbar{display:none}
#tcrp .tcrp-nav .tcrp-nh,#tcrp .tcrp-nav .tcrp-join,#tcrp .tcrp-nav .tcrp-cats{display:none}
#tcrp .tcrp-nl,#tcrp .tcrp-nl2{display:flex;gap:4px;margin:0;padding:0;border:0}
#tcrp .tcrp-nl a{white-space:nowrap;padding:8px 12px}
#tcrp .tcrp-rail{grid-column:auto;grid-template-columns:minmax(0,1fr)}#tcrp .tcrp-rail>.tcrp-box:first-child{grid-row:auto}}
@media (max-width:760px){html body #tcrp .tcrp-h1{font-size:36px!important;margin-top:12px!important}#tcrp .tcrp-sub{font-size:16px}#tcrp .tcrp-hero,#tcrp .tcrp-hw{min-height:0}
#tcrp .tcrp-start{position:static;margin-top:16px}
#tcrp .tcrp-bar{flex-direction:column;align-items:stretch}#tcrp .tcrp-tabs{flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none;margin:0 -16px;padding:0 16px}#tcrp .tcrp-tabs::-webkit-scrollbar{display:none}#tcrp .tcrp-tabs a{white-space:nowrap;padding:9px 14px}
html body #tcrp .tcrp-sort select{width:100%}
#tcrp .tcrp-card{grid-template-columns:44px minmax(0,1fr);gap:12px;padding:16px 14px}
#tcrp .tcrp-av{width:44px;height:44px}
#tcrp .tcrp-side{grid-column:1/-1;grid-row:1;flex-direction:column-reverse}
#tcrp .tcrp-act{position:absolute;right:12px;top:12px}
#tcrp .tcrp-card{position:relative;grid-template-rows:auto auto}
#tcrp .tcrp-avl{grid-row:2}#tcrp .tcrp-cb{grid-row:2}
#tcrp .tcrp-ph{aspect-ratio:16/8}
html body #tcrp .tcrp-t{font-size:18px!important}#tcrp .tcrp-st{gap:16px;font-size:13px;flex-wrap:wrap}}`;
export const TCRP_JS = String.raw`(function(){
var R=document.getElementById('tcrp');if(!R)return;
function toast(t){var x=document.getElementById('tcrp-toast');if(!x){x=document.createElement('div');x.id='tcrp-toast';x.setAttribute('role','status');document.body.appendChild(x)}x.textContent=t;x.hidden=false;clearTimeout(x._t);x._t=setTimeout(function(){x.hidden=true},2600)}
var s=R.querySelector('[data-tcrp-sort]');if(s)s.addEventListener('change',function(){s.form.submit()});
function closeAll(ex){R.querySelectorAll('.tcrp-menu').forEach(function(m){if(m!==ex){m.hidden=true;var b=m.parentNode.querySelector('[data-tcrp-more]');if(b)b.setAttribute('aria-expanded','false')}})}
document.addEventListener('click',function(e){
 var b=e.target.closest('[data-tcrp-more]');
 if(b&&R.contains(b)){e.preventDefault();var m=b.parentNode.querySelector('.tcrp-menu');closeAll(m);m.hidden=!m.hidden;b.setAttribute('aria-expanded',m.hidden?'false':'true');return}
 var c=e.target.closest('[data-tcrp-copy]');
 if(c&&R.contains(c)){e.preventDefault();var u=c.getAttribute('data-tcrp-copy');(navigator.clipboard?navigator.clipboard.writeText(u):Promise.reject()).then(function(){toast('Link copied')}).catch(function(){window.prompt('Copy this link',u)});closeAll();return}
 if(!e.target.closest('.tcrp-menu'))closeAll();
});
document.addEventListener('keydown',function(e){if(e.key==='Escape')closeAll()});
})();`;
export const TCMB_CSS = String.raw`.tcrp-hero.tcmb-hero{background:linear-gradient(90deg,rgba(22,58,39,.97) 0%,rgba(22,58,39,.88) 36%,rgba(22,58,39,.35) 68%,rgba(22,58,39,.1) 100%),var(--img) center 40%/cover no-repeat}
#tcrp.tcmb .tcrp-hw{padding-bottom:30px}
#tcrp .tcmb-head{margin:0 0 14px}
html body #tcrp .tcmb-h2{font-size:30px!important;margin:0 0 4px!important;font-weight:700!important}
#tcrp .tcmb-head p{margin:0;color:var(--m);font-size:15px}
#tcrp .tcmb-f{display:grid;gap:12px;margin:0 0 18px}
#tcrp .tcmb-sr{display:flex;gap:10px}
#tcrp .tcmb-q{flex:1;position:relative;display:block}#tcrp .tcmb-q .tcrp-i{position:absolute;left:14px;top:50%;transform:translateY(-50%);color:var(--m)}
html body #tcrp .tcmb-q input{width:100%;height:46px!important;padding:0 14px 0 42px!important;border:1px solid var(--b)!important;border-radius:10px!important;background:#fff!important;font-size:15px!important;box-shadow:none!important;color:var(--ink)!important}
html body #tcrp .tcmb-go{height:46px;padding:0 26px!important;border:0!important;border-radius:10px!important;background:var(--w)!important;color:#fff!important;font-weight:700!important;font-size:15px!important;cursor:pointer}
html body #tcrp .tcmb-go:hover{background:var(--w2)!important}
#tcrp .tcmb-rs{height:46px;display:inline-flex;align-items:center;padding:0 22px;border:1px solid var(--b);border-radius:10px;background:#fff;font-weight:600;font-size:15px}
#tcrp .tcmb-sels{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px}
#tcrp .tcmb-sel{position:relative;display:block}
#tcrp .tcmb-sel>.tcrp-i:first-child{position:absolute;left:12px;top:50%;transform:translateY(-50%);width:16px;height:16px;color:#3f4a43;pointer-events:none}
#tcrp .tcmb-sel>.tcrp-i:last-child{position:absolute;right:12px;top:50%;transform:translateY(-50%);width:16px;height:16px;pointer-events:none}
html body #tcrp .tcmb-sel select{appearance:none;-webkit-appearance:none;width:100%;height:42px!important;padding:0 34px 0 36px!important;border:1px solid var(--b)!important;border-radius:10px!important;background:#fff!important;font-size:14px!important;color:var(--ink)!important;box-shadow:none!important;cursor:pointer;text-overflow:ellipsis}
#tcrp .tcmb-cnt{display:flex;align-items:center;justify-content:space-between;margin:0 0 14px;font-size:15px}
#tcrp .tcmb-lay{display:flex;gap:6px}
html body #tcrp .tcmb-lay button{display:inline-flex;align-items:center;gap:6px;padding:8px 14px!important;border:1px solid var(--b)!important;border-radius:9px!important;background:#fff!important;color:var(--ink)!important;font-size:14px!important;font-weight:600!important;cursor:pointer;box-shadow:none!important}
html body #tcrp .tcmb-lay button.on{background:var(--g)!important;border-color:var(--g)!important;color:#fff!important}
#tcrp .tcmb-lay .tcrp-i{width:15px;height:15px}
#tcrp .tcmb-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(205px,1fr));gap:14px}
#tcrp .tcmb-card{position:relative;background:#fff;border:1px solid #efebe1;border-radius:14px;overflow:hidden;box-shadow:0 2px 10px rgba(29,42,34,.04);display:flex;flex-direction:column}
#tcrp .tcmb-card:hover{box-shadow:0 8px 24px rgba(29,42,34,.09)}
#tcrp .tcmb-cv{display:block;height:74px;background:#dfe4dc center/cover no-repeat}
#tcrp .tcmb-avw{position:absolute;left:18px;top:30px}
#tcrp .tcmb-av{width:80px;height:80px;border-radius:50%;border:4px solid #fff;object-fit:cover;background:#eee5d6;display:block;box-shadow:0 4px 12px rgba(0,0,0,.12)}
#tcrp .tcmb-cb{padding:42px 18px 16px;display:flex;flex-direction:column;flex:1}
html body #tcrp p.tcmb-un,html body #tcrp p.tcmb-un a{font-family:Arial,Helvetica,sans-serif!important;font-size:17px!important;line-height:1.25!important;margin:0!important;font-weight:700!important;word-break:break-word}
#tcrp .tcmb-un a:hover{color:var(--w)}
#tcrp .tcmb-fn{margin:2px 0 0;font-size:13px;color:var(--m);word-break:break-word}
#tcrp .tcmb-bd{align-self:flex-start;margin:8px 0 10px;padding:3px 10px;border-radius:999px;font-size:12px;font-weight:700}
#tcrp .tcmb-bd.mem{background:var(--g);color:#fff}#tcrp .tcmb-bd.top{background:#fbe3e6;color:var(--w)}#tcrp .tcmb-bd.adm{background:#dde9f7;color:#1f4f86}
#tcrp .tcmb-mt{list-style:none;margin:0 0 14px;padding:0;display:grid;gap:5px;font-size:13px;color:var(--m)}
#tcrp .tcmb-mt li{display:flex;align-items:center;gap:7px}#tcrp .tcmb-mt .tcrp-i{width:15px;height:15px}
#tcrp .tcmb-ac{margin-top:auto;display:flex;gap:8px;align-items:center}
html body #tcrp .tcmb-cn{flex:1;display:inline-flex;align-items:center;justify-content:center;gap:7px;height:38px;padding:0 12px!important;border:1px solid var(--g)!important;border-radius:9px!important;background:var(--g)!important;color:#fff!important;font-size:14px!important;font-weight:700!important;cursor:pointer;box-shadow:none!important}
#tcrp .tcmb-cn .tcrp-i{width:16px;height:16px}
html body #tcrp .tcmb-cn{white-space:nowrap;min-width:0}
html body #tcrp .tcmb-cn:hover{background:var(--g2)!important}
html body #tcrp .tcmb-cn.st-sent,html body #tcrp .tcmb-cn.st-connected,html body #tcrp .tcmb-cn.you{background:#fff!important;color:var(--g)!important}
html body #tcrp .tcmb-cn.st-received{background:var(--w)!important;border-color:var(--w)!important}
#tcrp .tcmb-ac .tcrp-mb{border:1px solid var(--b)!important;height:38px;width:38px}
#tcrp .tcmb-ac .tcrp-menu{top:auto;bottom:44px}
/* list layout */
#tcrp .tcmb-grid.list{grid-template-columns:minmax(0,1fr);gap:10px}
#tcrp .tcmb-grid.list .tcmb-card{flex-direction:row;align-items:center;padding:12px 14px;gap:14px}
#tcrp .tcmb-grid.list .tcmb-cv{display:none}
#tcrp .tcmb-grid.list .tcmb-avw{position:static}#tcrp .tcmb-grid.list .tcmb-av{width:60px;height:60px;border-width:0}
#tcrp .tcmb-grid.list .tcmb-cb{padding:0;display:grid;grid-template-columns:minmax(0,1.2fr) auto minmax(0,1.4fr) 210px;align-items:center;gap:6px 16px}
#tcrp .tcmb-grid.list .tcmb-fn{grid-column:1;grid-row:2}#tcrp .tcmb-grid.list .tcmb-bd{margin:0;grid-row:1/span 2;grid-column:2;align-self:center}
#tcrp .tcmb-grid.list .tcmb-mt{margin:0;grid-row:1/span 2;grid-column:3}#tcrp .tcmb-grid.list .tcmb-ac{grid-row:1/span 2;grid-column:4;margin:0}
/* rail */
#tcrp .tcmb-top{list-style:none;margin:0;padding:0}
#tcrp .tcmb-top li{display:flex;align-items:center;gap:10px;padding:9px 0}
#tcrp .tcmb-top li+li{border-top:1px solid #f0ece2}
#tcrp .tcmb-rk{width:26px;height:26px;border-radius:50%;display:grid;place-items:center;font-size:13px;font-weight:700;flex:none;background:#f1efe9;color:#3d4740}
#tcrp .tcmb-rk.r1{background:#f4c542;color:#5a3d00}#tcrp .tcmb-rk.r2{background:#cfd4d8;color:#333}#tcrp .tcmb-rk.r3{background:#e0a36f;color:#4a2508}
#tcrp .tcmb-top a{display:flex;align-items:center;gap:10px;flex:1;min-width:0}
#tcrp .tcmb-top img{width:44px;height:44px;border-radius:50%;object-fit:cover;flex:none}
#tcrp .tcmb-top strong{display:block;font-size:14px;color:var(--ink);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#tcrp .tcmb-top small{display:block;font-size:12.5px;color:var(--m);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#tcrp .tcmb-top a span{min-width:0}
#tcrp .tcmb-top em{font-style:normal;display:inline-flex;align-items:center;gap:5px;padding:4px 9px;border-radius:8px;background:#fbf3e3;color:#8a5a12;font-size:13px;font-weight:700}
#tcrp .tcmb-top em .tcrp-i{width:14px;height:14px}
#tcrp .tcmb-grow h2{color:var(--w)!important}
#tcrp .tcmb-grow .tcrp-icb a{background:var(--g)}
#tcrp .tcmb-gate .tcmb-gb{display:flex;gap:10px;justify-content:center}
#tcrp .tcrp-btn.alt{background:#fff;color:var(--g)!important;border:1px solid var(--g)}
@media (max-width:1240px){#tcrp .tcmb-sels{grid-template-columns:1fr 1fr}#tcrp .tcmb-grid.list .tcmb-cb{grid-template-columns:minmax(0,1fr) 190px}#tcrp .tcmb-grid.list .tcmb-bd,#tcrp .tcmb-grid.list .tcmb-mt{display:none}#tcrp .tcmb-grid.list .tcmb-ac{grid-column:2}}
@media (max-width:760px){#tcrp .tcmb-sr{flex-wrap:wrap}#tcrp .tcmb-q{flex-basis:100%}#tcrp .tcmb-go,#tcrp .tcmb-rs{flex:1;justify-content:center}
#tcrp .tcmb-grid{grid-template-columns:1fr 1fr;gap:10px}#tcrp .tcmb-cb{padding:38px 12px 12px}#tcrp .tcmb-avw{left:12px}#tcrp .tcmb-av{width:68px;height:68px}html body #tcrp p.tcmb-un{font-size:15px!important}#tcrp .tcmb-cn .tcrp-i{display:none}html body #tcrp .tcmb-cn{font-size:13.5px!important;padding:0 8px!important}#tcrp .tcmb-ac .tcrp-mb{width:34px;flex:none}
#tcrp .tcmb-grid.list .tcmb-cb{grid-template-columns:minmax(0,1fr)}#tcrp .tcmb-grid.list .tcmb-ac{grid-column:1;grid-row:auto}html body #tcrp .tcmb-h2{font-size:24px!important}}
@media (max-width:420px){#tcrp .tcmb-sels{grid-template-columns:1fr}}`;
export const TCMB_JS = String.raw`(function(){
var R=document.getElementById('tcrp');if(!R)return;
var API='/wp-json/tc/v1/conn/';
function toast(t){var x=document.getElementById('tcrp-toast');if(!x){x=document.createElement('div');x.id='tcrp-toast';x.setAttribute('role','status');document.body.appendChild(x)}x.textContent=t;x.hidden=false;clearTimeout(x._t);x._t=setTimeout(function(){x.hidden=true},2800)}
R.querySelectorAll('[data-tcmb-auto]').forEach(function(s){s.addEventListener('change',function(){s.form.submit()})});
var G=R.querySelector('[data-tcmb-grid]'),L=R.querySelectorAll('[data-tcmb-lay]');
function lay(v){if(!G)return;G.classList.toggle('list',v==='list');L.forEach(function(b){b.classList.toggle('on',b.dataset.tcmbLay===v);b.setAttribute('aria-pressed',b.dataset.tcmbLay===v)});try{localStorage.setItem('tcmb-lay',v)}catch(e){}}
L.forEach(function(b){b.addEventListener('click',function(){lay(b.dataset.tcmbLay)})});
try{var sv=localStorage.getItem('tcmb-lay');if(sv)lay(sv)}catch(e){}
var LAB={none:'Connect',sent:'Requested',received:'Accept',connected:'Connected'};
function set(b,st){b.className='tcmb-cn st-'+st;b.dataset.st=st;b.querySelector('span').textContent=LAB[st]||'Connect'}
function post(p,body){return fetch(API+p+'/',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}).then(function(r){return r.json().then(function(j){if(!r.ok)throw new Error(j&&j.message||'Something went wrong. Please try again.');return j})})}
R.addEventListener('click',function(e){
 var b=e.target.closest('[data-tcmb-conn]');if(!b)return;e.preventDefault();
 var st=b.dataset.st,u=b.dataset.tcmbConn;
 if(st==='connected'){toast('You are connected. Open their profile to message them.');return}
 if(st==='sent'){toast('Your connection request is waiting for their reply.');return}
 b.disabled=true;
 (st==='received'?post('respond',{user:u,accept:1}):post('request',{user:u})).then(function(j){var s=j.state||(st==='received'?'connected':'sent');set(b,s==='accepted'?'connected':s);toast(s==='connected'||s==='accepted'?'You are now connected.':'Connection request sent.')}).catch(function(err){toast(err.message)}).then(function(){b.disabled=false});
});
})();`;
