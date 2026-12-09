// The copied flights script asks WordPress for a REST nonce before tracking a route. The app uses its session
// cookie and a same-origin check instead, so this just answers with a placeholder.
export const dynamic = "force-dynamic";
export function GET() {
  return new Response("app", { headers: { "Cache-Control": "no-store" } });
}
