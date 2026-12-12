import { and, desc, eq, gte, inArray, lt, lte } from "drizzle-orm";
import type { Database } from "@/db";
import { foods, healthReadings, mealLogItems, mealLogs } from "@/db/schema";
import { MEAL_TYPE_LABELS_AR, type MealType } from "@/features/meal-logs/types";
import {
  DEFAULT_READING_THRESHOLDS,
  evaluateReadingSafety,
  type ReadingSafetyThresholds,
} from "@/features/readings/safety";
import type { CreateHealthReadingInput } from "@/features/readings/schemas";
import type {
  AlertLevel,
  GlucoseContext,
  HealthReadingDto,
  ReadingSafetyGuidance,
  ReadingType,
  RecentMealOption,
} from "@/features/readings/types";
import {
  getLocalDayBounds,
  getPatientRuleProfile,
} from "@/features/rules-engine/service";

const AUTO_LINK_WINDOW_MS = 4 * 60 * 60 * 1000;

export class ReadingNotFoundError extends Error {
  constructor(message = "القراءة المطلوبة غير موجودة.") {
    super(message);
    this.name = "ReadingNotFoundError";
  }
}

export class ReadingForbiddenError extends Error {
  constructor(message = "لا تملك صلاحية تعديل أو حذف هذه القراءة.") {
    super(message);
    this.name = "ReadingForbiddenError";
  }
}

export class ReadingInvalidMealLinkError extends Error {
  constructor(message = "الوجبة المختارة للربط غير متاحة لهذا الملف.") {
    super(message);
    this.name = "ReadingInvalidMealLinkError";
  }
}

async function getThresholdsForPatient(
  db: Database,
  patientId: string,
): Promise<ReadingSafetyThresholds> {
  const profile = await getPatientRuleProfile(db, patientId);
  if (!profile) {
    return DEFAULT_READING_THRESHOLDS;
  }
  return {
    glucoseLowMgDl: profile.limits.glucoseLowMgDl,
    glucoseHighMgDl: profile.limits.glucoseHighMgDl,
  };
}

async function loadMealSummariesMap(
  db: Database,
  mealIds: string[],
): Promise<Map<string, string>> {
  const map = new Map<string, string>();
  if (mealIds.length === 0) return map;

  const uniqueIds = Array.from(new Set(mealIds));
  const [logs, items] = await Promise.all([
    db
      .select({
        id: mealLogs.id,
        mealType: mealLogs.mealType,
      })
      .from(mealLogs)
      .where(inArray(mealLogs.id, uniqueIds)),
    db
      .select({
        mealLogId: mealLogItems.mealLogId,
        foodNameAr: foods.nameAr,
      })
      .from(mealLogItems)
      .innerJoin(foods, eq(mealLogItems.foodId, foods.id))
      .where(inArray(mealLogItems.mealLogId, uniqueIds)),
  ]);

  const namesByMealId = new Map<string, string[]>();
  for (const row of items) {
    const list = namesByMealId.get(row.mealLogId) ?? [];
    list.push(row.foodNameAr);
    namesByMealId.set(row.mealLogId, list);
  }

  for (const log of logs) {
    const names = namesByMealId.get(log.id) ?? [];
    const typeLabel = MEAL_TYPE_LABELS_AR[log.mealType as MealType] ?? "وجبة";
    const summary =
      names.length > 0 ? `${typeLabel}: ${names.join(" + ")}` : typeLabel;
    map.set(log.id, summary);
  }

  return map;
}

function mapReadingRow(
  row: typeof healthReadings.$inferSelect,
  thresholds: ReadingSafetyThresholds,
  mealSummaryMap: Map<string, string>,
): HealthReadingDto {
  const readingType = row.readingType as ReadingType;
  const safety: ReadingSafetyGuidance =
    readingType === "glucose"
      ? evaluateReadingSafety(
          {
            readingType: "glucose",
            glucoseMgDl: row.glucoseMgDl ?? 100,
          },
          thresholds,
        )
      : evaluateReadingSafety(
          {
            readingType: "blood_pressure",
            systolicMmhg: row.systolicMmhg ?? 120,
            diastolicMmhg: row.diastolicMmhg ?? 80,
          },
          thresholds,
        );

  return {
    id: row.id,
    readingType,
    glucoseMgDl: row.glucoseMgDl,
    glucoseContext: (row.glucoseContext as GlucoseContext | null) ?? null,
    systolicMmhg: row.systolicMmhg,
    diastolicMmhg: row.diastolicMmhg,
    pulseBpm: row.pulseBpm,
    relatedMealLogId: row.relatedMealLogId,
    relatedMealSummaryAr: row.relatedMealLogId
      ? (mealSummaryMap.get(row.relatedMealLogId) ?? null)
      : null,
    alertLevel: row.alertLevel as AlertLevel,
    notes: row.notes,
    measuredAt: row.measuredAt.toISOString(),
    safety,
  };
}

export async function listRecentMealsForLinking(
  db: Database,
  params: { patientId: string; now: Date },
): Promise<RecentMealOption[]> {
  const windowStart = new Date(params.now.getTime() - AUTO_LINK_WINDOW_MS);

  const recentLogs = await db
    .select({
      id: mealLogs.id,
      mealType: mealLogs.mealType,
      loggedAt: mealLogs.loggedAt,
    })
    .from(mealLogs)
    .where(
      and(
        eq(mealLogs.patientId, params.patientId),
        gte(mealLogs.loggedAt, windowStart),
        lte(mealLogs.loggedAt, params.now),
      ),
    )
    .orderBy(desc(mealLogs.loggedAt))
    .limit(5);

  if (recentLogs.length === 0) return [];

  const summaries = await loadMealSummariesMap(
    db,
    recentLogs.map((l) => l.id),
  );

  return recentLogs.map((log) => ({
    id: log.id,
    mealType: log.mealType as MealType,
    loggedAt: log.loggedAt.toISOString(),
    summaryAr:
      summaries.get(log.id) ??
      MEAL_TYPE_LABELS_AR[log.mealType as MealType] ??
      "وجبة",
  }));
}

