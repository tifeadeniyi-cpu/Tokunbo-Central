import type { NextConfig } from "next";

// Phase 1: anything this app does not handle yet is passed through to WordPress.
// WP_ORIGIN starts as https://tokunbocentral.com and moves to a wp. subdomain
// before the domain is pointed at Vercel.
const WP_ORIGIN = process.env.WP_ORIGIN ?? "https://tokunbocentral.com";

const nextConfig: NextConfig = {
  // WordPress addresses end in a slash; keep the same URLs so links and search rankings carry over.
  trailingSlash: true,
  async rewrites() {
    return {
      // Installable web app and Android app-link files (WordPress snippet 128), now served by this app.
      beforeFiles: [
        { source: "/manifest.webmanifest", destination: "/api/app/manifest/" },
        { source: "/tc-sw.js", destination: "/api/app/sw/" },
        { source: "/tc-offline/", destination: "/api/app/offline/" },
        { source: "/.well-known/assetlinks.json", destination: "/api/app/assetlinks/" },
      ],
      afterFiles: [],
      fallback: [{ source: "/:path*", destination: `${WP_ORIGIN}/:path*` }],
    };
  },
};

export default nextConfig;
