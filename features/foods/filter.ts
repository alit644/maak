import type { FoodCategory, FoodItemDto } from "@/features/foods/types";
import {
  matchesArabicQuery,
  normalizeArabic,
} from "@/lib/arabic-normalizer";

function rankFoodMatch(food: FoodItemDto, normalizedQuery: string): number {
  if (!normalizedQuery) return 0;
  const normName = normalizeArabic(food.nameAr);
  if (normName === normalizedQuery) return 0;
  if (normName.startsWith(normalizedQuery)) return 1;
  if (normName.includes(normalizedQuery)) return 2;
  return 3;
}

/**
 * Pure deterministic Zero-AI Arabic food filter & ranker shared between
 * Server Data Layer and instant Client Explorer.
 */
export function filterAndRankFoods(
  catalog: FoodItemDto[],
  options: {
    q?: string;
    category?: FoodCategory | "all";
    limit?: number;
  } = {},
): FoodItemDto[] {
  const category =
    options.category && options.category !== "all"
      ? options.category
      : undefined;
  const rawQuery = options.q?.trim() ?? "";

  let filtered = category
    ? catalog.filter((item) => item.category === category)
    : catalog;

  if (rawQuery) {
    filtered = filtered.filter((item) =>
      matchesArabicQuery([item.nameAr, item.aliasesAr], rawQuery),
    );
  }

  const normalizedQuery = normalizeArabic(rawQuery);
  const sorted = [...filtered].sort((a, b) => {
    if (normalizedQuery) {
      const rankDiff =
        rankFoodMatch(a, normalizedQuery) - rankFoodMatch(b, normalizedQuery);
      if (rankDiff !== 0) return rankDiff;
    }
    return a.nameAr.localeCompare(b.nameAr, "ar");
  });

  if (typeof options.limit === "number") {
    return sorted.slice(0, options.limit);
  }

  return sorted;
}
