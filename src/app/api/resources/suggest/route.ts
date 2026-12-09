import { NextResponse, type NextRequest } from "next/server";
import { auth } from "@/lib/auth";
import { sql } from "@/lib/db";
import { sendAccountMail } from "@/lib/mail";
import { allow } from "@/lib/throttle";
import { RES_CATS } from "@/lib/resources";

export const dynamic = "force-dynamic";

// Suggest a resource (WordPress tcrs_suggest): honeypot, five a day per visitor, stored as a pending resource for
// staff to review, and an email to info@ with Reply-To set to the sender.
export async function POST(req: NextRequest) {
  const say = (ok: 0 | 1, msg: string) => NextResponse.json({ ok, msg });
  const origin = req.headers.get("origin");
  if (origin && new URL(origin).host !== req.nextUrl.host) return new NextResponse("Bad origin", { status: 403 });
  const f = await req.formData();
  const g = (k: string, n: number) => String(f.get(k) ?? "").trim().slice(0, n);
  if (g("company_site", 200)) return say(1, "Thank you!");
  const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0]!.trim() || "unknown";
  const name = g("name", 80).replace(/[\r\n]+/g, " "), url = g("url", 500), cat = g("cat", 30), desc = g("desc", 400);
  const prov = !!g("provider", 5);
  const s = await auth.api.getSession({ headers: req.headers }).catch(() => null);
  const email = s?.user.email ?? g("email", 120);
  let okUrl = false;
  try { okUrl = /^https?:$/.test(new URL(url).protocol); } catch { okUrl = false; }
  if (name.length < 2 || !okUrl) return say(0, "Please add the name and a valid website address.");
  if (!RES_CATS[cat]) return say(0, "Please choose a category.");
  if (desc.length < 20) return say(0, "Please tell us a little about it (at least 20 characters).");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return say(0, "Please add your email so we can follow up.");
  if (!(await allow(`tcrs:${ip}`, 5, 86400))) return say(0, "Thanks! You’ve sent several suggestions already. Please try again tomorrow.");
  await sql`insert into resources (name, description, url, cat, status, user_id, email, provider)
    values (${name}, ${desc}, ${url}, ${cat}, 'pending', ${s?.user.id ?? null}, ${email}, ${prov})`;
  await sendAccountMail("info@tokunbocentral.com", `${prov ? "Platform submitted by provider: " : "Resource suggested: "}${name}`,
    `Name: ${name}\nWebsite: ${url}\nCategory: ${RES_CATS[cat]![0]}\nFrom: ${email}${prov ? " (represents the company)" : ""}\n\n${desc}`, email).catch(() => null);
  return say(1, "Thank you! Our team will review it before it appears on the page.");
}
