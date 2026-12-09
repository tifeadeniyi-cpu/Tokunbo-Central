import "server-only";
import { sql } from "@/lib/db";
import {
  DASH, MYAPPS, POST, STATUS, IV_MODES, TZ_LABEL, jobState, daysLeft, employerApps, candInfo, savedIds, msgs, events, fdate, ftime, ago, dayKey, avatar, candList, appWithOwner,
  type DApp, type DJob,
} from "@/lib/emp-dash";
import { candPath } from "@/lib/candidate-search";

// HTML for the employer dashboard, ported from WordPress snippet 159 (tcpd_*). Same markup and class names, so the
// snippet's stylesheet (site_css 'emp-dash') applies unchanged. Forms post to /api/jobs/dashboard/.

export const esc = (s: unknown) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const nl2br = (s: string) => esc(s).replace(/\n/g, "<br>");
const linkify = (s: string) => nl2br(s).replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" rel="nofollow noopener" target="_blank">$1</a>');
const P: Record<string, string> = {
  home: '<path d="M3 11 12 4l9 7"/><path d="M5 10v10h14V10"/><path d="M10 20v-6h4v6"/>',
  plus: '<rect x="3" y="3" width="18" height="18" rx="4"/><path d="M12 8v8M8 12h8"/>',
  brief: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V5h6v2M3 13h18"/>',
  people: '<circle cx="9" cy="8" r="3"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6"/><circle cx="17" cy="9" r="2.5"/><path d="M15.5 14.2c3 .2 5.5 2.6 5.5 5.8"/>',
  mark: '<path d="M6 3h12v18l-6-4-6 4z"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>',
  build: '<path d="M4 21V5l8-2v18M12 9h8v12M7 8h2M7 12h2M7 16h2M15 13h2M15 17h2"/>',
  card: '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20M6 15h4"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  eye: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  chev: '<path d="m9 6 6 6-6 6"/>',
  help: '<path d="M4 15v-3a8 8 0 0 1 16 0v3"/><rect x="2.5" y="14" width="4" height="6" rx="1.5"/><rect x="17.5" y="14" width="4" height="6" rx="1.5"/>',
  bulb: '<path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-4 10.5c.8.8 1 1.5 1 2.5h6c0-1 .2-1.7 1-2.5A6 6 0 0 0 12 3z"/>',
  dots: '<circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/>',
  pin: '<path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/>',
  dl: '<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
  chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  star: '<path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1 6.2L12 17.3 6.5 20.2l1-6.2L3 9.6l6.2-.9z"/>',
  cal: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/>',
  msg: '<path d="M4 5h16v11H8l-4 4z"/><path d="M8 10h8M8 13h5"/>',
  check: '<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>',
  send: '<path d="M22 2 11 13M22 2l-7 20-4-9-9-4z"/>',
  note: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h4"/>',
  video: '<rect x="2" y="6" width="14" height="12" rx="2"/><path d="m16 10 6-3v10l-6-3z"/>',
  phone: '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4.4 3.6-8 8-8s8 3.6 8 8"/>',
  back: '<path d="M19 12H5M11 6l-6 6 6 6"/>',
  edu: '<path d="m2 9 10-5 10 5-10 5z"/><path d="M6 11v5c3 2 9 2 12 0v-5"/>',
  award: '<circle cx="12" cy="9" r="6"/><path d="m9 14-2 7 5-3 5 3-2-7"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3.5 3 14.5 0 18M12 3c-3 3.5-3 14.5 0 18"/>',
  link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
  up: '<path d="M12 19V5M6 11l6-6 6 6"/>',
  down2: '<path d="M12 5v14M6 13l6 6 6-6"/>',
  filled: '<rect x="3" y="4" width="18" height="17" rx="2"/><path d="m8 13 3 3 5-6"/>',
  drafts: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/><path d="M9 15h.01M12 15h.01M15 15h.01"/>',
};
export const ic = (k: string, c = "tcpd-i") => `<svg class="${c}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[k] ?? ""}</svg>`;

export const AP = "/api/jobs/dashboard/";
type Q = Record<string, string | number | (string | number)[] | undefined>;
export function url(view = "", args: Q = {}) {
  const p = new URLSearchParams();
  if (view) p.set("view", view);
  for (const [k, v] of Object.entries(args)) { if (v === undefined || v === "" || v === 0) continue; if (Array.isArray(v)) v.forEach((x) => p.append(`${k}[]`, String(x))); else p.set(k, String(v)); }
  const s = p.toString();
  return DASH + (s ? `?${s}` : "");
}
const form = (doIt: string, fields: Record<string, string | number>, inner: string, cls = "tcpd-inl") =>
  `<form method="post" action="${AP}" class="${cls}"><input type="hidden" name="do" value="${doIt}">${Object.entries(fields).map(([k, v]) => `<input type="hidden" name="${k}" value="${esc(v)}">`).join("")}${inner}</form>`;

export type Ctx = { uid: string; name: string; ini: string; jobs: DJob[]; profile: string; own: { path: string; hasImg: boolean; about: boolean } | null };

export function saveBtn(c: string, saved: boolean, iconOnly = false) {
  const t = saved ? "Remove from saved" : "Save candidate";
  return form("save", { c }, `<button type="submit" class="tcpd-save${saved ? " on" : ""}${iconOnly ? " ic" : ""}" title="${t}" aria-label="${t}">${ic("mark")}${iconOnly ? "" : `<span>${saved ? "Saved" : "Save"}</span>`}</button>`);
}
function statusForm(appId: number, st: string) {
  return form("status", { a: appId }, `<select name="st" data-autosubmit aria-label="Application status">${Object.entries(STATUS).map(([k, l]) => `<option value="${k}"${k === st ? " selected" : ""}>${l}</option>`).join("")}</select>`);
}
const statusBtn = (appId: number, st: string, label: string, cls = "line") => form("status", { a: appId, st }, `<button type="submit" class="tcpd-btn ${cls}">${label}</button>`);
export function pill(st: string, label = "") { return `<span class="tcpd-pill ${esc(st)}">${esc(label || STATUS[st] || (st === "withdrawn" ? "Withdrawn" : st))}</span>`; }
function thumb(j: DJob) { return j.logo ? `<span class="tcpd-th" style="background-image:url(${esc(j.logo)})"></span>` : `<span class="tcpd-th ic">${ic(j.hiring_entity === "household" ? "home" : "brief")}</span>`; }

function jobBtns(j: DJob, menu = true) {
  const [cls] = jobState(j); const st = j.publication;
  const jf = (doIt: string, label: string, c = "line sm") => form("job", { j: j.id, act: doIt }, `<button type="submit" class="tcpd-btn ${c}">${label}</button>`);
  const edit = `<a class="tcpd-btn line sm" href="${POST}?job_id=${j.id}">Edit</a>`;
  const view = `<a class="tcpd-btn line sm" href="/job/${esc(j.slug)}/">View</a>`;
  let o = "";
  if (st === "awaiting_payment") o += edit + `<a class="tcpd-btn w sm" href="${url("billing", { pay: "unavailable" })}">Publish</a>`;
  else if (st === "draft") o += edit;
  else if (cls === "filled") o += (st === "live" ? view : "") + jf("dup", "Repost", "wline sm");
  else if (st === "expired" || cls === "soon") o += (st === "live" ? view : "") + `<a class="tcpd-btn wline sm" href="${url("billing", { pay: "unavailable" })}">Renew</a>`;
  else if (st === "live") o += view + edit;
  else o += edit;
  if (!menu) return o;
  let items = `<a href="${url("candidates", { job: [j.id] })}">View candidates</a>`;
  if (["live", "expired", "closed"].includes(st)) items += jf(j.filled_at ? "unfill" : "fill", j.filled_at ? "Mark as not filled" : "Mark as filled", "mi");
  items += jf("dup", "Duplicate", "mi") + `<a href="${url("analytics", { job: j.id })}">Performance</a>` + jf("remove", "Remove", "mi danger");
  return o + `<details class="tcpd-menu"><summary aria-label="More actions">${ic("dots")}</summary><div>${items}</div></details>`;
}
function stat(icon: string, cls: string, num: string | number, label: string, sub = "", href = "", delta: number | null = null) {
  const t = href ? "a" : "div";
  const d = delta !== null ? `<span class="tcpd-delta ${delta >= 0 ? "up" : "dn"}">${ic(delta >= 0 ? "up" : "down2")}${Math.abs(delta)}%</span> <i>vs. previous period</i>` : "";
  return `<${t} class="tcpd-stat"${href ? ` href="${esc(href)}"` : ""}><span class="tcpd-si ${cls}">${ic(icon)}</span><div><b>${esc(num)}</b><small>${esc(label)}</small>${sub ? `<em>${sub}</em>` : ""}${d ? `<em>${d}</em>` : ""}</div></${t}>`;
}
const delta = (now: number, prev: number) => (prev > 0 ? Math.round(((now - prev) / prev) * 100) : null);
function pager(total: number, per: number, page: number, view: string, args: Q) {
  const pages = Math.ceil(total / per); if (pages < 2) return "";
  const u = (n: number) => esc(url(view, { ...args, pg: n }));
  let o = '<nav class="tcpd-pg" aria-label="Pages">';
  o += page > 1 ? `<a href="${u(page - 1)}" aria-label="Previous">‹</a>` : "<span>‹</span>";
  for (let i = 1; i <= pages; i++) {
    if (pages > 7 && i > 2 && i < pages - 1 && Math.abs(i - page) > 1) { if (i === 3 || i === pages - 2) o += "<span>…</span>"; continue; }
    o += i === page ? `<b>${i}</b>` : `<a href="${u(i)}">${i}</a>`;
  }
  return o + (page < pages ? `<a href="${u(page + 1)}" aria-label="Next">›</a>` : "<span>›</span>") + "</nav>";
}

