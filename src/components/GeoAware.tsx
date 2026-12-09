import { GeoChip } from "@/components/GeoChip";

/* Location awareness (WordPress snippet 131, prefix tcgeo): the "your location" chip in the header, "Near you"
   sections on the home, events and jobs pages, a local-area box on articles, nearest-first directories and the
   visitor's currency on FX Today. Pages stay cacheable: the location lives in the browser (localStorage "tcgeo")
   and is resolved through uncached /wp-json/tc/v1/geo and /near calls. CSS and script follow WordPress closely. */

const CSS = String.raw`
.tcgeo-chip{display:inline-flex;align-items:center;gap:5px;margin-left:12px;padding:3px 10px;border-radius:999px;border:1px solid rgba(255,255,255,.35);background:rgba(255,255,255,.08);color:inherit;font:600 12px/1.4 inherit;cursor:pointer;white-space:nowrap;max-width:46vw;overflow:hidden;text-overflow:ellipsis;vertical-align:middle}
.tcgeo-chip:hover{background:rgba(255,255,255,.18)}.tcgeo-chip svg{width:13px;height:13px;flex:none}
.tc-geo-slot{display:inline-flex;align-items:center}.tc-geo-slot .tcgeo-chip{border-color:#d9d2c2;background:#fff;color:#1f2a22;margin-left:8px;max-width:200px;font-family:inherit}.tc-geo-slot .tcgeo-chip:hover{background:#f6f2e9}.tc-geo-slot .tcgeo-chip span{overflow:hidden;text-overflow:ellipsis}
@media(max-width:700px){.tc-geo-slot .tcgeo-chip{max-width:120px}}
.tcgeo-pop{position:fixed;z-index:100000;inset:0;background:rgba(20,28,22,.45);display:flex;align-items:flex-start;justify-content:center;padding:70px 16px}
.tcgeo-box{background:#fff;border-radius:14px;max-width:420px;width:100%;padding:20px;box-shadow:0 20px 50px rgba(0,0,0,.25);font-size:15px;color:#1f2a22}
.tcgeo-box h3{margin:0 0 4px;font-size:19px}.tcgeo-box p{margin:0 0 12px;color:#5b625c;font-size:14px}
.tcgeo-box input{width:100%;padding:11px 12px;border:1px solid #d9d2c2;border-radius:9px;font-size:15px}
.tcgeo-sug{list-style:none;margin:6px 0 0;padding:0;max-height:220px;overflow:auto}.tcgeo-sug li{padding:9px 10px;border-radius:8px;cursor:pointer}.tcgeo-sug li:hover,.tcgeo-sug li:focus{background:#f6f2e9;outline:0}
.tcgeo-acts{display:flex;flex-wrap:wrap;gap:8px;margin-top:14px}.tcgeo-acts button{border:1px solid #d9d2c2;background:#fff;border-radius:999px;padding:8px 13px;font-weight:600;font-size:13px;cursor:pointer;color:#1f2a22}.tcgeo-acts .p{background:#1f4a33;border-color:#1f4a33;color:#fff}
.tcgeo-x{float:right;border:0;background:none;font-size:22px;line-height:1;cursor:pointer;color:#6b716c}
.tcgeo-sec{max-width:1240px;margin:26px auto;padding:0 clamp(14px,3vw,40px)}
.tcgeo-wrap{background:#fbf8f2;border:1px solid #ece6d6;border-radius:16px;padding:18px clamp(14px,2vw,22px)}
.tcgeo-h{display:flex;flex-wrap:wrap;align-items:baseline;justify-content:space-between;gap:8px;margin-bottom:12px}.tcgeo-h h2{margin:0;font-size:clamp(20px,2.2vw,26px);color:#1f2a22}.tcgeo-h h2 span{color:#7a1a31}
.tcgeo-h button{border:0;background:none;color:#7a1a31;font-weight:700;cursor:pointer;font-size:14px;padding:0}
.tcgeo-tabs{display:flex;gap:6px;overflow-x:auto;margin:0 0 12px;padding-bottom:2px}.tcgeo-tabs button{border:1px solid #e1d9c7;background:#fff;border-radius:999px;padding:6px 12px;font-weight:600;font-size:13px;cursor:pointer;white-space:nowrap;color:#1f2a22}.tcgeo-tabs button.on{background:#1f4a33;color:#fff;border-color:#1f4a33}.tcgeo-tabs b{font-weight:700;opacity:.7;margin-left:4px}
.tcgeo-g{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px}
.tcgeo-c{display:flex;flex-direction:column;background:#fff;border:1px solid #ece6d6;border-radius:12px;overflow:hidden;text-decoration:none!important;color:#1f2a22!important;min-width:0}
.tcgeo-c i{display:block;aspect-ratio:16/9;background:#e9e2d2 center/cover no-repeat}.tcgeo-c i.n{background:linear-gradient(135deg,#1f4a33,#7a1a31)}
.tcgeo-c div{padding:10px 12px}.tcgeo-c b{display:block;font-size:15px;line-height:1.3;overflow:hidden;text-overflow:ellipsis;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}.tcgeo-c small{display:block;color:#6b716c;font-size:12.5px;margin-top:4px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.tcgeo-c small.l{display:flex;align-items:center;gap:4px;margin-top:3px;color:#5a6a5f}.tcgeo-c small.l svg{width:12px;height:12px;flex:none;color:#7a1a31}.tcgeo-c small.l span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.tcgeo-more{margin-top:12px;font-size:14px}.tcgeo-more a{color:#7a1a31;font-weight:700}
.tcgeo-side{margin:0 0 18px}.tcgeo-side .tcgeo-wrap{padding:14px}.tcgeo-side h3{margin:0 0 8px;font-size:17px}.tcgeo-side ul{list-style:none;margin:0;padding:0}.tcgeo-side li{padding:6px 0;border-bottom:1px solid #eee4d2;font-size:14px}.tcgeo-side li:last-child{border:0}.tcgeo-side a{color:#1f2a22;font-weight:600}
@media(max-width:900px){.tcgeo-g{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media(max-width:480px){.tcgeo-g{grid-template-columns:repeat(2,minmax(0,1fr));gap:9px}.tcgeo-c div{padding:8px 9px}.tcgeo-c b{font-size:14px}}
`;

