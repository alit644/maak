import type {
  BudgetStatusLevel,
  DailyBudgetBar,
  DailyBudgetSummary,
  MealType,
} from "@/features/meal-logs/types";
import type { PatientLimitsValues } from "@/features/patient-profile/defaults";
import type { NutrientTotals } from "@/features/rules-engine/types";

const LEVANT_UTC_OFFSET_HOURS = 3;

export const BUDGET_STATUS_LABELS_AR: Record<BudgetStatusLevel, string> = {
  comfortable: "مريح",
  approaching: "اقتربتِ من الحد",
  exceeded: "تجاوزتِ الحد",
};

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

export function classifyBudgetUsage(
  consumed: number,
  dailyLimit: number,
): BudgetStatusLevel {
  if (dailyLimit <= 0) return "comfortable";
  if (consumed > dailyLimit) return "exceeded";
  if (consumed >= dailyLimit * 0.8) return "approaching";
  return "comfortable";
}

function buildBar(params: {
  key: DailyBudgetBar["key"];
  labelAr: string;
  unitAr: string;
  consumed: number;
  dailyLimit: number;
}): DailyBudgetBar {
  const { key, labelAr, unitAr, consumed, dailyLimit } = params;
  const safeConsumed = Math.max(0, round1(consumed));
  const remaining = Math.max(0, round1(dailyLimit - safeConsumed));
  const percentUsed =
    dailyLimit > 0 ? Math.round((safeConsumed / dailyLimit) * 100) : 0;
  const status = classifyBudgetUsage(safeConsumed, dailyLimit);

  return {
    key,
    labelAr,
    unitAr,
    consumed: safeConsumed,
    dailyLimit,
    remaining,
    percentUsed,
    status,
    statusLabelAr: BUDGET_STATUS_LABELS_AR[status],
  };
}

/**
 * Pure helper computing the 4 senior-friendly daily remaining budget bars
 * (carbs, sodium, potassium, phosphorus) from consumed totals & patient limits.
 */
export function computeDailyBudgetSummary(params: {
  consumed: NutrientTotals;
  limits: PatientLimitsValues;
  mealsCount: number;
}): DailyBudgetSummary {
  const { consumed, limits, mealsCount } = params;

  return {
    consumed,
    mealsCount,
    bars: [
      buildBar({
        key: "carbsG",
        labelAr: "النشويات",
        unitAr: "غ",
        consumed: consumed.carbsG,
        dailyLimit: limits.dailyCarbsG,
      }),
      buildBar({
        key: "sodiumMg",
        labelAr: "الملح (الصوديوم)",
        unitAr: "ملغ",
        consumed: consumed.sodiumMg,
        dailyLimit: limits.dailySodiumMg,
      }),
      buildBar({
        key: "potassiumMg",
        labelAr: "البوتاسيوم",
        unitAr: "ملغ",
        consumed: consumed.potassiumMg,
        dailyLimit: limits.dailyPotassiumMg,
      }),
      buildBar({
        key: "phosphorusMg",
        labelAr: "الفوسفور",
        unitAr: "ملغ",
        consumed: consumed.phosphorusMg,
        dailyLimit: limits.dailyPhosphorusMg,
      }),
    ],
  };
}

/**
 * Infers the default Levantine meal type from a Date in Levant local time (UTC+3).
 */
export function inferMealTypeFromTime(date: Date): MealType {
  const localHour = (date.getUTCHours() + LEVANT_UTC_OFFSET_HOURS) % 24;
  if (localHour >= 5 && localHour < 11) return "breakfast";
  if (localHour >= 11 && localHour < 17) return "lunch";
  if (localHour >= 17 && localHour < 23) return "dinner";
  return "snack";
}

/**
 * Formats a timestamp into a clean Arabic 12-hour time string in Levant time (UTC+3).
 */
export function formatLevantTimeAr(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return "";

  const shifted = new Date(
    date.getTime() + LEVANT_UTC_OFFSET_HOURS * 60 * 60 * 1000,
  );
  const hours24 = shifted.getUTCHours();
  const minutes = shifted.getUTCMinutes().toString().padStart(2, "0");
  const period = hours24 < 12 ? "ص" : "م";
  const hours12 = hours24 % 12 === 0 ? 12 : hours24 % 12;
  return `${hours12}:${minutes} ${period}`;
}
