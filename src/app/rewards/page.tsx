import type { Metadata } from "next";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { sql } from "@/lib/db";
import { rewardsPage } from "@/lib/rewards/page";
import { TCRZ_CSS, TCRZ_JS, TCTK_JS } from "@/lib/rewards/assets";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Tokunbo Rewards",
  description: "Earn tokens for taking part in the Tokunbo Central community, grow your status and spend tokens to recognise the people who lift the community.",
  alternates: { canonical: "/rewards/" },
};

export default async function RewardsPage({ searchParams }: { searchParams: Promise<{ to?: string }> }) {
  const s = await auth.api.getSession({ headers: await headers() }).catch(() => null);
  let v = null;
  if (s) {
    const [p] = (await sql`select slug from member_profiles where user_id = ${s.user.id}`) as { slug: string }[];
    v = { id: s.user.id, name: s.user.name, image: s.user.image ?? null, slug: p?.slug ?? "", email: s.user.email };
  }
  const html = await rewardsPage(v, String((await searchParams).to ?? ""));
  return (
    <>
      <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Great+Vibes&family=Playfair+Display:wght@600;700&display=swap" />
      <style dangerouslySetInnerHTML={{ __html: TCRZ_CSS }} />
      <div className="wrap" style={{ maxWidth: 1560 }} dangerouslySetInnerHTML={{ __html: html }} />
      <script dangerouslySetInnerHTML={{ __html: `${TCRZ_JS}\n${TCTK_JS}` }} />
    </>
  );
}
