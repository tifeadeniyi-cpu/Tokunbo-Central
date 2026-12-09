/* Copied verbatim from the WordPress snippets 166 (artist profiles core), 167 (artist pages) and 171 (booking page + showcase). */
export const TCAP_CSS = String.raw`@import url("https://fonts.bunny.net/css?family=great-vibes:400&display=swap");
.tcap{--g:#1F3A24;--g2:#22301C;--w:#6E1D2D;--gold:#C9A35A;--gold2:#B8893E;--c:#FBF7EE;--l:#E6D9BD;--t:#2b2f25;background:var(--c);color:var(--t);font-family:Montserrat,sans-serif;padding-bottom:3rem}
.tcap *{box-sizing:border-box}.tcap h1,.tcap h2,.tcap h3{font-family:"Playfair Display",serif!important;color:var(--g2);margin:0}
.tcap-w{max-width:1240px;margin:0 auto;padding:0 16px}
.tcap svg{width:1em;height:1em;flex:0 0 auto}
.tcap-btn{display:inline-flex;align-items:center;gap:.5rem;border-radius:999px;padding:.78rem 1.4rem;font:600 .92rem/1 Montserrat,sans-serif;text-decoration:none!important;border:1.5px solid transparent;cursor:pointer;transition:filter .2s,transform .2s;white-space:nowrap}
.tcap-btn:hover{filter:brightness(1.08);transform:translateY(-1px)}
.tcap-btn.gold{background:linear-gradient(135deg,#E3C27B,#C9A35A);color:#2a2414!important}.tcap-btn.green{background:var(--g);color:#fff!important}.tcap-btn.wine{background:var(--w);color:#fff!important}
.tcap-btn.outline{background:transparent;border-color:var(--g);color:var(--g)!important}.tcap-btn.ghost{background:transparent;border-color:rgba(255,255,255,.5);color:#fff!important}.tcap-btn.sm{padding:.6rem 1.05rem;font-size:.82rem}
.tcap-kick{display:flex;align-items:center;gap:.5rem;letter-spacing:.22em;text-transform:uppercase;font-size:.74rem;font-weight:700;color:var(--gold);margin:0 0 .5rem}
.tcap-crown{width:22px!important;height:14px!important}
.tcap-sig{position:absolute;right:2%;bottom:10%;color:#fff8e6;font-size:clamp(2.2rem,4.6vw,4rem);transform:rotate(-14deg);text-shadow:0 2px 12px rgba(0,0,0,.5);pointer-events:none;font-weight:400!important}
/* hero (archive) */
.tcap-hero{background:radial-gradient(circle at 75% 40%,rgba(201,163,90,.18),transparent 55%),linear-gradient(120deg,#15281a,#1F3A24 55%,#173020);color:#fff;overflow:hidden;border-radius:0 0 28px 28px}
.tcap-hin{display:grid;grid-template-columns:1fr 1.1fr;gap:2rem;align-items:center;padding:clamp(2rem,5vw,3.4rem) 16px}
.tcap-hn{font-size:clamp(3rem,7vw,5.6rem)!important;color:#E3C27B!important;line-height:.95;font-weight:700}
.tcap-ht{font-family:"Playfair Display",serif;font-size:clamp(1.3rem,2.4vw,1.9rem);margin:.5rem 0 1rem;line-height:1.2}
.tcap-hb{max-width:440px;opacity:.9;margin:0 0 1.4rem;line-height:1.6}
.tcap-hart{position:relative;aspect-ratio:1.25;max-width:600px;justify-self:center;width:100%}
.tcap-hph{position:absolute;left:18%;top:6%;width:62%;aspect-ratio:1;border-radius:50%;padding:6px;background:linear-gradient(135deg,#f3dba0,#C9A35A 45%,#f1dcaa 70%,#a37632)}
.tcap-hph img{width:100%;height:100%;object-fit:cover;object-position:50% 30%;border-radius:50%;display:block}
.tcap-bub{position:absolute;width:27%;aspect-ratio:1;border-radius:50%;background:#333 center/cover;border:4px solid #C9A35A;box-shadow:0 10px 26px rgba(0,0,0,.35);display:flex;align-items:flex-end;justify-content:center;text-decoration:none!important;overflow:hidden}
.tcap-bub:before{content:"";position:absolute;inset:0;background:linear-gradient(180deg,transparent 40%,rgba(0,0,0,.7))}
.tcap-bub .t{position:relative;color:#fff;font-family:"Playfair Display",serif;font-size:clamp(.78rem,1.3vw,1rem);text-align:center;line-height:1.1;margin-bottom:28%}
.tcap-bub small{display:block;font-family:Montserrat,sans-serif;font-size:.62rem;opacity:.85}
.tcap-bub .pb{position:absolute;bottom:7%;width:26px;height:26px;border-radius:50%;background:#fff;color:var(--g2);display:flex;align-items:center;justify-content:center;font-size:.7rem}
.tcap-bub.b0{right:4%;top:0}.tcap-bub.b1{right:-2%;top:36%}.tcap-bub.b2{left:2%;bottom:0}.tcap-bub.b3{right:10%;bottom:-2%}
/* directory */
.tcap-dir{padding-top:2.4rem}
.tcap-dh{display:flex;justify-content:space-between;align-items:flex-end;gap:1.2rem;flex-wrap:wrap;margin-bottom:1.2rem}
.tcap-dh h1{font-size:clamp(2.6rem,6vw,3.8rem)!important;line-height:1}.tcap-dh p{margin:.4rem 0 0;color:#555}
.tcap-search{display:flex;align-items:center;gap:.6rem;background:#fff;border:1px solid var(--l);border-radius:999px;padding:.2rem 1rem;min-width:min(380px,100%);box-shadow:0 4px 14px rgba(0,0,0,.04)}
.tcap-search svg{color:#888}.tcap-search input{border:0!important;outline:0;background:none!important;padding:.65rem 0!important;flex:1;font:inherit;box-shadow:none!important}
.tcap-fl{display:flex;justify-content:space-between;gap:1rem;flex-wrap:wrap;align-items:center;margin-bottom:1.4rem}
.tcap-chips{display:flex;flex-wrap:wrap;gap:.45rem}
.tcap-chips button{border:1px solid var(--l);background:#fff;border-radius:999px;padding:.5rem 1rem;font:500 .85rem Montserrat,sans-serif;color:var(--t);cursor:pointer}
.tcap-chips button.on{background:var(--g);border-color:var(--g);color:#fff}
.tcap-sort{display:flex;align-items:center;gap:.5rem;font-size:.85rem;color:#555;border:1px solid var(--l);background:#fff;border-radius:10px;padding:.15rem .4rem .15rem .9rem}
.tcap-sort select{border:0!important;background:none!important;font:600 .85rem Montserrat,sans-serif;padding:.45rem .3rem!important;box-shadow:none!important}
.tcap-grid{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:18px}
.tcap-card{background:#FFFDF8;border:1px solid var(--l);border-radius:14px;overflow:hidden;display:flex;flex-direction:column;transition:transform .2s,box-shadow .2s}
.tcap-card:hover{transform:translateY(-3px);box-shadow:0 14px 30px rgba(31,58,36,.12)}
.tcap-card.feat{border:2px solid var(--gold);box-shadow:0 10px 26px rgba(201,163,90,.25)}
.tcap-cph{position:relative;display:block;aspect-ratio:1/1.05;overflow:hidden;background:#eee}
.tcap-cph img{width:100%;height:100%;object-fit:cover;object-position:50% 25%;display:block;transition:transform .4s}
.tcap-card:hover .tcap-cph img{transform:scale(1.04)}
.tcap-vb{display:inline-flex;align-items:center;justify-content:center;width:26px;height:26px;border-radius:50%;background:#1d6fd6;color:#fff;font-size:.8rem;border:2px solid #fff}
.tcap-cph .tcap-vb{position:absolute;right:10px;top:10px}
.tcap-vb.big{width:30px;height:30px;font-size:1rem;margin-left:.6rem;vertical-align:middle}
.tcap-ftag{position:absolute;left:10px;top:10px;display:inline-flex;align-items:center;gap:.3rem;background:rgba(31,58,36,.92);color:#E3C27B;font-size:.68rem;font-weight:700;letter-spacing:.08em;text-transform:uppercase;border-radius:99px;padding:.3rem .6rem}
.tcap-cb{padding:.85rem .9rem 1rem;display:flex;flex-direction:column;gap:.15rem;flex:1}
.tcap-cb h3{font-size:1.05rem!important;font-family:Montserrat,sans-serif!important;font-weight:700}.tcap-cb h3 a{color:var(--g2)!important;text-decoration:none!important}
.tcap-cb .g{margin:0;color:#6b6a5a;font-size:.8rem}.tcap-cb .l{margin:.15rem 0 .7rem;font-size:.78rem;color:#444;display:flex;gap:.3rem;align-items:center}
.tcap-cb .tcap-btn{margin-top:auto;align-self:flex-start}
.tcap-card[hidden],.tcap-card.x{display:none!important}
.tcap-none{text-align:center;color:#666;margin:2rem 0}
.tcap-more{text-align:center;margin:1.6rem 0 0}.tcap-more button{border:0;background:var(--w);color:#fff;border-radius:999px;padding:.8rem 2rem;font:600 .92rem Montserrat,sans-serif;cursor:pointer}
.tcap-cta{margin:2.6rem 0 0;display:flex;align-items:center;gap:1.6rem;flex-wrap:wrap;background:radial-gradient(circle at 15% 50%,rgba(201,163,90,.25),transparent 45%),linear-gradient(120deg,#15281a,#1F3A24);border-radius:20px;padding:1.8rem clamp(1.2rem,3vw,2.4rem);color:#fff}
.tcap-ctai{font-size:3rem;color:#E3C27B}.tcap-ctat{flex:1;min-width:240px}.tcap-ctat h2{color:#fff!important;font-size:clamp(1.5rem,3vw,2.1rem)!important}.tcap-ctat p{margin:.4rem 0 0;opacity:.88}
.tcap-ctab{display:flex;flex-direction:column;gap:.6rem}
.tcap-sh{display:flex;justify-content:space-between;align-items:flex-end;gap:1rem;margin:0 0 1.1rem;flex-wrap:wrap}
.tcap-sh h2{font-size:clamp(1.5rem,3vw,2rem)!important;display:flex;align-items:center;gap:1rem}
.tcap-sh p{margin:.25rem 0 0;color:#666}.tcap-sh a{color:var(--w)!important;font-weight:600;font-size:.88rem;text-decoration:none!important;display:inline-flex;gap:.35rem;align-items:center}
.tcap-rel{margin-top:2.6rem}.tcap-relg{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:16px}
.tcap-rc{text-decoration:none!important;color:var(--t)!important}.tcap-rc .im{position:relative;display:block;aspect-ratio:1;border-radius:12px;background:#ddd center/cover;margin-bottom:.5rem;box-shadow:0 8px 20px rgba(0,0,0,.1)}
.tcap-rc b{display:block;font-size:.92rem}.tcap-rc small{color:#666;font-size:.78rem}
.pb{display:flex;align-items:center;justify-content:center}
.tcap-rc .pb,.tcap-rl .pb{position:absolute;right:10px;bottom:10px;width:36px;height:36px;border-radius:50%;background:#fff;color:var(--g2);box-shadow:0 4px 12px rgba(0,0,0,.2)}
/* detail */
.tcap-bc{padding-top:1rem;padding-bottom:.4rem;font-size:.82rem;color:#666}.tcap-bc a{color:#555!important;text-decoration:none!important}.tcap-bc span{margin:0 .3rem;color:#aaa}
.tcap-ah{background:radial-gradient(circle at 70% 45%,rgba(201,163,90,.16),transparent 50%),linear-gradient(90deg,var(--c) 30%,#e9efe4 60%,#cfdccb);border-radius:0 0 28px 28px;overflow:hidden}
.tcap-ahin{display:grid;grid-template-columns:1.05fr 1fr 290px;gap:1.6rem;align-items:center;padding-top:1.2rem;padding-bottom:2rem}
.tcap-atx h1{font-size:clamp(2.8rem,6vw,4.8rem)!important;line-height:.95;font-weight:700;display:flex;align-items:center;flex-wrap:wrap}
.tcap-at{font-family:"Playfair Display",serif;font-size:clamp(1.15rem,2vw,1.55rem);margin:.6rem 0 .8rem;color:var(--g2)}
.tcap-ab{color:#444;line-height:1.65;margin:0 0 1rem;max-width:520px}
.tcap-soc{display:flex;gap:.55rem;flex-wrap:wrap;margin:0 0 1.2rem}
.tcap-soc a{width:38px;height:38px;border-radius:50%;background:var(--g);color:#fff!important;display:flex;align-items:center;justify-content:center;font-size:1.05rem;transition:transform .2s}
.tcap-soc a:hover{transform:translateY(-2px)}
.tcap-acts{display:flex;gap:.6rem;flex-wrap:wrap;margin:0}
.tcap-aph{display:flex;justify-content:center}
.tcap-ring{position:relative;width:100%;max-width:460px;aspect-ratio:1;border-radius:50%;padding:7px;background:linear-gradient(135deg,#f3dba0,#C9A35A 45%,#f1dcaa 70%,#a37632);box-shadow:0 20px 50px rgba(31,58,36,.25)}
.tcap-ring img{width:100%;height:100%;border-radius:50%;object-fit:cover;object-position:50% 28%;display:block}
.tcap-facts{background:linear-gradient(160deg,#1F3A24,#15281a);border:1px solid rgba(201,163,90,.5);border-radius:18px;padding:1.2rem;color:#fff;display:flex;flex-direction:column;gap:.95rem}
.tcap-facts>div{display:flex;gap:.8rem;align-items:center}
.tcap-facts .i{width:42px;height:42px;border-radius:50%;border:1.5px solid #C9A35A;color:#E3C27B;display:flex;align-items:center;justify-content:center;font-size:1.15rem;flex:0 0 42px}
.tcap-facts p{margin:0;line-height:1.25}.tcap-facts b{display:block;font-size:.98rem}.tcap-facts small{opacity:.75;font-size:.76rem}
.tcap-fv{display:flex;align-items:center;gap:.4rem;color:#9fd3a9;font-weight:600;font-size:.85rem;margin:0}
.tcap-fclaim{background:none;border:1px dashed rgba(227,194,123,.7);color:#E3C27B;border-radius:12px;padding:.65rem;font:600 .82rem Montserrat,sans-serif;cursor:pointer}
.tcap-tabs{position:sticky;top:var(--tcap-top,0);z-index:30;background:rgba(251,247,238,.96);backdrop-filter:blur(6px);border-bottom:1px solid var(--l);margin-bottom:1.8rem}
.tcap-tabs [role=tablist]{display:flex;gap:.3rem;overflow-x:auto;scrollbar-width:none}
.tcap-tabs [role=tab]{background:none;border:0;border-bottom:3px solid transparent;padding:1rem 1.1rem .85rem;font:600 .92rem Montserrat,sans-serif;color:#555;cursor:pointer;white-space:nowrap}
.tcap-tabs [role=tab][aria-selected=true]{color:var(--g2);border-bottom-color:var(--w)}
.tcap-tabs [role=tab]:focus-visible{outline:2px solid var(--gold)}
.tcap-p[hidden]{display:none!important}.tcap-p{animation:tcapIn .25s ease;min-height:200px}
@keyframes tcapIn{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}
.tcap-rg{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:18px}
.tcap-rl{background:#FFFDF8;border:1px solid var(--l);border-radius:14px;overflow:hidden;display:flex;flex-direction:column}
.tcap-rl .im{position:relative;display:block;aspect-ratio:1;background:#ddd center/cover}
.tcap-rl .soon{position:absolute;left:10px;top:10px;background:var(--w);color:#fff;font-size:.7rem;font-weight:700;letter-spacing:.08em;text-transform:uppercase;border-radius:99px;padding:.3rem .65rem}
.tcap-rl .tx{padding:.75rem .85rem .2rem}.tcap-rl .tx b{display:block;font-family:"Playfair Display",serif;font-size:1.08rem;color:var(--g2)}.tcap-rl .tx small{color:#777;font-size:.76rem}
.tcap-rl .pl{display:grid;grid-template-columns:repeat(4,1fr);border-top:1px solid #efe6d2;margin-top:.6rem}
.tcap-rl .pl a{display:flex;flex-direction:column;align-items:center;gap:.2rem;padding:.55rem .2rem;color:#222!important;text-decoration:none!important;font-size:1.1rem}
.tcap-rl .pl a span{font-size:.6rem;color:#555}.tcap-rl .pl a:hover{background:#f5efe0}
.tcap-about{display:grid;grid-template-columns:1.6fr 1fr;gap:2rem;align-items:start}
.tcap-bio h2{font-size:clamp(1.6rem,3vw,2.2rem)!important;margin-bottom:.8rem}.tcap-bio p{line-height:1.75;color:#333}
.tcap-note{background:#f3ecdc;border-radius:12px;padding:.8rem 1rem;font-size:.88rem;color:#5b5440!important}
.tcap-quote{margin:0 0 1rem;background:#f4ead6;border-radius:18px;padding:1.4rem 1.5rem;position:relative}
.tcap-quote .qm{font-family:"Playfair Display",serif;font-size:4rem;line-height:.6;color:var(--gold);display:block}
.tcap-quote p{font-family:"Playfair Display",serif;font-style:italic;font-size:1.2rem;line-height:1.5;margin:.4rem 0}.tcap-quote cite{color:var(--w);font-weight:700;font-style:normal}
.tcap-claimbox{background:#FFFDF8;border:1px solid var(--l);border-radius:16px;padding:1.2rem}.tcap-claimbox h3{font-size:1.25rem!important;margin-bottom:.4rem}.tcap-claimbox p{color:#555;font-size:.9rem}
.tcap-vg{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:18px}
.tcap-v{margin:0}.tcap-vt{position:relative;display:block;width:100%;aspect-ratio:16/9;border:0;border-radius:12px;background:#111 center/cover;cursor:pointer;padding:0;overflow:hidden}
.tcap-vt .pb{position:absolute;inset:0;margin:auto;width:58px;height:58px;border-radius:50%;background:rgba(255,255,255,.92);color:var(--g2);font-size:1.3rem}
.tcap-v iframe{width:100%;aspect-ratio:16/9;border:0;border-radius:12px;display:block}
.tcap-v figcaption{padding:.55rem .1rem}.tcap-v figcaption b{display:block;font-size:.9rem}.tcap-v figcaption small{color:#777;font-size:.76rem}
.tcap-gal{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px}.tcap-gal img{width:100%;aspect-ratio:1;object-fit:cover;border-radius:12px;display:block}
.tcap-ev{list-style:none;margin:0;padding:0;background:#FFFDF8;border:1px solid var(--l);border-radius:16px}
.tcap-ev li{display:flex;align-items:center;gap:1rem;padding:.9rem 1.1rem;border-bottom:1px solid #efe6d2}.tcap-ev li:last-child{border:0}
.tcap-ev .d{width:52px;text-align:center;background:#f4ead6;border-radius:10px;padding:.35rem 0;color:var(--w)}.tcap-ev .d small{display:block;font-size:.66rem;font-weight:700}.tcap-ev .d b{font-size:1.3rem;font-family:"Playfair Display",serif}
.tcap-ev li div{flex:1}.tcap-ev li div b{display:block}.tcap-ev li div small{color:#666}
.tcap-sim{margin-top:3rem}.tcap-simg{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:16px}
.tcap-simg a{text-align:center;text-decoration:none!important;color:var(--t)!important}.tcap-simg span{display:block;aspect-ratio:1;border-radius:50%;background:#ddd center 25%/cover;border:3px solid var(--gold);margin:0 auto .5rem;max-width:130px;transition:transform .2s}
.tcap-simg a:hover span{transform:scale(1.04)}.tcap-simg b{display:block;font-size:.9rem}.tcap-simg small{color:#777;font-size:.76rem}
/* booking */
.tcap-book{display:grid;grid-template-columns:1fr 320px;gap:1.8rem;align-items:start}
.tcap-bf{background:#FFFDF8;border:1px solid var(--l);border-radius:18px;padding:clamp(1.1rem,3vw,1.8rem)}
.tcap-bf h2{font-size:clamp(1.6rem,3vw,2.1rem)!important}.tcap-bl{color:#555;margin:.4rem 0 1.2rem}.tcap-bl i,.tcap-fld i{color:var(--w);font-style:normal}
.tcap-steps{display:flex;gap:.4rem;list-style:none;margin:0 0 1.2rem;padding:0;counter-reset:s}
.tcap-steps li{flex:1;display:flex;align-items:center;gap:.5rem;font-size:.82rem;font-weight:600;color:#888;border-bottom:3px solid #e8dfcb;padding:.4rem 0}
.tcap-steps li b{width:24px;height:24px;border-radius:50%;background:#e8dfcb;color:#666;display:inline-flex;align-items:center;justify-content:center;font-size:.75rem}
.tcap-steps li.on{color:var(--g2);border-color:var(--w)}.tcap-steps li.on b,.tcap-steps li.done b{background:var(--w);color:#fff}
.tcap-step{border:0;margin:0 0 1rem;padding:0}.tcap-step[hidden]{display:none}.tcap-step legend{font-family:"Playfair Display",serif;font-size:1.25rem;font-weight:700;color:var(--g2);margin:0 0 .8rem;padding:0}
.tcap-g2{display:grid;grid-template-columns:1fr 1fr;gap:.9rem 1rem}.tcap-g2 .span2{grid-column:1/-1}
.tcap-fld{display:flex;flex-direction:column;gap:.3rem;font-size:.85rem;font-weight:600;color:#333;margin:0}
.tcap-fld input,.tcap-fld select,.tcap-fld textarea{width:100%;border:1px solid #d8ccb0;border-radius:10px;padding:.65rem .75rem;font:400 .92rem Montserrat,sans-serif;background:#fff;color:#222}
.tcap-fld input:focus,.tcap-fld select:focus,.tcap-fld textarea:focus{outline:2px solid var(--gold);border-color:var(--gold)}
.tcap-fld small{font-weight:400;color:#888;font-size:.75rem}
.tcap-fld.err input,.tcap-fld.err select,.tcap-fld.err textarea,.tcap-money.err{border-color:#c0392b;background:#fff7f6}.tcap-fld.err>span{color:#c0392b}
.tcap-fld.cond{display:none}.tcap-fld.cond.show{display:flex}
.tcap-money{display:flex;border:1px solid #d8ccb0;border-radius:10px;overflow:hidden;background:#fff}.tcap-money select{width:auto;border:0;border-right:1px solid #e5dcc6;border-radius:0}.tcap-money input{border:0;border-radius:0}
.tcap-chk{flex-direction:row!important;align-items:flex-start;gap:.55rem!important;font-weight:500!important}.tcap-chk input{width:auto;margin-top:.15rem}
.tcap-guide{display:flex;gap:.6rem;align-items:flex-start;background:#f4ead6;border-radius:12px;padding:.75rem .9rem;margin:0;font-size:.86rem;color:#4a432f}.tcap-guide svg{color:var(--gold2);margin-top:.15rem}
.tcap-nav{display:flex;justify-content:space-between;gap:.6rem;margin:1.2rem 0 0;flex-wrap:wrap}
.tcap-msg{color:#c0392b;font-weight:600;margin:.6rem 0 0}.tcap-msg:empty{display:none}
.tcap-hp{position:absolute!important;left:-9999px!important;width:1px;height:1px;opacity:0}
.tcap-review{background:#f7f1e3;border-radius:12px;padding:.9rem 1rem;font-size:.84rem;margin-top:1rem;line-height:1.6}.tcap-review:empty{display:none}.tcap-review b{color:var(--g2)}
.tcap-done{text-align:center;padding:2rem 1rem}.tcap-done .ok{display:inline-flex;width:64px;height:64px;border-radius:50%;background:#1f5a32;color:#fff;font-size:2rem;align-items:center;justify-content:center}.tcap-done h3{font-size:1.6rem!important;margin:.8rem 0 .4rem}
.tcap-bs{position:sticky;top:calc(var(--tcap-top,0px) + 70px);background:linear-gradient(160deg,#1F3A24,#15281a);color:#fff;border-radius:18px;padding:1.3rem}
.tcap-bs h3{color:#E3C27B!important;font-size:1.3rem!important;margin-bottom:.8rem}.tcap-bs ol{margin:0;padding-left:1.2rem;display:flex;flex-direction:column;gap:.7rem;font-size:.88rem;line-height:1.5}.tcap-bs b{color:#fff}.tcap-bsn{font-size:.8rem;opacity:.8;margin:1rem 0 .6rem;border-top:1px solid rgba(255,255,255,.15);padding-top:.8rem}
.tcap-card-c{background:#FFFDF8;border:1px solid var(--l);border-radius:18px;padding:1.6rem;max-width:640px}
.tcap-empty{color:#777}
.tcap-dlg{border:0;border-radius:20px;padding:0;max-width:600px;width:calc(100% - 32px);box-shadow:0 30px 80px rgba(0,0,0,.35);background:#FFFDF8;color:#222}
.tcap-dlg::backdrop{background:rgba(15,25,15,.6)}.tcap-dlg form{padding:1.6rem;position:relative;font-family:Montserrat,sans-serif}.tcap-dlg h2{font-family:"Playfair Display",serif!important;color:#22301C;font-size:1.7rem;margin:0 0 .4rem}.tcap-dlg p{color:#555;font-size:.9rem}
.tcap-what{background:#f4f1e6;border:1px solid #e6dcc3;border-left:4px solid #B8893E;border-radius:12px;padding:.9rem 1rem .7rem;margin:.6rem 0 1rem}.tcap-what-h{display:flex;align-items:center;gap:.45rem;margin:0 0 .5rem!important;font-weight:700;color:#22301C!important;font-size:.95rem!important}.tcap-what-h svg{width:18px;height:18px;color:#B8893E}.tcap-what ul{margin:0;padding:0 0 0 1.1rem}.tcap-what li{font-size:.84rem;line-height:1.5;color:#444;margin:0 0 .45rem}.tcap-what li b{color:#22301C} .tcap-dlg .x{position:absolute;right:12px;top:8px;border:0;background:none;font-size:1.8rem;cursor:pointer;color:#666}
.tcap-dlg .tcap-kick{color:#B8893E}
@media(max-width:1180px){.tcap-grid{grid-template-columns:repeat(4,minmax(0,1fr))}.tcap-ahin{grid-template-columns:1fr 1fr}.tcap-facts{grid-column:1/-1;flex-direction:row;flex-wrap:wrap}.tcap-facts>div{flex:1 1 200px}.tcap-simg{grid-template-columns:repeat(3,minmax(0,1fr))}}
@media(max-width:960px){.tcap-hin{grid-template-columns:1fr}.tcap-hart{max-width:520px}.tcap-grid,.tcap-rg{grid-template-columns:repeat(3,minmax(0,1fr))}.tcap-relg{grid-template-columns:repeat(3,minmax(0,1fr))}.tcap-book,.tcap-about{grid-template-columns:1fr}.tcap-bs{position:static}.tcap-vg,.tcap-gal{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media(max-width:700px){.tcap-ahin{grid-template-columns:1fr}.tcap-aph{order:-1}.tcap-ring{max-width:300px}.tcap-sig{font-size:2.4rem}.tcap-atx h1{font-size:2.8rem!important}}
@media(max-width:640px){.tcap-grid,.tcap-rg{grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}.tcap-relg{grid-template-columns:repeat(2,minmax(0,1fr))}.tcap-relg a:nth-child(5){display:none}.tcap-g2{grid-template-columns:1fr}.tcap-vg,.tcap-gal{grid-template-columns:1fr}.tcap-simg{grid-template-columns:repeat(3,minmax(0,1fr))}.tcap-steps li{font-size:0;gap:0;justify-content:center}.tcap-steps li b{font-size:.75rem}.tcap-cb .tcap-btn{padding:.55rem .8rem;font-size:.76rem}.tcap-hart{aspect-ratio:1.1}.tcap-chips{flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none;width:100%}.tcap-chips button{flex:0 0 auto}.tcap-ctab{width:100%}.tcap-ctab .tcap-btn{justify-content:center;white-space:normal}.tcap-rl .pl a span{display:none}.tcap-facts{flex-direction:column}.tcap-facts>div{flex:0 0 auto}}
body.tc-sage main#main.tcap.tcap .tcap-ht,body.tc-sage main#main.tcap.tcap .tcap-at,body.tc-sage main#main.tcap.tcap .tcap-rl .tx b,body.tc-sage main#main.tcap.tcap .tcap-quote p,body.tc-sage main#main.tcap.tcap .tcap-quote .qm,body.tc-sage main#main.tcap.tcap .tcap-ev .d b,body.tc-sage main#main.tcap.tcap .tcap-bub .t,body.tc-sage main#main.tcap.tcap legend{font-family:Georgia,"Times New Roman",serif!important}
body.tc-sage main#main.tcap.tcap .tcap-cb h3,body.tc-sage main#main.tcap.tcap .tcap-cb h3 a{font-family:Arial,Helvetica,sans-serif!important;font-weight:700}

.tcap-cbtn{display:flex;gap:.4rem;flex-wrap:wrap;margin-top:auto}.tcap-cbtn .tcap-btn{flex:1;justify-content:center;padding:.6rem .7rem}.tcap-btn.gold.sm{color:#2a2414!important}
.tcap-vchip{display:inline-flex;align-items:center;justify-content:center;width:18px;height:18px;border-radius:50%;background:#1d6fd6;color:#fff;font-size:.65rem;margin-left:.35rem;vertical-align:middle}
.tcap-gate{background:#FFFDF8;border:1px solid var(--l);border-radius:18px;padding:2rem;text-align:center;max-width:720px;margin:0 auto}.tcap-gate .i{display:inline-flex;width:56px;height:56px;border-radius:50%;background:#f4ead6;color:var(--w);font-size:1.5rem;align-items:center;justify-content:center}.tcap-gate h2{margin:.7rem 0 .4rem}.tcap-gate p{color:#555}.tcap-gs{font-size:.85rem}
.tcap-vm{border:1px solid var(--l);border-radius:14px;padding:.8rem 1rem;margin:1rem 0}.tcap-vm legend{font-weight:700;font-size:.95rem;padding:0 .3rem}.tcap-vo{display:flex;gap:.6rem;align-items:flex-start;padding:.55rem 0;border-bottom:1px solid #f0e8d6;cursor:pointer}.tcap-vo:last-child{border:0}.tcap-vo input{margin-top:.25rem}.tcap-vo b{display:block;font-size:.9rem;color:#22301C}.tcap-vo em{font-style:normal;background:#dcf5e3;color:#14612f;border-radius:99px;padding:.05rem .45rem;font-size:.68rem;margin-left:.3rem}.tcap-vo small{color:#666;font-size:.78rem;line-height:1.4}
.tcap-dlg .tcap-fld{margin:0 0 .8rem}.tcap-cstep{padding:1.6rem;position:relative;font-family:Montserrat,sans-serif}.tcap-code{display:flex;gap:.6rem;align-items:center;margin:1rem 0}.tcap-code code{flex:1;background:#22301C;color:#E3C27B;font-size:1.25rem;letter-spacing:.08em;padding:.8rem 1rem;border-radius:12px;text-align:center}.tcap-where a{color:#6E1D2D;font-weight:700}
.tcap-toast{position:fixed;left:50%;bottom:24px;transform:translateX(-50%);background:#1F3A24;color:#fff;padding:1rem 1.3rem;border-radius:14px;z-index:9999;box-shadow:0 14px 40px rgba(0,0,0,.3);max-width:min(560px,calc(100% - 32px));font-size:.9rem}`;

