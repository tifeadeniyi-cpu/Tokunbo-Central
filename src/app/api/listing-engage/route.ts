import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { sql } from "@/lib/db";

export const dynamic = "force-dynamic";
const noStore = { "Cache-Control": "private, no-store" };

async function state(id: string, userId: string | null) {
  const [counts] = (await sql`
    select coalesce(sum((vote = 1)::int), 0)::int up, coalesce(sum((vote = -1)::int), 0)::int down,
      (select vote from listing_votes where listing_wp_id = ${id} and user_id = ${userId}) mine
    from listing_votes where listing_wp_id = ${id}`) as { up: number; down: number; mine: number | null }[];
  const reviews = (await sql`
    select r.id::text, r.rating, r.body, r.created_at, split_part(u.name, ' ', 1) as author
    from listing_reviews r join "user" u on u.id = r.user_id
    where r.listing_wp_id = ${id} and r.status = 'approved' order by r.created_at desc limit 50`) as { id: string; rating: number; body: string; created_at: string; author: string }[];
  const [mineReview] = userId
    ? ((await sql`select rating, body, status from listing_reviews where listing_wp_id = ${id} and user_id = ${userId}`) as { rating: number; body: string; status: string }[])
    : [];
  const avg = reviews.length ? Math.round((reviews.reduce((a, r) => a + r.rating, 0) / reviews.length) * 10) / 10 : null;
  return { ...counts, reviews, avg, myReview: mineReview ?? null, signedIn: Boolean(userId) };
}

const idOk = (v: unknown): v is string => typeof v === "string" && /^\d{1,10}$/.test(v);

export async function GET(req: NextRequest) {
  const id = req.nextUrl.searchParams.get("id");
  if (!idOk(id)) return NextResponse.json({ error: "bad_id" }, { status: 400 });
  const session = await auth.api.getSession({ headers: req.headers });
  return NextResponse.json(await state(id, session?.user.id ?? null), { headers: noStore });
}

const Body = z.discriminatedUnion("action", [
  z.object({ action: z.literal("vote"), id: z.string().regex(/^\d{1,10}$/), vote: z.enum(["up", "down", "none"]) }),
  z.object({ action: z.literal("review"), id: z.string().regex(/^\d{1,10}$/), rating: z.number().int().min(1).max(5), body: z.string().trim().max(2000) }),
]);

export async function POST(req: NextRequest) {
  const session = await auth.api.getSession({ headers: req.headers });
  if (!session) return NextResponse.json({ error: "sign_in" }, { status: 401, headers: noStore });
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "bad_request" }, { status: 400 });
  const b = parsed.data;
  const exists = (await sql`select 1 from listings where wp_id = ${b.id} and status = 'publish'`) as unknown[];
  if (!exists.length) return NextResponse.json({ error: "not_found" }, { status: 404 });
  const uid = session.user.id;
  if (b.action === "vote") {
    if (b.vote === "none") await sql`delete from listing_votes where user_id = ${uid} and listing_wp_id = ${b.id}`;
    else await sql`insert into listing_votes (user_id, listing_wp_id, vote) values (${uid}, ${b.id}, ${b.vote === "up" ? 1 : -1})
      on conflict (user_id, listing_wp_id) do update set vote = excluded.vote, created_at = now()`;
  } else {
    // New and edited reviews wait for the team to approve them before they show.
    await sql`insert into listing_reviews (listing_wp_id, user_id, rating, body) values (${b.id}, ${uid}, ${b.rating}, ${b.body})
      on conflict (listing_wp_id, user_id) do update set rating = excluded.rating, body = excluded.body, status = 'pending', created_at = now()`;
  }
  return NextResponse.json(await state(b.id, uid), { headers: noStore });
}
