import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { sql } from "@/lib/db";
import { STAFF_ROLES } from "@/lib/staff";
import { buildMusic } from "@/lib/feeds/music";
import { buildFashion } from "@/lib/feeds/fashion";
import { buildMovies, buildYoutube } from "@/lib/feeds/media";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

// Staff-only forced rebuild for the daily skills (was ?fresh=1 / mv-rebuild on WordPress).
// POST /api/feeds/refresh/?feed=music|fashion|movies|youtube from a signed-in admin or editor tab.
const BUILDERS: Record<string, () => Promise<object | null>> = {
  music: buildMusic, fashion: buildFashion, movies: buildMovies, youtube: () => buildYoutube(20),
};

export async function POST(req: Request) {
  const s = await auth.api.getSession({ headers: await headers() });
  if (!s || !STAFF_ROLES.has((s.user as { role?: string }).role ?? "")) return Response.json({ error: "Staff sign-in required" }, { status: 401 });
  const feed = new URL(req.url).searchParams.get("feed") ?? "";
  const build = BUILDERS[feed];
  if (!build) return Response.json({ error: `feed must be one of ${Object.keys(BUILDERS).join(", ")}` }, { status: 400 });
  const d = (await build()) as Record<string, unknown> | null;
  if (!d) return Response.json({ error: "The build returned nothing; the last good data was kept." }, { status: 502 });
  // movies and youtube store themselves; music and fashion go to the same cache rows their public routes read.
  if (feed === "music" || feed === "fashion") {
    await sql`insert into feed_cache (key, data, updated_at) values (${feed}, ${JSON.stringify(d)}::jsonb, now())
      on conflict (key) do update set data = excluded.data, updated_at = now()`;
  }
  return Response.json(d);
}
