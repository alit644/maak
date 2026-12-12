export const READING_TYPES = ["glucose", "blood_pressure"] as const;
export type ReadingType = (typeof READING_TYPES)[number];

export const GLUCOSE_CONTEXTS = [
  "fasting",
  "pre_meal",
  "post_meal_2h",
  "bedtime",
  "random",
] as const;
export type GlucoseContext = (typeof GLUCOSE_CONTEXTS)[number];

export const GLUCOSE_CONTEXT_LABELS_AR: Record<GlucoseContext, string> = {
  fasting: "صائم",
  pre_meal: "قبل الأكل",
  post_meal_2h: "بعد الأكل بساعتين",
  bedtime: "قبل النوم",
  random: "عشوائي",
};

export const ALERT_LEVELS = [
  "normal",
  "warning",
  "critical_low",
  "critical_high",
] as const;
export type AlertLevel = (typeof ALERT_LEVELS)[number];

export interface ReadingSafetyGuidance {
  alertLevel: AlertLevel;
  isCritical: boolean;
  titleAr: string;
  messageAr: string;
}

export interface RecentMealOption {
  id: string;
  mealType: "breakfast" | "lunch" | "dinner" | "snack";
  loggedAt: string;
  summaryAr: string;
}

export interface HealthReadingDto {
  id: string;
  readingType: ReadingType;
  glucoseMgDl: number | null;
  glucoseContext: GlucoseContext | null;
  systolicMmhg: number | null;
  diastolicMmhg: number | null;
  pulseBpm: number | null;
  relatedMealLogId: string | null;
  relatedMealSummaryAr: string | null;
  alertLevel: AlertLevel;
  notes: string | null;
  measuredAt: string;
  safety: ReadingSafetyGuidance;
}
