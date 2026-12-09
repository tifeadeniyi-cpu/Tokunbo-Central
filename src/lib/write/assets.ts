/* Write for Tokunbo assets, copied verbatim from the WordPress snippets: 221 (tcwu dashboard styles + script),
   233 (tcwv 2026 dashboard layout) and 222 (tcwp author page). The scripts post to /api/write/ instead of admin-ajax. */
export const WU_CSS = String.raw`
.tcwu-page .entry-hero,.tcwu-page .entry-header,.tcwu-page .page-title{display:none!important}
.tcwu-page .content-container.site-container{max-width:1240px!important}
.tcwu-page .entry-content-wrap{padding:0!important}
.tcwu-page .content-area{margin:24px 0 56px!important}
.tcwu{--g:#1f4d36;--g2:#2e6b4b;--gl:#e4efe7;--w:#7a1a31;--w2:#5f1426;--wl:#f7e9ec;--au:#e7c873;--ink:#1d2a22;--mu:#6b7268;--ln:#ebe7dd;--bg:#faf8f3;font-family:Montserrat,system-ui,sans-serif;color:var(--ink);font-size:15px}
.tcwu *{box-sizing:border-box}
.tcwu [hidden]{display:none!important}
.tcwu h1,.tcwu h2,.tcwu h3{color:var(--ink);margin:0;letter-spacing:-.01em}
.tcwu h2{font-size:22px!important;line-height:1.2!important}
.tcwu h3{font:700 16px/1.3 Montserrat,system-ui,sans-serif!important}
.tcwu p{margin:0}
.tcwr-i{width:18px;height:18px;flex:none;display:inline-block;vertical-align:middle}
.tcwu .eye{font-size:12px;font-weight:800;letter-spacing:.14em;text-transform:uppercase;color:var(--w);margin-bottom:8px}
.tcwu .btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;padding:12px 20px;border-radius:999px;font:700 14px/1.1 Montserrat,system-ui,sans-serif;text-decoration:none!important;border:1.5px solid transparent;cursor:pointer;transition:.15s}
.tcwu .btn.w{background:var(--w);color:#fff!important}.tcwu .btn.w:hover{background:var(--w2)}
.tcwu .btn.gh{background:#fff;color:var(--ink)!important;border-color:var(--ln)}.tcwu .btn.gh:hover{border-color:var(--g)}
.tcwu .btn.sm{padding:9px 14px;font-size:13px}.tcwu .btn.full{width:100%}
.tcwu .btn[disabled]{opacity:.6;cursor:wait}
.tcwu .lnk{background:none;border:0;padding:6px 4px;color:var(--mu);font:600 13px Montserrat,system-ui,sans-serif;cursor:pointer;text-decoration:underline;text-underline-offset:3px}
.tcwu .card{background:#fff;border:1px solid var(--ln);border-radius:18px;padding:22px}
.tcwu .card.em{text-align:center;color:var(--mu);display:flex;flex-direction:column;align-items:center;gap:12px;padding:40px 20px}
.tcwu .card.em .tcwr-i{width:34px;height:34px;color:var(--g2)}
.tcwu .em{color:var(--mu)}
.tcwu .lead{color:var(--mu);font-size:14px;line-height:1.5;margin:6px 0 16px!important}
.tcwu .pill{display:inline-flex;align-items:center;gap:5px;padding:4px 10px;border-radius:999px;font-size:11.5px;font-weight:700;white-space:nowrap}
.tcwu .pill .tcwr-i{width:13px;height:13px}
.tcwu .pill.dr{background:#f0eee8;color:#555}.tcwu .pill.pe{background:#fff3d6;color:#7a5600}.tcwu .pill.fu{background:#e5efff;color:#1d4f9a}.tcwu .pill.li{background:var(--gl);color:var(--g)}.tcwu .pill.rt{background:var(--wl);color:var(--w)}
.tcwu .note{display:flex;gap:10px;align-items:flex-start;padding:14px 16px;border-radius:14px;margin:0 0 18px;font-size:14px;line-height:1.5}
.tcwu .note.ok{background:var(--gl);color:var(--g)}.tcwu .note.wa{background:#fff6e0;color:#6d4c00}
.tcwu .note a{color:inherit;font-weight:700}
.tcwu .msg{font-size:13.5px;font-weight:600;margin-top:10px!important;min-height:1em}
.tcwu .msg.ok{color:var(--g2)}.tcwu .msg.er{color:#b42318}
.tcwu label{display:flex;flex-direction:column;gap:6px;font-size:13px;font-weight:700;color:var(--ink);margin:0 0 14px}
.tcwu label small{font-weight:500;color:var(--mu)}
.tcwu input:not([type=checkbox]):not([type=radio]),.tcwu select,.tcwu textarea{width:100%;padding:11px 13px;border:1px solid #ddd6c6;border-radius:11px;font:500 14.5px Montserrat,system-ui,sans-serif;color:var(--ink);background:#fff;box-shadow:none;height:auto}
.tcwu input:focus,.tcwu select:focus,.tcwu textarea:focus,.tcwu .ed:focus{outline:2px solid #b9d3c2;outline-offset:1px;border-color:var(--g2)}
.tcwu fieldset{border:0;padding:0;margin:0 0 14px}.tcwu legend{font-size:13px;font-weight:700;margin-bottom:8px;padding:0}
.tcwu .chips{display:flex;flex-wrap:wrap;gap:8px}
.tcwu .cp{display:inline-flex;margin:0}.tcwu .cp input{position:absolute;opacity:0;pointer-events:none}
.tcwu .cp span{padding:7px 13px;border-radius:999px;border:1.5px solid var(--ln);font-size:12.5px;font-weight:600;cursor:pointer;background:#fff}
.tcwu .cp input:checked+span{background:var(--g);border-color:var(--g);color:#fff}
.tcwu .cp input:focus-visible+span{outline:2px solid var(--g2)}
.tcwu .ag{flex-direction:row;align-items:flex-start;gap:10px;font-weight:600}
/* landing */
.tcwu-land{display:flex;flex-direction:column;gap:22px}
.tcwu-land .lh{display:grid;grid-template-columns:minmax(0,1.2fr) minmax(0,.8fr);gap:30px;align-items:center;background:linear-gradient(135deg,#fbf6ec,#eef4ef);border:1px solid var(--ln);border-radius:24px;padding:40px}
.tcwu-land h1{font-size:clamp(30px,4vw,46px)!important;line-height:1.08!important}
.tcwu-land h1 em{font-style:normal;color:var(--g)}
.tcwu-land .sub{font-size:16px;line-height:1.6;color:#46514a;margin:14px 0 22px!important;max-width:560px}
.tcwu-land .bn{list-style:none;margin:0 0 24px;padding:0;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px}
.tcwu-land .bn li{display:grid;grid-template-columns:40px 1fr;column-gap:12px;row-gap:2px;align-items:start}
.tcwu-land .bn li span{grid-row:span 2;width:40px;height:40px;border-radius:12px;background:#fff;color:var(--g);display:grid;place-items:center;box-shadow:0 2px 8px rgba(0,0,0,.05)}
.tcwu-land .bn b{font-size:14px}.tcwu-land .bn small{font-size:12.5px;color:var(--mu);line-height:1.4}
.tcwu-land .bt{display:flex;gap:12px;flex-wrap:wrap}
.tcwu-land .art .cd{position:relative;background:#fff;border-radius:20px;padding:22px;box-shadow:0 24px 50px -30px rgba(31,77,54,.5);display:flex;flex-direction:column;gap:10px}
.tcwu-land .art i{display:block;height:10px;border-radius:6px;background:#efe9dc}
.tcwu-land .art i.a{width:40%;height:14px;background:var(--w);opacity:.85}.tcwu-land .art i.b{width:92%}.tcwu-land .art i.c{width:80%}.tcwu-land .art i.d{width:60%}
.tcwu-land .art .st{display:flex;align-items:center;gap:8px;margin-top:10px;font-size:13px;color:var(--g)}
.tcwu-land .art .bars{display:flex;align-items:flex-end;gap:8px;height:110px}
.tcwu-land .art .bars i{flex:1;background:linear-gradient(180deg,var(--g2),var(--g));border-radius:6px 6px 2px 2px}
.tcwu-land .hw,.tcwu-land .gl,.tcwu-land .jf{background:#fff;border:1px solid var(--ln);border-radius:20px;padding:28px}
.tcwu-land .hw ol{list-style:none;margin:16px 0 0;padding:0;display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:16px}
.tcwu-land .hw li{display:flex;gap:12px}
.tcwu-land .hw li>b{width:34px;height:34px;flex:none;border-radius:50%;background:var(--wl);color:var(--w);display:grid;place-items:center;font-size:14px}
.tcwu-land .hw strong{display:block;font-size:14px;margin-bottom:3px}.tcwu-land .hw li span{font-size:13px;color:var(--mu);line-height:1.45}
.tcwu-land .gl ul{list-style:none;margin:14px 0 0;padding:0;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px 24px}
.tcwu-land .gl li{display:flex;gap:10px;font-size:14px;line-height:1.5;color:#3d4a40}.tcwu-land .gl .tcwr-i{color:var(--g2);margin-top:2px}
.tcwu-land .jf{max-width:760px}
/* dashboard */
.tcwu-dash .top{display:flex;align-items:center;gap:18px;background:linear-gradient(135deg,#1f4d36,#2e6b4b);color:#fff;border-radius:22px;padding:24px 26px;margin-bottom:16px}
.tcwu-dash .top .av{width:72px;height:72px;border-radius:50%;border:3px solid rgba(255,255,255,.6);flex:none}
.tcwu-dash .top .who{flex:1;min-width:0}
.tcwu-dash .top .eye{color:var(--au);margin-bottom:4px}
.tcwu-dash .top h1{color:#fff!important;font-size:26px!important;line-height:1.15!important}
.tcwu-dash .top .who p{display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin-top:8px}
.tcwu-dash .top .hl{font-size:13.5px;opacity:.85}
.tcwu-dash .top .ac{display:flex;gap:10px;flex-wrap:wrap}
.tcwu-dash .top .btn.gh{background:rgba(255,255,255,.12);border-color:rgba(255,255,255,.3);color:#fff!important}
.tcwu-dash .top .btn.w{background:var(--au);color:var(--ink)!important}
.tcwu-dash .tabs{display:flex;gap:6px;background:#fff;border:1px solid var(--ln);border-radius:16px;padding:6px;margin-bottom:20px;overflow-x:auto;scrollbar-width:none}
.tcwu-dash .tabs::-webkit-scrollbar{display:none}
.tcwu-dash .tabs a{display:inline-flex;align-items:center;gap:8px;padding:10px 16px;border-radius:12px;font-weight:700;font-size:14px;color:var(--ink)!important;text-decoration:none!important;white-space:nowrap}
.tcwu-dash .tabs a:hover{background:var(--bg)}
.tcwu-dash .tabs a.on{background:var(--wl);color:var(--w)!important}
.tcwu-dash .pane{display:flex;flex-direction:column;gap:18px}
.tcwu-dash .rg{display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap}
.tcwu-dash .seg{display:inline-flex;background:#f1eee6;border-radius:999px;padding:4px;gap:2px;flex-wrap:wrap}
.tcwu-dash .seg a{padding:7px 14px;border-radius:999px;font-size:13px;font-weight:700;color:#4b554d!important;text-decoration:none!important}
.tcwu-dash .seg a.on{background:#fff;color:var(--ink)!important;box-shadow:0 1px 4px rgba(0,0,0,.08)}
.tcwu-dash .seg a b{background:var(--w);color:#fff;border-radius:999px;padding:1px 7px;font-size:11px;margin-left:4px}
.tcwu-dash .tiles{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:12px}
.tcwu-dash .tl{background:#fff;border:1px solid var(--ln);border-radius:16px;padding:16px;display:flex;flex-direction:column;gap:4px}
.tcwu-dash .tl span{width:34px;height:34px;border-radius:10px;background:var(--gl);color:var(--g);display:grid;place-items:center;margin-bottom:6px}
.tcwu-dash .tl b{font-size:24px;font-weight:800;line-height:1.1}.tcwu-dash .tl small{font-size:12px;color:var(--mu);line-height:1.3}
.tcwu-dash .ch .chh{display:flex;justify-content:space-between;align-items:baseline;margin-bottom:14px}
.tcwu-dash .ch .chh small{color:var(--mu);font-size:12.5px}
.tcwu-dash .bars{display:flex;align-items:flex-end;height:180px;gap:0;border-bottom:1px solid var(--ln)}
.tcwu-dash .bars .b{position:relative;height:100%;display:flex;align-items:flex-end;padding:0 1.5px}
.tcwu-dash .bars i{display:block;width:100%;background:linear-gradient(180deg,#3d8a63,var(--g));border-radius:4px 4px 0 0;min-height:2px}
.tcwu-dash .bars i.z{background:#e9e4d8}
.tcwu-dash .bars em{position:absolute;bottom:calc(100% + 4px);left:50%;transform:translateX(-50%);background:var(--ink);color:#fff;font-style:normal;font-size:11px;padding:3px 7px;border-radius:6px;white-space:nowrap;opacity:0;pointer-events:none;transition:.12s;z-index:2}
.tcwu-dash .bars .b:hover em{opacity:1}
.tcwu-dash .bars .b:hover i{filter:brightness(1.15)}
.tcwu-dash .axs{display:flex;justify-content:space-between;font-size:11.5px;color:var(--mu);margin-top:6px}
.tcwu-dash .fn{font-size:12px;color:var(--mu);margin-top:12px!important}
.tcwu-dash .card .em{margin-top:10px!important}
.tcwu-dash .tb{width:100%;border-collapse:collapse;margin-top:12px;font-size:14px}
.tcwu-dash .tb th{text-align:left;font-size:12px;color:var(--mu);font-weight:700;padding:8px 10px;border-bottom:1px solid var(--ln)}
.tcwu-dash .tb td{padding:12px 10px;border-bottom:1px solid #f2efe8;vertical-align:top}
.tcwu-dash .tb td:not(:first-child),.tcwu-dash .tb th:not(:first-child){text-align:right;white-space:nowrap}
.tcwu-dash .tb td a{color:var(--ink);font-weight:700;text-decoration:none}.tcwu-dash .tb td a:hover{color:var(--w)}
.tcwu-dash .tb td small{display:block;color:var(--mu);font-size:12px;margin-top:2px}
.tcwu-dash .up{list-style:none;margin:12px 0 0;padding:0;display:flex;flex-direction:column;gap:10px}
.tcwu-dash .up li{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
.tcwu-dash .up a{font-weight:700;color:var(--ink);text-decoration:none}.tcwu-dash .up small{color:var(--mu);font-size:12.5px}
/* story list */
.tcwu-dash .sl{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:12px}
.tcwu-dash .si{display:flex;gap:16px;align-items:center;background:#fff;border:1px solid var(--ln);border-radius:16px;padding:14px}
.tcwu-dash .si .th{width:120px;height:80px;flex:none;border-radius:12px;background:var(--gl) center/cover;display:grid;place-items:center;color:var(--g2)}
.tcwu-dash .si .mi{flex:1;min-width:0}
.tcwu-dash .si .t1{display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin-bottom:6px}
.tcwu-dash .si .t1 small{color:var(--mu);font-size:12.5px}
.tcwu-dash .si h3{font-size:16px!important;overflow:hidden;text-overflow:ellipsis}
.tcwu-dash .si .nt{font-size:13px;background:#fff6e0;color:#6d4c00;border-radius:10px;padding:8px 10px;margin-top:8px!important;line-height:1.45}
.tcwu-dash .si .ms{display:flex;align-items:center;gap:6px;font-size:13px;color:var(--mu);margin-top:6px!important}
.tcwu-dash .si .ms .tcwr-i{width:15px;height:15px}
.tcwu-dash .si .ax{display:flex;gap:8px;align-items:center;margin:0}
.tcwu-dash .ic{width:36px;height:36px;border-radius:50%;border:1px solid var(--ln);background:#fff;color:var(--mu);display:grid;place-items:center;cursor:pointer}
.tcwu-dash .ic:hover{color:#b42318;border-color:#f1c4bf}
/* editor */
.tcwu-ed .wl{display:grid;grid-template-columns:minmax(0,1fr) 320px;gap:22px;align-items:start}
.tcwu-ed .wm{background:#fff;border:1px solid var(--ln);border-radius:20px;padding:26px 28px}
.tcwu-ed .ti{border:0!important;padding:0!important;font:700 32px/1.2 Georgia,serif!important;color:var(--ink)}
.tcwu-ed .dk{border:0!important;padding:10px 0 0!important;font:400 17px/1.5 Montserrat,system-ui,sans-serif!important;color:#55605a!important;resize:vertical}
.tcwu-ed .ti:focus,.tcwu-ed .dk:focus{outline:none!important}
.tcwu-ed .tbar{position:sticky;top:var(--tcwu-top,0px);z-index:5;display:flex;flex-wrap:wrap;gap:4px;margin:16px -8px 0;padding:8px;background:#fff;border-top:1px solid var(--ln);border-bottom:1px solid var(--ln)}
.tcwu-ed .tbar button{min-width:36px;height:36px;padding:0 9px;border-radius:9px;border:0;background:none;color:var(--ink);cursor:pointer;font:700 14px Georgia,serif;display:grid;place-items:center}
.tcwu-ed .tbar button:hover,.tcwu-ed .tbar button.on{background:var(--gl);color:var(--g)}
.tcwu-ed .ed{min-height:420px;padding:18px 2px 8px;font:400 17.5px/1.75 Georgia,serif;color:#24302a;outline:none}
.tcwu-ed .ed:empty:before{content:attr(data-ph);color:#9aa198;font-family:Montserrat,system-ui,sans-serif;font-size:15px}
.tcwu-ed .ed p{margin:0 0 1em}
.tcwu-ed .ed h2{font:700 24px/1.3 Georgia,serif!important;margin:1.2em 0 .5em}
.tcwu-ed .ed h3{font:700 19px/1.35 Georgia,serif!important;margin:1.1em 0 .4em}
.tcwu-ed .ed blockquote{margin:1em 0;padding:4px 0 4px 18px;border-left:4px solid var(--au);font-style:italic;color:#4d574f}
.tcwu-ed .ed img{max-width:100%;height:auto;border-radius:12px;display:block;margin:1em 0}
.tcwu-ed .ed figure{margin:1em 0}
.tcwu-ed .ed a{color:var(--w)}
.tcwu-ed .ed ul,.tcwu-ed .ed ol{margin:0 0 1em 1.4em}
.tcwu-ed .ed .up{opacity:.5}
.tcwu-ed .wc{font-size:12.5px;color:var(--mu);border-top:1px solid var(--ln);padding-top:10px;margin-top:10px!important}
.tcwu-ed .ws{display:flex;flex-direction:column;gap:14px;position:sticky;top:calc(var(--tcwu-top,0px) + 12px)}
.tcwu-ed .bx{background:#fff;border:1px solid var(--ln);border-radius:18px;padding:18px}
.tcwu-ed .bx h3{margin-bottom:12px!important}
.tcwu-ed .cs{display:flex;align-items:center;gap:8px;font-size:13px;color:var(--mu);margin-bottom:12px!important}
.tcwu-ed .rd{flex-direction:row;align-items:flex-start;gap:10px;font-weight:500;padding:10px 12px;border:1.5px solid var(--ln);border-radius:12px;margin:0 0 8px;cursor:pointer}
.tcwu-ed .rd:has(input:checked){border-color:var(--g2);background:#f4f8f5}
.tcwu-ed .rd input{margin-top:3px;accent-color:var(--g)}
.tcwu-ed .rd b{display:block;font-size:13.5px}.tcwu-ed .rd small{display:block;font-size:12px;margin-top:2px}
.tcwu-ed .dt{margin:2px 0 8px}
.tcwu-ed .bb{display:flex;flex-direction:column;gap:8px;margin-top:12px}
.tcwu-ed .pv{display:inline-flex;align-items:center;justify-content:center;gap:6px;font-size:13px;font-weight:700;color:var(--g)!important;text-decoration:none;padding:6px}
.tcwu-ed .hn{font-size:12px;color:var(--mu);line-height:1.45;margin-top:10px!important}
.tcwu-ed .cv{position:relative;aspect-ratio:16/9;border-radius:14px;border:1.5px dashed #d6cfbe;background:var(--bg) center/cover;display:grid;place-items:center;overflow:hidden}
.tcwu-ed .cv.has{border-style:solid;border-color:transparent}
.tcwu-ed .cvb{display:flex;flex-direction:column;align-items:center;gap:6px;background:rgba(255,255,255,.88);border:0;border-radius:12px;padding:10px 14px;font:700 13px Montserrat,system-ui,sans-serif;color:var(--ink);cursor:pointer}
.tcwu-ed .cvx{position:absolute;top:8px;right:8px;width:28px;height:28px;border-radius:50%;border:0;background:rgba(0,0,0,.6);color:#fff;font-size:18px;line-height:1;cursor:pointer}
/* preview */
.tcwu-dash .pvbar{display:flex;align-items:center;gap:12px;background:#fff6e0;border-radius:14px;padding:10px 14px;font-size:13.5px;color:#6d4c00;font-weight:600}
.tcwu-dash .pvbar span{flex:1}
.tcwu-dash .pva{background:#fff;border:1px solid var(--ln);border-radius:20px;padding:36px clamp(18px,5vw,64px);max-width:860px;width:100%;margin:0 auto}
.tcwu-dash .pva h1{font:700 clamp(28px,4vw,40px)/1.15 Georgia,serif!important}
.tcwu-dash .pva .dk{font-size:18px;color:#55605a;line-height:1.5;margin-top:12px!important}
.tcwu-dash .pva .by{font-size:13px;color:var(--mu);margin:14px 0 20px!important}
.tcwu-dash .pva .hi{width:100%;border-radius:16px;margin-bottom:24px}
.tcwu-dash .pva .bd{font:400 18px/1.8 Georgia,serif;color:#24302a}
.tcwu-dash .pva .bd p{margin:0 0 1.1em}.tcwu-dash .pva .bd img{max-width:100%;height:auto;border-radius:12px}
.tcwu-dash .pva .bd iframe{max-width:100%}
/* responses */
.tcwu-dash .rl{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:12px}
.tcwu-dash .ri{display:flex;gap:14px;background:#fff;border:1px solid var(--ln);border-radius:16px;padding:16px}
.tcwu-dash .ri.held{opacity:.7;background:#fbfaf7}
.tcwu-dash .ri .av{width:44px;height:44px;border-radius:50%;flex:none}
.tcwu-dash .ri .rb{flex:1;min-width:0}
.tcwu-dash .rh{display:flex;gap:6px;align-items:center;flex-wrap:wrap;font-size:13.5px;color:var(--mu)}
.tcwu-dash .rh b{color:var(--ink)}.tcwu-dash .rh a{color:var(--w);font-weight:600;text-decoration:none}
.tcwu-dash .rh time{font-size:12px;margin-left:4px}
.tcwu-dash .rt{font-size:14.5px;line-height:1.6;color:#2c3830;margin-top:6px}
.tcwu-dash .rt p{margin:0 0 .6em}
.tcwu-dash .ra{display:flex;gap:10px;align-items:center;margin-top:8px}
.tcwu-dash .rf{margin-top:10px}.tcwu-dash .rf>div{display:flex;gap:8px;align-items:center;margin-top:8px}
.tcwu-dash .rdn{font-size:13px;color:var(--g2);font-weight:700;margin-top:8px!important}
/* profile */
.tcwu-pf{display:flex;flex-direction:column;gap:18px}
.tcwu-pf .pfl{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:18px;align-items:start}
.tcwu-pf .card h3{margin-bottom:6px!important}
.tcwu-pf .avr{display:flex;align-items:center;gap:12px;margin:8px 0 16px;font-size:13px;color:var(--mu)}
.tcwu-pf .avr .av{border-radius:50%}.tcwu-pf .avr a{color:var(--w);font-weight:700}
.tcwu-pf .mr{display:grid;grid-template-columns:28px minmax(0,1.4fr) minmax(0,1fr);gap:8px;align-items:center;margin-bottom:10px}
.tcwu-pf .mr .nm{width:28px;height:28px;border-radius:50%;background:var(--gl);color:var(--g);display:grid;place-items:center;font-weight:800;font-size:12px}
.tcwu-pf .sg{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px 14px}
.tcwu-pf .sf{display:grid;grid-template-columns:34px minmax(0,1fr);grid-template-rows:auto auto;column-gap:10px;row-gap:4px;align-items:center;margin:0}
.tcwu-pf .sic{grid-row:span 2;width:34px;height:34px;border-radius:10px;background:var(--bg);color:var(--g);display:grid;place-items:center;border:1px solid var(--ln)}
.tcwu-pf .sl2{font-size:12px;font-weight:700}
.tcwu-pf .sf input{padding:8px 11px!important;font-size:13.5px!important}
.tcwu-pf .sbar{position:sticky;bottom:12px;display:flex;gap:10px;align-items:center;flex-wrap:wrap;background:#fff;border:1px solid var(--ln);border-radius:16px;padding:12px 14px;box-shadow:0 12px 30px -20px rgba(0,0,0,.4);z-index:5}
.tcwu-pf .sbar .msg{margin:0!important}
.tcwu-toast{position:fixed;left:50%;bottom:24px;transform:translateX(-50%) translateY(20px);background:#1d2a22;color:#fff;padding:12px 18px;border-radius:12px;font:600 14px Montserrat,system-ui,sans-serif;opacity:0;transition:.2s;z-index:99999;max-width:calc(100% - 32px)}
.tcwu-toast.on{opacity:1;transform:translateX(-50%)}
@media (max-width:1100px){.tcwu-dash .tiles{grid-template-columns:repeat(3,minmax(0,1fr))}.tcwu-pf .sg{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media (max-width:980px){.tcwu-ed .wl{grid-template-columns:1fr}.tcwu-ed .ws{position:static}.tcwu-land .lh{grid-template-columns:1fr;padding:28px 22px}.tcwu-land .art{display:none}.tcwu-land .hw ol{grid-template-columns:repeat(2,minmax(0,1fr))}.tcwu-pf .pfl{grid-template-columns:1fr}}
@media (max-width:680px){.tcwu-page .content-area{margin:12px 0 40px!important}
.tcwu-dash .top{flex-wrap:wrap;padding:20px}.tcwu-dash .top .ac{width:100%}.tcwu-dash .top .ac .btn{flex:1}
.tcwu-dash .tiles{grid-template-columns:repeat(2,minmax(0,1fr))}
.tcwu-dash .si{flex-wrap:wrap}.tcwu-dash .si .th{width:84px;height:64px}.tcwu-dash .si .mi{flex:1 1 calc(100% - 100px)}.tcwu-dash .si .ax{width:100%;justify-content:flex-end}
.tcwu-ed .wm{padding:18px 16px}.tcwu-ed .ti{font-size:26px!important}
.tcwu-land .bn,.tcwu-land .gl ul,.tcwu-land .hw ol{grid-template-columns:1fr}.tcwu-land .hw,.tcwu-land .gl,.tcwu-land .jf{padding:20px}
.tcwu-pf .sg{grid-template-columns:1fr}.tcwu-pf .mr{grid-template-columns:28px 1fr}.tcwu-pf .mr input:last-child{grid-column:2}
.tcwu-dash .tb th:nth-child(3),.tcwu-dash .tb td:nth-child(3){display:none}.tcwu-pf .sbar{bottom:78px}}
`;

