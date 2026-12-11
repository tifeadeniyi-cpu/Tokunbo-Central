import "server-only";
import { createHash } from "node:crypto";
import { sql } from "@/lib/db";
import { decodeEntities, getJson, getText, parseFeed, pool } from "@/lib/feeds/http";

// Ported from the WordPress snippet "TC: Fashion feed (Pinterest boards + style news)". Same JSON shape.

type Board = [string, string, "women" | "men" | "kids"];
export const DEFAULT_BOARDS: Board[] = [
  ["stylaa_app/owambe-styles", "owambe", "women"], ["toplyn18/owambe-styles", "owambe", "women"], ["amosutolulope/owambe-styles", "owambe", "women"],
  ["pinterestnig/aso-ebi", "asoebi", "women"], ["nigerianwedding/asoebi-styles", "asoebi", "women"], ["queeneth_jamez/aso-ebi-styles", "asoebi", "women"], ["helenabebor/aso-ebi-lace-styles", "asoebi", "women"], ["eniolakazeem/aso-ebi", "asoebi", "women"],
  ["asther03/ankara-styles", "ankara", "women"], ["doreenmammah/ankara-styles", "ankara", "women"], ["a_bunyan/african-print-dress-ideas", "ankara", "women"], ["mabel_babygirl/african-print-dress-designs", "ankara", "women"],
  ["mukhfat4real/agbada-styles", "agbada", "men"], ["adwoaking/agbada", "agbada", "men"],
  ["chinweonyejiji/senator-suit", "senator", "men"], ["ogechiumoh/senator", "senator", "men"], ["nkirukaogbolo/nigeria-senator-styles", "senator", "men"], ["ismailadesigner01/mens-kaftan", "senator", "men"],
  ["sandyaowusu/kids-ankara", "kids", "kids"], ["nabz1311/kids-ankara", "kids", "kids"], ["ladesuwa/ankara-styles-for-kids", "kids", "kids"], ["trini2hearttt/african-wear-kids", "kids", "kids"], ["diamondpotentia/african-dresses-little-ladies", "kids", "kids"], ["osamota52/kaftan-kids", "kids", "kids"], ["madegbehingbe/kids-african-dresses", "kids", "kids"],
];
const CAPS: Record<string, number> = { owambe: 16, asoebi: 16, ankara: 16, agbada: 14, senator: 14, kids: 26 };
const md5 = (s: string) => createHash("md5").update(s).digest("hex");

function cleanTitle(d: string) {
  let t = decodeEntities(d);
  t = t.replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}\u{200D}\u{2060}\u{20E3}]/gu, "");
  t = t.replace(/(#|@)[\w.]+/gu, "").replace(/https?:\S+/g, "").replace(/[\s.·•|:,-]{2,}/gu, " ");
  t = t.replace(/^[\s.:|-]+|[\s.:|-]+$/g, "");
  if ((t.match(/[a-z]/gi) ?? []).length < 10) return "";
  if (t.length > 70) t = t.slice(0, 70).replace(/\s+\S*$/u, "") + "…";
  return t;
}

type Pin = { id?: string; is_video?: boolean; description?: string; images?: { "564x"?: { url?: string } }; aggregated_pin_data?: { aggregated_stats?: { saves?: number } }; repin_count?: number; dominant_color?: string };
type Look = { id: string; cat: string; who: string; title: string; img: string; pin: string; board: string; saves: number; color: string };

export async function buildFashion() {
  const stat: Record<string, string | number> = {};
  const seen = new Set<string>();
  // The daily fashion task can replace the board list (admin_settings 'fashion_boards'); otherwise the WordPress list.
  let cfg: { value: Board[] } | undefined;
  try { [cfg] = (await sql`select value from admin_settings where key = 'fashion_boards'`) as { value: Board[] }[]; } catch { cfg = undefined; }
  const BOARDS = Array.isArray(cfg?.value) && cfg.value.length ? cfg.value : DEFAULT_BOARDS;
  const perBoard = await pool(BOARDS, 6, async ([board, cat, who]) => {
    const j = await getJson<{ data?: { pins?: Pin[] } }>(`https://widgets.pinterest.com/v3/pidgets/boards/${board}/pins/`, 12000);
    if (!j) { stat[board] = "err"; return [] as Look[]; }
    const pins = j.data?.pins ?? [];
    const out: Look[] = [];
    for (const p of pins) {
      const img = p.images?.["564x"]?.url;
      if (p.is_video || !img || !p.id) continue;
      const key = md5(img.split("/").pop() ?? img);
      if (seen.has(key)) continue;
      seen.add(key);
      const desc = decodeEntities(p.description ?? "").toLowerCase();
      let sty = cat;
      if (who === "kids" && /\b(women|ladies|lady|bride|bridal|wedding guest|plus size|adult|mother|mum|mom)\b/.test(desc)) continue;
      if (who === "men" && /\b(ladies|women|woman|gown|skirt|dress|bride|bridal|girl|sister|mother|mum|her|she|aso ?ebi|lace|gele|kids?|boys?|child|children|baby|toddler)\b/.test(desc)) continue;
      if (who === "women" && /\b(men'?s|groom|agbada|senator|kids?|baby|toddler|boys?|child|children)\b/.test(desc)) continue;
      if (who === "women") { if (/aso ?ebi/.test(desc)) sty = "asoebi"; else if (/owambe/.test(desc)) sty = "owambe"; }
      if (who === "men") { if (/agbada/.test(desc)) sty = "agbada"; else if (/senator|kaftan|caftan/.test(desc)) sty = "senator"; }
      const score = Math.max(p.aggregated_pin_data?.aggregated_stats?.saves ?? 0, p.repin_count ?? 0);
      if (score < 3) continue;
      out.push({ id: md5(p.id).slice(0, 10), cat: sty, who, title: cleanTitle(p.description ?? ""), img, pin: `https://www.pinterest.com/pin/${p.id}/`, board, saves: score, color: p.dominant_color ?? "" });
    }
    stat[board] = `${out.length}/${pins.length}`;
    return out;
  });
  const all = perBoard.flat().sort((a, b) => b.saves - a.saves);
  const cnt: Record<string, number> = {};
  const looks = all.filter((l) => { cnt[l.cat] = cnt[l.cat] ?? 0; if (cnt[l.cat]! >= (CAPS[l.cat] ?? 0)) return false; cnt[l.cat]!++; return true; });
  const articles = (await pool([["https://www.bellanaija.com/style/feed/", "BellaNaija Style"], ["https://www.stylerave.com/feed/", "Stylerave"]] as const, 2, async ([url, src]) => {
    const xml = await getText(url, 12000);
    if (!xml) { stat[src] = "err"; return []; }
    const items = parseFeed(xml, 8).map((it) => ({ title: it.title, link: it.link, src, img: it.img, t: it.t }));
    stat[src] = items.length;
    return items;
  })).flat();
  return looks.length > 20 ? { looks, articles, stat, counts: cnt, updated: Math.floor(Date.now() / 1000) } : null;
}
