import type { VerdictLevel } from "@/features/rules-engine/types";

export const FOOD_CATEGORIES = [
  "breakfast",
  "lunch",
  "dinner",
  "side",
  "snack",
  "drink",
] as const;

export type FoodCategory = (typeof FOOD_CATEGORIES)[number];

export interface FoodPortionDto {
  id: string;
  labelAr: string;
  grams: number;
  carbsG: number;
  sodiumMg: number;
  potassiumMg: number;
  phosphorusMg: number;
  proteinG: number;
  calories: number;
  isDefault: boolean;
}

export interface FoodItemDto {
  id: string;
  slug: string;
  nameAr: string;
  aliasesAr: string;
  category: FoodCategory;
  dataSource: string;
  verifiedByDietitian: boolean;
  swapTipAr: string | null;
  defaultPortion: FoodPortionDto | null;
  portions: FoodPortionDto[];
  quickVerdict?: VerdictLevel;
}