export const TCAP_JS = String.raw`
(function(){
var $=function(s,c){return (c||document).querySelector(s)},$$=function(s,c){return [].slice.call((c||document).querySelectorAll(s))};
var hdr=$('#masthead,.site-header');function top(){var h=0;if(hdr&&/sticky|fixed/.test(getComputedStyle(hdr).position))h=hdr.getBoundingClientRect().height;var ab=$('#wpadminbar');if(ab&&getComputedStyle(ab).position==='fixed')h+=ab.offsetHeight;document.documentElement.style.setProperty('--tcap-top',h+'px');return h;}top();addEventListener('resize',top);
/* ---------- directory ---------- */
var grid=$('#tcap-grid');
if(grid){
 var cards=$$('.tcap-card',grid),q=$('#tcap-q'),sort=$('#tcap-sort'),more=$('#tcap-more'),none=$('.tcap-none'),g='',lim=20;
 function apply(){var t=(q.value||'').trim().toLowerCase(),shown=0,vis=[];
  cards.forEach(function(c){var ok=(!t||c.dataset.q.indexOf(t)>-1)&&(!g||(g==='__em'?c.dataset.em==='1':g==='__claimed'?c.dataset.c==='1':c.dataset.g===g));c.hidden=!ok;c.classList.remove('x');if(ok)vis.push(c);});
  vis.forEach(function(c,i){if(i>=lim)c.classList.add('x');});
  none.hidden=vis.length>0;more.parentNode.style.display=vis.length>lim?'':'none';}
 function doSort(){var v=sort.value,arr=cards.slice();arr.sort(function(a,b){if(v==='az')return a.dataset.n.localeCompare(b.dataset.n);if(v==='new')return (b.dataset.d||'').localeCompare(a.dataset.d||'');return a.dataset.i-b.dataset.i;});arr.forEach(function(c){grid.appendChild(c)});cards=arr;apply();}
 q.addEventListener('input',function(){lim=20;apply();});
 sort.addEventListener('change',doSort);
 $$('.tcap-chips button').forEach(function(b){b.addEventListener('click',function(){$$('.tcap-chips button').forEach(function(x){x.classList.toggle('on',x===b)});g=b.dataset.g;lim=20;apply();});});
 more.addEventListener('click',function(){lim+=20;apply();});
 var fm=$('#tcap-findme');if(fm)fm.addEventListener('click',function(){q.scrollIntoView({behavior:'smooth',block:'center'});setTimeout(function(){q.focus()},400);});
 apply();
}
/* ---------- detail tabs ---------- */
var tabs=$$('.tcap-tabs [role=tab]');
function show(k,scroll){var ok=false;tabs.forEach(function(t){var on=t.dataset.tab===k;if(on)ok=true;t.setAttribute('aria-selected',on);t.tabIndex=on?0:-1;var p=document.getElementById(t.getAttribute('aria-controls'));if(p)p.hidden=!on;});
 if(ok&&scroll){var nav=$('.tcap-tabs'),y=nav.parentNode?($('.tcap-panels').getBoundingClientRect().top+scrollY-top()-nav.offsetHeight-10):0;scrollTo({top:y,behavior:'smooth'});}return ok;}
if(tabs.length){
 tabs.forEach(function(t,i){t.addEventListener('click',function(){show(t.dataset.tab,true);history.replaceState&&history.replaceState(null,'','#'+t.dataset.tab);});
  t.addEventListener('keydown',function(e){var d=e.key==='ArrowRight'?1:e.key==='ArrowLeft'?-1:0;if(!d)return;e.preventDefault();var n=tabs[(i+d+tabs.length)%tabs.length];show(n.dataset.tab);n.focus();});});
 $$('a[data-tab]').forEach(function(a){a.addEventListener('click',function(e){e.preventDefault();show(a.dataset.tab,true);history.replaceState&&history.replaceState(null,'','#'+a.dataset.tab);});});
 var h=(location.hash||'').slice(1);if(h&&show(h,false))setTimeout(function(){show(h,true)},300);
}
/* videos: click to play */
$$('.tcap-vt').forEach(function(b){b.addEventListener('click',function(){var f=document.createElement('iframe');f.src='https://www.youtube-nocookie.com/embed/'+b.dataset.yt+'?autoplay=1&rel=0';f.allow='autoplay; encrypted-media; picture-in-picture';f.allowFullscreen=true;f.title=b.getAttribute('aria-label');b.replaceWith(f);});});
/* share */
var sh=$('#tcap-share');if(sh)sh.addEventListener('click',function(){var u=sh.dataset.url,t=sh.dataset.title;if(navigator.share){navigator.share({title:t,url:u}).catch(function(){});}else if(navigator.clipboard){navigator.clipboard.writeText(u).then(function(){var o=sh.innerHTML;sh.textContent='Link copied';setTimeout(function(){sh.innerHTML=o},1800);});}});
/* nonce */
var NONCE=null;function nonce(){if(NONCE)return Promise.resolve(NONCE);var f=new FormData();f.append('action','tcar_nonce');return fetch(TCAP.ajax,{method:'POST',body:f,credentials:'same-origin'}).then(function(r){return r.json()}).then(function(j){NONCE=j.data.n;return NONCE;});}
function mark(form,fields){$$('.tcap-fld.err',form).forEach(function(x){x.classList.remove('err')});$$('.tcap-money.err',form).forEach(function(x){x.classList.remove('err')});(fields||[]).forEach(function(k){var el=form.querySelector('[name="b['+k+']"],[name="c['+k+']"],[name="'+k+'"]');if(!el)return;if(k==='fee_amount'){el.closest('.tcap-money').classList.add('err');}var l=el.closest('.tcap-fld');if(l)l.classList.add('err');});}
/* ---------- booking ---------- */
var bf=$('#tcap-bform');
if(bf){
 var V=function(n){var el=bf.querySelector('[name="b['+n+']"]');return el?el.value:'';};
 function cond(){var adm=V('admission'),fl=V('flights'),ho=V('accommodation'),fe=V('feeding'),ft=V('fee_type');
  $$('.c-ticket',bf).forEach(function(x){x.classList.toggle('show',adm==='Ticketed (paid)')});
  $$('.c-flight',bf).forEach(function(x){x.classList.toggle('show',/^(Yes|Partly)/.test(fl))});
  $$('.c-hotel',bf).forEach(function(x){x.classList.toggle('show',/^Yes/.test(ho))});
  $$('.c-perdiem',bf).forEach(function(x){x.classList.toggle('show',/Per diem|per diem/.test(fe))});
  var fr=$('.feereq',bf);if(fr)fr.style.display='';}
 bf.addEventListener('change',cond);cond();
 function stepReq(s){var miss=[];$$('.tcap-step[data-s="'+s+'"] [required]',bf).forEach(function(el){var l=el.closest('.tcap-fld');if(l&&l.classList.contains('cond')&&!l.classList.contains('show'))return;if(el.type==='checkbox'?!el.checked:!el.value.trim()){var m=el.name.match(/\[(.+)\]/);miss.push(m?m[1]:el.name);}});
  if(s==2){var MN={USD:1000,GBP:800,EUR:1000,CAD:1500,AUD:1600,NGN:1500000,GHS:15000,ZAR:20000,KES:150000},cu=V('currency')||'USD',am=parseFloat(V('fee_amount').replace(/[^0-9.]/g,''));if(!(am>=(MN[cu]||1000)))miss.push('fee_amount');}
  if(s==3){var em=V('email');if(em&&!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(em))miss.push('email');}
  return miss;}
 function go(s){$$('.tcap-step',bf).forEach(function(f){f.hidden=f.dataset.s!=s});$$('.tcap-steps li').forEach(function(li){var n=+li.dataset.s;li.classList.toggle('on',n==s);li.classList.toggle('done',n<s)});$('.tcap-msg',bf).textContent='';if(s==3)review();var t=$('.tcap-steps');scrollTo({top:t.getBoundingClientRect().top+scrollY-top()-90,behavior:'smooth'});}
 function review(){var cur=V('currency')||'USD',amt=V('fee_amount'),rows=[['Event',V('event_name')],['Date',V('date')],['Where',[V('city'),V('country')].filter(Boolean).join(', ')],['Admission',V('admission')+(V('ticket_price')?' ('+V('ticket_price')+')':'')],['Offer',(amt?cur+' '+Number(amt).toLocaleString()+' · ':'')+V('fee_type')],['Flights',V('flights')+(V('travellers')?' for '+V('travellers'):'')],['Hotel',V('accommodation')+(V('nights')?', '+V('nights')+' nights':'')],['Transport',V('transport')],['Feeding',V('feeding')+(V('per_diem')?' ('+V('per_diem')+')':'')]];
  $('#tcap-review').innerHTML='<b>Quick review</b><br>'+rows.filter(function(r){return r[1]}).map(function(r){return r[0]+': '+r[1].replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')}).join('<br>');}
 $$('[data-next]',bf).forEach(function(b){b.addEventListener('click',function(){var cur=b.closest('.tcap-step').dataset.s,m=stepReq(cur);mark(bf,m);if(m.length){$('.tcap-msg',bf).textContent='Please complete the highlighted fields.';var f=bf.querySelector('.err');if(f)f.scrollIntoView({behavior:'smooth',block:'center'});return;}go(b.dataset.next);});});
 $$('[data-prev]',bf).forEach(function(b){b.addEventListener('click',function(){go(b.dataset.prev)})});
 bf.addEventListener('submit',function(e){e.preventDefault();var m=stepReq(3);mark(bf,m);if(m.length){$('.tcap-msg',bf).textContent='Please complete the highlighted fields.';return;}
  var btn=bf.querySelector('[type=submit]');btn.disabled=true;var old=btn.innerHTML;btn.textContent='Sending…';
  nonce().then(function(n){var f=new FormData(bf);f.append('action','tcar_book');f.append('n',n);f.append('artist',TCAP.artist);return fetch(TCAP.ajax,{method:'POST',body:f,credentials:'same-origin'});}).then(function(r){return r.json()}).then(function(j){
   if(j.success){bf.hidden=true;$('.tcap-steps').hidden=true;$('.tcap-bl').hidden=true;var d=$('.tcap-done');d.hidden=false;$('#tcap-status').href=j.data.status;d.scrollIntoView({behavior:'smooth',block:'center'});}
   else{btn.disabled=false;btn.innerHTML=old;var fl=(j.data&&j.data.fields)||[];mark(bf,fl);$('.tcap-msg',bf).textContent=(j.data&&j.data.msg)||'Something went wrong.';if(fl.length){var st=bf.querySelector('.err');if(st){go(st.closest('.tcap-step').dataset.s);}}}
  }).catch(function(){btn.disabled=false;btn.innerHTML=old;$('.tcap-msg',bf).textContent='Network error. Please try again.';});});
}
/* ---------- claim ---------- */
var dlg=$('#tcap-claim');
if(dlg){
 var open=function(){if(dlg.showModal)dlg.showModal();else dlg.setAttribute('open','');};
 $$('[data-claim]').forEach(function(b){b.addEventListener('click',open);});
 $$('[data-close]',dlg).forEach(function(b){b.addEventListener('click',function(){dlg.close?dlg.close():dlg.removeAttribute('open');})});
 if(location.hash==='#claim')setTimeout(open,400);
 var cf=$('#tcap-cform'),cs=$('.tcap-cstep',dlg),CL=null;
 function meth(){var m=(cf.querySelector('[name="c[method]"]:checked')||{}).value||'manual';$$('.c-man',cf).forEach(function(x){x.style.display=m==='manual'?'':'none'});$$('.c-se',cf).forEach(function(x){x.style.display=m==='site_email'?'':'none'});return m;}
 cf.addEventListener('change',meth);meth();
 cf.addEventListener('submit',function(e){e.preventDefault();var m=meth(),miss=[];$$('[required]',cf).forEach(function(el){if(!el.value.trim()){miss.push(el.name.replace(/^c\[|\]$/g,''))}});
  if(m==='manual'&&!cf.querySelector('[name="c[proof]"]').value.trim())miss.push('proof');
  if(m==='site_email'&&!cf.querySelector('[name="c[site_email]"]').value.trim())miss.push('site_email');
  mark(cf,miss);if(miss.length){$('.tcap-msg',cf).textContent='Please complete the highlighted fields.';return;}
  var btn=cf.querySelector('[type=submit]');btn.disabled=true;btn.textContent='Please wait…';
  nonce().then(function(n){var f=new FormData(cf);f.append('action','tcar_claim');f.append('n',n);f.append('artist',TCAP.artist);return fetch(TCAP.ajax,{method:'POST',body:f,credentials:'same-origin'});}).then(function(r){return r.json()}).then(function(j){
   btn.disabled=false;btn.textContent='Continue';
   if(!j.success){mark(cf,(j.data&&j.data.fields)||[]);$('.tcap-msg',cf).textContent=(j.data&&j.data.msg)||'Something went wrong.';return;}
   CL=j.data;cf.hidden=true;cs.hidden=false;$('.tcap-cmsg',cs).textContent=CL.msg;
   if(CL.code){var cd=$('.tcap-code',cs);cd.hidden=false;$('code',cd).textContent=CL.code;$('.tcap-where',cs).hidden=false;$('.tcap-where a',cs).href=CL.where;$('[data-verify]',cs).hidden=false;}
  }).catch(function(){btn.disabled=false;btn.textContent='Continue';$('.tcap-msg',cf).textContent='Network error. Please try again.';});});
 var cp=$('[data-copy]',cs);if(cp)cp.addEventListener('click',function(){if(navigator.clipboard)navigator.clipboard.writeText($('code',cs).textContent).then(function(){cp.textContent='Copied';setTimeout(function(){cp.textContent='Copy code'},1500)});});
 var vb=$('[data-verify]',cs);if(vb)vb.addEventListener('click',function(){if(!CL)return;vb.disabled=true;vb.textContent='Checking…';var f=new FormData();f.append('action','tcar_claim_verify');f.append('cid',CL.cid);f.append('secret',CL.secret);
  fetch(TCAP.ajax,{method:'POST',body:f,credentials:'same-origin'}).then(function(r){return r.json()}).then(function(j){vb.disabled=false;vb.textContent='Verify now';
   if(j.success){$('.tcap-code',cs).hidden=true;$('.tcap-where',cs).hidden=true;vb.hidden=true;$('h2',cs).textContent='Verified!';$('.tcap-cmsg',cs).textContent=j.data.msg;$('.tcap-msg',cs).textContent='';setTimeout(function(){location.href=location.pathname+'?claimed=1'},4000);}
   else{$('.tcap-msg',cs).textContent=(j.data&&j.data.msg)||'Not verified yet.';}}).catch(function(){vb.disabled=false;vb.textContent='Verify now';$('.tcap-msg',cs).textContent='Network error. Please try again.';});});
}
if(/[?&]claimed=1/.test(location.search)){var n=document.createElement('div');n.className='tcap-toast';n.innerHTML='<b>Profile verified.</b> Check your email to set up your login, then manage bookings from your artist dashboard.';document.body.appendChild(n);setTimeout(function(){n.remove()},9000);}
})();
`;

