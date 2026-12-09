// Profile completion banner (WordPress snippet 165) and the "Finish my profile" pop-up (218), copied verbatim.
export const TCPCB_CSS = String.raw`#tcpcb{--g:#1f4a33;--gd:#c9a14a;--ln:#e7dfcf;font:400 15px/1.45 Arial,Helvetica,sans-serif;color:#1f2a22;position:relative;z-index:4}
#tcpcb *{box-sizing:border-box}
#tcpcb[hidden]{display:none!important}
#tcpcb .in{max-width:1240px;margin:0 auto;display:flex;align-items:center;gap:16px;padding:12px 20px}
#tcpcb.big{background:#fbf8f0;border-bottom:1px solid var(--ln)}
#tcpcb .ring{flex:none;position:relative;width:48px;height:48px}
#tcpcb .ring svg{width:48px;height:48px;display:block}
#tcpcb .ring b{position:absolute;inset:0;display:grid;place-items:center;font:700 12px Arial,sans-serif;color:var(--g)}
#tcpcb .tx{flex:1;min-width:0}
#tcpcb .tx strong{display:block;font:700 16px/1.25 'Playfair Display',Georgia,serif;margin-bottom:4px}
#tcpcb .chips{display:flex;flex-wrap:wrap;gap:6px}
#tcpcb .chips span{padding:2px 9px;border-radius:999px;background:#fff;border:1px solid var(--ln);font-size:12.5px;color:#4b524d}
#tcpcb .acts{flex:none;display:flex;gap:8px;align-items:center}
#tcpcb a.go{display:inline-block;padding:9px 16px;border-radius:10px;background:var(--g);color:#fff!important;font-weight:700;font-size:14px;text-decoration:none!important;white-space:nowrap}
#tcpcb button.x{background:none;border:0;color:#6b716c;font-size:22px;line-height:1;cursor:pointer;padding:0 4px}
#tcpcb.slim{background:#fff;border-bottom:1px solid var(--ln)}
#tcpcb.slim .in{padding:7px 20px;gap:10px;font-size:14px}
#tcpcb.slim .bar{flex:none;width:80px;height:6px;border-radius:9px;background:#e6ebe5;overflow:hidden}
#tcpcb.slim .bar i{display:block;height:100%;background:var(--g)}
#tcpcb.slim a.go{padding:5px 12px;font-size:13px;background:#fff;color:var(--g)!important;border:1px solid var(--g)}
@media(max-width:980px){#tcpcb .in{flex-wrap:wrap;padding:12px 16px;gap:10px}#tcpcb.big .tx{flex:1 1 calc(100% - 70px)}#tcpcb.big .acts{width:100%}#tcpcb.big a.go{flex:1;text-align:center}#tcpcb.slim .tx{flex:1 1 calc(100% - 100px)}}`;

