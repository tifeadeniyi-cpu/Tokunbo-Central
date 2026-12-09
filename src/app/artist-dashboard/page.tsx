import type { Metadata } from "next";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { isStaff } from "@/lib/members/core";
import { dashboardHtml } from "@/lib/artists/dash";
import { TCAD_CSS, TCAD_JS, TCAR_ADMIN_CSS, TCAR_DEC_JS, TCSC_CSS, TCSC_JS } from "@/lib/artists/assets";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Artist dashboard", robots: { index: false }, alternates: { canonical: "/artist-dashboard/" } };

export default async function ArtistDashboard({ searchParams }: { searchParams: Promise<{ saved?: string; err?: string }> }) {
  const q = await searchParams;
  const s = await auth.api.getSession({ headers: await headers() }).catch(() => null);
  const staff = s ? await isStaff(s.user.id) : false;
  const html = await dashboardHtml(s?.user.id ?? null, staff, Boolean(q.saved), String(q.err ?? "").slice(0, 200));
  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: TCAD_CSS + TCAR_ADMIN_CSS + TCSC_CSS }} />
      <div style={{ padding: "2rem 16px 3rem" }} dangerouslySetInnerHTML={{ __html: html }} />
      <script dangerouslySetInnerHTML={{ __html: `${TCAD_JS}\n${TCAR_DEC_JS}\n${TCSC_JS}` }} />
    </>
  );
}
