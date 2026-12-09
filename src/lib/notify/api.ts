import "server-only";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";

export const json = (d: unknown, status = 200) => Response.json(d, { status, headers: { "Cache-Control": "no-store" } });
export const denied = () => json({ code: "tc_notif", message: "Please sign in to see your notifications." }, 401);

/** The signed-in member, or null. POSTs must come from this site. */
export async function member(req: Request) {
  if (req.method !== "GET") {
    const origin = req.headers.get("origin");
    if (origin && new URL(origin).host !== req.headers.get("host")) return null;
  }
  const s = await auth.api.getSession({ headers: await headers() }).catch(() => null);
  return s?.user.id ?? null;
}

export async function body(req: Request): Promise<Record<string, unknown>> {
  try { return (await req.json()) as Record<string, unknown>; } catch { return {}; }
}