export const TCFP_CSS = String.raw`#tcfp{border:0;padding:0;border-radius:20px;width:min(920px,calc(100% - 24px));max-height:calc(100vh - 32px);background:#fffdf8;color:#1f2a22;box-shadow:0 30px 80px rgba(0,0,0,.35);font:400 15px/1.45 Arial,Helvetica,sans-serif}
#tcfp::backdrop{background:rgba(15,25,15,.6)}
#tcfp *{box-sizing:border-box}
#tcfp .w{display:grid;grid-template-columns:minmax(0,1.35fr) minmax(0,1fr)}
#tcfp .l{padding:26px 26px 22px;position:relative}
#tcfp .r{padding:26px 22px 22px;background:#f4f1e6;border-left:1px solid #e9e1cc;border-radius:0 20px 20px 0}
#tcfp .x{position:absolute;right:12px;top:8px;border:0;background:none;font-size:28px;line-height:1;color:#6b716c;cursor:pointer;padding:4px 8px;z-index:2}
#tcfp .hd{display:flex;align-items:center;gap:14px;margin:0 0 16px}
#tcfp .ring{flex:none;position:relative;width:58px;height:58px}#tcfp .ring svg{width:58px;height:58px;display:block}
#tcfp .ring b{position:absolute;inset:0;display:grid;place-items:center;font:700 14px Arial,sans-serif;color:#1f4a33}
#tcfp h2{font:700 24px/1.15 Georgia,'Playfair Display',serif!important;margin:0 0 3px!important;color:#22301C!important}
#tcfp .sub{margin:0;color:#5b665e;font-size:14px}
#tcfp .fld{display:grid;gap:6px;margin:0 0 14px}
#tcfp .fld>span{font-weight:700;font-size:14px;display:flex;justify-content:space-between;gap:8px}
#tcfp .fld>span em{font-style:normal;font-weight:400;color:#7a827c;font-size:12.5px}
#tcfp input[type=text],#tcfp input[type=url],#tcfp textarea{width:100%;border:1px solid #ddd6c6!important;border-radius:10px!important;padding:11px 12px!important;font:400 15px Arial,sans-serif!important;background:#fff!important;color:#1f2a22!important;box-shadow:none!important}
#tcfp textarea{min-height:92px;resize:vertical}
#tcfp input:focus,#tcfp textarea:focus{outline:2px solid #c9a14a;outline-offset:1px}
#tcfp .ph{display:flex;align-items:center;gap:14px}
#tcfp .ph img{width:64px;height:64px;border-radius:50%;object-fit:cover;border:2px solid #e9e1cc;background:#f4f1ea}
#tcfp .ph label{display:inline-flex;align-items:center;gap:6px;padding:9px 14px;border:1px solid #1f4a33;border-radius:10px;color:#1f4a33;font-weight:700;font-size:14px;cursor:pointer;background:#fff}
#tcfp .ph input{position:absolute;opacity:0;width:1px;height:1px}
#tcfp .done{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 16px}
#tcfp .done span{display:inline-flex;align-items:center;gap:5px;padding:3px 10px;border-radius:999px;background:#e8f1ea;color:#1f4a33;font-size:12.5px;font-weight:700}
#tcfp .disc{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:12px 14px;border:1px dashed #d8cfb9;border-radius:12px;margin:0 0 16px;background:#fff}
#tcfp .disc p{margin:0;font-size:14px}#tcfp .disc b{display:block}
#tcfp .disc a{flex:none;padding:8px 13px;border-radius:9px;background:#fff;border:1px solid #1f4a33;color:#1f4a33!important;font-weight:700;font-size:13.5px;text-decoration:none!important;white-space:nowrap}
#tcfp .act{display:flex;align-items:center;gap:12px;flex-wrap:wrap}
#tcfp .save{min-height:46px;padding:0 22px;border:0!important;border-radius:11px!important;background:#1f4a33!important;color:#fff!important;font:700 15px Arial,sans-serif!important;cursor:pointer}
#tcfp .save[disabled]{opacity:.6;cursor:wait}
#tcfp .later{border:0;background:none;color:#5b665e;text-decoration:underline;cursor:pointer;font-size:14px}
#tcfp .msg{margin:12px 0 0;font-weight:700;font-size:14px}#tcfp .msg.ok{color:#1f4a33}#tcfp .msg.err{color:#7a1a31}
#tcfp .r h3{font:700 19px Georgia,serif!important;margin:0 0 12px!important;color:#22301C!important}
#tcfp .st{display:flex;align-items:center;gap:12px;padding:12px;border-radius:14px;background:#fff;border:1px solid #e9e1cc;margin:0 0 14px}
#tcfp .st b{display:block;font-size:15px}#tcfp .st small{display:block;color:#5b665e;font-size:12.5px;line-height:1.4}
#tcfp .bar{height:7px;border-radius:9px;background:#e6ebe5;overflow:hidden;margin-top:6px}#tcfp .bar i{display:block;height:100%;background:linear-gradient(90deg,#1f4a33,#c9a14a)}
#tcfp .rl{list-style:none;margin:0 0 14px;padding:0;display:grid;gap:8px}
#tcfp .rl li{display:grid;grid-template-columns:28px 1fr auto;gap:10px;align-items:center;padding:10px 12px;border-radius:12px;background:#fff;border:1px solid #e9e1cc;margin:0}
#tcfp .rl li i{width:26px;height:26px;border-radius:50%;display:grid;place-items:center;font-style:normal;font-weight:700;font-size:14px;background:#f1ece0;color:#9a7a2e}
#tcfp .rl li.y i{background:#1f4a33;color:#fff}
#tcfp .rl li p{margin:0;font-size:13.5px;line-height:1.35}#tcfp .rl li p small{display:block;color:#6b716c;font-size:12px}
#tcfp .rl li .t{font-weight:700;font-size:13px;color:#7a5414;white-space:nowrap;background:#fbf0d4;border-radius:999px;padding:3px 9px}
#tcfp .rl li.y .t{background:#e8f1ea;color:#1f4a33}
#tcfp .tot{display:flex;justify-content:space-between;align-items:center;padding:12px 14px;border-radius:12px;background:#22301C;color:#fff;font-size:14px}
#tcfp .tot b{font-size:20px;color:#f1d27a}
#tcfp .r a.more{display:inline-block;margin-top:12px;color:#7a1a31!important;font-weight:700;font-size:14px}
#tcfp .ld{padding:60px;text-align:center;color:#5b665e}
@media(max-width:760px){#tcfp .w{grid-template-columns:1fr}#tcfp .r{border-left:0;border-top:1px solid #e9e1cc;border-radius:0 0 20px 20px}#tcfp .l{padding:22px 18px 18px}#tcfp .r{padding:20px 18px}}`;

