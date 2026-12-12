import { describe, expect, it } from "vitest";
import { computeReferenceLimits } from "@/features/patient-profile/defaults";
import {
  evaluateMeal,
  evaluateQuickVerdict,
  scaleNutrients,
  strictestVerdict,
  sumNutrients,
} from "@/features/rules-engine/engine";
import type {
  PatientRuleProfile,
  PortionCandidate,
} from "@/features/rules-engine/types";

function makePrimaryProfile(
  overrides: Partial<PatientRuleProfile> = {},
): PatientRuleProfile {
  const baseFlags = {
    hasDiabetes: overrides.hasDiabetes ?? true,
    diabetesTreatment: overrides.diabetesTreatment ?? ("insulin" as const),
    hasHypertension: overrides.hasHypertension ?? true,
    hasCkd: overrides.hasCkd ?? true,
    ckdStage: overrides.ckdStage ?? ("stage_4" as const),
  };

  return {
    ...baseFlags,
    ckdFunctionPercent:
      overrides.ckdFunctionPercent !== undefined
        ? overrides.ckdFunctionPercent
        : 27,
    isDialysis: false,
    limits: overrides.limits ?? computeReferenceLimits(baseFlags),
  };
}

const MUJADDARA_PORTIONS: PortionCandidate[] = [
  {
    id: "p-half",
    labelAr: "نصف صحن",
    grams: 130,
    carbsG: 26,
    sodiumMg: 210,
    potassiumMg: 310,
    phosphorusMg: 145,
    proteinG: 7.5,
    calories: 185,
    isDefault: true,
  },
  {
    id: "p-small",
    labelAr: "صحن صغير",
    grams: 200,
    carbsG: 40,
    sodiumMg: 325,
    potassiumMg: 475,
    phosphorusMg: 220,
    proteinG: 11.5,
    calories: 285,
  },
  {
    id: "p-medium",
    labelAr: "صحن وسط",
    grams: 280,
    carbsG: 56,
    sodiumMg: 455,
    potassiumMg: 665,
    phosphorusMg: 310,
    proteinG: 16,
    calories: 400,
  },
];

const NABULSI_CHEESE_PORTIONS: PortionCandidate[] = [
  {
    id: "c-small",
    labelAr: "قطعة صغيرة (30غ)",
    grams: 30,
    carbsG: 0.6,
    sodiumMg: 340,
    potassiumMg: 32,
    phosphorusMg: 120,
    proteinG: 5.4,
    calories: 85,
    isDefault: true,
  },
  {
    id: "c-double",
    labelAr: "قطعتان (60غ)",
    grams: 60,
    carbsG: 1.2,
    sodiumMg: 680,
    potassiumMg: 64,
    phosphorusMg: 240,
    proteinG: 10.8,
    calories: 170,
  },
];

