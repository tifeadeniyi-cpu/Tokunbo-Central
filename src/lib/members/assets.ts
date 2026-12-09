/* Private messages (/messages/) and People (/people/) from WordPress snippets 156 and 162, copied verbatim except: endpoints
   point at this app (with trailing slashes), member ids are strings, theme-only rules dropped. */
export const TCDM_CSS = String.raw`.tcdm-count{display:inline-grid;place-items:center;min-width:19px;height:19px;padding:0 5px;margin-left:6px;border-radius:999px;background:#7a1a31;color:#fff;font:700 11px/1 Arial,sans-serif;vertical-align:1px}
.tcdm-count[hidden]{display:none}
.tcdm-dot{position:relative}.tcdm-dot::after{content:"";position:absolute;top:2px;right:-8px;width:8px;height:8px;border-radius:50%;background:#7a1a31;box-shadow:0 0 0 2px #fff}
.tcdm-msgbtn{display:inline-flex;align-items:center;gap:6px;padding:7px 14px;border-radius:999px;border:1px solid #1f4a33;background:#fff;color:#1f4a33!important;font:700 13px/1.2 Arial,sans-serif;text-decoration:none!important;cursor:pointer;vertical-align:middle}
.tcdm-msgbtn:hover{background:#1f4a33;color:#fff!important}
.tcdm-msgbtn svg{width:15px;height:15px}
a.tcdm-owner svg{width:16px!important;height:16px!important;flex:none}
.tcdm-msgbtn.sm{padding:3px 10px;font-size:12px;margin-left:8px}
.tcdm-gate{max-width:560px;margin:40px auto;padding:32px 28px;text-align:center;background:#faf7f2;border:1px solid #e7dfcf;border-radius:18px}
.tcdm-gate h2{font-family:'Playfair Display',Georgia,serif;margin:10px 0 8px;color:#1f2a22}
.tcdm-gate p{color:#4c544e;line-height:1.6}
.tcdm-gate-ic{width:56px;height:56px;margin:0 auto;border-radius:50%;background:#1f4a33;color:#fff;display:grid;place-items:center}.tcdm-gate-ic svg{width:26px;height:26px}
.tcdm-btn{display:inline-block;padding:12px 22px;border-radius:10px;background:#7a1a31;color:#fff!important;font-weight:700;text-decoration:none!important;border:0;cursor:pointer;font-size:15px}
.tcdm-btn.ghost{background:#fff;color:#1f4a33!important;border:1px solid #cfd8cc}
.tcdm-small{font-size:13px;color:#6b716c!important}
#tcdm{--g:#1f4a33;--w:#7a1a31;--cr:#faf7f2;--ln:#e7dfcf;--tx:#1f2a22;--mu:#6b716c;max-width:1180px;margin:18px auto 40px;font:400 15px/1.5 Arial,Helvetica,sans-serif;color:var(--tx)}
#tcdm *{box-sizing:border-box}
#tcdm .tcdm-load{padding:60px;text-align:center;color:var(--mu)}
#tcdm .tcdm-app{display:grid;grid-template-columns:340px 1fr;height:min(78vh,760px);min-height:520px;background:#fff;border:1px solid var(--ln);border-radius:18px;overflow:hidden;box-shadow:0 10px 30px rgba(20,30,20,.06)}
#tcdm .tcdm-side{border-right:1px solid var(--ln);display:flex;flex-direction:column;min-width:0;background:var(--cr)}
#tcdm .tcdm-sh{display:flex;align-items:center;gap:8px;padding:16px 16px 12px}
#tcdm .tcdm-sh h1{flex:1;margin:0;font:700 22px/1.2 'Playfair Display',Georgia,serif}
#tcdm .tcdm-ib{width:38px;height:38px;border-radius:10px;border:1px solid var(--ln);background:#fff;display:grid;place-items:center;color:var(--g);cursor:pointer;padding:0}
#tcdm .tcdm-ib:hover{border-color:var(--g)}
#tcdm .tcdm-ib svg{width:18px;height:18px}
#tcdm .tcdm-new{background:var(--w);border-color:var(--w);color:#fff}
#tcdm .tcdm-filter{margin:0 16px 10px;padding:9px 12px;border:1px solid var(--ln);border-radius:10px;width:calc(100% - 32px);font-size:14px;background:#fff}
#tcdm .tcdm-list{flex:1;overflow:auto;padding:4px 8px 10px}
#tcdm .tcdm-ci{display:flex;gap:10px;align-items:center;width:100%;padding:10px;border:0;border-radius:12px;background:transparent;text-align:left;cursor:pointer;color:inherit;font:inherit}
#tcdm .tcdm-ci:hover{background:#f1efe6}
#tcdm .tcdm-ci.on{background:#fff;box-shadow:0 1px 0 var(--ln),0 4px 14px rgba(0,0,0,.05)}
#tcdm .tcdm-av{flex:none;width:44px;height:44px;border-radius:50%;background:#e4ebe1 center/cover no-repeat;display:grid;place-items:center;font-weight:700;color:var(--g)}
#tcdm .tcdm-cx{flex:1;min-width:0}
#tcdm .tcdm-cn{display:flex;gap:6px;align-items:baseline}
#tcdm .tcdm-cn b{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:15px}
#tcdm .tcdm-cn time{flex:none;font-size:12px;color:var(--mu)}
#tcdm .tcdm-cl{display:block;font-size:13.5px;color:var(--mu);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#tcdm .tcdm-ci.un b,#tcdm .tcdm-ci.un .tcdm-cl{color:var(--tx);font-weight:700}
#tcdm .tcdm-ci.un .tcdm-cn::after{content:"";flex:none;width:9px;height:9px;border-radius:50%;background:var(--w);align-self:center}
#tcdm .tcdm-empty{padding:26px 18px;text-align:center;color:var(--mu)}
#tcdm .tcdm-empty b{display:block;color:var(--tx);font-size:16px;margin-bottom:6px}
#tcdm .tcdm-main{display:flex;flex-direction:column;min-width:0;background:#fff}
#tcdm .tcdm-th{display:flex;align-items:center;gap:10px;padding:12px 16px;border-bottom:1px solid var(--ln)}
#tcdm .tcdm-th .tcdm-av{width:40px;height:40px}
#tcdm .tcdm-tn{flex:1;min-width:0}
#tcdm .tcdm-tn a,#tcdm .tcdm-tn b{font-weight:700;font-size:16px;color:var(--tx);text-decoration:none}
#tcdm .tcdm-tn small{display:block;color:var(--mu);font-size:12.5px}
#tcdm .tcdm-back{display:none}
#tcdm .tcdm-menu{position:relative}
#tcdm .tcdm-pop{position:absolute;right:0;top:44px;z-index:5;min-width:210px;background:#fff;border:1px solid var(--ln);border-radius:12px;box-shadow:0 12px 30px rgba(0,0,0,.12);padding:6px}
#tcdm .tcdm-pop[hidden]{display:none}
#tcdm .tcdm-pop button{display:block;width:100%;text-align:left;padding:9px 12px;border:0;background:none;border-radius:8px;cursor:pointer;font:inherit;color:var(--tx)}
#tcdm .tcdm-pop button:hover{background:#f4f2ea}
#tcdm .tcdm-msgs{flex:1;overflow:auto;padding:18px 18px 8px;background:linear-gradient(#fff,#fcfbf7)}
#tcdm .tcdm-day{text-align:center;margin:14px 0 10px;font-size:12px;color:var(--mu)}
#tcdm .tcdm-day span{background:#f4f1e8;padding:3px 10px;border-radius:999px}
#tcdm .tcdm-m{display:flex;margin:3px 0}
#tcdm .tcdm-m.me{justify-content:flex-end}
#tcdm .tcdm-bub{max-width:min(72%,560px);padding:9px 13px;border-radius:16px;background:#f3efe4;color:var(--tx);white-space:pre-wrap;overflow-wrap:anywhere;position:relative}
#tcdm .tcdm-m.me .tcdm-bub{background:var(--g);color:#fff;border-bottom-right-radius:5px}
#tcdm .tcdm-m:not(.me) .tcdm-bub{border-bottom-left-radius:5px}
#tcdm .tcdm-bub a{color:inherit;text-decoration:underline}
#tcdm .tcdm-meta{display:block;font-size:11px;opacity:.7;margin-top:3px;text-align:right}
#tcdm .tcdm-rep{display:none;margin-left:8px;border:0;background:none;padding:0;font-size:11px;color:var(--w);cursor:pointer;text-decoration:underline}
#tcdm .tcdm-m:hover .tcdm-rep,#tcdm .tcdm-m:focus-within .tcdm-rep{display:inline}
#tcdm .tcdm-seen{text-align:right;font-size:11.5px;color:var(--mu);margin:2px 4px 8px}
#tcdm .tcdm-more{display:block;margin:0 auto 10px;padding:6px 14px;border-radius:999px;border:1px solid var(--ln);background:#fff;cursor:pointer;font-size:13px}
#tcdm .tcdm-comp{display:flex;gap:10px;align-items:flex-end;padding:12px 14px;border-top:1px solid var(--ln);background:#fff}
#tcdm .tcdm-comp textarea{flex:1;resize:none;min-height:46px;max-height:160px;padding:12px 14px;border:1px solid #d9d2c1;border-radius:14px;font:inherit;line-height:1.4;background:#fdfcf8}
#tcdm .tcdm-comp textarea:focus{outline:2px solid rgba(31,74,51,.25);border-color:var(--g)}
#tcdm .tcdm-send{height:46px;padding:0 18px;border-radius:12px;border:0;background:var(--w);color:#fff;font-weight:700;cursor:pointer;display:flex;align-items:center;gap:6px}
#tcdm .tcdm-send[disabled]{opacity:.5;cursor:default}
#tcdm .tcdm-send svg{width:17px;height:17px}
#tcdm .tcdm-note{padding:8px 16px 12px;font-size:12px;color:var(--mu);background:#fff}
#tcdm .tcdm-note svg{width:12px;height:12px;vertical-align:-1px;margin-right:4px}
#tcdm .tcdm-err{margin:0 14px 10px;padding:9px 12px;border-radius:10px;background:#fbeee8;color:#8a2d14;font-size:13.5px}
#tcdm .tcdm-err[hidden]{display:none}
#tcdm .tcdm-stabs{display:flex;gap:6px;margin:0 16px 10px}
#tcdm .tcdm-stab{flex:1;padding:8px 10px;border-radius:999px;border:1px solid var(--ln);background:#fff;font:600 13.5px Arial,sans-serif;color:var(--tx);cursor:pointer}
#tcdm .tcdm-stab.on{background:var(--g);border-color:var(--g);color:#fff}
#tcdm .tcdm-stab b{display:inline-grid;place-items:center;min-width:18px;height:18px;margin-left:5px;padding:0 5px;border-radius:999px;background:var(--w);color:#fff;font-size:11px}
#tcdm .tcdm-chip{display:inline-block;margin-left:6px;padding:1px 7px;border-radius:999px;background:#f4ead2;color:#7a5a12;font-size:11px;font-weight:700;vertical-align:1px}
#tcdm .tcdm-reqbox{padding:16px;border-top:1px solid var(--ln);background:#fbf8f0;text-align:center}
#tcdm .tcdm-reqbox p{margin:0 0 12px;color:var(--tx);font-size:14.5px}
#tcdm .tcdm-reqbox .acts{display:flex;gap:8px;justify-content:center;flex-wrap:wrap}
#tcdm .tcdm-reqbox button{padding:10px 18px;border-radius:10px;border:1px solid var(--g);background:var(--g);color:#fff;font-weight:700;cursor:pointer}
#tcdm .tcdm-reqbox button.q{background:#fff;color:var(--g)}
#tcdm .tcdm-reqbox button.r{background:#fff;color:var(--w);border-color:#e4c9cf}
#tcdm .tcdm-hint{padding:8px 16px 0;font-size:12.5px;color:#7a5a12;background:#fff}
.tcdm-conbtn.sent{opacity:.75}
#tcdm .tcdm-ban{padding:14px 16px;background:#f6f3ea;color:var(--mu);text-align:center;font-size:14px;border-top:1px solid var(--ln)}
#tcdm .tcdm-welcome{flex:1;display:grid;place-items:center;text-align:center;padding:30px;color:var(--mu)}
#tcdm .tcdm-welcome .tcdm-gate-ic{margin-bottom:12px}
#tcdm .tcdm-welcome b{display:block;color:var(--tx);font-size:18px;margin-bottom:6px;font-family:'Playfair Display',Georgia,serif}
#tcdm .tcdm-modal{position:fixed;inset:0;z-index:100060;background:rgba(15,20,15,.45);display:grid;place-items:center;padding:16px}
#tcdm .tcdm-box{width:min(520px,100%);max-height:86vh;overflow:auto;background:#fff;border-radius:18px;padding:20px;box-shadow:0 20px 50px rgba(0,0,0,.25)}
#tcdm .tcdm-box h3{margin:0 0 12px;font:700 20px/1.25 'Playfair Display',Georgia,serif}
#tcdm .tcdm-box input[type=search]{width:100%;padding:12px 14px;border:1px solid #d9d2c1;border-radius:12px;font-size:15px}
#tcdm .tcdm-ul{margin:10px 0 0;padding:0;list-style:none}
#tcdm .tcdm-ul button{display:flex;align-items:center;gap:10px;width:100%;padding:9px;border:0;border-radius:10px;background:none;cursor:pointer;font:inherit;text-align:left;color:inherit}
#tcdm .tcdm-ul button:hover{background:#f4f2ea}
#tcdm .tcdm-ul .tcdm-av{width:38px;height:38px}
#tcdm .tcdm-row{display:flex;gap:12px;align-items:flex-start;padding:10px 0;border-bottom:1px solid #f0ebdd}
#tcdm .tcdm-row label{flex:1;cursor:pointer}
#tcdm .tcdm-row small{display:block;color:var(--mu)}
#tcdm .tcdm-x{float:right;border:0;background:none;font-size:24px;line-height:1;cursor:pointer;color:var(--mu)}
@media (max-width:760px){
 #tcdm{margin:8px auto 24px}
 #tcdm .tcdm-app{grid-template-columns:1fr;height:calc(100vh - 150px);min-height:480px;border-radius:14px}
 #tcdm .tcdm-app.open .tcdm-side{display:none}
 #tcdm .tcdm-app:not(.open) .tcdm-main{display:none}
 #tcdm .tcdm-back{display:grid}
 #tcdm .tcdm-bub{max-width:84%}
 #tcdm .tcdm-rep{display:inline}
}`;

