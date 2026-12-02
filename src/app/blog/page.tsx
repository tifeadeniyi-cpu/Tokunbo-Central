import type { Metadata } from "next";
import { listPosts, postCategories } from "@/lib/content";
import { PostGrid, Pager } from "@/components/Cards";

export const metadata: Metadata = {
  title: "Blog",
  description: "Food, culture, folktales and life in the diaspora from Tokunbo Central.",
  alternates: { canonical: "/blog/" },
};

export default async function Blog({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const page = Math.max(1, Number((await searchParams).page) || 1);
  const [{ rows, total, size }, cats] = await Promise.all([listPosts({ page }), postCategories()]);
  return (
    <div className="wrap">
      <p className="crumbs"><a href="/">Home</a></p>
      <h1>The Tokunbo Blog</h1>
      <nav className="cat-chips" aria-label="Categories">
        {cats.map((c) => <a key={c.slug} href={c.slug === "folktales" ? "/folktales/" : `/category/${c.slug}/`} dangerouslySetInnerHTML={{ __html: c.name }} />)}
      </nav>
      <PostGrid rows={rows} />
      <Pager base="/blog/" params={{}} page={page} total={total} size={size} />
    </div>
  );
}
