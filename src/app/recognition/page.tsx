import type { Metadata } from "next";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { sql } from "@/lib/db";
import { STAFF_ROLES } from "@/lib/staff";
import { recognitionPage, dropUnpaid } from "@/lib/rewards/recognition";
import { TCRG_CSS, TCRG_JS } from "@/lib/rewards/assets";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: { absolute: "Recognition – Tokunbo Central" },
  description: "Recognise, celebrate and inspire: shout out amazing people in the Tokunbo Central community and help highlight their impact.",
  alternates: { canonical: "/recognition/" },
};

export default async function RecognitionPage({ searchParams }: { searchParams: Promise<{ r?: string; see?: string; to?: string; rgcancel?: string }> }) {
  const s = await auth.api.getSession({ headers: await headers() }).catch(() => null);
  let v = null;
  if (s) {
    const [p] = (await sql`select slug from member_profiles where user_id = ${s.user.id}`) as { slug: string }[];
    v = { id: s.user.id, name: s.user.name, image: s.user.image ?? null, slug: p?.slug ?? "", staff: STAFF_ROLES.has((s.user as { role?: string }).role ?? "") };
  }
  const q = await searchParams;
  if (q.rgcancel && v) await dropUnpaid(q.rgcancel, v.id);
  const html = await recognitionPage(v, { r: q.r, see: q.see, to: q.to, rgcancel: q.rgcancel });
  const cfg = { ajax: "/wp-json/tc/v1/recognition/", nonce: v ? "1" : "", signin: `/sign-in/?redirect_to=${encodeURIComponent("/recognition/")}` };
  return (
    <>
      <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Caveat:wght@600;700&family=Playfair+Display:wght@600;700&display=swap" />
      <style dangerouslySetInnerHTML={{ __html: TCRG_CSS }} />
      <div dangerouslySetInnerHTML={{ __html: html }} />
      <script dangerouslySetInnerHTML={{ __html: `document.body.classList.add('tcrg-on');window.TCRG=${JSON.stringify(cfg)};\n${TCRG_JS}` }} />
    </>
  );
}
