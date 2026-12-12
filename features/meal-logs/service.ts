import { and, desc, eq, gte, inArray, lt, or } from "drizzle-orm";
import type { Database } from "@/db";
import { foodPortions, foods, mealLogItems, mealLogs } from "@/db/schema";
import {
  computeDailyBudgetSummary,
  inferMealTypeFromTime,
} from "@/features/meal-logs/budget";
import type { CreateMealLogInput } from "@/features/meal-logs/schemas";
import type {
  DailyBudgetSummary,
  MealLogDto,
  MealLogItemDto,
  MealType,
} from "@/features/meal-logs/types";
import { computeReferenceLimits } from "@/features/patient-profile/defaults";
import {
  evaluateMeal,
  scaleNutrients,
  sumNutrients,
} from "@/features/rules-engine/engine";
import {
  getLocalDayBounds,
  getPatientRuleProfile,
  getTodayConsumedTotals,
} from "@/features/rules-engine/service";
import {
  type NutrientTotals,
  type VerdictLevel,
  ZERO_NUTRIENT_TOTALS,
} from "@/features/rules-engine/types";

export class MealLogNotFoundError extends Error {
  constructor(message = "الوجبة المطلوبة غير موجودة.") {
    super(message);
    this.name = "MealLogNotFoundError";
  }
}

export class MealLogForbiddenError extends Error {
  constructor(message = "لا تملك صلاحية تعديل أو حذف هذه الوجبة.") {
    super(message);
    this.name = "MealLogForbiddenError";
  }
}

export class MealLogInvalidItemError extends Error {
  constructor(message = "الأكلة أو الحصة المختارة غير صالحة.") {
    super(message);
    this.name = "MealLogInvalidItemError";
  }
}

function toDecimalString(value: number): string {
  return value.toFixed(2);
}

export async function listTodayMealLogs(
  db: Database,
  params: {
    patientId: string;
    now: Date;
  },
): Promise<{
  meals: MealLogDto[];
  budget: DailyBudgetSummary;
  consumed: NutrientTotals;
}> {
  const { patientId, now } = params;
  const { start, end } = getLocalDayBounds(now);

  const [profile, logRows] = await Promise.all([
    getPatientRuleProfile(db, patientId),
    db
      .select()
      .from(mealLogs)
      .where(
        and(
          eq(mealLogs.patientId, patientId),
          gte(mealLogs.loggedAt, start),
          lt(mealLogs.loggedAt, end),
        ),
      )
      .orderBy(desc(mealLogs.loggedAt)),
  ]);

  const limits =
    profile?.limits ??
    computeReferenceLimits({
      hasDiabetes: true,
      diabetesTreatment: "insulin",
      hasHypertension: true,
      hasCkd: true,
      ckdStage: "stage_4",
    });

  if (logRows.length === 0) {
    return {
      meals: [],
      consumed: ZERO_NUTRIENT_TOTALS,
      budget: computeDailyBudgetSummary({
        consumed: ZERO_NUTRIENT_TOTALS,
        limits,
        mealsCount: 0,
      }),
    };
  }

  const logIds = logRows.map((row) => row.id);
  const itemRows = await db
    .select({
      id: mealLogItems.id,
      mealLogId: mealLogItems.mealLogId,
      foodId: mealLogItems.foodId,
      foodSlug: foods.slug,
      foodNameAr: foods.nameAr,
      portionId: mealLogItems.portionId,
      portionLabelAr: foodPortions.labelAr,
      quantity: mealLogItems.quantity,
      carbsG: mealLogItems.carbsG,
      sodiumMg: mealLogItems.sodiumMg,
      potassiumMg: mealLogItems.potassiumMg,
      phosphorusMg: mealLogItems.phosphorusMg,
      proteinG: mealLogItems.proteinG,
    })
    .from(mealLogItems)
    .innerJoin(foods, eq(mealLogItems.foodId, foods.id))
    .innerJoin(foodPortions, eq(mealLogItems.portionId, foodPortions.id))
    .where(inArray(mealLogItems.mealLogId, logIds));

  const itemsByMealId = new Map<string, MealLogItemDto[]>();
  for (const row of itemRows) {
    const list = itemsByMealId.get(row.mealLogId) ?? [];
    list.push({
      id: row.id,
      foodId: row.foodId,
      foodSlug: row.foodSlug,
      foodNameAr: row.foodNameAr,
      portionId: row.portionId,
      portionLabelAr: row.portionLabelAr,
      quantity: Number(row.quantity),
      carbsG: Number(row.carbsG),
      sodiumMg: Number(row.sodiumMg),
      potassiumMg: Number(row.potassiumMg),
      phosphorusMg: Number(row.phosphorusMg),
      proteinG: Number(row.proteinG),
    });
    itemsByMealId.set(row.mealLogId, list);
  }

  const meals: MealLogDto[] = logRows.map((row) => ({
    id: row.id,
    mealType: row.mealType as MealType,
    loggedAt: row.loggedAt.toISOString(),
    overallVerdict: row.overallVerdict as VerdictLevel,
    loggedByRole: row.loggedByRole,
    notes: row.notes,
    totals: {
      carbsG: Number(row.totalCarbsG),
      sodiumMg: Number(row.totalSodiumMg),
      potassiumMg: Number(row.totalPotassiumMg),
      phosphorusMg: Number(row.totalPhosphorusMg),
      proteinG: Number(row.totalProteinG),
    },
    items: itemsByMealId.get(row.id) ?? [],
  }));

  const consumed = sumNutrients(meals.map((m) => m.totals));
  const budget = computeDailyBudgetSummary({
    consumed,
    limits,
    mealsCount: meals.length,
  });

  return { meals, budget, consumed };
}

