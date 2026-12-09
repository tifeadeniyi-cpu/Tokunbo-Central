import { me } from "@/lib/members/core";
import { dialogHtml, save } from "@/lib/members/settings";

// Profile settings window (WordPress snippet 226). GET returns the window's HTML for the signed-in member; POST saves one tab.
export const dynamic = "force-dynamic";
const out = (d: unknown, status = 200) => Response.json(d, { status, headers: { "Cache-Control": "no-store" } });

export async function GET(req: Request) {
  const m = await me(req);
  if (!m) return out({ success: false, data: { msg: "Please sign in." } }, 401);
  return out({ success: true, html: await dialogHtml(m.id) });
}

export async function POST(req: Request) {
  const m = await me(req);
  if (!m) return out({ success: false, data: { msg: "Please sign in again." } }, 401);
  const f = await req.formData().catch(() => null);
  if (!f) return out({ success: false, data: { msg: "Could not save. Please try again." } });
  try {
    const r = await save(m.id, f);
    return out({ success: r.ok, data: { msg: r.msg } });
  } catch (e) {
    console.error("profile save failed", (e as Error).message);
    return out({ success: false, data: { msg: "Could not save. Please try again." } });
  }
}
