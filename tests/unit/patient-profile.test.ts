import { describe, expect, it } from "vitest";
import {
  computeReferenceLimits,
  suggestCkdStageFromPercent,
} from "@/features/patient-profile/defaults";
import {
  DIALYSIS_OUT_OF_SCOPE_MESSAGE,
  updatePatientProfileSchema,
} from "@/features/patient-profile/schemas";

describe("F2 Unit — computeReferenceLimits & CKD stage helper", () => {
  it("computes conservative KDIGO/ADA defaults for insulin diabetes + hypertension + CKD Stage 4", () => {
    const limits = computeReferenceLimits({
      hasDiabetes: true,
      diabetesTreatment: "insulin",
      hasHypertension: true,
      hasCkd: true,
      ckdStage: "stage_4",
    });

    expect(limits).toEqual({
      dailyCarbsG: 150,
      mealCarbsG: 45,
      dailySodiumMg: 1500,
      dailyPotassiumMg: 2000,
      dailyPhosphorusMg: 800,
      dailyProteinG: 55,
      glucoseLowMgDl: 70,
      glucoseHighMgDl: 250,
      source: "reference_default",
    });
  });

  it("scales potassium, phosphorus, and protein progressively across CKD stages 3a -> 3b -> 4", () => {
    const stage3a = computeReferenceLimits({
      hasDiabetes: false,
      diabetesTreatment: "diet_only",
      hasHypertension: false,
      hasCkd: true,
      ckdStage: "stage_3a",
    });
    const stage3b = computeReferenceLimits({
      hasDiabetes: false,
      diabetesTreatment: "diet_only",
      hasHypertension: false,
      hasCkd: true,
      ckdStage: "stage_3b",
    });
    const stage4 = computeReferenceLimits({
      hasDiabetes: false,
      diabetesTreatment: "diet_only",
      hasHypertension: false,
      hasCkd: true,
      ckdStage: "stage_4",
    });

    expect(stage3a.dailyPotassiumMg).toBeGreaterThan(stage3b.dailyPotassiumMg);
    expect(stage3b.dailyPotassiumMg).toBeGreaterThan(stage4.dailyPotassiumMg);
    expect(stage3a.dailyPhosphorusMg).toBeGreaterThan(stage4.dailyPhosphorusMg);
    expect(stage3a.dailyProteinG).toBeGreaterThan(stage4.dailyProteinG);
    expect(stage4.dailySodiumMg).toBe(1500);
  });

  it("relaxes kidney minerals when CKD and hypertension are inactive", () => {
    const limits = computeReferenceLimits({
      hasDiabetes: true,
      diabetesTreatment: "oral",
      hasHypertension: false,
      hasCkd: false,
      ckdStage: "none",
    });

    expect(limits.dailyCarbsG).toBe(150);
    expect(limits.dailySodiumMg).toBe(2300);
    expect(limits.dailyPotassiumMg).toBe(3500);
    expect(limits.dailyPhosphorusMg).toBe(1200);
    expect(limits.dailyProteinG).toBe(75);
  });

  it("suggests the right pre-dialysis CKD stage from kidney function percentage", () => {
    expect(suggestCkdStageFromPercent(27)).toBe("stage_4");
    expect(suggestCkdStageFromPercent(38)).toBe("stage_3b");
    expect(suggestCkdStageFromPercent(52)).toBe("stage_3a");
    expect(suggestCkdStageFromPercent(null)).toBe("stage_4");
  });
});

describe("F2 Unit — updatePatientProfileSchema medical & validation guardrails", () => {
  const validPayload = {
    displayName: "الوالدة أم علي",
    hasDiabetes: true,
    diabetesTreatment: "insulin" as const,
    hasHypertension: true,
    hasCkd: true,
    ckdStage: "stage_4" as const,
    ckdFunctionPercent: 27,
    isDialysis: false as const,
    limits: {
      dailyCarbsG: 150,
      mealCarbsG: 45,
      dailySodiumMg: 1500,
      dailyPotassiumMg: 2000,
      dailyPhosphorusMg: 800,
      dailyProteinG: 55,
      glucoseLowMgDl: 70,
      glucoseHighMgDl: 250,
      source: "reference_default" as const,
    },
  };

  it("accepts a valid pre-dialysis profile", () => {
    const result = updatePatientProfileSchema.safeParse(validPayload);
    expect(result.success).toBe(true);
  });

  it("strictly rejects isDialysis = true with a clear medical out-of-scope message", () => {
    const result = updatePatientProfileSchema.safeParse({
      ...validPayload,
      isDialysis: true,
    });

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0]?.message).toBe(
        DIALYSIS_OUT_OF_SCOPE_MESSAGE,
      );
    }
  });

  it("rejects zero/unsafe carbs floor, negative limits, inverted glucose alerts, and out-of-range kidney %", () => {
    // Hypoglycemia safety floor (< 60g daily carbs)
    expect(
      updatePatientProfileSchema.safeParse({
        ...validPayload,
        limits: { ...validPayload.limits, dailyCarbsG: 0 },
      }).success,
    ).toBe(false);

    // Negative sodium
    expect(
      updatePatientProfileSchema.safeParse({
        ...validPayload,
        limits: { ...validPayload.limits, dailySodiumMg: -500 },
      }).success,
    ).toBe(false);

    // Meal carbs exceeding daily carbs
    expect(
      updatePatientProfileSchema.safeParse({
        ...validPayload,
        limits: { ...validPayload.limits, dailyCarbsG: 120, mealCarbsG: 150 },
      }).success,
    ).toBe(false);

    // Inverted glucose alert thresholds
    expect(
      updatePatientProfileSchema.safeParse({
        ...validPayload,
        limits: {
          ...validPayload.limits,
          glucoseLowMgDl: 100,
          glucoseHighMgDl: 90,
        },
      }).success,
    ).toBe(false);

    // Kidney percent outside 1..100
    expect(
      updatePatientProfileSchema.safeParse({
        ...validPayload,
        ckdFunctionPercent: 0,
      }).success,
    ).toBe(false);
    expect(
      updatePatientProfileSchema.safeParse({
        ...validPayload,
        ckdFunctionPercent: 105,
      }).success,
    ).toBe(false);

    // CKD active without a chosen stage
    expect(
      updatePatientProfileSchema.safeParse({
        ...validPayload,
        hasCkd: true,
        ckdStage: "none",
      }).success,
    ).toBe(false);
  });
});
