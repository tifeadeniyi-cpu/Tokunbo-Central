import { NextResponse } from "next/server";
import { icountStats } from "@/lib/icount-public";

export const dynamic = "force-dynamic";

// GET /wp-json/tc/v1/icount/stats: the published iCount release, in the shape the WordPress page script reads.
export async function GET() {
  return NextResponse.json(await icountStats(), { headers: { "Cache-Control": "public, max-age=300" } });
}
