import { NextResponse, type NextRequest } from "next/server";
import { auth } from "@/lib/auth";

// The link in the "Confirm your Tokunbo Central account" email. Confirms the address, signs the member in, then goes home.
export async function GET(req: NextRequest) {
  const token = req.nextUrl.searchParams.get("token") ?? "";
  const base = req.nextUrl.origin;
  if (!token) return NextResponse.redirect(`${base}/sign-in/?confirm=invalid`);
  const res = await auth.api.verifyEmail({ query: { token }, headers: req.headers, asResponse: true }).catch(() => null);
  if (!res || !res.ok) return NextResponse.redirect(`${base}/sign-in/?confirm=invalid`);
  const out = NextResponse.redirect(`${base}/?welcome=1`);
  for (const c of res.headers.getSetCookie()) out.headers.append("set-cookie", c);
  return out;
}