export const TCFP_JS = String.raw`(function(){
var API='/wp-json/tc/v1/fp/',N='1';
var D=document.getElementById('tcfp');if(!D||!D.showModal)return;var S=null,changed=false;
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
function ring(p){return '<div class="ring" aria-hidden="true"><svg viewBox="0 0 36 36"><circle cx="18" cy="18" r="15.9" fill="none" stroke="#e6ebe5" stroke-width="3.4"/><circle cx="18" cy="18" r="15.9" fill="none" stroke="#1f4a33" stroke-width="3.4" stroke-linecap="round" stroke-dasharray="'+p+' 100" transform="rotate(-90 18 18)"/></svg><b>'+p+'%</b></div>'}
var F={'Profile photo':'photo','Short bio':'about','Occupation':'occupation','Location':'location','Website or social link':'url','First discussion':'disc'};
function render(msg,ok){
 var s=S,c=s.chk,todo=[],done=[];for(var k in c){(c[k]?done:todo).push(k)}
 var h='<div class="w"><div class="l"><button type="button" class="x" data-x aria-label="Close">×</button><div class="hd">'+ring(s.pct)+'<div><h2 id="tcfp-h">'+(s.pct>=100?'Your profile is complete':'Finish your profile')+'</h2><p class="sub">'+(s.pct>=100?'Thank you, '+esc(s.name)+'. Members can now get to know you.':'Add what is missing so members can get to know you, '+esc(s.name)+'.')+'</p></div></div>';
 if(s.orig&&s.orig.c&&s.orig.t)done.push('Place of origin');
 if(done.length){h+='<div class="done" aria-label="Already done">';done.forEach(function(d){h+='<span>✓ '+esc(d)+'</span>'});h+='</div>'}
 h+='<form novalidate>';
 todo.forEach(function(t){var f=F[t];
  if(f==='photo')h+='<div class="fld"><span>Profile photo</span><div class="ph"><img src="'+esc(s.avatar)+'" alt="" data-prev><label>Choose a photo<input type="file" name="photo" accept="image/jpeg,image/png,image/webp"></label></div></div>';
  if(f==='about')h+='<label class="fld"><span>Short bio <em>A sentence or two</em></span><textarea name="about" maxlength="600" placeholder="e.g. Nigerian nurse in Dallas, mum of two, always happy to help newcomers settle in."></textarea></label>';
  if(f==='occupation')h+='<label class="fld"><span>Occupation</span><input type="text" name="occupation" maxlength="100" placeholder="e.g. Software engineer, nurse, business owner"></label>';
  if(f==='location')h+='<label class="fld"><span>Location <em>City and country</em></span><input type="text" name="location" maxlength="100" data-tcw="skip" autocomplete="off" placeholder="Start typing your city, e.g. Houston"></label>';
  if(f==='url')h+='<label class="fld"><span>Website or social link</span><input type="url" name="url" placeholder="e.g. instagram.com/yourname or yourwebsite.com"></label>';
  if(f==='disc')h+='<div class="disc"><p><b>Start your first discussion</b>Ask a question or share a tip with the community. +'+s.rw.discussion+' tokens.</p><a href="'+esc(s.links.start)+'">Start a discussion</a></div>';
 });
 var og=s.orig||{},ogn=0;if(og.list&&og.list.length&&(!og.c||!og.t)){h+='<div class="fld"><span>Place of origin <em>Shown to signed-in members</em></span><div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">';
  if(!og.c){ogn++;h+='<select name="origin_country" style="width:100%;border:1px solid #ddd6c6;border-radius:10px;padding:11px 12px;font:400 15px Arial,sans-serif;background:#fff"><option value="">Country of origin</option>';og.list.forEach(function(x){h+='<option>'+esc(x)+'</option>'});h+='</select>'}else{h+='<input type="text" value="'+esc(og.c)+'" disabled>'}
  if(!og.t){ogn++;h+='<input type="text" name="origin_town" maxlength="60" placeholder="Town or city of origin">'}else{h+='<input type="text" value="'+esc(og.t)+'" disabled>'}
  h+='</div></div>'}
 var fields=todo.filter(function(t){return F[t]!=='disc'}).length+ogn;
 h+='<div class="act">'+(fields?'<button type="submit" class="save">Save my profile</button>':'')+'<button type="button" class="later" data-x>'+(fields?'Maybe later':'Close')+'</button></div><p class="msg'+(msg?(ok?' ok':' err'):'')+'" role="status">'+(msg||'')+'</p></form></div>';
 h+='<div class="r"><h3>Your rewards</h3>';
 if(s.st){var pr=s.st.next_at?Math.max(3,Math.min(100,Math.round(100*(s.tok.life-s.st.min)/Math.max(1,s.st.next_at-s.st.min)))):100;
  h+='<div class="st">'+(s.st.icon||'')+'<div style="flex:1"><b>'+esc(s.st.name)+'</b><small>'+s.tok.life+' tokens earned'+(s.st.next?' · '+(s.st.next_at-s.tok.life)+' to '+esc(s.st.next):'')+'</small><div class="bar"><i style="width:'+pr+'%"></i></div></div></div>'}
 var pd=s.rw.done,dd=!!c['First discussion'];
 h+='<ul class="rl">';
 h+='<li class="'+(pd?'y':'')+'"><i>'+(pd?'✓':'1')+'</i><p>Complete your profile<small>'+(pd?'Earned':'All '+Object.keys(c).length+' steps, '+todo.length+' to go')+'</small></p><span class="t">+'+s.rw.profile+'</span></li>';
 h+='<li class="'+(dd?'y':'')+'"><i>'+(dd?'✓':'2')+'</i><p>Start your first discussion<small>'+(dd?'Done':'Ask or share in the community')+'</small></p><span class="t">+'+s.rw.discussion+'</span></li>';
 h+='<li><i>3</i><p>Reply to a discussion<small>Every helpful reply</small></p><span class="t">+'+s.rw.reply+'</span></li>';
 h+='</ul><div class="tot"><span>Tokens to spend</span><b>'+s.tok.bal+'</b></div><a class="more" href="'+esc(s.links.rewards)+'">See all ways to earn →</a></div></div>';
 D.innerHTML=h;
 var fi=D.querySelector('input[name=photo]');if(fi)fi.addEventListener('change',function(){var f=fi.files[0];if(f){var im=D.querySelector('[data-prev]');im.src=URL.createObjectURL(f)}});
 var fm=D.querySelector('form');fm.addEventListener('submit',save);
 var first=D.querySelector('form input:not([type=file]),form textarea');if(first&&!msg)setTimeout(function(){first.focus()},50);
}
function load(){D.innerHTML='<div class="ld">Loading your profile…</div>';fetch(API,{credentials:'same-origin',headers:{'X-WP-Nonce':N}}).then(function(r){return r.json()}).then(function(j){if(!j||!j.chk){D.innerHTML='<div class="ld">Sorry, something went wrong. <a href="/my-account/">Edit your profile</a></div>';return}S=j;render()}).catch(function(){D.innerHTML='<div class="ld">Sorry, something went wrong. Please try again.</div>'})}
function save(e){e.preventDefault();var fm=e.target,b=fm.querySelector('.save'),fd=new FormData(fm),any=false;
 fd.forEach(function(v,k){if(k==='photo'?(v&&v.size):String(v).trim())any=true});
 var m=fm.querySelector('.msg');if(!any){m.className='msg err';m.textContent='Add at least one detail to save.';return}
 b.disabled=true;b.textContent='Saving…';
 fetch(API,{method:'POST',credentials:'same-origin',headers:{'X-WP-Nonce':N},body:fd}).then(function(r){return r.json()}).then(function(j){
  if(!j||!j.state){b.disabled=false;b.textContent='Save my profile';m.className='msg err';m.textContent=(j&&j.message)||'Sorry, something went wrong.';return}
  S=j.state;changed=true;var t=j.err&&j.err.length?j.err.join(' '):(j.gained?'Saved! You earned '+j.gained+' tokens.':'Saved!'+(S.pct>=100?'':' Your profile is now '+S.pct+'% complete.'));
  render(t,!(j.err&&j.err.length));
 }).catch(function(){b.disabled=false;b.textContent='Save my profile';m.className='msg err';m.textContent='Sorry, something went wrong. Please try again.'})}
function open(e){if(e)e.preventDefault();changed=false;D.showModal();load()}
D.addEventListener('click',function(e){if(e.target.closest('[data-x]')){D.close();return}if(e.target!==D)return;var r=D.getBoundingClientRect();if(e.clientX&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom))D.close()});
D.addEventListener('close',function(){if(changed)location.reload()});
document.addEventListener('click',function(e){var a=e.target.closest('#tcpcb a.go,[data-tcfp]');if(a)open(e)});
window.tcfpOpen=open;
})();`;

