import { z } from "zod";
import { sql } from "@/lib/db";

// Receives batches of raw WordPress records, sent from a logged-in wp-admin tab,
// and stores them losslessly in staging.wp_raw. Protected by IMPORT_SECRET.
// Remove this route once WordPress is retired.

export const dynamic = "force-dynamic";

const ALLOWED_ORIGINS = new Set(["https://tokunbocentral.com", "https://red-fly-621574.hostingersite.com"]);

function cors(origin: string | null) {
  const h = new Headers({
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
    "Access-Control-Max-Age": "600",
    Vary: "Origin",
  });
  if (origin && ALLOWED_ORIGINS.has(origin)) h.set("Access-Control-Allow-Origin", origin);
  return h;
}

const Body = z.object({
  kind: z.string().regex(/^[a-z0-9_:\-]{1,64}$/),
  items: z.array(z.object({ id: z.number().int(), data: z.unknown() })).max(500),
});

export async function OPTIONS(req: Request) {
  return new Response(null, { status: 204, headers: cors(req.headers.get("origin")) });
}

export async function POST(req: Request) {
  const headers = cors(req.headers.get("origin"));
  const secret = process.env.IMPORT_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return Response.json({ error: "unauthorized" }, { status: 401, headers });
  }
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: parsed.error.flatten() }, { status: 400, headers });
  const { kind, items } = parsed.data;
  if (items.length === 0) return Response.json({ ok: true, upserted: 0 }, { headers });

  const ids = items.map((i) => i.id);
  const datas = items.map((i) => JSON.stringify(i.data));
  await sql`
    insert into staging.wp_raw (kind, wp_id, data)
    select ${kind}, u.id, u.data::jsonb
    from unnest(${ids}::bigint[], ${datas}::text[]) as u(id, data)
    on conflict (kind, wp_id) do update set data = excluded.data, fetched_at = now()`;
  return Response.json({ ok: true, upserted: items.length }, { headers });
}
