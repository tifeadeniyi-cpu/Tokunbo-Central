import { sql } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  const rows = (await sql`select kind, count(*)::int as n from staging.wp_raw group by kind order by kind`) as { kind: string; n: number }[];
  return Response.json({ ok: true, staging: rows });
}
