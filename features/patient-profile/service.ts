import { and, eq } from "drizzle-orm";
import type { Database } from "@/db";
import { patientLimits, patients } from "@/db/schema";
import {
  computeReferenceLimits,
  type CkdStage,
  type DiabetesTreatment,
  type LimitSource,
  type PatientLimitsValues,
} from "@/features/patient-profile/defaults";
import type { UpdatePatientProfileInput } from "@/features/patient-profile/schemas";

export interface PatientProfileDto {
  id: string;
  displayName: string;
  hasDiabetes: boolean;
  diabetesTreatment: DiabetesTreatment;
  hasHypertension: boolean;
  hasCkd: boolean;
  ckdStage: CkdStage;
  ckdFunctionPercent: number | null;
  isDialysis: false;
  limits: PatientLimitsValues;
  updatedAt: string;
}

export async function getPatientProfileByPatientId(
  db: Database,
  patientId: string,
): Promise<PatientProfileDto | null> {
  const [patient] = await db
    .select({
      id: patients.id,
      displayName: patients.displayName,
      hasDiabetes: patients.hasDiabetes,
      diabetesTreatment: patients.diabetesTreatment,
      hasHypertension: patients.hasHypertension,
      hasCkd: patients.hasCkd,
      ckdStage: patients.ckdStage,
      ckdFunctionPercent: patients.ckdFunctionPercent,
      updatedAt: patients.updatedAt,
    })
    .from(patients)
    .where(eq(patients.id, patientId))
    .limit(1);

  if (!patient) {
    return null;
  }

  const [limitRow] = await db
    .select({
      dailyCarbsG: patientLimits.dailyCarbsG,
      mealCarbsG: patientLimits.mealCarbsG,
      dailySodiumMg: patientLimits.dailySodiumMg,
      dailyPotassiumMg: patientLimits.dailyPotassiumMg,
      dailyPhosphorusMg: patientLimits.dailyPhosphorusMg,
      dailyProteinG: patientLimits.dailyProteinG,
      glucoseLowMgDl: patientLimits.glucoseLowMgDl,
      glucoseHighMgDl: patientLimits.glucoseHighMgDl,
      source: patientLimits.source,
      updatedAt: patientLimits.updatedAt,
    })
    .from(patientLimits)
    .where(eq(patientLimits.patientId, patient.id))
    .limit(1);

  const limits: PatientLimitsValues = limitRow
    ? {
        dailyCarbsG: limitRow.dailyCarbsG,
        mealCarbsG: limitRow.mealCarbsG,
        dailySodiumMg: limitRow.dailySodiumMg,
        dailyPotassiumMg: limitRow.dailyPotassiumMg,
        dailyPhosphorusMg: limitRow.dailyPhosphorusMg,
        dailyProteinG: limitRow.dailyProteinG,
        glucoseLowMgDl: limitRow.glucoseLowMgDl,
        glucoseHighMgDl: limitRow.glucoseHighMgDl,
        source: limitRow.source as LimitSource,
      }
    : computeReferenceLimits({
        hasDiabetes: patient.hasDiabetes,
        diabetesTreatment: patient.diabetesTreatment,
        hasHypertension: patient.hasHypertension,
        hasCkd: patient.hasCkd,
        ckdStage: patient.ckdStage,
      });

  const latestUpdate =
    limitRow && limitRow.updatedAt > patient.updatedAt
      ? limitRow.updatedAt
      : patient.updatedAt;

  return {
    id: patient.id,
    displayName: patient.displayName,
    hasDiabetes: patient.hasDiabetes,
    diabetesTreatment: patient.diabetesTreatment,
    hasHypertension: patient.hasHypertension,
    hasCkd: patient.hasCkd,
    ckdStage: patient.ckdStage,
    ckdFunctionPercent: patient.ckdFunctionPercent,
    isDialysis: false,
    limits,
    updatedAt: latestUpdate.toISOString(),
  };
}

export async function updatePatientProfileForCaregiver(
  db: Database,
  params: {
    caregiverId: string;
    patientId: string;
    input: UpdatePatientProfileInput;
  },
): Promise<PatientProfileDto | null> {
  const { caregiverId, patientId, input } = params;
  const now = new Date();

  const normalizedCkdStage: CkdStage = input.hasCkd ? input.ckdStage : "none";
  const normalizedCkdPercent = input.hasCkd ? input.ckdFunctionPercent : null;

  return db.transaction(async (tx) => {
    const [updatedPatient] = await tx
      .update(patients)
      .set({
        displayName: input.displayName,
        hasDiabetes: input.hasDiabetes,
        diabetesTreatment: input.diabetesTreatment,
        hasHypertension: input.hasHypertension,
        hasCkd: input.hasCkd,
        ckdStage: normalizedCkdStage,
        ckdFunctionPercent: normalizedCkdPercent,
        isDialysis: false,
        updatedAt: now,
      })
      .where(
        and(eq(patients.id, patientId), eq(patients.caregiverId, caregiverId)),
      )
      .returning({
        id: patients.id,
        displayName: patients.displayName,
        hasDiabetes: patients.hasDiabetes,
        diabetesTreatment: patients.diabetesTreatment,
        hasHypertension: patients.hasHypertension,
        hasCkd: patients.hasCkd,
        ckdStage: patients.ckdStage,
        ckdFunctionPercent: patients.ckdFunctionPercent,
        updatedAt: patients.updatedAt,
      });

    if (!updatedPatient) {
      return null;
    }

    await tx
      .insert(patientLimits)
      .values({
        patientId: updatedPatient.id,
        dailyCarbsG: input.limits.dailyCarbsG,
        mealCarbsG: input.limits.mealCarbsG,
        dailySodiumMg: input.limits.dailySodiumMg,
        dailyPotassiumMg: input.limits.dailyPotassiumMg,
        dailyPhosphorusMg: input.limits.dailyPhosphorusMg,
        dailyProteinG: input.limits.dailyProteinG,
        glucoseLowMgDl: input.limits.glucoseLowMgDl,
        glucoseHighMgDl: input.limits.glucoseHighMgDl,
        source: input.limits.source,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: patientLimits.patientId,
        set: {
          dailyCarbsG: input.limits.dailyCarbsG,
          mealCarbsG: input.limits.mealCarbsG,
          dailySodiumMg: input.limits.dailySodiumMg,
          dailyPotassiumMg: input.limits.dailyPotassiumMg,
          dailyPhosphorusMg: input.limits.dailyPhosphorusMg,
          dailyProteinG: input.limits.dailyProteinG,
          glucoseLowMgDl: input.limits.glucoseLowMgDl,
          glucoseHighMgDl: input.limits.glucoseHighMgDl,
          source: input.limits.source,
          updatedAt: now,
        },
      });

    return {
      id: updatedPatient.id,
      displayName: updatedPatient.displayName,
      hasDiabetes: updatedPatient.hasDiabetes,
      diabetesTreatment: updatedPatient.diabetesTreatment,
      hasHypertension: updatedPatient.hasHypertension,
      hasCkd: updatedPatient.hasCkd,
      ckdStage: updatedPatient.ckdStage,
      ckdFunctionPercent: updatedPatient.ckdFunctionPercent,
      isDialysis: false,
      limits: { ...input.limits },
      updatedAt: now.toISOString(),
    };
  });
}
