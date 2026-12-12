import { config } from "dotenv";
import { eq, like } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { POST as registerPost } from "@/app/api/auth/register/route";
import { POST as createMealRoute } from "@/app/api/meals/route";
import { POST as createPassPost } from "@/app/api/patient-pass/create/route";
import { POST as redeemPassPost } from "@/app/api/patient-pass/redeem/route";
import { DELETE as deleteReadingRoute } from "@/app/api/readings/[id]/route";
import {
  GET as getReadingsRoute,
  POST as createReadingRoute,
} from "@/app/api/readings/route";
import { closeDb, getDb } from "@/db";
import { foods, users } from "@/db/schema";
import { LEVANTINE_FOODS_SEED } from "@/db/seed/levantine-foods-data";
import { seedLevantineFoods } from "@/db/seed/levantine-foods";
import { resetAuthInstanceForTest } from "@/features/auth/auth";
import { resetRateLimitStoreForTest } from "@/features/auth/rate-limit";
import { getFoodBySlug } from "@/features/foods/search";
import type { MealLogDto } from "@/features/meal-logs/types";
import type {
  HealthReadingDto,
  ReadingSafetyGuidance,
} from "@/features/readings/types";

config({ path: ".env.local" });
config();

function extractCookieHeaderFromResponse(response: Response): string {
  const headersWithGetSetCookie = response.headers as Headers & {
    getSetCookie?: () => string[];
  };
  const setCookies =
    typeof headersWithGetSetCookie.getSetCookie === "function"
      ? headersWithGetSetCookie.getSetCookie()
      : response.headers.get("set-cookie")
        ? [response.headers.get("set-cookie")!]
        : [];

  return setCookies
    .map((entry) => entry.split(";")[0]?.trim())
    .filter(Boolean)
    .join("; ");
}

const hasDatabase = Boolean(process.env.DATABASE_URL);

