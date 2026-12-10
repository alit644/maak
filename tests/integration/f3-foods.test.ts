import { config } from "dotenv";
import { eq, inArray, like } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { POST as registerPost } from "@/app/api/auth/register/route";
import { GET as foodsGet } from "@/app/api/foods/route";
import { POST as createPassPost } from "@/app/api/patient-pass/create/route";
import { POST as redeemPassPost } from "@/app/api/patient-pass/redeem/route";
import { closeDb, getDb } from "@/db";
import { foodPortions, foods, users } from "@/db/schema";
import { LEVANTINE_FOODS_SEED } from "@/db/seed/levantine-foods-data";
import { seedLevantineFoods } from "@/db/seed/levantine-foods";
import { resetAuthInstanceForTest } from "@/features/auth/auth";
import { resetRateLimitStoreForTest } from "@/features/auth/rate-limit";
import { getFoodBySlug, type FoodItemDto } from "@/features/foods/search";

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
  "F3 Integration — Levantine Food Seed & Zero-AI Search API",
  () => {
    const runId = `f3_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const email = `${runId}@maak.test`;
    const password = "MaakTestPassword!2026";

    let caregiverCookie = "";
    let patientCookie = "";

    beforeAll(async () => {
      process.env.BETTER_AUTH_SECRET ??=
        "test-secret-key-with-at-least-thirty-two-characters";
      process.env.BETTER_AUTH_URL ??= "http://localhost:3000";
      process.env.NEXT_PUBLIC_APP_URL ??= "http://localhost:3000";
      resetAuthInstanceForTest();
      resetRateLimitStoreForTest();

      const db = getDb();
      // Ensure the 40 dishes exist in DB (covers clean CI Postgres 16 as well).
      const existingStandard = await db
        .select({ id: foods.id })
        .from(foods)
        .where(eq(foods.isCustom, false));

      if (existingStandard.length < LEVANTINE_FOODS_SEED.length) {
        await seedLevantineFoods(db);
      }

      const regRes = await registerPost(
        new Request("http://localhost:3000/api/auth/register", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: "علي",
            email,
            password,
            patientDisplayName: "الوالدة",
            disclaimerAccepted: true,
          }),
        }),
      );
      caregiverCookie = extractCookieHeaderFromResponse(regRes);

      const passRes = await createPassPost(
        new Request("http://localhost:3000/api/patient-pass/create", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            cookie: caregiverCookie,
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
            "x-forwarded-for": "198.51.100.77",
          },
          body: JSON.stringify({ pairingCode }),
        }),
      );
      patientCookie = extractCookieHeaderFromResponse(redeemRes);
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

    it("seeds idempotently without duplicating foods or household portions", async () => {
      const db = getDb();
      const sampleSlice = LEVANTINE_FOODS_SEED.slice(0, 3);
      const slugs = sampleSlice.map((s) => s.slug);

      const beforeFoods = await db
        .select({ id: foods.id })
        .from(foods)
        .where(inArray(foods.slug, slugs));
      const beforePortions = await db
        .select({ id: foodPortions.id })
        .from(foodPortions)
        .where(
          inArray(
            foodPortions.foodId,
            beforeFoods.map((f) => f.id),
          ),
        );

      // Re-run seeder on the same items
      await seedLevantineFoods(db, sampleSlice);

      const afterFoods = await db
        .select({ id: foods.id })
        .from(foods)
        .where(inArray(foods.slug, slugs));
      const afterPortions = await db
        .select({ id: foodPortions.id })
        .from(foodPortions)
        .where(
          inArray(
            foodPortions.foodId,
            afterFoods.map((f) => f.id),
          ),
        );

      expect(afterFoods).toHaveLength(beforeFoods.length);
      expect(afterPortions).toHaveLength(beforePortions.length);
    });

    it("rejects unauthenticated GET /api/foods with 401 and invalid category with 400", async () => {
      const unauth = await foodsGet(
        new Request("http://localhost:3000/api/foods"),
      );
      expect(unauth.status).toBe(401);

      const invalidCat = await foodsGet(
        new Request("http://localhost:3000/api/foods?category=invalid", {
          headers: { cookie: patientCookie },
        }),
      );
      expect(invalidCat.status).toBe(400);
    });

    it("returns all 40 Levantine foods with household portions and filters by category & dialect synonyms", async () => {
      // Full catalog for patient session
      const allRes = await foodsGet(
        new Request("http://localhost:3000/api/foods", {
          headers: { cookie: patientCookie },
        }),
      );
      expect(allRes.status).toBe(200);
      const allBody = (await allRes.json()) as {
        foods: FoodItemDto[];
        total: number;
      };
      expect(allBody.total).toBeGreaterThanOrEqual(40);
      expect(allBody.foods[0]?.defaultPortion).not.toBeNull();

      // Normalized Arabic search: "ملوخيه" matches "ملوخية بالدجاج مع رز"
      const mulukhiyahRes = await foodsGet(
        new Request(
          `http://localhost:3000/api/foods?q=${encodeURIComponent("ملوخيه")}`,
          { headers: { cookie: patientCookie } },
        ),
      );
      const mulukhiyahData = (await mulukhiyahRes.json()) as {
        foods: FoodItemDto[];
      };
      expect(
        mulukhiyahData.foods.some((f) => f.slug === "mulukhiyah-chicken-rice"),
      ).toBe(true);

      // Synonym search: "طماطم" matches Levantine "بندورة" dishes (e.g., fattoush)
      const tomatoRes = await foodsGet(
        new Request(
          `http://localhost:3000/api/foods?q=${encodeURIComponent("طماطم")}`,
          { headers: { cookie: caregiverCookie } },
        ),
      );
      const tomatoData = (await tomatoRes.json()) as { foods: FoodItemDto[] };
      expect(tomatoData.foods.some((f) => f.slug === "fattoush-salad")).toBe(
        true,
      );

      // Dialect search: "دوالي" matches "ورق عنب (يبرق / دوالي)"
      const dawaliRes = await foodsGet(
        new Request(
          `http://localhost:3000/api/foods?q=${encodeURIComponent("دوالي")}`,
          { headers: { cookie: patientCookie } },
        ),
      );
      const dawaliData = (await dawaliRes.json()) as { foods: FoodItemDto[] };
      expect(
        dawaliData.foods.some((f) => f.slug === "stuffed-grape-leaves-yabraq"),
      ).toBe(true);

      // Category filter: drinks
      const drinksRes = await foodsGet(
        new Request("http://localhost:3000/api/foods?category=drink", {
          headers: { cookie: patientCookie },
        }),
      );
      const drinksData = (await drinksRes.json()) as { foods: FoodItemDto[] };
      expect(drinksData.foods.length).toBeGreaterThanOrEqual(4);
      expect(drinksData.foods.every((f) => f.category === "drink")).toBe(true);
    });

    it("loads a single dish by slug with its household portions ordered by weight", async () => {
      const mujaddara = await getFoodBySlug(getDb(), {
        slug: "mujaddara-bulgur",
      });

      expect(mujaddara).not.toBeNull();
      expect(mujaddara?.portions).toHaveLength(3);
      expect(mujaddara?.portions[0]?.grams).toBeLessThan(
        mujaddara?.portions[2]?.grams ?? 0,
      );
      expect(mujaddara?.defaultPortion?.labelAr).toBe("نصف صحن");
    });
  },
);