export const WU_JS = String.raw`
(function(){
var A='/api/write/',N='';
function post(act,fd){fd.append('action',act);fd.append('n',N);return fetch(A,{method:'POST',body:fd,credentials:'same-origin'}).then(function(r){return r.json();}).catch(function(){return {success:false,data:{msg:'Connection problem. Please try again.'}};});}
var T;function toast(m){if(!T){T=document.createElement('div');T.className='tcwu-toast';T.setAttribute('role','status');document.body.appendChild(T);}T.textContent=m;T.classList.add('on');clearTimeout(T._t);T._t=setTimeout(function(){T.classList.remove('on');},3800);}
function err(j){return (j&&j.data&&j.data.msg)||'Something went wrong. Please try again.';}
/* sticky offset under the site header */
function top(){var h=document.querySelector('header.tc-header'),t=0;if(h&&/sticky|fixed/.test(getComputedStyle(h).position)){t=Math.round(h.getBoundingClientRect().height+(parseInt(getComputedStyle(h).top,10)||0));}document.documentElement.style.setProperty('--tcwu-top',t+'px');}
top();window.addEventListener('resize',top);
/* simple forms: join + profile */
document.querySelectorAll('.tcwu-form').forEach(function(f){f.addEventListener('submit',function(e){e.preventDefault();var b=f.querySelector('[type=submit]'),m=f.querySelector('.msg');b.disabled=true;post(f.getAttribute('data-act'),new FormData(f)).then(function(j){b.disabled=false;if(j.success){m.className='msg ok';m.textContent=j.data.msg||'Saved.';toast(j.data.msg||'Saved.');if(j.data.go){location.href=j.data.go;}}else{m.className='msg er';m.textContent=err(j);}});});});
/* delete a story */
document.querySelectorAll('.tcwu .dl').forEach(function(b){b.addEventListener('click',function(){if(!window.confirm('Delete this story? You can ask the editor to restore it within 30 days.'))return;var fd=new FormData();fd.append('id',b.getAttribute('data-id'));post('tcwr_trash',fd).then(function(j){if(j.success){var li=b.closest('li');li.parentNode.removeChild(li);toast(j.data.msg);}else toast(err(j));});});});
/* responses inbox */
document.querySelectorAll('.tcwu .ri').forEach(function(li){
 var f=li.querySelector('.rf'),rb=li.querySelector('.rpb'),hd=li.querySelector('.hd');
 if(rb)rb.addEventListener('click',function(){f.hidden=!f.hidden;if(!f.hidden)f.querySelector('textarea').focus();});
 f.querySelector('.cx').addEventListener('click',function(){f.hidden=true;});
 f.addEventListener('submit',function(e){e.preventDefault();var t=f.querySelector('textarea'),b=f.querySelector('[type=submit]');if(!t.value.trim())return;b.disabled=true;var fd=new FormData();fd.append('post',li.getAttribute('data-post'));fd.append('parent',li.getAttribute('data-id'));fd.append('text',t.value);post('tcwr_fxreply',fd).then(function(j){b.disabled=false;if(j.success){f.hidden=true;t.value='';var p=document.createElement('p');p.className='rdn';p.textContent='✓ Your reply is posted.';li.querySelector('.rb').appendChild(p);if(rb)rb.remove();}else toast(err(j));});});
 if(hd)hd.addEventListener('click',function(){var show=hd.getAttribute('data-show');var fd=new FormData();fd.append('id',li.getAttribute('data-id'));fd.append('show',show);post('tcwr_fxmod',fd).then(function(j){if(j.success){toast(j.data.msg);li.classList.toggle('held',show==='0');hd.setAttribute('data-show',show==='1'?'0':'1');hd.textContent=show==='1'?'Hide':'Show to readers';}else toast(err(j));});});
});
/* editor */
var F=document.querySelector('.tcwu-ed');if(!F)return;
var ED=F.querySelector('.ed'),dirty=false,saving=false,rng=null;
try{document.execCommand('defaultParagraphSeparator',false,'p');}catch(_){}
function mark(){dirty=true;}
function count(){var w=(ED.innerText||'').trim().split(/\s+/).filter(Boolean).length;F.querySelector('.wc .n').textContent=w.toLocaleString();F.querySelector('.wc .r').textContent=Math.max(1,Math.round(w/220));}
count();
['input','change'].forEach(function(ev){F.addEventListener(ev,mark);});ED.addEventListener('input',function(){mark();count();});
function save(){var s=window.getSelection();if(s.rangeCount&&ED.contains(s.anchorNode))rng=s.getRangeAt(0).cloneRange();}
function restore(){ED.focus();if(rng){var s=window.getSelection();s.removeAllRanges();s.addRange(rng);}}
['keyup','mouseup','focus'].forEach(function(ev){ED.addEventListener(ev,function(){save();state();});});
function block(){var s=window.getSelection();if(!s.rangeCount)return '';var n=s.anchorNode;while(n&&n!==ED){if(n.nodeType===1&&/^(H2|H3|BLOCKQUOTE|P|LI)$/.test(n.tagName))return n.tagName.toLowerCase();n=n.parentNode;}return '';}
function state(){var b=block();F.querySelectorAll('.tbar [data-cmd]').forEach(function(x){var c=x.getAttribute('data-cmd'),on=false;try{if(c==='bold'||c==='italic')on=document.queryCommandState(c);}catch(_){}if(c==='h2'||c==='h3')on=b===c;if(c==='quote')on=b==='blockquote';x.classList.toggle('on',on);});}
ED.addEventListener('paste',function(e){var t=(e.clipboardData||window.clipboardData).getData('text/plain');if(!t)return;e.preventDefault();var parts=t.replace(/\r/g,'').split(/\n{2,}/).map(function(s){return s.trim();}).filter(Boolean);
 if(parts.length<2&&!/\n/.test(t)){document.execCommand('insertText',false,t);return;}
 var h=parts.map(function(p){return '<p>'+p.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/\n/g,'<br>')+'</p>';}).join('');document.execCommand('insertHTML',false,h);});
var FI=F.querySelector('.fi');
F.querySelector('.tbar').addEventListener('mousedown',function(e){if(e.target.closest('button'))e.preventDefault();});
F.querySelector('.tbar').addEventListener('click',function(e){var b=e.target.closest('[data-cmd]');if(!b)return;var c=b.getAttribute('data-cmd');restore();
 if(c==='bold'||c==='italic')document.execCommand(c);
 else if(c==='h2'||c==='h3'||c==='quote'){var tag=c==='quote'?'blockquote':c;document.execCommand('formatBlock',false,block()===tag?'p':tag);}
 else if(c==='ul')document.execCommand('insertUnorderedList');
 else if(c==='ol')document.execCommand('insertOrderedList');
 else if(c==='link'){var u=window.prompt('Paste the link address (https://…)');if(u){if(!/^https?:\/\//i.test(u))u='https://'+u;restore();if(window.getSelection().isCollapsed)document.execCommand('insertHTML',false,'<a href="'+u.replace(/"/g,'%22')+'">'+u.replace(/</g,'&lt;')+'</a>');else document.execCommand('createLink',false,u);}}
 else if(c==='image'){save();FI.click();}
 else if(c==='embed'){var v=window.prompt('Paste a YouTube, Vimeo, TikTok, Spotify or SoundCloud link');if(v&&/^https?:\/\//i.test(v.trim())){restore();document.execCommand('insertHTML',false,'<p>'+v.trim().replace(/</g,'&lt;')+'</p><p><br></p>');toast('Added. It will play as an embed when published.');}}
 mark();count();state();});
function upload(file,cb){if(!file)return;if(file.size>8*1024*1024){toast('Images can be up to 8 MB.');return;}var fd=new FormData();fd.append('f',file);fd.append('post',F.getAttribute('data-id')||'0');toast('Uploading image…');post('tcwr_upload',fd).then(function(j){if(j.success){cb(j.data);toast('Image added.');}else toast(err(j));});}
FI.addEventListener('change',function(){var f=FI.files[0];FI.value='';upload(f,function(d){restore();document.execCommand('insertHTML',false,'<figure><img src="'+d.url+'" alt=""></figure><p><br></p>');mark();});});
/* cover image */
var CV=F.querySelector('.cv'),CF=F.querySelector('.cvf'),TH=F.querySelector('[name=thumb]');
function cvUI(url){CV.classList.toggle('has',!!url);CV.style.backgroundImage=url?'url('+url+')':'';CV.querySelector('.cvb span').textContent=url?'Change image':'Upload a cover image';var x=CV.querySelector('.cvx');if(url&&!x){x=document.createElement('button');x.type='button';x.className='cvx';x.setAttribute('aria-label','Remove cover image');x.textContent='×';CV.appendChild(x);}if(!url&&x)x.remove();}
CV.addEventListener('click',function(e){if(e.target.closest('.cvx')){TH.value='0';cvUI('');mark();return;}if(e.target.closest('.cvb'))CF.click();});
CF.addEventListener('change',function(){var f=CF.files[0];CF.value='';upload(f,function(d){TH.value=d.id;cvUI(d.thumb||d.url);mark();});});
/* timing */
var GO=F.querySelector('.go'),DT=F.querySelector('.dt');
function timing(){var s=F.querySelector('[name=timing]:checked').value==='schedule';DT.hidden=!s;GO.textContent=s?GO.getAttribute('data-l2'):GO.getAttribute('data-l1');if(s&&!DT.value){var d=new Date(Date.now()+86400000);d.setMinutes(0);DT.value=new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,16);}}
F.querySelectorAll('[name=timing]').forEach(function(r){r.addEventListener('change',timing);});timing();
/* save */
var MSG=F.querySelector('.msg');
function send(act){if(saving)return;saving=true;var btns=F.querySelectorAll('.bb .btn');btns.forEach(function(b){b.disabled=true;});
 var fd=new FormData();fd.append('id',F.getAttribute('data-id')||'0');fd.append('act',act);['title','dek','cat','tags','thumb','when'].forEach(function(k){var el=F.querySelector('[name='+k+']');fd.append(k,el?el.value:'');});fd.append('timing',F.querySelector('[name=timing]:checked').value);fd.append('content',ED.innerHTML);
 post('tcwr_save',fd).then(function(j){saving=false;btns.forEach(function(b){b.disabled=false;});
  if(j.success){dirty=false;F.setAttribute('data-id',j.data.id);MSG.className='msg ok';MSG.textContent=j.data.msg;toast(j.data.msg);
   if(history.replaceState){var u=new URL(location.href);u.searchParams.set('tab','write');u.searchParams.set('id',j.data.id);u.searchParams.delete('welcome');history.replaceState(null,'',u);}
   if(j.data.go){setTimeout(function(){location.href=j.data.go;},600);}}
  else{MSG.className='msg er';MSG.textContent=err(j);toast(err(j));}});}
F.querySelectorAll('.bb [data-act]').forEach(function(b){b.addEventListener('click',function(){send(b.getAttribute('data-act'));});});
document.addEventListener('keydown',function(e){if((e.ctrlKey||e.metaKey)&&e.key==='s'){e.preventDefault();send('draft');}});
window.addEventListener('beforeunload',function(e){if(dirty&&!saving){e.preventDefault();e.returnValue='';}});
})();
`;

