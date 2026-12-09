import { NextResponse, type NextRequest } from "next/server";
import { payReady, payTokenOk, resumeCheckout } from "@/lib/pay";
import "@/lib/pay-handlers";

export const dynamic = "force-dynamic";

// "Try payment again" from the cancelled-payment page (WordPress ?tc_pay_retry=).
export async function GET(req: NextRequest) {
  const p = req.nextUrl.searchParams;
  const t = p.get("t") ?? "", r = p.get("r") ?? "", k = p.get("k") ?? "";
  const fail = NextResponse.redirect(new URL("/payment-complete/?cancel=1", req.url), 303);
  if (!t || !r || !payTokenOk(`${t}:${r}`, k) || !payReady()) return fail;
  const url = await resumeCheckout(t, r).catch(() => null);
  return url ? NextResponse.redirect(url, 303) : fail;
}
