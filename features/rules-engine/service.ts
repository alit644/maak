import { and, asc, eq, gte, inArray, lt, or } from "drizzle-orm";
import type { Database } from "@/db";
import { foodPortions, foods, mealLogs } from "@/db/schema";
import { getPatientProfileByPatientId } from "@/features/patient-profile/service";
import {
  evaluateMeal,
  scaleNutrients,
  sumNutrients,
} from "@/features/rules-engine/engine";
import type { EvaluateFoodsRequestInput } from "@/features/rules-engine/schemas";
import {
  type MealEvaluationResult,
  type NutrientTotals,
  type PatientRuleProfile,
  type PortionCandidate,
  ZERO_NUTRIENT_TOTALS,
} from "@/features/rules-engine/types";

export class EvaluationNotFoundError extends Error {
  constructor(message = "لم يتم العثور على الأكلة أو الحصة المطلوبة.") {
    super(message);
    this.name = "EvaluationNotFoundError";
  }
}

/**
 * Computes [start, end) boundaries for the current local day in Levant time
 * (UTC+3 / Asia/Amman) so daily meal budgets reset cleanly at local midnight.
 */
export function getLocalDayBounds(now: Date): { start: Date; end: Date } {
  const offsetMs = 3 * 60 * 60 * 1000;
  const shifted = new Date(now.getTime() + offsetMs);
  const startUtcMs =
    Date.UTC(
      shifted.getUTCFullYear(),
      shifted.getUTCMonth(),
      shifted.getUTCDate(),
      0,
      0,
      0,
      0,
    ) - offsetMs;
  const start = new Date(startUtcMs);
  const end = new Date(startUtcMs + 24 * 60 * 60 * 1000);
  return { start, end };
}

export async function getPatientRuleProfile(
  db: Database,
  patientId: string,
): Promise<PatientRuleProfile | null> {
  const profile = await getPatientProfileByPatientId(db, patientId);
  if (!profile) {
    return null;
  }

  return {
    hasDiabetes: profile.hasDiabetes,
    diabetesTreatment: profile.diabetesTreatment,
    hasHypertension: profile.hasHypertension,
    hasCkd: profile.hasCkd,
    ckdStage: profile.ckdStage,
    ckdFunctionPercent: profile.ckdFunctionPercent,
    isDialysis: false,
    limits: profile.limits,
  };
}

export async function getTodayConsumedTotals(
  db: Database,
  patientId: string,
  now: Date,
): Promise<NutrientTotals> {
  const { start, end } = getLocalDayBounds(now);

  const rows = await db
    .select({
      carbsG: mealLogs.totalCarbsG,
      sodiumMg: mealLogs.totalSodiumMg,
      potassiumMg: mealLogs.totalPotassiumMg,
      phosphorusMg: mealLogs.totalPhosphorusMg,
      proteinG: mealLogs.totalProteinG,
    })
    .from(mealLogs)
    .where(
      and(
        eq(mealLogs.patientId, patientId),
        gte(mealLogs.loggedAt, start),
        lt(mealLogs.loggedAt, end),
      ),
    );

  if (rows.length === 0) {
    return ZERO_NUTRIENT_TOTALS;
  }

  return sumNutrients(
    rows.map((row) => ({
      carbsG: Number(row.carbsG),
      sodiumMg: Number(row.sodiumMg),
      potassiumMg: Number(row.potassiumMg),
      phosphorusMg: Number(row.phosphorusMg),
      proteinG: Number(row.proteinG),
    })),
  );
}

export async function evaluateFoodsForPatient(
  db: Database,
  params: {
    patientId: string;
    items: EvaluateFoodsRequestInput["items"];
    now: Date;
  },
): Promise<{
  evaluation: MealEvaluationResult;
  todayConsumed: NutrientTotals;
}> {
  const { patientId, items, now } = params;

  const [profile, todayConsumed] = await Promise.all([
    getPatientRuleProfile(db, patientId),
    getTodayConsumedTotals(db, patientId, now),
  ]);

  if (!profile) {
    throw new EvaluationNotFoundError("ملف المريض غير موجود.");
  }

  const requestedFoodIds = Array.from(new Set(items.map((i) => i.foodId)));

  // Server-side visibility guard: standard catalog OR custom food owned by THIS patient only
  const foodRows = await db
    .select({
      id: foods.id,
      swapTipAr: foods.swapTipAr,
    })
    .from(foods)
    .where(
      and(
        inArray(foods.id, requestedFoodIds),
        or(eq(foods.isCustom, false), eq(foods.ownerPatientId, patientId)),
      ),
    );

  if (foodRows.length !== requestedFoodIds.length) {
    throw new EvaluationNotFoundError();
  }

  const foodById = new Map(foodRows.map((f) => [f.id, f]));

  const portionRows = await db
    .select()
    .from(foodPortions)
    .where(inArray(foodPortions.foodId, requestedFoodIds))
    .orderBy(asc(foodPortions.grams));

  const portionsByFoodId = new Map<string, PortionCandidate[]>();
  const portionById = new Map<
    string,
    PortionCandidate & { foodId: string }
  >();

  for (const row of portionRows) {
    const candidate: PortionCandidate = {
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
    const list = portionsByFoodId.get(row.foodId) ?? [];
    list.push(candidate);
    portionsByFoodId.set(row.foodId, list);
    portionById.set(row.id, { ...candidate, foodId: row.foodId });
  }

  const scaledItems: NutrientTotals[] = [];
  for (const item of items) {
    const portion = portionById.get(item.portionId);
    if (!portion || portion.foodId !== item.foodId) {
      throw new EvaluationNotFoundError(
        "الحصة المختارة غير مطابقة لهذه الأكلة.",
      );
    }
    scaledItems.push(scaleNutrients(portion, item.quantity));
  }

  const mealTotals = sumNutrients(scaledItems);
  const isSingleStandardItem =
    items.length === 1 && items[0] && items[0].quantity === 1;
  const singleFoodId = isSingleStandardItem ? items[0].foodId : undefined;

  const evaluation = evaluateMeal({
    profile,
    mealTotals,
    todayConsumed,
    selectedPortionId: isSingleStandardItem ? items[0].portionId : undefined,
    availablePortions: singleFoodId
      ? portionsByFoodId.get(singleFoodId)
      : undefined,
    swapTipAr: singleFoodId
      ? (foodById.get(singleFoodId)?.swapTipAr ?? null)
      : null,
  });

  return { evaluation, todayConsumed };
}
