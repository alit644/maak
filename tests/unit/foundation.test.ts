import { describe, expect, it } from "vitest";
import { cn } from "@/lib/utils";
import * as schema from "@/db/schema";

describe("Maak foundation smoke checks", () => {
  it("merges Tailwind class names cleanly via cn()", () => {
    expect(cn("px-4 py-2", "px-6")).toBe("py-2 px-6");
  });

  it("exports all MVP database tables from db/schema", () => {
    expect(schema.users).toBeDefined();
    expect(schema.patients).toBeDefined();
    expect(schema.patientLimits).toBeDefined();
    expect(schema.patientPairingTokens).toBeDefined();
    expect(schema.patientDeviceSessions).toBeDefined();
    expect(schema.foods).toBeDefined();
    expect(schema.foodPortions).toBeDefined();
    expect(schema.mealLogs).toBeDefined();
    expect(schema.mealLogItems).toBeDefined();
    expect(schema.healthReadings).toBeDefined();
  });
});