export const TCAB_CSS = String.raw`.tcab-hero{background:radial-gradient(circle at 70% 30%,rgba(201,163,90,.25),transparent 45%),linear-gradient(115deg,#11231a,#1F3A24 55%,#163021);color:#fff;overflow:hidden}
.tcab-hin{display:grid;grid-template-columns:1.1fr 1fr;gap:1.5rem;align-items:center;padding-top:1.2rem;padding-bottom:1.8rem}
.tcab-bc{font-size:.8rem;opacity:.85;margin:0 0 1rem}.tcab-bc a{color:#fff!important;text-decoration:none!important}
.tcab h1{font-size:clamp(3rem,7vw,5.2rem)!important;color:#E3C27B!important;line-height:.95;display:flex;align-items:center;flex-wrap:wrap}
.tcab-ht{font-family:Georgia,serif!important;font-size:clamp(1.4rem,2.6vw,2.1rem);line-height:1.15;margin:.4rem 0 .7rem}
body.tc-sage main#main.tcab.tcab .tcab-ht{font-family:Georgia,"Times New Roman",serif!important}
.tcab-hb{opacity:.9;max-width:520px;line-height:1.55;margin:0 0 1.2rem}
.tcab-ti{display:flex;flex-wrap:wrap;gap:.5rem}.tcap-chk .tcw-hint{display:none!important}
.tcab-tic{background:none;border:0;color:#fff;display:flex;flex-direction:column;align-items:center;gap:.35rem;font:600 .74rem Montserrat,sans-serif;cursor:pointer;width:68px;text-align:center}
.tcab-tic span{width:52px;height:52px;border-radius:50%;border:1.5px solid #C9A35A;color:#E3C27B;display:flex;align-items:center;justify-content:center;transition:background .2s}
.tcab-tic svg{width:24px;height:24px}.tcab-tic:hover span{background:rgba(201,163,90,.18)}
.tcab-hph{display:grid;grid-template-columns:1fr 210px;gap:1rem;align-items:center}
.tcab-frame{position:relative;aspect-ratio:1/1.05;border-radius:50% 50% 24px 24px;overflow:hidden;border:5px solid #C9A35A;box-shadow:0 20px 50px rgba(0,0,0,.35)}
.tcab-frame img{width:100%;height:100%;object-fit:cover;object-position:50% 25%;display:block}
.tcab-facts{display:flex;flex-direction:column;gap:.75rem}.tcab-facts .tg{font-size:.72rem;letter-spacing:.16em;text-transform:uppercase;color:#E3C27B;font-weight:700;margin:0;line-height:1.5}
.tcab-facts>div{display:flex;gap:.6rem;align-items:center}.tcab-facts .i{width:38px;height:38px;border-radius:50%;border:1.5px solid #C9A35A;color:#E3C27B;display:flex;align-items:center;justify-content:center;flex:0 0 38px}.tcab-facts p{margin:0;line-height:1.2}.tcab-facts b{display:block;font-size:.92rem}.tcab-facts small{opacity:.75;font-size:.72rem}
.tcab-soc{display:flex;flex-wrap:wrap;gap:.4rem;background:#fff;border-radius:99px;padding:.45rem .6rem;margin:.3rem 0 0}.tcab-soc a{width:30px;height:30px;border-radius:50%;background:#111;color:#fff!important;display:flex;align-items:center;justify-content:center;font-size:.9rem}
.tcab-grid{display:grid;grid-template-columns:1fr 400px;gap:1.8rem;align-items:start;margin-top:1.6rem}
.tcab-main{display:flex;flex-direction:column;gap:2rem;min-width:0}
.tcab-hon{display:grid;grid-template-columns:1.3fr 1fr;gap:1.2rem;background:#f6eedd;border:1px solid #ead9b8;border-radius:18px;padding:1.4rem}
.tcab-hon h2{font-size:1.6rem!important;margin:.2rem 0 .5rem}.tcab-hon p{color:#444;line-height:1.6;margin:0 0 .6rem}.tcab-hon ul{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:.6rem;font-size:.86rem}
.tcab-hon li{display:flex;gap:.5rem;align-items:center}.tcab-hon li svg{width:22px;height:22px;padding:4px;border-radius:50%;background:#B8893E;color:#fff;flex:0 0 22px}
.tcab-lnk{color:#6E1D2D!important;font-weight:700;text-decoration:none!important;display:inline-flex;gap:.35rem;align-items:center}
.tcab-fee{display:flex;gap:.4rem;align-items:flex-start;background:#fff;border-radius:10px;padding:.6rem .8rem;font-size:.86rem}
.tcab-songs,.tcab-sc{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:14px}
.tcab-sc{margin-bottom:2rem}
.tcab-song{text-decoration:none!important;color:#222!important}.tcab-song .im{position:relative;display:block;aspect-ratio:1;border-radius:12px;background:#ddd center/cover;margin-bottom:.45rem;box-shadow:0 8px 20px rgba(0,0,0,.1)}
.tcab-song .pb{position:absolute;right:10px;bottom:10px;width:34px;height:34px;border-radius:50%;background:#fff;color:#22301C;box-shadow:0 4px 12px rgba(0,0,0,.2)}
.tcab-song b{display:block;font-size:.88rem}.tcab-song small{color:#777;font-size:.74rem}
.tcab-types{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:12px}
.tcab-type{background:#FFFDF8;border:1px solid #E6D9BD;border-radius:14px;padding:1rem .5rem;display:flex;flex-direction:column;align-items:center;gap:.5rem;font:600 .82rem Montserrat,sans-serif;color:#2b2f25;cursor:pointer;transition:all .2s;text-align:center}
.tcab-type span{color:#6E1D2D}.tcab-type svg{width:30px;height:30px}
.tcab-type:hover,.tcab-type.on{border-color:#6E1D2D;box-shadow:0 8px 20px rgba(110,29,45,.12)}.tcab-type.on{background:#f8ecec}
.tcab-vids{background:#f6eedd;border-radius:18px;padding:1.2rem}.tcab-vg{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px}
.tcab-vids h2 svg{color:#E62117}
.tcab-steps{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(4,1fr);gap:1rem;text-align:center}
.tcab-steps li{display:flex;flex-direction:column;align-items:center;gap:.35rem;position:relative}.tcab-steps .n{width:40px;height:40px;border-radius:50%;background:#6E1D2D;color:#fff;font-weight:700;display:flex;align-items:center;justify-content:center}
.tcab-steps b{font-size:.95rem}.tcab-steps small{color:#666;font-size:.8rem;line-height:1.45}
.tcab-faq{display:grid;grid-template-columns:1fr 1fr;gap:.6rem}
.tcab-faq details{background:#FFFDF8;border:1px solid #E6D9BD;border-radius:12px;padding:.75rem 1rem}.tcab-faq summary{cursor:pointer;font-weight:600;font-size:.9rem}.tcab-faq p{margin:.6rem 0 0;color:#555;font-size:.88rem;line-height:1.55}
.tcab-side{position:sticky;top:calc(var(--tcap-top,0px) + 12px);max-height:calc(100vh - var(--tcap-top,0px) - 24px);overflow:auto;border-radius:18px;scrollbar-width:thin}
.tcab-card{background:#FFFDF8;border:1px solid #E6D9BD;border-radius:18px;padding:1.3rem;box-shadow:0 10px 30px rgba(31,58,36,.08)}
.tcab-card h2{font-size:1.8rem!important}.tcab-small{color:#666;font-size:.86rem;margin:.3rem 0 1rem}
.tcab-form h3{font-size:1.05rem!important;margin:1.2rem 0 .6rem;padding-top:.8rem;border-top:1px solid #efe6d2;color:#22301C}
.tcab-form h3:first-of-type{border:0;padding-top:0;margin-top:.4rem}
.tcab-form .tcap-fld{margin:0 0 .75rem}
.tcab-2{display:grid;grid-template-columns:1fr 1fr;gap:0 .7rem}.tcab-2.cond{display:none}.tcab-2.cond.show{display:grid}
.tcab-note{display:flex;gap:.6rem;background:#f6eedd;border-radius:12px;padding:.75rem .85rem;margin:0 0 .8rem;font-size:.8rem;color:#4a432f}.tcab-note svg{color:#B8893E;flex:0 0 auto;margin-top:.15rem}.tcab-note p{margin:0;line-height:1.5}
.tcab-submit{width:100%;justify-content:center;padding:1rem;font-size:1rem;margin-top:.4rem}
.tcab-gate{text-align:center}.tcab-gate p{color:#555}
.tcab-diff{margin-top:2.4rem;display:flex;justify-content:space-between;align-items:center;gap:1rem;flex-wrap:wrap;background:linear-gradient(110deg,#4d1220,#6E1D2D);border-radius:18px;padding:1.6rem 2rem;color:#fff}
.tcab-diff h2{color:#fff!important;font-size:1.7rem!important}.tcab-diff p{margin:.3rem 0 0;opacity:.85}
@media(max-width:1100px){.tcab-grid{grid-template-columns:1fr}.tcab-side{position:static;max-height:none;overflow:visible;order:-1}.tcab-hin{grid-template-columns:1fr}.tcab-hph{max-width:620px}}
@media(max-width:760px){.tcab-hon{grid-template-columns:1fr}.tcab-songs,.tcab-sc,.tcab-vg{grid-template-columns:repeat(2,minmax(0,1fr))}.tcab-types{grid-template-columns:repeat(2,minmax(0,1fr))}.tcab-steps{grid-template-columns:1fr 1fr}.tcab-faq{grid-template-columns:1fr}.tcab-hph{grid-template-columns:1fr}.tcab-frame{max-width:320px;margin:0 auto}.tcab-ti{justify-content:center}}`;

