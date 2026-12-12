import type {
  CkdStage,
  DiabetesTreatment,
  PatientLimitsValues,
} from "@/features/patient-profile/defaults";

export type VerdictLevel = "green" | "yellow" | "red";

export type ConditionKey = "diabetes" | "hypertension" | "ckd";

export type NutrientKey =
  | "carbsG"
  | "sodiumMg"
  | "potassiumMg"
  | "phosphorusMg"
  | "proteinG";

export interface NutrientTotals {
  carbsG: number;
  sodiumMg: number;
  potassiumMg: number;
  phosphorusMg: number;
  proteinG: number;
  calories?: number;
}

export interface PatientRuleProfile {
  hasDiabetes: boolean;
  diabetesTreatment: DiabetesTreatment;
  hasHypertension: boolean;
  hasCkd: boolean;
  ckdStage: CkdStage;
  ckdFunctionPercent: number | null;
  isDialysis: false;
  limits: PatientLimitsValues;
}

export interface PortionCandidate extends NutrientTotals {
  id: string;
  labelAr: string;
  grams: number;
  isDefault?: boolean;
}

export interface ConditionEvaluation {
  condition: ConditionKey;
  titleAr: string;
  verdict: VerdictLevel;
  reasonAr: string;
  primaryDriver: NutrientKey | null;
}

export interface NutrientBudgetStatus {
  key: NutrientKey;
  labelAr: string;
  unitAr: string;
  consumedBefore: number;
  mealAmount: number;
  projectedTotal: number;
  dailyLimit: number;
  percentOfDaily: number;
  status: VerdictLevel;
}

export interface ProjectedDailyBudget {
  carbsG: NutrientBudgetStatus;
  sodiumMg: NutrientBudgetStatus;
  potassiumMg: NutrientBudgetStatus;
  phosphorusMg: NutrientBudgetStatus;
  proteinG: NutrientBudgetStatus;
}

export interface SuggestedPortion {
  portionId: string;
  labelAr: string;
  grams: number;
  verdict: VerdictLevel;
  messageAr: string;
}

export interface MealEvaluationResult {
  overallVerdict: VerdictLevel;
  headlineAr: string;
  summaryAr: string;
  mealTotals: NutrientTotals;
  conditions: ConditionEvaluation[];
  projectedBudget: ProjectedDailyBudget;
  suggestedPortion: SuggestedPortion | null;
  swapTipAr: string | null;
  insulinSafetyNoteAr: string | null;
  disclaimerAr: string;
}

export const ZERO_NUTRIENT_TOTALS: NutrientTotals = {
  carbsG: 0,
  sodiumMg: 0,
  potassiumMg: 0,
  phosphorusMg: 0,
  proteinG: 0,
  calories: 0,
};
