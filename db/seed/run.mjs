import { config } from "dotenv";
import { and, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { foodPortions, foods } from "../schema.ts";
import { normalizeArabic } from "../../lib/arabic-normalizer.ts";
import { LEVANTINE_FOODS_SEED } from "./levantine-foods-data.ts";

// Load Next.js .env.local first, then .env (without overriding CI env vars)
config({ path: ".env.local" });
config();

function toNumericString(value) {
  return value.toFixed(2);
}

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error("DATABASE_URL environment variable is not set.");
  }

  const client = postgres(url, { prepare: false, max: 3 });
  const db = drizzle(client);

  let foodsUpserted = 0;
  let portionsSynced = 0;

  try {
    for (const item of LEVANTINE_FOODS_SEED) {
      const nameNormalized = normalizeArabic(item.nameAr);

      await db.transaction(async (tx) => {
        const [foodRow] = await tx
          .insert(foods)
          .values({
            slug: item.slug,
            nameAr: item.nameAr,
            nameNormalized,
            aliasesAr: item.aliasesAr,
            category: item.category,
            cuisine: "levantine",
            dataSource: item.dataSource,
            verifiedByDietitian: false,
            swapTipAr: item.swapTipAr,
            isCustom: false,
            ownerPatientId: null,
          })
          .onConflictDoUpdate({
            target: foods.slug,
            set: {
              nameAr: item.nameAr,
              nameNormalized,
              aliasesAr: item.aliasesAr,
              category: item.category,
              dataSource: item.dataSource,
              swapTipAr: item.swapTipAr,
            },
          })
          .returning({ id: foods.id });

        if (!foodRow) {
          throw new Error(`Failed to upsert seed food: ${item.slug}`);
        }

        foodsUpserted += 1;

        for (const portion of item.portions) {
          const [existing] = await tx
            .select({ id: foodPortions.id })
            .from(foodPortions)
            .where(
              and(
                eq(foodPortions.foodId, foodRow.id),
                eq(foodPortions.labelAr, portion.labelAr),
              ),
            )
            .limit(1);

          const payload = {
            grams: portion.grams,
            carbsG: toNumericString(portion.carbsG),
            sodiumMg: toNumericString(portion.sodiumMg),
            potassiumMg: toNumericString(portion.potassiumMg),
            phosphorusMg: toNumericString(portion.phosphorusMg),
            proteinG: toNumericString(portion.proteinG),
            calories: toNumericString(portion.calories),
            isDefault: portion.isDefault,
          };

          if (existing) {
            await tx
              .update(foodPortions)
              .set(payload)
              .where(eq(foodPortions.id, existing.id));
          } else {
            await tx.insert(foodPortions).values({
              foodId: foodRow.id,
              labelAr: portion.labelAr,
              ...payload,
            });
          }

          portionsSynced += 1;
        }
      });
    }

    process.stdout.write(
      `Seeded ${foodsUpserted} Levantine foods (${portionsSynced} household portions).\n`,
    );
  } finally {
    await client.end();
  }
}

main().catch((error) => {
  process.stderr.write(`Seed failed: ${String(error)}\n`);
  process.exit(1);
});
