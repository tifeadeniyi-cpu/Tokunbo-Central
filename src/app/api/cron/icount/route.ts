import { sql } from "@/lib/db";
import { audit } from "@/lib/admin/audit";
import { ref } from "@/lib/admin/icount";
import { processWithdrawal } from "@/lib/admin/icount-jobs";
import { recordJobRun } from "@/lib/admin/config";

export const dynamic = "force-dynamic";

/**
 * Vercel Cron, every 5 minutes, with "Authorization: Bearer $CRON_SECRET".
 * 1. Resumes verified withdrawals that are queued or need a retry (each stage is idempotent).
 * 2. Publishes scheduled releases whose time has passed, through the same atomic function staff use, which
 *    refuses releases that went stale after approval.
 */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) return new Response("Unauthorized", { status: 401 });
  try { return await run(); } catch (e) { await recordJobRun("icount", false, e instanceof Error ? e.name : "error"); throw e; }
}

async function run() {
  const wds = (await sql`select id from icount.withdrawal_requests where verification = 'verified' and processing in ('queued','retry') order by received_at limit 10`) as { id: number }[];
  let processed = 0;
  for (const w of wds) if ((await processWithdrawal(w.id)).ok) processed++;
  const due = (await sql`select id, reviewed_by from icount.snapshots where state = 'scheduled' and scheduled_for <= now() order by scheduled_for limit 1`) as { id: number; reviewed_by: string | null }[];
  const published: string[] = []; const refused: string[] = [];
  for (const s of due) {
    const [r] = (await sql`select icount.publish_snapshot(${s.id}, ${s.reviewed_by}) r`) as { r: string }[];
    if (r!.r === "published") published.push(ref.snap(s.id));
    else {
      // Leave it visible to staff instead of retrying every 5 minutes: back to approved, with the reason logged.
      await sql`update icount.snapshots set state = 'approved', scheduled_for = null, version = version + 1 where id = ${s.id} and state = 'scheduled'`;
      refused.push(`${ref.snap(s.id)}:${r!.r}`);
    }
    await audit(null, { action: r!.r === "published" ? "icount.snapshot.publish" : "icount.snapshot.schedule_failed", type: "icount_snapshot", id: ref.snap(s.id), reason: r!.r === "published" ? "Scheduled publication" : `Scheduler refused: ${r!.r}` });
  }
  await recordJobRun("icount", processed === wds.length && refused.length === 0, `Withdrawals ${processed}/${wds.length}; published ${published.length}; refused ${refused.length}`);
  return Response.json({ ok: true, withdrawals: { attempted: wds.length, processed }, published, refused });
}
