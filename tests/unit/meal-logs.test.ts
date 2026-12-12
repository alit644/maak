import { describe, expect, it } from "vitest";
import {
  classifyBudgetUsage,
  computeDailyBudgetSummary,
  formatLevantTimeAr,
  inferMealTypeFromTime,
} from "@/features/meal-logs/budget";
import { createMealLogSchema } from "@/features/meal-logs/schemas";
import { computeReferenceLimits } from "@/features/patient-profile/defaults";
import { getLocalDayBounds } from "@/features/rules-engine/service";

const DEFAULT_LIMITS = computeReferenceLimits({
  hasDiabetes: true,
  diabetesTreatment: "insulin",
  hasHypertension: true,
  hasCkd: true,
  ckdStage: "stage_4",
});

describe("F5 Unit — Daily Meal Budget & Local Day Helpers", () => {
  it("classifies budget usage into comfortable, approaching (>=80%), and exceeded (>100%)", () => {
    expect(classifyBudgetUsage(0, 1500)).toBe("comfortable");
    expect(classifyBudgetUsage(1199, 1500)).toBe("comfortable");
    expect(classifyBudgetUsage(1200, 1500)).toBe("approaching");
    expect(classifyBudgetUsage(1500, 1500)).toBe("approaching");
    expect(classifyBudgetUsage(1501, 1500)).toBe("exceeded");
  });

  it("computes remaining budget bars accurately for all four tracked nutrients", () => {
    const summary = computeDailyBudgetSummary({
      consumed: {
        carbsG: 60,
        sodiumMg: 1250,
        potassiumMg: 2150,
        phosphorusMg: 320,
        proteinG: 24,
      },
      limits: DEFAULT_LIMITS,
      mealsCount: 2,
    });

    expect(summary.mealsCount).toBe(2);
    expect(summary.bars).toHaveLength(4);

    const carbs = summary.bars.find((b) => b.key === "carbsG")!;
    expect(carbs.remaining).toBe(90);
    expect(carbs.percentUsed).toBe(40);
    expect(carbs.status).toBe("comfortable");
    expect(carbs.statusLabelAr).toBe("مريح");

    const sodium = summary.bars.find((b) => b.key === "sodiumMg")!;
    expect(sodium.remaining).toBe(250);
    expect(sodium.status).toBe("approaching");
    expect(sodium.statusLabelAr).toBe("اقتربتِ من الحد");

    const potassium = summary.bars.find((b) => b.key === "potassiumMg")!;
    expect(potassium.remaining).toBe(0);
    expect(potassium.status).toBe("exceeded");
    expect(potassium.statusLabelAr).toBe("تجاوزتِ الحد");
  });

  it("infers meal types and formats timestamps in Levant local time (UTC+3)", () => {
    // 06:00 UTC = 09:00 Levant -> breakfast
    expect(inferMealTypeFromTime(new Date("2026-12-12T06:00:00.000Z"))).toBe(
      "breakfast",
    );
    // 11:00 UTC = 14:00 Levant -> lunch
    expect(inferMealTypeFromTime(new Date("2026-12-12T11:00:00.000Z"))).toBe(
      "lunch",
    );
    // 17:30 UTC = 20:30 Levant -> dinner
    expect(inferMealTypeFromTime(new Date("2026-12-12T17:30:00.000Z"))).toBe(
      "dinner",
    );
    // 22:00 UTC = 01:00 Levant -> snack
    expect(inferMealTypeFromTime(new Date("2026-12-12T22:00:00.000Z"))).toBe(
      "snack",
    );

    expect(formatLevantTimeAr("2026-12-12T11:05:00.000Z")).toBe("2:05 م");
    expect(formatLevantTimeAr("2026-12-12T05:30:00.000Z")).toBe("8:30 ص");
  });

  it("computes local Levant day boundaries cleanly across UTC midnight", () => {
    // 2026-12-11T22:30:00Z is 2026-12-12 01:30 AM in Levant (UTC+3)
    const { start, end } = getLocalDayBounds(
      new Date("2026-12-11T22:30:00.000Z"),
    );
    expect(start.toISOString()).toBe("2026-12-11T21:00:00.000Z");
    expect(end.toISOString()).toBe("2026-12-12T21:00:00.000Z");
  });

  it("validates createMealLogSchema inputs strictly", () => {
    const valid = createMealLogSchema.safeParse({
      mealType: "lunch",
      items: [
        {
          foodId: "00000000-0000-4000-8000-000000000001",
          portionId: "00000000-0000-4000-8000-000000000002",
          quantity: 1,
        },
      ],
    });
    expect(valid.success).toBe(true);

    const emptyItems = createMealLogSchema.safeParse({ items: [] });
    expect(emptyItems.success).toBe(false);
  });
});
