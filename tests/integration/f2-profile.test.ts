import { config } from "dotenv";
import { like } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { POST as registerPost } from "@/app/api/auth/register/route";
import { POST as createPassPost } from "@/app/api/patient-pass/create/route";
import { POST as redeemPassPost } from "@/app/api/patient-pass/redeem/route";
import {
  GET as getProfileGet,
  PATCH as patchProfilePatch,
} from "@/app/api/patient/profile/route";
import { closeDb, getDb } from "@/db";
import { users } from "@/db/schema";
import { resetAuthInstanceForTest } from "@/features/auth/auth";
import { resetRateLimitStoreForTest } from "@/features/auth/rate-limit";
import type { PatientProfileDto } from "@/features/patient-profile/service";

config({ path: ".env.local" });
config();

function extractCookieHeaderFromResponse(response: Response): string {
  const headersWithGetSetCookie = response.headers as Headers & {
    getSetCookie?: () => string[];
  };
  const setCookies =
    typeof headersWithGetSetCookie.getSetCookie === "function"
      ? headersWithGetSetCookie.getSetCookie()
      : response.headers.get("set-cookie")
        ? [response.headers.get("set-cookie")!]
        : [];

  return setCookies
    .map((entry) => entry.split(";")[0]?.trim())
    .filter(Boolean)
    .join("; ");
}

const hasDatabase = Boolean(process.env.DATABASE_URL);

