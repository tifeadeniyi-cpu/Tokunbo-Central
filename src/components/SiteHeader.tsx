import { mainMenu, LOGO } from "@/lib/menu";
import { AccountLink } from "@/components/AccountLink";
import { NotifBell } from "@/components/NotifBell";
import { ProfileSettings } from "@/components/ProfileSettings";
import { VisitPing } from "@/components/VisitPing";
import { ProfileNudge } from "@/components/ProfileNudge";
import { GeoAware } from "@/components/GeoAware";

export function SiteHeader() {
  return (
    <header className="tc-header">
      <div className="tc-header-in">
        <a href="/" className="tc-logo" aria-label="Tokunbo Central home">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={LOGO} width={480} height={205} alt="Tokunbo Central" />
        </a>
        <nav className="tc-nav" aria-label="Main">
          <ul>
            {mainMenu.map((item) => (
              <li key={item.label} className={item.children ? "has-sub" : undefined}>
                {item.cta ? <AccountLink /> : <a href={item.href}>{item.label}</a>}
                {item.children && (
                  <ul className="tc-sub">
                    {item.children.map((c) => (
                      <li key={c.label}><a href={c.href}>{c.label}</a></li>
                    ))}
                  </ul>
                )}
              </li>
            ))}
          </ul>
        </nav>
        <details className="tc-mnav">
          <summary aria-label="Open menu"><span /><span /><span /></summary>
          <ul>
            {mainMenu.map((item) => (
              <li key={item.label}>
                {item.cta ? <AccountLink /> : <a href={item.href}>{item.label}</a>}
                {item.children && (
                  <ul>{item.children.map((c) => <li key={c.label}><a href={c.href}>{c.label}</a></li>)}</ul>
                )}
              </li>
            ))}
          </ul>
        </details>
        <GeoAware />
        <NotifBell />
        <ProfileSettings />
        <VisitPing />
        <ProfileNudge />
      </div>
    </header>
  );
}
