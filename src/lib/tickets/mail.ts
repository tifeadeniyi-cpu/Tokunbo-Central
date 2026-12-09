import "server-only";
import { sql } from "@/lib/db";
import { sendAccountMail, siteOrigin } from "@/lib/mail";
import { esc, info, loadEvent, money, orderUrl, shortCode, strip } from "@/lib/tickets/core";

/* The ticket email, calendar links and .ics file from WordPress snippet 185 "TC: Tickets design v2" (tctv_mail,
   tctv_cal_links, tctv_share_links, tctv_ics). Same layout and colours. */

const gstamp = (ms: number) => new Date(ms).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
type I = ReturnType<typeof info>;

export function calLinks(i: I, oid: number, key: string) {
  const loc = [i.venue, i.addr].filter(Boolean).join(", ") || i.short;
  const det = `Your tickets: ${orderUrl(oid, key)}`;
  return {
    google: `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(i.title)}&dates=${gstamp(i.s)}/${gstamp(i.e)}&location=${encodeURIComponent(loc)}&details=${encodeURIComponent(det)}`,
    apple: `${siteOrigin()}/api/tickets/ics/?o=${oid}&k=${key}`,
    outlook: `https://outlook.live.com/calendar/0/deeplink/compose?path=%2Fcalendar%2Faction%2Fcompose&rru=addevent&subject=${encodeURIComponent(i.title)}&startdt=${encodeURIComponent(new Date(i.s).toISOString().replace(/\.\d{3}/, ""))}&enddt=${encodeURIComponent(new Date(i.e).toISOString().replace(/\.\d{3}/, ""))}&location=${encodeURIComponent(loc)}&body=${encodeURIComponent(det)}`,
  };
}
export function shareLinks(i: I) {
  const u = siteOrigin() + i.url, t = `Join me at ${i.title} on ${i.date}`;
  return {
    whatsapp: `https://wa.me/?text=${encodeURIComponent(`${t} ${u}`)}`, facebook: `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(u)}`,
    x: `https://twitter.com/intent/tweet?text=${encodeURIComponent(t)}&url=${encodeURIComponent(u)}`, email: `mailto:?subject=${encodeURIComponent(i.title)}&body=${encodeURIComponent(`${t}\n\n${u}`)}`,
  };
}

export async function ics(oid: number, key: string) {
  const [o] = (await sql`select event_wp_id::int wp from ticket_orders where id = ${oid} and access_key = ${key}`) as { wp: number }[];
  if (!o) return null;
  const e = await loadEvent(o.wp);
  if (!e) return null;
  const i = info(e);
  const loc = [i.venue, i.addr].filter(Boolean).join(", ") || i.short;
  const x = (s: string) => s.replace(/[\r]/g, "").replace(/\n/g, "\\n").replace(/([,;\\])/g, "\\$1");
  return `BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//Tokunbo Central//Tickets//EN\r\nCALSCALE:GREGORIAN\r\nMETHOD:PUBLISH\r\nBEGIN:VEVENT\r\nUID:tc-${oid}@tokunbocentral.com\r\nDTSTAMP:${gstamp(Date.now())}\r\nDTSTART:${gstamp(i.s)}\r\nDTEND:${gstamp(i.e)}\r\nSUMMARY:${x(i.title)}\r\nLOCATION:${x(loc)}\r\nDESCRIPTION:${x(`Your tickets: ${orderUrl(oid, key)}`)}\r\nURL:${x(siteOrigin() + i.url)}\r\nBEGIN:VALARM\r\nTRIGGER:-PT3H\r\nACTION:DISPLAY\r\nDESCRIPTION:${x(i.title)}\r\nEND:VALARM\r\nEND:VEVENT\r\nEND:VCALENDAR\r\n`;
}

