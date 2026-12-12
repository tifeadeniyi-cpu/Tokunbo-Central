import "./globals.css";
import type { Metadata } from "next";
import { unstable_cache } from "next/cache";
import { setting, IDENTITY_FALLBACK, type Identity } from "@/lib/admin/config";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { AppNav, APP_MODE_SCRIPT } from "@/components/AppNav";
import { DEFAULT_OG, ORG_LD, ld } from "@/lib/seo";

// Name, address and description come from Settings → General (platform_identity), cached for 5 minutes and refreshed
// when the setting is saved. Falls back to the built-in values if the database is unreachable.
const identity = unstable_cache(async () => setting<Identity>("platform_identity", IDENTITY_FALLBACK), ["platform-identity"], { revalidate: 300, tags: ["platform-settings"] });

export async function generateMetadata(): Promise<Metadata> {
  const id = await identity().catch(() => IDENTITY_FALLBACK);
  return {
    metadataBase: new URL(id.url || IDENTITY_FALLBACK.url),
    title: { default: id.name, template: `%s – ${id.name}` },
    description: id.description,
    openGraph: { siteName: id.name, locale: "en_US", images: [DEFAULT_OG] },
    twitter: { card: "summary_large_image" },
    icons: { icon: "/wp-content/uploads/2026/12/tc-icon-2026-12-192.png", apple: "/wp-content/uploads/2026/12/tc-icon-2026-12-180.png" },
    manifest: "/manifest.webmanifest",
    appleWebApp: { capable: true, title: "Tokunbo", statusBarStyle: "black-translucent" },
    other: { "mobile-web-app-capable": "yes" },
  };
}

export const viewport = { themeColor: "#22301C" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: APP_MODE_SCRIPT }} />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link href="https://fonts.googleapis.com/css2?family=Montserrat:wght@400;500;600;700;800&family=Playfair+Display:wght@600;700&display=swap" rel="stylesheet" />
      </head>
      <body>
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: ld(ORG_LD) }} />
        <div className="site">
          <SiteHeader />
          <main>{children}</main>
          <SiteFooter />
        </div>
        <AppNav />
      </body>
    </html>
  );
}
