import "server-only";
import { betterAuth } from "better-auth";
import { nextCookies } from "better-auth/next-js";
import { hashPassword, verifyPassword } from "better-auth/crypto";
import { Pool } from "pg";
import { isWpHash, verifyWpPassword } from "@/lib/wp-password";
import { sendAccountMail, siteOrigin } from "@/lib/mail";
import { APPLE_BUNDLE_ID, APPLE_SERVICE_ID, appleClientSecret } from "@/lib/apple";

// Member sign-in, the same library JectStack uses. Accounts were copied from WordPress (db/041_import_users.sql)
// with their WordPress password hashes, so members sign in with the password they already have.
const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 3 });

// "Continue with Google / Apple". Google appears once GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET are set in Vercel.
// Apple is always on for the iPhone app (it signs in with an Apple identity token checked against the app's bundle id);
// the website's Apple button also needs APPLE_SERVICE_ID and APPLE_PRIVATE_KEY.
export const googleReady = () => !!(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);
export const appleWebReady = () => !!(APPLE_SERVICE_ID && appleClientSecret(APPLE_SERVICE_ID));

const socialProviders = {
  ...(googleReady() ? { google: { clientId: process.env.GOOGLE_CLIENT_ID!, clientSecret: process.env.GOOGLE_CLIENT_SECRET!, prompt: "select_account" as const } } : {}),
  apple: {
    clientId: APPLE_SERVICE_ID || APPLE_BUNDLE_ID,
    clientSecret: APPLE_SERVICE_ID ? appleClientSecret(APPLE_SERVICE_ID) : "",
    appBundleIdentifier: APPLE_BUNDLE_ID,
    audience: [APPLE_BUNDLE_ID, APPLE_SERVICE_ID].filter(Boolean),
  },
};

/** A public username for members who join with Google or Apple (made from their name, never their email address). */
async function freeUsername(name: string) {
  const fromName = name.normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/[^A-Za-z0-9]/g, "").toLowerCase();
  let base = (fromName.includes("@") || fromName.length < 3 ? "" : fromName).slice(0, 24);
  if (!base) base = "member";
  for (let i = 1; i < 200; i++) {
    const u = i === 1 && base !== "member" ? base : `${base}${i === 1 ? Math.floor(100 + Math.random() * 900) : i}`;
    const r = await pool.query(`select 1 from "user" where lower(username) = lower($1)`, [u]);
    if (!r.rowCount) return u;
  }
  return `member${Date.now().toString(36)}`;
}

