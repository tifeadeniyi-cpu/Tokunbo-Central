import type { Metadata } from "next";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { sql } from "@/lib/db";
import OriginForm from "./OriginForm";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Where are you from?", robots: { index: false } };

// Place-of-origin step (WordPress page 5137, [tc_origin_step]) for members who joined without answering it.
export default async function WhereFrom({ searchParams }: { searchParams: Promise<{ declined?: string; next?: string }> }) {
  const sp = await searchParams;
  const card = (body: React.ReactNode) => <div className="article auth">{body}</div>;
  if (sp.declined)
    return card(<div role="status"><h1>Thank you for your interest</h1><p>Tokunbo Central is a community built for Africans living abroad and their families, so we&rsquo;re not able to create an account for you.</p><p>You&rsquo;re still very welcome to read our stories, explore the directory, browse events and discover African music on the site.</p><p><a className="btn" href="/">Explore Tokunbo Central</a></p></div>);
  const s = await auth.api.getSession({ headers: await headers() }).catch(() => null);
  if (!s) return card(<><h1>Where are you from?</h1><p>Please <a href="/sign-in/?redirect_to=%2Fwhere-are-you-from%2F">sign in</a> first.</p></>);
  const has = (await sql`select 1 from member_origin where user_id = ${s.user.id}`).length > 0;
  if (has) return card(<><h1>You&rsquo;re all set</h1><p>Thank you. <a href="/community/">Go to the community</a>.</p></>);
  return card(<>
    <h1>Welcome, {s.user.name || "friend"}</h1>
    <p>One quick question before you join the community.</p>
    <OriginForm next={String(sp.next ?? "")} />
  </>);
}
