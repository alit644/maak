import { z } from "zod";

const urlSchema = z.string().url();

export function getAuthSecret(): string {
  const secret = process.env.BETTER_AUTH_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error(
      "BETTER_AUTH_SECRET must be set and at least 32 characters long.",
    );
  }
  return secret;
}

export function getAuthUrl(): string {
  const raw =
    process.env.BETTER_AUTH_URL ??
    process.env.NEXT_PUBLIC_APP_URL ??
    "http://localhost:3000";
  const parsed = urlSchema.safeParse(raw);
  if (!parsed.success) {
    throw new Error("BETTER_AUTH_URL must be a valid URL.");
  }
  return parsed.data.replace(/\/+$/, "");
}

export function getAppUrl(): string {
  const raw =
    process.env.NEXT_PUBLIC_APP_URL ??
    process.env.BETTER_AUTH_URL ??
    "http://localhost:3000";
  const parsed = urlSchema.safeParse(raw);
  if (!parsed.success) {
    throw new Error("NEXT_PUBLIC_APP_URL must be a valid URL.");
  }
  return parsed.data.replace(/\/+$/, "");
}
