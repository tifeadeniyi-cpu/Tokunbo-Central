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
      beforeFiles: [],
      afterFiles: [],
      fallback: [{ source: "/:path*", destination: `${WP_ORIGIN}/:path*` }],
    };
  },
};

export default nextConfig;
