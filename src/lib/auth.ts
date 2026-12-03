import "server-only";
import { betterAuth } from "better-auth";
import { nextCookies } from "better-auth/next-js";
import { hashPassword, verifyPassword } from "better-auth/crypto";
import { Pool } from "pg";
import { isWpHash, verifyWpPassword } from "@/lib/wp-password";

// Member sign-in, the same library JectStack uses. Accounts were copied from WordPress (db/041_import_users.sql)
// with their WordPress password hashes, so members sign in with the password they already have.
const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 3 });

export const auth = betterAuth({
  database: pool,
  secret: process.env.BETTER_AUTH_SECRET,
  baseURL: process.env.BETTER_AUTH_URL,
  trustedOrigins: ["https://tokunbocentral.com", "https://tokunbo-central.vercel.app", "https://tokunbo-central-myllenn.vercel.app"],
  emailAndPassword: {
    enabled: true,
    // New accounts are still created on WordPress until sign-up moves over.
    disableSignUp: true,
    password: {
      hash: hashPassword,
      verify: async ({ hash, password }) => (isWpHash(hash) ? verifyWpPassword(password, hash) : verifyPassword({ hash, password })),
    },
  },
  user: {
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
