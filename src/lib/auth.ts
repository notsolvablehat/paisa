import "server-only";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { bearer } from "better-auth/plugins";
import { db, schema } from "@/db";
import { sendPasswordReset } from "@/server/email";
import { provisionNewUser } from "@/server/provision";
import { APP_ORIGIN } from "@/lib/site";

export const auth = betterAuth({
  database: drizzleAdapter(db, {
    provider: "pg",
    schema: { user: schema.user, session: schema.session, account: schema.account, verification: schema.verification },
  }),
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 10,
    maxPasswordLength: 128,
    disableSignUp: process.env.DISABLE_SIGNUP === "true",
    // Forgot password: an emailed link to /reset-password (valid 1 hour); a reset signs out every device.
    sendResetPassword: async ({ user, url }) => {
      await sendPasswordReset(user.email, user.name, url);
    },
    resetPasswordTokenExpiresIn: 60 * 60,
    revokeSessionsOnPasswordReset: true,
  },
  // Deleting an account needs its password; every row of the person's data cascades with it (db/schema.ts).
  user: { deleteUser: { enabled: true } },
  session: {
    expiresIn: 60 * 60 * 24 * 14, // 14 days
    updateAge: 60 * 60 * 24, // refresh daily
  },
  rateLimit: { enabled: true, window: 60, max: 30 },
  advanced: { useSecureCookies: process.env.NODE_ENV === "production" },
  databaseHooks: {
    user: {
      create: {
        after: async (u) => {
          await provisionNewUser(u.id);
        },
      },
    },
  },
  // The Android app runs from https://localhost and signs in with a bearer token instead of cookies.
  trustedOrigins: [APP_ORIGIN],
  plugins: [bearer(), nextCookies()], // nextCookies must stay last
});

export type Session = typeof auth.$Infer.Session;