export async function ticketEmail(oid: number): Promise<boolean> {
  const [o] = (await sql`select o.event_wp_id::int wp, o.buyer_email, o.buyer_name, o.subtotal_minor, o.buyer_fee_minor, o.total_minor, o.currency, o.access_key from ticket_orders o where o.id = ${oid}`) as
    { wp: number; buyer_email: string; buyer_name: string; subtotal_minor: number; buyer_fee_minor: number; total_minor: number; currency: string; access_key: string }[];
  if (!o?.buyer_email) return false;
  const e = (await loadEvent(o.wp))!;
  const i = info(e);
  const free = o.subtotal_minor === 0;
  const tix = (await sql`select k.credential, k.holder_name, t.name type_name from tickets k join ticket_types t on t.id = k.ticket_type_id where k.order_id = ${oid} and k.status = 'valid' order by k.ticket_type_id, k.seq`) as { credential: string; holder_name: string; type_name: string }[];
  const G = "#15301f", Gd = "#0f2417", Bu = "#7a1a31", Go = "#c9b46b", Cr = "#f8f4ec", Ln = "#e8e0cf", Tx = "#2a332c", Mu = "#6b736d";
  const serif = "'Playfair Display',Georgia,'Times New Roman',serif", sans = "'Helvetica Neue',Helvetica,Arial,sans-serif";
  const cl = calLinks(i, oid, o.access_key), sh = shareLinks(i), url = orderUrl(oid, o.access_key), origin = siteOrigin();
  const row = (label: string, val: string, sub = "") => `<td valign="top" style="padding:0 10px 16px 0;width:50%"><p style="margin:0;font:13px ${sans};color:${Mu}">${esc(label)}</p><p style="margin:2px 0 0;font:600 15px ${sans};color:${Tx}">${esc(val)}</p>${sub ? `<p style="margin:2px 0 0;font:13px ${sans};color:${Mu}">${esc(sub)}</p>` : ""}</td>`;
  const btn = (href: string, label: string, bg: string, fg: string, bd = "") => `<a href="${esc(href)}" style="display:inline-block;margin:4px;padding:10px 16px;border-radius:8px;background:${bg};color:${fg};border:1px solid ${bd || bg};font:600 14px ${sans};text-decoration:none">${esc(label)}</a>`;
  let h = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Your tickets</title><link href="https://fonts.googleapis.com/css2?family=Playfair+Display:wght@700&family=Great+Vibes&display=swap" rel="stylesheet"><style>@media (max-width:620px){.c2{display:block!important;width:100%!important;box-sizing:border-box}.pad{padding-left:18px!important;padding-right:18px!important}.hero h1{font-size:34px!important}}</style></head>`;
  h += `<body style="margin:0;background:${Cr}"><div style="display:none;max-height:0;overflow:hidden">${esc(`${free ? "You're registered for " : "Your tickets for "}${i.title} · ${i.date}`)}</div><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${Cr}"><tr><td align="center" style="padding:16px 8px 28px"><table role="presentation" width="640" cellpadding="0" cellspacing="0" style="width:100%;max-width:640px">`;
  h += `<tr><td style="padding:6px 14px 14px"><table role="presentation" width="100%"><tr><td><a href="${origin}/"><img src="${origin}/wp-content/uploads/2026/12/tokunbo-central-logo-2026-12.png" width="170" alt="Tokunbo Central" style="display:block;border:0;width:170px;height:auto"></a></td><td align="right" style="font:600 11px ${sans};letter-spacing:.22em;color:${G}">A MORE CONNECTED<br>AFRICAN DIASPORA</td></tr></table></td></tr>`;
  const img = i.img ? (i.img.startsWith("http") ? i.img : origin + i.img) : "";
  const bg = img ? `background:${G} url(${esc(img)}) center/cover no-repeat;` : `background:${G};`;
  h += `<tr><td class="hero" style="${bg}border-radius:16px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:linear-gradient(90deg,rgba(15,36,23,.96) 0%,rgba(15,36,23,.85) 55%,rgba(15,36,23,.35) 100%);border-radius:16px"><tr><td class="pad" style="padding:34px 34px 30px"><p style="margin:0 0 10px;font:600 11px ${sans};letter-spacing:.22em;color:#e9e3d2">MUSIC &bull; PEOPLE &bull; CULTURE &bull; COMMUNITY</p><h1 style="margin:0;font:700 44px/1.05 ${serif};color:#fff">You&rsquo;re<br><span style="color:${Go}">${free ? "Registered!" : "Confirmed!"}</span></h1><p style="margin:14px 0 0;font:17px/1.45 ${serif};color:#fff;max-width:380px">Your ticket is ready. We can&rsquo;t wait to see you at ${esc(i.title)}.</p><p style="margin:16px 0 0;width:60px;height:2px;background:${Bu};font-size:0;line-height:0">&nbsp;</p></td></tr></table></td></tr><tr><td height="14"></td></tr>`;
  tix.forEach((t, n) => {
    const code = shortCode(t.credential);
    h += `<tr><td style="background:#fff;border:1px solid ${Ln};border-radius:14px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td class="c2 pad" valign="top" style="padding:24px 22px 8px 26px;width:60%"><p style="margin:0;font:700 11px ${sans};letter-spacing:.14em;color:#6f6a2d">EVENT CONFIRMATION</p><h2 style="margin:6px 0 16px;font:700 26px/1.2 ${serif};color:#111">${esc(i.title)}</h2><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>${row("Date", i.date)}${row("Time", i.time + (i.tz ? ` (${i.tz})` : ""))}</tr><tr>${row("Location", i.online ? "Online event" : i.venue, i.online ? "" : i.addr)}${row("Ticket Type", t.type_name)}</tr><tr>${row("Attendee Name", t.holder_name)}${row("Order / Reference No.", `TC-${oid}-${n + 1}`)}</tr></table></td>`
      + `<td class="c2" valign="top" style="padding:18px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f3efe4;border-radius:12px"><tr><td align="center" style="padding:16px 14px"><p style="margin:0 0 10px;font:700 11px ${sans};letter-spacing:.18em;color:${Tx}">YOUR EVENT TICKET</p><img src="https://api.qrserver.com/v1/create-qr-code/?size=360x360&margin=10&data=${encodeURIComponent(`TC-${code}`)}" width="170" height="170" alt="Ticket QR code ${esc(code)}" style="display:block;border:0;background:#fff;border-radius:10px;padding:8px"><p style="margin:10px 0 4px;font:700 18px 'Courier New',monospace;letter-spacing:.12em;color:#111">${esc(code)}</p><p style="margin:0;font:12px/1.45 ${sans};color:${Mu}">This QR code will be scanned at check-in. Keep it handy on your phone or a printout.</p></td></tr></table></td></tr></table></td></tr><tr><td height="12"></td></tr>`;
  });
  h += `<tr><td style="background:#ecebdd;border-radius:12px;padding:14px 16px" align="center"><p style="margin:0 0 6px;font:700 16px ${serif};color:#111">Add to Calendar</p>${btn(cl.google, "Google Calendar", "#fff", Tx, Ln)}${btn(cl.apple, "Apple Calendar", "#fff", Tx, Ln)}${btn(cl.outlook, "Outlook Calendar", "#fff", Tx, Ln)}</td></tr><tr><td height="10"></td></tr>`;
  h += `<tr><td style="background:#f3e3e3;border-radius:12px;padding:14px 16px" align="center"><p style="margin:0 0 6px;font:700 16px ${serif};color:${Bu}">Share this event <span style="font:13px ${sans};color:${Mu}">&nbsp;Bring your people!</span></p>${btn(sh.whatsapp, "WhatsApp", "#1f9d55", "#fff")}${btn(sh.facebook, "Facebook", "#1877f2", "#fff")}${btn(sh.x, "X", "#000", "#fff")}${btn(sh.email, "Email", Bu, "#fff")}</td></tr><tr><td height="10"></td></tr>`;
  const tip = (t: string, d: string) => `<td class="c2" valign="top" style="padding:6px 10px;width:33%"><p style="margin:0;font:700 14px ${sans};color:${Tx}">${esc(t)}</p><p style="margin:3px 0 0;font:13px/1.45 ${sans};color:${Mu}">${d}</p></td>`;
  h += `<tr><td style="background:#fff;border:1px solid ${Ln};border-radius:12px;padding:16px 12px"><p style="margin:0 10px 8px;font:700 17px ${serif};color:#111">Helpful Event Details</p><table role="presentation" width="100%"><tr>${tip("What to bring", i.online ? "A good connection. Your join link is on your ticket page." : "Your ticket (QR code) and a valid ID if the event has age limits.")}${tip(i.online ? "Join early" : "Arrive early", i.online ? "Log in a few minutes before the start." : "Arriving 30 minutes early helps check-in go smoothly.")}${tip("Stay updated", `The organiser will email you any changes.${i.contact ? ` Questions? <a href="mailto:${esc(i.contact)}" style="color:${Bu}">Email the organiser</a>.` : ""}`)}</tr></table></td></tr><tr><td height="16"></td></tr>`;
  h += `<tr><td align="center">${btn(origin + i.url, "View Event Details →", "#2f3d23", "#fff")}${btn(url, "Manage Booking", "#fff", "#111", "#111")}</td></tr>`;
  if (!free) h += `<tr><td align="center" style="padding:10px 20px 0;font:12px ${sans};color:${Mu}">Order #${oid} · Paid ${esc(money(o.total_minor, o.currency))} (tickets ${esc(money(o.subtotal_minor, o.currency))} + service fee ${esc(money(o.buyer_fee_minor, o.currency))})</td></tr>`;
  h += `<tr><td height="18"></td></tr><tr><td style="background:${Gd};border-radius:14px;padding:22px 26px"><table role="presentation" width="100%"><tr><td class="c2" valign="top" style="font:700 17px ${serif};color:#f4efe2;padding-bottom:10px">Tokunbo Central<br><span style="font:11px ${sans};letter-spacing:.2em;color:#cfc7b3">PEOPLE &bull; CULTURE &bull; OPPORTUNITY</span></td><td class="c2" valign="top" style="font:13px/1.6 ${sans};color:#e3dccb;padding-bottom:10px"><b style="color:#fff">Need help?</b><br>Questions about your booking? <a href="mailto:info@tokunbocentral.com" style="color:${Go}">info@tokunbocentral.com</a></td></tr></table></td></tr>`;
  h += `</table></td></tr></table></body></html>`;
  const lines = tix.map((t) => `${t.type_name}: ${t.holder_name} (code ${shortCode(t.credential)})`).join("\n");
  const text = `Hi ${o.buyer_name},\n\n${free ? "You're registered for" : "Thank you for your order. Here are your tickets for"} ${i.title}.\n\nWhen: ${i.date} · ${i.time}\nWhere: ${i.online ? "Online event" : [i.venue, i.addr].filter(Boolean).join(", ")}\n\n${lines}${free ? "" : `\nService fee: ${money(o.buyer_fee_minor, o.currency)}\nTotal paid: ${money(o.total_minor, o.currency)}`}\n\nView your tickets and QR codes (show them at the door): ${url}\n\nOrder #${oid}`;
  return sendAccountMail(o.buyer_email, `${free ? "You're registered: " : "Your tickets: "}${strip(i.title)}`, text, "info@tokunbocentral.com", h);
}
