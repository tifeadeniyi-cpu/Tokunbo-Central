import type { Metadata } from "next";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { sql } from "@/lib/db";
import { timeAgo } from "@/lib/forum";
import { SERVICE_CATEGORIES } from "@/lib/services";
import { RequestForm, ReplyForm } from "./Forms";
import { closeRequest } from "./actions";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: { absolute: "Service Requests | Tokunbo Central" },
  description: "Tell the community what you need help with. Businesses in the Tokunbo Directory reply privately to your email.",
  alternates: { canonical: "/community/services/requests/" },
};

type Req = { id: number; title: string; body: string; category: string; city: string; country: string; timing: string | null; budget: string | null; allow_contact: boolean; user_id: string; replies: number; created_at: string };

export default async function Requests() {
  const session = await auth.api.getSession({ headers: await headers() });
  const u = session?.user as { id: string; wpUserId?: number | null } | undefined;
  const [reqs, biz] = await Promise.all([
    sql`select id, title, body, category, city, country, timing, budget, allow_contact, user_id, replies, created_at from service_requests where open order by created_at desc limit 40` as unknown as Promise<Req[]>,
    u?.wpUserId ? (sql`select name from public_listings where directory = 'business' and owner_wp_user = ${u.wpUserId} order by name limit 1` as unknown as Promise<{ name: string }[]>) : Promise.resolve([]),
  ]);
  const myBiz = biz[0]?.name;
  return (
    <div className="svc">
      <nav className="cx-bar" aria-label="Community sections"><a href="/community/">Community</a><a href="/community/services/" className="on" aria-current="page">Services</a><a href="/community/jobs/">Jobs</a></nav>
      <section className="wrap article">
        <p className="crumbs"><a href="/community/services/">Services</a> / Requests</p>
        <h1>Service requests</h1>
        <p>Tell the community what you need help with, like a Nigerian passport for your children or a tax preparer who understands foreign income. Your request goes to the business owners in the Tokunbo Directory, and they reply privately to your email. <strong>Your name, email and phone are never shown publicly.</strong></p>
        {u ? (
          <details className="tcar-rs" open><summary>Post a request</summary><RequestForm categories={SERVICE_CATEGORIES} /></details>
        ) : (
          <p className="svc-empty">Please <a href="/sign-in/?redirect_to=%2Fcommunity%2Fservices%2Frequests%2F">sign in</a> or <a href="/sign-up/">join free</a> to post a request. It takes a minute and no real name is needed.</p>
        )}
        <h2>Open requests</h2>
        {reqs.length ? (
          <div className="sr-list">
            {reqs.map((r) => (
              <article key={r.id} className="sr-item" id={`sr-${r.id}`}>
                <p className="eyebrow">{r.category} · {[r.city, r.country].filter(Boolean).join(", ")} · {timeAgo(r.created_at)}</p>
                <h3>{r.title}</h3>
                <p>{r.body.length > 400 ? `${r.body.slice(0, 400)}…` : r.body}</p>
                <p className="meta">{[r.timing && `When: ${r.timing}`, r.budget && `Budget: ${r.budget}`, r.replies ? `${r.replies} repl${r.replies === 1 ? "y" : "ies"}` : ""].filter(Boolean).join(" · ")}</p>
                {u && r.user_id === u.id ? (
                  <form action={closeRequest}><input type="hidden" name="r" value={r.id} /><button type="submit" className="btn">Mark as solved</button></form>
                ) : myBiz && r.allow_contact ? <ReplyForm id={r.id} biz={myBiz} /> : null}
              </article>
            ))}
          </div>
        ) : <p>No open requests yet. Be the first to ask.</p>}
        {!myBiz && <p className="meta">Own a business? <a href="/list-your-business/">List it in the Tokunbo Directory</a> to answer requests.</p>}
      </section>
    </div>
  );
}
