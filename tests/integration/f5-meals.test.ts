import { config } from "dotenv";
import { eq, like } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { POST as registerPost } from "@/app/api/auth/register/route";
import { POST as evaluatePost } from "@/app/api/foods/evaluate/route";
import { DELETE as deleteMealRoute } from "@/app/api/meals/[id]/route";
import { GET as getMealsRoute, POST as createMealRoute } from "@/app/api/meals/route";
import { POST as createPassPost } from "@/app/api/patient-pass/create/route";
import { POST as redeemPassPost } from "@/app/api/patient-pass/redeem/route";
import { closeDb, getDb } from "@/db";
import { foods, users } from "@/db/schema";
import { LEVANTINE_FOODS_SEED } from "@/db/seed/levantine-foods-data";
import { seedLevantineFoods } from "@/db/seed/levantine-foods";
import { resetAuthInstanceForTest } from "@/features/auth/auth";
import { resetRateLimitStoreForTest } from "@/features/auth/rate-limit";
import { getFoodBySlug } from "@/features/foods/search";
import type { DailyBudgetSummary, MealLogDto } from "@/features/meal-logs/types";
import type { NutrientTotals } from "@/features/rules-engine/types";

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
  "F5 Integration — Daily Meal Log API, Budget Sync & IDOR Protection",
  () => {
    const runId = `f5_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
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
            "x-forwarded-for": "198.51.100.99",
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

    it("rejects unauthenticated requests (401) and invalid meal payloads (400)", async () => {
      const unauthGet = await getMealsRoute(
        new Request("http://localhost:3000/api/meals"),
      );
      expect(unauthGet.status).toBe(401);

      const unauthPost = await createMealRoute(
        new Request("http://localhost:3000/api/meals", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ items: [] }),
        }),
      );
      expect(unauthPost.status).toBe(401);

      const badPost = await createMealRoute(
        new Request("http://localhost:3000/api/meals", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            cookie: patientACookie,
          },
          body: JSON.stringify({ items: [] }),
        }),
      );
      expect(badPost.status).toBe(400);
    });

    it("logs a meal with snapshot, updates F4 todayConsumed, blocks cross-patient DELETE (403), and restores budget on DELETE", async () => {
      const db = getDb();
      const mujaddara = await getFoodBySlug(db, { slug: "mujaddara-bulgur" });
      expect(mujaddara).not.toBeNull();
      const halfPortion = mujaddara!.portions[0]!;

      // 1. Create a meal log as Patient A
      const createRes = await createMealRoute(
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
                portionId: halfPortion.id,
                quantity: 1,
              },
            ],
          }),
        }),
      );
      expect(createRes.status).toBe(201);
      const created = (await createRes.json()) as {
        meal: MealLogDto;
        budget: DailyBudgetSummary;
        consumed: NutrientTotals;
      };
      expect(created.meal.overallVerdict).toBe("green");
      expect(created.meal.loggedByRole).toBe("patient");
      expect(created.meal.items).toHaveLength(1);
      expect(created.consumed.carbsG).toBe(halfPortion.carbsG);
      expect(created.budget.mealsCount).toBe(1);

      // 2. Verify F4 evaluate endpoint automatically picks up the logged meal in todayConsumed
      const evalRes = await evaluatePost(
        new Request("http://localhost:3000/api/foods/evaluate", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            cookie: patientACookie,
          },
          body: JSON.stringify({
            items: [
              {
                foodId: mujaddara!.id,
                portionId: halfPortion.id,
                quantity: 1,
              },
            ],
          }),
        }),
      );
      expect(evalRes.status).toBe(200);
      const evalBody = (await evalRes.json()) as {
        todayConsumed: NutrientTotals;
      };
      expect(evalBody.todayConsumed.carbsG).toBe(halfPortion.carbsG);
      expect(evalBody.todayConsumed.potassiumMg).toBe(halfPortion.potassiumMg);

      // 3. IDOR check: Caregiver B cannot delete Patient A's meal log (403)
      const forbiddenDel = await deleteMealRoute(
        new Request(`http://localhost:3000/api/meals/${created.meal.id}`, {
          method: "DELETE",
          headers: { cookie: caregiverBCookie },
        }),
        { params: Promise.resolve({ id: created.meal.id }) },
      );
      expect(forbiddenDel.status).toBe(403);

      // 4. Patient A deletes their own meal log -> budget returns to zero
      const delRes = await deleteMealRoute(
        new Request(`http://localhost:3000/api/meals/${created.meal.id}`, {
          method: "DELETE",
          headers: { cookie: patientACookie },
        }),
        { params: Promise.resolve({ id: created.meal.id }) },
      );
      expect(delRes.status).toBe(200);
      const delBody = (await delRes.json()) as {
        deleted: boolean;
        meals: MealLogDto[];
        budget: DailyBudgetSummary;
        consumed: NutrientTotals;
      };
      expect(delBody.deleted).toBe(true);
      expect(delBody.meals).toHaveLength(0);
      expect(delBody.consumed.carbsG).toBe(0);
      expect(delBody.budget.mealsCount).toBe(0);
    });
  },
);
