import { eq } from "drizzle-orm";
import type { Database } from "@/db";
import { patientLimits, patients } from "@/db/schema";

export interface ProvisionPatientInput {
  caregiverId: string;
  displayName: string;
  disclaimerAcceptedAt: Date;
}

export interface ProvisionedPatient {
  id: string;
  displayName: string;
  disclaimerAcceptedAt: Date | null;
}

/**
 * Provisions the initial pre-dialysis patient record and reference default
 * limits for a newly registered caregiver. Idempotent if called more than once
 * for the same caregiver.
 */
export async function ensureCaregiverPatient(
  db: Database,
  input: ProvisionPatientInput,
): Promise<ProvisionedPatient> {
  return db.transaction(async (tx) => {
    const existing = await tx
      .select({
        id: patients.id,
        displayName: patients.displayName,
        disclaimerAcceptedAt: patients.disclaimerAcceptedAt,
      })
      .from(patients)
      .where(eq(patients.caregiverId, input.caregiverId))
      .limit(1);

    if (existing[0]) {
      const existingLimit = await tx
        .select({ id: patientLimits.id })
        .from(patientLimits)
        .where(eq(patientLimits.patientId, existing[0].id))
        .limit(1);

      if (!existingLimit[0]) {
        await tx.insert(patientLimits).values({
          patientId: existing[0].id,
        });
      }

      return existing[0];
    }

    const [createdPatient] = await tx
      .insert(patients)
      .values({
        caregiverId: input.caregiverId,
        displayName: input.displayName,
        isDialysis: false,
        disclaimerAcceptedAt: input.disclaimerAcceptedAt,
      })
      .returning({
        id: patients.id,
        displayName: patients.displayName,
        disclaimerAcceptedAt: patients.disclaimerAcceptedAt,
      });

    if (!createdPatient) {
      throw new Error("Failed to create initial patient profile.");
    }

    await tx.insert(patientLimits).values({
      patientId: createdPatient.id,
    });

    return createdPatient;
  });
}
