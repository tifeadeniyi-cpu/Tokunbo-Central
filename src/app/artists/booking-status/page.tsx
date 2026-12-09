import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { statusHtml } from "@/lib/artists/dash";
import { TCAD_CSS, TCAR_ADMIN_CSS } from "@/lib/artists/assets";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Booking request status", robots: { index: false } };

export default async function BookingStatus({ searchParams }: { searchParams: Promise<{ b?: string; t?: string }> }) {
  const q = await searchParams;
  const html = q.b && q.t ? await statusHtml(Number(q.b) || 0, String(q.t)) : null;
  if (!html) notFound();
  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: TCAD_CSS + TCAR_ADMIN_CSS }} />
      <div dangerouslySetInnerHTML={{ __html: html }} />
    </>
  );
}