export const TCDM_JS = String.raw`(function(){
var ME=(window.__TCME||''),API='/wp-json/tc/v1/dm/',NONCE='',PAGE='/messages/',SIGNIN='/sign-in/?redirect_to=',OWNER=0;
var SV=function(p){return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+p+'</svg>'};
var I={msg:SV('<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1.1-4.6A8 8 0 1 1 21 12z"/>'),send:SV('<path d="M22 2 11 13"/><path d="M22 2 15 22l-4-9-9-4z"/>'),plus:SV('<path d="M12 5v14M5 12h14"/>'),gear:SV('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>'),back:SV('<path d="M15 18l-6-6 6-6"/>'),dots:SV('<circle cx="5" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="19" cy="12" r="1.3"/>'),lock:SV('<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>')};
function api(path,opt){opt=opt||{};var h={'X-WP-Nonce':NONCE};if(opt.body){h['Content-Type']='application/json'}return fetch((function(x){return x.replace(/^([^?]*?)\/?(\?|$)/,'$1/$2')})(API+path),{method:opt.method||'GET',headers:h,credentials:'same-origin',body:opt.body?JSON.stringify(opt.body):undefined}).then(function(r){return r.json().catch(function(){return {}}).then(function(j){if(!r.ok){var e=new Error(j&&j.message||'Something went wrong. Please try again.');e.status=r.status;throw e}return j})})}
function el(t,c,txt){var e=document.createElement(t);if(c)e.className=c;if(txt!=null)e.textContent=txt;return e}
function av(u){var a=el('span','tcdm-av');if(u&&u.avatar){a.style.backgroundImage='url("'+String(u.avatar).replace(/["\\]/g,'')+'")'}else{a.textContent=((u&&u.name)||'?').trim().charAt(0).toUpperCase()}return a}
/* message text: plain text only; links made clickable safely */
function rich(node,text){var re=/\bhttps?:\/\/[^\s<>"']+/gi,last=0,m;while((m=re.exec(text))){if(m.index>last)node.appendChild(document.createTextNode(text.slice(last,m.index)));var u=m[0].replace(/[.,!?)\]]+$/,'');var a=el('a',null,u);a.href=u;a.target='_blank';a.rel='nofollow noopener noreferrer ugc';node.appendChild(a);last=m.index+u.length;re.lastIndex=last}if(last<text.length)node.appendChild(document.createTextNode(text.slice(last)))}
function ago(iso){if(!iso)return '';var d=new Date(iso),s=(Date.now()-d)/1000;if(s<60)return 'now';if(s<3600)return Math.floor(s/60)+'m';if(s<86400)return Math.floor(s/3600)+'h';if(s<604800)return d.toLocaleDateString(undefined,{weekday:'short'});return d.toLocaleDateString(undefined,{day:'numeric',month:'short'})}
function hm(iso){return new Date(iso).toLocaleTimeString(undefined,{hour:'numeric',minute:'2-digit'})}
function dayLabel(iso){var d=new Date(iso),t=new Date();var y=new Date(t);y.setDate(t.getDate()-1);if(d.toDateString()===t.toDateString())return 'Today';if(d.toDateString()===y.toDateString())return 'Yesterday';return d.toLocaleDateString(undefined,{weekday:'long',day:'numeric',month:'long'})}

/* ---------- header badge (every page for signed-in members) ---------- */
function badge(n){document.querySelectorAll('.tcdm-count').forEach(function(c){c.textContent=n||'';c.hidden=!n});var top=document.querySelectorAll('.tc-menu-signin > a');top.forEach(function(a){a.classList.toggle('tcdm-dot',!!n)})}
if(ME){var tick=function(){if(document.hidden)return;api('unread').then(function(j){badge(j.unread)}).catch(function(){})};if(!document.getElementById('tcdm'))setTimeout(tick,1500);setInterval(tick,60000);document.addEventListener('visibilitychange',function(){if(!document.hidden)tick()})}

/* ---------- Message buttons: forum authors, member profiles, listing owners ---------- */
function msgBtn(id,label,small){var a=el('a','tcdm-msgbtn'+(small?' sm':''));a.href=ME?PAGE+'?to='+id:SIGNIN+encodeURIComponent(PAGE+'?to='+id);a.innerHTML=I.msg;a.appendChild(document.createTextNode(label));a.setAttribute('aria-label',label);return a}
function connBtn(id,st,small){var b=el('button','tcdm-msgbtn tcdm-conbtn'+(small?' sm':''));b.type='button';var set=function(s){st=s;b.disabled=false;b.classList.toggle('sent',s==='sent');b.textContent=s==='sent'?'Requested ✓':(s==='received'?'Accept connection':(s==='connected'?'Connected ✓':'Connect'));if(s==='connected'||s==='sent')b.disabled=true};set(st);b.onclick=function(){b.disabled=true;fetch(API.replace(/dm\/$/,'conn/')+(st==='received'?'respond':'request'),{method:'POST',headers:{'X-WP-Nonce':NONCE,'Content-Type':'application/json'},credentials:'same-origin',body:JSON.stringify(st==='received'?{user:id,accept:1}:{user:id})}).then(function(r){return r.json().then(function(j){if(!r.ok)throw new Error(j.message||'Could not connect. Please try again.');return j})}).then(function(j){set(j.state)}).catch(function(e){b.disabled=false;alert(e.message)})};return b}
if(OWNER){var host=document.querySelector('.tcbl-acts,.tcbl-hero-acts,.tcbl-cta,.tcbl-hero .tcbl-btns');var b=msgBtn(OWNER,'Message the owner');if(host){var sib=[].slice.call(host.querySelectorAll('a,button')).filter(function(x){return !x.classList.contains('tcdm-msgbtn')}).pop();if(sib){b.className=sib.className;b.classList.add('tcdm-owner')}host.appendChild(b)}else{var h1=document.querySelector('.tcbl-hero h1,main h1');if(h1){var w=el('div');w.style.margin='10px 0';w.appendChild(b);h1.insertAdjacentElement('afterend',w)}}}
if(ME){
 var slugOf=function(h){var m=String(h||'').match(/\/participant\/([^\/?#]+)/);return m?decodeURIComponent(m[1]):''};
 var authors=[].slice.call(document.querySelectorAll('#wpforo a.wpf-pa-name, #wpforo .wpforo-post-author-name a[href*="/participant/"]'));
 var prof=(location.pathname.match(/\/participant\/([^\/]+)\/?$/)||[])[1]||'';
 var slugs={};authors.forEach(function(a){var s=slugOf(a.getAttribute('href'));if(s)slugs[s]=1});if(prof)slugs[decodeURIComponent(prof)]=1;
 var list=Object.keys(slugs);
 if(list.length){api('resolve?slugs='+encodeURIComponent(list.slice(0,40).join(','))).then(function(map){
  authors.forEach(function(a){var r=map[slugOf(a.getAttribute('href'))];if(!r||!r.can||a.dataset.tcdm)return;a.dataset.tcdm=1;var host=a.closest('.wpforo-post-author-name')||a;host.insertAdjacentElement('afterend',r.conn==='connected'?msgBtn(r.id,'Message',true):connBtn(r.id,r.conn,true))});
  var pr=prof&&map[decodeURIComponent(prof)];if(pr&&pr.can){var tgt=document.querySelector('.tcpf .tcpf-act')||document.querySelector('#wpforo .tcpf-hero .tcpf-acts, #wpforo .tcpf-acts, #wpforo .tcpf-hero, #wpforo .wpforo-profile-head, #wpforo .wpf-profile-head');var box=el('div');box.style.cssText='display:flex;flex-wrap:wrap;gap:8px;margin:'+(tgt&&tgt.classList.contains('tcpf-act')?'0':'10px 0');if(pr.conn!=='connected')box.appendChild(connBtn(pr.id,pr.conn,false));box.appendChild(msgBtn(pr.id,pr.conn==='connected'?'Send a private message':'Message'));if(tgt){tgt.appendChild(box)}else{var w=document.querySelector('#wpforo-wrap, #wpforo');if(w){box.style.margin='0 0 14px';w.insertBefore(box,w.firstChild)}}}
 }).catch(function(){})}
}

/* ---------- the Messages app ---------- */
var root=document.getElementById('tcdm');if(!root)return;
var S={convs:[],cur:null,last:0,first:0,timer:null,ltimer:null,busy:false,user:null,toUser:0,tab:'inbox'};
var CONN='/wp-json/tc/v1/conn/';
function capi(path,body){return fetch((function(x){return x.replace(/^([^?]*?)\/?(\?|$)/,'$1/$2')})(CONN+path),{method:'POST',headers:{'X-WP-Nonce':NONCE,'Content-Type':'application/json'},credentials:'same-origin',body:JSON.stringify(body)}).then(function(r){return r.json().catch(function(){return {}}).then(function(j){if(!r.ok)throw new Error(j&&j.message||'Something went wrong. Please try again.');return j})})}
root.innerHTML='';
var app=el('div','tcdm-app'),side=el('aside','tcdm-side'),main=el('section','tcdm-main');app.appendChild(side);app.appendChild(main);root.appendChild(app);
var sh=el('div','tcdm-sh');var h1=el('h1',null,'Messages');var bNew=el('button','tcdm-ib tcdm-new');bNew.type='button';bNew.innerHTML=I.plus;bNew.title='New message';bNew.setAttribute('aria-label','New message');var bSet=el('button','tcdm-ib');bSet.type='button';bSet.innerHTML=I.gear;bSet.title='Message settings';bSet.setAttribute('aria-label','Message settings');sh.appendChild(h1);sh.appendChild(bSet);sh.appendChild(bNew);side.appendChild(sh);
var filt=el('input','tcdm-filter');filt.type='search';filt.placeholder='Search conversations';filt.setAttribute('aria-label','Search conversations');side.appendChild(filt);
var stabs=el('div','tcdm-stabs');var tIn=el('button','tcdm-stab on','Inbox');tIn.type='button';var tRq=el('button','tcdm-stab','Requests');tRq.type='button';stabs.appendChild(tIn);stabs.appendChild(tRq);side.appendChild(stabs);tIn.onclick=function(){S.tab='inbox';tIn.classList.add('on');tRq.classList.remove('on');renderList()};tRq.onclick=function(){S.tab='req';tRq.classList.add('on');tIn.classList.remove('on');renderList()};
var listEl=el('div','tcdm-list');listEl.setAttribute('role','list');side.appendChild(listEl);
function welcome(){main.innerHTML='';var w=el('div','tcdm-welcome');var box=el('div');var ic=el('div','tcdm-gate-ic');ic.innerHTML=I.lock;box.appendChild(ic);box.appendChild(el('b',null,'Your private messages'));box.appendChild(el('p',null,'Choose a conversation, or start a new one with any member. Only you and the person you’re talking to can read your messages.'));var nb=el('button','tcdm-btn','New message');nb.type='button';nb.onclick=openNew;box.appendChild(nb);w.appendChild(box);main.appendChild(w);app.classList.remove('open')}
function renderList(){listEl.innerHTML='';var q=filt.value.trim().toLowerCase();var nreq=S.convs.filter(function(c){return c.req==='in'}).length;tRq.textContent='Requests';if(nreq){tRq.appendChild(el('b',null,String(nreq)))}var items=S.convs.filter(function(c){return (S.tab==='req'?c.req==='in':c.req!=='in')&&(!q||c.user.name.toLowerCase().indexOf(q)>-1)});if(!items.length){var e=el('div','tcdm-empty');if(S.tab==='req'){e.appendChild(el('b',null,'No message requests'));e.appendChild(el('span',null,'When someone you’re not connected with messages you, it waits here until you accept.'))}else{e.appendChild(el('b',null,S.convs.length?'No matches':'No messages yet'));e.appendChild(el('span',null,S.convs.length?'Try another name.':'Find people on the People page, connect, then message them here.'))}listEl.appendChild(e);return}
 items.forEach(function(c){var b=el('button','tcdm-ci'+(c.unread?' un':'')+(S.cur===c.id?' on':''));b.type='button';b.setAttribute('role','listitem');b.appendChild(av(c.user));var x=el('span','tcdm-cx');var n=el('span','tcdm-cn');n.appendChild(el('b',null,c.user.name));var t=el('time',null,ago(c.last.at));t.dateTime=c.last.at;n.appendChild(t);x.appendChild(n);x.appendChild(el('span','tcdm-cl',(c.last.mine?'You: ':'')+c.last.text));if(c.req==='out'){n.querySelector('b').appendChild(el('span','tcdm-chip','Request sent'))}b.appendChild(x);b.onclick=function(){openConv(c.id)};listEl.appendChild(b)})}
function loadList(){return api('convs').then(function(j){S.convs=j.convs||[];badge(j.unread);renderList()}).catch(function(e){if(e.status===401){root.innerHTML='<div class="tcdm-gate"><h2>Please sign in again</h2><p>Your session has ended.</p><p><a class="tcdm-btn" href="'+SIGNIN+encodeURIComponent(location.href)+'">Sign in</a></p></div>'}})}
var T={};
function threadShell(u){main.innerHTML='';var th=el('div','tcdm-th');var bk=el('button','tcdm-ib tcdm-back');bk.type='button';bk.innerHTML=I.back;bk.setAttribute('aria-label','Back to conversations');bk.onclick=function(){stop();S.cur=null;history.replaceState(null,'',PAGE);welcome();renderList()};th.appendChild(bk);th.appendChild(av(u));var tn=el('div','tcdm-tn');if(u.url){var a=el('a',null,u.name);a.href=u.url;tn.appendChild(a)}else tn.appendChild(el('b',null,u.name));T.sub=el('small',null,'Private conversation');tn.appendChild(T.sub);th.appendChild(tn);
 var mw=el('div','tcdm-menu');var mb=el('button','tcdm-ib');mb.type='button';mb.innerHTML=I.dots;mb.setAttribute('aria-label','Conversation options');mb.setAttribute('aria-haspopup','true');var pop=el('div','tcdm-pop');pop.hidden=true;mb.onclick=function(e){e.stopPropagation();pop.hidden=!pop.hidden};document.addEventListener('click',function(){pop.hidden=true});T.pop=pop;mw.appendChild(mb);mw.appendChild(pop);th.appendChild(mw);main.appendChild(th);
 T.msgs=el('div','tcdm-msgs');T.msgs.setAttribute('aria-live','polite');main.appendChild(T.msgs);T.err=el('div','tcdm-err');T.err.hidden=true;T.err.setAttribute('role','alert');main.appendChild(T.err);T.foot=el('div');main.appendChild(T.foot);app.classList.add('open')}
function menuItems(u,blocked,convId){T.pop.innerHTML='';var add=function(txt,fn){var b=el('button',null,txt);b.type='button';b.onclick=function(){T.pop.hidden=true;fn()};T.pop.appendChild(b)};
 if(u.url)add('View profile',function(){location.href=u.url});
 add(blocked?'Unblock '+u.name:'Block '+u.name,function(){if(!blocked&&!confirmBox('Block '+u.name+'? They won’t be able to message you, and you won’t see new messages from them.'))return;api('block',{method:'POST',body:{user:u.id,on:!blocked}}).then(function(){openConv(convId,true);loadList()}).catch(showErr)});
 if(convId)add('Delete conversation',function(){if(!confirmBox('Delete this conversation from your inbox? '+u.name+' will still have their copy.'))return;api('conv/'+convId+'/hide',{method:'POST'}).then(function(){stop();S.cur=null;history.replaceState(null,'',PAGE);welcome();loadList()}).catch(showErr)})}
function confirmBox(t){return window.confirm(t)}
function showErr(e){if(!T.err)return;T.err.textContent=(e&&e.message)||'Something went wrong. Please try again.';T.err.hidden=false;clearTimeout(T.et);T.et=setTimeout(function(){T.err.hidden=true},9000)}
var lastDay='';
function addMsg(m,prepend){var row=el('div','tcdm-m'+(m.mine?' me':''));row.dataset.id=m.id;var b=el('div','tcdm-bub');rich(b,m.body);var meta=el('span','tcdm-meta',hm(m.at));if(!m.mine){var rp=el('button','tcdm-rep','Report');rp.type='button';rp.onclick=function(){var why=window.prompt('Report this message to the Tokunbo team? Tell us briefly what’s wrong (optional). Only this message will be shared with our team.','');if(why===null)return;api('report',{method:'POST',body:{msg:m.id,why:why}}).then(function(){rp.textContent='Reported';rp.disabled=true}).catch(showErr)};meta.appendChild(rp)}b.appendChild(meta);row.appendChild(b);
 var dl=dayLabel(m.at);if(prepend){T.msgs.insertBefore(row,T.firstAnchor||T.msgs.firstChild)}else{if(dl!==lastDay){var d=el('div','tcdm-day');d.appendChild(el('span',null,dl));T.msgs.appendChild(d);lastDay=dl}T.msgs.appendChild(row)}}
function seen(iso){var s=T.msgs.querySelector('.tcdm-seen');if(s)s.remove();var mine=T.msgs.querySelectorAll('.tcdm-m.me');var lm=mine[mine.length-1];if(!lm||!iso)return;var all=T.msgs.querySelectorAll('.tcdm-m');if(all[all.length-1]!==lm)return;if(new Date(iso)>=new Date(lm.dataset.at||0)){var x=el('div','tcdm-seen','Seen');lm.insertAdjacentElement('afterend',x)}}
function composer(convId,toId,can){T.foot.innerHTML='';if(can){var ban=el('div','tcdm-ban',can);T.foot.appendChild(ban);return}
 var f=el('form','tcdm-comp');var ta=el('textarea');ta.rows=1;ta.maxLength=2000;ta.placeholder='Write a message…';ta.setAttribute('aria-label','Message');var sb=el('button','tcdm-send');sb.type='submit';sb.innerHTML=I.send+'<span>Send</span>';sb.disabled=true;f.appendChild(ta);f.appendChild(sb);T.foot.appendChild(f);
 var note=el('div','tcdm-note');note.innerHTML=I.lock;note.appendChild(document.createTextNode('Private: only you and this member can read this conversation. Never share passwords, card details or one-time codes.'));T.foot.appendChild(note);
 var grow=function(){ta.style.height='auto';ta.style.height=Math.min(160,ta.scrollHeight)+'px';sb.disabled=!ta.value.trim()};ta.addEventListener('input',grow);
 ta.addEventListener('keydown',function(e){if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing&&window.matchMedia('(min-width:761px)').matches){e.preventDefault();if(!sb.disabled)f.requestSubmit?f.requestSubmit():f.dispatchEvent(new Event('submit',{cancelable:true}))}});
 f.addEventListener('submit',function(e){e.preventDefault();var body=ta.value.trim();if(!body||S.busy)return;S.busy=true;sb.disabled=true;api('send',{method:'POST',body:convId?{conv:convId,body:body}:{to:toId,body:body}}).then(function(j){ta.value='';grow();T.err.hidden=true;if(!convId||j.req==='out'){S.busy=false;openConv(j.conv,true);loadList();return}if(!T.msgs.querySelector('[data-id="'+j.msg.id+'"]')){var em=T.msgs.querySelector('.tcdm-empty');if(em)em.remove();addMsg(j.msg);var lm=T.msgs.lastElementChild;if(lm)lm.dataset.at=j.msg.at;S.last=Math.max(S.last,j.msg.id)}T.msgs.scrollTop=T.msgs.scrollHeight;loadList()}).catch(function(err){showErr(err)}).then(function(){S.busy=false;sb.disabled=!ta.value.trim()})});
 setTimeout(function(){if(window.matchMedia('(min-width:761px)').matches)ta.focus()},50)}
function stop(){clearInterval(S.timer);S.timer=null}
function poll(){if(!S.cur||document.hidden||S.busy)return;var id=S.cur;api('conv/'+id+'?after='+S.last).then(function(j){if(S.cur!==id)return;var near=T.msgs.scrollHeight-T.msgs.scrollTop-T.msgs.clientHeight<120;(j.msgs||[]).forEach(function(m){if(T.msgs.querySelector('[data-id="'+m.id+'"]'))return;addMsg(m);var lm=T.msgs.lastElementChild;if(lm)lm.dataset.at=m.at;S.last=Math.max(S.last,m.id)});seen(j.seen);if(j.msgs&&j.msgs.length){if(near)T.msgs.scrollTop=T.msgs.scrollHeight;loadList()}}).catch(function(){})}
function openConv(id,keep){stop();S.cur=id;lastDay='';history.replaceState(null,'','?c='+id);renderList();api('conv/'+id).then(function(j){threadShell(j.user);menuItems(j.user,j.blocked,id);S.first=0;S.last=0;
 if(j.more){var mb=el('button','tcdm-more','Show earlier messages');mb.type='button';mb.onclick=function(){api('conv/'+id+'?before='+S.first).then(function(k){var h=T.msgs.scrollHeight;T.firstAnchor=mb.nextSibling;(k.msgs||[]).forEach(function(m){addMsg(m,true)});if(k.msgs&&k.msgs.length)S.first=k.msgs[0].id;if(!k.more)mb.remove();T.msgs.scrollTop=T.msgs.scrollHeight-h})};T.msgs.appendChild(mb)}
 (j.msgs||[]).forEach(function(m){addMsg(m);var lm=T.msgs.lastElementChild;if(lm)lm.dataset.at=m.at});if(j.msgs&&j.msgs.length){S.first=j.msgs[0].id;S.last=j.msgs[j.msgs.length-1].id}seen(j.seen);
 T.sub.textContent=j.blocked?'You blocked this member':(j.req==='in'?'Message request':(j.req==='out'?'Request sent':(j.conn==='connected'?'Connected':'Private conversation')));if(j.req==='in'&&!j.blocked){reqBox(j)}else if(j.req==='out'&&!j.blocked){T.foot.innerHTML='';T.foot.appendChild(el('div','tcdm-ban','Waiting for '+j.user.name+' to accept your connection request. You can send more messages once you’re connected.'))}else{composer(id,0,j.blocked?'You blocked '+j.user.name+'. Unblock them from the ⋯ menu to send messages.':j.can)}T.msgs.scrollTop=T.msgs.scrollHeight;S.timer=setInterval(poll,8000);
 var c=S.convs.filter(function(x){return x.id===id})[0];if(c&&c.unread){c.unread=false;renderList()}}).catch(function(e){S.cur=null;welcome();showToast(e.message)})}
function reqBox(j){T.foot.innerHTML='';var b=el('div','tcdm-reqbox');b.appendChild(el('p',null,j.user.name+' isn’t one of your connections yet and would like to connect. Accept to reply and message freely. They won’t know if you decline.'));var a=el('div','acts');var ok=el('button',null,'Accept & reply');ok.type='button';var no=el('button','q','Decline');no.type='button';var bl=el('button','r','Block');bl.type='button';a.appendChild(ok);a.appendChild(no);a.appendChild(bl);b.appendChild(a);T.foot.appendChild(b);
 ok.onclick=function(){ok.disabled=true;capi('respond',{user:j.user.id,accept:1}).then(function(){openConv(j.id);loadList()}).catch(function(e){ok.disabled=false;showErr(e)})};
 no.onclick=function(){no.disabled=true;capi('respond',{user:j.user.id,accept:0}).then(function(){stop();S.cur=null;history.replaceState(null,'',PAGE);welcome();loadList()}).catch(function(e){no.disabled=false;showErr(e)})};
 bl.onclick=function(){if(!confirmBox('Block '+j.user.name+'? They won’t be able to message you or connect with you.'))return;api('block',{method:'POST',body:{user:j.user.id,on:true}}).then(function(){return capi('respond',{user:j.user.id,accept:0}).catch(function(){})}).then(function(){stop();S.cur=null;history.replaceState(null,'',PAGE);welcome();loadList()}).catch(showErr)}}
function showToast(t){var w=el('div','tcdm-err',t);w.style.margin='12px 16px';main.insertBefore(w,main.firstChild);setTimeout(function(){w.remove()},8000)}
function startWith(uid){api('user/'+uid).then(function(j){if(j.conv){openConv(j.conv);return}stop();S.cur=null;lastDay='';threadShell(j.user);menuItems(j.user,false,0);S.first=0;S.last=0;var e=el('div','tcdm-empty');e.appendChild(el('b',null,'Start your conversation with '+j.user.name));e.appendChild(el('span',null,'Say hello and explain why you’re getting in touch. Be kind and respectful, as you would in person.'));T.msgs.appendChild(e);T.sub.textContent=j.conn==='connected'?'Connected':'Not connected yet';composer(0,uid,j.can);if(!j.can&&j.conn!=='connected'&&!j.staff){var hint=el('div','tcdm-hint',j.conn==='received'?j.user.name+' asked to connect with you. Sending a message accepts their request.':(j.conn==='sent'?'You’ve asked to connect. Your first message will be delivered as a message request.':'You’re not connected yet. Your first message will be sent as a message request, together with a connection request. You can send more once '+j.user.name+' accepts.'));T.foot.insertBefore(hint,T.foot.firstChild)}}).catch(function(e){welcome();showToast(e.message)})}
function modal(title){var m=el('div','tcdm-modal');m.setAttribute('role','dialog');m.setAttribute('aria-modal','true');var b=el('div','tcdm-box');var x=el('button','tcdm-x','×');x.type='button';x.setAttribute('aria-label','Close');b.appendChild(x);b.appendChild(el('h3',null,title));m.appendChild(b);root.appendChild(m);var close=function(){m.remove();document.removeEventListener('keydown',esc)};var esc=function(e){if(e.key==='Escape')close()};x.onclick=close;m.addEventListener('click',function(e){if(e.target===m)close()});document.addEventListener('keydown',esc);return {box:b,close:close}}
function openNew(){var M=modal('New message');var inp=el('input');inp.type='search';inp.placeholder='Search members by name';inp.setAttribute('aria-label','Search members by name');M.box.appendChild(inp);var ul=el('ul','tcdm-ul');M.box.appendChild(ul);var hint=el('p','tcdm-small','Type at least 2 letters. Members who have turned off messages won’t appear.');M.box.appendChild(hint);var t=null,seq=0;
 inp.addEventListener('input',function(){clearTimeout(t);var q=inp.value.trim();if(q.length<2){ul.innerHTML='';return}t=setTimeout(function(){var my=++seq;api('users?q='+encodeURIComponent(q)).then(function(j){if(my!==seq)return;ul.innerHTML='';if(!j.users.length){ul.appendChild(el('li','tcdm-small','No members found.'));return}j.users.forEach(function(u){var li=el('li');var b=el('button');b.type='button';b.appendChild(av(u));b.appendChild(el('span',null,u.name));b.onclick=function(){M.close();startWith(u.id)};li.appendChild(b);ul.appendChild(li)})}).catch(function(e){ul.innerHTML='';ul.appendChild(el('li','tcdm-small',e.message))})},250)});setTimeout(function(){inp.focus()},30)}
function openSettings(){var M=modal('Message settings');var body=el('div',null,'Loading…');M.box.appendChild(body);api('settings').then(function(s){body.innerHTML='';
 var r1=el('div','tcdm-row');var c1=el('input');c1.type='checkbox';c1.id='tcdm-allow';c1.checked=s.allow!=='none';var l1=el('label');l1.htmlFor='tcdm-allow';l1.appendChild(el('b',null,'Let members message me'));l1.appendChild(el('small',null,'When off, nobody can start a new conversation with you. Existing conversations stay open.'));r1.appendChild(c1);r1.appendChild(l1);body.appendChild(r1);
 var r2=el('div','tcdm-row');var c2=el('input');c2.type='checkbox';c2.id='tcdm-email';c2.checked=!!s.email;var l2=el('label');l2.htmlFor='tcdm-email';l2.appendChild(el('b',null,'Email me about new messages'));l2.appendChild(el('small',null,'We tell you who wrote, never what they wrote. At most one email per conversation every 30 minutes.'));r2.appendChild(c2);r2.appendChild(l2);body.appendChild(r2);
 var save=function(){api('settings',{method:'POST',body:{allow:c1.checked?'all':'none',email:c2.checked?1:0}}).catch(function(e){alert(e.message)})};c1.onchange=save;c2.onchange=save;
 body.appendChild(el('h4',null,'Blocked members'));if(!s.blocked.length){body.appendChild(el('p','tcdm-small','You haven’t blocked anyone.'))}else{var ul=el('ul','tcdm-ul');s.blocked.forEach(function(u){var li=el('li');var row=el('div','tcdm-row');row.style.alignItems='center';row.appendChild(av(u));var nm=el('label',null,u.name);row.appendChild(nm);var ub=el('button','tcdm-btn ghost','Unblock');ub.type='button';ub.style.padding='6px 12px';ub.onclick=function(){api('block',{method:'POST',body:{user:u.id,on:false}}).then(function(){li.remove();loadList()})};row.appendChild(ub);li.appendChild(row);ul.appendChild(li)});body.appendChild(ul)}
 if(!s.active){var w=el('p','tcdm-err','Please confirm your email address to send messages. Check your inbox for the link we sent when you joined.');w.hidden=false;body.appendChild(w)}
 body.appendChild(el('p','tcdm-small','Messages are stored encrypted and are only visible to the two people in a conversation. If someone makes you uncomfortable, block and report them.'))}).catch(function(e){body.textContent=e.message})}
bNew.onclick=openNew;bSet.onclick=openSettings;filt.addEventListener('input',renderList);
document.addEventListener('visibilitychange',function(){if(!document.hidden){poll();loadList()}});
S.ltimer=setInterval(function(){if(!document.hidden)loadList()},30000);
var P=new URLSearchParams(location.search);welcome();loadList().then(function(){var c=parseInt(P.get('c'),10),to=P.get('to');if(c)openConv(c);else if(to)startWith(to)});
})();`;

