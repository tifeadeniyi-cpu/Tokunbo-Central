import type { Metadata } from "next";
import { sql } from "@/lib/db";
import { requireCap } from "@/lib/admin/permissions";
import { day, when, plain } from "@/lib/admin/format";
import { Icon } from "@/components/admin/Icon";
import { endViewAs } from "../../actions";

export const metadata: Metadata = { title: "Viewing as member" };

/**
 * Read-only member view. Needs a live grant made by this staff member (reason, 15-minute expiry, audited).
 * Shows only what the member sees about themselves. There are no forms here except "End view", and private
 * replies, messages, passwords and résumés are never loaded.
 */
export default async function ViewAs({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ grant?: string }> }) {
  const staff = await requireCap("members.view_as", "/manage/members/");
  const { id } = await params;
  const { grant } = await searchParams;
  const back = `/manage/members/?open=${encodeURIComponent(id)}`;
  const [g] = /^\d{1,12}$/.test(grant ?? "") ? (await sql`select id, reason, expires_at from admin_view_grants where id = ${grant!} and staff_id = ${staff.id} and member_id = ${id} and expires_at > now()`) as { id: number; reason: string; expires_at: string }[] : [];
  if (!g) {
    return (
      <section className="panel" style={{ maxWidth: 640 }}>
        <div className="empty" role="alert"><b><Icon name="lock" /> This member view has ended or wasn&apos;t started.</b>Member views last 15 minutes and need a reason each time. <a href={back}>Back to the member</a></div>
      </section>
    );
  }
  const [u] = (await sql`select u.id, u.name, u.username, u."createdAt" joined, u."emailVerified" verified, u."wpUserId" wp, mp.city, mp.country
    from "user" u left join member_admin_profile mp on mp.user_id = u.id where u.id = ${id}`) as { id: string; name: string; username: string | null; joined: string; verified: boolean; wp: number | null; city: string | null; country: string | null }[];
  if (!u) return <section className="panel"><div className="empty"><b>Member not found.</b><a href="/manage/members/">Back</a></div></section>;
  const [listings, topics, posts, reviews, tokens, ledger, claims, restrictions] = await Promise.all([
    sql`select name, path, status, directory::text directory, tier, verified_at from listings where owner_wp_user = ${u.wp} order by name limit 20` as unknown as Promise<{ name: string; path: string; status: string; directory: string; tier: string; verified_at: string }[]>,
    sql`select title, slug, created_at, status from forum_topics where user_id = ${id} and not private order by created_at desc limit 10` as unknown as Promise<{ title: string; slug: string; created_at: string; status: string }[]>,
    sql`select p.body, p.created_at, p.status, t.title from forum_posts p join forum_topics t on t.id = p.topic_id where p.user_id = ${id} and not p.private and not p.is_first order by p.created_at desc limit 10` as unknown as Promise<{ body: string; created_at: string; status: string; title: string }[]>,
    sql`select r.rating, r.body, r.status, r.created_at, l.name from listing_reviews r left join listings l on l.wp_id = r.listing_wp_id where r.user_id = ${id} order by r.created_at desc limit 10` as unknown as Promise<{ rating: number; body: string; status: string; created_at: string; name: string | null }[]>,
    sql`select coalesce(sum(amount), 0)::int bal from token_ledger where user_id = ${id}` as unknown as Promise<{ bal: number }[]>,
    sql`select kind, amount, note, created_at from token_ledger where user_id = ${id} order by created_at desc limit 10` as unknown as Promise<{ kind: string; amount: number; note: string; created_at: string }[]>,
    sql`select c.status, c.created_at, l.name from listing_claims c left join listings l on l.wp_id = c.listing_wp_id where c.user_id = ${id} order by c.created_at desc limit 10` as unknown as Promise<{ status: string; created_at: string; name: string | null }[]>,
    sql`select scope, ends_at from admin_member_restrictions where user_id = ${id} and lifted_at is null and (ends_at is null or ends_at > now())` as unknown as Promise<{ scope: string; ends_at: string | null }[]>,
  ]);
  const mins = Math.max(1, Math.round((new Date(g.expires_at).getTime() - Date.now()) / 60000));

  return (
    <>
      <div className="banner warn" role="status" style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap", position: "sticky", top: 0, zIndex: 5 }}>
        <Icon name="eye" /> <span><b>Viewing as {u.name}. Read only.</b> Ends in about {mins} minute{mins === 1 ? "" : "s"}. Reason: “{g.reason}”. This view is logged.</span>
        <form action={endViewAs} style={{ marginLeft: "auto" }}><input type="hidden" name="grant" value={g.id} /><input type="hidden" name="user" value={id} /><button className="btn-a sm">End view</button></form>
      </div>
      <div className="adm-head"><div><h1>{u.name}</h1><p>@{u.username ?? "—"} · Member since {day(u.joined)}{u.country ? ` · ${[u.city, u.country].filter(Boolean).join(", ")}` : ""}</p></div></div>
      {restrictions.length > 0 && <p className="banner bad">The member sees: {restrictions.map((r) => `${r.scope} paused${r.ends_at ? ` until ${day(r.ends_at)}` : ""}`).join("; ")}.</p>}
      {!u.verified && <p className="banner info">The member sees a prompt to verify their email address.</p>}
      <section className="grid g2">
        <div className="panel"><div className="panel-h"><h2>My listings</h2></div>
          {listings.length ? <ul className="list">{listings.map((l, i) => <li key={i}><span className="ico"><Icon name="book" /></span><span className="grow"><b dangerouslySetInnerHTML={{ __html: l.name }} /><span>{l.directory} · {l.status === "publish" ? "Published" : l.status} · {l.tier || "free"} plan{l.verified_at ? " · Verified" : ""}</span></span></li>)}</ul> : <p className="muted">No listings.</p>}
          {claims.length > 0 && <><h3>My claims</h3><ul className="list">{claims.map((c, i) => <li key={i}><span className="grow"><b dangerouslySetInnerHTML={{ __html: c.name ?? "Listing" }} /><span>{c.status.replace("_", " ")} · {day(c.created_at)}</span></span></li>)}</ul></>}
        </div>
        <div className="panel"><div className="panel-h"><h2>My tokens</h2><b style={{ marginLeft: "auto" }}>{tokens[0]?.bal ?? 0}</b></div>
          {ledger.length ? <ul className="timeline">{ledger.map((l, i) => <li key={i}>{l.amount > 0 ? "+" : ""}{l.amount} · {l.note || l.kind}<span className="muted">{when(l.created_at)}</span></li>)}</ul> : <p className="muted">No token activity.</p>}
        </div>
        <div className="panel"><div className="panel-h"><h2>My conversations</h2></div>
          {topics.length ? <ul className="list">{topics.map((t, i) => <li key={i}><span className="grow"><b dangerouslySetInnerHTML={{ __html: t.title }} /><span>Started {day(t.created_at)}{t.status !== "publish" ? ` · ${t.status}` : ""}</span></span></li>)}</ul> : <p className="muted">No conversations started.</p>}
          {posts.length > 0 && <><h3>Recent replies</h3><ul className="timeline">{posts.map((p, i) => <li key={i}>In “<span dangerouslySetInnerHTML={{ __html: p.title }} />”: {plain(p.body, 140)}{p.status !== "publish" ? ` (${p.status})` : ""}<span className="muted">{when(p.created_at)}</span></li>)}</ul></>}
        </div>
        <div className="panel"><div className="panel-h"><h2>My reviews</h2></div>
          {reviews.length ? <ul className="timeline">{reviews.map((r, i) => <li key={i}>{"★".repeat(r.rating)} <span dangerouslySetInnerHTML={{ __html: r.name ?? "Listing" }} /> · {r.status}<div className="small">{plain(r.body, 160)}</div><span className="muted">{when(r.created_at)}</span></li>)}</ul> : <p className="muted">No reviews.</p>}
        </div>
      </section>
      <p className="muted small"><Icon name="lock" size={14} /> Not shown by design: password, private replies and messages, résumés, payment details and survey participation.</p>
    </>
  );
}