/* Directories jump to nearest-first before the page paints (WordPress printed this in wp_head). */
const DIR_JS = String.raw`(function(){try{var D={'/directory/':1,'/directory/churches/':1,'/directory/mosques/':1};var u=new URL(location.href);if(!D[u.pathname]||/bot|crawl|spider|headless|lighthouse/i.test(navigator.userAgent))return;var k=['q','category','country','near','page'];if(u.searchParams.get('tcall')){sessionStorage.setItem('tcgeo_all_'+u.pathname,'1');return}if(sessionStorage.getItem('tcgeo_all_'+u.pathname)||localStorage.getItem('tcgeo_off'))return;for(var i=0;i<k.length;i++){if(u.searchParams.get(k[i]))return}var L=JSON.parse(localStorage.getItem('tcgeo')||'null');if(L&&L.la){u.searchParams.set('near',(+L.la).toFixed(2)+','+(+L.lo).toFixed(2));u.searchParams.set('tcnear','1');location.replace(u.toString()+(location.hash||''))}else{window.tcgeoDirWait=1}}catch(e){}})();`;

const JS = String.raw`(function(){
var P=location.pathname,ctx=P==='/'?'home':P==='/events/'?'events':P==='/community/jobs/'?'jobs':(P==='/directory/'||P==='/directory/churches/'||P==='/directory/mosques/')?'dir':document.querySelector('.tcar-side')?'article':'other';
var C={api:'/wp-json/tc/v1/',ctx:ctx,q:'',dir:{biz:'/directory/',church:'/directory/churches/',mosque:'/directory/mosques/'},events:'/events/',jobs:'/community/jobs/'};
var MI={US:1,GB:1,LR:1,MM:1};
var CUR={US:'usd',GB:'gbp',CA:'cad',AU:'aud',NZ:'nzd',IE:'eur',DE:'eur',FR:'eur',IT:'eur',ES:'eur',NL:'eur',BE:'eur',PT:'eur',AT:'eur',FI:'eur',GR:'eur',LU:'eur',MT:'eur',NG:'ngn',GH:'ghs',KE:'kes',ZA:'zar',EG:'egp',ET:'etb',UG:'ugx',TZ:'tzs',RW:'rwf',MA:'mad',SN:'xof',CI:'xof',CM:'xaf',AE:'aed',CH:'chf',SE:'sek',NO:'nok',DK:'dkk',JP:'jpy',CN:'cny',IN:'inr',SA:'sar',QA:'qar'};
function get(k){try{return localStorage.getItem(k)}catch(e){return null}}
function set(k,v){try{v===null?localStorage.removeItem(k):localStorage.setItem(k,v)}catch(e){}}
function esc(s){return String(s==null?'':s).replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})}
function label(L){if(!L)return'';var r=(L.cc==='US'||L.cc==='CA'||L.cc==='AU')&&L.rc?L.rc:(L.rg&&L.cc!=='GB'&&L.cc!=='IE'?L.rg:L.co);return (L.ci?L.ci+', ':'')+(r||'')||'Your area'}
function short(L){return L?(L.ci||L.rg||L.co||'Your area'):''}
function dist(d,L){if(d==null)return'';if(MI[L.cc]){var m=d*0.621371;return (m<10?m.toFixed(1):Math.round(m))+' mi'}return (d<10?d.toFixed(1):Math.round(d))+' km'}
function loc(){var L=null;try{L=JSON.parse(get('tcgeo')||'null')}catch(e){}return L}
function off(){return !!get('tcgeo_off')}
function fetchJ(u){return fetch(u,{credentials:'same-origin'}).then(function(r){return r.json()})}
function resolve(){var L=loc();if(L&&L.la&&(L.src!=='ip'||Date.now()-(L.t||0)<7*864e5))return Promise.resolve(L);return fetchJ(C.api+'geo/').then(function(j){if(j&&j.ok&&j.loc){j.loc.t=Date.now();set('tcgeo',JSON.stringify(j.loc));return j.loc}return L}).catch(function(){return L})}
function save(L,src){L.src=src;L.t=Date.now();set('tcgeo',JSON.stringify(L));set('tcgeo_off',null);try{Object.keys(sessionStorage).forEach(function(k){if(k.indexOf('tcgeo_all_')===0)sessionStorage.removeItem(k)})}catch(e){}reapply()}
function reapply(){var u=new URL(location.href);if(C.ctx==='dir'){['near','tcnear','tcall','page'].forEach(function(k){u.searchParams.delete(k)});location.href=u.toString();return}location.reload()}
var pin='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/></svg>';
function chip(L){window.tcgeoLabel=off()||!L?'Set your location':label(L);window.dispatchEvent(new Event('tcgeo:label'))}
function picker(){var L=loc();var w=document.createElement('div');w.className='tcgeo-pop';w.innerHTML='<div class="tcgeo-box" role="dialog" aria-modal="true" aria-labelledby="tcgeo-t"><button class="tcgeo-x" aria-label="Close">&times;</button><h3 id="tcgeo-t">Your location</h3><p>'+(L&&!off()?'Showing what is near <b>'+esc(label(L))+'</b>. ':'')+'Pick a city to see businesses, churches, mosques, events and jobs near you.</p><input type="search" placeholder="Type a city, e.g. Houston or London" aria-label="City"><ul class="tcgeo-sug" role="listbox"></ul><div class="tcgeo-acts"><button type="button" class="p" data-a="gps">Use my exact location</button><button type="button" data-a="off">Show everything</button></div></div>';
document.body.appendChild(w);var inp=w.querySelector('input'),ul=w.querySelector('.tcgeo-sug'),t=null;inp.focus();
function close(){w.remove()}w.addEventListener('click',function(e){if(e.target===w||e.target.classList.contains('tcgeo-x'))close()});document.addEventListener('keydown',function k(e){if(e.key==='Escape'){close();document.removeEventListener('keydown',k)}});
inp.addEventListener('input',function(){clearTimeout(t);var q=inp.value.trim();if(q.length<2){ul.innerHTML='';return}t=setTimeout(function(){fetchJ(C.api+'geo/find/?q='+encodeURIComponent(q)).then(function(r){ul.innerHTML='';(r||[]).forEach(function(g){var li=document.createElement('li');li.tabIndex=0;li.setAttribute('role','option');li.textContent=[g.ci,g.rg,g.co].filter(Boolean).join(', ');function pick(){g.cur=CUR[g.cc]||'';save(g,'manual')}li.addEventListener('click',pick);li.addEventListener('keydown',function(e){if(e.key==='Enter')pick()});ul.appendChild(li)});if(!ul.children.length)ul.innerHTML='<li aria-disabled="true">No matching city found</li>'})},300)});
w.querySelector('[data-a="gps"]').addEventListener('click',function(){var b=this;if(!navigator.geolocation){b.textContent='Not available in this browser';return}b.textContent='Finding you…';navigator.geolocation.getCurrentPosition(function(p){fetchJ(C.api+'geo/?lat='+p.coords.latitude+'&lon='+p.coords.longitude).then(function(j){if(j&&j.loc){j.loc.cur=CUR[j.loc.cc]||'';save(j.loc,'gps')}})},function(){b.textContent='Location permission was not given'},{timeout:10000,maximumAge:600000})});
w.querySelector('[data-a="off"]').addEventListener('click',function(){set('tcgeo_off','1');reapply()})}
window.tcgeoPicker=picker;
function card(x,L){return '<a class="tcgeo-c" href="'+esc(x.u)+'"><i'+(x.img?' style="background-image:url(\''+esc(x.img)+'\')"':' class="n"')+'></i><div><b>'+esc(x.t)+'</b>'+(x.m?'<small>'+esc(x.m)+'</small>':'')+((x.ci||x.d!=null)?'<small class="l">'+pin+'<span>'+esc([x.ci,x.d!=null?dist(x.d,L):''].filter(Boolean).join(' · '))+'</span></small>':'')+'</div></a>'}
var NAMES={biz:'Businesses',church:'Churches',mosque:'Mosques',events:'Events',jobs:'Jobs'};
function near(L,q){return fetchJ(C.api+'near/?lat='+L.la+'&lon='+L.lo+'&cc='+encodeURIComponent(L.cc||'')+'&rg='+encodeURIComponent(L.rg||'')+'&rc='+encodeURIComponent(L.rc||'')+'&ci='+encodeURIComponent(L.ci||'')+(q?'&q='+encodeURIComponent(q):''))}
function nearLink(k,L){var p=(+L.la).toFixed(2)+','+(+L.lo).toFixed(2);if(k==='biz'||k==='church'||k==='mosque')return C.dir[k]+'?near='+p+'&tcnear=1';if(k==='events')return C.events+(L.ci?'?city='+encodeURIComponent(L.ci):'');return C.jobs+'?search_location='+encodeURIComponent(L.ci||L.rg||'')}
function section(L,R,kinds,title,after){var have=kinds.filter(function(k){return R[k]&&R[k].length});if(!have.length||!after)return;var s=document.createElement('section');s.className='tcgeo-sec';s.innerHTML='<div class="tcgeo-wrap"><div class="tcgeo-h"><h2>'+title+' <span>'+esc(short(L))+'</span></h2><button type="button">Change location</button></div>'+(have.length>1?'<div class="tcgeo-tabs" role="tablist">'+have.map(function(k,i){return '<button type="button" role="tab" data-k="'+k+'"'+(i?'':' class="on"')+'>'+NAMES[k]+(R.n&&R.n[k]?'<b>'+R.n[k]+'</b>':'')+'</button>'}).join('')+'</div>':'')+'<div class="tcgeo-g"></div><p class="tcgeo-more"></p></div>';
after.parentNode.insertBefore(s,after.nextSibling);s.querySelector('.tcgeo-h button').addEventListener('click',picker);
function show(k){s.querySelector('.tcgeo-g').innerHTML=R[k].slice(0,8).map(function(x){return card(x,L)}).join('');s.querySelector('.tcgeo-more').innerHTML='<a href="'+esc(nearLink(k,L))+'">See all '+NAMES[k].toLowerCase()+' near '+esc(short(L))+' &rarr;</a>';[].forEach.call(s.querySelectorAll('.tcgeo-tabs button'),function(b){b.classList.toggle('on',b.dataset.k===k)})}
[].forEach.call(s.querySelectorAll('.tcgeo-tabs button'),function(b){b.addEventListener('click',function(){show(b.dataset.k)})});show(have[0])}
function fx(L){var cur=(L.cur||CUR[L.cc]||'').toLowerCase();if(!cur)return;[].forEach.call(document.querySelectorAll('select[data-fx="b"], select.fx-from, #fx-from'),function(s){if(s.dataset.tcgeo)return;s.dataset.tcgeo=1;var o=s.querySelector('option[value="'+cur+'"]');if(o&&s.value!==cur&&!new URL(location.href).searchParams.get('from')){s.value=cur;s.dispatchEvent(new Event('change',{bubbles:true}));s.dispatchEvent(new Event('input',{bubbles:true}))}});[].forEach.call(document.querySelectorAll('select.fx-pairsel'),function(s){if(s.dataset.tcgeo)return;s.dataset.tcgeo=1;var q=(s.value.split('-')[1]||'ngn'),o=s.querySelector('option[value="'+cur+'-'+q+'"]');if(o&&s.value!==o.value){s.value=o.value;s.dispatchEvent(new Event('change',{bubbles:true}))}})}
function run(L){chip(L);if(!L||!L.la||off())return;fx(L);
if(C.ctx==='dir'){if(window.tcgeoDirWait&&!new URL(location.href).searchParams.get('tcall')){var u=new URL(location.href);u.searchParams.set('near',(+L.la).toFixed(2)+','+(+L.lo).toFixed(2));u.searchParams.set('tcnear','1');location.replace(u.toString()+(location.hash||''))}return}
if(C.ctx==='other')return;
near(L,C.q).then(function(R){if(!R||R.code)return;
if(C.ctx==='home'){section(L,R,['events','biz','church','mosque','jobs'],'Near you in',document.querySelector('.tchp-dash')||document.querySelector('.tchp-hx'))}
else if(C.ctx==='events'){section(L,R,['events'],'Happening near',document.querySelector('main .lead')||document.querySelector('main h1'))}
else if(C.ctx==='jobs'){section(L,R,['jobs'],'Jobs near',document.querySelector('.jobs-hero'))}
else if(C.ctx==='article'){var side=document.querySelector('.tcar-side');if(!side)return;var items=[['biz','African businesses'],['church','churches'],['mosque','mosques'],['events','upcoming events']].filter(function(a){return R.n&&R.n[a[0]]});if(!items.length)return;var b=document.createElement('div');b.className='tcgeo-side';b.innerHTML='<div class="tcgeo-wrap"><h3>Around '+esc(short(L))+'</h3><ul>'+items.map(function(a){return '<li><a href="'+esc(nearLink(a[0],L))+'">'+R.n[a[0]]+' '+a[1]+'</a> near you</li>'}).join('')+'</ul></div>';side.insertBefore(b,side.firstChild)}
}).catch(function(){})}
function go(){resolve().then(run)}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',go);else go();
})();`;

export function GeoAware() {
  return (
    <>
      <GeoChip />
      <style dangerouslySetInnerHTML={{ __html: CSS }} />
      <script dangerouslySetInnerHTML={{ __html: DIR_JS }} />
      <script dangerouslySetInnerHTML={{ __html: JS }} />
    </>
  );
}
