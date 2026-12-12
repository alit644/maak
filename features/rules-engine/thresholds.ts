/**
 * Deterministic per-meal & daily-budget thresholds for the Multi-Condition
 * Rules Engine (0 AI). Grounded in ADA, AHA/DASH, and KDIGO/NKF pre-dialysis
 * (CKD Stages 3–4) reference guidance.
 */

export const RULE_THRESHOLDS = {
  /** Fraction of daily budget considered a typical single meal share (1/3). */
  mealDailyShare: 1 / 3,

  diabetes: {
    /** <= 78% of meal carb limit -> green (e.g. <= 35g for 45g limit). */
    mealGreenRatio: 0.78,
    /** <= 110% of meal carb limit -> yellow (e.g. <= 49.5g); above -> red. */
    mealYellowRatio: 1.1,
    /** Projected daily carbs > 85% -> at least yellow; > 105% -> red. */
    dailyYellowRatio: 0.85,
    dailyRedRatio: 1.05,
    /** Low-carb threshold where insulin users get a gentle balance reminder. */
    insulinVeryLowCarbsG: 5,
  },

  hypertension: {
    /** <= 65% of meal sodium share -> green; <= 100% -> yellow; > 100% -> red. */
    mealGreenRatio: 0.65,
    mealYellowRatio: 1.0,
    dailyYellowRatio: 0.85,
    dailyRedRatio: 1.0,
  },

  ckd: {
    potassium: {
      /** <= 55% of meal potassium share -> green; <= 85% -> yellow; > 85% -> red. */
      mealGreenRatio: 0.55,
      mealYellowRatio: 0.85,
      dailyYellowRatio: 0.85,
      dailyRedRatio: 1.0,
    },
    phosphorus: {
      /** <= 65% of meal phosphorus share -> green; <= 100% -> yellow; > 100% -> red. */
      mealGreenRatio: 0.65,
      mealYellowRatio: 1.0,
      dailyYellowRatio: 0.85,
      dailyRedRatio: 1.0,
    },
    sodium: {
      mealGreenRatio: 0.65,
      mealYellowRatio: 1.0,
      dailyYellowRatio: 0.85,
      dailyRedRatio: 1.0,
    },
    protein: {
      /** Protein is moderated per meal (~40% of daily non-dialysis allowance). */
      mealShare: 0.4,
      mealGreenRatio: 0.85,
      mealYellowRatio: 1.15,
      dailyYellowRatio: 0.9,
      dailyRedRatio: 1.08,
    },
  },
} as const;

export const MEDICAL_DISCLAIMER_AR =
  "تقييم غذائي إرشادي لتنظيم الأكل اليومي ولا يغني عن استشارة الطبيب أو تعديل خطة العلاج.";

export const INSULIN_BALANCE_NOTE_AR =
  "تنبيه لطيف لمستخدمي الإنسولين: الهدف هو الاعتدال في النشويات وعدم قطعها تماماً لتفادي هبوط السكر.";
