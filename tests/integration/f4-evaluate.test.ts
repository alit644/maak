import { config } from "dotenv";
import { eq, like } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { POST as registerPost } from "@/app/api/auth/register/route";
import { POST as evaluatePost } from "@/app/api/foods/evaluate/route";
import { GET as foodsGet } from "@/app/api/foods/route";
import { POST as createPassPost } from "@/app/api/patient-pass/create/route";
import { POST as redeemPassPost } from "@/app/api/patient-pass/redeem/route";
import { closeDb, getDb } from "@/db";
import { foodPortions, foods, mealLogs, patients, users } from "@/db/schema";
import { LEVANTINE_FOODS_SEED } from "@/db/seed/levantine-foods-data";
import { seedLevantineFoods } from "@/db/seed/levantine-foods";
import { resetAuthInstanceForTest } from "@/features/auth/auth";
import { resetRateLimitStoreForTest } from "@/features/auth/rate-limit";
import { getFoodBySlug, type FoodItemDto } from "@/features/foods/search";
import type {
  MealEvaluationResult,
  NutrientTotals,
} from "@/features/rules-engine/types";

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
  "F4 Integration — POST /api/foods/evaluate & quickVerdict/safeOnly",
  () => {
    const runId = `f4_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const emailA = `${runId}_a@maak.test`;
    const emailB = `${runId}_b@maak.test`;
    const password = "MaakTestPassword!2026";

    let caregiverACookie = "";
    let patientACookie = "";
    let patientAId = "";
    let patientBId = "";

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

      // Register Caregiver A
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

      // Register Caregiver B (for IDOR test)
      await registerPost(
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

      // Lookup patient IDs
      const [userA] = await db
        .select({ id: users.id })
        .from(users)
        .where(eq(users.email, emailA))
        .limit(1);
      const [patA] = await db
        .select({ id: patients.id })
        .from(patients)
        .where(eq(patients.caregiverId, userA!.id))
        .limit(1);
      patientAId = patA!.id;

      const [userB] = await db
        .select({ id: users.id })
        .from(users)
        .where(eq(users.email, emailB))
        .limit(1);
      const [patB] = await db
        .select({ id: patients.id })
        .from(patients)
        .where(eq(patients.caregiverId, userB!.id))
        .limit(1);
      patientBId = patB!.id;

      // Pair Patient A device session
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
            "x-forwarded-for": "198.51.100.88",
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

    it("rejects unauthenticated requests (401), invalid payloads (400), and unknown items (404)", async () => {
      const unauth = await evaluatePost(
        new Request("http://localhost:3000/api/foods/evaluate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ items: [] }),
        }),
      );
      expect(unauth.status).toBe(401);

      const invalid = await evaluatePost(
        new Request("http://localhost:3000/api/foods/evaluate", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            cookie: patientACookie,
          },
          body: JSON.stringify({ items: [] }),
        }),
      );
      expect(invalid.status).toBe(400);

      const notFound = await evaluatePost(
        new Request("http://localhost:3000/api/foods/evaluate", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            cookie: patientACookie,
          },
          body: JSON.stringify({
            items: [
              {
                foodId: "00000000-0000-4000-8000-000000000001",
                portionId: "00000000-0000-4000-8000-000000000002",
                quantity: 1,
              },
            ],
          }),
        }),
      );
      expect(notFound.status).toBe(404);
    });

    it("evaluates Mujaddara portions and escalates when today's meal_logs consume potassium budget", async () => {
      const db = getDb();
      const mujaddara = await getFoodBySlug(db, { slug: "mujaddara-bulgur" });
      expect(mujaddara).not.toBeNull();

      const halfPortion = mujaddara!.portions[0]!;
      const mediumPortion = mujaddara!.portions[2]!;

      // 1. Medium plate -> red, suggests half plate (green)
      const mediumRes = await evaluatePost(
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
                portionId: mediumPortion.id,
                quantity: 1,
              },
            ],
          }),
        }),
      );
      expect(mediumRes.status).toBe(200);
      const mediumBody = (await mediumRes.json()) as {
        evaluation: MealEvaluationResult;
        todayConsumed: NutrientTotals;
      };
      expect(mediumBody.evaluation.overallVerdict).toBe("red");
      expect(mediumBody.evaluation.suggestedPortion?.portionId).toBe(
        halfPortion.id,
      );
      expect(mediumBody.evaluation.suggestedPortion?.verdict).toBe("green");
      expect(mediumBody.todayConsumed.potassiumMg).toBe(0);

      // 2. Half plate on empty day -> green
      const halfFreshRes = await evaluatePost(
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
      const halfFreshBody = (await halfFreshRes.json()) as {
        evaluation: MealEvaluationResult;
      };
      expect(halfFreshBody.evaluation.overallVerdict).toBe("green");

      // 3. Insert a meal_log today with 1800mg potassium -> half plate now escalates to red
      const [insertedLog] = await db
        .insert(mealLogs)
        .values({
          patientId: patientAId,
          mealType: "breakfast",
          loggedAt: new Date(),
          totalCarbsG: "40.00",
          totalSodiumMg: "400.00",
          totalPotassiumMg: "1800.00",
          totalPhosphorusMg: "250.00",
          totalProteinG: "15.00",
          overallVerdict: "yellow",
          loggedByRole: "patient",
        })
        .returning({ id: mealLogs.id });

      try {
        const halfLateRes = await evaluatePost(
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
        expect(halfLateRes.status).toBe(200);
        const halfLateBody = (await halfLateRes.json()) as {
          evaluation: MealEvaluationResult;
          todayConsumed: NutrientTotals;
        };
        expect(halfLateBody.todayConsumed.potassiumMg).toBe(1800);
        expect(halfLateBody.evaluation.overallVerdict).toBe("red");
      } finally {
        if (insertedLog) {
          await db.delete(mealLogs).where(eq(mealLogs.id, insertedLog.id));
        }
      }
    });

    it("returns quickVerdict on GET /api/foods and filters strictly with safeOnly=true", async () => {
      const allRes = await foodsGet(
        new Request("http://localhost:3000/api/foods", {
          headers: { cookie: patientACookie },
        }),
      );
      expect(allRes.status).toBe(200);
      const allBody = (await allRes.json()) as {
        foods: FoodItemDto[];
        total: number;
      };
      expect(allBody.foods.length).toBeGreaterThanOrEqual(40);
      expect(
        allBody.foods.every(
          (f) =>
            f.quickVerdict === "green" ||
            f.quickVerdict === "yellow" ||
            f.quickVerdict === "red",
        ),
      ).toBe(true);

      const safeRes = await foodsGet(
        new Request("http://localhost:3000/api/foods?safeOnly=true", {
          headers: { cookie: patientACookie },
        }),
      );
      expect(safeRes.status).toBe(200);
      const safeBody = (await safeRes.json()) as {
        foods: FoodItemDto[];
        total: number;
      };
      expect(safeBody.foods.length).toBeGreaterThan(0);
      expect(safeBody.foods.length).toBeLessThan(allBody.foods.length);
      expect(safeBody.foods.every((f) => f.quickVerdict === "green")).toBe(
        true,
      );
    });

    it("blocks Patient A from evaluating a custom food owned by Patient B (IDOR)", async () => {
      const db = getDb();
      const [customFood] = await db
        .insert(foods)
        .values({
          slug: `custom-b-${runId}`,
          nameAr: "طبخة خاصة",
          nameNormalized: "طبخه خاصه",
          aliasesAr: "",
          category: "lunch",
          dataSource: "custom",
          isCustom: true,
          ownerPatientId: patientBId,
        })
        .returning({ id: foods.id });

      const [customPortion] = await db
        .insert(foodPortions)
        .values({
          foodId: customFood!.id,
          labelAr: "صحن",
          grams: 150,
          carbsG: "20.00",
          sodiumMg: "150.00",
          potassiumMg: "200.00",
          phosphorusMg: "100.00",
          proteinG: "8.00",
          calories: "150.00",
          isDefault: true,
        })
        .returning({ id: foodPortions.id });

      const res = await evaluatePost(
        new Request("http://localhost:3000/api/foods/evaluate", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            cookie: patientACookie,
          },
          body: JSON.stringify({
            items: [
              {
                foodId: customFood!.id,
                portionId: customPortion!.id,
                quantity: 1,
              },
            ],
          }),
        }),
      );
      expect(res.status).toBe(404);
    });
  },
);