export const WV_CSS = String.raw`
.tcwv-i{flex:none;display:inline-block;vertical-align:middle}
.tcwv-wbox p{font-size:13px;color:#5b665e;margin:4px 0 10px!important;line-height:1.45}
.tcwv-wbox h3 .tcwv-i{color:#7a1a31;margin-right:6px}
.tcwv-wb{display:inline-flex;align-items:center;gap:6px;padding:9px 14px;border-radius:9px;background:#7a1a31;color:#fff!important;font-weight:700;font-size:13.5px;text-decoration:none!important}
.tcwv-wb:hover{background:#5f1426}
body.tcwu-on .content-container.site-container{max-width:1480px!important}
.tcwv{--g:#1f4d36;--g2:#2e6b4b;--gl:#e4efe7;--w:#7a1a31;--w2:#5f1426;--wl:#f7e9ec;--au:#e7c873;--ink:#1d2a22;--mu:#6b7268;--ln:#ebe7dd;--bg:#faf8f3;display:grid;grid-template-columns:240px minmax(0,1fr);gap:22px;align-items:start;font-family:Montserrat,system-ui,sans-serif;color:var(--ink)}
.tcwv *{box-sizing:border-box}.tcwv [hidden]{display:none!important}
.tcwv h1,.tcwv h2,.tcwv h3{margin:0;color:var(--ink)}
.tcwv p{margin:0}
.tcwv .btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;padding:11px 18px;border-radius:10px;font:700 14px/1.1 Montserrat,system-ui,sans-serif;text-decoration:none!important;border:1.5px solid transparent;cursor:pointer;transition:.15s;white-space:nowrap}
.tcwv .btn.w{background:var(--w);color:#fff!important}.tcwv .btn.w:hover{background:var(--w2)}
.tcwv .btn.g{background:var(--g);color:#fff!important}.tcwv .btn.g:hover{background:var(--g2)}
.tcwv .btn.gh{background:#fff;color:var(--ink)!important;border-color:#d9d2c2}.tcwv .btn.gh:hover{border-color:var(--g)}
.tcwv .btn.sm{padding:9px 14px;font-size:13px}
.tcwv .sb{position:sticky;top:calc(var(--tcwu-top,0px) + 16px);background:var(--bg);border:1px solid var(--ln);border-radius:18px;padding:18px 12px;display:flex;flex-direction:column;gap:14px}
.tcwv .sbh{display:flex;align-items:center;gap:10px;padding:4px 10px 8px;color:var(--ink)}.tcwv .sbh b{font:700 18px/1.2 Montserrat,system-ui,sans-serif}
.tcwv .sb nav{display:flex;flex-direction:column;gap:2px}
.tcwv .sb nav a{display:flex;align-items:center;gap:12px;padding:11px 12px;border-radius:12px;color:#3d4a40!important;text-decoration:none!important;font-size:14.5px;font-weight:500}
.tcwv .sb nav a:hover{background:#f1eee6}
.tcwv .sb nav a.on{background:var(--gl);color:var(--g)!important;font-weight:700}
.tcwv .sb nav a span{flex:1}.tcwv .sb nav a em{font-style:normal;font-size:11px;font-weight:700;background:var(--w);color:#fff;border-radius:999px;padding:1px 7px}
.tcwv .help{background:#fff;border:1px solid var(--ln);border-radius:14px;padding:16px;display:grid;grid-template-columns:24px 1fr;column-gap:10px;row-gap:6px}
.tcwv .help b{font-size:15px}.tcwv .help p{grid-column:1/-1;font-size:13px;color:var(--mu);line-height:1.45}
.tcwv .help .btn{grid-column:1/-1;margin-top:6px;width:100%}
.tcwv .mn{display:flex;flex-direction:column;gap:18px;min-width:0}
.tcwv .hero{position:relative;min-height:190px;border-radius:18px;overflow:hidden;background:linear-gradient(90deg,#163a28 0%,#1f4d36 40%,rgba(31,77,54,.15) 62%,rgba(22,58,40,.55) 100%),var(--img) right 22% center/auto 135% no-repeat,#1f4d36;display:flex;align-items:center;padding:28px 36px}
.tcwv .hero h1{font:700 clamp(28px,3.2vw,44px)/1.1 Georgia,serif!important;color:#fff!important}
.tcwv .hero h1 em{font-style:normal;color:var(--au)}
.tcwv .hero p{color:#e8efe9;font-size:15.5px;line-height:1.5;margin-top:12px!important;max-width:520px}
.tcwv .hero .sc{position:absolute;right:30px;top:50%;transform:translateY(-50%) rotate(-6deg);color:#fff;font:600 24px/1.35 Caveat,'Segoe Script','Bradley Hand',cursive;text-align:right;text-shadow:0 2px 10px rgba(0,0,0,.4)}
.tcwv .pc{display:grid;grid-template-columns:minmax(210px,1fr) minmax(0,1.7fr) auto;gap:18px;align-items:center;background:#fff;border:1px solid var(--ln);border-radius:18px;padding:18px 20px}
.tcwv .who{display:flex;align-items:center;gap:16px;min-width:0}
.tcwv .who .av{width:88px;height:88px;border-radius:50%;flex:none}
.tcwv .who h2{font:700 21px/1.2 Montserrat,system-ui,sans-serif!important;display:flex;align-items:center;gap:8px}
.tcwv .vf{width:20px;height:20px;border-radius:50%;background:var(--g2);color:#fff;display:inline-grid;place-items:center}
.tcwv .who p{font-size:13.5px;color:var(--mu);margin:4px 0 8px!important}
.tcwv .who a{font-size:13.5px;font-weight:700;color:var(--ink)!important;text-decoration:underline!important;text-underline-offset:3px;display:inline-flex;align-items:center;gap:6px}
.tcwv .st{list-style:none;margin:0;padding:0 0 0 18px;border-left:1px solid var(--ln);display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px}
.tcwv .st li{display:flex;flex-direction:column;gap:2px;padding:0 4px;min-width:0;border-right:1px solid #f1ede4}.tcwv .st li:last-child{border-right:0}
.tcwv .st .i{width:38px;height:38px;border-radius:50%;display:grid;place-items:center;margin-bottom:8px}
.tcwv .st .i.g{background:var(--gl);color:var(--g)}.tcwv .st .i.r{background:var(--wl);color:var(--w)}.tcwv .st .i.o{background:#fdeee3;color:#b5541c}
.tcwv .st b{font-size:22px;font-weight:800}.tcwv .st small{font-size:12px;color:var(--mu);line-height:1.3;white-space:nowrap}
.tcwv .ac{display:grid;grid-template-columns:1fr 1fr;gap:10px;min-width:300px}
.tcwv .ac .btn.w{grid-column:1/-1;padding:13px 18px}
.tcwv .cols{display:grid;grid-template-columns:minmax(0,1fr) 340px;gap:18px;align-items:start}
.tcwv .arts{background:#fff;border:1px solid var(--ln);border-radius:18px;padding:6px 20px 16px;min-width:0}
.tcwv .tbar{display:flex;justify-content:space-between;align-items:center;gap:14px;flex-wrap:wrap;border-bottom:1px solid var(--ln)}
.tcwv .tabs{display:flex;gap:20px;flex-wrap:wrap}
.tcwv .tabs button,.tcwv .tabs .tlink{border:0;background:none;padding:16px 0 13px;font:600 14.5px Montserrat,system-ui,sans-serif;color:#4b554d!important;border-bottom:3px solid transparent;cursor:pointer;text-decoration:none!important;margin-bottom:-1px}
.tcwv .tabs button[aria-selected=true]{color:var(--ink)!important;font-weight:800;border-bottom-color:var(--g)}
.tcwv .srch{display:flex;align-items:center;gap:8px;border:1px solid var(--ln);border-radius:10px;padding:0 12px;background:var(--bg);margin:8px 0;color:var(--mu);min-width:230px}
.tcwv .srch input{border:0!important;background:none!important;padding:10px 0!important;font:500 14px Montserrat,system-ui,sans-serif!important;box-shadow:none!important;outline:none;width:100%;color:var(--ink)}
.tcwv .list{list-style:none;margin:0;padding:0}
.tcwv .ar{display:grid;grid-template-columns:130px minmax(0,1fr) auto;gap:18px;padding:16px 0;border-bottom:1px solid #f1ede4;align-items:start}
.tcwv .ar:last-of-type{border-bottom:0}
.tcwv .ar .th{display:grid;place-items:center;width:130px;height:96px;border-radius:12px;background:var(--gl) center/cover;color:var(--g2)}
.tcwv .ar h3{font:700 17px/1.3 Montserrat,system-ui,sans-serif!important}
.tcwv .ar h3 a{color:var(--ink)!important;text-decoration:none!important}.tcwv .ar h3 a:hover{color:var(--w)!important}
.tcwv .ar .mt{display:flex;flex-wrap:wrap;align-items:center;gap:10px;margin:8px 0!important;font-size:12.5px;color:var(--mu)}
.tcwv .ar .cat{background:#f1eee6;color:#3d4a40;border-radius:999px;padding:3px 10px;font-weight:600}
.tcwv .ar .ex{font-size:13.5px;line-height:1.5;color:#55605a;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.tcwv .pill{display:inline-flex;padding:3px 10px;border-radius:6px;font-size:11.5px;font-weight:700}
.tcwv .pill.li{background:var(--g);color:#fff}.tcwv .pill.dr{background:#f0eee8;color:#555}.tcwv .pill.pe{background:#fff3d6;color:#7a5600}.tcwv .pill.fu{background:#e5efff;color:#1d4f9a}.tcwv .pill.rt{background:var(--wl);color:var(--w)}
.tcwv .ar .nm{display:grid;grid-template-columns:repeat(3,auto) 32px;column-gap:22px;row-gap:12px;align-items:start;justify-items:start}
.tcwv .ar .nm>span{display:flex;flex-direction:column;gap:2px}
.tcwv .ar .nm b{display:inline-flex;align-items:center;gap:5px;font-size:15px;font-weight:800}.tcwv .ar .nm b.r .tcwv-i{color:var(--w)}
.tcwv .ar .nm small{font-size:12px;color:var(--mu)}
.tcwv .ar .nm .wide{grid-column:1/4}
.tcwv .ar .va{grid-column:1/-1;justify-self:end}
.tcwv .mn2{position:relative}
.tcwv .kb{width:32px;height:32px;border-radius:8px;border:0;background:none;color:var(--mu);cursor:pointer;display:grid;place-items:center}.tcwv .kb:hover{background:#f1eee6}
.tcwv .menu{position:absolute;right:0;top:36px;z-index:5;background:#fff;border:1px solid var(--ln);border-radius:12px;box-shadow:0 14px 30px -12px rgba(0,0,0,.25);padding:6px;min-width:150px;display:flex;flex-direction:column}
.tcwv .menu a,.tcwv .menu button{display:flex;align-items:center;gap:8px;padding:9px 10px;border-radius:8px;border:0;background:none;font:600 13.5px Montserrat,system-ui,sans-serif;color:var(--ink)!important;text-decoration:none!important;cursor:pointer;text-align:left}
.tcwv .menu a:hover,.tcwv .menu button:hover{background:#f6f3ec}.tcwv .menu .dl{color:#b42318!important}
.tcwv .empty{text-align:center;color:var(--mu);padding:40px 10px;display:flex;flex-direction:column;align-items:center;gap:10px}
.tcwv .rc{display:flex;flex-direction:column;gap:18px}
.tcwv .card{background:#fff;border:1px solid var(--ln);border-radius:18px;padding:18px}
.tcwv .ph{display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:14px}
.tcwv .ph h3{font:700 16px/1.2 Montserrat,system-ui,sans-serif!important}
.tcwv .ph a{font-size:13px;font-weight:700;color:var(--ink)!important;text-decoration:none!important;display:inline-flex;align-items:center;gap:4px}
.tcwv .ph select{border:1px solid var(--ln);border-radius:9px;padding:7px 10px;font:600 12.5px Montserrat,system-ui,sans-serif;background:#fff;color:var(--ink);height:auto;width:auto}
.tcwv .perf .ch{position:relative;display:flex;align-items:flex-end;height:140px;gap:2px;border-bottom:1px solid var(--ln);padding-top:44px}
.tcwv .perf .b{flex:1;height:100%;display:flex;align-items:flex-end;position:relative}
.tcwv .perf .b i{display:block;width:100%;background:var(--g);border-radius:3px 3px 0 0;min-height:2px}
.tcwv .perf .b:hover i{background:var(--g2)}
.tcwv .perf .b.pk i{background:#163a28}
.tcwv .perf .b em{position:absolute;bottom:calc(100% + 6px);left:50%;transform:translateX(-50%);background:#163a28;color:#fff;font:700 11px/1.3 Montserrat,system-ui,sans-serif;font-style:normal;padding:5px 8px;border-radius:7px;white-space:nowrap;text-align:center;z-index:2}
.tcwv .perf .ax{display:flex;justify-content:space-between;font-size:11.5px;color:var(--mu);margin-top:6px}
.tcwv .perf .tot{list-style:none;margin:14px 0 0;padding:0;display:grid;grid-template-columns:repeat(4,auto);justify-content:space-between;gap:6px}.tcwv .perf .tot small{white-space:nowrap}.tcwv .who a{white-space:nowrap}
.tcwv .perf .tot li{display:grid;grid-template-columns:auto 1fr;column-gap:6px;align-items:center}
.tcwv .perf .tot li .tcwv-i{grid-row:span 2;color:var(--g)}.tcwv .perf .tot li.r .tcwv-i{color:var(--w)}
.tcwv .perf .tot b{font-size:15px;font-weight:800}.tcwv .perf .tot small{font-size:11.5px;color:var(--mu)}
.tcwv .nt{font-size:12.5px;color:var(--mu);line-height:1.45;margin-top:10px!important}
.tcwv .rcm ul{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:14px}
.tcwv .rcm li{display:grid;grid-template-columns:40px minmax(0,1fr) auto;gap:10px;align-items:start}
.tcwv .rcm .av{width:40px;height:40px;border-radius:50%}
.tcwv .rcm .nh{display:flex;gap:8px;align-items:baseline}.tcwv .rcm .nh b{font-size:14px}.tcwv .rcm .nh small{font-size:12px;color:var(--mu)}
.tcwv .rcm .bt{font-size:13px;line-height:1.45;color:#3d4a40;margin:3px 0 6px!important}
.tcwv .rcm .rp{display:inline-flex;align-items:center;gap:5px;font-size:12.5px;font-weight:700;color:var(--ink)!important;text-decoration:none!important}
.tcwv .rcm .tm{width:44px;height:44px;border-radius:8px;background:var(--gl) center/cover}
.tcwv .tcwu-dash .pane{gap:18px}
.tcwv-idea{display:flex;flex-direction:column;gap:2px;max-width:720px}
.tcwv-ideas{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:12px}
.tcwv-ideas li{display:flex;justify-content:space-between;gap:16px;align-items:flex-start}
.tcwv-ideas h3{font:700 16px/1.3 Montserrat,system-ui,sans-serif!important}.tcwv-ideas p{font-size:13.5px;color:#4d574f;margin:6px 0!important;line-height:1.5}.tcwv-ideas small{font-size:12px;color:var(--mu)}
.tcwv-ideas .ia{display:flex;flex-direction:column;gap:6px;align-items:flex-end}
@media (max-width:1280px){.tcwv .pc{grid-template-columns:1fr 1fr}.tcwv .ac{grid-column:1/-1;grid-template-columns:repeat(3,auto);justify-content:start}.tcwv .ac .btn.w{grid-column:auto}.tcwv .cols{grid-template-columns:1fr}.tcwv .hero .sc{display:none}}
@media (max-width:980px){.tcwv{grid-template-columns:1fr}.tcwv .sb{position:static;padding:10px}.tcwv .sbh,.tcwv .help{display:none}.tcwv .sb nav{flex-direction:row;overflow-x:auto;scrollbar-width:none;gap:4px}.tcwv .sb nav::-webkit-scrollbar{display:none}.tcwv .sb nav a{white-space:nowrap;padding:9px 12px;font-size:13.5px}.tcwv .pc{grid-template-columns:1fr}.tcwv .st{border-left:0;padding:0;grid-template-columns:repeat(2,minmax(0,1fr))}}
@media (max-width:680px){.tcwv .hero{padding:22px;min-height:160px;background:linear-gradient(180deg,rgba(22,58,40,.92),rgba(31,77,54,.8)),var(--img) center/cover}.tcwv .ar{grid-template-columns:84px minmax(0,1fr)}.tcwv .ar .th{width:84px;height:70px}.tcwv .ar .nm{grid-column:1/-1;grid-template-columns:repeat(3,auto) 32px}.tcwv .ac{grid-template-columns:1fr 1fr}.tcwv .ac .btn.w{grid-column:1/-1}.tcwv .srch{min-width:0;width:100%}.tcwv .tabs{gap:14px}}
`;