export const TCAB_JS = String.raw`(function(){var sel=document.querySelector('#tcab-bform [name="b[event_type]"]');function pick(t){if(!sel)return;sel.value=t;sel.dispatchEvent(new Event("change",{bubbles:true}));document.querySelectorAll(".tcab-type").forEach(function(b){b.classList.toggle("on",b.dataset.type===t)});var c=document.getElementById("book");if(c)c.scrollIntoView({behavior:"smooth",block:"start"});setTimeout(function(){sel.focus()},500);}document.querySelectorAll(".tcab-type,.tcab-tic").forEach(function(b){b.addEventListener("click",function(){pick(b.dataset.type)})});if(sel)sel.addEventListener("change",function(){document.querySelectorAll(".tcab-type").forEach(function(b){b.classList.toggle("on",b.dataset.type===sel.value)})});
var f=document.getElementById("tcab-bform");if(!f)return;var $=function(s){return f.querySelector(s)};
function V(n){var e=f.querySelector('[name="b['+n+']"]');return e?e.value:"";}
function cond(){f.querySelectorAll(".c-ticket").forEach(function(x){x.classList.toggle("show",V("admission")==="Ticketed (paid)")});f.querySelectorAll(".c-flight").forEach(function(x){x.classList.toggle("show",/^(Yes|Partly)/.test(V("flights")))});f.querySelectorAll(".c-hotel").forEach(function(x){x.classList.toggle("show",/^Yes/.test(V("accommodation")))});f.querySelectorAll(".c-perdiem").forEach(function(x){x.classList.toggle("show",/[Pp]er diem/.test(V("feeding")))});var M=JSON.parse(f.dataset.mins||"{}"),cu=V("currency")||"USD",mn=M[cu]||1000;f.querySelectorAll(".tcab-min").forEach(function(x){x.textContent=cu+" "+mn.toLocaleString()});var fa=f.querySelector(".tcap-money input");if(fa){fa.min=mn;fa.placeholder="Minimum "+cu+" "+mn.toLocaleString();}}
f.addEventListener("change",cond);cond();
function mark(fl){f.querySelectorAll(".err").forEach(function(x){x.classList.remove("err")});fl.forEach(function(k){var el=f.querySelector('[name="b['+k+']"],[name="'+k+'"]');if(!el)return;var l=el.closest(".tcap-fld");if(l)l.classList.add("err");if(k==="fee_amount")el.closest(".tcap-money").classList.add("err");});var first=f.querySelector(".err");if(first)first.scrollIntoView({behavior:"smooth",block:"center"});}
f.addEventListener("submit",function(e){e.preventDefault();var miss=[];f.querySelectorAll("[required]").forEach(function(el){var l=el.closest(".tcap-fld");if(l&&l.classList.contains("cond")&&!l.classList.contains("show"))return;if(el.type==="checkbox"?!el.checked:!el.value.trim()){var m=el.name.match(/\[(.+)\]/);miss.push(m?m[1]:el.name);}});var M2=JSON.parse(f.dataset.mins||"{}"),cu2=V("currency")||"USD",mn2=M2[cu2]||1000,amt=parseFloat(V("fee_amount").replace(/[^0-9.]/g,""));var low=V("fee_amount").trim()&&!(amt>=mn2);if(!V("fee_amount").trim()||low)miss.push("fee_amount");mark(miss);var msg=$(".tcap-msg");if(miss.length){msg.textContent=low?"The minimum honorarium is "+cu2+" "+mn2.toLocaleString()+" (or local equivalent).":"Please complete the highlighted fields.";return;}
var btn=$(".tcab-submit"),old=btn.innerHTML;btn.disabled=true;btn.textContent="Sending…";var nf=new FormData();nf.append("action","tcar_nonce");
fetch(TCAP.ajax,{method:"POST",body:nf,credentials:"same-origin"}).then(function(r){return r.json()}).then(function(j){var d=new FormData(f);d.append("action","tcar_book");d.append("n",j.data.n);d.append("artist",TCAP.artist);return fetch(TCAP.ajax,{method:"POST",body:d,credentials:"same-origin"})}).then(function(r){return r.json()}).then(function(j){if(j.success){f.hidden=true;var dn=f.parentNode.querySelector(".tcap-done");dn.hidden=false;dn.querySelector("#tcap-status").href=j.data.status;dn.scrollIntoView({behavior:"smooth",block:"center"});}else{btn.disabled=false;btn.innerHTML=old;mark((j.data&&j.data.fields)||[]);msg.textContent=(j.data&&j.data.msg)||"Something went wrong.";}}).catch(function(){btn.disabled=false;btn.innerHTML=old;msg.textContent="Network error. Please try again.";});});})();`;

