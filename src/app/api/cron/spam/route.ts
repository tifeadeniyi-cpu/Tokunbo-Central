import { spamSweep } from "@/lib/spam";
import { sendAccountMail, siteOrigin } from "@/lib/mail";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

/** Vercel Cron, daily at about 6am Central (WordPress tcss_daily_sweep): reviews recent and held community posts,
 *  hides spam, suspends the posters, and emails the team a summary on days something happened. */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) return new Response("Unauthorized", { status: 401 });
  const r = await spamSweep();
  if (r.removed.length || r.suspended || r.leftovers || r.deleted || r.held) {
    const lines = [
      `Daily spam sweep on Tokunbo Central.`, ``,
      `Hidden as spam: ${r.removed.length}${r.removed.length ? "\n" + r.removed.map((x) => `  - ${x}`).join("\n") : ""}`,
      `Accounts suspended: ${r.suspended}`,
      `Other posts hidden from suspended accounts: ${r.leftovers}`,
      `Old suspended accounts deleted: ${r.deleted}`,
      `Posts waiting for your approval: ${r.held}${r.held ? ` (${siteOrigin()}/manage/community/?status=pending)` : ""}`, ``,
      `Spam log and suspended accounts: ${siteOrigin()}/manage/community/spam/`,
      `To restore someone caught by mistake, open them in Members and lift the restriction.`,
    ];
    await sendAccountMail("info@tokunbocentral.com", `Spam sweep: ${r.removed.length} removed, ${r.held} waiting for review`, lines.join("\n")).catch(() => false);
  }
  return Response.json({ ok: true, removed: r.removed.length, suspended: r.suspended, leftovers: r.leftovers, deleted: r.deleted, held: r.held });
}