describe.skipIf(!hasDatabase)(
  "F2 Integration — Patient Profile & Custom Limits API",
  () => {
    const runId = `f2_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const emailA = `${runId}_a@maak.test`;
    const emailB = `${runId}_b@maak.test`;
    const password = "MaakTestPassword!2026";

    let caregiverACookie = "";
    let caregiverBCookie = "";
    let patientACookie = "";

    beforeAll(() => {
      process.env.BETTER_AUTH_SECRET ??=
        "test-secret-key-with-at-least-thirty-two-characters";
      process.env.BETTER_AUTH_URL ??= "http://localhost:3000";
      process.env.NEXT_PUBLIC_APP_URL ??= "http://localhost:3000";
      resetAuthInstanceForTest();
      resetRateLimitStoreForTest();
    });

    afterAll(async () => {
      try {
        const db = getDb();
        await db.delete(users).where(like(users.email, `${runId}%@maak.test`));
      } finally {
        resetRateLimitStoreForTest();
        resetAuthInstanceForTest();
        await closeDb();
      }
    });

    it("rejects unauthenticated GET and PATCH with 401", async () => {
      const getRes = await getProfileGet(
        new Request("http://localhost:3000/api/patient/profile"),
      );
      expect(getRes.status).toBe(401);

      const patchRes = await patchProfilePatch(
        new Request("http://localhost:3000/api/patient/profile", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({}),
        }),
      );
      expect(patchRes.status).toBe(401);
    });

    it("allows Caregiver A to read and update health profile & custom doctor limits", async () => {
      const regA = await registerPost(
        new Request("http://localhost:3000/api/auth/register", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: "علي",
            email: emailA,
            password,
            patientDisplayName: "الوالدة",
            disclaimerAccepted: true,
          }),
        }),
      );
      expect(regA.status).toBe(201);
      caregiverACookie = extractCookieHeaderFromResponse(regA);

      // Initial GET returns default reference profile
      const initialGet = await getProfileGet(
        new Request("http://localhost:3000/api/patient/profile", {
          headers: { cookie: caregiverACookie },
        }),
      );
      expect(initialGet.status).toBe(200);
      const initialData = (await initialGet.json()) as {
        profile: PatientProfileDto;
        canEdit: boolean;
      };
      expect(initialData.canEdit).toBe(true);
      expect(initialData.profile.isDialysis).toBe(false);
      expect(initialData.profile.limits.source).toBe("reference_default");

      // Caregiver updates CKD percent to 27% and custom doctor potassium limit
      const patchRes = await patchProfilePatch(
        new Request("http://localhost:3000/api/patient/profile", {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            cookie: caregiverACookie,
          },
          body: JSON.stringify({
            displayName: "الوالدة أم علي",
            hasDiabetes: true,
            diabetesTreatment: "insulin",
            hasHypertension: true,
            hasCkd: true,
            ckdStage: "stage_4",
            ckdFunctionPercent: 27,
            isDialysis: false,
            limits: {
              dailyCarbsG: 140,
              mealCarbsG: 40,
              dailySodiumMg: 1400,
              dailyPotassiumMg: 1800,
              dailyPhosphorusMg: 750,
              dailyProteinG: 50,
              glucoseLowMgDl: 70,
              glucoseHighMgDl: 250,
              source: "doctor_custom",
            },
          }),
        }),
      );
      expect(patchRes.status).toBe(200);
      const patched = (await patchRes.json()) as {
        profile: PatientProfileDto;
      };
      expect(patched.profile.displayName).toBe("الوالدة أم علي");
      expect(patched.profile.ckdFunctionPercent).toBe(27);
      expect(patched.profile.limits.dailyPotassiumMg).toBe(1800);
      expect(patched.profile.limits.source).toBe("doctor_custom");
    });

    it("blocks isDialysis = true with HTTP 422 and rejects invalid numeric limits with 400", async () => {
      const dialysisRes = await patchProfilePatch(
        new Request("http://localhost:3000/api/patient/profile", {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            cookie: caregiverACookie,
          },
          body: JSON.stringify({
            displayName: "الوالدة أم علي",
            hasDiabetes: true,
            diabetesTreatment: "insulin",
            hasHypertension: true,
            hasCkd: true,
            ckdStage: "stage_4",
            ckdFunctionPercent: 27,
            isDialysis: true,
            limits: {
              dailyCarbsG: 150,
              mealCarbsG: 45,
              dailySodiumMg: 1500,
              dailyPotassiumMg: 2000,
              dailyPhosphorusMg: 800,
              dailyProteinG: 55,
              glucoseLowMgDl: 70,
              glucoseHighMgDl: 250,
              source: "reference_default",
            },
          }),
        }),
      );
      expect(dialysisRes.status).toBe(422);
      const dialysisBody = (await dialysisRes.json()) as { code?: string };
      expect(dialysisBody.code).toBe("DIALYSIS_OUT_OF_SCOPE");

      const invalidLimitsRes = await patchProfilePatch(
        new Request("http://localhost:3000/api/patient/profile", {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            cookie: caregiverACookie,
          },
          body: JSON.stringify({
            displayName: "الوالدة أم علي",
            hasDiabetes: true,
            diabetesTreatment: "insulin",
            hasHypertension: true,
            hasCkd: true,
            ckdStage: "stage_4",
            ckdFunctionPercent: 150,
            isDialysis: false,
            limits: {
              dailyCarbsG: -10,
              mealCarbsG: 45,
              dailySodiumMg: 1500,
              dailyPotassiumMg: 2000,
              dailyPhosphorusMg: 800,
              dailyProteinG: 55,
              glucoseLowMgDl: 70,
              glucoseHighMgDl: 250,
              source: "doctor_custom",
            },
          }),
        }),
      );
      expect(invalidLimitsRes.status).toBe(400);
    });

    it("allows Patient session to GET read-only summary but blocks PATCH with 403", async () => {
      const passRes = await createPassPost(
        new Request("http://localhost:3000/api/patient-pass/create", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            cookie: caregiverACookie,
          },
          body: JSON.stringify({ deviceLabel: "Redmi Note 15 Pro" }),
        }),
      );
      expect(passRes.status).toBe(201);
      const { pairingCode } = (await passRes.json()) as { pairingCode: string };

      const redeemRes = await redeemPassPost(
        new Request("http://localhost:3000/api/patient-pass/redeem", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-forwarded-for": "198.51.100.55",
          },
          body: JSON.stringify({ pairingCode }),
        }),
      );
      expect(redeemRes.status).toBe(200);
      patientACookie = extractCookieHeaderFromResponse(redeemRes);

      // Patient can GET her own saved profile (read-only)
      const patientGet = await getProfileGet(
        new Request("http://localhost:3000/api/patient/profile", {
          headers: { cookie: patientACookie },
        }),
      );
      expect(patientGet.status).toBe(200);
      const patientData = (await patientGet.json()) as {
        profile: PatientProfileDto;
        canEdit: boolean;
      };
      expect(patientData.canEdit).toBe(false);
      expect(patientData.profile.ckdFunctionPercent).toBe(27);
      expect(patientData.profile.limits.dailyPotassiumMg).toBe(1800);

      // Patient cannot PATCH her profile -> 403 Forbidden
      const patientPatch = await patchProfilePatch(
        new Request("http://localhost:3000/api/patient/profile", {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            cookie: patientACookie,
          },
          body: JSON.stringify({
            displayName: "تعديل غير مصرح",
            hasDiabetes: false,
            diabetesTreatment: "diet_only",
            hasHypertension: false,
            hasCkd: false,
            ckdStage: "none",
            ckdFunctionPercent: null,
            isDialysis: false,
            limits: {
              dailyCarbsG: 200,
              mealCarbsG: 60,
              dailySodiumMg: 2000,
              dailyPotassiumMg: 3000,
              dailyPhosphorusMg: 1000,
              dailyProteinG: 70,
              glucoseLowMgDl: 70,
              glucoseHighMgDl: 250,
              source: "doctor_custom",
            },
          }),
        }),
      );
      expect(patientPatch.status).toBe(403);
    });

    it("isolates profiles strictly between Caregiver A and Caregiver B", async () => {
      const regB = await registerPost(
        new Request("http://localhost:3000/api/auth/register", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: "مرافق ب",
            email: emailB,
            password,
            patientDisplayName: "الوالد أبو سامي",
            disclaimerAccepted: true,
          }),
        }),
      );
      expect(regB.status).toBe(201);
      caregiverBCookie = extractCookieHeaderFromResponse(regB);

      const getB = await getProfileGet(
        new Request("http://localhost:3000/api/patient/profile", {
          headers: { cookie: caregiverBCookie },
        }),
      );
      expect(getB.status).toBe(200);
      const dataB = (await getB.json()) as { profile: PatientProfileDto };
      expect(dataB.profile.displayName).toBe("الوالد أبو سامي");
      expect(dataB.profile.limits.dailyPotassiumMg).toBe(2000);
    });
  },
);
