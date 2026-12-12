import { NextResponse, type NextRequest } from "next/server";

// Installable web app files (WordPress snippet 128), served at their usual addresses through rewrites in next.config.ts:
// /manifest.webmanifest, /tc-sw.js, /tc-offline/ and /.well-known/assetlinks.json (Google Play app link check).

const ICON = (f: string) => `/wp-content/uploads/2026/12/tc-icon-2026-12-${f}.png`;

// Play app signing + upload key fingerprints for com.tokunbocentral.app (WordPress option tc_app_sha256).
const PLAY_SHA256 = (process.env.ANDROID_SHA256 ||
  "5E:B6:F0:6E:BB:F6:00:27:B3:6E:2B:CA:EB:8A:3D:22:A5:B3:C3:BB:BE:E8:49:5E:F5:01:19:0C:7F:AF:C0:51,A5:FB:9D:74:C8:37:A9:26:1B:2B:5F:BA:48:14:60:4A:F9:77:26:32:F9:2E:E4:C6:23:24:8C:E6:18:CA:B9:A0")
  .split(",").map((s) => s.trim()).filter(Boolean);

function manifest() {
  const sc: [string, string][] = [["Jobs", "/community/jobs/"], ["Directory", "/directory/"], ["Events", "/events/"], ["Community", "/community/"]];
  return {
    id: "/?source=app", name: "Tokunbo Central", short_name: "Tokunbo",
    description: "News, culture, community, jobs and events for Africans abroad. African Roots. Global Living.",
    lang: "en", dir: "ltr", start_url: "/?source=app", scope: "/", display: "standalone", display_override: ["standalone", "minimal-ui"],
    orientation: "portrait", background_color: "#FAF7ED", theme_color: "#22301C", categories: ["news", "social", "lifestyle"],
    icons: [
      { src: ICON("192"), sizes: "192x192", type: "image/png", purpose: "any" },
      { src: ICON("512"), sizes: "512x512", type: "image/png", purpose: "any" },
      { src: ICON("1024"), sizes: "1024x1024", type: "image/png", purpose: "any" },
      { src: ICON("maskable-192"), sizes: "192x192", type: "image/png", purpose: "maskable" },
      { src: ICON("maskable-512"), sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: sc.map(([name, url]) => ({ name, url: `${url}?source=app`, icons: [{ src: ICON("192"), sizes: "192x192", type: "image/png" }] })),
  };
}

const SW = `/* Tokunbo Central service worker */
const V='tc-v3',OFF='/tc-offline/',ST=V+'-static';
self.addEventListener('install',e=>{e.waitUntil(caches.open(V).then(c=>c.addAll([OFF])).then(()=>self.skipWaiting()));});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n!==V&&n!==ST).map(n=>caches.delete(n)))).then(()=>self.clients.claim()));});
function skip(u){return /^\\/(api|manage|wp-admin|wp-login|wp-json)/.test(u.pathname)||u.searchParams.has('preview');}
async function trim(){const c=await caches.open(ST);const k=await c.keys();for(let i=0;i<k.length-150;i++){await c.delete(k[i]);}}
self.addEventListener('fetch',e=>{const r=e.request;if(r.method!=='GET')return;const u=new URL(r.url);
 if(u.origin!==location.origin||skip(u))return;
 if(r.mode==='navigate'){e.respondWith(fetch(r).catch(()=>caches.match(OFF)));return;}
 if(/^\\/(_next\\/static|wp-content|wp-includes)\\//.test(u.pathname)&&/\\.(css|js|woff2?|ttf|png|jpe?g|webp|svg|gif)$/i.test(u.pathname)){
  e.respondWith(caches.open(ST).then(c=>c.match(r).then(hit=>{const net=fetch(r).then(res=>{if(res&&res.ok){c.put(r,res.clone());trim();}return res;}).catch(()=>hit);return hit||net;})));}
});
self.addEventListener('push',e=>{let d={};try{d=e.data?e.data.json():{};}catch(x){d={body:e.data?e.data.text():''};}
 e.waitUntil(self.registration.showNotification(d.title||'Tokunbo Central',{body:d.body||'',icon:'${ICON("192")}',badge:'${ICON("maskable-192")}',data:{url:d.url||'/'}}));});
self.addEventListener('notificationclick',e=>{e.notification.close();const url=(e.notification.data&&e.notification.data.url)||'/';
 e.waitUntil(clients.matchAll({type:'window',includeUncontrolled:true}).then(w=>{for(const c of w){if('focus' in c){c.navigate(url);return c.focus();}}return clients.openWindow(url);}));});
`;

const OFFLINE = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="#22301C"><title>You are offline – Tokunbo Central</title>
<style>body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#FAF7ED;font-family:Montserrat,system-ui,-apple-system,sans-serif;color:#22301C;text-align:center;padding:24px;box-sizing:border-box}
.b{max-width:420px}img{width:240px;max-width:80%;height:auto}h1{font-family:"Playfair Display",Georgia,serif;font-weight:900;font-size:28px;margin:24px 0 8px}p{line-height:1.6;color:#3A4234;margin:0 0 22px}
button{border:0;background:#22301C;color:#FFF9EE;font:700 15px Montserrat,system-ui,sans-serif;padding:14px 26px;border-radius:999px;cursor:pointer}</style></head>
<body><div class="b"><img src="/wp-content/uploads/2026/12/tokunbo-central-logo-2026-12.png" alt="Tokunbo Central"><h1>You&rsquo;re offline</h1><p>We can&rsquo;t reach Tokunbo Central right now. Check your connection and try again.</p><button onclick="location.reload()">Try again</button></div></body></html>`;

export async function GET(_req: NextRequest, { params }: { params: Promise<{ file: string }> }) {
  const { file } = await params;
  if (file === "manifest")
    return new NextResponse(JSON.stringify(manifest(), null, 2), { headers: { "Content-Type": "application/manifest+json; charset=utf-8", "Cache-Control": "public, max-age=3600" } });
  if (file === "sw")
    return new NextResponse(SW, { headers: { "Content-Type": "application/javascript; charset=utf-8", "Service-Worker-Allowed": "/", "Cache-Control": "no-cache, no-store, must-revalidate" } });
  if (file === "offline")
    return new NextResponse(OFFLINE, { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "public, max-age=3600" } });
  if (file === "assetlinks")
    return NextResponse.json(PLAY_SHA256.length ? [{ relation: ["delegate_permission/common.handle_all_urls"],
      target: { namespace: "android_app", package_name: "com.tokunbocentral.app", sha256_cert_fingerprints: PLAY_SHA256 } }] : [],
    { headers: { "Cache-Control": "public, max-age=3600" } });
  return new NextResponse("Not found", { status: 404 });
}
