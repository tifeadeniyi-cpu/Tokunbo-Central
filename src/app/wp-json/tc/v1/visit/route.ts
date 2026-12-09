import { me } from "@/lib/members/core";
import { earn, DAY, checkProfileReward, qualifyReferral } from "@/lib/rewards/engine";
import { claimFor } from "@/lib/rewards/recognition";

// Daily visit token (WordPress snippet 198 template_redirect), pinged once a day by the site header. Also catches up
// the one-off checks WordPress ran on page loads: profile completed, invite confirmed, recognitions sent by email.
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const m = await me(req);
  if (!m) return Response.json({ ok: 0 }, { status: 401 });
  const d = DAY();
  const got = await earn(m.id, "visit", `visit:${d}`, { note: "Daily visit" }).catch(() => 0);
  await checkProfileReward(m.id).catch(() => 0);
  await qualifyReferral(m.id).catch(() => undefined);
  await claimFor(m.id).catch(() => 0);
  return Response.json({ ok: 1, got, day: d }, { headers: { "Cache-Control": "no-store" } });
}
