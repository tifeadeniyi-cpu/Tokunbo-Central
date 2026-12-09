import type { Metadata } from "next";

export const metadata: Metadata = { title: "Notifications", robots: { index: false, follow: false } };

// The list, tabs and settings are drawn in the browser by the notification script (NotifBell), as on WordPress.
export default function NotificationsPage() {
  return (
    <div className="wrap">
      <style dangerouslySetInnerHTML={{ __html: ".tcdm-gate{max-width:560px;margin:40px auto;text-align:center;font-family:Arial,sans-serif}.tcdm-gate h2{font:700 28px 'Playfair Display',Georgia,serif;margin:0 0 8px}.tcdm-gate p{color:#5c635e}.tcdm-btn{display:inline-block;background:#1f4a33;color:#fff!important;padding:11px 20px;border-radius:8px;font-weight:700;text-decoration:none}" }} />
      <div id="tcnp"><div className="tcn-load">Loading…</div></div>
    </div>
  );
}