// iCount reminder banner (WordPress snippet 164) and badge (203).
export const TCICB_CSS = String.raw`#tcicb{--g:#1f4a33;--w:#7a1a31;--gd:#c9a14a;font:400 15px/1.45 Arial,Helvetica,sans-serif;position:relative;z-index:5}
#tcicb *{box-sizing:border-box}
#tcicb[hidden]{display:none!important}
#tcicb .in{max-width:1240px;margin:0 auto;display:flex;align-items:center;gap:16px;padding:14px 20px}
#tcicb.big{background:linear-gradient(100deg,#1f4a33 0%,#24563b 60%,#2c6446 100%);color:#fff;border-bottom:3px solid var(--gd)}
#tcicb .ic{flex:none;width:46px;height:46px;border-radius:50%;background:rgba(255,255,255,.12);display:grid;place-items:center}
#tcicb .ic svg{width:24px;height:24px}
#tcicb .tx{flex:1;min-width:0}
#tcicb .tx b{display:block;font:700 17px/1.25 'Playfair Display',Georgia,serif;margin-bottom:2px}
#tcicb .tx span{opacity:.92;font-size:14px}
#tcicb .days{flex:none;text-align:center;padding:6px 12px;border-radius:12px;background:rgba(255,255,255,.1);line-height:1.1}
#tcicb .days strong{display:block;font:700 22px Arial,sans-serif;color:var(--gd)}
#tcicb .days small{font-size:11px;letter-spacing:.04em;text-transform:uppercase;opacity:.85}
#tcicb .acts{flex:none;display:flex;gap:8px;align-items:center;flex-wrap:wrap}
#tcicb a.go{display:inline-block;padding:10px 18px;border-radius:10px;background:var(--gd);color:#1f2a22!important;font-weight:700;text-decoration:none!important;white-space:nowrap}
#tcicb button{background:none;border:0;color:inherit;font:600 13px Arial,sans-serif;text-decoration:underline;cursor:pointer;padding:4px 2px;opacity:.85}
#tcicb .x{font-size:22px;line-height:1;text-decoration:none;opacity:.7;padding:0 4px}
#tcicb.slim{background:#f6f1e4;color:#1f2a22;border-bottom:1px solid #e7dfcf}
#tcicb.slim .in{padding:8px 20px;gap:10px;font-size:14px}
#tcicb.slim a.go{padding:6px 12px;font-size:13px;background:var(--g);color:#fff!important}
@media(max-width:980px){#tcicb .in{flex-wrap:wrap;padding:12px 16px;gap:10px}#tcicb .ic{display:none}#tcicb .tx{flex:1 1 calc(100% - 120px)}#tcicb .acts{width:100%}#tcicb a.go{flex:1;text-align:center}#tcicb.slim .tx{flex-basis:100%}#tcicb.slim a.go{flex:none}}`;

export const TCIR_CSS = String.raw`.tcir-b{display:inline-flex!important;align-items:center;gap:6px;padding:4px 10px 4px 4px;border-radius:999px;background:linear-gradient(135deg,#1f4a33,#2c6b46);color:#fff!important;font:700 12.5px/1.3 Arial,Helvetica,sans-serif;text-decoration:none!important;box-shadow:0 1px 0 rgba(0,0,0,.06);white-space:nowrap;vertical-align:middle}
.tcir-b img{width:20px;height:20px;border-radius:50%;background:#fff;object-fit:cover;flex:none}
.tcir-b em{font-style:normal;font-weight:600;color:#e2c76d;padding-left:6px;border-left:1px solid rgba(255,255,255,.3)}
.tcir-b:hover{filter:brightness(1.08)}
.tcir-card{padding:3px 9px 3px 3px;font-size:11.5px;margin:6px 0 0 6px}.tcir-card img{width:17px;height:17px}
.tcpf-badges .tcir-b{order:-1}`;
