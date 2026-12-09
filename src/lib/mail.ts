import "server-only";

/**
 * Account emails (confirm your email, reset your password). Uses the same switch as the admin outbox:
 * RESEND_API_KEY + ADMIN_EMAIL_FROM + ADMIN_EMAIL_SENDING=on, so a preview can't email real people by accident.
 * Never logs the address or the link.
 */
export function accountMailReady() {
  return Boolean(process.env.RESEND_API_KEY && process.env.ADMIN_EMAIL_FROM && process.env.ADMIN_EMAIL_SENDING === "on");
}

export function siteOrigin() {
  try { return new URL(process.env.BETTER_AUTH_URL || "https://tokunbocentral.com").origin; } catch { return "https://tokunbocentral.com"; }
}

const FOOTER = "\n\nTokunbo Central\nAfrican roots. Global living.\nQuestions? Reply to this email or write to info@tokunbocentral.com.";

export async function sendAccountMail(to: string, subject: string, text: string, replyTo = "info@tokunbocentral.com", html?: string): Promise<boolean> {
  // Site emails to a member also show in their notification centre (sign-in, password and similar emails are skipped).
  await import("@/lib/notify").then((n) => n.notifyFromEmail(to, subject, text)).catch(() => {});
  if (!accountMailReady()) return false;
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: process.env.ADMIN_EMAIL_FROM, to: [to], reply_to: replyTo, subject, text: text + FOOTER, ...(html ? { html } : {}) }),
    });
    if (!res.ok) console.error("account mail failed", res.status);
    return res.ok;
  } catch {
    console.error("account mail failed: network");
    return false;
  }
}
