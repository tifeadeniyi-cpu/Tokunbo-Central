// App mode (WordPress snippet 128). The iPhone and Android apps add "TokunboApp-iOS" / "TokunboApp-Android" to their
// user agent and draw their own header, tabs and menu, so the site hides its header, footer and bottom bar there
// (html.tc-native). The installed web app (home-screen) and ?source=app links get the bottom bar (html.tc-in-app).
// The script runs in <head> before the page paints, so the header never flashes inside the apps.
export const APP_MODE_SCRIPT = `(function(){var d=document.documentElement,u=navigator.userAgent,a=false;
try{a=(window.matchMedia&&matchMedia('(display-mode: standalone)').matches)||navigator.standalone===true||/TokunboApp/i.test(u)||document.referrer.indexOf('android-app://')===0;
if(/[?&]source=app\\b/.test(location.search))sessionStorage.setItem('tcApp','1');if(sessionStorage.getItem('tcApp')==='1')a=true;}catch(e){}
if(a)d.classList.add('tc-in-app');if(/TokunboApp-(iOS|Android)/i.test(u))d.classList.add('tc-in-app','tc-native');})();`;

const ITEMS: [string, string, string][] = [
  ["Home", "/", '<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>'],
  ["Stories", "/stories/", '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 7h8M8 11h8M8 15h5"/>'],
  ["Community", "/community/", '<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/>'],
  ["Jobs", "/community/jobs/", '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2M3 13h18"/>'],
  ["Directory", "/directory/", '<path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/>'],
];

const MARK_SCRIPT = `(function(){var p=location.pathname,b=null;document.querySelectorAll('.tcapp-nav a').forEach(function(a){var d=a.getAttribute('data-p');if((d==='/'&&p==='/')||(d!=='/'&&p.indexOf(d)===0)){if(!b||d.length>b.getAttribute('data-p').length)b=a;}});if(b)b.setAttribute('aria-current','page');
if('serviceWorker' in navigator){window.addEventListener('load',function(){navigator.serviceWorker.register('/tc-sw.js',{scope:'/'}).catch(function(){});});}})();`;

export function AppNav() {
  return (
    <>
      <nav className="tcapp-nav" aria-label="App menu">
        {ITEMS.map(([label, href, svg]) => (
          <a key={href} href={href} data-p={href}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" dangerouslySetInnerHTML={{ __html: svg }} />
            {label}
          </a>
        ))}
      </nav>
      <script dangerouslySetInnerHTML={{ __html: MARK_SCRIPT }} />
    </>
  );
}
