import type {
  NutrientTotals,
  VerdictLevel,
} from "@/features/rules-engine/types";

export const MEAL_TYPES = ["breakfast", "lunch", "dinner", "snack"] as const;
export type MealType = (typeof MEAL_TYPES)[number];

export const MEAL_TYPE_LABELS_AR: Record<MealType, string> = {
  breakfast: "فطور",
  lunch: "غداء",
  dinner: "عشاء",
  snack: "وجبة خفيفة",
};

export interface MealLogItemDto {
  id: string;
  foodId: string;
  foodSlug: string;
  foodNameAr: string;
  portionId: string;
  portionLabelAr: string;
  quantity: number;
  carbsG: number;
  sodiumMg: number;
  potassiumMg: number;
  phosphorusMg: number;
  proteinG: number;
}

export interface MealLogDto {
  id: string;
  mealType: MealType;
  loggedAt: string;
  overallVerdict: VerdictLevel;
  loggedByRole: "patient" | "caregiver";
  notes: string | null;
  totals: NutrientTotals;
  items: MealLogItemDto[];
}

export type BudgetStatusLevel = "comfortable" | "approaching" | "exceeded";

export interface DailyBudgetBar {
  key: "carbsG" | "sodiumMg" | "potassiumMg" | "phosphorusMg";
  labelAr: string;
  unitAr: string;
  consumed: number;
  dailyLimit: number;
  remaining: number;
  percentUsed: number;
  status: BudgetStatusLevel;
  statusLabelAr: string;
}

export interface DailyBudgetSummary {
  consumed: NutrientTotals;
  bars: DailyBudgetBar[];
  mealsCount: number;
}