export const TCC_CSS = String.raw`#tcc{--g:#1f4a33;--w:#7a1a31;--cr:#faf7f2;--ln:#e7dfcf;--tx:#1f2a22;--mu:#6b716c;max-width:1180px;margin:18px auto 40px;font:400 15px/1.5 Arial,Helvetica,sans-serif;color:var(--tx)}
#tcc *{box-sizing:border-box}
#tcc [hidden]{display:none!important}
#tcc .tcc-load{padding:60px;text-align:center;color:var(--mu)}
#tcc .tcc-head{display:flex;flex-wrap:wrap;align-items:flex-end;gap:12px;justify-content:space-between;margin-bottom:14px}
#tcc h1{margin:0;font:700 30px/1.15 'Playfair Display',Georgia,serif}
#tcc .tcc-sub{margin:6px 0 0;color:var(--mu)}
#tcc .tcc-tabs{display:flex;gap:6px;overflow-x:auto;margin:14px 0 16px;padding-bottom:4px}
#tcc .tcc-tab{flex:none;padding:9px 16px;border-radius:999px;border:1px solid var(--ln);background:#fff;font:600 14px Arial,sans-serif;color:var(--tx);cursor:pointer}
#tcc .tcc-tab.on{background:var(--g);border-color:var(--g);color:#fff}
#tcc .tcc-tab b{display:inline-grid;place-items:center;min-width:19px;height:19px;margin-left:6px;padding:0 5px;border-radius:999px;background:var(--w);color:#fff;font-size:11px}
#tcc .tcc-search{display:flex;gap:8px;margin-bottom:16px}
#tcc .tcc-search input{flex:1;min-width:0;padding:13px 15px;border:1px solid #d9d2c1;border-radius:12px;font-size:15px;background:#fff}
#tcc .tcc-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:14px}
#tcc .tcc-card{background:#fff;border:1px solid var(--ln);border-radius:16px;padding:18px;display:flex;flex-direction:column;align-items:center;text-align:center;gap:4px}
#tcc .tcc-av{width:76px;height:76px;border-radius:50%;background:#e4ebe1 center/cover no-repeat;display:grid;place-items:center;font:700 26px Arial,sans-serif;color:var(--g);margin-bottom:6px}
#tcc .tcc-nm{font-weight:700;font-size:16px;color:var(--tx);text-decoration:none}
#tcc .tcc-meta{font-size:13px;color:var(--mu);min-height:19px}
#tcc .tcc-acts{display:flex;flex-wrap:wrap;gap:8px;justify-content:center;margin-top:10px}
#tcc .tcc-b{padding:9px 16px;border-radius:10px;border:1px solid var(--g);background:var(--g);color:#fff!important;font:700 13.5px Arial,sans-serif;cursor:pointer;text-decoration:none!important}
#tcc .tcc-b.ghost{background:#fff;color:var(--g)!important}
#tcc .tcc-b.wine{background:var(--w);border-color:var(--w)}
#tcc .tcc-b.quiet{background:#f4f1e8;border-color:#f4f1e8;color:var(--mu)!important}
#tcc .tcc-b[disabled]{opacity:.6;cursor:default}
#tcc .tcc-empty{grid-column:1/-1;padding:40px 20px;text-align:center;color:var(--mu);background:var(--cr);border:1px dashed var(--ln);border-radius:16px}
#tcc .tcc-empty b{display:block;color:var(--tx);font-size:17px;margin-bottom:6px}
#tcc .tcc-more{display:block;margin:18px auto 0}
#tcc .tcc-note{margin-top:18px;font-size:13px;color:var(--mu);text-align:center}
#tcc .tcc-err{margin:0 0 12px;padding:10px 12px;border-radius:10px;background:#fbeee8;color:#8a2d14}
#tcc .tcc-err[hidden]{display:none}
@media(max-width:600px){#tcc h1{font-size:25px}#tcc .tcc-grid{grid-template-columns:1fr 1fr;gap:10px}#tcc .tcc-card{padding:14px 10px}#tcc .tcc-av{width:60px;height:60px}#tcc .tcc-b{padding:8px 11px;font-size:12.5px}}`;

