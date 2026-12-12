import { and, asc, eq, inArray, or } from "drizzle-orm";
import { z } from "zod";
import type { Database } from "@/db";
import { foodPortions, foods } from "@/db/schema";
import { filterAndRankFoods } from "@/features/foods/filter";
import {
  FOOD_CATEGORIES,
  type FoodCategory,
  type FoodItemDto,
  type FoodPortionDto,
} from "@/features/foods/types";
import { matchesArabicQuery } from "@/lib/arabic-normalizer";

export {
  FOOD_CATEGORIES,
  type FoodCategory,
  type FoodItemDto,
  type FoodPortionDto,
};

export const foodSearchQuerySchema = z.object({
  q: z.string().trim().max(80, "نص البحث طويل جداً.").optional().default(""),
  category: z.enum(FOOD_CATEGORIES).optional(),
  safeOnly: z
    .union([z.boolean(), z.enum(["true", "false", "1", "0"])])
    .optional()
    .transform((v) => v === true || v === "true" || v === "1"),
  limit: z.coerce.number().int().min(1).max(100).optional().default(50),
});

function mapPortion(row: typeof foodPortions.$inferSelect): FoodPortionDto {
  return {
    id: row.id,
    labelAr: row.labelAr,
    grams: row.grams,
    carbsG: Number(row.carbsG),
    sodiumMg: Number(row.sodiumMg),
    potassiumMg: Number(row.potassiumMg),
    phosphorusMg: Number(row.phosphorusMg),
    proteinG: Number(row.proteinG),
    calories: Number(row.calories),
    isDefault: row.isDefault,
  };
}

export async function searchFoods(
  db: Database,
  input: {
    q?: string;
    category?: FoodCategory;
    patientId?: string;
    limit?: number;
  } = {},
): Promise<FoodItemDto[]> {
  const visibilityClause = input.patientId
    ? or(eq(foods.isCustom, false), eq(foods.ownerPatientId, input.patientId))
    : eq(foods.isCustom, false);

  const whereClause = input.category
    ? and(visibilityClause, eq(foods.category, input.category))
    : visibilityClause;

  const foodRows = await db
    .select()
    .from(foods)
    .where(whereClause)
    .orderBy(asc(foods.nameAr));

  if (foodRows.length === 0) {
    return [];
  }

  const rawQuery = input.q?.trim() ?? "";
  const matchedFoods = rawQuery
    ? foodRows.filter((row) =>
        matchesArabicQuery(
          [row.nameNormalized, row.nameAr, row.aliasesAr],
          rawQuery,
        ),
      )
    : foodRows;

  if (matchedFoods.length === 0) {
    return [];
  }

  const foodIds = matchedFoods.map((f) => f.id);
  const portionRows = await db
    .select()
    .from(foodPortions)
    .where(inArray(foodPortions.foodId, foodIds))
    .orderBy(asc(foodPortions.grams));

  const portionsByFoodId = new Map<string, FoodPortionDto[]>();
  for (const row of portionRows) {
    const list = portionsByFoodId.get(row.foodId) ?? [];
    list.push(mapPortion(row));
    portionsByFoodId.set(row.foodId, list);
  }

  const items: FoodItemDto[] = matchedFoods.map((row) => {
    const portions = portionsByFoodId.get(row.id) ?? [];
    const defaultPortion =
      portions.find((p) => p.isDefault) ?? portions[0] ?? null;

    return {
      id: row.id,
      slug: row.slug,
      nameAr: row.nameAr,
      aliasesAr: row.aliasesAr,
      category: row.category as FoodCategory,
      dataSource: row.dataSource,
      verifiedByDietitian: row.verifiedByDietitian,
      swapTipAr: row.swapTipAr,
      defaultPortion,
      portions,
    };
  });

  return filterAndRankFoods(items, {
    q: rawQuery,
    category: input.category,
    limit: input.limit ?? 50,
  });
}

export async function getFoodBySlug(
  db: Database,
  input: { slug: string; patientId?: string },
): Promise<FoodItemDto | null> {
  const visibilityClause = input.patientId
    ? or(eq(foods.isCustom, false), eq(foods.ownerPatientId, input.patientId))
    : eq(foods.isCustom, false);

  const [row] = await db
    .select()
    .from(foods)
    .where(and(eq(foods.slug, input.slug), visibilityClause))
    .limit(1);

  if (!row) {
    return null;
  }

  const portionRows = await db
    .select()
    .from(foodPortions)
    .where(eq(foodPortions.foodId, row.id))
    .orderBy(asc(foodPortions.grams));

  const portions = portionRows.map(mapPortion);
  const defaultPortion =
    portions.find((p) => p.isDefault) ?? portions[0] ?? null;

  return {
    id: row.id,
    slug: row.slug,
    nameAr: row.nameAr,
    aliasesAr: row.aliasesAr,
    category: row.category as FoodCategory,
    dataSource: row.dataSource,
    verifiedByDietitian: row.verifiedByDietitian,
    swapTipAr: row.swapTipAr,
    defaultPortion,
    portions,
  };
}
