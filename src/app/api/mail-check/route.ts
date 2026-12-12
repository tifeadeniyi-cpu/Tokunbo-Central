import { promises as dns } from "node:dns";
import { sql } from "@/lib/db";
import { accountMailReady, sendAccountMail } from "@/lib/mail";

export const dynamic = "force-dynamic";

// Temporary check after connecting Resend: reports whether sending is configured and whether the sender's domain
// is verified in Resend. ?send=1 sends one test email to the team inbox (fixed address, at most once an hour).
// Never returns keys or addresses other than the sender domain.
export async function GET(req: Request) {
  const from = process.env.ADMIN_EMAIL_FROM ?? "";
  const fromDomain = (from.match(/@([^>\s]+)/)?.[1] ?? "").toLowerCase();
  let domains: { name: string; status: string }[] = [];
  let apiStatus = 0;
  if (process.env.RESEND_API_KEY) {
    const r = await fetch("https://api.resend.com/domains", { headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}` } }).catch(() => null);
    apiStatus = r?.status ?? -1;
    if (r?.ok) domains = (((await r.json()) as { data?: { name: string; status: string }[] }).data ?? []).map((d) => ({ name: d.name, status: d.status }));
  }
  // ?add=1 adds tokunbocentral.com (fixed) to Resend once and returns the DNS records it needs (not secret).
  let records: unknown = null;
  if (process.env.RESEND_API_KEY && new URL(req.url).searchParams.get("add") === "1") {
    const H = { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" };
    const list = (await (await fetch("https://api.resend.com/domains", { headers: H })).json()) as { data?: { id: string; name: string }[] };
    let id = list.data?.find((d) => d.name === "tokunbocentral.com")?.id;
    if (!id) {
      const c = await fetch("https://api.resend.com/domains", { method: "POST", headers: H, body: JSON.stringify({ name: "tokunbocentral.com" }) });
      const j = (await c.json()) as { id?: string; message?: string };
      if (!c.ok) records = { error: c.status, message: j.message ?? "" };
      id = j.id;
    }
    if (id) {
      const d = (await (await fetch(`https://api.resend.com/domains/${id}`, { headers: H })).json()) as { status?: string; region?: string; records?: { record: string; name: string; type: string; value: string; priority?: number; status: string }[] };
      records = { status: d.status, region: d.region, records: d.records };
    }
  }
  // ?verify=1 asks Resend to check tokunbocentral.com's DNS records again.
  if (process.env.RESEND_API_KEY && new URL(req.url).searchParams.get("verify") === "1") {
    const H = { Authorization: `Bearer ${process.env.RESEND_API_KEY}` };
    const list = (await (await fetch("https://api.resend.com/domains", { headers: H })).json()) as { data?: { id: string; name: string }[] };
    const id = list.data?.find((d) => d.name === "tokunbocentral.com")?.id;
    if (id) { const v = await fetch(`https://api.resend.com/domains/${id}/verify`, { method: "POST", headers: H }); records = { verify: v.status }; }
  }
  // Public DNS for the domain, to see where its records are managed and whether the Resend ones are in.
  const q = async (f: () => Promise<unknown>) => { try { return await f(); } catch (e) { return String((e as { code?: string }).code ?? "error"); } };
  const dnsInfo = new URL(req.url).searchParams.get("dns") === "1" ? {
    ns: await q(() => dns.resolveNs("tokunbocentral.com")),
    mx: await q(() => dns.resolveMx("tokunbocentral.com")),
    dkim: await q(() => dns.resolveTxt("resend._domainkey.tokunbocentral.com")),
    sendMx: await q(() => dns.resolveMx("send.tokunbocentral.com")),
    sendTxt: await q(() => dns.resolveTxt("send.tokunbocentral.com")),
    dmarc: await q(() => dns.resolveTxt("_dmarc.tokunbocentral.com")),
  } : null;
  let sent: boolean | string = "not requested";
  if (new URL(req.url).searchParams.get("send") === "1") {
    await sql`create table if not exists mail_check_log (at timestamptz not null default now())`;
    const [n] = (await sql`select count(*)::int n from mail_check_log where at > now() - interval '1 hour'`) as { n: number }[];
    if ((n?.n ?? 0) > 0) sent = "skipped: one test per hour";
    else {
      await sql`insert into mail_check_log default values`;
      sent = await sendAccountMail("info@tokunbocentral.com", "Test email from the new Tokunbo Central site", "This is a one-off test sent after connecting Resend to the new site on Vercel. No action is needed.");
    }
  }
  return Response.json({ ready: accountMailReady(), fromDomain, apiStatus, domains, sent, records, dnsInfo }, { headers: { "Cache-Control": "no-store" } });
}
