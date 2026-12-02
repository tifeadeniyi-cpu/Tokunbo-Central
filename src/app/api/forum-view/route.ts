import { NextResponse, type NextRequest } from "next/server";
import { sql } from "@/lib/db";

export async function POST(req: NextRequest) {
  const b = (await req.json().catch(() => null)) as { id?: unknown } | null;
  const id = typeof b?.id === "string" && /^\d{1,12}$/.test(b.id) ? b.id : null;
  if (!id) return NextResponse.json({ ok: false }, { status: 400 });
  await sql`update forum_topics set views = views + 1 where id = ${id} and status = 'publish'`;
  return NextResponse.json({ ok: true });
}
