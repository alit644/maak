export type DiabetesTreatment = "insulin" | "oral" | "both" | "diet_only";
export type CkdStage = "none" | "stage_3a" | "stage_3b" | "stage_4";
export type LimitSource = "reference_default" | "doctor_custom";

export interface ConditionFlags {
  hasDiabetes: boolean;
  diabetesTreatment: DiabetesTreatment;
  hasHypertension: boolean;
  hasCkd: boolean;
  ckdStage: CkdStage;
}

export interface PatientLimitsValues {
  dailyCarbsG: number;
  mealCarbsG: number;
  dailySodiumMg: number;
  dailyPotassiumMg: number;
  dailyPhosphorusMg: number;
  dailyProteinG: number;
  glucoseLowMgDl: number;
  glucoseHighMgDl: number;
  source: LimitSource;
}

/**
 * Pure deterministic reference limit calculator grounded in KDIGO/NKF (non-dialysis
 * CKD Stages 3–4), ADA (diabetes & insulin hypoglycemia prevention), and AHA/DASH
 * (hypertension). Never recommends zero-carb targets for insulin users.
 */
export function computeReferenceLimits(
  conditions: ConditionFlags,
): PatientLimitsValues {
  const effectiveCkdStage: CkdStage = conditions.hasCkd
    ? conditions.ckdStage === "none"
      ? "stage_3b"
      : conditions.ckdStage
    : "none";

  // Carbohydrates (ADA moderate targets; never zero-carb for insulin safety)
  const dailyCarbsG = conditions.hasDiabetes ? 150 : 225;
  const mealCarbsG = conditions.hasDiabetes ? 45 : 75;

  // Sodium (AHA/KDIGO stricter 1500mg for HTN or Stage 4 CKD)
  let dailySodiumMg = 2300;
  if (conditions.hasHypertension || effectiveCkdStage === "stage_4") {
    dailySodiumMg = 1500;
  } else if (conditions.hasCkd) {
    dailySodiumMg = 2000;
  }

  // Potassium (KDIGO/NKF pre-dialysis stages)
  let dailyPotassiumMg = 3500;
  if (effectiveCkdStage === "stage_4") {
    dailyPotassiumMg = 2000;
  } else if (effectiveCkdStage === "stage_3b") {
    dailyPotassiumMg = 2400;
  } else if (effectiveCkdStage === "stage_3a") {
    dailyPotassiumMg = 2800;
  }

  // Phosphorus (KDIGO pre-dialysis stages)
  let dailyPhosphorusMg = 1200;
  if (effectiveCkdStage === "stage_4" || effectiveCkdStage === "stage_3b") {
    dailyPhosphorusMg = 800;
  } else if (effectiveCkdStage === "stage_3a") {
    dailyPhosphorusMg = 1000;
  }

  // Protein (KDIGO conservative non-dialysis moderation — NOT dialysis targets)
  let dailyProteinG = 75;
  if (effectiveCkdStage === "stage_4") {
    dailyProteinG = 55;
  } else if (
    effectiveCkdStage === "stage_3b" ||
    effectiveCkdStage === "stage_3a"
  ) {
    dailyProteinG = 60;
  }

  return {
    dailyCarbsG,
    mealCarbsG,
    dailySodiumMg,
    dailyPotassiumMg,
    dailyPhosphorusMg,
    dailyProteinG,
    glucoseLowMgDl: 70,
    glucoseHighMgDl: 250,
    source: "reference_default",
  };
}

/**
 * Helper to suggest a matching pre-dialysis CKD stage from kidney function %
 * (e.g., 27% corresponds to CKD Stage 4: 15–29%).
 */
export function suggestCkdStageFromPercent(
  percent: number | null | undefined,
): CkdStage {
  if (percent == null || Number.isNaN(percent)) {
    return "stage_4";
  }
  if (percent < 30) return "stage_4";
  if (percent < 45) return "stage_3b";
  return "stage_3a";
}
