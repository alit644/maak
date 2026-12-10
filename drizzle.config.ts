import { config } from "dotenv";
import { defineConfig } from "drizzle-kit";

// Load Next.js .env.local first, then .env (without overriding CI env vars)
config({ path: ".env.local" });
config();

export default defineConfig({
  out: "./db/migrations",
  schema: "./db/schema.ts",
  dialect: "postgresql",
  dbCredentials: {
    url:
      process.env.DATABASE_URL ??
      "postgresql://postgres:postgres@localhost:5432/maak_dev",
  },
  strict: true,
  verbose: true,
});
