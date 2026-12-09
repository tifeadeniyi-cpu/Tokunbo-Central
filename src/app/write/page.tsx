import type { Metadata } from "next";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { WU_CSS, WU_JS, WV_CSS, WV_JS } from "@/lib/write/assets";
import { authorRow, authorState, ensureProfile, getMe, profileOf, trimWords } from "@/lib/write/core";
import { dashboard, landing, pausedHtml } from "@/lib/write/render";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: { absolute: "Write for Tokunbo Central | Become an Author" },
  description: "Share your story, your expertise and your culture with Africans abroad. Publish on our blog, build your author profile and see how readers respond.",
  alternates: { canonical: "/write/" },
};

const PAGE_CSS = ".tcwu-page{max-width:1480px;margin:24px auto 56px;padding:0 16px}@media (max-width:680px){.tcwu-page{margin:12px auto 40px}}";
const json = (s: string) => JSON.stringify(s).replace(/</g, "\\u003c");

// Write for Tokunbo (WordPress page 5136, [tc_write]): landing for visitors, author dashboard for authors.
export default async function Write({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const q = await searchParams;
  const s = await auth.api.getSession({ headers: await headers() }).catch(() => null);
  const me = s ? await getMe(s.user.id) : null;
  const a = me ? await authorRow(me.id) : null;
  const st = authorState(me, a);
  let html: string, dash = false, ideaJs = "";
  if (me && st.paused) html = pausedHtml;
  else if (me && st.is) {
    await ensureProfile(me);
    const ideas = a?.ideas ?? [];
    html = await dashboard(me, await profileOf(me.id), st.trusted, ideas, q);
    dash = true;
    const idea = q.idea ? ideas.find((d) => d.id === q.idea) : undefined;
    if (idea) ideaJs = `var T=document.querySelector('.tcwu-ed [name=title]'),D=document.querySelector('.tcwu-ed [name=dek]');if(T&&!T.value)T.value=${json(idea.title)};if(D&&!D.value)D.value=${json(trimWords(idea.note, 40))};`;
  } else html = await landing(me, me ? await profileOf(me.id) : null);
  return (
    <div className="tcwu-page">
      {dash && <link href="https://fonts.googleapis.com/css2?family=Caveat:wght@600&display=swap" rel="stylesheet" />}
      <style dangerouslySetInnerHTML={{ __html: PAGE_CSS + WU_CSS + (dash ? WV_CSS : "") }} />
      <div dangerouslySetInnerHTML={{ __html: html }} />
      <script dangerouslySetInnerHTML={{ __html: WU_JS }} />
      {dash && <script dangerouslySetInnerHTML={{ __html: WV_JS.replace("/*IDEA*/", ideaJs) }} />}
    </div>
  );
}
