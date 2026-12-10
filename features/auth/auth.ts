import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { getDb } from "@/db";
import { accounts, sessions, users, verifications } from "@/db/schema";
import { getAuthSecret, getAuthUrl } from "@/lib/env";

function createAuthInstance() {
  const baseURL = getAuthUrl();

  return betterAuth({
    secret: getAuthSecret(),
    baseURL,
    trustedOrigins: [baseURL],
    database: drizzleAdapter(getDb(), {
      provider: "pg",
      usePlural: true,
      schema: {
        users,
        sessions,
        accounts,
        verifications,
      },
    }),
    emailAndPassword: {
      enabled: true,
      minPasswordLength: 8,
      maxPasswordLength: 128,
      autoSignIn: true,
    },
    user: {
      additionalFields: {
        role: {
          type: "string",
          required: false,
          defaultValue: "caregiver",
          input: false,
        },
      },
    },
    session: {
      expiresIn: 60 * 60 * 24 * 14, // 14 days
      updateAge: 60 * 60 * 24, // refresh daily
    },
    rateLimit: {
      enabled: true,
      window: 60,
      max: 20,
    },
    advanced: {
      useSecureCookies: process.env.NODE_ENV === "production",
    },
    plugins: [nextCookies()],
  });
}

type AuthInstance = ReturnType<typeof createAuthInstance>;

const globalForAuth = globalThis as unknown as {
  maakAuth?: AuthInstance;
};

export function getAuth(): AuthInstance {
  if (!globalForAuth.maakAuth) {
    globalForAuth.maakAuth = createAuthInstance();
  }
  return globalForAuth.maakAuth;
}

export function resetAuthInstanceForTest(): void {
  globalForAuth.maakAuth = undefined;
}