export const TCAD_CSS = String.raw`.tcad{--g:#22301C;--w:#6E1D2D;--gold:#B8893E;--l:#E6D9BD;font-family:Montserrat,sans-serif;color:var(--g);max-width:1100px;margin:0 auto}.tcad h2,.tcad h3{font-family:"Playfair Display",serif!important;color:var(--g);margin:0}.tcad-k{margin:0 0 .2rem;font-size:.72rem;letter-spacing:.16em;text-transform:uppercase;color:var(--gold);font-weight:700}.tcad-card{background:#FFFDF8;border:1px solid var(--l);border-radius:16px;padding:1.3rem;margin:0 0 1rem;box-shadow:0 6px 18px rgba(34,48,28,.06)}.tcad-c{text-align:center;max-width:560px;margin:2rem auto}.tcad-btn{display:inline-block;background:var(--w);color:#fff!important;border:0;border-radius:99px;padding:.75rem 1.6rem;font-weight:700;text-decoration:none!important;cursor:pointer}.tcad-s{font-size:.88rem;color:#666}.tcad-ok{background:#dcf5e3;color:#14612f;border-radius:10px;padding:.7rem 1rem;font-weight:600}.tcad-hd{display:flex;justify-content:space-between;align-items:flex-end;gap:1rem;flex-wrap:wrap;margin:1.6rem 0 1rem}.tcad-f{display:flex;flex-wrap:wrap;gap:.35rem}.tcad-f button{border:1px solid var(--l);background:#fff;border-radius:99px;padding:.45rem .9rem;font-weight:600;font-size:.85rem;cursor:pointer;color:var(--g)}.tcad-f button.on{background:var(--g);color:#fff;border-color:var(--g)}.tcad-f span{opacity:.7;margin-left:.2rem}.tcad-bh{display:flex;justify-content:space-between;gap:1rem;flex-wrap:wrap}.tcad-bh h3{font-size:1.3rem}.tcad-chips{display:flex;flex-wrap:wrap;gap:.35rem;margin:.5rem 0 0}.tcad-chips span{background:#f3ecdc;border-radius:99px;padding:.2rem .65rem;font-size:.8rem}.tcad-offer{text-align:right}.tcad-offer small{display:block;color:#777;font-size:.72rem;text-transform:uppercase;letter-spacing:.1em}.tcad-offer b{font-size:1.15rem;color:var(--w)}.tcad-cover{display:flex;flex-wrap:wrap;gap:.5rem;margin:.8rem 0}.tcad-cover span{font-size:.82rem;font-weight:600;border-radius:8px;padding:.25rem .6rem}.tcad-cover .y{background:#e5f3e9;color:#1f5a32}.tcad-cover .n{background:#f6e7e7;color:#8b2a2a}.tcad details summary{cursor:pointer;font-weight:700;color:var(--w);margin:.4rem 0}.tcad-empty{color:#666}.tcad-pfh{display:flex;gap:1rem;align-items:center;margin:0 0 1rem}.tcad-av{width:64px;height:64px;border-radius:50%;background:#eee center/cover;border:3px solid var(--gold)}.tcad-pf label{display:block;font-weight:600;font-size:.88rem;margin:0 0 .8rem}.tcad-pf input[type=text],.tcad-pf input:not([type]),.tcad-pf input[type=url],.tcad-pf textarea{display:block;width:100%;margin-top:.3rem;padding:.6rem .75rem;border:1px solid #d8ccb0;border-radius:10px;font:inherit;font-weight:400;background:#fff}.tcad-pf small{font-weight:400;color:#777}.tcad-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:0 1rem}.tcad fieldset{border:1px solid var(--l);border-radius:12px;padding:1rem;margin:0 0 1rem}.tcad legend{font-weight:700;padding:0 .4rem}.tcad-chk{display:flex!important;gap:.5rem;align-items:center}.tcad-gal{display:flex;flex-wrap:wrap;gap:.6rem}.tcad-gal label{font-weight:400;font-size:.8rem;text-align:center}.tcad-gal img{display:block;width:84px;height:84px;object-fit:cover;border-radius:8px}@media(max-width:700px){.tcad-grid{grid-template-columns:1fr}.tcad-offer{text-align:left}}`;