function lineChart(labels: string[], series: { v: number[]; c: string }[]) {
  const w = 640, h = 230, pl = 36, pb = 26, pt = 10, n = Math.max(1, labels.length);
  let max = 1; for (const s of series) max = Math.max(max, ...s.v, 0);
  const step = max <= 5 ? 1 : max <= 20 ? 5 : max <= 100 ? 20 : max <= 500 ? 100 : 500; const top = Math.ceil(max / step) * step;
  const x = (i: number) => pl + (n > 1 ? (i * (w - pl - 10)) / (n - 1) : 0), y = (v: number) => h - pb - (v / top) * (h - pb - pt);
  let o = `<svg class="tcpd-chart" viewBox="0 0 ${w} ${h}" role="img" aria-label="Chart"><g class="ax">`;
  for (let v = 0; v <= top; v += step) { const yy = y(v).toFixed(1); o += `<line x1="${pl}" x2="${w - 10}" y1="${yy}" y2="${yy}"/><text x="${pl - 6}" y="${(+yy + 4).toFixed(1)}" text-anchor="end">${v}</text>`; }
  const every = Math.max(1, Math.ceil(n / 7));
  labels.forEach((l, i) => { if (i % every === 0 || i === n - 1) o += `<text x="${x(i).toFixed(1)}" y="${h - 6}" text-anchor="middle">${esc(l)}</text>`; });
  o += "</g>";
  for (const s of series) {
    const pts = s.v.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(" ");
    o += `<polygon fill="${s.c}" opacity=".12" points="${pl},${h - pb} ${pts} ${x(n - 1).toFixed(1)},${h - pb}"/><polyline fill="none" stroke="${s.c}" stroke-width="2.4" stroke-linejoin="round" points="${pts}"/>`;
  }
  return o + "</svg>";
}
function donut(parts: { v: number; c: string }[], center: string, sub: string) {
  const tot = parts.reduce((a, p) => a + p.v, 0), r = 70, c = 2 * Math.PI * r; let off = 0;
  let o = `<svg class="tcpd-donut" viewBox="0 0 200 200" role="img" aria-label="Donut chart"><circle cx="100" cy="100" r="${r}" fill="none" stroke="#eee8da" stroke-width="30"/>`;
  if (tot > 0) for (const p of parts) { if (!p.v) continue; const len = (p.v / tot) * c; o += `<circle cx="100" cy="100" r="${r}" fill="none" stroke="${p.c}" stroke-width="30" stroke-dasharray="${len.toFixed(2)} ${(c - len).toFixed(2)}" stroke-dashoffset="${(-off).toFixed(2)}" transform="rotate(-90 100 100)"/>`; off += len; }
  return o + `<text x="100" y="98" text-anchor="middle" class="big">${esc(center)}</text><text x="100" y="118" text-anchor="middle" class="sm">${esc(sub)}</text></svg>`;
}
function funnel(steps: [string, number][]) {
  const first = Math.max(1, steps[0]![1]), cols = ["#1f4a33", "#cfe3d4", "#f4dd9b", "#f5b5bb", "#d9d0f4", "#a8162f"];
  return '<div class="tcpd-fun">' + steps.map(([l, v], i) => `<div class="tcpd-fs"><span style="width:${Math.max(34, 100 - i * 12)}%;background:${cols[i % 6]};${i === 0 ? "color:#fff" : ""}"><b>${v.toLocaleString("en-US")}</b> ${esc(l)}</span><em>${i === 0 ? "100%" : `${Math.round((v / first) * 1000) / 10}%`}</em></div>`).join("") + "</div>";
}

export function head(title: string, sub: string, crumb = "", btn = true) {
  return `<div class="tcpd-head"><div>${crumb ? `<p class="tcpd-crumb"><a href="${DASH}">Employer</a> <span>›</span> ${crumb}</p>` : ""}<h1>${title}</h1><p>${sub}</p></div>${btn ? `<a class="tcpd-btn w lg" href="${POST}">+ Post a New Job</a>` : ""}</div>`;
}

export function gate() {
  return `<div id="tcpd" class="tcpd-out"><div class="tcpd-card tcpd-gate">${ic("brief")}<h1>Employer dashboard</h1><p>Sign in to manage your job listings, review candidates, message applicants and see how your jobs are doing. New here? Post your first job and we will create your free account.</p><div class="tcpd-acts"><a class="tcpd-btn w" href="/sign-in/?redirect_to=${encodeURIComponent(DASH)}">Sign In</a><a class="tcpd-btn line" href="${POST}">Post a Job</a></div></div></div>`;
}

export function shell(x: Ctx, view: string, apps: DApp[], body: string, alert = "") {
  const unread = apps.reduce((n, a) => n + a.emp_unread, 0), newc = apps.filter((a) => a.st === "new").length;
  const nav: [string, string, string, string, number?][] = [
    ["home", "Dashboard", DASH, "home"], ["plus", "Post a Job", POST, ""], ["brief", "My Job Listings", url("jobs"), "jobs"], ["people", "Candidates", url("candidates"), "candidates", newc],
    ["mark", "Saved Candidates", url("saved"), "saved"], ["msg", "Messages", url("messages"), "messages", unread], ["chart", "Analytics & Reports", url("analytics"), "analytics"],
    ["build", "Company Profile", x.profile, ""], ["card", "Billing & Payments", url("billing"), "billing"], ["gear", "Account Settings", "/community/jobs/profile/", ""],
  ];
  const on = view === "candidate" ? "candidates" : view;
  let o = `<div id="tcpd"><aside class="tcpd-side"><div class="tcpd-me"><span class="tcpd-av">${esc(x.ini)}</span><div><b>${esc(x.name)}</b><small>Employer Account</small></div><a href="/community/jobs/profile/" class="tcpd-gear" aria-label="Account settings">${ic("gear")}</a></div><nav aria-label="Employer dashboard">`;
  for (const n of nav) o += `<a href="${esc(n[2])}"${n[3] === on ? ' class="on" aria-current="page"' : ""}>${ic(n[0])}<span>${esc(n[1])}</span>${n[4] ? `<em>${n[4]}</em>` : ""}</a>`;
  o += `</nav><div class="tcpd-help">${ic("help")}<b>Need help?</b><p>Our team is here to support you.</p><a href="/contact/">Contact Support</a></div><a class="tcpd-backsite" href="/">${ic("back")}Back to Website</a></aside><main class="tcpd-main">`;
  if (alert) o += `<p class="tcpd-alert">${alert}</p>`;
  return o + body + "</main></div>";
}

/* ---------- view: dashboard ---------- */
async function stageTimes(appIds: number[]) {
  if (!appIds.length) return [] as { application_id: number; stage: string; created_at: string }[];
  return (await sql`select application_id, stage, created_at from job_application_stages where application_id = any(${appIds}) union all
    select application_id, case type when 'iv' then 'iv' else type end, created_at from job_app_events where application_id = any(${appIds}) and type in ('iv','msg','viewed','iv_cancel')`) as { application_id: number; stage: string; created_at: string }[];
}

