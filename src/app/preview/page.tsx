import { sql } from "@/lib/db";

export const dynamic = "force-dynamic";
export const metadata = { title: "Migration preview", robots: { index: false, follow: false } };

// Lists sample pages already rebuilt on the new app, each with a link to the same page on the live WordPress site.
export default async function Preview() {
  const posts = (await sql`select path, title from posts where status='publish' order by published_at desc limit 8`) as { path: string; title: string }[];
  const listings = (await sql`
    (select path, name, directory::text from listings where status='publish' and directory='business' order by modified_at desc limit 4)
    union all (select path, name, directory::text from listings where status='publish' and directory='church' order by modified_at desc limit 3)
    union all (select path, name, directory::text from listings where status='publish' and directory='mosque' order by modified_at desc limit 3)`) as { path: string; name: string; directory: string }[];
  const counts = ((await sql`select (select count(*) from posts where status='publish')::int posts, (select count(*) from listings where status='publish')::int listings`) as { posts: number; listings: number }[])[0]!;
  const Row = ({ path, label, tag }: { path: string; label: string; tag?: string }) => (
    <li><a href={path} dangerouslySetInnerHTML={{ __html: label }} />{tag ? <span className="chip" style={{ marginLeft: 8 }}>{tag}</span> : null} · <a href={`https://tokunbocentral.com${path}`} target="_blank" rel="noopener">live version</a></li>
  );
  return (
    <div className="article">
      <p className="eyebrow">Migration preview</p>
      <h1>Pages rebuilt so far</h1>
      <p>{counts.posts} blog posts and {counts.listings} directory listings now render on the new app. Every other address still shows the WordPress page.</p>
      <h2>Blog posts</h2>
      <ul>{posts.map((p) => <Row key={p.path} path={p.path} label={p.title} />)}</ul>
      <h2>Directory listings</h2>
      <ul>{listings.map((l) => <Row key={l.path} path={l.path} label={l.name} tag={l.directory} />)}</ul>
    </div>
  );
}