describe("Multi-Condition Rules Engine (0 AI)", () => {
  it("resolves strictestVerdict with red > yellow > green", () => {
    expect(strictestVerdict("green", "green")).toBe("green");
    expect(strictestVerdict("green", "yellow", "green")).toBe("yellow");
    expect(strictestVerdict("yellow", "red", "green")).toBe("red");
    expect(strictestVerdict()).toBe("green");
  });

  it("scales and sums nutrient totals accurately", () => {
    const scaled = scaleNutrients(MUJADDARA_PORTIONS[0], 1.5);
    expect(scaled.carbsG).toBe(39);
    expect(scaled.sodiumMg).toBe(315);

    const combined = sumNutrients([
      MUJADDARA_PORTIONS[0],
      NABULSI_CHEESE_PORTIONS[0],
    ]);
    expect(combined.carbsG).toBe(26.6);
    expect(combined.sodiumMg).toBe(550);
    expect(combined.potassiumMg).toBe(342);
  });

  it("evaluates Mujaddara across household portions and suggests the largest safe portion", () => {
    const profile = makePrimaryProfile();

    // Half plate -> green across all 3 conditions
    const half = evaluateMeal({
      profile,
      mealTotals: MUJADDARA_PORTIONS[0],
      selectedPortionId: "p-half",
      availablePortions: MUJADDARA_PORTIONS,
    });
    expect(half.overallVerdict).toBe("green");
    expect(half.conditions).toHaveLength(3);
    expect(half.conditions.every((c) => c.verdict === "green")).toBe(true);
    expect(half.suggestedPortion).toBeNull();

    // Small plate -> yellow, suggests half plate (green)
    const small = evaluateMeal({
      profile,
      mealTotals: MUJADDARA_PORTIONS[1],
      selectedPortionId: "p-small",
      availablePortions: MUJADDARA_PORTIONS,
    });
    expect(small.overallVerdict).toBe("yellow");
    expect(small.suggestedPortion?.portionId).toBe("p-half");
    expect(small.suggestedPortion?.verdict).toBe("green");

    // Medium plate -> red (high carbs + high potassium + high phosphorus), suggests half plate (green)
    const medium = evaluateMeal({
      profile,
      mealTotals: MUJADDARA_PORTIONS[2],
      selectedPortionId: "p-medium",
      availablePortions: MUJADDARA_PORTIONS,
    });
    expect(medium.overallVerdict).toBe("red");
    expect(
      medium.conditions.find((c) => c.condition === "diabetes")?.verdict,
    ).toBe("red");
    expect(medium.conditions.find((c) => c.condition === "ckd")?.verdict).toBe(
      "red",
    );
    expect(medium.suggestedPortion?.portionId).toBe("p-half");
    expect(medium.suggestedPortion?.verdict).toBe("green");
  });

  it("flags salty cheese as red for HTN and CKD even when carbs are near zero", () => {
    const profile = makePrimaryProfile();

    const result = evaluateMeal({
      profile,
      mealTotals: NABULSI_CHEESE_PORTIONS[1],
      selectedPortionId: "c-double",
      availablePortions: NABULSI_CHEESE_PORTIONS,
    });

    expect(result.overallVerdict).toBe("red");
    expect(
      result.conditions.find((c) => c.condition === "diabetes")?.verdict,
    ).toBe("green");
    expect(
      result.conditions.find((c) => c.condition === "hypertension")?.verdict,
    ).toBe("red");
    expect(result.conditions.find((c) => c.condition === "ckd")?.verdict).toBe(
      "red",
    );

    // Since no green portion exists, suggests the largest yellow portion (30g)
    expect(result.suggestedPortion?.portionId).toBe("c-small");
    expect(result.suggestedPortion?.verdict).toBe("yellow");
  });

  it("enforces the insulin safety guardrail and never mentions insulin dosing or zero-carb advice", () => {
    const insulinProfile = makePrimaryProfile({
      diabetesTreatment: "insulin",
    });

    // Very low carb item -> reminds insulin user not to cut carbs completely
    const lowCarbResult = evaluateMeal({
      profile: insulinProfile,
      mealTotals: NABULSI_CHEESE_PORTIONS[0],
    });
    expect(lowCarbResult.insulinSafetyNoteAr).toBeTruthy();
    expect(lowCarbResult.insulinSafetyNoteAr).toContain("الاعتدال");
    expect(lowCarbResult.insulinSafetyNoteAr).toContain("هبوط السكر");

    // High carb item -> also shows insulin balance note, never advises zero carbs or dosing
    const highCarbResult = evaluateMeal({
      profile: insulinProfile,
      mealTotals: MUJADDARA_PORTIONS[2],
    });
    expect(highCarbResult.insulinSafetyNoteAr).toBeTruthy();

    const combinedText = [
      lowCarbResult.headlineAr,
      lowCarbResult.summaryAr,
      lowCarbResult.insulinSafetyNoteAr ?? "",
      ...lowCarbResult.conditions.map((c) => c.reasonAr),
      highCarbResult.headlineAr,
      highCarbResult.summaryAr,
      highCarbResult.insulinSafetyNoteAr ?? "",
      ...highCarbResult.conditions.map((c) => c.reasonAr),
    ].join(" ");

    // Must never calculate or suggest insulin doses
    expect(combinedText).not.toMatch(/وحدة إنسولين|جرعة|زيدي الإنسولين|قللي الإنسولين/);
    // Must never tell patient to eliminate carbs completely
    expect(combinedText).not.toMatch(/اقطعي النشويات|امتنعي عن النشويات تماماً|صفر نشويات/);

    // Non-insulin user should not receive the insulin-specific note
    const oralProfile = makePrimaryProfile({ diabetesTreatment: "oral" });
    const oralResult = evaluateMeal({
      profile: oralProfile,
      mealTotals: NABULSI_CHEESE_PORTIONS[0],
    });
    expect(oralResult.insulinSafetyNoteAr).toBeNull();
  });

  it("escalates verdict when todayConsumed approaches or exceeds daily budget", () => {
    const profile = makePrimaryProfile();

    // Half plate Mujaddara is normally green when todayConsumed is zero
    const freshDay = evaluateMeal({
      profile,
      mealTotals: MUJADDARA_PORTIONS[0],
    });
    expect(freshDay.overallVerdict).toBe("green");

    // When patient already consumed 1800mg potassium today (daily limit 2000mg),
    // adding 310mg pushes projected potassium to 2110mg (>100%) -> red!
    const lateDay = evaluateMeal({
      profile,
      mealTotals: MUJADDARA_PORTIONS[0],
      todayConsumed: {
        carbsG: 70,
        sodiumMg: 600,
        potassiumMg: 1800,
        phosphorusMg: 300,
        proteinG: 20,
      },
    });
    expect(lateDay.overallVerdict).toBe("red");
    expect(lateDay.conditions.find((c) => c.condition === "ckd")?.verdict).toBe(
      "red",
    );
    expect(lateDay.projectedBudget.potassiumMg.projectedTotal).toBe(2110);
    expect(lateDay.projectedBudget.potassiumMg.status).toBe("red");
  });

  it("responds immediately to custom doctor limits", () => {
    const baseProfile = makePrimaryProfile();
    // Stricter doctor-prescribed daily sodium limit (900mg -> 300mg per meal)
    const strictProfile = makePrimaryProfile({
      limits: {
        ...baseProfile.limits,
        dailySodiumMg: 900,
        source: "doctor_custom",
      },
    });

    // 340mg sodium was yellow under 1500mg limit, becomes red under 900mg limit
    const result = evaluateMeal({
      profile: strictProfile,
      mealTotals: NABULSI_CHEESE_PORTIONS[0],
    });
    expect(result.overallVerdict).toBe("red");
    expect(
      result.conditions.find((c) => c.condition === "hypertension")?.verdict,
    ).toBe("red");
  });

  it("respects disabled conditions and handles zero active conditions cleanly", () => {
    const diabetesOnlyProfile = makePrimaryProfile({
      hasDiabetes: true,
      hasHypertension: false,
      hasCkd: false,
      ckdStage: "none",
      ckdFunctionPercent: null,
    });

    // Salty cheese (low carb) is green when HTN and CKD are both disabled
    const result = evaluateMeal({
      profile: diabetesOnlyProfile,
      mealTotals: NABULSI_CHEESE_PORTIONS[1],
    });
    expect(result.overallVerdict).toBe("green");
    expect(result.conditions).toHaveLength(1);
    expect(result.conditions[0]?.condition).toBe("diabetes");

    const noConditionProfile = makePrimaryProfile({
      hasDiabetes: false,
      hasHypertension: false,
      hasCkd: false,
      ckdStage: "none",
      ckdFunctionPercent: null,
    });
    const neutral = evaluateMeal({
      profile: noConditionProfile,
      mealTotals: MUJADDARA_PORTIONS[2],
    });
    expect(neutral.overallVerdict).toBe("green");
    expect(neutral.conditions).toHaveLength(0);
  });

  it("returns null suggestedPortion when no safer portion exists", () => {
    const profile = makePrimaryProfile();
    const result = evaluateMeal({
      profile,
      mealTotals: NABULSI_CHEESE_PORTIONS[1],
      selectedPortionId: "c-double",
      availablePortions: [NABULSI_CHEESE_PORTIONS[1]],
    });
    expect(result.overallVerdict).toBe("red");
    expect(result.suggestedPortion).toBeNull();
  });

  it("picks the largest green portion when multiple green portions exist", () => {
    const profile = makePrimaryProfile();
    const portions: PortionCandidate[] = [
      {
        id: "tiny",
        labelAr: "ملعقة",
        grams: 30,
        carbsG: 5,
        sodiumMg: 40,
        potassiumMg: 60,
        phosphorusMg: 30,
        proteinG: 2,
      },
      {
        id: "safe-larger",
        labelAr: "نصف صحن",
        grams: 130,
        carbsG: 25,
        sodiumMg: 200,
        potassiumMg: 280,
        phosphorusMg: 130,
        proteinG: 7,
      },
      {
        id: "too-big",
        labelAr: "صحن كبير",
        grams: 320,
        carbsG: 65,
        sodiumMg: 550,
        potassiumMg: 700,
        phosphorusMg: 330,
        proteinG: 18,
      },
    ];

    const result = evaluateMeal({
      profile,
      mealTotals: portions[2],
      selectedPortionId: "too-big",
      availablePortions: portions,
    });

    expect(result.overallVerdict).toBe("red");
    expect(result.suggestedPortion?.portionId).toBe("safe-larger");
    expect(result.suggestedPortion?.verdict).toBe("green");
  });

  it("evaluates quick verdicts and falls back to yellow for missing portion", () => {
    const profile = makePrimaryProfile();
    expect(
      evaluateQuickVerdict({
        profile,
        portion: MUJADDARA_PORTIONS[0],
      }),
    ).toBe("green");
    expect(
      evaluateQuickVerdict({
        profile,
        portion: MUJADDARA_PORTIONS[2],
      }),
    ).toBe("red");
    expect(
      evaluateQuickVerdict({
        profile,
        portion: null,
      }),
    ).toBe("yellow");
  });
});
