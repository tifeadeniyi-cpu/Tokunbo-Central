import { NextResponse, type NextRequest } from "next/server";
import { allow } from "@/lib/throttle";
import { upload } from "@/lib/members/settings";
import { viewer } from "@/lib/tickets/viewer";
import {
  LIST, MANAGE, ACCOUNT_CAL, q, saveGig, feeCheckout, gigById, removeGig, connectUrl, book, orderAction, confirmBooking, resetFeed, saveReview, replyReview, requestBadge, saveSellerPage, sellerUrl, tryFree, opts,
} from "@/lib/gigs/core";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/* Gig actions (WordPress admin-post tcg_save, tcg_pay, tcg_remove, tcg_connect, tcg_book, tcg_order, tcgb_act,
   tcgb_feed_reset, tcgr_save, tcgr_reply, tcgs_req, tcgu_save). Every action redirects back like admin-post did. */

const go = (req: NextRequest, path: string) => NextResponse.redirect(new URL(path, req.url), 303);
const s = (f: FormData, k: string) => String(f.get(k) ?? "");
const cal = (m: string) => q("/my-account/", { gcm: m }) + "#gig-calendar";

export async function POST(req: NextRequest) {
  const origin = req.headers.get("origin");
  if (origin && new URL(origin).host !== req.nextUrl.host) return new NextResponse("Bad origin", { status: 403 });
  const f = await req.formData().catch(() => new FormData());
  const action = s(f, "action");
  const u = await viewer(req.headers);
  if (!u) {
    const to = action === "tcg_book" && Number(s(f, "gid")) ? (await gigById(Number(s(f, "gid"))))?.slug : null;
    return go(req, q("/sign-in/", { redirect_to: to ? `/gig/${to}/` : MANAGE }));
  }
  const me = { id: u.id, name: u.name, email: u.email };
  const up = (ff: FormData, key: string) => upload(u.id, ff, key);
  const upMany = async (ff: FormData, key: string, max: number) => {
    const out: string[] = [];
    for (const file of ff.getAll(key).slice(0, max)) {
      if (!(file instanceof File) || !file.size) continue;
      const one = new FormData(); one.set("x", file);
      const url = await upload(u.id, one, "x").catch(() => "");
      if (url) out.push(url);
    }
    return out;
  };

  switch (action) {
    case "tcg_save": {
      if (!(await allow(`gig-save:${u.id}`, 40, 3600))) return go(req, q(MANAGE, { m: "save" }));
      const r = await saveGig(me, f, up, upMany);
      if ("to" in r) return go(req, r.to);
      try { return go(req, await feeCheckout(r.pay.gid, r.pay.title, u.email, u.id)); } catch (x) { console.error("gig fee checkout", x); return go(req, q(MANAGE, { m: "nopay" })); }
    }
    case "tcg_pay": {
      const g = await gigById(Number(s(f, "gid")) || 0);
      if (!g || g.seller !== u.id || g.paid) return go(req, MANAGE);
      if (await tryFree(u.id, g.id, await opts())) return go(req, q(MANAGE, { m: "free" }));
      try { return go(req, await feeCheckout(g.id, g.title, u.email, u.id)); } catch (x) { console.error("gig fee checkout", x); return go(req, q(MANAGE, { m: "nopay" })); }
    }
    case "tcg_remove":
      return go(req, q(MANAGE, { m: (await removeGig(u.id, Number(s(f, "gid")) || 0)) ? "removed" : "denied" }));
    case "tcg_connect":
      try { return go(req, await connectUrl(u.id, u.name, u.email, /^[A-Z]{2}$/.test(s(f, "country")) ? s(f, "country") : "US")); }
      catch (x) { return go(req, q(MANAGE, { m: "stripe", why: String((x as Error).message ?? "").slice(0, 140) })); }
    case "tcg_book":
      if (!(await allow(`gig-book:${u.id}`, 20, 600))) return go(req, LIST);
      return go(req, await book(me, Number(s(f, "gid")) || 0, f));
    case "tcg_order":
      return go(req, await orderAction(u.id, Number(s(f, "oid")) || 0, s(f, "act")));
    case "tcgb_act":
      return go(req, cal(await confirmBooking(u.id, Number(s(f, "oid")) || 0, f)));
    case "tcgb_feed_reset":
      await resetFeed(u.id);
      return go(req, cal("feed"));
    case "tcgr_save":
      if (!(await allow(`gig-review:${u.id}`, 10, 3600))) return go(req, LIST);
      return go(req, (await saveReview(u.id, Number(s(f, "oid")) || 0, f, upMany)).to);
    case "tcgr_reply":
      return go(req, await replyReview(u.id, Number(s(f, "cid")) || 0, s(f, "reply")));
    case "tcgs_req": {
      await requestBadge(u.id);
      const back = s(f, "back");
      const safe = back.startsWith("/") && !back.startsWith("//") ? back : LIST;
      return go(req, q(safe, { tcgs: "sent" }) + "#tcgs");
    }
    case "tcgu_save":
      await saveSellerPage(u.id, f, up);
      return go(req, q(await sellerUrl(u.id), { saved: 1 }));
  }
  void ACCOUNT_CAL;
  return new NextResponse("Unknown action", { status: 400 });
}
