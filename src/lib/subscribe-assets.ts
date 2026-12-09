// Styles and icons for /subscribe/, copied from the WordPress snippet "TC: Sign in / join + Subscribe pages" (snippet 81).
export const SUB_CSS = String.raw`.tcau,.tcsb{font-family:Arial,Helvetica,sans-serif;color:#29362d;max-width:1340px;margin:0 auto;padding:18px 22px 40px}
body .tcau{width:min(1340px,calc(100vw - 16px));max-width:none;margin-left:50%;transform:translateX(-50%)}
body.tcau-on .entry-content .tc-cxbar,body.tcau-on .tcau .tc-cx-social{display:none!important}
body .tcau [id^=nsl-custom-login-form]:before{content:"Or continue with";display:block;text-align:center;font-size:12px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:#7d857a;margin:18px 0 12px;border-top:1px solid #ece6d6;padding-top:14px}
.tcau *,.tcsb *{box-sizing:border-box}
.tcau a,.tcsb a{text-decoration:none}
.tcau-svg{width:22px;height:22px;flex:none}
body .tcau h1,body .tcau h2,body .tcau h3,body .tcsb h1,body .tcsb h2{font-family:Georgia,"Times New Roman",serif!important;color:#1f2a22!important;margin:0!important;font-weight:700!important}
body .tcau p,body .tcsb p{margin:0!important}
/* auth */
body.tcau-on .content-area,body.tcau-on .site-main{margin:0!important;padding:0!important}
body.tcau-on article.entry{margin:0!important;box-shadow:none!important;background:transparent!important}
body.tcau-on .entry-content-wrap{padding:0!important}
body.tcau-on .entry-content{max-width:none!important;margin:0!important}
body.tcau-on .entry-hero,body.tcau-on .entry-header,body.tcau-on .tc-banner-sec,body.tcau-on .tcs-banner,body.tcau-on .tccx-bar{display:none!important}
.tcau-g{display:grid;grid-template-columns:minmax(0,1.25fr) minmax(0,1fr);gap:0;background:#f6f1e4;border-radius:16px;overflow:hidden;align-items:stretch}
.tcau-l{position:relative;display:grid;grid-template-columns:minmax(0,1fr) minmax(0,.95fr);grid-template-rows:1fr auto;min-height:640px}
.tcau-lt{padding:40px 10px 20px 40px;display:flex;flex-direction:column;gap:10px;position:relative;z-index:2}
body .tcau .tcau-h1{font-size:clamp(2.2rem,3.6vw,3.3rem)!important;line-height:1.02!important;letter-spacing:-.015em}
.tcau-h1 span{color:#7a1a31}
.tcau-sub{font-size:17px;color:#1f2a22}.tcau-sm{font-size:13.5px;color:#4d574f}
.tcau-f{list-style:none;margin:14px 0 0;padding:0;display:flex;flex-direction:column;gap:16px}
.tcau-f li{display:flex;gap:12px;align-items:flex-start}
.tcau-f li>span{width:44px;height:44px;flex:none;border-radius:50%;background:#1f4a33;color:#fff;display:grid;place-items:center}
.tcau-f b{display:block;font:700 1.02rem/1.25 Georgia,serif;color:#1f2a22;margin-bottom:3px}
.tcau-f p{font-size:13px;line-height:1.45;color:#4d574f}
.tcau-art{position:relative;min-height:420px}
.tcau-ph{position:absolute;inset:40px 0 0 30px;border-radius:200px 200px 0 0;background:#e9e1cd center 30%/cover no-repeat}
.tcau-c1,.tcau-c2{position:absolute;width:110px;height:110px;border-radius:50%;border:5px solid #f6f1e4;background:#ddd center/cover;box-shadow:0 6px 16px rgba(0,0,0,.15)}
.tcau-c1{left:-6px;top:150px}.tcau-c2{left:10px;bottom:30px}
.tcau-script{position:absolute;right:14px;top:6px;transform:rotate(-8deg);font:italic 1.15rem/1.25 "Segoe Script","Brush Script MT",cursive;color:#1f2a22;text-align:center;background:rgba(246,241,228,.85);padding:6px 10px;border-radius:8px}
.tcau-band{grid-column:1/-1;background:#1f4a33;color:#fff;padding:26px 40px;display:flex;flex-direction:column;gap:18px;position:relative;z-index:3}
.tcau-st{display:flex;flex-wrap:wrap}
.tcau-st span{display:flex;flex-direction:column;align-items:center;text-align:center;font-size:12.5px;color:#d8e2db;padding:0 22px;border-left:1px solid rgba(255,255,255,.25)}
.tcau-st span:first-child{border-left:0;padding-left:0}
.tcau-st .tcau-svg{color:#e8c48a;width:26px;height:26px;margin-bottom:4px}
.tcau-st b{font:700 1.6rem/1.1 Georgia,serif;color:#fff}
.tcau-tag{font-size:13.5px;line-height:1.5;color:#d8e2db;border-left:3px solid #e8c48a;padding-left:14px}
.tcau-tag b{display:block;font:italic 700 1.1rem/1.3 Georgia,serif;color:#fff}
.tcau-card{background:#fff;margin:24px;border-radius:14px;box-shadow:0 10px 30px rgba(31,42,34,.1);padding:28px 32px;display:flex;flex-direction:column;gap:10px;align-self:start}
.tcau-tabs{display:grid;grid-template-columns:1fr 1fr;border-bottom:1px solid #ece6d6;margin-bottom:14px}
.tcau-tabs a{text-align:center;padding:12px 6px;font-size:16px;font-weight:700;color:#7d857a!important;border-bottom:3px solid transparent;margin-bottom:-1px}
.tcau-tabs a.on{color:#1f4a33!important;border-color:#1f4a33}
body .tcau .tcau-card h2{font-size:1.65rem!important}
.tcau-lead{font-size:14.5px;line-height:1.5;color:#5b665e;margin-bottom:6px!important}
.tcau-alt{text-align:center;font-size:14px;color:#5b665e;margin-top:10px!important}.tcau-alt a{color:#7a1a31!important;font-weight:700}
/* wpForo form restyle */
body .tcau #wpforo #wpforo-wrap #wpforo-menu,body .tcau #wpforo #wpforo-wrap .wpforo-subtop,body .tcau #wpforo #wpforo-wrap .wpf-sbtn,body .tcau #wpforo #wpforo-wrap #wpforo-footer,body .tcau #wpforo #wpforo-wrap #wpforo-title,body .tcau #wpforo #wpforo-wrap .wpforo-login-content>h3,body .tcau #wpforo #wpforo-wrap .wpforo-register-content>h3,body .tcau #wpforo #wpforo-wrap .wpf-field-reg,body .tcau #wpforo #wpforo-wrap .wpf-profile-body>p{display:none!important}
body .tcau #wpforo #wpforo-wrap{padding:0!important;margin:0!important;background:transparent!important;font-family:Arial,Helvetica,sans-serif!important}
body .tcau #wpforo #wpforo-wrap .wpforo-main,body .tcau #wpforo #wpforo-wrap .wpforo-content,body .tcau #wpforo #wpforo-wrap .wpforo-profile-content,body .tcau #wpforo #wpforo-wrap .wpf-profile-section,body .tcau #wpforo #wpforo-wrap .wpf-profile-body,body .tcau #wpforo #wpforo-wrap .wpforo-login-wrap,body .tcau #wpforo #wpforo-wrap .wpforo-register-wrap,body .tcau #wpforo #wpforo-wrap .wpforo-login-content,body .tcau #wpforo #wpforo-wrap .wpforo-register-content,body .tcau #wpforo #wpforo-wrap .wpforo-table,body .tcau #wpforo #wpforo-wrap .wpf-table{width:100%!important;max-width:none!important;margin:0!important;padding:0!important;border:0!important;background:transparent!important;box-shadow:none!important}
body .tcau #wpforo #wpforo-wrap .wpf-td{display:block!important;width:100%!important;padding:0!important;border:0!important}
body .tcau #wpforo #wpforo-wrap .wpf-field{display:block!important;width:100%!important;padding:0 0 14px!important;margin:0!important;border:0!important}
body .tcau #wpforo #wpforo-wrap .wpf-label-wrap{width:100%!important;float:none!important;padding:0 0 6px!important}
body .tcau #wpforo #wpforo-wrap .wpf-label{font-size:14px!important;font-weight:700!important;color:#1f2a22!important}
body .tcau #wpforo #wpforo-wrap .wpf-desc{font-size:12px!important;color:#7d857a!important}
body .tcau #wpforo #wpforo-wrap .wpf-field-wrap{width:100%!important;float:none!important;position:relative}
body .tcau #wpforo #wpforo-wrap .wpf-field-icon{position:absolute!important;left:14px!important;top:50%!important;transform:translateY(-50%);color:#7d857a!important;font-size:15px!important}
body .tcau #wpforo #wpforo-wrap input[type=text],body .tcau #wpforo #wpforo-wrap input[type=email],body .tcau #wpforo #wpforo-wrap input[type=password],body .tcau #wpforo #wpforo-wrap select{width:100%!important;max-width:none!important;height:50px!important;padding:0 14px 0 42px!important;border:1px solid #ddd6c4!important;border-radius:8px!important;background:#fff!important;font-size:15px!important;color:#1f2a22!important;box-shadow:none!important}
body .tcau #wpforo #wpforo-wrap select,body .tcau .tc-cx-regloc input[type=text]{padding-left:14px!important}
body .tcau #wpforo #wpforo-wrap input:focus,body .tcau #wpforo #wpforo-wrap select:focus{border-color:#1f4a33!important;outline:2px solid rgba(31,74,51,.15)!important}
body .tcau #wpforo #wpforo-wrap .wpf-show-password{position:absolute!important;right:14px!important;top:50%!important;transform:translateY(-50%);color:#5b665e!important;cursor:pointer}
body .tcau #wpforo #wpforo-wrap .wpf-extra{display:flex!important;align-items:center;justify-content:space-between;gap:8px;font-size:14px!important;color:#1f2a22!important;margin:2px 0 14px!important;text-align:left!important}
body .tcau #wpforo #wpforo-wrap .wpf-extra label{font-size:14px!important;margin-right:auto}
body .tcau #wpforo #wpforo-wrap .wpf-extra input[type=checkbox]{width:18px;height:18px;accent-color:#1f4a33;margin:0 6px 0 0}
body .tcau #wpforo #wpforo-wrap .wpf-forgot-pass{color:#7a1a31!important;font-weight:700}
body .tcau #wpforo #wpforo-wrap input[type=submit]{width:100%!important;height:52px!important;border-radius:8px!important;background:#1f4a33!important;border:0!important;color:#fff!important;font:700 16px Arial,sans-serif!important;cursor:pointer;box-shadow:none!important;text-transform:none!important}
body .tcau #wpforo #wpforo-wrap input[type=submit]:hover{background:#163826!important}
body .tcau #wpforo #wpforo-wrap .wpf-field-wrap[style]{text-align:left!important}
body .tcau .nsl-container{margin-top:6px!important}
body .tcau #wpforo #wpforo-wrap .wpforo-login-table,body .tcau #wpforo #wpforo-wrap .wpforo-register-table,body .tcau #wpforo #wpforo-wrap .wpf-tr{width:100%!important;max-width:none!important;display:block!important}
body .tcau .nsl-container{font-size:12px;color:#7d857a}
body .tcau .nsl-container-buttons{width:100%!important;max-width:none!important}
body .tcau .nsl-container-buttons a{display:block!important;width:100%!important;margin:0!important}
body .tcau .nsl-button{width:100%!important;max-width:none!important;border:1px solid #ddd6c4!important;border-radius:8px!important;box-shadow:none!important;height:50px;display:flex!important;align-items:center;justify-content:center}
body .tcau .nsl-button-label-container{color:#1f2a22!important;font:600 15px Arial,sans-serif!important}
body .tcau .tc-cx-regloc{display:flex;flex-direction:column;gap:10px;margin-bottom:12px}
body .tcau .tc-cx-regloc label{display:flex;flex-direction:column;gap:6px;font-size:14px;font-weight:700;color:#1f2a22}
body .tcau .tc-cx-regnote{font-size:12.5px!important;line-height:1.45;color:#5b665e;background:#f6f1e4;padding:10px 12px!important;border-radius:8px}
body .tcau #wpforo #wpforo-wrap .wpf-field-type-checkbox label,body .tcau #wpforo #wpforo-wrap .wpf-field-name-legal label{font-size:13px!important;color:#4d574f!important}
.tcau-ben{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:24px;padding:30px 10px 0}
.tcau-ben>div{display:flex;gap:14px;align-items:flex-start}
.tcau-ben .tcau-svg{width:40px;height:40px;color:#1f4a33}
.tcau-ben span{font-size:13.5px;line-height:1.5;color:#4d574f}.tcau-ben b{display:block;font:700 1.05rem/1.3 Georgia,serif;color:#1f2a22;margin-bottom:4px}
@media(max-width:1180px){.tcau-g{grid-template-columns:minmax(0,1fr)}.tcau-card{margin:0 24px 24px;order:-1;margin-top:24px}.tcau-ben{grid-template-columns:1fr 1fr}}
@media(max-width:760px){.tcau{padding:12px 12px 30px}.tcau-l{grid-template-columns:minmax(0,1fr);min-height:0}.tcau-lt{padding:26px 20px 10px}.tcau-art{min-height:300px}.tcau-ph{inset:20px 20px 0 70px}.tcau-c1{left:12px;top:60px;width:90px;height:90px}.tcau-c2{left:24px;bottom:16px;width:80px;height:80px}.tcau-script{font-size:.95rem;right:10px}.tcau-band{padding:22px 20px}.tcau-st{display:grid;grid-template-columns:1fr 1fr;gap:16px}.tcau-st span{border-left:0;padding:0}.tcau-card{margin:12px;padding:22px 18px}.tcau-ben{grid-template-columns:minmax(0,1fr)}}
/* subscribe */
body.tcsb-on .content-area,body.tcsb-on .site-main{margin:0!important;padding:0!important}
body.tcsb-on article.entry{margin:0!important;box-shadow:none!important;background:transparent!important}
body.tcsb-on .entry-content-wrap{padding:0!important}
body.tcsb-on .entry-content{max-width:none!important;margin:0!important}
body.tcsb-on .entry-hero,body.tcsb-on .entry-header,body.tcsb-on .tc-banner-sec{display:none!important}
.tcsb{display:flex;flex-direction:column;gap:22px}
.tcsb-hero{position:relative;min-height:290px;border-radius:16px;overflow:hidden;background:#f6f1e4;display:flex;align-items:center}
.tcsb-hero:before{content:"";position:absolute;top:0;bottom:0;right:0;width:55%;background:var(--hi) 40% 30%/cover no-repeat}
.tcsb-hero:after{content:"";position:absolute;top:0;bottom:0;left:40%;width:20%;background:linear-gradient(90deg,#f6f1e4,rgba(246,241,228,0))}
.tcsb-hin{position:relative;z-index:1;padding:34px 36px;max-width:580px;display:flex;flex-direction:column;gap:12px}
.tcsb-hin>p:last-child{font-size:16px;line-height:1.55;color:#2f3a33}
.tcsb-eye,.tcsb-k{font-size:13px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:#1f4a33}
body .tcsb .tcsb-h1{font-size:clamp(2.2rem,4vw,3.4rem)!important;line-height:1.02!important;letter-spacing:-.015em}
.tcsb-h1 span{color:#7a1a31}
.tcsb-script{position:absolute;z-index:1;right:26px;top:26px;transform:rotate(-7deg);font:italic 1.1rem/1.3 "Segoe Script","Brush Script MT",cursive;color:#1f2a22;background:rgba(251,244,227,.9);padding:10px 14px;border-radius:8px;box-shadow:0 6px 16px rgba(0,0,0,.15)}
.tcsb-two{display:grid;grid-template-columns:1fr 1fr;gap:20px}
.tcsb-c{border-radius:14px;padding:26px;display:flex;flex-direction:column;gap:16px}
.tcsb-c.nl{background:#eef4ef;border:1px solid #d7e5da}.tcsb-c.ac{background:#fbf0f1;border:1px solid #efd9dc}
.tcsb-ch{display:flex;gap:14px;align-items:flex-start}
.tcsb-ci{width:64px;height:64px;flex:none;border-radius:50%;display:grid;place-items:center;background:#dbe8de;color:#1f4a33}
.tcsb-ci .tcau-svg{width:32px;height:32px}
.ac .tcsb-ci{background:#f4dade;color:#7a1a31}.ac .tcsb-k{color:#7a1a31}
body .tcsb .tcsb-c h2{font-size:1.55rem!important;line-height:1.2!important;margin:2px 0 4px!important}
.tcsb-ch p:not(.tcsb-k){font-size:14px;line-height:1.5;color:#4d574f}
.tcsb-cb{display:grid;grid-template-columns:minmax(0,1fr) 190px;gap:16px;align-items:start}
.tcsb-ul{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:10px}
.tcsb-ul li{display:flex;gap:10px;align-items:center;font-size:14px;color:#1f2a22}
.tcsb-ul .tcau-svg{width:22px;height:22px;color:#fff;background:#1f4a33;border-radius:50%;stroke:#fff}
.ac .tcsb-ul .tcau-svg{background:#7a1a31}
.tcsb-mock{background:#fff;border-radius:10px;box-shadow:0 10px 24px rgba(31,42,34,.15);padding:12px;display:flex;flex-direction:column;gap:7px;transform:rotate(2deg);font-size:12px}
.tcsb-mb{font:700 13px Georgia,serif;color:#1f4a33}.tcsb-mb span{color:#7a1a31}
.tcsb-mi{display:block;aspect-ratio:16/10;border-radius:6px;background:#eee center/cover}
.tcsb-mock i{display:block;height:6px;border-radius:3px;background:#ece6d6}.tcsb-mock i.s{width:60%}
.tcsb-mock em{align-self:flex-end;font-style:normal;font-size:10px;font-weight:700;background:#1f4a33;color:#fff;padding:3px 8px;border-radius:4px}
.tcsb-acm{background:#fff;border-radius:10px;box-shadow:0 10px 24px rgba(31,42,34,.15);padding:14px;display:flex;flex-direction:column;gap:9px;font-size:13.5px;color:#1f2a22}
.tcsb-acm b{font:700 14px Georgia,serif;padding-bottom:6px;border-bottom:1px solid #ece6d6}
.tcsb-acm span{display:flex;align-items:center;gap:8px}.tcsb-acm .tcau-svg{width:17px;height:17px;color:#5b665e}
.tcsb-form{display:flex;flex-direction:column;gap:10px;margin-top:auto}
.tcsb-bh .tc-bh-form{width:100%}.tcsb-bh iframe{width:100%!important;max-width:100%!important;border:0}
.tcsb-in{display:flex;align-items:center;gap:10px;background:#fff;border:1px solid #cfdcd2;border-radius:8px;padding:0 14px;height:52px}
.tcsb-in .tcau-svg{color:#5b665e}
.tcsb-in input{flex:1;min-width:0;border:0!important;outline:0;font-size:15px;background:transparent!important;box-shadow:none!important;padding:0!important;height:48px}
.tcsb-hp{position:absolute;left:-9999px}
.tcsb-ck{font-size:13px;line-height:1.45;color:#2f3a33;display:flex;gap:8px;align-items:flex-start}
.tcsb-ck input{width:17px;height:17px;accent-color:#1f4a33;margin-top:1px;flex:none}.tcsb-ck a{color:#1f4a33!important;text-decoration:underline!important}
.tcsb-btn,body.tc-sage .tcsb-btn:not(#x):not(#y){display:flex;align-items:center;justify-content:center;gap:10px;height:52px;padding:0 22px;border-radius:8px;background:#1f4a33!important;border:1px solid #1f4a33!important;color:#fff!important;font:700 15px Arial,sans-serif!important;cursor:pointer;box-shadow:none!important;width:100%}
body.tc-sage .tcsb-btn.red:not(#x):not(#y){background:#7a1a31!important;border-color:#7a1a31!important;margin-top:auto}
body.tc-sage .tcsb-btn.ghost:not(#x):not(#y){background:#fff!important;color:#1f4a33!important;border-color:#1f4a33!important}
.tcsb-btn .tcau-svg{width:18px;height:18px}
.tcsb-note{text-align:center;font-size:12.5px;color:#5b665e}.tcsb-note a{color:#7a1a31!important;font-weight:700}
.tcsb-msg{font-size:13.5px;font-weight:700;color:#1f4a33;text-align:center}
.tcsb-cmp{border:1px solid #ece6d6;border-radius:14px;overflow:hidden;background:#fff}
.tcsb-cr{display:grid;grid-template-columns:minmax(0,1fr) 220px 220px;align-items:center;border-top:1px solid #f0ebde}
.tcsb-cr>div{padding:10px 18px;display:flex;align-items:center;gap:12px;font-size:14px;color:#2f3a33}
.tcsb-cr>div .tcau-svg{width:19px;height:19px;color:#5b665e}
.tcsb-cr .g{background:#f1f6f2;justify-content:center;align-self:stretch}.tcsb-cr .r{background:#fbf2f3;justify-content:center;align-self:stretch}
.tcsb-chd{border-top:0}.tcsb-chd>div:first-child{flex-direction:column;align-items:flex-start;gap:4px;padding:18px}
body .tcsb .tcsb-chd h2{font-size:1.45rem!important}.tcsb-chd p{font-size:13.5px;color:#5b665e}
.tcsb-chd .g b,.tcsb-chd .r b{font-size:14px;line-height:1.25;color:#1f4a33}.tcsb-chd .r b{color:#7a1a31}
.tcsb-chd .g .tcau-svg,.tcsb-chd .r .tcau-svg{width:28px;height:28px;color:#1f4a33}.tcsb-chd .r .tcau-svg{color:#7a1a31}
.tcsb-cr i{width:24px;height:24px;border-radius:50%;display:grid;place-items:center}
.tcsb-cr i .tcau-svg{width:16px;height:16px;color:#fff!important;stroke-width:2.4}
.tcsb-cr .g i.y{background:#1f4a33}.tcsb-cr .r i.y{background:#7a1a31}.tcsb-cr i.n{background:#c9cec8}
.tcsb-cn{font-size:12.5px;color:#7d857a;padding:12px 18px!important;border-top:1px solid #f0ebde}
.tcsb-bot{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.15fr) minmax(0,.8fr);gap:20px;align-items:stretch}
.tcsb-faq,.tcsb-com,.tcsb-help{border-radius:14px;padding:22px}
.tcsb-faq{border:1px solid #ece6d6;background:#fff;display:flex;flex-direction:column;gap:8px}
body .tcsb .tcsb-bot h2{font-size:1.35rem!important;line-height:1.2!important;margin-bottom:6px!important}
.tcsb-faq details{background:#f8f6f0;border-radius:8px;padding:0 14px}
.tcsb-faq summary{cursor:pointer;list-style:none;display:flex;justify-content:space-between;gap:10px;padding:11px 0;font-size:14px;color:#1f2a22}
.tcsb-faq summary::-webkit-details-marker{display:none}
.tcsb-faq summary:after{content:"+";font-size:20px;line-height:1;color:#1f2a22}
.tcsb-faq details[open] summary:after{content:"–"}
.tcsb-faq details p{font-size:13.5px;line-height:1.55;color:#4d574f;padding-bottom:12px!important}
.tcsb-com{background:#fbf3e8;display:flex;gap:18px;align-items:center}
.tcsb-cimg{width:180px;height:180px;flex:none;border-radius:50%;background:#ddd center/cover}
.tcsb-com p{font-size:14px;line-height:1.55;color:#4d574f}
.tcsb-big{margin-top:10px!important;display:flex;flex-direction:column}.tcsb-big b{font:700 1.6rem/1.1 Georgia,serif;color:#7a1a31}
.tcsb-lnk{display:inline-flex;align-items:center;gap:6px;margin-top:12px;color:#1f4a33!important;font-weight:700;font-size:14px}.tcsb-lnk .tcau-svg{width:16px;height:16px}
.tcsb-help{background:#eef4ef;display:flex;flex-direction:column;gap:10px;justify-content:center}
.tcsb-help p{font-size:14px;line-height:1.5;color:#4d574f;margin-bottom:6px!important}
@media(max-width:1100px){.tcsb-bot{grid-template-columns:1fr 1fr}.tcsb-help{grid-column:1/-1}.tcsb-cb{grid-template-columns:minmax(0,1fr)}.tcsb-mock,.tcsb-acm{display:none}}
@media(max-width:820px){.tcsb-two,.tcsb-bot{grid-template-columns:minmax(0,1fr)}.tcsb-cr{grid-template-columns:minmax(0,1fr) 80px 80px}.tcsb-cr>div{padding:10px 10px;font-size:13px}.tcsb-chd .g b,.tcsb-chd .r b{font-size:11.5px}.tcsb-chd .g,.tcsb-chd .r{flex-direction:column;gap:4px;text-align:center}.tcsb-cr>div:first-child .tcau-svg{display:none}}
@media(max-width:640px){.tcsb{padding:12px 12px 30px}.tcsb-hero{min-height:0;align-items:flex-end;padding-top:230px}.tcsb-hero:before{width:100%;height:250px;bottom:auto}.tcsb-hero:after{left:0;width:100%;top:150px;height:100px;background:linear-gradient(0deg,#f6f1e4,rgba(246,241,228,0))}.tcsb-hin{padding:20px 18px 24px}.tcsb-script{font-size:.85rem;right:12px;top:12px}.tcsb-c{padding:20px 16px}.tcsb-com{flex-direction:column;text-align:center}.tcsb-cimg{width:140px;height:140px}.tcsb-help{grid-column:auto}}`;

