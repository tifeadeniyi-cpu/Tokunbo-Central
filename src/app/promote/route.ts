import { NextResponse, type NextRequest } from "next/server";

// WordPress sent /promote/ to the Promote page (snippet 217), keeping the query string.
export function GET(req: NextRequest) {
  return NextResponse.redirect(new URL(`/advertise/${req.nextUrl.search}`, req.url), 301);
}
