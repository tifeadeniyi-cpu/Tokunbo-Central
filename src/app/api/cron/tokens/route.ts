import { sql } from "@/lib/db";
import { earnForPost, earnForSolved, takeBackPost, sweepListings, qualifyReferral, refundSpend } from "@/lib/rewards/engine";
import { sweepRefunds, dropUnpaid } from "@/lib/rewards/recognition";
import { sendDue } from "@/lib/account/icount";
import { ticketsHourly } from "@/lib/tickets/core";
import { gigsHourly } from "@/lib/gigs/core";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

/**
 * Vercel Cron, hourly (WordPress tctk_hourly): catches anything the live hooks missed. Idempotent, so it can run any
 * time: posts from the last 3 days, solved answers from the last 60, tokens taken back for removed posts, new live
 * listings, confirmed invites, and refunds for declined recognitions and Guaranteed Shares.
 */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) return new Response("Unauthorized", { status: 401 });
  const n = { posts: 0, solved: 0, removed: 0, referrals: 0, shares: 0 };
  const posts = (await sql`select id::text from forum_posts where status = 'publish' and user_id is not null and created_at > now() - interval '3 days' order by created_at limit 3000`) as { id: string }[];
  for (const p of posts) if ((await earnForPost(p.id)) > 0) n.posts++;
  const solved = (await sql`select id::text from forum_posts where is_answer and status = 'publish' and created_at > now() - interval '60 days'`) as { id: string }[];
  for (const p of solved) if ((await earnForSolved(p.id)) > 0) n.solved++;
  const gone = (await sql`select distinct substring(l.ref from '[0-9]+$') id from token_ledger l
    left join forum_posts p on p.id::text = substring(l.ref from '[0-9]+$')
    where (l.ref like 'post:%' or l.ref like 'solved:%') and l.amount > 0 and l.created_at > now() - interval '30 days' and (p.id is null or p.status <> 'publish')
      and not exists (select 1 from token_ledger r where r.reverses_id = l.id)`) as { id: string }[];
  for (const g of gone) { await takeBackPost(g.id); n.removed++; }
  await sweepListings();
  const refs = (await sql`select r.referred_id from token_referrals r join "user" u on u.id = r.referred_id where r.qualification = 'pending' and u."emailVerified" limit 200`) as { referred_id: string }[];
  for (const r of refs) { await qualifyReferral(r.referred_id); n.referrals++; }
  await sweepRefunds();
  await dropUnpaid();
  const shares = (await sql`select id::text, guarantee_entry_id from content_submissions where guarantee_entry_id is not null and guarantee_refund_entry_id is null
    and status in ('rejected', 'declined', 'spam', 'trash')`) as { id: string; guarantee_entry_id: number }[];
  for (const s of shares) {
    const e = await refundSpend(Number(s.guarantee_entry_id), "Guaranteed Share refunded");
    if (e) { await sql`update content_submissions set guarantee_refund_entry_id = ${e} where id = ${s.id}`; n.shares++; }
  }
  // iCount reminder emails once a day (WordPress tcx_daily). Only once the app is the live site, so members
  // never get the same reminder from WordPress and from here.
  let icount = 0;
  if (process.env.SITE_LIVE === "1" && new Date().getUTCHours() === 14) icount = await sendDue().catch(() => 0);
  await sql`delete from icount_claims where created_at < now() - interval '31 days'`.catch(() => undefined);
  // Ticket orders: catch missed Stripe returns, release lapsed holds, send 24-hour reminders (WordPress tctx_daily).
  const tickets = await ticketsHourly().catch((e) => ({ error: String(e) }));
  // Gigs: settle missed booking returns, enforce gig limits, booking reminders (WordPress tcg_hourly + tcgb_cron).
  const gigs = await gigsHourly().then(() => "ok", (e) => ({ error: String(e) }));
  return Response.json({ ...n, icount, tickets, gigs });
}
