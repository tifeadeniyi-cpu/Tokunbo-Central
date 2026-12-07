import { NextResponse, type NextRequest } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { sql } from "@/lib/db";
import { optoutKey } from "@/lib/services";

// "Stop service request emails" link in the email business owners get (WordPress tccm_optout).
export async function GET(req: NextRequest) {
  const u = req.nextUrl.searchParams.get("u") ?? "";
  const k = req.nextUrl.searchParams.get("k") ?? "";
  const on = req.nextUrl.searchParams.has("on");
  const want = optoutKey(u);
  const page = (msg: string, status = 200) => new NextResponse(`<!doctype html><meta name="viewport" content="width=device-width"><title>Tokunbo Central</title><body style="font:16px/1.5 Arial,sans-serif;max-width:560px;margin:60px auto;padding:0 16px"><p>${msg}</p><p><a href="/">Tokunbo Central</a></p>`, { status, headers: { "content-type": "text/html; charset=utf-8" } });
  if (!u || k.length !== want.length || !timingSafeEqual(Buffer.from(k), Buffer.from(want))) return page("This link is not valid.", 400);
  if (on) {
    await sql`delete from service_request_optout where user_id = ${u}`;
    return page("You will receive service request emails again. Thank you.");
  }
  await sql`insert into service_request_optout (user_id) values (${u}) on conflict do nothing`;
  return page(`Done. You will no longer receive service request emails from Tokunbo Central. <a href="?u=${encodeURIComponent(u)}&k=${k}&on=1">Undo</a>`);
}