describe.skipIf(!hasDatabase)(
  "F6 Integration — Health Readings API, Meal Auto-Linking & IDOR Guard",
  () => {
    const runId = `f6_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const emailA = `${runId}_a@maak.test`;
    const emailB = `${runId}_b@maak.test`;
    const password = "MaakTestPassword!2026";

    let caregiverACookie = "";
    let caregiverBCookie = "";
    let patientACookie = "";

    beforeAll(async () => {
      process.env.BETTER_AUTH_SECRET ??=
        "test-secret-key-with-at-least-thirty-two-characters";
      process.env.BETTER_AUTH_URL ??= "http://localhost:3000";
      process.env.NEXT_PUBLIC_APP_URL ??= "http://localhost:3000";
      resetAuthInstanceForTest();
      resetRateLimitStoreForTest();

      const db = getDb();
      const existingStandard = await db
        .select({ id: foods.id })
        .from(foods)
        .where(eq(foods.isCustom, false));

      if (existingStandard.length < LEVANTINE_FOODS_SEED.length) {
        await seedLevantineFoods(db);
      }

      const regA = await registerPost(
        new Request("http://localhost:3000/api/auth/register", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: "علي",
            email: emailA,
            password,
            patientDisplayName: "الوالدة",
            disclaimerAccepted: true,
          }),
        }),
      );
      caregiverACookie = extractCookieHeaderFromResponse(regA);

      const regB = await registerPost(
        new Request("http://localhost:3000/api/auth/register", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: "سارة",
            email: emailB,
            password,
            patientDisplayName: "والد سارة",
            disclaimerAccepted: true,
          }),
        }),
      );
      caregiverBCookie = extractCookieHeaderFromResponse(regB);

      const passRes = await createPassPost(
        new Request("http://localhost:3000/api/patient-pass/create", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            cookie: caregiverACookie,
          },
          body: JSON.stringify({ deviceLabel: "Redmi Note 15 Pro" }),
        }),
      );
      const { pairingCode } = (await passRes.json()) as { pairingCode: string };

      const redeemRes = await redeemPassPost(
        new Request("http://localhost:3000/api/patient-pass/redeem", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-forwarded-for": "198.51.100.106",
          },
          body: JSON.stringify({ pairingCode }),
        }),
      );
      patientACookie = extractCookieHeaderFromResponse(redeemRes);
    });

    afterAll(async () => {
      try {
        const db = getDb();
        await db.delete(users).where(like(users.email, `${runId}%@maak.test`));
      } finally {
        resetRateLimitStoreForTest();
        resetAuthInstanceForTest();
        await closeDb();
      }
    });

    it("rejects unauthenticated requests (401) and out-of-range readings (400)", async () => {
      const unauth = await getReadingsRoute(
        new Request("http://localhost:3000/api/readings"),
      );
      expect(unauth.status).toBe(401);

      const badGlucose = await createReadingRoute(
        new Request("http://localhost:3000/api/readings", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            cookie: patientACookie,
          },
          body: JSON.stringify({
            readingType: "glucose",
            glucoseMgDl: 1200,
            glucoseContext: "random",
          }),
        }),
      );
      expect(badGlucose.status).toBe(400);
    });

    it("auto-links post_meal_2h glucose reading to latest meal, flags critical alerts, and enforces IDOR", async () => {
      const db = getDb();
      const mujaddara = await getFoodBySlug(db, { slug: "mujaddara-bulgur" });
      expect(mujaddara).not.toBeNull();

      // 1. Log a meal for Patient A
      const mealRes = await createMealRoute(
        new Request("http://localhost:3000/api/meals", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            cookie: patientACookie,
          },
          body: JSON.stringify({
            mealType: "lunch",
            items: [
              {
                foodId: mujaddara!.id,
                portionId: mujaddara!.portions[0]!.id,
                quantity: 1,
              },
            ],
          }),
        }),
      );
      expect(mealRes.status).toBe(201);
      const { meal } = (await mealRes.json()) as { meal: MealLogDto };

      // 2. Log a critical high post_meal_2h glucose reading (285 mg/dL) -> auto-links to meal
      const glucoseRes = await createReadingRoute(
        new Request("http://localhost:3000/api/readings", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            cookie: patientACookie,
          },
          body: JSON.stringify({
            readingType: "glucose",
            glucoseMgDl: 285,
            glucoseContext: "post_meal_2h",
          }),
        }),
      );
      expect(glucoseRes.status).toBe(201);
      const glucoseBody = (await glucoseRes.json()) as {
        reading: HealthReadingDto;
        safety: ReadingSafetyGuidance;
      };
      expect(glucoseBody.reading.alertLevel).toBe("critical_high");
      expect(glucoseBody.safety.isCritical).toBe(true);
      expect(glucoseBody.reading.relatedMealLogId).toBe(meal.id);
      expect(glucoseBody.reading.relatedMealSummaryAr).toContain("مجدرة");

      // 3. Log a critical high blood pressure reading (185/122)
      const bpRes = await createReadingRoute(
        new Request("http://localhost:3000/api/readings", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            cookie: patientACookie,
          },
          body: JSON.stringify({
            readingType: "blood_pressure",
            systolicMmhg: 185,
            diastolicMmhg: 122,
            pulseBpm: 88,
          }),
        }),
      );
      expect(bpRes.status).toBe(201);
      const bpBody = (await bpRes.json()) as {
        reading: HealthReadingDto;
        safety: ReadingSafetyGuidance;
      };
      expect(bpBody.reading.alertLevel).toBe("critical_high");
      expect(bpBody.safety.isCritical).toBe(true);

      // 4. IDOR checks: Caregiver B cannot link to Patient A's meal (422) or delete Patient A's reading (403)
      const crossLink = await createReadingRoute(
        new Request("http://localhost:3000/api/readings", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            cookie: caregiverBCookie,
          },
          body: JSON.stringify({
            readingType: "glucose",
            glucoseMgDl: 120,
            glucoseContext: "post_meal_2h",
            relatedMealLogId: meal.id,
          }),
        }),
      );
      expect(crossLink.status).toBe(422);

      const crossDelete = await deleteReadingRoute(
        new Request(
          `http://localhost:3000/api/readings/${glucoseBody.reading.id}`,
          {
            method: "DELETE",
            headers: { cookie: caregiverBCookie },
          },
        ),
        { params: Promise.resolve({ id: glucoseBody.reading.id }) },
      );
      expect(crossDelete.status).toBe(403);

      // 5. Patient A deletes their own reading -> succeeds (200)
      const delRes = await deleteReadingRoute(
        new Request(
          `http://localhost:3000/api/readings/${glucoseBody.reading.id}`,
          {
            method: "DELETE",
            headers: { cookie: patientACookie },
          },
        ),
        { params: Promise.resolve({ id: glucoseBody.reading.id }) },
      );
      expect(delRes.status).toBe(200);
    });
  },
);
