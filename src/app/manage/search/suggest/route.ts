import { getStaff } from "@/lib/admin/permissions";
import { search } from "@/lib/admin/dashboard";

export const dynamic = "force-dynamic";

/** Typeahead for the header search (the client debounces and cancels stale requests). Permission checks run here on the server; the response is private and never cached. */
export async function GET(req: Request) {
  const staff = await getStaff();
  const headers = { "Cache-Control": "private, no-store", Vary: "Cookie" };
  if (!staff || !staff.caps.has("portal.view")) return Response.json({ groups: [] }, { status: 403, headers });
  const q = new URL(req.url).searchParams.get("q") ?? "";
  const groups = await search(staff, q);
  return Response.json({ groups }, { headers });
}