export const TCAD_JS = String.raw`document.querySelectorAll('.tcad-f button').forEach(function(b){b.addEventListener('click',function(){document.querySelectorAll('.tcad-f button').forEach(function(x){x.classList.toggle('on',x===b)});var f=b.getAttribute('data-f');document.querySelectorAll('.tcad-b').forEach(function(c){c.style.display=(f==='all'||c.getAttribute('data-status')===f)?'':'none'});});});(function(){var f=document.querySelector('.tcad-f button.on');if(f)f.click();})();`;

export const TCAR_ADMIN_CSS = String.raw`.tcar-pill{display:inline-block;padding:2px 9px;border-radius:99px;font-size:12px;font-weight:600;background:#eee;color:#333}.tcar-pill.s-pending{background:#fff3cd;color:#7a5b00}.tcar-pill.s-info{background:#e6f0ff;color:#1d4ed8}.tcar-pill.s-accepted,.tcar-pill.s-approved{background:#dcf5e3;color:#14612f}.tcar-pill.s-declined{background:#fde2e2;color:#9b1c1c}.tcar-dt{width:100%;border-collapse:collapse;margin:0 0 14px}.tcar-dt th{width:190px;text-align:left;vertical-align:top;padding:6px 8px;color:#555;font-weight:600;border-bottom:1px solid #eee}.tcar-dt td{padding:6px 8px;border-bottom:1px solid #eee}.tcar-dec label{display:block;margin:10px 0;font-weight:600}.tcar-dec textarea,.tcar-dec input[type=text]{display:block;width:100%;margin-top:4px;padding:8px;border:1px solid #ccc;border-radius:8px;font-weight:400}.tcar-btns{display:flex;flex-wrap:wrap;gap:8px;margin:8px 0}.tcar-b{border:0;border-radius:99px;padding:9px 18px;font-weight:700;cursor:pointer;color:#fff}.tcar-b.ok{background:#1f5a32}.tcar-b.info{background:#1d4ed8}.tcar-b.no{background:#9b1c1c}.tcar-out{font-weight:600}.tcar-hist li{margin:0 0 8px}`;

