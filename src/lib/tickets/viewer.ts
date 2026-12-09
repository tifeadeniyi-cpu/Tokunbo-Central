import "server-only";
import { auth } from "@/lib/auth";
import { isStaff } from "@/lib/members/core";
import type { Viewer } from "@/lib/tickets/ui";

/** The signed-in member for the ticket pages and forms, with whether they are staff (staff can manage any event). */
export async function viewer(h: Headers): Promise<Viewer> {
  const s = await auth.api.getSession({ headers: h }).catch(() => null);
  if (!s) return null;
  const u = s.user as { id: string; name: string; email: string };
  return { id: u.id, name: u.name || u.email.split("@")[0]!, email: u.email, staff: await isStaff(u.id).catch(() => false) };
}