export const WV_JS = String.raw`
(function(){
var R=document.querySelector('.tcwv');if(!R)return;
var A='/api/write/',N='';
function post(act,fd){fd.append('action',act);fd.append('n',N);return fetch(A,{method:'POST',body:fd,credentials:'same-origin'}).then(function(r){return r.json();}).catch(function(){return {success:false};});}
/* article tabs + search */
var L=R.querySelector('.arts .list'),Q=R.querySelector('.srch input'),F='publish';
function filt(){if(!L)return;var q=(Q&&Q.value||'').trim().toLowerCase(),n=0;L.querySelectorAll('.ar').forEach(function(li){var ok=li.getAttribute('data-st')===F&&(!q||li.getAttribute('data-t').indexOf(q)>-1);li.hidden=!ok;if(ok)n++;});var e=L.querySelector('.empty');if(e)e.hidden=n>0;}
R.querySelectorAll('.tabs [data-f]').forEach(function(b){b.addEventListener('click',function(){F=b.getAttribute('data-f');R.querySelectorAll('.tabs [data-f]').forEach(function(x){x.setAttribute('aria-selected',x===b?'true':'false');});filt();});});
if(Q)Q.addEventListener('input',filt);filt();
/* kebab menus */
document.addEventListener('click',function(e){var k=e.target.closest('.tcwv .kb');R.querySelectorAll('.menu').forEach(function(m){if(!k||m!==k.nextElementSibling)m.hidden=true;});if(k){var m=k.nextElementSibling;m.hidden=!m.hidden;}});
R.querySelectorAll('.menu .dl').forEach(function(b){b.addEventListener('click',function(){if(!window.confirm('Delete this story?'))return;var fd=new FormData();fd.append('id',b.getAttribute('data-id'));post('tcwr_trash',fd).then(function(j){if(j.success){var li=b.closest('li.ar');li.parentNode.removeChild(li);filt();}else alert((j.data&&j.data.msg)||'Could not delete.');});});});
/* ideas */
var IF=R.querySelector('.tcwv-idea');if(IF)IF.addEventListener('submit',function(e){e.preventDefault();var m=IF.querySelector('.msg');post('tcwv_idea',new FormData(IF)).then(function(j){if(j.success){location.reload();}else{m.className='msg er';m.textContent=(j.data&&j.data.msg)||'Could not save.';}});});
R.querySelectorAll('[data-del]').forEach(function(b){b.addEventListener('click',function(){var fd=new FormData();fd.append('del',b.getAttribute('data-del'));post('tcwv_idea',fd).then(function(j){if(j.success){b.closest('li').remove();}});});});
/* start writing from an idea */
/*IDEA*/
})();
`;