export const TCC_JS = String.raw`(function(){
var root=document.getElementById('tcc');if(!root)return;
var API='/wp-json/tc/v1/conn/',NONCE='',MSG='/messages/';
function api(p,o){o=o||{};var h={'X-WP-Nonce':NONCE};if(o.body)h['Content-Type']='application/json';return fetch((function(x){return x.replace(/^([^?]*?)\/?(\?|$)/,'$1/$2')})(API+p),{method:o.method||'GET',headers:h,credentials:'same-origin',body:o.body?JSON.stringify(o.body):undefined}).then(function(r){return r.json().catch(function(){return {}}).then(function(j){if(!r.ok){var e=new Error(j&&j.message||'Something went wrong. Please try again.');e.status=r.status;throw e}return j})})}
function el(t,c,x){var e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e}
var P=new URLSearchParams(location.search),TAB=P.get('tab')||'find',page=1,q='',pending=0;
root.innerHTML='';var head=el('div','tcc-head');var hl=el('div');hl.appendChild(el('h1',null,'People'));hl.appendChild(el('p','tcc-sub','Find and connect with Africans abroad. Once you’re connected, you can message each other privately.'));head.appendChild(hl);root.appendChild(head);
var tabs=el('div','tcc-tabs');var TABS=[['find','Find people'],['connections','My connections'],['requests','Requests'],['sent','Sent']];var tabEls={};TABS.forEach(function(t){var b=el('button','tcc-tab',t[1]);b.type='button';b.onclick=function(){TAB=t[0];history.replaceState(null,'','?tab='+t[0]);render()};tabEls[t[0]]=b;tabs.appendChild(b)});root.appendChild(tabs);
var err=el('div','tcc-err');err.hidden=true;root.appendChild(err);
var search=el('form','tcc-search');var si=el('input');si.type='search';si.placeholder='Search by name, city or country';si.setAttribute('aria-label','Search members by name, city or country');var sb=el('button','tcc-b','Search');sb.type='submit';search.appendChild(si);search.appendChild(sb);root.appendChild(search);
var grid=el('div','tcc-grid');root.appendChild(grid);var more=el('button','tcc-b ghost tcc-more','Show more people');more.type='button';more.hidden=true;root.appendChild(more);
root.appendChild(el('p','tcc-note','Your connections can message you. Anyone else who messages you appears as a message request until you accept. You can block or report anyone from Messages.'));
function showErr(e){err.textContent=e.message||String(e);err.hidden=false;setTimeout(function(){err.hidden=true},8000)}
function setPending(n){pending=n||0;var b=tabEls.requests;b.textContent='Requests';if(pending){var c=el('b',null,String(pending));b.appendChild(c)}document.querySelectorAll('.tcc-count').forEach(function(c){c.textContent=pending;c.hidden=!pending})}
function acts(u,card){var a=el('div','tcc-acts');var btn=function(txt,cls,fn){var b=el('button','tcc-b '+(cls||''),txt);b.type='button';b.onclick=function(){b.disabled=true;fn(b)};a.appendChild(b);return b};var link=function(txt,href,cls){var l=el('a','tcc-b '+(cls||''),txt);l.href=href;a.appendChild(l)};
 var upd=function(p,body){return api(p,{method:'POST',body:body}).then(function(j){u.state=j.state;card.replaceChild(acts(u,card),card.querySelector('.tcc-acts'));if(TAB==='requests'||TAB==='sent'){refreshCounts()}}).catch(function(e){showErr(e);card.replaceChild(acts(u,card),card.querySelector('.tcc-acts'))})};
 if(u.state==='connected'){link('Message',MSG+'?to='+u.id);btn('Remove','quiet',function(){if(!confirm('Remove '+u.name+' from your connections? You can still message them, but new messages will arrive as a request.'))return card.replaceChild(acts(u,card),a);upd('remove',{user:u.id})})}
 else if(u.state==='received'){btn('Accept','',function(){upd('respond',{user:u.id,accept:1})});btn('Decline','quiet',function(){upd('respond',{user:u.id,accept:0})})}
 else if(u.state==='sent'){btn('Requested ✓','quiet',function(b){if(!confirm('Cancel your connection request to '+u.name+'?'))return card.replaceChild(acts(u,card),a);upd('cancel',{user:u.id})})}
 else{btn('Connect','wine',function(){upd('request',{user:u.id})});link('Message',MSG+'?to='+u.id,'ghost')}
 return a}
function card(u){var c=el('div','tcc-card');var av=el('span','tcc-av');if(u.avatar){av.style.backgroundImage='url("'+String(u.avatar).replace(/["\\]/g,'')+'")'}else{av.textContent=(u.name||'?').charAt(0).toUpperCase()}c.appendChild(av);var nm=u.url?el('a','tcc-nm',u.name):el('span','tcc-nm',u.name);if(u.url)nm.href=u.url;c.appendChild(nm);c.appendChild(el('span','tcc-meta',u.loc||(u.since?'Member since '+u.since:'')));if(u.origin)c.appendChild(el('span','tcc-meta tcc-or','From '+u.origin));c.appendChild(acts(u,c));return c}
function empty(t,s){var e=el('div','tcc-empty');e.appendChild(el('b',null,t));e.appendChild(el('span',null,s));grid.appendChild(e)}
function load(append){var p;if(TAB==='find')p=api('people?q='+encodeURIComponent(q)+'&page='+page);else p=api('list?type='+(TAB==='connections'?'connections':TAB==='requests'?'received':'sent'));if(!append){grid.innerHTML='<div class="tcc-empty">Loading…</div>'}
 return p.then(function(j){if(!append)grid.innerHTML='';setPending(j.pending);(j.users||[]).forEach(function(u){grid.appendChild(card(u))});more.hidden=!(TAB==='find'&&j.more);
  if(!grid.children.length){if(TAB==='find')empty(q?'No members found':'No members yet',q?'Try a different name, city or country.':'Invite friends to join Tokunbo Central.');else if(TAB==='connections')empty('No connections yet','Find people you know or would like to meet, and send them a connection request.');else if(TAB==='requests')empty('No requests right now','When someone asks to connect with you, or sends you a message request, it shows up here.');else empty('No pending requests','Requests you send appear here until they’re accepted.')}}).catch(showErr)}
function refreshCounts(){api('list?type=received').then(function(j){setPending(j.pending)}).catch(function(){})}
function render(){Object.keys(tabEls).forEach(function(k){tabEls[k].classList.toggle('on',k===TAB)});search.style.display=TAB==='find'?'':'none';page=1;load(false)}
search.addEventListener('submit',function(e){e.preventDefault();q=si.value.trim();page=1;load(false)});
more.onclick=function(){page++;load(true)};
render();
})();`;