export async function createMealLog(
  db: Database,
  params: {
    patientId: string;
    actorRole: "patient" | "caregiver";
    input: CreateMealLogInput;
    now: Date;
  },
): Promise<{
  meal: MealLogDto;
  budget: DailyBudgetSummary;
  consumed: NutrientTotals;
}> {
  const { patientId, actorRole, input, now } = params;
  const loggedAt = input.loggedAt ? new Date(input.loggedAt) : now;
  const mealType: MealType = input.mealType ?? inferMealTypeFromTime(loggedAt);

  const [profile, todayConsumedBefore] = await Promise.all([
    getPatientRuleProfile(db, patientId),
    getTodayConsumedTotals(db, patientId, now),
  ]);

  if (!profile) {
    throw new MealLogNotFoundError("ملف المريض غير موجود.");
  }

  const requestedFoodIds = Array.from(new Set(input.items.map((i) => i.foodId)));
  const requestedPortionIds = Array.from(
    new Set(input.items.map((i) => i.portionId)),
  );

  // Enforce food visibility (standard or owned by THIS patient)
  const foodRows = await db
    .select({
      id: foods.id,
      slug: foods.slug,
      nameAr: foods.nameAr,
    })
    .from(foods)
    .where(
      and(
        inArray(foods.id, requestedFoodIds),
        or(eq(foods.isCustom, false), eq(foods.ownerPatientId, patientId)),
      ),
    );

  if (foodRows.length !== requestedFoodIds.length) {
    throw new MealLogInvalidItemError("الأكلة المختارة غير متاحة.");
  }

  const portionRows = await db
    .select()
    .from(foodPortions)
    .where(inArray(foodPortions.id, requestedPortionIds));

  const foodById = new Map(foodRows.map((f) => [f.id, f]));
  const portionById = new Map(portionRows.map((p) => [p.id, p]));

  const snapshotItems: Array<{
    foodId: string;
    foodSlug: string;
    foodNameAr: string;
    portionId: string;
    portionLabelAr: string;
    quantity: number;
    nutrients: NutrientTotals;
  }> = [];

  for (const item of input.items) {
    const food = foodById.get(item.foodId);
    const portion = portionById.get(item.portionId);
    if (!food || !portion || portion.foodId !== food.id) {
      throw new MealLogInvalidItemError(
        "الحصة المختارة غير مطابقة لهذه الأكلة.",
      );
    }

    const scaled = scaleNutrients(
      {
        carbsG: Number(portion.carbsG),
        sodiumMg: Number(portion.sodiumMg),
        potassiumMg: Number(portion.potassiumMg),
        phosphorusMg: Number(portion.phosphorusMg),
        proteinG: Number(portion.proteinG),
        calories: Number(portion.calories),
      },
      item.quantity,
    );

    snapshotItems.push({
      foodId: food.id,
      foodSlug: food.slug,
      foodNameAr: food.nameAr,
      portionId: portion.id,
      portionLabelAr: portion.labelAr,
      quantity: item.quantity,
      nutrients: scaled,
    });
  }

  const mealTotals = sumNutrients(snapshotItems.map((s) => s.nutrients));
  const evaluation = evaluateMeal({
    profile,
    mealTotals,
    todayConsumed: todayConsumedBefore,
  });

  const createdMeal = await db.transaction(async (tx) => {
    const [insertedLog] = await tx
      .insert(mealLogs)
      .values({
        patientId,
        mealType,
        loggedAt,
        totalCarbsG: toDecimalString(mealTotals.carbsG),
        totalSodiumMg: toDecimalString(mealTotals.sodiumMg),
        totalPotassiumMg: toDecimalString(mealTotals.potassiumMg),
        totalPhosphorusMg: toDecimalString(mealTotals.phosphorusMg),
        totalProteinG: toDecimalString(mealTotals.proteinG),
        overallVerdict: evaluation.overallVerdict,
        loggedByRole: actorRole,
        notes: input.notes ?? null,
      })
      .returning();

    const insertedItems = await tx
      .insert(mealLogItems)
      .values(
        snapshotItems.map((s) => ({
          mealLogId: insertedLog!.id,
          foodId: s.foodId,
          portionId: s.portionId,
          quantity: toDecimalString(s.quantity),
          carbsG: toDecimalString(s.nutrients.carbsG),
          sodiumMg: toDecimalString(s.nutrients.sodiumMg),
          potassiumMg: toDecimalString(s.nutrients.potassiumMg),
          phosphorusMg: toDecimalString(s.nutrients.phosphorusMg),
          proteinG: toDecimalString(s.nutrients.proteinG),
        })),
      )
      .returning({ id: mealLogItems.id });

    const itemsDto: MealLogItemDto[] = snapshotItems.map((s, idx) => ({
      id: insertedItems[idx]!.id,
      foodId: s.foodId,
      foodSlug: s.foodSlug,
      foodNameAr: s.foodNameAr,
      portionId: s.portionId,
      portionLabelAr: s.portionLabelAr,
      quantity: s.quantity,
      carbsG: s.nutrients.carbsG,
      sodiumMg: s.nutrients.sodiumMg,
      potassiumMg: s.nutrients.potassiumMg,
      phosphorusMg: s.nutrients.phosphorusMg,
      proteinG: s.nutrients.proteinG,
    }));

    const dto: MealLogDto = {
      id: insertedLog!.id,
      mealType: insertedLog!.mealType as MealType,
      loggedAt: insertedLog!.loggedAt.toISOString(),
      overallVerdict: insertedLog!.overallVerdict as VerdictLevel,
      loggedByRole: insertedLog!.loggedByRole,
      notes: insertedLog!.notes,
      totals: mealTotals,
      items: itemsDto,
    };

    return dto;
  });

  const { budget, consumed } = await listTodayMealLogs(db, {
    patientId,
    now,
  });

  return {
    meal: createdMeal,
    budget,
    consumed,
  };
}

export async function deleteMealLog(
  db: Database,
  params: {
    patientId: string;
    mealLogId: string;
  },
): Promise<{ deleted: true }> {
  const { patientId, mealLogId } = params;

  const [existing] = await db
    .select({
      id: mealLogs.id,
      patientId: mealLogs.patientId,
    })
    .from(mealLogs)
    .where(eq(mealLogs.id, mealLogId))
    .limit(1);

  if (!existing) {
    throw new MealLogNotFoundError();
  }

  if (existing.patientId !== patientId) {
    throw new MealLogForbiddenError();
  }

  await db
    .delete(mealLogs)
    .where(and(eq(mealLogs.id, mealLogId), eq(mealLogs.patientId, patientId)));

  return { deleted: true };
}
