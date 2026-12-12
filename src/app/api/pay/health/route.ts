import { NextResponse } from "next/server";
import { payReady, stripe } from "@/lib/pay";

/* Public, read-only check that the Stripe key works: lists one Checkout Session (needs the key's Checkout Sessions
   access). Shows only ok/mode/error, never ids or amounts. Cached for 10 minutes so it can't burn the Stripe rate limit. */
export const dynamic = "force-dynamic";
let last: { at: number; body: Record<string, unknown> } | null = null;

export async function GET() {
  if (last && Date.now() - last.at < 600_000) return NextResponse.json({ ...last.body, cached: true }, { headers: { "cache-control": "no-store" } });
  const key = process.env.STRIPE_SECRET_KEY ?? "";
  const mode = /_(live)_/.test(key) ? "live" : /_(test)_/.test(key) ? "test" : null;
  let body: Record<string, unknown>;
  if (!key) body = { ok: false, msg: "STRIPE_SECRET_KEY is not set." };
  else if (!payReady()) body = { ok: false, msg: "STRIPE_SECRET_KEY doesn't look like a Stripe secret or restricted key (sk_… or rk_…)." };
  else {
    try {
      await stripe("GET", "checkout/sessions?limit=1");
      body = { ok: true, mode, kind: key.startsWith("rk_") ? "restricted" : "secret" };
    } catch (e) {
      body = { ok: false, mode, msg: (e as Error).message.replace(/(sk|rk)_[A-Za-z0-9_*]+/g, "[key]").slice(0, 300) };
    }
  }
  last = { at: Date.now(), body };
  return NextResponse.json(body, { headers: { "cache-control": "no-store" } });
}
