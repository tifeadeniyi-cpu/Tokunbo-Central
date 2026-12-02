import type { Metadata } from "next";
import { sql } from "@/lib/db";
import { requireCap, can } from "@/lib/admin/permissions";
import { day, maskEmail } from "@/lib/admin/format";

export const metadata: Metadata = { title: "Search" };

/** One search box across the records the signed-in person is allowed to see. */
export default async function Search({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const staff = await requireCap("portal.view", "/manage/search/");
  const q = ((await searchParams).q ?? "").trim().slice(0, 80);
  const like = `%${q}%`;
  const ok = q.length >= 2;
  const [members, listings, payments, subs, cases] = await Promise.all([
    ok && can(staff, "members.view") ? (sql`select id, name, username, email from "user" where name ilike ${like} or username ilike ${like} or email ilike ${like} limit 10` as unknown as Promise<{ id: string; name: string; username: string; email: string }[]>) : [],
    ok && can(staff, "directory.manage") ? (sql`select wp_id, name, directory::text directory, city, status from listings where name ilike ${like} limit 10` as unknown as Promise<{ wp_id: number; name: string; directory: string; city: string; status: string }[]>) : [],
    ok && can(staff, "finance.view") ? (sql`select id, product_type, order_ref, paid_at from payments where order_ref = ${q} or provider_ref = ${q} or product_type ilike ${like} limit 10` as unknown as Promise<{ id: number; product_type: string; order_ref: string; paid_at: string }[]>) : [],
    ok && can(staff, "content.edit") ? (sql`select id, title, kind from content_submissions where title ilike ${like} limit 10` as unknown as Promise<{ id: number; title: string; kind: string }[]>) : [],
    ok && can(staff, "support.handle") ? (sql`select id, subject, name from support_messages where subject ilike ${like} or name ilike ${like} limit 10` as unknown as Promise<{ id: number; subject: string; name: string }[]>) : [],
  ]);
  const dirTab: Record<string, string> = { business: "businesses", church: "churches", mosque: "mosques" };
  const total = members.length + listings.length + payments.length + subs.length + cases.length;
  return (
    <>
      <div className="adm-head"><div><h1>Search</h1><p>{ok ? `${total} result${total === 1 ? "" : "s"} for “${q}” in the records you can see.` : "Type at least two characters."}</p></div></div>
      <form className="filters" action="/manage/search/"><input type="search" name="q" defaultValue={q} aria-label="Search records" /><button className="btn-a">Search</button></form>
      {members.length > 0 && <section className="panel"><h2>Members</h2><ul className="list">{members.map((m) => <li key={m.id}><span className="grow"><a href={`/manage/members/?open=${m.id}`}><b>{m.name}</b></a><span>@{m.username} · {maskEmail(m.email)}</span></span></li>)}</ul></section>}
      {listings.length > 0 && <section className="panel"><h2>Listings</h2><ul className="list">{listings.map((l) => <li key={l.wp_id}><span className="grow"><a href={`/manage/directory/?tab=${dirTab[l.directory]}&open=${l.wp_id}`}><b dangerouslySetInnerHTML={{ __html: l.name }} /></a><span>{l.directory} · {l.city} · {l.status}</span></span></li>)}</ul></section>}
      {payments.length > 0 && <section className="panel"><h2>Payments</h2><ul className="list">{payments.map((p) => <li key={p.id}><span className="grow"><a href={`/manage/finance/?open=${p.id}`}><b>{p.product_type} #{p.order_ref}</b></a><span>{day(p.paid_at)}</span></span></li>)}</ul></section>}
      {subs.length > 0 && <section className="panel"><h2>Submissions</h2><ul className="list">{subs.map((s) => <li key={s.id}><span className="grow"><a href={`/manage/stories/?open=${s.id}`}><b>{s.title}</b></a><span>{s.kind}</span></span></li>)}</ul></section>}
      {cases.length > 0 && <section className="panel"><h2>Support</h2><ul className="list">{cases.map((c) => <li key={c.id}><span className="grow"><a href={`/manage/support/?open=${c.id}`}><b>{c.subject}</b></a><span>{c.name}</span></span></li>)}</ul></section>}
    </>
  );
}
