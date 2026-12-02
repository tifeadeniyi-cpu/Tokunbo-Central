import type { Metadata } from "next";
import { listPosts } from "@/lib/content";
import { PostGrid } from "@/components/Cards";
import { PAGE_SEO } from "@/lib/seo";

export const revalidate = 300;

export const metadata: Metadata = {
  title: { absolute: PAGE_SEO.folktales[0] },
  description: PAGE_SEO.folktales[1],
  openGraph: { title: PAGE_SEO.folktales[0], description: PAGE_SEO.folktales[1], url: "/folktales/" },
  alternates: { canonical: "/folktales/" },
};

export default async function Folktales() {
  const { rows } = await listPosts({ category: "folktales", page: 1, pageSize: 60 });
  return (
    <div className="wrap">
      <section className="ft-hero">
        <small>Culture · Folktales</small>
        <h1>Tales by Moonlight</h1>
        <p>
          The stories our grandparents told under the moon, retold for families at home and abroad. Tortoise and his tricks,
          Anansi the spider, clever hares and proud lions, from Nigeria, Ghana, Kenya, South Africa and beyond. Every tale ends
          with its lesson and questions to talk about together.
        </p>
        <div className="ft-btns">
          <a href="/folktales/random/">Surprise me with a story</a>
          <a className="alt" href="/share-your-story/">Share a tale you grew up with</a>
        </div>
      </section>
      <div className="ft-how">
        <div><b>Read it aloud</b><span>Most tales take 3 to 5 minutes. Perfect for bedtime or a Sunday afternoon.</span></div>
        <div><b>Find the lesson</b><span>Each story closes with the lesson and a few questions to ask the children.</span></div>
        <div><b>Keep it alive</b><span>Tell it your way, in your language. That is how these stories have survived for centuries.</span></div>
      </div>
      <h2>All folktales</h2>
      <PostGrid rows={rows} />
    </div>
  );
}
