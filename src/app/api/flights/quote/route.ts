import { NextResponse, type NextRequest } from "next/server";
import { flyQuote } from "@/lib/flights";

export const dynamic = "force-dynamic";
const clean = (v: string | null) => (v ?? "").replace(/[^A-Za-z]/g, "").toUpperCase();

export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams;
  const r = await flyQuote(clean(q.get("o")), clean(q.get("d")), q.get("dep") ?? "", q.get("ret") ?? "").catch(() => null);
  return NextResponse.json(r && (r as { live?: boolean }).live ? r : { live: false }, { headers: { "Cache-Control": "public, max-age=1800" } });
}
