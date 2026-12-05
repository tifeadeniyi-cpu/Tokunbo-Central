import { buildMovies, buildYoutube, readFeed, type Movies } from "@/lib/feeds/media";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

/**
 * Vercel Cron, hourly, with "Authorization: Bearer $CRON_SECRET". Refreshes Trending on YouTube every run
 * (the stalest channels first) and the African movies listings twice a day, as the WordPress jobs did.
 */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) return new Response("Unauthorized", { status: 401 });
  const yt = await buildYoutube().catch(() => null);
  const mv = await readFeed<Movies>("mv");
  const due = !mv || Date.now() / 1000 - mv.t > 11 * 3600 || new URL(req.url).searchParams.has("movies");
  const movies = due ? await buildMovies().catch(() => null) : null;
  return Response.json({
    youtube: yt ? { videos: yt.videos.length, channels: yt.channels } : "failed",
    movies: due ? (movies ? Object.fromEntries(Object.entries(movies.m).map(([k, x]) => [k, { netflix: x.nf?.items.length ?? null, cinema: x.cin?.length ?? null }])) : "failed") : "not due",
    soon: movies?.soon?.length,
  });
}