export const TCAR_DEC_JS = String.raw`(function(){var N='',U='/api/artists/';document.addEventListener('click',function(e){var b=e.target.closest('.tcar-b');if(!b)return;var w=b.closest('.tcar-dec'),d=b.getAttribute('data-d'),m=w.querySelector('.tcar-m').value,c=w.querySelector('.tcar-counter').value,o=w.querySelector('.tcar-out');if(d==='declined'&&!confirm('Decline this booking request? The organiser will be emailed.'))return;if(d==='accepted'&&!confirm('Accept this booking request? The organiser will be emailed.'))return;var f=new FormData();f.append('action','tcar_decide');f.append('n',N);f.append('b',w.getAttribute('data-b'));f.append('d',d);f.append('m',m);f.append('counter',c);o.textContent='Saving…';fetch(U,{method:'POST',body:f,credentials:'same-origin'}).then(function(r){return r.json()}).then(function(j){if(j.success){o.textContent='Saved. The organiser has been emailed.';var p=w.querySelector('.tcar-pill');p.className='tcar-pill s-'+j.data.status;p.textContent=j.data.label;var card=w.closest('[data-status]');if(card)card.setAttribute('data-status',j.data.status);}else{o.textContent=(j.data&&j.data.msg)||'Something went wrong.';}}).catch(function(){o.textContent='Network error, please try again.';});});})();`;

