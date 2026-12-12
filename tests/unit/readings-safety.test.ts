import { describe, expect, it } from "vitest";
import { evaluateReadingSafety } from "@/features/readings/safety";
import { createHealthReadingSchema } from "@/features/readings/schemas";

describe("F6 Unit — Reading Safety Evaluator & Validation", () => {
  it("evaluates critical glucose boundaries (69, 70, 249, 250, 500)", () => {
    const low69 = evaluateReadingSafety({
      readingType: "glucose",
      glucoseMgDl: 69,
    });
    expect(low69.alertLevel).toBe("critical_low");
    expect(low69.isCritical).toBe(true);

    const ok70 = evaluateReadingSafety({
      readingType: "glucose",
      glucoseMgDl: 70,
    });
    expect(ok70.alertLevel).toBe("normal");
    expect(ok70.isCritical).toBe(false);

    const warn249 = evaluateReadingSafety({
      readingType: "glucose",
      glucoseMgDl: 249,
    });
    expect(warn249.alertLevel).toBe("warning");
    expect(warn249.isCritical).toBe(false);

    const high250 = evaluateReadingSafety({
      readingType: "glucose",
      glucoseMgDl: 250,
    });
    expect(high250.alertLevel).toBe("critical_high");
    expect(high250.isCritical).toBe(true);

    const high500 = evaluateReadingSafety({
      readingType: "glucose",
      glucoseMgDl: 500,
    });
    expect(high500.alertLevel).toBe("critical_high");
    expect(high500.isCritical).toBe(true);
  });

  it("respects custom patient glucose thresholds from profile", () => {
    const custom = evaluateReadingSafety(
      { readingType: "glucose", glucoseMgDl: 225 },
      { glucoseLowMgDl: 75, glucoseHighMgDl: 220 },
    );
    expect(custom.alertLevel).toBe("critical_high");
    expect(custom.isCritical).toBe(true);

    const customLow = evaluateReadingSafety(
      { readingType: "glucose", glucoseMgDl: 72 },
      { glucoseLowMgDl: 75, glucoseHighMgDl: 220 },
    );
    expect(customLow.alertLevel).toBe("critical_low");
  });

  it("evaluates blood pressure thresholds including 180/120 emergency boundary", () => {
    expect(
      evaluateReadingSafety({
        readingType: "blood_pressure",
        systolicMmhg: 120,
        diastolicMmhg: 78,
      }).alertLevel,
    ).toBe("normal");

    expect(
      evaluateReadingSafety({
        readingType: "blood_pressure",
        systolicMmhg: 145,
        diastolicMmhg: 92,
      }).alertLevel,
    ).toBe("warning");

    const crisisSys = evaluateReadingSafety({
      readingType: "blood_pressure",
      systolicMmhg: 180,
      diastolicMmhg: 100,
    });
    expect(crisisSys.alertLevel).toBe("critical_high");
    expect(crisisSys.isCritical).toBe(true);

    const crisisDia = evaluateReadingSafety({
      readingType: "blood_pressure",
      systolicMmhg: 165,
      diastolicMmhg: 120,
    });
    expect(crisisDia.alertLevel).toBe("critical_high");
    expect(crisisDia.isCritical).toBe(true);
  });

  it("never suggests or mentions insulin or medication doses in any safety guidance", () => {
    const samples = [
      evaluateReadingSafety({ readingType: "glucose", glucoseMgDl: 55 }),
      evaluateReadingSafety({ readingType: "glucose", glucoseMgDl: 130 }),
      evaluateReadingSafety({ readingType: "glucose", glucoseMgDl: 210 }),
      evaluateReadingSafety({ readingType: "glucose", glucoseMgDl: 500 }),
      evaluateReadingSafety({
        readingType: "blood_pressure",
        systolicMmhg: 190,
        diastolicMmhg: 125,
      }),
    ];

    const allText = samples
      .map((s) => `${s.titleAr} ${s.messageAr}`)
      .join(" ");

    expect(allText).not.toMatch(/جرعة|وحدة إنسولين|زيدي الإنسولين|قللي الإنسولين|حبة إضافية/);
  });

  it("validates logical glucose and BP ranges strictly via Zod", () => {
    expect(
      createHealthReadingSchema.safeParse({
        readingType: "glucose",
        glucoseMgDl: 19,
        glucoseContext: "fasting",
      }).success,
    ).toBe(false);

    expect(
      createHealthReadingSchema.safeParse({
        readingType: "glucose",
        glucoseMgDl: 901,
        glucoseContext: "random",
      }).success,
    ).toBe(false);

    expect(
      createHealthReadingSchema.safeParse({
        readingType: "blood_pressure",
        systolicMmhg: 110,
        diastolicMmhg: 120,
      }).success,
    ).toBe(false);

    expect(
      createHealthReadingSchema.safeParse({
        readingType: "blood_pressure",
        systolicMmhg: 135,
        diastolicMmhg: 85,
        pulseBpm: 72,
      }).success,
    ).toBe(true);
  });
});
