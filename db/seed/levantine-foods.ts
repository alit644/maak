import { and, eq } from "drizzle-orm";
import type { Database } from "@/db";
import { foodPortions, foods } from "@/db/schema";
import { normalizeArabic } from "@/lib/arabic-normalizer";
import {
  LEVANTINE_FOODS_SEED,
  type SeedFoodItem,
} from "@/db/seed/levantine-foods-data";

export interface SeedFoodsSummary {
  foodsUpserted: number;
  portionsSynced: number;
}

function toNumericString(value: number): string {
  return value.toFixed(2);
}

/**
 * Idempotently seeds the 40 everyday Levantine dishes and their household
 * portions. Updates existing portions in place by (foodId, labelAr) so foreign
 * keys from meal_log_items are never broken on re-runs.
 */
export async function seedLevantineFoods(
  db: Database,
  items: SeedFoodItem[] = LEVANTINE_FOODS_SEED,
): Promise<SeedFoodsSummary> {
  let foodsUpserted = 0;
  let portionsSynced = 0;

  for (const item of items) {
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
        const [existingPortion] = await tx
          .select({ id: foodPortions.id })
          .from(foodPortions)
          .where(
            and(
              eq(foodPortions.foodId, foodRow.id),
              eq(foodPortions.labelAr, portion.labelAr),
            ),
          )
          .limit(1);

        const portionPayload = {
          grams: portion.grams,
          carbsG: toNumericString(portion.carbsG),
          sodiumMg: toNumericString(portion.sodiumMg),
          potassiumMg: toNumericString(portion.potassiumMg),
          phosphorusMg: toNumericString(portion.phosphorusMg),
          proteinG: toNumericString(portion.proteinG),
          calories: toNumericString(portion.calories),
          isDefault: portion.isDefault,
        };

        if (existingPortion) {
          await tx
            .update(foodPortions)
            .set(portionPayload)
            .where(eq(foodPortions.id, existingPortion.id));
        } else {
          await tx.insert(foodPortions).values({
            foodId: foodRow.id,
            labelAr: portion.labelAr,
            ...portionPayload,
          });
        }

        portionsSynced += 1;
      }
    });
  }

  return { foodsUpserted, portionsSynced };
}