export const TCSC_CSS = String.raw`.tcsc .tcsc-h{font-size:.85rem;color:#666;margin:0 0 .8rem}.tcsc-bar,.tcsc-link{display:flex;gap:.5rem;flex-wrap:wrap;margin:0 0 .6rem}.tcsc-src{display:flex;border:1px solid #d8ccb0;border-radius:99px;overflow:hidden}.tcsc-src button{border:0;background:#fff;padding:.55rem .9rem;font-weight:600;cursor:pointer}.tcsc-src button.on{background:#22301C;color:#fff}.tcsc-q,.tcsc-u{flex:1;min-width:200px;padding:.6rem .8rem;border:1px solid #d8ccb0;border-radius:10px}.tcsc-add{border:1px solid #22301C;background:#fff;color:#22301C;border-radius:99px;padding:.55rem 1rem;font-weight:700;cursor:pointer}.tcsc-msg{font-weight:600;color:#6E1D2D;min-height:1em;margin:.2rem 0}.tcsc-res{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:.5rem;margin:0 0 1rem}.tcsc-it{display:flex;gap:.6rem;align-items:center;border:1px solid #eadfc8;border-radius:12px;padding:.45rem;background:#fff}.tcsc-it img{width:52px;height:52px;object-fit:cover;border-radius:8px;flex:0 0 52px}.tcsc-it div{flex:1;min-width:0}.tcsc-it b{display:block;font-size:.85rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.tcsc-it small{display:block;font-size:.72rem;color:#777;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.tcsc-it button{border:0;background:#f3ecdc;border-radius:8px;padding:.35rem .55rem;cursor:pointer;font-weight:700}.tcsc-it .ty{font-size:.62rem;text-transform:uppercase;letter-spacing:.08em;color:#B8893E;font-weight:700}.tcsc-list{list-style:none;margin:0 0 .8rem;padding:0;display:grid;gap:.4rem}.tcsc h4{margin:.6rem 0 .5rem;font-size:1rem}`;

export const TCSC_JS = String.raw`(function(){var N="",U="/api/artists/";function esc(s){return String(s||"").replace(/[&<>"]/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;"}[c]})}
document.querySelectorAll(".tcsc").forEach(function(w){var aid=w.dataset.aid,items=JSON.parse(w.dataset.items||"[]"),src="apple",res=w.querySelector(".tcsc-res"),list=w.querySelector(".tcsc-list"),msg=w.querySelector(".tcsc-msg"),found=[];
function row(it,acts){return "<div class=\"tcsc-it\"><img src=\""+esc(it.art)+"\" alt=\"\"><div><span class=\"ty\">"+esc(it.type)+" · "+esc(it.src)+"</span><b>"+esc(it.title)+"</b><small>"+esc(it.sub)+"</small></div>"+acts+"</div>";}
function draw(){list.innerHTML=items.map(function(it,i){return "<li>"+row(it,"<button type=\"button\" data-up=\""+i+"\" title=\"Move up\">↑</button><button type=\"button\" data-rm=\""+i+"\" title=\"Remove\">✕</button>")+"</li>"}).join("")||"<li><small>Nothing selected yet.</small></li>";w.querySelector(".tcsc-n").textContent="("+items.length+"/8)";}
function add(it){if(items.length>=8){msg.textContent="You can feature up to 8 items.";return;}if(items.some(function(x){return x.url===it.url})){msg.textContent="Already added.";return;}items.push(it);draw();msg.textContent="Added. Remember to save.";}
function post(d){var f=new FormData();f.append("n",N);f.append("artist",aid);for(var k in d)f.append(k,d[k]);return fetch(U,{method:"POST",body:f,credentials:"same-origin"}).then(function(r){return r.json()});}
w.querySelectorAll(".tcsc-src button").forEach(function(b){b.addEventListener("click",function(){w.querySelectorAll(".tcsc-src button").forEach(function(x){x.classList.toggle("on",x===b)});src=b.dataset.src;});});
function search(){msg.textContent="Searching…";res.innerHTML="";post({action:"tcar_sc_search",q:w.querySelector(".tcsc-q").value,src:src}).then(function(j){if(!j.success){msg.textContent=(j.data&&j.data.msg)||"Search failed.";return;}found=j.data.items;msg.textContent=found.length?"Click + to add.":"No results. Try another title or paste a link.";res.innerHTML=found.map(function(it,i){return row(it,"<button type=\"button\" data-add=\""+i+"\">+ Add</button>")}).join("");});}
w.querySelector(".tcsc-go").addEventListener("click",search);w.querySelector(".tcsc-q").addEventListener("keydown",function(e){if(e.key==="Enter"){e.preventDefault();search();}});
w.querySelector(".tcsc-add").addEventListener("click",function(){var u=w.querySelector(".tcsc-u");if(!u.value.trim())return;msg.textContent="Reading link…";post({action:"tcar_sc_link",url:u.value.trim()}).then(function(j){if(j.success){add(j.data.item);u.value="";}else msg.textContent=(j.data&&j.data.msg)||"Could not read link.";});});
w.addEventListener("click",function(e){var b=e.target.closest("button");if(!b)return;if(b.dataset.add!==undefined){add(found[+b.dataset.add]);}if(b.dataset.rm!==undefined){items.splice(+b.dataset.rm,1);draw();msg.textContent="Removed. Remember to save.";}if(b.dataset.up!==undefined){var i=+b.dataset.up;if(i>0){var t=items[i-1];items[i-1]=items[i];items[i]=t;draw();}}});
w.querySelector(".tcsc-save").addEventListener("click",function(){msg.textContent="Saving…";post({action:"tcar_sc_save",items:JSON.stringify(items)}).then(function(j){msg.textContent=j.success?"Showcase saved ("+j.data.n+" items).":((j.data&&j.data.msg)||"Could not save.");});});
draw();});})();`;