export async function listTodayReadings(
  db: Database,
  params: { patientId: string; now: Date },
): Promise<{
  readings: HealthReadingDto[];
  recentMeals: RecentMealOption[];
  thresholds: ReadingSafetyThresholds;
}> {
  const { patientId, now } = params;
  const { start, end } = getLocalDayBounds(now);

  const [thresholds, rows, recentMeals] = await Promise.all([
    getThresholdsForPatient(db, patientId),
    db
      .select()
      .from(healthReadings)
      .where(
        and(
          eq(healthReadings.patientId, patientId),
          gte(healthReadings.measuredAt, start),
          lt(healthReadings.measuredAt, end),
        ),
      )
      .orderBy(desc(healthReadings.measuredAt)),
    listRecentMealsForLinking(db, { patientId, now }),
  ]);

  const linkedMealIds = rows
    .map((r) => r.relatedMealLogId)
    .filter((id): id is string => Boolean(id));

  const mealSummaryMap = await loadMealSummariesMap(db, linkedMealIds);

  const readings = rows.map((row) =>
    mapReadingRow(row, thresholds, mealSummaryMap),
  );

  return { readings, recentMeals, thresholds };
}

export async function createHealthReading(
  db: Database,
  params: {
    patientId: string;
    input: CreateHealthReadingInput;
    now: Date;
  },
): Promise<{
  reading: HealthReadingDto;
  safety: ReadingSafetyGuidance;
}> {
  const { patientId, input, now } = params;
  const measuredAt = input.measuredAt ? new Date(input.measuredAt) : now;
  const thresholds = await getThresholdsForPatient(db, patientId);

  let resolvedMealLogId: string | null = null;

  if (typeof input.relatedMealLogId === "string") {
    // Verify the linked meal log actually belongs to THIS patient (IDOR guard)
    const [ownedMeal] = await db
      .select({ id: mealLogs.id })
      .from(mealLogs)
      .where(
        and(
          eq(mealLogs.id, input.relatedMealLogId),
          eq(mealLogs.patientId, patientId),
        ),
      )
      .limit(1);

    if (!ownedMeal) {
      throw new ReadingInvalidMealLinkError();
    }
    resolvedMealLogId = ownedMeal.id;
  } else if (
    input.relatedMealLogId === undefined &&
    input.readingType === "glucose" &&
    input.glucoseContext === "post_meal_2h"
  ) {
    // Auto-link to the most recent meal logged within the last 4 hours
    const windowStart = new Date(measuredAt.getTime() - AUTO_LINK_WINDOW_MS);
    const [latestMeal] = await db
      .select({ id: mealLogs.id })
      .from(mealLogs)
      .where(
        and(
          eq(mealLogs.patientId, patientId),
          gte(mealLogs.loggedAt, windowStart),
          lte(mealLogs.loggedAt, measuredAt),
        ),
      )
      .orderBy(desc(mealLogs.loggedAt))
      .limit(1);

    resolvedMealLogId = latestMeal?.id ?? null;
  }

  const safety =
    input.readingType === "glucose"
      ? evaluateReadingSafety(
          { readingType: "glucose", glucoseMgDl: input.glucoseMgDl },
          thresholds,
        )
      : evaluateReadingSafety(
          {
            readingType: "blood_pressure",
            systolicMmhg: input.systolicMmhg,
            diastolicMmhg: input.diastolicMmhg,
          },
          thresholds,
        );

  const [inserted] = await db
    .insert(healthReadings)
    .values({
      patientId,
      readingType: input.readingType,
      glucoseMgDl:
        input.readingType === "glucose" ? input.glucoseMgDl : null,
      glucoseContext:
        input.readingType === "glucose" ? input.glucoseContext : null,
      systolicMmhg:
        input.readingType === "blood_pressure" ? input.systolicMmhg : null,
      diastolicMmhg:
        input.readingType === "blood_pressure" ? input.diastolicMmhg : null,
      pulseBpm:
        input.readingType === "blood_pressure"
          ? (input.pulseBpm ?? null)
          : null,
      relatedMealLogId: resolvedMealLogId,
      alertLevel: safety.alertLevel,
      notes: input.notes ?? null,
      measuredAt,
    })
    .returning();

  const mealSummaryMap = resolvedMealLogId
    ? await loadMealSummariesMap(db, [resolvedMealLogId])
    : new Map<string, string>();

  const reading = mapReadingRow(inserted!, thresholds, mealSummaryMap);

  return { reading, safety };
}

export async function deleteHealthReading(
  db: Database,
  params: {
    patientId: string;
    readingId: string;
  },
): Promise<{ deleted: true }> {
  const { patientId, readingId } = params;

  const [existing] = await db
    .select({
      id: healthReadings.id,
      patientId: healthReadings.patientId,
    })
    .from(healthReadings)
    .where(eq(healthReadings.id, readingId))
    .limit(1);

  if (!existing) {
    throw new ReadingNotFoundError();
  }

  if (existing.patientId !== patientId) {
    throw new ReadingForbiddenError();
  }

  await db
    .delete(healthReadings)
    .where(
      and(
        eq(healthReadings.id, readingId),
        eq(healthReadings.patientId, patientId),
      ),
    );

  return { deleted: true };
}
