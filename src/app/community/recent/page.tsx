import type { Metadata } from "next";
import { listForums, listTopics } from "@/lib/forum";
import { ForumNav, TopicFeed, feedParams } from "@/components/Forum";

export const revalidate = 60;
export const metadata: Metadata = { title: { absolute: "Recent Posts – Tokunbo Central Community" }, description: "Recent Posts", alternates: { canonical: "/community/recent/" } };

export default async function Recent({ searchParams }: { searchParams: Promise<{ type?: string; sort?: string; page?: string; view?: string }> }) {
  const sp = await searchParams;
  const f = feedParams(sp);
  const unanswered = sp.view === "unanswered";
  const [forums, { rows, total }] = await Promise.all([listForums(), listTopics({ ...f, type: f.type || undefined, unanswered })]);
  return (
    <div className="wrap community">
      <h1>{unanswered ? "Unanswered posts" : "Recent Posts"}</h1>
      <p className="lead">Fresh conversations from Africans around the world.</p>
      <ForumNav forums={forums} current="recent" />
      <p>{unanswered ? <a href="/community/recent/">Show all</a> : <a href="/community/recent/?view=unanswered">Show unanswered only</a>}</p>
      <TopicFeed base="/community/recent/" rows={rows} total={total} page={f.page} type={f.type} sort={f.sort} extra={{ view: unanswered ? "unanswered" : "" }} />
    </div>
  );
}
