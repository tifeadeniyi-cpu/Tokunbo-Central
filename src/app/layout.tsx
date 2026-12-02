import "./globals.css";
import type { Metadata } from "next";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { DEFAULT_OG, ORG_LD, ld } from "@/lib/seo";

export const metadata: Metadata = {
  metadataBase: new URL("https://tokunbocentral.com"),
  title: { default: "Tokunbo Central", template: "%s – Tokunbo Central" },
  description: "A global media, community, and resource platform for Africans in the diaspora.",
  openGraph: { siteName: "Tokunbo Central", locale: "en_US", images: [DEFAULT_OG] },
  twitter: { card: "summary_large_image" },
  icons: { icon: "/wp-content/uploads/2026/12/tc-icon-2026-12-192.png", apple: "/wp-content/uploads/2026/12/tc-icon-2026-12-180.png" },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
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
      </body>
    </html>
  );
}
