import { cacheLife, cacheTag } from "next/cache";
import { getDb } from "@/db";
import { getFoodBySlug, searchFoods } from "@/features/foods/search";
import type { FoodItemDto } from "@/features/foods/types";

export const FOODS_CATALOG_CACHE_TAG = "foods-catalog";

/**
 * Cached public Levantine foods catalog (contains zero patient PII).
 * Eliminates repeated Neon PostgreSQL round-trips and cold-start latency
 * across `/` visits while remaining purgeable via `revalidateTag("foods-catalog")`.
 */
export async function getCachedStandardFoodsCatalog(): Promise<FoodItemDto[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(FOODS_CATALOG_CACHE_TAG);

  return searchFoods(getDb(), { limit: 100 });
}

export async function getCachedStandardFoodBySlug(
  slug: string,
): Promise<FoodItemDto | null> {
  "use cache";
  cacheLife("hours");
  cacheTag(FOODS_CATALOG_CACHE_TAG, `food:${slug}`);

  return getFoodBySlug(getDb(), { slug });
}