export const WP_CSS = String.raw`
.tcwr-i{width:18px;height:18px;flex:none;display:inline-block;vertical-align:middle}
.tcwr-soc{display:flex;flex-wrap:wrap;gap:6px;margin-top:10px}
.tcwr-soc a{width:32px;height:32px;border-radius:50%;display:grid;place-items:center;background:#f3f0e8;color:#1f4d36!important;text-decoration:none!important;transition:.15s}
.tcwr-soc a:hover{background:#1f4d36;color:#fff!important}
.tcwr-soc a .tcwr-i{width:16px;height:16px}
.tcwr-soc.lg a{width:38px;height:38px;background:#fff;border:1px solid #ebe7dd}.tcwr-soc.lg a .tcwr-i{width:18px;height:18px}
.tcwp-box{align-items:flex-start!important}
.tcwp-box .tcar-av{border-radius:50%;flex:none}
.tcwp-box .tx{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px;font-size:13px;color:#6b7368}
.tcwp-box .tx b a{color:#1f2a22!important;text-decoration:none!important;font-size:16px}
.tcwp-box .tx b a:hover{color:#7a1a31!important}
.tcwp-box .tx em{font-style:normal;font-weight:600;color:#2e6b4b;font-size:13px}
.tcwp-wf{display:flex;align-items:center;gap:8px;font-size:13.5px;color:#6b7368;margin:4px 0 26px!important}
.tcwp-wf a{color:#7a1a31!important;font-weight:700}
.tcwp-resp{margin:10px 0 0;padding-top:26px;border-top:1px solid #ece6d6;font-family:Montserrat,system-ui,sans-serif}
body .tcwp-resp h2{font:700 1.45rem/1.2 Georgia,serif!important;color:#1f2a22!important;margin:0 0 16px!important}
.tcwp-resp h2 span{color:#6b7368;font-weight:400}
.tcdz-cm .tcwp-tg{background:#1f4d36;color:#fff;font-size:10.5px;font-weight:700;padding:2px 8px;border-radius:999px;letter-spacing:.03em;margin-left:6px}
.tcwp-err{background:#fdecea;color:#b42318;border-radius:10px;padding:10px 12px;font-size:13.5px;font-weight:600;margin:0 0 12px!important}
.tcwp-rf{display:flex;gap:12px;margin:0 0 18px}
.tcwp-rf .av{width:40px;height:40px;border-radius:50%;flex:none}
.tcwp-rf>div{flex:1;min-width:0}
.tcwp-rf textarea{width:100%;border:1px solid #ddd6c6;border-radius:12px;padding:12px 14px;font:500 15px/1.5 Montserrat,system-ui,sans-serif;resize:vertical;min-height:84px;background:#fff;color:#1d2a22}
.tcwp-rf textarea:focus{outline:2px solid #b9d3c2;border-color:#2e6b4b}
.tcwp-rf .fb{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-top:8px;flex-wrap:wrap}
.tcwp-rf .fb small{color:#8a9088;font-size:12px}
.tcwp-rf.sub{margin:10px 0 4px}
.tcwp-rf .cx{background:none;border:0;color:#6b7368;font:600 13px Montserrat,system-ui,sans-serif;cursor:pointer;text-decoration:underline}
.tcwp-sg{display:flex;align-items:center;justify-content:space-between;gap:14px;flex-wrap:wrap;background:#faf8f3;border:1px solid #efe9da;border-radius:14px;padding:16px 18px;margin:0 0 18px}
.tcwp-sg p{margin:0!important;font-size:14px;color:#3d4a40}
.tcwp-sg div{display:flex;gap:8px}
.tcwp-cl,.tcwp-cl .kids{list-style:none!important;margin:0!important;padding:0!important}
.tcwp-cl>li{padding:16px 0;border-bottom:1px solid #f0ece2}
.tcwp-cl li.none{color:#6b7368;font-size:14px;border:0}
.tcwr-c{display:flex;gap:12px;flex-wrap:wrap}
.tcwr-c>.av{width:40px;height:40px;border-radius:50%;flex:none}
.tcwr-c>.cb{flex:1;min-width:0}
.tcwr-c .kids{flex-basis:100%;padding-left:52px!important}
.tcwr-c .kids .tcwr-c{padding-top:14px}
.tcwr-c .kids .av{width:32px;height:32px}
.tcwr-c .ch{display:flex;align-items:center;gap:8px;flex-wrap:wrap;font-size:14px}
.tcwr-c .ch b{color:#1f2a22}
.tcwr-c .ch .tg{background:#1f4d36;color:#fff;font-size:10.5px;font-weight:700;padding:2px 8px;border-radius:999px;letter-spacing:.03em}
.tcwr-c .ch time{color:#8a9088;font-size:12px}
.tcwr-c .tx{font-size:15px;line-height:1.6;color:#2c3830;margin-top:4px}
.tcwr-c .tx p{margin:0 0 .5em!important}
.tcwr-c .wt{font-size:12.5px;color:#7a5600;background:#fff6e0;border-radius:8px;padding:4px 8px;display:inline-block;margin:6px 0 0!important}
.tcwr-c.held>.cb{opacity:.8}
.tcwr-c.au>.cb{background:#f4f8f5;border-radius:12px;padding:10px 12px}
.tcwr-c .rp{background:none;border:0;padding:4px 0;color:#7a1a31;font:700 12.5px Montserrat,system-ui,sans-serif;cursor:pointer}
/* author page */
body.tcwp-on{background:#faf8f3}
.tcwp{font-family:Montserrat,system-ui,sans-serif;color:#1d2a22;padding-bottom:56px}
.tcwp *{box-sizing:border-box}
.tcwp .cvr{height:180px;background:radial-gradient(circle at 20% 30%,rgba(231,200,115,.35),transparent 45%),linear-gradient(135deg,#1f4d36,#2e6b4b 55%,#7a1a31)}
.tcwp .wrap{max-width:1100px;margin:-80px auto 0;padding:0 24px;display:flex;flex-direction:column;gap:20px;position:relative}
.tcwp h1,.tcwp h2,.tcwp h3{margin:0;color:#1d2a22}
.tcwp h2{font:700 22px/1.2 Georgia,serif!important;margin-bottom:14px!important}
.tcwp p{margin:0}
.tcwp .eye{font-size:12px;font-weight:800;letter-spacing:.14em;text-transform:uppercase;color:#7a1a31;margin-bottom:6px}
.tcwp .btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;padding:11px 18px;border-radius:999px;font:700 14px/1.1 Montserrat,system-ui,sans-serif;text-decoration:none!important;border:1.5px solid transparent;cursor:pointer}
.tcwp .btn.w{background:#7a1a31;color:#fff!important}.tcwp .btn.gh{background:#fff;color:#1d2a22!important;border-color:#ebe7dd}.tcwp .btn.au{background:#e7c873;color:#1d2a22!important}
.tcwp .card{background:#fff;border:1px solid #ebe7dd;border-radius:20px;padding:24px}
.tcwp .card.em{text-align:center;color:#6b7368;display:flex;flex-direction:column;align-items:center;gap:12px}
.tcwp .hd{display:flex;align-items:flex-end;gap:22px;background:#fff;border:1px solid #ebe7dd;border-radius:24px;padding:24px;box-shadow:0 20px 40px -32px rgba(0,0,0,.35)}
.tcwp .hd .av{width:128px;height:128px;border-radius:50%;border:5px solid #fff;box-shadow:0 6px 18px rgba(0,0,0,.12);margin-top:-70px;flex:none;object-fit:cover;background:#fff}
.tcwp .hd .nm{flex:1;min-width:0}
.tcwp .hd h1{font:700 clamp(26px,3.4vw,36px)/1.1 Georgia,serif!important}
.tcwp .hd .hl{font-size:15px;color:#46514a;margin-top:6px}
.tcwp .hd .ac{display:flex;gap:8px;flex-wrap:wrap;align-self:center}
.tcwp .st{list-style:none;margin:0;padding:0;display:flex;gap:12px;flex-wrap:wrap}
.tcwp .st li{flex:1;min-width:120px;background:#fff;border:1px solid #ebe7dd;border-radius:16px;padding:14px 16px;display:flex;flex-direction:column;gap:2px}
.tcwp .st b{font-size:22px;font-weight:800}.tcwp .st span{font-size:12.5px;color:#6b7368}
.tcwp .ab p{font-size:15.5px;line-height:1.7;color:#2c3830;margin:0 0 .8em}
.tcwp .tp{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-top:8px}
.tcwp .tp span{font-size:12.5px;font-weight:700;color:#6b7368;margin-right:4px}
.tcwp .tp a{font-size:12.5px;font-weight:600;padding:6px 12px;border-radius:999px;background:#e4efe7;color:#1f4d36!important;text-decoration:none!important}
.tcwp .mg{display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:16px}
.tcwr-med{margin:0;background:#fff;border:1px solid #ebe7dd;border-radius:18px;overflow:hidden}
.tcwr-med .fr{position:relative}
.tcwr-med .fr iframe{display:block;width:100%!important;max-width:100%;border:0}
.tcwr-med.emb .fr iframe[src*="youtube"],.tcwr-med.emb .fr iframe[src*="vimeo"]{aspect-ratio:16/9;height:auto!important}
.tcwr-med .fr blockquote{margin:12px!important}
.tcwr-med figcaption{padding:12px 16px;font-size:14px;font-weight:700}
.tcwr-med .lk{display:flex;align-items:center;gap:14px;padding:18px;text-decoration:none!important;color:#1d2a22!important}
.tcwr-med .lk .tcwr-i{width:44px;height:44px;padding:10px;border-radius:12px;background:#f7e9ec;color:#7a1a31}
.tcwr-med .lk b{display:block;font-size:15px}.tcwr-med .lk small{color:#6b7368;font-size:12.5px}
.tcwp .gr{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px}
.tcwp .pc{background:#fff;border:1px solid #ebe7dd;border-radius:18px;overflow:hidden;display:flex;flex-direction:column}
.tcwp .pc .im{display:block;aspect-ratio:16/10;background:#e4efe7 center/cover}
.tcwp .pc .bd{padding:14px 16px 16px;display:flex;flex-direction:column;gap:6px;flex:1}
.tcwp .pc .ct{font-size:11.5px;font-weight:800;letter-spacing:.08em;text-transform:uppercase;color:#7a1a31!important;text-decoration:none!important}
.tcwp .pc h3{font:700 17px/1.3 Georgia,serif!important}
.tcwp .pc h3 a{color:#1d2a22!important;text-decoration:none!important}.tcwp .pc h3 a:hover{color:#7a1a31!important}
.tcwp .pc p{font-size:13.5px;line-height:1.5;color:#55605a;flex:1}
.tcwp .pc small{font-size:12px;color:#8a9088}
.tcwp .pg{display:flex;gap:6px;justify-content:center;margin-top:18px;flex-wrap:wrap}
.tcwp .pg .page-numbers{padding:8px 13px;border-radius:10px;background:#fff;border:1px solid #ebe7dd;color:#1d2a22;text-decoration:none;font-weight:700;font-size:13px}
.tcwp .pg .current{background:#1f4d36;color:#fff;border-color:#1f4d36}
.tcwp .cta{display:flex;align-items:center;justify-content:space-between;gap:16px;flex-wrap:wrap;background:linear-gradient(135deg,#1f4d36,#2e6b4b);color:#fff;border-radius:22px;padding:26px 28px}
.tcwp .cta h2{color:#fff!important;margin:0 0 6px!important}.tcwp .cta p{opacity:.9}
@media (max-width:900px){.tcwp .gr{grid-template-columns:repeat(2,minmax(0,1fr))}.tcwp .hd{flex-wrap:wrap;align-items:flex-start}.tcwp .hd .ac{width:100%}}
@media (max-width:600px){.tcwp .wrap{padding:0 16px;margin-top:-60px}.tcwp .cvr{height:130px}.tcwp .hd{padding:18px}.tcwp .hd .av{width:96px;height:96px;margin-top:-58px}.tcwp .gr{grid-template-columns:1fr}.tcwp .mg{grid-template-columns:1fr}.tcwr-c .kids{padding-left:24px!important}.tcwp-rf .av{display:none}}
`;
