import { TCIR_CSS } from "@/lib/account/nudge-assets";
import type { Metadata } from "next";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { sql } from "@/lib/db";
import { membersHtml, type ListQ } from "@/lib/members/list";
import { TCRP_CSS, TCRP_JS, TCMB_CSS, TCMB_JS, TCFL_CSS, TCFL_JS } from "@/lib/members/profile-assets";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: { absolute: "Community Members – Tokunbo Central" }, robots: { index: false, follow: false } };

export default async function MembersPage({ searchParams }: { searchParams: Promise<ListQ> }) {
  const q = await searchParams;
  const s = await auth.api.getSession({ headers: await headers() }).catch(() => null);
  const vs = s ? ((await sql`select slug from member_profiles where user_id = ${s.user.id}`) as { slug: string }[])[0] : undefined;
  const html = await membersHtml(q, s ? { id: s.user.id, slug: vs?.slug ?? "" } : null);
  return (
    <>
      <link href="https://fonts.googleapis.com/css2?family=Caveat:wght@600&display=swap" rel="stylesheet" />
      <style dangerouslySetInnerHTML={{ __html: `${TCRP_CSS}\n${TCMB_CSS}\n${TCFL_CSS}\n${TCIR_CSS}` }} />
      <div dangerouslySetInnerHTML={{ __html: html }} />
      <script dangerouslySetInnerHTML={{ __html: `${TCRP_JS}\n${TCMB_JS}\n${TCFL_JS}` }} />
    </>
  );
}
