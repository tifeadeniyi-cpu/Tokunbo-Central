/* Notification bell, dropdown and /notifications/ page from WordPress snippet 168 (TC: Notification centre), copied verbatim
   except: endpoints point at this app, the bell goes into this app's header, theme-only rules dropped. */
export const TCN_CSS = String.raw`.tcn-item{display:flex;align-items:center}
.tcn-bell{position:relative;display:inline-grid;place-items:center;width:38px;height:38px;border-radius:50%;border:0;background:transparent;color:var(--global-palette5,#4b524d);cursor:pointer;padding:0;margin:0 4px}
.tcn-bell:hover,.tcn-bell[aria-expanded="true"]{background:#f1ece0;color:#1f4a33}
.tcn-bell svg{width:22px;height:22px}
.tcn-item{display:inline-flex!important;align-items:center;gap:2px}
.tc-header .tcn-main{margin-right:6px}
.tc-header .tcn-main .tcn-bell{width:40px;height:40px;color:#1f4a33;background:#f1ece0}
.tc-header .tcn-main .tcn-bell:hover,.tc-header .tcn-main .tcn-bell[aria-expanded="true"]{background:#1f4a33;color:#fff}
a.tcn-dm{text-decoration:none!important}
.tcn-dm .tcdm-count{position:absolute;top:2px;right:1px;margin:0;min-width:18px;height:18px;padding:0 5px;display:block;font:700 11px/18px Arial,sans-serif;box-shadow:0 0 0 2px #fff}
.tcn-dm .tcdm-count[hidden]{display:none}
.tcn-badge{position:absolute;top:2px;right:1px;min-width:18px;height:18px;padding:0 5px;border-radius:999px;background:#7a1a31;color:#fff;font:700 11px/18px Arial,sans-serif;text-align:center;box-shadow:0 0 0 2px #fff}
.tcn-badge[hidden]{display:none}
#tcn-pop{position:fixed;z-index:100000;width:400px;max-width:calc(100vw - 16px);max-height:min(560px,calc(100vh - 90px));display:flex;flex-direction:column;background:#fff;border:1px solid #e7dfcf;border-radius:16px;box-shadow:0 18px 50px rgba(20,30,25,.18);font:400 14.5px/1.4 Arial,Helvetica,sans-serif;color:#1f2a22;overflow:hidden}
#tcn-pop[hidden]{display:none}
.tcn-h{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:14px 16px 10px;border-bottom:1px solid #f0eadc}
.tcn-h b{font:700 18px 'Playfair Display',Georgia,serif}
.tcn-lnk{background:none;border:0;color:#1f4a33;font:600 13px Arial,sans-serif;cursor:pointer;padding:4px;text-decoration:underline}
.tcn-list{overflow-y:auto;flex:1}
.tcn-n{position:relative;display:flex;gap:11px;padding:12px 16px;border-bottom:1px solid #f4efe4;text-decoration:none!important;color:inherit!important;cursor:pointer}
.tcn-n:hover{background:#faf7f0}
.tcn-n.unread{background:#f6faf6}
.tcn-n.unread:after{content:"";position:absolute;right:14px;top:18px;width:9px;height:9px;border-radius:50%;background:#1f4a33}
.tcn-av{flex:none;width:40px;height:40px;border-radius:50%;background:#e4ebe1 center/cover no-repeat;display:grid;place-items:center;color:#1f4a33}
.tcn-av svg{width:20px;height:20px}
.tcn-av.t-news{background-color:#f4ead2;color:#7a5a12}.tcn-av.t-business{background-color:#eef0f7;color:#2f4a7a}.tcn-av.t-jobs{background-color:#f6ebee;color:#7a1a31}.tcn-av.t-account{background-color:#eef3ee}
.tcn-c{flex:1;min-width:0;padding-right:14px}
.tcn-c b{display:block;font-weight:700;font-size:14px;line-height:1.35}
.tcn-n:not(.unread) .tcn-c b{font-weight:600;color:#3a423c}
.tcn-c span{display:block;color:#5c635e;font-size:13px;margin-top:2px;overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}
.tcn-c small{display:block;color:#8a8f8b;font-size:12px;margin-top:3px}
.tcn-empty{padding:40px 20px;text-align:center;color:#6b716c}
.tcn-empty b{display:block;color:#1f2a22;font-size:16px;margin-bottom:4px}
.tcn-f{display:flex;justify-content:space-between;padding:10px 16px;border-top:1px solid #f0eadc;background:#fdfbf6}
.tcn-f a{color:#1f4a33!important;font-weight:700;font-size:13.5px;text-decoration:none!important}
@media(max-width:600px){#tcn-pop{left:8px!important;right:8px!important;width:auto;top:70px!important}}
#tcnp{max-width:820px;margin:18px auto 40px;font:400 15px/1.5 Arial,Helvetica,sans-serif;color:#1f2a22}
#tcnp .tcn-load{padding:60px;text-align:center;color:#6b716c}
#tcnp h1{margin:0 0 4px;font:700 30px/1.15 'Playfair Display',Georgia,serif}
#tcnp .sub{margin:0 0 14px;color:#6b716c}
#tcnp .bar{display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:space-between;margin-bottom:12px}
#tcnp .tabs{display:flex;gap:6px;overflow-x:auto}
#tcnp .tabs{scrollbar-width:none}#tcnp .tabs::-webkit-scrollbar{display:none}
#tcnp .tab{flex:none;padding:8px 14px;border-radius:999px;border:1px solid #e7dfcf;background:#fff;font:600 13.5px Arial,sans-serif;color:#1f2a22;cursor:pointer}
#tcnp .tab.on{background:#1f4a33;border-color:#1f4a33;color:#fff}
#tcnp .box{background:#fff;border:1px solid #e7dfcf;border-radius:16px;overflow:hidden}
#tcnp .grp{padding:10px 16px 6px;font:700 12px Arial,sans-serif;letter-spacing:.05em;text-transform:uppercase;color:#8a8f8b;background:#fdfbf6;border-bottom:1px solid #f4efe4}
#tcnp .tcn-n .rm{position:absolute;right:30px;top:10px;background:none;border:0;color:#9aa09b;font-size:18px;cursor:pointer;opacity:0}
#tcnp .tcn-n:hover .rm,#tcnp .tcn-n:focus-within .rm{opacity:1}
#tcnp .more{display:block;margin:14px auto 0;padding:10px 18px;border-radius:10px;border:1px solid #1f4a33;background:#fff;color:#1f4a33;font-weight:700;cursor:pointer}
#tcnp .more[hidden]{display:none}
#tcnp .set{margin-top:26px;background:#fff;border:1px solid #e7dfcf;border-radius:16px;padding:18px}
#tcnp .set h2{margin:0 0 4px;font:700 20px 'Playfair Display',Georgia,serif}
#tcnp .set p{margin:0 0 10px;color:#6b716c;font-size:13.5px}
#tcnp .row{display:flex;align-items:flex-start;gap:12px;padding:10px 0;border-top:1px solid #f4efe4}
#tcnp .row input{margin-top:4px;width:18px;height:18px;accent-color:#1f4a33}
#tcnp .row label b{display:block;font-size:14.5px}
#tcnp .row label small{color:#6b716c;font-size:13px}
@media(max-width:600px){#tcnp h1{font-size:25px}#tcnp .tcn-n .rm{opacity:1}}
.tc-header .tcn-main{order:2}.tc-header .tc-mnav{order:3}
@media(max-width:1180px){.tc-header .tcn-main{margin-left:auto}.tc-header .tcn-main~.tc-mnav{margin-left:0}}`;

