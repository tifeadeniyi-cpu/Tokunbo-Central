// Ported verbatim from WordPress snippets 224 (profile links & featured) and 226 (profile settings centre).
export const TCML_CSS = String.raw`.tcwr-i{width:18px;height:18px;flex:none;display:inline-block;vertical-align:middle}
.tcml-hl{margin:6px 0 0!important;font-size:14.5px;font-weight:600;color:#2e6b4b}
.tcwr-soc.tcml-soc{display:flex;flex-wrap:wrap;gap:6px;margin:10px 0 4px}
.tcwr-soc.tcml-soc a{width:34px;height:34px;border-radius:50%;display:grid;place-items:center;background:#f3f0e8;color:#1f4d36!important;text-decoration:none!important;transition:.15s}
.tcwr-soc.tcml-soc a:hover{background:#1f4d36;color:#fff!important}
.tcwr-soc.tcml-soc a .tcwr-i{width:16px;height:16px}
.tcpf-act .tcpf-btn .tcwr-i{width:16px;height:16px;margin-right:4px}
.tcml-feat .tcml-fh{display:flex;justify-content:space-between;align-items:center;margin-bottom:12px}
body .tcml-feat .tcml-fh h2{margin:0!important}
.tcml-lnk{background:none;border:0;color:#7a1a31;font:700 13px Montserrat,system-ui,sans-serif;cursor:pointer}
.tcml-mg{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:14px}
.tcwr-med{margin:0;background:#fff;border:1px solid #ebe7dd;border-radius:16px;overflow:hidden}
.tcwr-med .fr iframe{display:block;width:100%!important;max-width:100%;border:0}
.tcwr-med.emb .fr iframe[src*="youtube"],.tcwr-med.emb .fr iframe[src*="vimeo"]{aspect-ratio:16/9;height:auto!important}
.tcwr-med .fr blockquote{margin:10px!important}
.tcwr-med figcaption{padding:10px 14px;font-size:13.5px;font-weight:700;color:#1d2a22}
.tcwr-med .lk{display:flex;align-items:center;gap:12px;padding:16px;text-decoration:none!important;color:#1d2a22!important}
.tcwr-med .lk .tcwr-i{width:42px;height:42px;padding:10px;border-radius:12px;background:#f7e9ec;color:#7a1a31}
.tcwr-med .lk b{display:block;font-size:14.5px}.tcwr-med .lk small{color:#6b7368;font-size:12px}
.tcml-cta{display:flex;align-items:center;gap:14px;border:1.5px dashed #d6cfbe!important;background:#faf8f3!important}
.tcml-cta .ic{width:46px;height:46px;border-radius:14px;background:#f7e9ec;color:#7a1a31;display:grid;place-items:center;flex:none}
.tcml-cta div{flex:1;min-width:0}.tcml-cta b{font-size:15px;color:#1d2a22}.tcml-cta p{margin:3px 0 0!important;font-size:13px;color:#6b7368}
.tcml-modal{position:fixed;inset:0;z-index:100000;display:flex;align-items:center;justify-content:center;padding:16px;font-family:Montserrat,system-ui,sans-serif}
.tcml-modal[hidden]{display:none!important}
.tcml-bk{position:absolute;inset:0;background:rgba(20,28,23,.55)}
.tcml-box{position:relative;background:#fff;border-radius:20px;width:100%;max-width:820px;max-height:calc(100vh - 32px);display:flex;flex-direction:column;box-shadow:0 30px 70px rgba(0,0,0,.3)}
.tcml-h{display:flex;justify-content:space-between;gap:12px;padding:20px 22px 12px;border-bottom:1px solid #ebe7dd}
body .tcml-h h2{font:700 20px/1.2 Georgia,serif!important;margin:0!important;color:#1d2a22!important}
.tcml-h p{margin:4px 0 0!important;font-size:13px;color:#6b7368}
.tcml-x{width:34px;height:34px;border-radius:50%;border:0;background:#f3f0e8;color:#1d2a22;font-size:22px;line-height:1;cursor:pointer;flex:none}
.tcml-b{padding:16px 22px;overflow:auto}
body .tcml-b h3{font:700 15px/1.3 Montserrat,system-ui,sans-serif!important;margin:18px 0 4px!important;color:#1d2a22!important}
.tcml-hint{font-size:12.5px;color:#6b7368;margin:0 0 10px!important;line-height:1.45}
.tcml-box label{display:flex;flex-direction:column;gap:5px;font-size:12.5px;font-weight:700;color:#1d2a22;margin:0 0 12px}
.tcml-box input,.tcml-box textarea{width:100%;padding:10px 12px;border:1px solid #ddd6c6;border-radius:10px;font:500 14px Montserrat,system-ui,sans-serif;color:#1d2a22;background:#fff;box-shadow:none;height:auto;margin:0}
.tcml-box input:focus,.tcml-box textarea:focus{outline:2px solid #b9d3c2;border-color:#2e6b4b}
.tcml-two{display:grid;grid-template-columns:1fr 1.4fr;gap:12px}
.tcml-mr{display:grid;grid-template-columns:26px minmax(0,1.4fr) minmax(0,1fr);gap:8px;align-items:center;margin-bottom:8px}
.tcml-mr span{width:26px;height:26px;border-radius:50%;background:#e4efe7;color:#1f4d36;display:grid;place-items:center;font-weight:800;font-size:12px}
.tcml-sg{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px 14px}
.tcml-box .tcml-sf{display:grid;grid-template-columns:32px minmax(0,1fr);grid-template-rows:auto auto;column-gap:10px;row-gap:3px;align-items:center;margin:0}
.tcml-sf .i{grid-row:span 2;width:32px;height:32px;border-radius:9px;background:#faf8f3;border:1px solid #ebe7dd;color:#1f4d36;display:grid;place-items:center}
.tcml-sf .l{font-size:11.5px}
.tcml-box .tcml-sf input{padding:7px 10px;font-size:13px}
.tcml-f{display:flex;align-items:center;gap:10px;padding:14px 22px;border-top:1px solid #ebe7dd}
.tcml-msg{flex:1;margin:0!important;font-size:13px;font-weight:600;color:#2e6b4b}.tcml-msg.er{color:#b42318}
.tcml-btn{padding:11px 20px;border-radius:999px;border:1.5px solid transparent;background:#7a1a31;color:#fff;font:700 14px Montserrat,system-ui,sans-serif;cursor:pointer}
.tcml-btn.gh{background:#fff;color:#1d2a22;border-color:#ebe7dd}
.tcml-btn[disabled]{opacity:.6}
html.tcml-lock{overflow:hidden}
@media (max-width:640px){.tcml-two,.tcml-sg{grid-template-columns:1fr}.tcml-mr{grid-template-columns:26px 1fr}.tcml-mr input:last-child{grid-column:2}.tcml-cta{flex-wrap:wrap}.tcml-box{max-height:calc(100vh - 16px)}.tcml-modal{padding:8px}}`;
export const TCPS_CSS = String.raw`.tcps{position:fixed;inset:0;z-index:100001;display:flex;align-items:center;justify-content:center;padding:16px;font-family:Montserrat,system-ui,sans-serif;color:#1d2a22}
.tcps[hidden],.tcps [hidden]{display:none!important}
.tcps *{box-sizing:border-box}
.tcps-bk{position:absolute;inset:0;background:rgba(20,28,23,.58)}
.tcps-box{position:relative;background:#fff;border-radius:20px;width:100%;max-width:760px;max-height:calc(100vh - 32px);display:flex;flex-direction:column;box-shadow:0 30px 70px rgba(0,0,0,.3);overflow:hidden}
.tcps-h{display:flex;justify-content:space-between;gap:12px;padding:18px 22px 10px}
body .tcps-h h2{font:700 22px/1.2 Georgia,serif!important;margin:0!important;color:#1d2a22!important}
.tcps-h p{margin:3px 0 0!important;font-size:13px;color:#6b7368}.tcps-h a{color:#7a1a31;font-weight:700}
.tcps-x{width:36px;height:36px;border-radius:50%;border:0;background:#f3f0e8;color:#1d2a22;font-size:22px;line-height:1;cursor:pointer;flex:none}
.tcps-tabs{display:flex;gap:4px;padding:0 22px;border-bottom:1px solid #ebe7dd}
.tcps-tabs button{border:0;background:none;padding:11px 14px;font:700 14px Montserrat,system-ui,sans-serif;color:#6b7368;border-bottom:3px solid transparent;cursor:pointer;margin-bottom:-1px}
.tcps-tabs button[aria-selected=true]{color:#7a1a31;border-bottom-color:#7a1a31}
.tcps-pane{padding:16px 22px 0;overflow:auto;display:flex;flex-direction:column;min-height:0;flex:1}
.tcps label{display:flex;flex-direction:column;gap:5px;font-size:12.5px;font-weight:700;margin:0 0 12px;color:#1d2a22}
.tcps label small{font-weight:500;color:#6b7368}
.tcps input:not([type=checkbox]):not([type=file]),.tcps textarea{width:100%;padding:10px 12px;border:1px solid #ddd6c6;border-radius:10px;font:500 14px Montserrat,system-ui,sans-serif;color:#1d2a22;background:#fff;box-shadow:none;height:auto;margin:0}
.tcps input:focus,.tcps textarea:focus{outline:2px solid #b9d3c2;border-color:#2e6b4b}
.tcps-g2{display:grid;grid-template-columns:1fr 1fr;gap:12px}
.tcps-cov{position:relative;height:130px;border-radius:14px;background:linear-gradient(135deg,#1f4d36,#2e6b4b 60%,#7a1a31) center/cover;margin:0 0 56px;flex:none}
.tcps-cvb,.tcps-cvr{position:absolute!important;top:10px;flex-direction:row!important;align-items:center;gap:6px!important;background:rgba(255,255,255,.92);padding:7px 12px;border-radius:999px;font-size:12.5px!important;cursor:pointer;margin:0!important}
.tcps-cvb{right:10px}.tcps-cvr{right:132px}
.tcps-cvb input,.tcps-avb input{position:absolute;opacity:0;width:1px;height:1px}
.tcps-av{position:absolute;left:18px;bottom:-46px}
.tcps-av img{width:96px;height:96px;border-radius:50%;object-fit:cover;border:4px solid #fff;box-shadow:0 4px 14px rgba(0,0,0,.15);background:#f3f0e8}
.tcps-avb{position:absolute!important;right:0;bottom:4px;width:32px;height:32px;border-radius:50%;background:#7a1a31;color:#fff;display:grid!important;place-items:center;cursor:pointer;margin:0!important;border:2px solid #fff}
.tcps .sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)}
body .tcps h3{font:700 15px/1.3 Montserrat,system-ui,sans-serif!important;margin:4px 0 4px!important;color:#1d2a22!important}
.tcps-hint{font-size:12.5px;color:#6b7368;margin:0 0 10px!important;line-height:1.45}.tcps-hint a{color:#7a1a31;font-weight:700}
.tcps-mr{display:grid;grid-template-columns:26px minmax(0,1.4fr) minmax(0,1fr);gap:8px;align-items:center;margin-bottom:8px}
.tcps-mr span{width:26px;height:26px;border-radius:50%;background:#e4efe7;color:#1f4d36;display:grid;place-items:center;font-weight:800;font-size:12px}
.tcps-sg{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px 14px;margin-bottom:12px}
.tcps .tcps-sf{display:grid;grid-template-columns:32px minmax(0,1fr);column-gap:10px;row-gap:3px;align-items:center;margin:0}
.tcps-sf .i{grid-row:1/3;width:32px;height:32px;border-radius:9px;background:#faf8f3;border:1px solid #ebe7dd;color:#1f4d36;display:grid;place-items:center}
.tcps-sf .i svg{width:16px;height:16px}
.tcps-sf .l{font-size:11.5px;grid-column:2}
.tcps-sf input{grid-column:2;padding:7px 10px!important;font-size:13px!important}
.tcps-sf .tcw-hint{grid-column:2;font-size:11px;font-weight:500;color:#6b7368}
.tcps-f{position:sticky;bottom:0;display:flex;align-items:center;gap:10px;padding:12px 0 16px;margin-top:auto;background:#fff;border-top:1px solid #ebe7dd}
.tcps-msg{flex:1;margin:0!important;font-size:13px;font-weight:600;color:#2e6b4b}.tcps-msg.er{color:#b42318}
.tcps-btn{padding:11px 20px;border-radius:999px;border:1.5px solid transparent;background:#7a1a31;color:#fff;font:700 14px Montserrat,system-ui,sans-serif;cursor:pointer;white-space:nowrap}
.tcps-btn.gh{background:#fff;color:#1d2a22;border-color:#ebe7dd}.tcps-btn[disabled]{opacity:.6;cursor:wait}
html.tcps-lock{overflow:hidden}
.tcml-sf .tcw-hint,.tcwu-pf .sf .tcw-hint{grid-column:2;font-size:11px;font-weight:500;color:#6b7368}
@media (max-width:640px){.tcps{padding:0;align-items:flex-end}.tcps-box{max-height:94vh;border-radius:20px 20px 0 0}.tcps-g2,.tcps-sg{grid-template-columns:1fr}.tcps-mr{grid-template-columns:26px 1fr}.tcps-mr input:last-child{grid-column:2}.tcps-tabs{overflow-x:auto}.tcps-tabs button{white-space:nowrap;padding:11px 10px}.tcps-cvr{right:auto;left:10px}}
#tcpcb .chips span,#tcpcb .ring,#tcpcb .tx strong{cursor:pointer}
#tcpcb .chips span{transition:.15s}
#tcpcb .chips span:hover,#tcpcb .chips span:focus-visible{background:#1f4a33!important;color:#fff!important;border-color:#1f4a33!important;outline:none}`;
export const TCPS_JS = String.raw`(function(){
var M=document.getElementById('tcps');if(!M)return;var last=null,changed=false;
var A='/wp-json/tc/v1/profile/',N='',ME=M.getAttribute('data-me')||'',MID=M.getAttribute('data-mid')||'';
function tab(t){M.querySelectorAll('.tcps-tabs button').forEach(function(b){b.setAttribute('aria-selected',b.getAttribute('data-t')===t?'true':'false');});M.querySelectorAll('.tcps-pane').forEach(function(p){p.hidden=p.getAttribute('data-p')!==t;});}
function open(t){last=document.activeElement;tab(t||'profile');M.hidden=false;document.documentElement.classList.add('tcps-lock');var i=M.querySelector('.tcps-pane:not([hidden]) input:not([type=file]):not([type=checkbox])');if(i)setTimeout(function(){i.focus();},30);}
function close(){M.hidden=true;document.documentElement.classList.remove('tcps-lock');if(changed){location.reload();return;}if(last&&last.focus)last.focus();}
window.tcpsOpen=open;
var ACC=new RegExp('/participant/('+ME.replace(/[.*+?^$(){}|[\]\\]/g,'\\$&')+'|'+MID+')/account/?$');
document.addEventListener('click',function(e){
 if(e.target.closest('#tcps [data-tcps-x]')){e.preventDefault();close();return;}
 var o=e.target.closest('[data-tcps],[data-tcml-open]');
 if(o&&!o.closest('#tcps')){e.preventDefault();e.stopImmediatePropagation();open(o.getAttribute('data-tcps')||(o.hasAttribute('data-tcml-open')?'links':'profile'));return;}
 var a=e.target.closest('a[href]');if(!a||a.closest('#tcps')||a.closest('[data-tcfp]')||a.closest('#tcpcb'))return;
 var h=a.getAttribute('href')||'';try{var u=new URL(h,location.href);if(u.origin===location.origin&&ACC.test(u.pathname)){e.preventDefault();e.stopImmediatePropagation();var tx=(a.textContent||'').toLowerCase();open(/link|social/.test(tx)?'links':'profile');}}catch(_){}
},true);
document.addEventListener('keydown',function(e){if(e.key==='Escape'&&!M.hidden)close();});
M.querySelectorAll('.tcps-tabs button').forEach(function(b){b.addEventListener('click',function(){tab(b.getAttribute('data-t'));});});
function prev(inp,fn){inp.addEventListener('change',function(){var f=inp.files[0];if(!f)return;var r=new FileReader();r.onload=function(){fn(r.result);};r.readAsDataURL(f);});}
prev(M.querySelector('[name=photo]'),function(s){M.querySelector('.tcps-av img').src=s;});
prev(M.querySelector('[name=cover]'),function(s){M.querySelector('.tcps-cov').style.backgroundImage='url('+s+')';});
M.querySelectorAll('form.tcps-pane').forEach(function(F){F.addEventListener('submit',function(e){e.preventDefault();var b=F.querySelector('[type=submit]'),m=F.querySelector('.tcps-msg');b.disabled=true;m.className='tcps-msg';m.textContent='Saving…';
 var fd=new FormData(F);fd.append('action','tcps_save');fd.append('n',N);fd.append('tab',F.getAttribute('data-p'));
 fetch(A,{method:'POST',body:fd,credentials:'same-origin'}).then(function(r){return r.json();}).catch(function(){return {success:false};}).then(function(j){b.disabled=false;
  if(j&&j.success){m.textContent=j.data.msg||'Saved.';changed=true;if(F.getAttribute('data-p')==='account'){F.querySelectorAll('[type=password]').forEach(function(x){x.value='';});}}
  else{m.className='tcps-msg er';m.textContent=(j&&j.data&&j.data.msg)||'Could not save. Please try again.';}});});});
try{var q=new URLSearchParams(location.search).get('settings');if(q){open(q);history.replaceState(null,'',location.pathname+location.hash);}}catch(_){}
})();
(function(){
var B=document.getElementById('tcpcb');if(!B)return;
var MAP={'short bio':'about','bio':'about','occupation':'occupation','location':'location','profile photo':'photo','photo':'photo','website or social link':'url','website':'url','place of origin':'origin_country'};
B.querySelectorAll('.chips span').forEach(function(s){s.setAttribute('role','button');s.setAttribute('tabindex','0');s.setAttribute('title','Add '+s.textContent.trim().toLowerCase());});
function go(field,e){if(e)e.preventDefault();
 if(field==='discussion'){var a=document.querySelector('[data-tcx-open="discussion"]');if(a){a.click();return;}location.href='/community/#start';return;}
 if(typeof window.tcfpOpen==='function'){window.tcfpOpen();var n=0,t=setInterval(function(){var D=document.getElementById('tcfp'),el=D&&field?D.querySelector('[name="'+field+'"]'):null;if(el||++n>40){clearInterval(t);if(el){el.scrollIntoView({block:'center'});setTimeout(function(){el.focus();if(el.type==='file')el.click();},120);}}},100);}
 else if(typeof window.tcpsOpen==='function'){window.tcpsOpen('profile');}
}
B.addEventListener('click',function(e){var s=e.target.closest('.chips span');if(s){var k=s.textContent.trim().toLowerCase();go(/discussion/.test(k)?'discussion':(MAP[k]||''),e);return;}if(e.target.closest('.ring,.tx strong'))go('',e);});
B.addEventListener('keydown',function(e){var s=e.target.closest('.chips span');if(s&&(e.key==='Enter'||e.key===' ')){e.preventDefault();s.click();}});
})();`;
