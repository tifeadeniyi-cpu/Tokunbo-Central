import { NextResponse, type NextRequest } from "next/server";
import { auth } from "@/lib/auth";
import { sql } from "@/lib/db";
import { sendAccountMail } from "@/lib/mail";
import { allow } from "@/lib/throttle";
import { CONTACT_TOPICS } from "@/lib/contact";

export const dynamic = "force-dynamic";

// The contact form (WordPress snippet 42, admin_post_tc_contact): honeypot, a 3-second minimum, five messages a day
// per visitor, then an email to info@ with Reply-To set to the sender. Messages also land in the admin portal's
// Support inbox (support_messages), as WordPress's tc_msg posts did.
export async function POST(req: NextRequest) {
  const back = (sent: string) => NextResponse.redirect(new URL(`/contact/?sent=${sent}#contact-form`, req.url), 303);
  const origin = req.headers.get("origin");
  if (origin && new URL(origin).host !== req.nextUrl.host) return new NextResponse("Bad origin", { status: 403 });
  const f = await req.formData();
  const g = (k: string, n: number) => String(f.get(k) ?? "").trim().slice(0, n);
  const t0 = Number(g("t0", 16)) || 0;
  if (g("website", 200) || Date.now() - t0 < 3000) return NextResponse.redirect(new URL("/contact/", req.url), 303);
  const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0]!.trim() || "unknown";
  const name = g("name", 80).replace(/[\r\n]+/g, " "), email = g("email", 120), msg = g("msg", 4000);
  const topic = CONTACT_TOPICS.includes(g("topic", 60)) ? g("topic", 60) : "General question";
  if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || msg.length < 5) return back("err");
  if (!(await allow(`contact:${ip}`, 5, 86400))) return back("limit");
  const s = await auth.api.getSession({ headers: req.headers }).catch(() => null);
  await sql`insert into support_messages (name, email, topic, subject, body, received_at, user_id, last_activity_at)
    values (${name}, ${email}, ${topic}, ${`${topic} from ${name}`}, ${msg}, now(), ${s?.user.id ?? null}, now())`;
  await sendAccountMail("info@tokunbocentral.com", `[Contact] ${topic} from ${name}`, `Name: ${name}\nEmail: ${email}\nTopic: ${topic}\n\n${msg}`, `${name} <${email}>`);
  return back("1");
}
