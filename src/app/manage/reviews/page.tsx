import type { Metadata } from "next";
import { sql } from "@/lib/db";
import { requireStaff } from "@/lib/staff";
import { moderate } from "./actions";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Review moderation", robots: { index: false } };

type Row = { id: string; rating: number; body: string; status: string; created_at: string; author: string; email: string; listing: string; path: string };

export default async function ReviewsAdmin({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  await requireStaff("/manage/reviews/");
  const { status: s } = await searchParams;
  const status = ["pending", "approved", "rejected"].includes(s ?? "") ? s! : "pending";
  const rows = (await sql`
    select r.id::text, r.rating, r.body, r.status, r.created_at, u.name author, u.email, l.name listing, l.path
    from listing_reviews r join "user" u on u.id = r.user_id join listings l on l.wp_id = r.listing_wp_id
    where r.status = ${status} order by r.created_at desc limit 200`) as Row[];
  const counts = Object.fromEntries(((await sql`select status, count(*)::int n from listing_reviews group by status`) as { status: string; n: number }[]).map((c) => [c.status, c.n]));
  return (
    <div className="wrap">
      <h1>Listing reviews</h1>
      <p className="meta">New and edited reviews stay hidden until approved here.</p>
      <nav className="dir-links" style={{ display: "flex", gap: 16 }}>
        {["pending", "approved", "rejected"].map((k) => (
          <a key={k} href={`/manage/reviews/?status=${k}`} aria-current={k === status ? "page" : undefined}>
            <strong>{k[0]!.toUpperCase() + k.slice(1)}</strong> <span>{counts[k] ?? 0}</span>
          </a>
        ))}
      </nav>
      {rows.length === 0 && <p>No {status} reviews.</p>}
      {rows.map((r) => (
        <article key={r.id} className="review">
          <p><b>{"★".repeat(r.rating)}{"☆".repeat(5 - r.rating)}</b> on <a href={r.path} dangerouslySetInnerHTML={{ __html: r.listing }} /> by {r.author} ({r.email}) · {new Date(r.created_at).toLocaleString("en-US")}</p>
          {r.body && <p>{r.body}</p>}
          <form action={moderate} style={{ display: "flex", gap: 8 }}>
            <input type="hidden" name="id" value={r.id} />
            {status !== "approved" && <button className="btn" name="status" value="approved">Approve</button>}
            {status !== "rejected" && <button name="status" value="rejected">Reject</button>}
            {status !== "pending" && <button name="status" value="pending">Back to pending</button>}
          </form>
        </article>
      ))}
    </div>
  );
}
