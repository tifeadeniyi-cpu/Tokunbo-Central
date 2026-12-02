import { NextResponse, type NextRequest } from "next/server";
import { sql } from "@/lib/db";

export const dynamic = "force-dynamic";

// "Surprise me with a story": sends the reader to a random published folktale.
export async function GET(req: NextRequest) {
  const r = (await sql`
    select p.path from posts p
    join post_terms pt on pt.post_wp_id = p.wp_id and pt.taxonomy = 'category'
    join terms t on t.taxonomy = 'category' and t.wp_id = pt.term_wp_id and t.slug = 'folktales'
    where p.status = 'publish' order by random() limit 1`) as { path: string }[];
  return NextResponse.redirect(new URL(r[0]?.path ?? "/folktales/", req.url), 307);
}