export const auth = betterAuth({
  database: pool,
  secret: process.env.BETTER_AUTH_SECRET,
  baseURL: process.env.BETTER_AUTH_URL,
  trustedOrigins: ["https://tokunbocentral.com", "https://www.tokunbocentral.com", "https://tokunbo-central.vercel.app", "https://tokunbo-central-myllenn.vercel.app", "https://appleid.apple.com"],
  socialProviders,
  // A member who already has an account (same email) is signed in to it when they use Google or Apple.
  account: { accountLinking: { enabled: true, trustedProviders: ["google", "apple"] } },
  emailAndPassword: {
    enabled: true,
    // The public /api/auth/sign-up endpoint stays off: /sign-up/ creates accounts itself (src/app/sign-up/actions.ts)
    // so every new member answers the place-of-origin question first.
    disableSignUp: true,
    requireEmailVerification: true,
    minPasswordLength: 8,
    resetPasswordTokenExpiresIn: 60 * 60,
    // Links point at our own pages (not /api/auth/...) so they survive trailing-slash redirects.
    sendResetPassword: async ({ user, token }) => {
      await sendAccountMail(user.email, "Reset your Tokunbo Central password",
        `Hi ${(user as { username?: string }).username || user.name},\n\nSomeone (hopefully you) asked to reset the password for your Tokunbo Central account. Click below to choose a new one:\n\n${siteOrigin()}/reset-password/?token=${token}\n\nThis link works for 1 hour. If you didn't ask for this, you can ignore this email and your password stays the same.`);
    },
    password: {
      hash: hashPassword,
      verify: async ({ hash, password }) => (isWpHash(hash) ? verifyWpPassword(password, hash) : verifyPassword({ hash, password })),
    },
  },
  emailVerification: {
    expiresIn: 60 * 60 * 24,
    autoSignInAfterVerification: true,
    // An invited member confirming their email earns their inviter the invite reward.
    afterEmailVerification: async (user) => {
      try { await (await import("@/lib/rewards/engine")).qualifyReferral(user.id); } catch { /* tables missing */ }
    },
    sendVerificationEmail: async ({ user, token }) => {
      await sendAccountMail(user.email, "Confirm your Tokunbo Central account",
        `Hi ${(user as { username?: string }).username || user.name},\n\nThanks for joining Tokunbo Central. Click below to confirm your email address. Your account is ready as soon as you do.\n\n${siteOrigin()}/confirm-email/?token=${token}\n\nThis link works for 24 hours. If you did not create an account, you can ignore this email.`);
    },
  },
  user: {
    // Email changes from the profile settings window: the current address approves the change first.
    changeEmail: {
      enabled: true,
      sendChangeEmailVerification: async ({ user, newEmail, token }) => {
        await sendAccountMail(user.email, "Approve your new Tokunbo Central email address",
          `Hi ${(user as { username?: string }).username || user.name},\n\nSomeone (hopefully you) asked to change the email address on your Tokunbo Central account to ${newEmail}. Open this link in the browser where you're signed in to approve it:\n\n${siteOrigin()}/confirm-email/?token=${token}\n\nWe'll then send a confirmation link to the new address. If you didn't ask for this, ignore this email and nothing changes. You may also want to change your password.`);
      },
    },
    additionalFields: {
      username: { type: "string", required: false, input: false },
      role: { type: "string", required: false, defaultValue: "subscriber", input: false },
      wpUserId: { type: "number", required: false, input: false },
    },
  },
  session: { expiresIn: 60 * 60 * 24 * 30, updateAge: 60 * 60 * 24 },
  rateLimit: { enabled: true, window: 60, max: 30, customRules: { "/sign-in/email": { window: 60, max: 5 } } },
  advanced: { cookiePrefix: "tc" },
  databaseHooks: {
    user: {
      create: {
        // Google and Apple sign-ups arrive without a username; give them one. Apple may share no name at all.
        before: async (user) => {
          const u = user as typeof user & { username?: string | null };
          if (u.username) return;
          const name = !u.name || u.name.includes("@") || /^undefined undefined$/.test(u.name) ? "" : u.name;
          const username = await freeUsername(name);
          return { data: { ...u, name: name || username, username, role: "subscriber" } };
        },
        // Welcome note in the new member's notification centre. Fails quietly if the table doesn't exist yet.
        after: async (user, ctx) => {
          // Invite link (?ref=) remembered in a cookie by the middleware.
          try {
            const ck = ctx?.headers?.get("cookie") ?? ctx?.request?.headers.get("cookie") ?? "";
            const code = /(?:^|;\s*)tc_ref=([a-z0-9-]{1,60})/.exec(ck)?.[1];
            if (code) await (await import("@/lib/rewards/engine")).recordReferral(user.id, code);
          } catch { /* referrals table missing */ }
          try {
            await pool.query(`insert into notifications (user_id, type, title, body, url) values ($1, 'account', 'Welcome to Tokunbo Central!', $2, '/people/')`,
              [user.id, "Finish your profile, find people to connect with, join the conversation in Community and be counted in iCount."]);
          } catch { /* notifications table missing */ }
          // Public profile address (/participant/{slug}/), made from the display name, never the email.
          try {
            const base = (user.name || "member").normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 50) || "member";
            for (let i = 1; i < 60; i++) {
              const slug = i === 1 ? base : `${base}-${i}`;
              const r = await pool.query(`insert into member_profiles (user_id, slug) values ($1, $2) on conflict do nothing`, [user.id, slug]);
              if (r.rowCount) break;
              const has = await pool.query(`select 1 from member_profiles where user_id = $1`, [user.id]);
              if (has.rowCount) break;
            }
          } catch { /* member_profiles table missing */ }
        },
      },
    },
    session: {
      create: {
        // A member suspended in the admin portal can't start a new session. Fails open if the table doesn't exist yet.
        before: async (session) => {
          try {
            const r = await pool.query(`select 1 from admin_member_restrictions where user_id = $1 and scope = 'account'
              and lifted_at is null and starts_at <= now() and (ends_at is null or ends_at > now()) limit 1`, [session.userId]);
            if (r.rowCount) return false;
          } catch {
            // admin_member_restrictions missing (migration not run yet): allow sign-in.
          }
        },
      },
    },
  },
  plugins: [nextCookies()],
});

/** WordPress lets members sign in with their username as well as their email. */
export async function emailForLogin(login: string) {
  if (login.includes("@")) return login.trim().toLowerCase();
  const r = await pool.query<{ email: string }>(`select email from "user" where lower(username) = lower($1) limit 1`, [login.trim()]);
  return r.rows[0]?.email ?? null;
}

export { pool as authPool };
