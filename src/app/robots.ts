import type { MetadataRoute } from "next";

// Until the domain points here, keep the vercel.app copy out of search results (pages also carry canonical
// links to tokunbocentral.com). Set SITE_LIVE=1 in Vercel when the domain moves.
export default function robots(): MetadataRoute.Robots {
  if (process.env.SITE_LIVE !== "1") return { rules: [{ userAgent: "*", disallow: "/" }] };
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/wp-admin/", "/api/", "/preview/", "/ported/"] }],
    sitemap: "https://tokunbocentral.com/sitemap.xml",
  };
}