export async function vHome(x: Ctx, apps: DApp[]) {
  const live = x.jobs.filter((j) => j.publication === "live");
  const t = Date.now(), m30 = t - 30 * 864e5, m60 = t - 60 * 864e5;
  let a30 = 0, a60 = 0, h30 = 0, h60 = 0;
  const f = { all: apps.length, rev: 0, short: 0, iv: 0, hired: 0 };
  const up: DApp[] = [];
  const act: [number, string, DApp, string][] = [];
  const log = await stageTimes(apps.map((a) => a.id));
  const label: Record<string, string> = { reviewing: "Reviewed", shortlisted: "Shortlisted", interview: "Interviewing", hired: "Hired", rejected: "Not a fit", iv: "Interview scheduled", msg: "New message", viewed: "Application viewed", iv_cancel: "Interview cancelled" };
  for (const a of apps) {
    const ts = new Date(a.submitted_at).getTime();
    if (ts >= m30) a30++; else if (ts >= m60) a60++;
    if (a.st !== "new") f.rev++;
    if (["shortlisted", "interview", "hired"].includes(a.st)) f.short++;
    if (a.interview || ["interview", "hired"].includes(a.st)) f.iv++;
    if (a.st === "hired") f.hired++;
    if (a.interview && a.interview.ts > t - 3600e3) up.push(a);
    act.push([ts, "app", a, "New application received"]);
  }
  for (const l of log) {
    const a = apps.find((z) => z.id === Number(l.application_id)); if (!a || l.stage === "submitted") continue;
    const ts = new Date(l.created_at).getTime();
    if (l.stage === "hired") { if (ts >= m30) h30++; else if (ts >= m60) h60++; }
    act.push([ts, l.stage === "hired" ? "status_hired" : l.stage === "shortlisted" ? "status_shortlisted" : l.stage, a, label[l.stage] ?? l.stage]);
  }
  up.sort((p, q) => p.interview!.ts - q.interview!.ts);
  act.sort((p, q) => q[0] - p[0]);
  const checks: [string, boolean][] = [
    ["Company details", x.jobs.some((j) => j.company_name) || Boolean(x.own)], ["Logo or photo", x.jobs.some((j) => j.logo) || Boolean(x.own?.hasImg)],
    ["Directory listing claimed", Boolean(x.own)], ["About your company", Boolean(x.own?.about)], ["First job posted", x.jobs.length > 0],
  ];
  const pct = Math.round((checks.filter((c) => c[1]).length / checks.length) * 100);
  let o = `<div class="tcpd-hero"><div class="tcpd-hw" style="--img:url(/wp-content/uploads/2026/10/tc-post-job-community.jpg)"><p>Welcome back,</p><h1>${esc(x.name)}</h1><span>Manage your hiring activity, track applications, and find the right people for your team.</span><a class="tcpd-btn w" href="${POST}">+ Post a New Job</a></div>`;
  o += `<div class="tcpd-card tcpd-prof"><div class="tcpd-ph"><h2>Complete Your Profile</h2><span class="tcpd-ring" style="--p:${pct}"><b>${pct}%</b></span></div><ul>`;
  for (const c of checks) o += `<li class="${c[1] ? "ok" : ""}">${ic("check")}${esc(c[0])}</li>`;
  o += `</ul><a class="tcpd-btn line" href="${esc(x.profile)}">${pct === 100 ? "View Company Profile" : "Complete Profile"} ${ic("arrow")}</a></div></div>`;
  o += '<div class="tcpd-stats">' + stat("note", "g", live.length, "Active Job Listings", "", url("jobs")) + stat("people", "r", apps.length, "Total Applicants", `${a30} in the last 30 days`, url("candidates"), delta(a30, a60))
    + stat("cal", "y", up.length, "Interviews Scheduled", "Upcoming", url("candidates", { st: "interview" })) + stat("user", "g", h30, "Hires This Month", "Last 30 days", url("candidates", { st: "hired" }), delta(h30, h60)) + "</div>";
  o += `<div class="tcpd-g3"><section class="tcpd-card"><div class="tcpd-sh"><h2>Recent Applications</h2><a href="${url("candidates")}">View All</a></div>`;
  if (!apps.length) o += `<div class="tcpd-empty">${ic("people")}<p>No applications yet. When someone applies, they show up here and we email you.</p></div>`;
  for (const a of apps.slice(0, 4)) { const c = candInfo(a); o += `<div class="tcpd-ra"><img src="${c.av}" alt="" width="44" height="44"><div><b>${esc(c.name)}</b><small>${esc(a.job_title)}</small><small>${c.loc ? ic("pin") + esc(c.loc) + " · " : ""}${esc(fdate(a.submitted_at))}</small></div>${pill(c.st)}<a class="tcpd-btn line sm" href="${url("candidate", { app: a.id })}">View</a></div>`; }
  o += `</section><section class="tcpd-card"><div class="tcpd-sh"><h2>Active Job Listings</h2><a href="${url("jobs")}">View All</a></div>`;
  if (!x.jobs.length) o += `<div class="tcpd-empty">${ic("brief")}<p>You have not posted a job yet.</p><a class="tcpd-btn w" href="${POST}">Post your first job</a></div>`;
  for (const j of x.jobs.slice(0, 4)) {
    const [cls, lab] = jobState(j); const ja = apps.filter((a) => a.job_id === j.id);
    o += `<div class="tcpd-aj"><span class="tcpd-aji">${ic("brief")}</span><div><a href="${url("candidates", { job: [j.id] })}"><b>${esc(j.title)}</b></a><small>${esc(j.location)} · ${ja.length} applications</small><small>${ja.filter((a) => a.interview).length} interviews · ${ja.filter((a) => a.st === "hired").length} hired · ${j.views.toLocaleString("en-US")} views</small></div><div class="tcpd-ajr">${pill(cls, lab)}<small>Posted ${esc(fdate(j.activated_at ?? j.created_at, { month: "short", day: "numeric" }))}</small></div></div>`;
  }
  const unread = apps.reduce((n, a) => n + a.emp_unread, 0);
  o += `</section><section class="tcpd-card tcpd-qa2"><h2>Quick Actions</h2><a class="tcpd-btn w" href="${POST}">+ Post a New Job</a>`;
  for (const [k, l, h, n] of [["search", "Find Candidates", "/community/jobs/candidates/", 0], ["msg", "View Messages", url("messages"), unread], ["note", "Manage Job Listings", url("jobs"), 0], ["mark", "Saved Candidates", url("saved"), 0], ["chart", "Hiring Analytics", url("analytics"), 0], ["build", "Edit Company Profile", x.profile, 0]] as [string, string, string, number][])
    o += `<a class="tcpd-qb" href="${esc(h)}">${ic(k)}${esc(l)}${n ? `<em>${n}</em>` : ""}</a>`;
  o += `</section></div><div class="tcpd-g3"><section class="tcpd-card"><div class="tcpd-sh"><h2>Upcoming Interviews</h2><a href="${url("candidates", { st: "interview" })}">View All</a></div>`;
  if (!up.length) o += `<div class="tcpd-empty">${ic("cal")}<p>No interviews scheduled. Open a candidate and press Schedule Interview.</p></div>`;
  for (const a of up.slice(0, 3)) {
    const iv = a.interview!, c = candInfo(a);
    o += `<div class="tcpd-iv"><span class="tcpd-ivd"><small>${esc(fdate(iv.ts, { month: "short" }).toUpperCase())}</small><b>${esc(fdate(iv.ts, { day: "numeric" }))}</b></span><img src="${c.av}" alt="" width="40" height="40"><div><b>${esc(c.name)}</b><small>${esc(a.job_title)}</small></div><div class="tcpd-ivt"><small>${ic("clock")}${esc(`${ftime(iv.ts)} – ${ftime(iv.ts + iv.dur * 60000)}`)}</small><small>${ic(iv.mode === "phone" ? "phone" : iv.mode === "person" ? "pin" : "video")}${esc(IV_MODES[iv.mode] ?? "")}</small></div>`
      + (iv.mode === "video" && /^https?:\/\//.test(iv.where) ? `<a class="tcpd-btn line sm" target="_blank" rel="noopener" href="${esc(iv.where)}">${ic("video")}Join</a>` : `<a class="tcpd-btn line sm" href="${url("candidate", { app: a.id })}">Details</a>`) + "</div>";
  }
  o += `</section><section class="tcpd-card"><div class="tcpd-sh"><h2>Hiring Funnel</h2><a href="${url("analytics")}">Analytics</a></div>${funnel([["Total Applicants", f.all], ["Reviewed", f.rev], ["Shortlisted", f.short], ["Interviews", f.iv], ["Hired", f.hired]])}</section>`;
  o += '<section class="tcpd-card"><div class="tcpd-sh"><h2>Activity &amp; Updates</h2></div>';
  if (!act.length) o += `<div class="tcpd-empty">${ic("bulb")}<p>Your hiring activity will appear here.</p></div>`;
  const icons: Record<string, [string, string]> = { app: ["note", "g"], msg: ["msg", "r"], status_shortlisted: ["star", "y"], iv: ["cal", "y"], status_hired: ["brief", "p"] };
  for (const [ts, type, a, text] of act.slice(0, 5)) { const c = candInfo(a); const i = icons[type] ?? ["check", "g"]; o += `<a class="tcpd-act" href="${url(type === "msg" ? "messages" : "candidate", { app: a.id })}"><span class="tcpd-qi ${i[1]}">${ic(i[0])}</span><div><b>${esc(text)}</b><small>${esc(`${c.name} · ${a.job_title}`)}</small><small>${esc(ago(ts))}</small></div></a>`; }
  return o + "</section></div>";
}

/* ---------- view: job listings ---------- */
export function vJobs(x: Ctx, apps: DApp[], sp: Record<string, string>) {
  const all = x.jobs, t = Date.now();
  const cnt = { live: 0, draft: 0, soon: 0, filled: 0 };
  for (const j of all) { const [c] = jobState(j); if (c === "live" || c === "soon") cnt.live++; if (c === "soon") cnt.soon++; if (c === "draft") cnt.draft++; if (c === "filled" && (!j.filled_at || new Date(j.filled_at).getTime() > t - 90 * 864e5)) cnt.filled++; }
  let o = head("My Job Listings", "Manage your job postings, track performance, and find the right candidates.", "My Job Listings");
  o += '<div class="tcpd-stats">' + stat("note", "g", cnt.live, "Active Listings", "Currently live and receiving applications", url("jobs", { st: "active" })) + stat("drafts", "r", cnt.draft, "Drafts", "Not yet published", url("jobs", { st: "draft" }))
    + stat("clock", "y", cnt.soon, "Expiring Soon", "Within 7 days", url("jobs", { st: "soon" })) + stat("filled", "p", cnt.filled, "Filled Roles", "In the last 90 days", url("jobs", { st: "filled" })) + "</div>";
  const q = sp.q ?? "", fs = sp.st ?? "", ft = sp.type ?? "", fl = sp.loc ?? "", sort = sp.sort || "recent";
  const types: Record<string, string> = {}, locs: Record<string, string> = {};
  const map: Record<string, string[]> = { active: ["live", "soon"], soon: ["soon"], draft: ["draft"], review: ["wait"], filled: ["filled"], expired: ["off"] };
  type Row = { j: DJob; apps: number; date: number; exp: number };
  const rows: Row[] = [];
  for (const j of all) {
    if (j.employment_type) types[j.employment_type] = j.employment_type;
    if (j.location) locs[j.location] = j.location;
    const [cls] = jobState(j);
    if (q && !`${j.title} ${j.location} ${j.description}`.toLowerCase().includes(q.toLowerCase())) continue;
    if (fs && map[fs] && !map[fs]!.includes(cls)) continue;
    if (ft && j.employment_type !== ft) continue;
    if (fl && j.location !== fl) continue;
    rows.push({ j, apps: apps.filter((a) => a.job_id === j.id).length, date: new Date(j.activated_at ?? j.created_at).getTime(), exp: j.expires_at ? new Date(j.expires_at).getTime() : 0 });
  }
  rows.sort((p, r) => sort === "oldest" ? p.date - r.date : sort === "apps" ? r.apps - p.apps : sort === "views" ? r.j.views - p.j.views : sort === "expiring" ? (p.exp || Infinity) - (r.exp || Infinity) : r.date - p.date);
  const sel = (name: string, opts: Record<string, string>, cur: string) => `<select name="${name}" data-autosubmit>${Object.entries(opts).map(([k, l]) => `<option value="${esc(k)}"${k === cur ? " selected" : ""}>${esc(l)}</option>`).join("")}</select>`;
  o += `<section class="tcpd-card"><form class="tcpd-bar" method="get" action="${DASH}"><input type="hidden" name="view" value="jobs"><label class="tcpd-search">${ic("search")}<input type="search" name="q" value="${esc(q)}" placeholder="Search job titles, locations, or keywords…"></label>`;
  o += sel("st", { "": "All Statuses", active: "Active", soon: "Expiring Soon", review: "In Review", draft: "Drafts", filled: "Filled", expired: "Expired" }, fs) + sel("type", { "": "All Job Types", ...types }, ft) + sel("loc", { "": "All Locations", ...locs }, fl)
    + sel("sort", { recent: "Most recent", oldest: "Oldest first", apps: "Most applications", views: "Most views", expiring: "Expiring first" }, sort) + "</form>";
  if (!rows.length) return o + `<div class="tcpd-empty">${ic("brief")}<p>${all.length ? "No jobs match these filters." : "You have not posted a job yet."}</p><a class="tcpd-btn w" href="${POST}">Post a Job</a></div></section>`;
  const per = 10, pg = Math.max(1, Number(sp.pg) || 1), tot = rows.length;
  o += '<div class="tcpd-tw"><table class="tcpd-t tcpd-jt2"><thead><tr><th>Job Title</th><th>Applications</th><th>Views</th><th>Status</th><th>Posted On</th><th>Expires</th><th>Actions</th></tr></thead><tbody>';
  for (const r of rows.slice((pg - 1) * per, pg * per)) {
    const j = r.j, [cls, lab] = jobState(j), st = j.publication, left = daysLeft(j.expires_at), shown = ["live", "expired", "closed"].includes(st);
    o += `<tr><td><div class="tcpd-jc">${thumb(j)}<div><a href="${st === "live" ? `/job/${esc(j.slug)}/` : `${POST}?job_id=${j.id}`}"><b>${esc(j.title)}</b></a><small>${j.location ? ic("pin") + esc(j.location) : ""}${j.employment_type ? ` <span>${ic("brief")}${esc(j.employment_type)}</span>` : ""}</small></div></div></td>`;
    o += `<td><a href="${url("candidates", { job: [j.id] })}"><b>${r.apps}</b></a></td><td>${shown ? j.views.toLocaleString("en-US") : "—"}</td><td>${pill(cls, lab)}</td><td>${shown || st === "awaiting_review" ? esc(fdate(j.activated_at ?? j.created_at)) : "—"}</td>`;
    o += `<td>${r.exp && cls !== "filled" && shown ? `${esc(fdate(r.exp))}<small class="${left !== null && left <= 7 ? "warn" : "ok"}">${left !== null && left > 0 ? `${left} days left` : "Ended"}</small>` : "—"}</td><td><div class="tcpd-acts nowrap">${jobBtns(j)}</div></td></tr>`;
  }
  return o + `</tbody></table></div><div class="tcpd-foot"><span>Showing ${(pg - 1) * per + 1}–${Math.min(tot, pg * per)} of ${tot} listings</span>${pager(tot, per, pg, "jobs", { q, st: fs, type: ft, loc: fl, sort: sort === "recent" ? "" : sort })}</div></section>`;
}

/* ---------- view: candidates ---------- */
export async function vCandidates(x: Ctx, apps: DApp[], sp: Record<string, string>, spa: Record<string, string[]>) {
  const t = Date.now();
  const mine = new Set(x.jobs.map((j) => j.id));
  const fj = (spa.job ?? []).map(Number).filter((n) => mine.has(n)), fs = sp.st ?? "", q = sp.q ?? "", fl = sp.loc ?? "", fe = spa.exp ?? [], fd = Number(sp.d) || 0, sort = sp.sort || "recent";
  const jobc = new Map<number, number>(), locc = new Map<string, number>(), stc: Record<string, number> = Object.fromEntries(Object.keys(STATUS).map((k) => [k, 0]));
  const expb: Record<string, string[]> = { entry: ["0"], mid: ["1"], exp: ["3"], senior: ["6", "10"] };
  let n30 = 0; const rows: [DApp, ReturnType<typeof candInfo>, number][] = [];
  for (const a of apps) {
    const c = candInfo(a), ts = new Date(a.submitted_at).getTime();
    if (ts >= t - 30 * 864e5) n30++;
    jobc.set(a.job_id, (jobc.get(a.job_id) ?? 0) + 1); if (c.loc) locc.set(c.loc, (locc.get(c.loc) ?? 0) + 1);
    if (fj.length && !fj.includes(a.job_id)) continue;
    if (q && !`${c.name} ${c.head} ${c.c.skills ?? ""} ${a.job_title}`.toLowerCase().includes(q.toLowerCase())) continue;
    if (fl && c.loc !== fl) continue;
    if (fe.length && !fe.some((b) => (expb[b] ?? []).includes(c.c.years ?? ""))) continue;
    if (fd && ts < t - fd * 864e5) continue;
    if (stc[c.st] !== undefined) stc[c.st]!++;
    if (fs && c.st !== fs) continue;
    rows.push([a, c, ts]);
  }
  if (sort === "oldest") rows.reverse();
  if (sort === "name") rows.sort((p, r) => p[1].name.localeCompare(r[1].name));
  const saved = await savedIds(x.uid);
  const titleOf = (id: number) => x.jobs.find((j) => j.id === id)?.title ?? `Job #${id}`;
  let o = head("Candidates", "Review, manage, and connect with applicants for your job listings.", "Candidates");
  o += '<div class="tcpd-stats">' + stat("people", "g", apps.length, "Total Applicants", "Across all job listings") + stat("note", "r", n30, "New Applicants", "In the last 30 days", url("candidates", { d: 30 }))
    + stat("star", "y", saved.length, "Saved Candidates", "For future opportunities", url("saved")) + stat("brief", "r", x.jobs.filter((j) => j.publication === "live").length, "Active Job Listings", `<a href="${url("jobs")}">View Job Listings →</a>`) + "</div>";
  const base: Q = { job: fj.length ? fj : undefined, q, loc: fl, exp: fe.length ? fe : undefined, d: fd, sort: sort === "recent" ? "" : sort };
  o += `<div class="tcpd-cg"><aside class="tcpd-card tcpd-filt"><form method="get" action="${DASH}"><input type="hidden" name="view" value="candidates">${fs ? `<input type="hidden" name="st" value="${esc(fs)}">` : ""}<div class="tcpd-sh"><h2>Filter Candidates</h2><a href="${url("candidates")}">Clear All</a></div>`;
  o += `<label class="tcpd-search sm">${ic("search")}<input type="search" name="q" value="${esc(q)}" placeholder="Search by name, skills…"></label><h3>Job Listing</h3>`;
  for (const [jid, n] of jobc) o += `<label class="tcpd-ck"><input type="checkbox" name="job[]" value="${jid}"${fj.includes(jid) ? " checked" : ""} data-autosubmit> ${esc(titleOf(jid))} <i>(${n})</i></label>`;
  if (!jobc.size) o += '<p class="tcpd-muted">No applications yet.</p>';
  o += '<h3>Location</h3><select name="loc" data-autosubmit><option value="">All locations</option>';
  for (const [l, n] of [...locc].sort((p, r) => r[1] - p[1])) o += `<option value="${esc(l)}"${fl === l ? " selected" : ""}>${esc(`${l} (${n})`)}</option>`;
  o += "</select><h3>Experience Level</h3>";
  for (const [k, l] of [["entry", "Entry level (under 1 year)"], ["mid", "1–2 years"], ["exp", "3–5 years"], ["senior", "6+ years"]]) o += `<label class="tcpd-ck"><input type="checkbox" name="exp[]" value="${k}"${fe.includes(k!) ? " checked" : ""} data-autosubmit> ${esc(l)}</label>`;
  o += '<h3>Application Date</h3><select name="d" data-autosubmit>';
  for (const [k, l] of [[0, "All time"], [7, "Last 7 days"], [30, "Last 30 days"], [90, "Last 90 days"]] as [number, string][]) o += `<option value="${k}"${fd === k ? " selected" : ""}>${l}</option>`;
  o += '</select><button type="submit" class="tcpd-btn sm tcpd-apply">Apply filters</button></form></aside>';
  const total = Object.values(stc).reduce((p, n) => p + n, 0);
  o += `<section class="tcpd-card tcpd-cl"><div class="tcpd-sh"><h2>All Candidates (${total})</h2><form method="get" action="${DASH}"><input type="hidden" name="view" value="candidates">`;
  for (const [k, v] of Object.entries(base)) { if (k === "sort" || v === undefined || v === "" || v === 0) continue; for (const vv of Array.isArray(v) ? v : [v]) o += `<input type="hidden" name="${Array.isArray(v) ? `${k}[]` : k}" value="${esc(vv)}">`; }
  if (fs) o += `<input type="hidden" name="st" value="${esc(fs)}">`;
  o += `<select name="sort" data-autosubmit><option value="recent"${sort === "recent" ? " selected" : ""}>Most recent</option><option value="oldest"${sort === "oldest" ? " selected" : ""}>Oldest first</option><option value="name"${sort === "name" ? " selected" : ""}>Name A–Z</option></select></form></div><nav class="tcpd-tabs">`;
  o += `<a href="${esc(url("candidates", base))}"${fs === "" ? ' class="on"' : ""}>All (${total})</a>`;
  for (const [k, l] of Object.entries(STATUS)) o += `<a href="${esc(url("candidates", { ...base, st: k }))}"${fs === k ? ' class="on"' : ""}>${esc(l)} (${stc[k] ?? 0})</a>`;
  o += "</nav>";
  if (!rows.length) return o + `<div class="tcpd-empty">${ic("people")}<p>${apps.length ? "No candidates match these filters." : "No applications yet. When someone applies to your jobs, they appear here."}</p></div></section></div>`;
  const per = 10, pg = Math.max(1, Number(sp.pg) || 1), tot = rows.length;
  o += `<form method="post" action="${AP}" id="tcpd-bulk"><input type="hidden" name="do" value="status"><div class="tcpd-bulk"><select name="st"><option value="">Move selected to…</option>${Object.entries(STATUS).map(([k, l]) => `<option value="${k}">${l}</option>`).join("")}</select><button type="submit" class="tcpd-btn line sm">Apply</button></div>`;
  o += '<div class="tcpd-tw"><table class="tcpd-t"><thead><tr><th><input type="checkbox" aria-label="Select all" data-checkall></th><th>Candidate</th><th>Job Applied For</th><th>Location</th><th>Experience</th><th>Applied On</th><th>Status</th><th>Actions</th></tr></thead><tbody>';
  for (const [a, c, ts] of rows.slice((pg - 1) * per, pg * per)) {
    o += `<tr><td><input type="checkbox" class="tcpd-rowck" name="a" value="${a.id}" aria-label="Select ${esc(c.name)}"></td><td><div class="tcpd-cd"><img src="${c.av}" alt="" width="40" height="40" loading="lazy"><span><b>${esc(c.name)}${c.st === "new" ? ' <em class="tcpd-new">New</em>' : ""}</b>${c.head ? `<small>${esc(c.head)}</small>` : ""}</span></div></td><td>${esc(a.job_title)}</td><td>${c.loc ? ic("pin") + esc(c.loc) : "—"}</td><td>${esc(c.yrs || "—")}</td><td>${esc(fdate(ts))}</td><td>${pill(c.st)}</td>`;
    o += `<td><div class="tcpd-acts nowrap"><a class="tcpd-btn line sm" href="${url("candidate", { app: a.id })}">View</a><a class="tcpd-ib" href="${url("messages", { app: a.id })}" title="Message" aria-label="Message">${ic("msg")}${a.emp_unread ? "<i></i>" : ""}</a></div></td></tr>`;
  }
  return o + `</tbody></table></div></form><div class="tcpd-foot"><span>Showing ${(pg - 1) * per + 1}–${Math.min(tot, pg * per)} of ${tot} candidates</span>${pager(tot, per, pg, "candidates", { ...base, st: fs })}</div></section></div>`;
}

/* ---------- view: candidate profile ---------- */
export async function vCandidate(x: Ctx, sp: Record<string, string>, isStaff: boolean) {
  const aid = Number(sp.app) || 0;
  const a0 = await appWithOwner(aid);
  if (!a0 || (a0.emp !== x.uid && !isStaff)) return head("Candidate", "This candidate could not be found.", "Candidates") + `<p><a class="tcpd-btn line" href="${url("candidates")}">Back to candidates</a></p>`;
  let a = a0;
  if (a.st === "new") {
    await sql`update job_applications set stage = 'reviewing', updated_at = now() where id = ${aid} and stage = 'submitted'`;
    await sql`insert into job_application_stages (application_id, stage, by_user) values (${aid}, 'reviewing', ${x.uid})`;
    await sql`insert into job_app_events (application_id, type, text, by_user) values (${aid}, 'viewed', 'Application viewed', ${x.uid})`;
    a = { ...a, stage: "reviewing", st: "reviewed" };
  }
  const c = candInfo(a), d = c.c, st = c.st, iv = a.interview, saved = (await savedIds(x.uid)).includes(a.cand), ts = new Date(a.submitted_at).getTime();
  const skills = candList(d.skills), certs = candList(d.certs), avail = d.avail ?? "";
  let o = `<p class="tcpd-crumb"><a href="${DASH}">Employer</a> <span>›</span> <a href="${url("candidates")}">Candidates</a> <span>›</span> Candidate Profile</p>`;
  o += `<section class="tcpd-cph"><img class="tcpd-cpa" src="${c.av}" alt="" width="140" height="140"><div class="tcpd-cpm"><div class="tcpd-cpt"><h1>${esc(c.name)}</h1>${pill(st)}</div><p class="tcpd-cpj">${esc(c.head || a.job_title)}</p><p class="tcpd-muted">Applied for <b>${esc(a.job_title)}</b> on ${esc(fdate(ts))} · Job ID #TC-${a.job_id}</p>`;
  o += `<div class="tcpd-cpf"><div>${ic("pin")}<b>${esc(c.loc || "—")}</b><small>Location</small></div><div>${ic("brief")}<b>${esc(c.yrs || "—")}</b><small>Experience</small></div><div>${ic("cal")}<b>${esc(avail || "—")}</b><small>Availability</small></div><div>${ic("note")}${statusForm(aid, st)}<small>Application Status</small></div></div></div>`;
  o += `<div class="tcpd-cpb">${["shortlisted", "interview", "hired"].includes(st) ? `<span class="tcpd-btn line disabled">${ic("star")}Shortlisted</span>` : statusBtn(aid, "shortlisted", `${ic("star")}Shortlist`, "w")}<a class="tcpd-btn line" href="#tcpd-ivf">${ic("cal")}${iv ? "Interview" : "Schedule Interview"}</a><a class="tcpd-btn line" href="${url("messages", { app: aid })}">${ic("msg")}Message</a>${saveBtn(a.cand, saved)}<details class="tcpd-menu"><summary aria-label="More actions">${ic("dots")}</summary><div>${statusBtn(aid, "hired", "Mark as hired", "mi")}${statusBtn(aid, "rejected", "Mark as not a fit", "mi")}${c.profileUrl ? `<a href="${esc(c.profileUrl)}">Public profile</a>` : ""}</div></details></div></section>`;
  o += '<nav class="tcpd-ptabs" data-tabs><a href="#p-overview" class="on">Overview</a><a href="#p-resume">Resume</a><a href="#p-exp">Experience</a><a href="#p-edu">Education</a><a href="#p-skills">Skills</a><a href="#p-notes">Notes</a></nav><div class="tcpd-cpg"><div class="tcpd-cpc">';
  const tags = (l: string[], cls = "") => `<div class="tcpd-tags${cls}">${l.map((s) => `<span>${esc(s)}</span>`).join("")}</div>`;
  o += `<div class="tcpd-pp on" id="p-overview"><div class="tcpd-g2"><section class="tcpd-card"><h2 class="tcpd-h2i">${ic("user")}About</h2><p class="tcpd-txt">${nl2br(d.summary || c.note || "This candidate has not added a summary yet.")}</p>${skills.length ? tags(skills.slice(0, 6)) : ""}</section>`;
  o += `<section class="tcpd-card tcpd-contact">${c.email ? `<p>${ic("mail")}<a href="mailto:${esc(c.email)}">${esc(c.email)}</a></p>` : ""}${c.phone ? `<p>${ic("phone")}<a href="tel:${esc(c.phone.replace(/[^0-9+]/g, ""))}">${esc(c.phone)}</a></p>` : ""}${d.linkedin ? `<p>${ic("link")}<a href="${esc(d.linkedin)}" target="_blank" rel="noopener nofollow">LinkedIn profile</a></p>` : ""}${c.loc ? `<p>${ic("pin")}${esc(c.loc)}</p>` : ""}${d.relocate ? `<p>${ic("globe")}Open to relocation</p>` : ""}${avail ? `<p>${ic("clock")}Available: ${esc(avail)}</p>` : ""}</section></div>`;
  const resume = c.profileUrl;
  o += `<div class="tcpd-g2"><section class="tcpd-card"><div class="tcpd-sh"><h2 class="tcpd-h2i">${ic("note")}Resume Snapshot</h2></div>${resume ? `<div class="tcpd-rs"><span class="tcpd-rsd">${ic("note")}</span><div><b>${esc(c.name)} – Resume</b><small>Built on Tokunbo Central</small><a href="${esc(resume)}" target="_blank" rel="noopener">View full resume</a></div></div>` : '<p class="tcpd-muted">No resume file was attached. See the experience and education tabs.</p>'}</section>`;
  o += `<section class="tcpd-card"><div class="tcpd-sh"><h2 class="tcpd-h2i">${ic("gear")}Skills</h2></div>${skills.length ? tags(skills, " g") : '<p class="tcpd-muted">No skills listed.</p>'}</section></div>`;
  const work = d.work ?? [], edu = d.edu ?? [];
  const wk = (list: typeof work) => !list.length ? '<p class="tcpd-muted">No work experience added yet.</p>' : '<ul class="tcpd-tl">' + list.map((w) => `<li><div class="tcpd-tld"><b>${esc(`${w.from} – ${w.cur ? "Present" : w.to}`.replace(/^\s*–\s*|\s*–\s*$/g, ""))}</b></div><div><b>${esc(w.t)}</b><small>${esc([w.co, w.loc].filter(Boolean).join(" · "))}</small>${w.d ? `<p>${nl2br(w.d)}</p>` : ""}</div></li>`).join("") + "</ul>";
  const ed = (list: typeof edu) => !list.length ? '<p class="tcpd-muted">No education added yet.</p>' : list.map((e) => `<div class="tcpd-edu">${ic("edu")}<div><b>${esc(e.q)}</b><small>${esc([e.s, e.loc].filter(Boolean).join(" · "))}</small></div><span>${esc(e.y)}</span></div>`).join("");
  o += `<div class="tcpd-g2"><section class="tcpd-card"><div class="tcpd-sh"><h2 class="tcpd-h2i">${ic("brief")}Work Experience</h2>${work.length > 3 ? `<a href="#p-exp" data-tab>View All (${work.length})</a>` : ""}</div>${wk(work.slice(0, 3))}</section><div class="tcpd-col">`;
  o += `<section class="tcpd-card"><h2 class="tcpd-h2i">${ic("award")}Certifications</h2>${certs.length ? `<ul class="tcpd-li">${certs.map((s) => `<li>${ic("award")}${esc(s)}</li>`).join("")}</ul>` : '<p class="tcpd-muted">None listed.</p>'}</section><section class="tcpd-card"><h2 class="tcpd-h2i">${ic("edu")}Education</h2>${ed(edu)}</section></div></div>`;
  if (c.note) o += `<section class="tcpd-card"><h2 class="tcpd-h2i">${ic("note")}Cover Note</h2><p class="tcpd-txt">${nl2br(c.note)}</p></section>`;
  o += "</div>";
  o += `<div class="tcpd-pp" id="p-resume"><section class="tcpd-card"><h2>Resume</h2>${resume ? `<p><a class="tcpd-btn line" target="_blank" rel="noopener" href="${esc(resume)}">Open resume built on Tokunbo</a></p>` : '<p class="tcpd-muted">No resume attached.</p>'}</section></div>`;
  o += `<div class="tcpd-pp" id="p-exp"><section class="tcpd-card"><h2>Work Experience</h2>${wk(work)}</section></div><div class="tcpd-pp" id="p-edu"><section class="tcpd-card"><h2>Education</h2>${ed(edu)}</section></div>`;
  o += `<div class="tcpd-pp" id="p-skills"><section class="tcpd-card"><h2>Skills</h2>${skills.length ? tags(skills, " g") : '<p class="tcpd-muted">No skills listed.</p>'}${d.langs ? `<h3>Languages</h3><p>${esc(d.langs)}</p>` : ""}</section></div>`;
  const notes = (await sql`select id, body, created_at from job_app_notes where application_id = ${aid} order by created_at desc limit 50`) as { id: number; body: string; created_at: string }[];
  let nh = `<section class="tcpd-card" id="tcpd-notes"><div class="tcpd-sh"><h2 class="tcpd-h2i">${ic("note")}Employer Notes</h2><small class="tcpd-muted">Private, only you can see these</small></div>`;
  for (const nt of notes) nh += `<div class="tcpd-nt"><span class="tcpd-av sm">${esc(x.ini)}</span><div><b>${esc(x.name)}</b> <small>${esc(fdate(nt.created_at, { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" }))}</small><p>${nl2br(nt.body)}</p></div>${form("note", { a: aid, del: nt.id }, '<button type="submit" class="tcpd-x2" aria-label="Delete note">&times;</button>')}</div>`;
  nh += form("note", { a: aid }, '<textarea name="n" rows="2" placeholder="Add a private note about this candidate…" required></textarea><button type="submit" class="tcpd-btn line sm">+ Add Note</button>', "tcpd-nf") + "</section>";
  o += `<div class="tcpd-pp" id="p-notes">${nh}</div></div>`;
  // right column
  const log = await events(aid);
  const when = (types: string[]) => { const l = log.find((e) => types.includes(e.type)); return l ? new Date(l.created_at).getTime() : 0; };
  const steps: [string, number, string][] = [
    ["Application Submitted", ts, `Applied for ${a.job_title}`],
    ["Application Viewed", when(["viewed", "status_reviewing"]) || (st !== "new" ? ts : 0), `Viewed by ${x.name}`],
    ["Shortlisted", when(["status_shortlisted"]) || (["shortlisted", "interview", "hired"].includes(st) ? -1 : 0), ""],
    ["Interview Scheduled", iv ? iv.ts : when(["iv"]), iv ? `${fdate(iv.ts, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })} · ${IV_MODES[iv.mode] ?? ""}` : ""],
    ["Hired", when(["status_hired"]) || (st === "hired" ? -1 : 0), ""],
  ];
  o += `<aside class="tcpd-col"><section class="tcpd-card"><h2 class="tcpd-h2i">${ic("clock")}Application Timeline</h2><ol class="tcpd-time">`;
  for (const s of steps) o += `<li class="${s[1] ? "done" : ""}"><b>${esc(s[0])}</b><small>${s[1] > 0 ? esc(fdate(s[1], { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" }).replace(", ", " · ").replace(/, (\d+:\d+)/, " · $1")) : s[1] ? "Done" : "Not yet completed"}</small>${s[1] && s[2] ? `<small>${esc(s[2])}</small>` : ""}</li>`;
  o += "</ol></section>";
  o += `<section class="tcpd-card" id="tcpd-ivf"><h2 class="tcpd-h2i">${ic("cal")}${iv ? "Interview" : "Schedule Interview"}</h2>`;
  if (iv) o += `<p class="tcpd-ivbox"><b>${esc(fdate(iv.ts, { weekday: "long", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }))}</b><br>${esc(`${iv.dur} min · ${IV_MODES[iv.mode] ?? ""}`)}${iv.where ? `<br>${esc(iv.where)}` : ""}</p>${form("iv", { a: aid, cancel: 1 }, '<button class="tcpd-linkbtn" type="submit">Cancel interview</button>')}<p class="tcpd-muted">Reschedule:</p>`;
  const today = dayKey(Date.now());
  o += form("iv", { a: aid }, `<div class="tcpd-r2"><label>Date<input type="date" name="d" required min="${today}"></label><label>Time<input type="time" name="t" required></label></div><div class="tcpd-r2"><label>Length<select name="dur"><option value="15">15 min</option><option value="30" selected>30 min</option><option value="45">45 min</option><option value="60">1 hour</option></select></label><label>Type<select name="mode">${Object.entries(IV_MODES).map(([k, l]) => `<option value="${k}">${l}</option>`).join("")}</select></label></div><label>Link, phone or address<input type="text" name="where" maxlength="300" placeholder="e.g. Zoom or Google Meet link"></label><label>Note (optional)<textarea name="note" rows="2" maxlength="1000"></textarea></label><button type="submit" class="tcpd-btn w sm">Send invitation</button><small class="tcpd-muted">Times are ${TZ_LABEL}. The candidate gets an email and a message.</small>`, "tcpd-ivform") + "</section>";
  const other = (await sql`select a.id, j.title, a.stage, a.submitted_at from job_applications a join jobs j on j.id = a.job_id where a.candidate_user_id = ${a.cand} and j.employer_user_id = ${a.emp} and a.id <> ${aid} order by a.submitted_at desc limit 10`) as { id: number; title: string; stage: string; submitted_at: string }[];
  if (other.length) { o += `<section class="tcpd-card"><h2 class="tcpd-h2i">${ic("brief")}Other Jobs by This Candidate</h2>`; for (const oa of other) o += `<a class="tcpd-oj" href="${url("candidate", { app: oa.id })}"><div><b>${esc(oa.title)}</b><small>Applied ${esc(fdate(oa.submitted_at))}</small></div>${pill(statusKey(oa.stage))}${ic("chev")}</a>`; o += "</section>"; }
  return o + nh.replace('id="tcpd-notes"', 'id="tcpd-notes2"') + "</aside></div>";
}
const statusKey = (stage: string) => ({ submitted: "new", reviewing: "reviewed" } as Record<string, string>)[stage] ?? stage;

/* ---------- view: saved ---------- */
export async function vSaved(x: Ctx) {
  const ids = await savedIds(x.uid);
  let o = head("Saved Candidates", 'People you saved for future opportunities. Find more in <a href="/community/jobs/candidates/">candidate search</a>.', "Saved Candidates") + '<section class="tcpd-card">';
  if (!ids.length) return o + `<div class="tcpd-empty">${ic("mark")}<p>You have not saved anyone yet. Open a candidate and press Save.</p></div></section>`;
  const rows = (await sql`select u.id, u.name, p.profile, p.wp_user_id,
      (select a.id from job_applications a join jobs j on j.id = a.job_id where a.candidate_user_id = u.id and j.employer_user_id = ${x.uid} order by a.submitted_at desc limit 1) app
    from "user" u left join candidate_profiles p on p.user_id = u.id where u.id = any(${ids})`) as { id: string; name: string; profile: Record<string, string> | null; wp_user_id: string | null; app: number | null }[];
  o += '<div class="tcpd-sv">';
  for (const id of ids) {
    const r = rows.find((z) => z.id === id); if (!r) continue;
    const c = r.profile ?? {}; const nm = `${c.first ?? ""} ${c.last ?? ""}`.trim() || r.name;
    const loc = [c.city, c.state].filter(Boolean).join(", ");
    o += `<div class="tcpd-sc"><img src="${avatar(nm)}" alt="" width="64" height="64"><b>${esc(nm)}</b><small>${esc(c.headline || "Candidate")}</small>${loc ? `<small>${ic("pin")}${esc(loc)}</small>` : ""}<div class="tcpd-acts">${r.app ? `<a class="tcpd-btn line sm" href="${url("candidate", { app: r.app })}">View</a>` : c.headline ? `<a class="tcpd-btn line sm" href="${esc(candPath({ user_id: r.id, wp_user_id: r.wp_user_id, first: c.first ?? null }))}">Profile</a>` : ""}${saveBtn(id, true)}</div></div>`;
  }
  return o + "</div></section>";
}

/* ---------- messages ---------- */
export async function threadHtml(a: DApp, meUid: string, side: "emp" | "cand", empName: string) {
  const list = await msgs(a.id);
  const c = candInfo(a);
  type M = { author_user_id: string; body: string; created_at: string; cover?: boolean };
  const all: M[] = side === "emp" && c.note ? [{ author_user_id: a.cand, body: c.note, created_at: a.submitted_at, cover: true }, ...list] : list;
  let o = '<div class="tcpd-thr">', last = "";
  if (!all.length) o += '<p class="tcpd-muted tcpd-c">No messages yet. Say hello and let them know what happens next.</p>';
  for (const m of all) {
    const day = fdate(m.created_at);
    if (day !== last) { o += `<div class="tcpd-day"><span>${esc(day)}</span></div>`; last = day; }
    const mine = m.author_user_id === meUid, who = mine ? "You" : m.author_user_id === a.cand ? c.name : empName;
    o += `<div class="tcpd-bub${mine ? " me" : ""}"><img src="${avatar(mine && side === "cand" ? c.name : who)}" alt="" width="36" height="36"><div><small><b>${esc(who)}</b> ${esc(ftime(m.created_at))}${m.cover ? " · application note" : ""}</small><p>${linkify(m.body)}</p></div></div>`;
  }
  return o + '<span id="tcpd-end"></span></div>';
}
export const msgForm = (aid: number, back: string) => form("msg", { a: aid, back }, `<textarea name="m" rows="3" required maxlength="4000" placeholder="Type a message…"></textarea><div class="tcpd-mfb"><small class="tcpd-muted">Keep conversations on Tokunbo Central. Never ask for or send money.</small><button type="submit" class="tcpd-btn w">${ic("send")}Send Message</button></div>`, "tcpd-mf");

export async function vMessages(x: Ctx, apps: DApp[], sp: Record<string, string>) {
  let aid = Number(sp.app) || 0; const tab = sp.f ?? "", q = sp.q ?? "";
  const lastAt = (a: DApp) => Math.max(a.last_msg_at ? new Date(a.last_msg_at).getTime() : 0, new Date(a.submitted_at).getTime());
  const list = [...apps].sort((p, r) => lastAt(r) - lastAt(p));
  const cnt = { all: list.length, unread: list.filter((a) => a.emp_unread).length, shortlisted: list.filter((a) => ["shortlisted", "interview"].includes(a.st)).length, hired: list.filter((a) => a.st === "hired").length };
  if (!aid && list.length) aid = list[0]!.id;
  let o = `<div class="tcpd-head"><div><p class="tcpd-crumb"><a href="${DASH}">Employer</a> <span>›</span> Messages</p><h1>Messages</h1><p>Communicate with candidates directly through Tokunbo Central.</p></div>${list.length ? `<a class="tcpd-btn w lg" href="${url("candidates")}">+ New Message</a>` : ""}</div>`;
  if (!list.length) return o + `<section class="tcpd-card"><div class="tcpd-empty">${ic("msg")}<p>When candidates apply to your jobs, you can message them here.</p></div></section>`;
  o += `<div class="tcpd-msg"><aside class="tcpd-card tcpd-ml"><form method="get" action="${DASH}"><input type="hidden" name="view" value="messages"><label class="tcpd-search">${ic("search")}<input type="search" name="q" value="${esc(q)}" placeholder="Search conversations…"></label></form><nav class="tcpd-tabs">`;
  for (const [k, l] of [["", `All (${cnt.all})`], ["unread", `Unread (${cnt.unread})`], ["shortlisted", `Shortlisted (${cnt.shortlisted})`], ["hired", `Hired (${cnt.hired})`]]) o += `<a href="${esc(url("messages", { f: k }))}"${tab === k ? ' class="on"' : ""}>${esc(l)}</a>`;
  o += '</nav><div class="tcpd-cv">';
  const lastMsgs = (await sql`select distinct on (application_id) application_id, body, created_at from job_app_messages where application_id = any(${list.map((a) => a.id)}) order by application_id, created_at desc`) as { application_id: number; body: string; created_at: string }[];
  for (const a of list) {
    const c = candInfo(a), s = c.st, un = a.id === aid ? 0 : a.emp_unread;
    if (tab === "unread" && !a.emp_unread) continue; if (tab === "shortlisted" && !["shortlisted", "interview"].includes(s)) continue; if (tab === "hired" && s !== "hired") continue;
    if (q && !`${c.name} ${a.job_title}`.toLowerCase().includes(q.toLowerCase())) continue;
    const lm = lastMsgs.find((m) => Number(m.application_id) === a.id);
    const prev = lm ? lm.body : c.note || `Applied ${fdate(a.submitted_at, { month: "short", day: "numeric" })}`;
    const lt = lm ? new Date(lm.created_at).getTime() : new Date(a.submitted_at).getTime();
    o += `<a class="tcpd-ci${a.id === aid ? " on" : ""}" href="${esc(url("messages", { app: a.id, f: tab }))}"><img src="${c.av}" alt="" width="48" height="48"><div><b>${esc(c.name)}</b><small>${esc(a.job_title)}</small><small class="pv">${esc(prev.split(/\s+/).slice(0, 9).join(" "))}${prev.split(/\s+/).length > 9 ? "…" : ""}</small></div><span class="tcpd-cir"><small>${esc(lt > Date.now() - 864e5 ? ftime(lt) : fdate(lt, { month: "short", day: "numeric" }))}</small>${un ? `<em>${un}</em>` : s !== "new" ? pill(s) : ""}</span></a>`;
  }
  o += "</div></aside>";
  const a = list.find((z) => z.id === aid);
  if (!a) return o + '<section class="tcpd-card tcpd-mt"><p class="tcpd-muted">Choose a conversation.</p></section></div>';
  if (a.emp_unread) await sql`update job_applications set emp_unread = 0 where id = ${a.id}`;
  const c = candInfo(a);
  const job = x.jobs.find((j) => j.id === a.job_id);
  o += `<section class="tcpd-card tcpd-mt"><div class="tcpd-mth"><img src="${c.av}" alt="" width="56" height="56"><div><b>${esc(c.name)}</b> ${pill(c.st)}<small>${esc(a.job_title)}</small>${c.loc ? `<small>${ic("pin")}${esc(c.loc)}</small>` : ""}</div><a class="tcpd-btn line sm" href="${url("candidate", { app: a.id })}">View Profile</a></div>`;
  o += await threadHtml(a, x.uid, "emp", x.name);
  const jl = job?.publication === "live" ? `https://tokunbocentral.com/job/${job.slug}/` : "";
  o += `<div class="tcpd-qbtns"><a class="tcpd-btn soft" href="${url("candidate", { app: a.id })}#tcpd-ivf">${ic("cal")}Schedule Interview</a>${jl ? `<button type="button" class="tcpd-btn soft" data-fill="${esc(`Here are the full details for the ${a.job_title} role: ${jl}`)}">${ic("note")}Send Job Details</button>` : ""}${["shortlisted", "interview", "hired"].includes(c.st) ? "" : statusBtn(a.id, "shortlisted", `${ic("star")}Move to Shortlist`, "soft")}<button type="button" class="tcpd-btn soft" data-fill="I am available for a call at these times: ">${ic("clock")}Send Availability</button></div>`;
  return o + msgForm(a.id, url("messages", { app: a.id })) + "</section></div>";
}

/* ---------- analytics ---------- */
export async function analyticsData(x: Ctx, apps: DApp[], days: number, only = 0) {
  const jobs = x.jobs.filter((j) => (only ? j.id === only : ["live", "expired", "closed", "awaiting_review"].includes(j.publication)));
  const ids = jobs.map((j) => j.id);
  const labels: string[] = [], keys: string[] = [];
  for (let i = days - 1; i >= 0; i--) { const t = Date.now() - i * 864e5; keys.push(dayKey(t)); labels.push(fdate(t, { month: "short", day: "numeric" })); }
  const from = keys[0]!, prevFrom = dayKey(Date.now() - (2 * days - 1) * 864e5);
  const vrows = ids.length ? (await sql`select job_id, to_char(day, 'YYYY-MM-DD') day, views from job_view_days where job_id = any(${ids}) and day >= ${prevFrom}::date`) as { job_id: number; day: string; views: number }[] : [];
  const srows = ids.length ? (await sql`select source, sum(views)::int n from job_view_sources where job_id = any(${ids}) group by source`) as { source: string; n: number }[] : [];
  const prows = ids.length ? (await sql`select order_ref, sum(amount_minor)::int n from payments where user_id = ${x.uid} and product_type in ('job','job_renew','featured_job') and order_ref = any(${ids.map(String)}) group by order_ref`.catch(() => [])) as { order_ref: string; n: number }[] : [];
  const vd = keys.map(() => 0), ad = keys.map(() => 0);
  let pv = 0, pa = 0;
  for (const r of vrows) { const i = keys.indexOf(r.day); if (i >= 0) vd[i]! += Number(r.views); else if (r.day < from) pv += Number(r.views); }
  const src: Record<string, number> = { tokunbo: 0, search: 0, social: 0, direct: 0, other: 0 };
  for (const r of srows) if (src[r.source] !== undefined) src[r.source] = Number(r.n);
  const per = jobs.map((j) => {
    const ja = apps.filter((a) => a.job_id === j.id);
    let apps_p = 0;
    for (const a of ja) { const k = dayKey(a.submitted_at), i = keys.indexOf(k); if (i >= 0) { ad[i]!++; apps_p++; } else if (k >= prevFrom && k < from) pa++; }
    const views = vrows.filter((r) => Number(r.job_id) === j.id && keys.includes(r.day)).reduce((n, r) => n + Number(r.views), 0);
    return { j, views, all_views: j.views, apps: ja.length, apps_p, short: ja.filter((a) => ["shortlisted", "interview", "hired"].includes(a.st)).length,
      iv: ja.filter((a) => a.interview || ["interview", "hired"].includes(a.st)).length, hired: ja.filter((a) => a.st === "hired").length, cost: Number(prows.find((p) => p.order_ref === String(j.id))?.n ?? 0) };
  });
  return { labels, vd, ad, src, per, tv: vd.reduce((p, n) => p + n, 0), ta: ad.reduce((p, n) => p + n, 0), pv, pa };
}

export async function vAnalytics(x: Ctx, apps: DApp[], sp: Record<string, string>) {
  let days = Number(sp.r) || 30; if (![7, 30, 90].includes(days)) days = 30;
  let only = Number(sp.job) || 0; if (only && !x.jobs.some((j) => j.id === only)) only = 0;
  const d = await analyticsData(x, apps, days, only);
  const sum = (k: "apps" | "iv" | "cost" | "short" | "hired" | "all_views") => d.per.reduce((n, r) => n + r[k], 0);
  const napps = sum("apps"), ivs = sum("iv"), spent = sum("cost"), paidj = d.per.filter((r) => r.cost > 0).length;
  const onlyTitle = only ? x.jobs.find((j) => j.id === only)?.title ?? "" : "";
  let o = `<div class="tcpd-head"><div><p class="tcpd-crumb"><a href="${DASH}">Employer</a> <span>›</span> Analytics &amp; Reports</p><h1>Hiring Analytics</h1><p>Track the performance of your job listings and make data-driven hiring decisions.${only ? ` Showing <b>${esc(onlyTitle)}</b> · <a href="${url("analytics")}">all jobs</a>` : ""}</p></div><div class="tcpd-acts"><form method="get" action="${DASH}"><input type="hidden" name="view" value="analytics">${only ? `<input type="hidden" name="job" value="${only}">` : ""}<label class="tcpd-range">${ic("cal")}<select name="r" data-autosubmit><option value="7"${days === 7 ? " selected" : ""}>Last 7 days</option><option value="30"${days === 30 ? " selected" : ""}>Last 30 days</option><option value="90"${days === 90 ? " selected" : ""}>Last 90 days</option></select></label></form><a class="tcpd-btn w lg" href="${POST}">+ Post a New Job</a></div></div>`;
  o += '<div class="tcpd-stats">' + stat("eye", "g", d.tv.toLocaleString("en-US"), "Job Views", `Last ${days} days`, "", delta(d.tv, d.pv)) + stat("people", "r", d.ta.toLocaleString("en-US"), "Applications Received", `Last ${days} days`, "", delta(d.ta, d.pa))
    + stat("cal", "y", `${napps ? Math.round((ivs / napps) * 100) : 0}%`, "Interview Conversion", `${ivs} of ${napps} applicants`) + stat("card", "g", paidj ? `$${(spent / 100 / paidj).toFixed(2)}` : "—", "Cost per Listing", paidj ? `Across ${paidj} paid listing${paidj === 1 ? "" : "s"}` : "Packs and plans not included") + "</div>";
  o += `<div class="tcpd-g2"><section class="tcpd-card"><div class="tcpd-sh"><div><h2>Applications Over Time</h2><small class="tcpd-muted">How many people viewed and applied to your jobs.</small></div></div>${lineChart(d.labels, [{ v: d.vd, c: "#1f4a33" }, { v: d.ad, c: "#a8162f" }])}<p class="tcpd-legend"><span class="g"></span>Job Views <span class="w"></span>Applications</p></section>`;
  const names: [string, string, string][] = [["tokunbo", "Tokunbo Central", "#1f4a33"], ["search", "Search Engines", "#cfe3d4"], ["social", "Social Media", "#e2b84f"], ["direct", "Direct / Shared Links", "#a8162f"], ["other", "Other Websites", "#d6d2c8"]];
  const tot = Object.values(d.src).reduce((p, n) => p + n, 0);
  o += `<section class="tcpd-card"><div class="tcpd-sh"><div><h2>Views by Source</h2><small class="tcpd-muted">Where the people viewing your jobs came from (all time).</small></div></div><div class="tcpd-don">${donut(names.map(([k, , c]) => ({ v: d.src[k] ?? 0, c })), tot.toLocaleString("en-US"), "Total Views")}<ul>${names.map(([k, l, c]) => `<li><span style="background:${c}"></span>${esc(l)}<b>${tot ? Math.round(((d.src[k] ?? 0) / tot) * 100) : 0}%</b></li>`).join("")}</ul></div></section></div>`;
  const top = [...d.per].sort((p, r) => r.views + r.apps_p - (p.views + p.apps_p)).slice(0, 5); const mx = Math.max(1, ...top.map((r) => Math.max(r.views, r.apps_p)));
  o += `<div class="tcpd-g2"><section class="tcpd-card"><div class="tcpd-sh"><div><h2>Top Performing Jobs</h2><small class="tcpd-muted">Job views and applications in the last ${days} days.</small></div><p class="tcpd-legend"><span class="g"></span>Views <span class="w"></span>Applications</p></div>`;
  if (!top.length) o += `<div class="tcpd-empty">${ic("chart")}<p>Post a job to see how it performs.</p></div>`;
  for (const r of top) o += `<div class="tcpd-bar2"><span>${esc(r.j.title)}</span><div><i class="g" style="width:${Math.max(1, Math.round((r.views / mx) * 100))}%"></i><b>${r.views}</b></div><div><i class="w" style="width:${Math.max(1, Math.round((r.apps_p / mx) * 100))}%"></i><b>${r.apps_p}</b></div></div>`;
  o += `</section><section class="tcpd-card"><div class="tcpd-sh"><div><h2>Hiring Funnel</h2><small class="tcpd-muted">From views to hires: how candidates move through the process.</small></div></div>${funnel([["Job Views", sum("all_views")], ["Applications", napps], ["Shortlisted", sum("short")], ["Interviewed", ivs], ["Hired", sum("hired")]])}</section></div>`;
  o += `<div class="tcpd-g21"><section class="tcpd-card"><div class="tcpd-sh"><div><h2>Job Listing Performance</h2><small class="tcpd-muted">Detailed metrics for each of your job listings.</small></div><a class="tcpd-btn line sm" href="/api/jobs/report/?r=${days}">${ic("dl")}Download Report</a></div><div class="tcpd-tw"><table class="tcpd-t"><thead><tr><th>Job Title</th><th>Status</th><th>Job Views</th><th>Applications</th><th>Shortlisted</th><th>Interviewed</th><th>Hired</th><th>Cost per Listing</th><th></th></tr></thead><tbody>`;
  for (const r of d.per) { const [cls, lab] = jobState(r.j); o += `<tr><td><b>${esc(r.j.title)}</b></td><td>${pill(cls, lab)}</td><td>${r.all_views.toLocaleString("en-US")}</td><td>${r.apps}</td><td>${r.short}</td><td>${r.iv}</td><td>${r.hired}</td><td>${r.cost ? `$${(r.cost / 100).toFixed(2)}` : "—"}</td><td><a class="tcpd-btn line sm" href="${url("candidates", { job: [r.j.id] })}">View</a></td></tr>`; }
  if (!d.per.length) o += '<tr><td colspan="9" class="tcpd-muted">No published jobs yet.</td></tr>';
  o += `</tbody></table></div></section><section class="tcpd-card tcpd-tipc"><h2 class="tcpd-h2i">${ic("chart")}Get Better Results</h2><p>A few ways to attract more qualified candidates:</p><ul>${["Use a clear title and a detailed description", "Add the pay, requirements and benefits", "Reply to applicants within 48 hours", "Share your job link on WhatsApp and social media", "Keep listings active and renewed"].map((t) => `<li>${ic("check")}${t}</li>`).join("")}</ul><a class="tcpd-btn w" href="${url("jobs")}">Renew &amp; Optimize Listings ${ic("arrow")}</a></section></div>`;
  return o;
}

/* ---------- billing ---------- */
export async function vBilling(x: Ctx) {
  const [b] = (await sql`select coalesce(sum(available), 0)::int credits, bool_or(pool = 'subscription' and available > 0 and (expires_at is null or expires_at > now())) sub from job_credit_balances where employer_user_id = ${x.uid}`) as { credits: number; sub: boolean | null }[];
  const prices = (await sql`select key, price_minor from job_products where active`.catch(() => [])) as { key: string; price_minor: number }[];
  const pr = (k: string, d: number) => { const r = prices.find((p) => p.key === k); return (r ? Number(r.price_minor) / 100 : d).toFixed(2); };
  let o = '<div class="tcpd-head"><div><h1>Billing &amp; Payments</h1><p>Your job postings, plan and receipts.</p></div></div><div class="tcpd-stats">';
  o += `<div class="tcpd-stat"><span class="tcpd-si g">${ic("brief")}</span><div><b>${b?.credits ?? 0}</b><small>Job postings left</small></div></div>`;
  o += `<div class="tcpd-stat"><span class="tcpd-si y">${ic("card")}</span><div><b>${b?.sub ? "Active" : "None"}</b><small>Business plan</small></div></div></div>`;
  const buy = (label: string, cls = "line sm") => `<a class="tcpd-btn ${cls}" href="${url("billing", { pay: "unavailable" })}">${label}</a>`;
  o += '<section class="tcpd-card"><h2>Job posting options</h2><div class="tcpd-plans">';
  o += `<form method="get" action="${POST}"><b>Single Job Post</b><em>$${pr("job", 39.99)}</em><small>One job, live for 30 days</small><button class="tcpd-btn line sm" type="submit">Post a Job</button></form>`;
  o += `<div><b>3 Job Postings</b><em>$${pr("jobpack", 99.99)}</em><small>Use within 12 months</small>${buy("Buy")}</div>`;
  o += `<div class="pop"><b>10 Job Postings</b><em>$${pr("jobpack10", 199.99)}</em><small>Use within 12 months · best value</small>${buy("Buy", "w sm")}</div>`;
  o += `<div><b>Business plan</b><em>$${pr("hire_monthly", 49.99)}/mo</em><small>Up to 20 job postings a month</small>${buy("Subscribe")}</div></div></section>`;
  const pays = (await sql`select product_type, amount_minor, paid_at, created_at from payments where user_id = ${x.uid} order by coalesce(paid_at, created_at) desc limit 30`.catch(() => [])) as { product_type: string; amount_minor: number; paid_at: string | null; created_at: string }[];
  o += '<section class="tcpd-card"><h2>Payment history</h2>';
  if (!pays.length) o += '<p class="tcpd-muted">No payments yet. Stripe emails you a receipt for every payment.</p>';
  else {
    const lab: Record<string, string> = { job: "Job post", job_renew: "Job renewal", job_pack: "3 Job Postings", job_pack10: "10 Job Postings", hire_monthly: "Business plan", job_growth: "Growth plan", featured_job: "Featured job", search_pass: "Candidate search pass" };
    o += '<div class="tcpd-tw"><table class="tcpd-t"><thead><tr><th>Date</th><th>Item</th><th>Amount</th></tr></thead><tbody>';
    for (const p of pays) o += `<tr><td>${esc(fdate(p.paid_at ?? p.created_at))}</td><td>${esc(lab[p.product_type] ?? p.product_type.replace(/_/g, " "))}</td><td>$${(Number(p.amount_minor) / 100).toFixed(2)}</td></tr>`;
    o += "</tbody></table></div>";
  }
  return o + "</section>";
}

export { employerApps };
export const myAppsUrl = (app?: number) => (app ? `${MYAPPS}?app=${app}#tcmy-${app}` : MYAPPS);