/* Runs once a member is signed in (see NotifBell). */
export const TCN_JS = String.raw`(function(){
var API='/wp-json/tc/v1/notif',NONCE='',PAGE='/notifications/',UN=(window.__TCN_UN|0);
function api(p,body){var o={method:body?'POST':'GET',credentials:'same-origin',headers:{'X-WP-Nonce':NONCE}};if(body){o.headers['Content-Type']='application/json';o.body=JSON.stringify(body)}return fetch(API+p.replace(/^(\/[a-z]+)?/,'$1/'),o).then(function(r){return r.json().catch(function(){return {}}).then(function(j){if(!r.ok)throw new Error(j&&j.message||'Something went wrong.');return j})})}
function el(t,c,x){var e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e}
var ICON={messages:'<path d="M4 5h16v11H8l-4 4z"/>',connections:'<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M17 8v6M14 11h6"/>',community:'<path d="M3 5h12v9H7l-4 3z"/><path d="M9 17h8l4 3V9h-3"/>',business:'<path d="M3 9l1.5-5h15L21 9"/><path d="M4 9v11h16V9"/><path d="M3 9h18"/><path d="M9 20v-6h6v6"/>',jobs:'<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V4h6v3"/><path d="M3 13h18"/>',news:'<path d="M4 10v4h3l6 4V6L7 10z"/><path d="M17 9a4 4 0 0 1 0 6"/>',account:'<circle cx="12" cy="12" r="9"/><path d="M12 8v5M12 16v.5"/>'};
function svg(p){return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+p+'</svg>'}
function ago(iso){var s=(Date.now()-new Date(iso).getTime())/1000;if(s<60)return 'Just now';if(s<3600)return Math.floor(s/60)+'m ago';if(s<86400)return Math.floor(s/3600)+'h ago';if(s<604800)return Math.floor(s/86400)+'d ago';return new Date(iso).toLocaleDateString(undefined,{month:'short',day:'numeric',year:(new Date(iso).getFullYear()!==new Date().getFullYear()?'numeric':undefined)})}
var badges=[];
function setUn(n){UN=Math.max(0,n|0);badges.forEach(function(b){b.textContent=UN>99?'99+':String(UN);b.hidden=!UN});document.querySelectorAll('.tcn-mcount').forEach(function(c){c.textContent=UN;c.hidden=!UN});document.querySelectorAll('.tcn-bell').forEach(function(b){b.setAttribute('aria-label',UN?'Notifications, '+UN+' unread':'Notifications')})}
function item(n,onRemove){var a=el('a','tcn-n'+(n.read?'':' unread'));a.href=n.url||PAGE;var av=el('span','tcn-av t-'+n.type);if(n.actor&&n.actor.avatar){av.style.backgroundImage='url("'+String(n.actor.avatar).replace(/["\\]/g,'')+'")'}else{av.innerHTML=svg(ICON[n.type]||ICON.account)}a.appendChild(av);var c=el('span','tcn-c');c.appendChild(el('b',null,n.title));if(n.body)c.appendChild(el('span',null,n.body));c.appendChild(el('small',null,ago(n.at)));a.appendChild(c);
 a.addEventListener('click',function(e){if(e.target.closest('.rm'))return;if(!n.read){n.read=true;a.classList.remove('unread');setUn(UN-1);var u=a.href;if(e.metaKey||e.ctrlKey||e.shiftKey||e.button===1){api('/read',{ids:[n.id]}).catch(function(){});return}e.preventDefault();api('/read',{ids:[n.id]}).catch(function(){}).then(function(){location.href=u})}});
 if(onRemove){var rm=el('button','rm','×');rm.type='button';rm.setAttribute('aria-label','Remove this notification');rm.onclick=function(e){e.preventDefault();e.stopPropagation();a.remove();api('/remove',{id:n.id}).then(function(j){setUn(j.unread)}).catch(function(){});onRemove()};a.appendChild(rm)}
 return a}
/* bell(s) */
var pop=el('div');pop.id='tcn-pop';pop.hidden=true;pop.setAttribute('role','dialog');pop.setAttribute('aria-label','Notifications');
var ph=el('div','tcn-h');ph.appendChild(el('b',null,'Notifications'));var allBtn=el('button','tcn-lnk','Mark all as read');allBtn.type='button';ph.appendChild(allBtn);pop.appendChild(ph);
var plist=el('div','tcn-list');pop.appendChild(plist);var pf=el('div','tcn-f');var seeAll=el('a',null,'See all notifications');seeAll.href=PAGE;var setL=el('a',null,'Settings');setL.href=PAGE+'#settings';pf.appendChild(seeAll);pf.appendChild(setL);pop.appendChild(pf);
document.body.appendChild(pop);var curBell=null;
function place(b){var r=b.getBoundingClientRect();var w=Math.min(400,window.innerWidth-16);pop.style.top=Math.round(r.bottom+8)+'px';pop.style.left=Math.round(Math.max(8,Math.min(r.right-w,window.innerWidth-w-8)))+'px';pop.style.right='auto'}
function loadPop(){plist.innerHTML='<div class="tcn-empty">Loading…</div>';api('?limit=12').then(function(j){plist.innerHTML='';setUn(j.unread);if(!j.items.length){var e=el('div','tcn-empty');e.appendChild(el('b',null,'You’re all caught up'));e.appendChild(el('span',null,'Replies, messages, connection requests and updates about your listings and jobs will show up here.'));plist.appendChild(e);return}j.items.forEach(function(n){plist.appendChild(item(n))})}).catch(function(e){plist.innerHTML='';plist.appendChild(el('div','tcn-empty',e.message))})}
function close(){pop.hidden=true;if(curBell)curBell.setAttribute('aria-expanded','false');curBell=null}
function toggle(b){if(!pop.hidden&&curBell===b){close();return}if(curBell)curBell.setAttribute('aria-expanded','false');curBell=b;b.setAttribute('aria-expanded','true');place(b);pop.hidden=false;loadPop()}
document.addEventListener('click',function(e){if(pop.hidden)return;if(pop.contains(e.target)||e.target.closest('.tcn-bell'))return;close()});
document.addEventListener('keydown',function(e){if(e.key==='Escape'&&!pop.hidden){var b=curBell;close();if(b)b.focus()}});
window.addEventListener('resize',function(){if(!pop.hidden&&curBell)place(curBell)});
allBtn.onclick=function(){api('/read',{all:1}).then(function(j){setUn(j.unread);plist.querySelectorAll('.unread').forEach(function(x){x.classList.remove('unread')});document.querySelectorAll('#tcnp .unread').forEach(function(x){x.classList.remove('unread')})}).catch(function(){})};
function mkBell(){var w=el('div','site-header-item tcn-item');var b=el('button','tcn-bell');b.type='button';b.setAttribute('aria-haspopup','dialog');b.setAttribute('aria-expanded','false');b.innerHTML=svg('<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>');var bd=el('span','tcn-badge');bd.hidden=true;b.appendChild(bd);badges.push(bd);b.onclick=function(e){e.stopPropagation();toggle(b)};var dm=el('a','tcn-bell tcn-dm');dm.href='/messages/';dm.setAttribute('aria-label','Messages');dm.title='Messages';dm.innerHTML=svg('<path d="M21 11.5a8.4 8.4 0 0 1-12.6 7.3L3 20.5l1.7-5.1A8.4 8.4 0 1 1 21 11.5z"/><path d="M8.5 11.5h.01M12 11.5h.01M15.5 11.5h.01" stroke-width="2.6"/>');var dc=el('span','tcn-badge tcdm-count');dc.hidden=true;dm.appendChild(dc);w.appendChild(dm);b.title='Notifications';w.appendChild(b);return w}
var hd=document.querySelector('.tc-header-in');if(hd){var nb=mkBell();nb.classList.add('tcn-main');hd.insertBefore(nb,hd.querySelector('.tc-mnav'));}
setUn(UN);
/* mark notifications for the page you're on as read (e.g. opening the conversation or topic) */
if(UN){api('/read',{url:location.href}).then(function(j){setUn(j.unread)}).catch(function(){})}
setInterval(function(){if(!document.hidden)api('/count').then(function(j){setUn(j.unread)}).catch(function(){})},90000);
document.addEventListener('visibilitychange',function(){if(!document.hidden)api('/count').then(function(j){setUn(j.unread)}).catch(function(){})});
/* full page */
var root=document.getElementById('tcnp');if(!root)return;
var TAB='all',last=0;root.innerHTML='';root.appendChild(el('h1',null,'Notifications'));root.appendChild(el('p','sub','Replies, messages, connection requests and updates about your listings and jobs.'));
var bar=el('div','bar');var tabs=el('div','tabs');[['all','All'],['unread','Unread'],['messages','Messages'],['connections','Connections'],['community','Community'],['business','Business'],['jobs','Jobs'],['news','Announcements']].forEach(function(t){var b=el('button','tab'+(t[0]===TAB?' on':''),t[1]);b.type='button';b.onclick=function(){TAB=t[0];tabs.querySelectorAll('.tab').forEach(function(x){x.classList.toggle('on',x===b)});load(false)};tabs.appendChild(b)});bar.appendChild(tabs);var mall=el('button','tcn-lnk','Mark all as read');mall.type='button';mall.onclick=allBtn.onclick;bar.appendChild(mall);root.appendChild(bar);
var box=el('div','box');root.appendChild(box);var more=el('button','more','Show older');more.type='button';more.hidden=true;root.appendChild(more);
var lastGrp='';
function grpOf(iso){var d=new Date(iso),n=new Date();var day=function(x){return new Date(x.getFullYear(),x.getMonth(),x.getDate()).getTime()};var diff=(day(n)-day(d))/86400000;return diff<1?'Today':diff<2?'Yesterday':diff<7?'This week':'Earlier'}
function emptyIf(){if(!box.querySelector('.tcn-n')){box.innerHTML='';var e=el('div','tcn-empty');e.appendChild(el('b',null,TAB==='unread'?'No unread notifications':'Nothing here yet'));e.appendChild(el('span',null,'When something happens that you should know about, it will show up here.'));box.appendChild(e)}}
function load(append){if(!append){box.innerHTML='<div class="tcn-empty">Loading…</div>';last=0;lastGrp=''}var q='?limit=30'+(last?'&before='+last:'')+(TAB==='unread'?'&unread=1':(TAB!=='all'?'&type='+TAB:''))+(append?'':'&prefs=1');
 api(q).then(function(j){if(!append)box.innerHTML='';setUn(j.unread);j.items.forEach(function(n){var g=grpOf(n.at);if(g!==lastGrp){box.appendChild(el('div','grp',g));lastGrp=g}box.appendChild(item(n,emptyIf));last=n.id});more.hidden=!j.more;emptyIf();if(j.prefs&&!root.querySelector('.set'))settings(j.prefs)}).catch(function(e){box.innerHTML='';box.appendChild(el('div','tcn-empty',e.message))})}
more.onclick=function(){load(true)};
function settings(prefs){var s=el('div','set');s.id='settings';s.appendChild(el('h2',null,'Notification settings'));s.appendChild(el('p',null,'Choose what shows up in your notification centre. This doesn’t change your emails.'));
 prefs.forEach(function(p){var r=el('div','row');var c=el('input');c.type='checkbox';c.id='tcn-p-'+p.key;c.checked=p.on;c.disabled=!p.can;c.dataset.k=p.key;var l=el('label');l.htmlFor=c.id;l.appendChild(el('b',null,p.label));l.appendChild(el('small',null,p.desc+(p.can?'':' (always on)')));r.appendChild(c);r.appendChild(l);s.appendChild(r);c.onchange=function(){var off=[];s.querySelectorAll('input[data-k]').forEach(function(x){if(!x.checked&&!x.disabled)off.push(x.dataset.k)});api('/prefs',{off:off}).catch(function(e){alert(e.message)})}});
 root.appendChild(s);if(location.hash==='#settings')setTimeout(function(){s.scrollIntoView({behavior:'smooth'})},50)}
load(false);
})();`;
