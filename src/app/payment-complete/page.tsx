import type { Metadata } from "next";
import { confirmSession, payTokenOk } from "@/lib/pay";
import "@/lib/pay-handlers";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Payment", robots: { index: false }, alternates: { canonical: "/payment-complete/" } };

// The page Stripe sends buyers back to (WordPress page 2575, [tc_payment_status] in snippet 29).
const CSS = `.tc-pay{max-width:640px;margin:2rem auto;padding:1.6rem;border-radius:16px;background:#FAF7F2;border:1px solid #eadfcd;font-family:Montserrat,sans-serif}.tc-pay h2{font-family:"Playfair Display",serif;color:#581E30;margin-top:0}.tc-pay-ok{border-left:6px solid #2e6b3d}.tc-pay-warn{border-left:6px solid #B98A3E}.tc-pay-btn{display:inline-block;background:#581E30;color:#fff!important;padding:.7rem 1.3rem;border-radius:999px;font-weight:800;text-decoration:none}`;

type SP = { session_id?: string; cancel?: string; t?: string; r?: string; k?: string; back?: string };

export default async function PaymentComplete({ searchParams }: { searchParams: Promise<SP> }) {
  const q = await searchParams;
  const box = (cls: string, body: React.ReactNode) => (<><style dangerouslySetInnerHTML={{ __html: CSS }} /><div className="wrap"><div className={`tc-pay ${cls}`}>{body}</div></div></>);
  if (q.cancel) {
    const ok = q.t && q.r && q.k && payTokenOk(`${q.t}:${q.r}`, q.k);
    const back = q.back && /^\/[a-z0-9/_?=&%.-]*$/i.test(q.back) && !q.back.startsWith("//") ? q.back : "/";
    return box("tc-pay-warn", <>
      <h2>Payment not completed</h2>
      <p>{ok ? "Your details are saved, but the payment did not go through. You have not been charged." : "You have not been charged. Please try again or email info@tokunbocentral.com."}</p>
      {ok && <p><a className="tc-pay-btn" href={`/api/pay/retry/?t=${encodeURIComponent(q.t!)}&r=${encodeURIComponent(q.r!)}&k=${encodeURIComponent(q.k!)}`}>Try payment again</a></p>}
      <p>{ok && <><a href={back}>Go back</a> · </>}Questions? Email <a href="mailto:info@tokunbocentral.com">info@tokunbocentral.com</a>.</p>
    </>);
  }
  const r = await confirmSession(String(q.session_id ?? ""));
  if (r.state === "unknown") return box("", <p>Nothing to show here.</p>);
  if (r.state === "error") return box("tc-pay-warn", <p>We could not confirm your payment just yet. If you were charged, you will receive a receipt from Stripe, and our team will follow up.</p>);
  if (r.state === "pending") return box("tc-pay-warn", <><h2>Payment pending</h2><p>Your payment is still processing. You will receive a receipt from Stripe once it completes.</p></>);
  return box("tc-pay-ok", <>
    <h2>Thank you, payment received!</h2>
    <p>{r.message ?? "Thank you! Your payment was received."}</p>
    <p><a className="tc-pay-btn" href="/">Back to Tokunbo Central</a></p>
  </>);
}