export const SUB_ICONS: Record<string, string> = {
  chat: '<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/><path d="M8.5 11h.01M12 11h.01M15.5 11h.01"/>',
  ppl: '<circle cx="8" cy="9" r="3"/><circle cx="16" cy="9" r="3"/><path d="M2 20c0-3 3-5 6-5s6 2 6 5M10 20c0-3 3-5 6-5s6 2 6 5"/>',
  doc: '<path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5M9 13h7M9 17h7"/>',
  heart: '<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>',
  bag: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 13h18"/>',
  cal: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4M8 14h2M14 14h2"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
  ok: '<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>',
  no: '<circle cx="12" cy="12" r="9"/><path d="M8 12h8"/>',
  store: '<path d="M3 9l1.5-5h15L21 9M3 9h18v11H3zM9 20v-6h6v6"/>',
  save: '<path d="M6 3h12v18l-6-4-6 4z"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  help: '<path d="M4 14v-2a8 8 0 0 1 16 0v2"/><rect x="2" y="14" width="5" height="6" rx="2"/><rect x="17" y="14" width="5" height="6" rx="2"/>',
  send: '<path d="m22 2-11 11M22 2l-7 20-4-9-9-4z"/>',
};
export const subSvg = (d: string, c = "tcau-svg") => `<svg class="${c}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
