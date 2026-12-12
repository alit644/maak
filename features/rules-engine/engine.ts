import {
  INSULIN_BALANCE_NOTE_AR,
  MEDICAL_DISCLAIMER_AR,
  RULE_THRESHOLDS,
} from "@/features/rules-engine/thresholds";
import {
  type ConditionEvaluation,
  type MealEvaluationResult,
  type NutrientBudgetStatus,
  type NutrientKey,
  type NutrientTotals,
  type PatientRuleProfile,
  type PortionCandidate,
  type ProjectedDailyBudget,
  type SuggestedPortion,
  type VerdictLevel,
  ZERO_NUTRIENT_TOTALS,
} from "@/features/rules-engine/types";

const VERDICT_RANK: Record<VerdictLevel, number> = {
  green: 0,
  yellow: 1,
  red: 2,
};

export function strictestVerdict(...verdicts: VerdictLevel[]): VerdictLevel {
  let worst: VerdictLevel = "green";
  for (const verdict of verdicts) {
    if (VERDICT_RANK[verdict] > VERDICT_RANK[worst]) {
      worst = verdict;
    }
  }
  return worst;
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

function roundInt(value: number): number {
  return Math.round(value);
}

export function scaleNutrients(
  nutrients: NutrientTotals,
  quantity: number,
): NutrientTotals {
  const factor = Math.max(0, quantity);
  return {
    carbsG: round1(nutrients.carbsG * factor),
    sodiumMg: round1(nutrients.sodiumMg * factor),
    potassiumMg: round1(nutrients.potassiumMg * factor),
    phosphorusMg: round1(nutrients.phosphorusMg * factor),
    proteinG: round1(nutrients.proteinG * factor),
    calories:
      nutrients.calories !== undefined
        ? round1(nutrients.calories * factor)
        : 0,
  };
}

export function sumNutrients(items: NutrientTotals[]): NutrientTotals {
  let carbsG = 0;
  let sodiumMg = 0;
  let potassiumMg = 0;
  let phosphorusMg = 0;
  let proteinG = 0;
  let calories = 0;

  for (const item of items) {
    carbsG += item.carbsG;
    sodiumMg += item.sodiumMg;
    potassiumMg += item.potassiumMg;
    phosphorusMg += item.phosphorusMg;
    proteinG += item.proteinG;
    calories += item.calories ?? 0;
  }

  return {
    carbsG: round1(carbsG),
    sodiumMg: round1(sodiumMg),
    potassiumMg: round1(potassiumMg),
    phosphorusMg: round1(phosphorusMg),
    proteinG: round1(proteinG),
    calories: round1(calories),
  };
}

function usesInsulin(profile: PatientRuleProfile): boolean {
  return (
    profile.hasDiabetes &&
    (profile.diabetesTreatment === "insulin" ||
      profile.diabetesTreatment === "both")
  );
}

function evaluateMetric(params: {
  mealAmount: number;
  consumedBefore: number;
  mealLimit: number;
  dailyLimit: number;
  mealGreenRatio: number;
  mealYellowRatio: number;
  dailyYellowRatio: number;
  dailyRedRatio: number;
}): {
  verdict: VerdictLevel;
  exceededDaily: boolean;
  approachedDaily: boolean;
} {
  const {
    mealAmount,
    consumedBefore,
    mealLimit,
    dailyLimit,
    mealGreenRatio,
    mealYellowRatio,
    dailyYellowRatio,
    dailyRedRatio,
  } = params;

  let mealVerdict: VerdictLevel = "green";
  if (mealAmount > mealLimit * mealYellowRatio) {
    mealVerdict = "red";
  } else if (mealAmount > mealLimit * mealGreenRatio) {
    mealVerdict = "yellow";
  }

  const projected = consumedBefore + mealAmount;
  let dailyVerdict: VerdictLevel = "green";
  let exceededDaily = false;
  let approachedDaily = false;

  if (mealAmount > 0 && projected > dailyLimit * dailyRedRatio) {
    dailyVerdict = "red";
    exceededDaily = true;
  } else if (mealAmount > 0 && projected > dailyLimit * dailyYellowRatio) {
    dailyVerdict = "yellow";
    approachedDaily = true;
  }

  return {
    verdict: strictestVerdict(mealVerdict, dailyVerdict),
    exceededDaily,
    approachedDaily,
  };
}

function evaluateDiabetes(
  profile: PatientRuleProfile,
  meal: NutrientTotals,
  todayConsumed: NutrientTotals,
): ConditionEvaluation {
  const { mealCarbsG, dailyCarbsG } = profile.limits;
  const result = evaluateMetric({
    mealAmount: meal.carbsG,
    consumedBefore: todayConsumed.carbsG,
    mealLimit: mealCarbsG,
    dailyLimit: dailyCarbsG,
    mealGreenRatio: RULE_THRESHOLDS.diabetes.mealGreenRatio,
    mealYellowRatio: RULE_THRESHOLDS.diabetes.mealYellowRatio,
    dailyYellowRatio: RULE_THRESHOLDS.diabetes.dailyYellowRatio,
    dailyRedRatio: RULE_THRESHOLDS.diabetes.dailyRedRatio,
  });

  const carbsRounded = roundInt(meal.carbsG);
  const insulinUser = usesInsulin(profile);
  const titleAr = insulinUser ? "السكري (إنسولين)" : "السكري";

  let reasonAr: string;
  if (result.verdict === "red") {
    if (result.exceededDaily && meal.carbsG <= mealCarbsG * RULE_THRESHOLDS.diabetes.mealYellowRatio) {
      reasonAr = `مع ما أكلتِه اليوم، ستتجاوز النشويات حد اليوم (${dailyCarbsG}غ) — يفضّل تصغير الحصة لتفادي ارتفاع السكر.`;
    } else {
      reasonAr = `نشويات هذه الحصة عالية (${carbsRounded}غ مقارنة بحد الوجبة ${mealCarbsG}غ) وقد ترفع السكر بسرعة — الأفضل تصغير الحصة بدل الحرمان.`;
    }
  } else if (result.verdict === "yellow") {
    if (result.approachedDaily && meal.carbsG <= mealCarbsG * RULE_THRESHOLDS.diabetes.mealGreenRatio) {
      reasonAr = `النشويات قريبة من حد اليوم (${dailyCarbsG}غ)؛ التزمي بهذه الحصة باعتدال.`;
    } else {
      reasonAr = `نشويات متوسطة إلى عالية نسبياً (${carbsRounded}غ من حد الوجبة ${mealCarbsG}غ) — تناوليها بحذر دون زيادة.`;
    }
  } else if (
    insulinUser &&
    meal.carbsG < RULE_THRESHOLDS.diabetes.insulinVeryLowCarbsG
  ) {
    reasonAr = `نشوياتها خفيفة جداً (${carbsRounded}غ) ومناسبة للسكر؛ مع الإنسولين احرصي على وجود نشويات معتدلة في وجبتك لتفادي هبوط السكر.`;
  } else {
    reasonAr = `كمية النشويات مريحة ومناسبة لحد الوجبة (${carbsRounded}غ من ${mealCarbsG}غ).`;
  }

  return {
    condition: "diabetes",
    titleAr,
    verdict: result.verdict,
    reasonAr,
    primaryDriver: result.verdict === "green" ? null : "carbsG",
  };
}

function evaluateHypertension(
  profile: PatientRuleProfile,
  meal: NutrientTotals,
  todayConsumed: NutrientTotals,
): ConditionEvaluation {
  const { dailySodiumMg } = profile.limits;
  const mealSodiumBudget = dailySodiumMg * RULE_THRESHOLDS.mealDailyShare;

  const result = evaluateMetric({
    mealAmount: meal.sodiumMg,
    consumedBefore: todayConsumed.sodiumMg,
    mealLimit: mealSodiumBudget,
    dailyLimit: dailySodiumMg,
    mealGreenRatio: RULE_THRESHOLDS.hypertension.mealGreenRatio,
    mealYellowRatio: RULE_THRESHOLDS.hypertension.mealYellowRatio,
    dailyYellowRatio: RULE_THRESHOLDS.hypertension.dailyYellowRatio,
    dailyRedRatio: RULE_THRESHOLDS.hypertension.dailyRedRatio,
  });

  const sodiumRounded = roundInt(meal.sodiumMg);
  let reasonAr: string;

  if (result.verdict === "red") {
    if (result.exceededDaily && meal.sodiumMg <= mealSodiumBudget) {
      reasonAr = `مع وجبات اليوم السابقة، سيتجاوز الصوديوم حد اليوم (${dailySodiumMg} ملغ) — يفضّل تقليل الملح أو تصغير الحصة.`;
    } else {
      reasonAr = `الملح (الصوديوم) مرتفع في هذه الحصة (${sodiumRounded} ملغ) وقد يرفع الضغط — الأفضل تصغير الحصة أو تقليل الملح.`;
    }
  } else if (result.verdict === "yellow") {
    reasonAr = `تحتوي على صوديوم متوسط (${sodiumRounded} ملغ) — مناسبة بكمية محددة وبدون إضافة ملح على السفرة.`;
  } else {
    reasonAr = `كمية الملح (الصوديوم) هادئة ومريحة للضغط (${sodiumRounded} ملغ).`;
  }

  return {
    condition: "hypertension",
    titleAr: "ضغط الدم",
    verdict: result.verdict,
    reasonAr,
    primaryDriver: result.verdict === "green" ? null : "sodiumMg",
  };
}

function evaluateCkd(
  profile: PatientRuleProfile,
  meal: NutrientTotals,
  todayConsumed: NutrientTotals,
): ConditionEvaluation {
  const {
    dailyPotassiumMg,
    dailyPhosphorusMg,
    dailySodiumMg,
    dailyProteinG,
  } = profile.limits;

  const potassium = evaluateMetric({
    mealAmount: meal.potassiumMg,
    consumedBefore: todayConsumed.potassiumMg,
    mealLimit: dailyPotassiumMg * RULE_THRESHOLDS.mealDailyShare,
    dailyLimit: dailyPotassiumMg,
    mealGreenRatio: RULE_THRESHOLDS.ckd.potassium.mealGreenRatio,
    mealYellowRatio: RULE_THRESHOLDS.ckd.potassium.mealYellowRatio,
    dailyYellowRatio: RULE_THRESHOLDS.ckd.potassium.dailyYellowRatio,
    dailyRedRatio: RULE_THRESHOLDS.ckd.potassium.dailyRedRatio,
  });

  const phosphorus = evaluateMetric({
    mealAmount: meal.phosphorusMg,
    consumedBefore: todayConsumed.phosphorusMg,
    mealLimit: dailyPhosphorusMg * RULE_THRESHOLDS.mealDailyShare,
    dailyLimit: dailyPhosphorusMg,
    mealGreenRatio: RULE_THRESHOLDS.ckd.phosphorus.mealGreenRatio,
    mealYellowRatio: RULE_THRESHOLDS.ckd.phosphorus.mealYellowRatio,
    dailyYellowRatio: RULE_THRESHOLDS.ckd.phosphorus.dailyYellowRatio,
    dailyRedRatio: RULE_THRESHOLDS.ckd.phosphorus.dailyRedRatio,
  });

  const sodium = evaluateMetric({
    mealAmount: meal.sodiumMg,
    consumedBefore: todayConsumed.sodiumMg,
    mealLimit: dailySodiumMg * RULE_THRESHOLDS.mealDailyShare,
    dailyLimit: dailySodiumMg,
    mealGreenRatio: RULE_THRESHOLDS.ckd.sodium.mealGreenRatio,
    mealYellowRatio: RULE_THRESHOLDS.ckd.sodium.mealYellowRatio,
    dailyYellowRatio: RULE_THRESHOLDS.ckd.sodium.dailyYellowRatio,
    dailyRedRatio: RULE_THRESHOLDS.ckd.sodium.dailyRedRatio,
  });

  const protein = evaluateMetric({
    mealAmount: meal.proteinG,
    consumedBefore: todayConsumed.proteinG,
    mealLimit: dailyProteinG * RULE_THRESHOLDS.ckd.protein.mealShare,
    dailyLimit: dailyProteinG,
    mealGreenRatio: RULE_THRESHOLDS.ckd.protein.mealGreenRatio,
    mealYellowRatio: RULE_THRESHOLDS.ckd.protein.mealYellowRatio,
    dailyYellowRatio: RULE_THRESHOLDS.ckd.protein.dailyYellowRatio,
    dailyRedRatio: RULE_THRESHOLDS.ckd.protein.dailyRedRatio,
  });

  const checks: Array<{
    key: NutrientKey;
    labelAr: string;
    verdict: VerdictLevel;
  }> = [
    { key: "potassiumMg", labelAr: "البوتاسيوم", verdict: potassium.verdict },
    { key: "phosphorusMg", labelAr: "الفوسفور", verdict: phosphorus.verdict },
    { key: "sodiumMg", labelAr: "الصوديوم", verdict: sodium.verdict },
    { key: "proteinG", labelAr: "البروتين", verdict: protein.verdict },
  ];

  const verdict = strictestVerdict(
    potassium.verdict,
    phosphorus.verdict,
    sodium.verdict,
    protein.verdict,
  );

  const stageLabel =
    profile.ckdFunctionPercent != null
      ? `الكلى (${profile.ckdFunctionPercent}%)`
      : "الكلى";

  const worstDrivers = checks.filter((c) => c.verdict === verdict);
  const primaryDriver = verdict === "green" ? null : (worstDrivers[0]?.key ?? null);
  const driverNamesAr = worstDrivers.map((d) => d.labelAr).join(" و");

  let reasonAr: string;
  if (verdict === "red") {
    reasonAr = `نسبة ${driverNamesAr} مرتفعة على الكلى في هذه الحصة — الأفضل تصغير الكمية أو اختيار بديل أخف.`;
  } else if (verdict === "yellow") {
    reasonAr = `${driverNamesAr} متوسط إلى مرتفع نسبياً للكلى — التزمي بهذه الحصة المحددة دون تكرارها اليوم.`;
  } else {
    reasonAr = "البوتاسيوم والفوسفور والصوديوم والبروتين ضمن الحد المريح للكلى.";
  }

  return {
    condition: "ckd",
    titleAr: stageLabel,
    verdict,
    reasonAr,
    primaryDriver,
  };
}

function buildBudgetStatus(params: {
  key: NutrientKey;
  labelAr: string;
  unitAr: string;
  consumedBefore: number;
  mealAmount: number;
  dailyLimit: number;
}): NutrientBudgetStatus {
  const { key, labelAr, unitAr, consumedBefore, mealAmount, dailyLimit } =
    params;
  const projectedTotal = round1(consumedBefore + mealAmount);
  const percentOfDaily =
    dailyLimit > 0 ? Math.round((projectedTotal / dailyLimit) * 100) : 0;

  let status: VerdictLevel = "green";
  if (projectedTotal > dailyLimit) {
    status = "red";
  } else if (projectedTotal > dailyLimit * 0.8) {
    status = "yellow";
  }

  return {
    key,
    labelAr,
    unitAr,
    consumedBefore: round1(consumedBefore),
    mealAmount: round1(mealAmount),
    projectedTotal,
    dailyLimit,
    percentOfDaily,
    status,
  };
}

function buildProjectedBudget(
  profile: PatientRuleProfile,
  meal: NutrientTotals,
  todayConsumed: NutrientTotals,
): ProjectedDailyBudget {
  return {
    carbsG: buildBudgetStatus({
      key: "carbsG",
      labelAr: "النشويات",
      unitAr: "غ",
      consumedBefore: todayConsumed.carbsG,
      mealAmount: meal.carbsG,
      dailyLimit: profile.limits.dailyCarbsG,
    }),
    sodiumMg: buildBudgetStatus({
      key: "sodiumMg",
      labelAr: "الصوديوم (الملح)",
      unitAr: "ملغ",
      consumedBefore: todayConsumed.sodiumMg,
      mealAmount: meal.sodiumMg,
      dailyLimit: profile.limits.dailySodiumMg,
    }),
    potassiumMg: buildBudgetStatus({
      key: "potassiumMg",
      labelAr: "البوتاسيوم",
      unitAr: "ملغ",
      consumedBefore: todayConsumed.potassiumMg,
      mealAmount: meal.potassiumMg,
      dailyLimit: profile.limits.dailyPotassiumMg,
    }),
    phosphorusMg: buildBudgetStatus({
      key: "phosphorusMg",
      labelAr: "الفوسفور",
      unitAr: "ملغ",
      consumedBefore: todayConsumed.phosphorusMg,
      mealAmount: meal.phosphorusMg,
      dailyLimit: profile.limits.dailyPhosphorusMg,
    }),
    proteinG: buildBudgetStatus({
      key: "proteinG",
      labelAr: "البروتين",
      unitAr: "غ",
      consumedBefore: todayConsumed.proteinG,
      mealAmount: meal.proteinG,
      dailyLimit: profile.limits.dailyProteinG,
    }),
  };
}

function evaluateCore(params: {
  profile: PatientRuleProfile;
  meal: NutrientTotals;
  todayConsumed: NutrientTotals;
}): {
  overallVerdict: VerdictLevel;
  conditions: ConditionEvaluation[];
} {
  const { profile, meal, todayConsumed } = params;
  const conditions: ConditionEvaluation[] = [];

  if (profile.hasDiabetes) {
    conditions.push(evaluateDiabetes(profile, meal, todayConsumed));
  }
  if (profile.hasHypertension) {
    conditions.push(evaluateHypertension(profile, meal, todayConsumed));
  }
  if (profile.hasCkd) {
    conditions.push(evaluateCkd(profile, meal, todayConsumed));
  }

  const overallVerdict =
    conditions.length > 0
      ? strictestVerdict(...conditions.map((c) => c.verdict))
      : "green";

  return { overallVerdict, conditions };
}

function findSuggestedSafePortion(params: {
  profile: PatientRuleProfile;
  todayConsumed: NutrientTotals;
  currentVerdict: VerdictLevel;
  selectedPortionId?: string;
  availablePortions?: PortionCandidate[];
}): SuggestedPortion | null {
  const {
    profile,
    todayConsumed,
    currentVerdict,
    selectedPortionId,
    availablePortions,
  } = params;

  if (currentVerdict === "green" || !availablePortions?.length) {
    return null;
  }

  const evaluated = availablePortions
    .filter((p) => p.id !== selectedPortionId)
    .map((portion) => {
      const { overallVerdict } = evaluateCore({
        profile,
        meal: portion,
        todayConsumed,
      });
      return { portion, verdict: overallVerdict };
    });

  // 1. Prefer the LARGEST household portion that evaluates to green.
  const greenCandidates = evaluated
    .filter((entry) => entry.verdict === "green")
    .sort((a, b) => b.portion.grams - a.portion.grams);

  if (greenCandidates.length > 0) {
    const best = greenCandidates[0];
    return {
      portionId: best.portion.id,
      labelAr: best.portion.labelAr,
      grams: best.portion.grams,
      verdict: "green",
      messageAr: `جرّبي «${best.portion.labelAr}» — هذه أكبر حصة آمنة لكِ حالياً.`,
    };
  }

  // 2. If current verdict is red and no green exists, offer the largest yellow portion.
  if (currentVerdict === "red") {
    const yellowCandidates = evaluated
      .filter((entry) => entry.verdict === "yellow")
      .sort((a, b) => b.portion.grams - a.portion.grams);

    if (yellowCandidates.length > 0) {
      const best = yellowCandidates[0];
      return {
        portionId: best.portion.id,
        labelAr: best.portion.labelAr,
        grams: best.portion.grams,
        verdict: "yellow",
        messageAr: `الأفضل تقليلها إلى «${best.portion.labelAr}» لتكون أخف وأكثر أماناً.`,
      };
    }
  }

  return null;
}

function buildHeadlineAndSummary(params: {
  overallVerdict: VerdictLevel;
  conditions: ConditionEvaluation[];
  suggestedPortion: SuggestedPortion | null;
}): { headlineAr: string; summaryAr: string } {
  const { overallVerdict, conditions, suggestedPortion } = params;

  if (overallVerdict === "green") {
    return {
      headlineAr: "مناسب بهذه الكمية",
      summaryAr:
        "هذه الحصة مريحة ومتوازنة مع حالتك الصحية وميزانية يومك الحالية.",
    };
  }

  const flaggedTitles = conditions
    .filter((c) => c.verdict === overallVerdict)
    .map((c) => c.titleAr)
    .join(" و");

  if (overallVerdict === "yellow") {
    return {
      headlineAr: "مسموح بكمية محددة",
      summaryAr: suggestedPortion
        ? `مقبول بحذر بسبب ${flaggedTitles}. ${suggestedPortion.messageAr}`
        : `يمكن تناول هذه الحصة بحذر مع مراعاة ${flaggedTitles} وعدم الزيادة.`,
    };
  }

  return {
    headlineAr: "تجنّب هذه الكمية",
    summaryAr: suggestedPortion
      ? `هذه الحصة ثقيلة على ${flaggedTitles}. ${suggestedPortion.messageAr}`
      : `هذه الحصة مرتفعة على ${flaggedTitles} — الأفضل اختيار بديل أخف اليوم.`,
  };
}

/**
 * Pure deterministic multi-condition evaluation (0 AI).
 * Evaluates diabetes (with insulin safety), hypertension, and non-dialysis CKD
 * simultaneously using Strictest-Wins (red > yellow > green).
 */
export function evaluateMeal(input: {
  profile: PatientRuleProfile;
  mealTotals: NutrientTotals;
  todayConsumed?: NutrientTotals;
  selectedPortionId?: string;
  availablePortions?: PortionCandidate[];
  swapTipAr?: string | null;
}): MealEvaluationResult {
  const todayConsumed = input.todayConsumed ?? ZERO_NUTRIENT_TOTALS;
  const { overallVerdict, conditions } = evaluateCore({
    profile: input.profile,
    meal: input.mealTotals,
    todayConsumed,
  });

  const projectedBudget = buildProjectedBudget(
    input.profile,
    input.mealTotals,
    todayConsumed,
  );

  const suggestedPortion = findSuggestedSafePortion({
    profile: input.profile,
    todayConsumed,
    currentVerdict: overallVerdict,
    selectedPortionId: input.selectedPortionId,
    availablePortions: input.availablePortions,
  });

  const { headlineAr, summaryAr } = buildHeadlineAndSummary({
    overallVerdict,
    conditions,
    suggestedPortion,
  });

  const diabetesEval = conditions.find((c) => c.condition === "diabetes");
  const showInsulinSafetyNote =
    usesInsulin(input.profile) &&
    (diabetesEval?.verdict !== "green" ||
      input.mealTotals.carbsG < RULE_THRESHOLDS.diabetes.insulinVeryLowCarbsG);

  return {
    overallVerdict,
    headlineAr,
    summaryAr,
    mealTotals: input.mealTotals,
    conditions,
    projectedBudget,
    suggestedPortion,
    swapTipAr: input.swapTipAr ?? null,
    insulinSafetyNoteAr: showInsulinSafetyNote ? INSULIN_BALANCE_NOTE_AR : null,
    disclaimerAr: MEDICAL_DISCLAIMER_AR,
  };
}

/**
 * Fast quick-verdict helper for catalog cards & `safeOnly` search filtering.
 * Evaluates the default portion of a food against the patient's profile and
 * today's consumed totals.
 */
export function evaluateQuickVerdict(input: {
  profile: PatientRuleProfile;
  portion: NutrientTotals | null;
  todayConsumed?: NutrientTotals;
}): VerdictLevel {
  if (!input.portion) {
    return "yellow";
  }

  const { overallVerdict } = evaluateCore({
    profile: input.profile,
    meal: input.portion,
    todayConsumed: input.todayConsumed ?? ZERO_NUTRIENT_TOTALS,
  });

  return overallVerdict;
}
