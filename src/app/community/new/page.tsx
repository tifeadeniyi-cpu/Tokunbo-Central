import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { listForums } from "@/lib/forum";
import { NewTopicForm } from "./NewTopicForm";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Create a post", robots: { index: false } };

export default async function NewTopic({ searchParams }: { searchParams: Promise<{ forum?: string; type?: string }> }) {
  const sp = await searchParams;
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) {
    const back = `/community/new/${sp.forum || sp.type ? "?" + new URLSearchParams(Object.entries(sp).filter(([, v]) => v) as [string, string][]) : ""}`;
    redirect(`/sign-in/?redirect_to=${encodeURIComponent(back)}`);
  }
  const forums = await listForums();
  return (
    <div className="wrap community">
      <p className="crumbs"><a href="/community/">Community</a></p>
      <h1>Create a post</h1>
      <p className="lead">Ask a question when you need advice, or start a discussion to share experiences. Please read the <a href="/community-guidelines/">community guidelines</a>. You never need to use your real name.</p>
      <NewTopicForm forums={forums.map((f) => ({ slug: f.slug, title: f.title }))} forum={sp.forum ?? ""} type={sp.type === "discussion" ? "discussion" : "question"} />
    </div>
  );
}
