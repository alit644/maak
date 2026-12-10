import { createHash, randomBytes } from "node:crypto";
import { and, desc, eq, gt, isNull } from "drizzle-orm";
import type { Database } from "@/db";
import {
  patientDeviceSessions,
  patientPairingTokens,
  patients,
} from "@/db/schema";
import { getAppUrl } from "@/lib/env";

export const PATIENT_SESSION_COOKIE_NAME = "maak_patient_session";
export const PAIRING_TOKEN_TTL_MS = 15 * 60 * 1000; // 15 minutes
export const PATIENT_SESSION_TTL_MS = 90 * 24 * 60 * 60 * 1000; // 90 days

export function generateOpaqueToken(byteLength = 32): string {
  return randomBytes(byteLength).toString("base64url");
}

export function hashToken(rawToken: string): string {
  return createHash("sha256").update(rawToken, "utf8").digest("hex");
}

export function isTokenExpired(expiresAt: Date, now: Date = new Date()): boolean {
  return expiresAt.getTime() <= now.getTime();
}

export function buildPairingUrl(pairingCode: string, appUrl?: string): string {
  const base = (appUrl ?? getAppUrl()).replace(/\/+$/, "");
  return `${base}/pair/${encodeURIComponent(pairingCode)}`;
}

export function getPatientSessionCookieOptions(expiresAt: Date) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: expiresAt,
  };
}

export type CreatePairingTokenResult =
  | {
      status: "ok";
      pairingCode: string;
      pairingUrl: string;
      expiresAt: Date;
      deviceLabel: string;
      patientId: string;
    }
  | { status: "forbidden" }
  | { status: "not_found" };

export async function createPairingToken(
  db: Database,
  input: {
    caregiverId: string;
    patientId?: string;
    deviceLabel: string;
    now?: Date;
    appUrl?: string;
  },
): Promise<CreatePairingTokenResult> {
  const now = input.now ?? new Date();
  let targetPatientId: string;

  if (input.patientId) {
    const [patient] = await db
      .select({
        id: patients.id,
        caregiverId: patients.caregiverId,
      })
      .from(patients)
      .where(eq(patients.id, input.patientId))
      .limit(1);

    if (!patient) {
      return { status: "not_found" };
    }

    if (patient.caregiverId !== input.caregiverId) {
      return { status: "forbidden" };
    }

    targetPatientId = patient.id;
  } else {
    const [patient] = await db
      .select({ id: patients.id })
      .from(patients)
      .where(eq(patients.caregiverId, input.caregiverId))
      .limit(1);

    if (!patient) {
      return { status: "not_found" };
    }

    targetPatientId = patient.id;
  }

  const pairingCode = generateOpaqueToken(24);
  const codeHash = hashToken(pairingCode);
  const expiresAt = new Date(now.getTime() + PAIRING_TOKEN_TTL_MS);

  await db.insert(patientPairingTokens).values({
    patientId: targetPatientId,
    codeHash,
    deviceLabel: input.deviceLabel,
    expiresAt,
  });

  return {
    status: "ok",
    pairingCode,
    pairingUrl: buildPairingUrl(pairingCode, input.appUrl),
    expiresAt,
    deviceLabel: input.deviceLabel,
    patientId: targetPatientId,
  };
}

export type InspectPairingTokenResult =
  | {
      status: "valid";
      patientDisplayName: string;
      deviceLabel: string;
      expiresAt: Date;
    }
  | { status: "expired" }
  | { status: "used" }
  | { status: "invalid" };

export async function inspectPairingToken(
  db: Database,
  pairingCode: string,
  now?: Date,
): Promise<InspectPairingTokenResult> {
  const trimmed = pairingCode.trim();
  if (trimmed.length < 16 || trimmed.length > 128) {
    return { status: "invalid" };
  }

  const codeHash = hashToken(trimmed);
  const [row] = await db
    .select({
      deviceLabel: patientPairingTokens.deviceLabel,
      expiresAt: patientPairingTokens.expiresAt,
      usedAt: patientPairingTokens.usedAt,
      patientDisplayName: patients.displayName,
    })
    .from(patientPairingTokens)
    .innerJoin(patients, eq(patientPairingTokens.patientId, patients.id))
    .where(eq(patientPairingTokens.codeHash, codeHash))
    .limit(1);

  if (!row) {
    return { status: "invalid" };
  }

  if (row.usedAt) {
    return { status: "used" };
  }

  const currentTime = now ?? new Date();
  if (isTokenExpired(row.expiresAt, currentTime)) {
    return { status: "expired" };
  }

  return {
    status: "valid",
    patientDisplayName: row.patientDisplayName,
    deviceLabel: row.deviceLabel,
    expiresAt: row.expiresAt,
  };
}

export type RedeemPairingTokenResult =
  | {
      status: "ok";
      sessionToken: string;
      sessionId: string;
      patientId: string;
      patientDisplayName: string;
      deviceLabel: string;
      expiresAt: Date;
    }
  | { status: "invalid" }
  | { status: "expired_or_used" };

export async function redeemPairingToken(
  db: Database,
  input: { pairingCode: string; now?: Date },
): Promise<RedeemPairingTokenResult> {
  const now = input.now ?? new Date();
  const codeHash = hashToken(input.pairingCode.trim());

  return db.transaction(async (tx) => {
    // Atomic single-use claim prevents replay/race conditions.
    const [claimed] = await tx
      .update(patientPairingTokens)
      .set({ usedAt: now })
      .where(
        and(
          eq(patientPairingTokens.codeHash, codeHash),
          isNull(patientPairingTokens.usedAt),
          gt(patientPairingTokens.expiresAt, now),
        ),
      )
      .returning({
        patientId: patientPairingTokens.patientId,
        deviceLabel: patientPairingTokens.deviceLabel,
      });

    if (!claimed) {
      const [existing] = await tx
        .select({ id: patientPairingTokens.id })
        .from(patientPairingTokens)
        .where(eq(patientPairingTokens.codeHash, codeHash))
        .limit(1);

      return existing ? { status: "expired_or_used" } : { status: "invalid" };
    }

    const [patient] = await tx
      .select({ displayName: patients.displayName })
      .from(patients)
      .where(eq(patients.id, claimed.patientId))
      .limit(1);

    if (!patient) {
      return { status: "invalid" };
    }

    const sessionToken = generateOpaqueToken(32);
    const tokenHash = hashToken(sessionToken);
    const expiresAt = new Date(now.getTime() + PATIENT_SESSION_TTL_MS);

    const [createdSession] = await tx
      .insert(patientDeviceSessions)
      .values({
        patientId: claimed.patientId,
        tokenHash,
        deviceLabel: claimed.deviceLabel,
        expiresAt,
        lastUsedAt: now,
      })
      .returning({
        id: patientDeviceSessions.id,
      });

    if (!createdSession) {
      throw new Error("Failed to create patient device session.");
    }

    return {
      status: "ok",
      sessionToken,
      sessionId: createdSession.id,
      patientId: claimed.patientId,
      patientDisplayName: patient.displayName,
      deviceLabel: claimed.deviceLabel,
      expiresAt,
    };
  });
}

export interface PatientDeviceSummary {
  id: string;
  deviceLabel: string;
  createdAt: Date;
  lastUsedAt: Date | null;
  expiresAt: Date;
  revokedAt: Date | null;
  isActive: boolean;
}

export async function listPatientDevices(
  db: Database,
  input: { caregiverId: string; patientId?: string; now?: Date },
): Promise<PatientDeviceSummary[]> {
  const now = input.now ?? new Date();

  const [patient] = input.patientId
    ? await db
        .select({ id: patients.id })
        .from(patients)
        .where(
          and(
            eq(patients.id, input.patientId),
            eq(patients.caregiverId, input.caregiverId),
          ),
        )
        .limit(1)
    : await db
        .select({ id: patients.id })
        .from(patients)
        .where(eq(patients.caregiverId, input.caregiverId))
        .limit(1);

  if (!patient) {
    return [];
  }

  const rows = await db
    .select({
      id: patientDeviceSessions.id,
      deviceLabel: patientDeviceSessions.deviceLabel,
      createdAt: patientDeviceSessions.createdAt,
      lastUsedAt: patientDeviceSessions.lastUsedAt,
      expiresAt: patientDeviceSessions.expiresAt,
      revokedAt: patientDeviceSessions.revokedAt,
    })
    .from(patientDeviceSessions)
    .where(eq(patientDeviceSessions.patientId, patient.id))
    .orderBy(desc(patientDeviceSessions.createdAt));

  return rows.map((row) => ({
    ...row,
    isActive: row.revokedAt === null && !isTokenExpired(row.expiresAt, now),
  }));
}

export type RevokePatientDeviceResult =
  | { status: "ok"; sessionId: string }
  | { status: "not_found" }
  | { status: "forbidden" };

export async function revokePatientDeviceSession(
  db: Database,
  input: { caregiverId: string; sessionId: string; now?: Date },
): Promise<RevokePatientDeviceResult> {
  const now = input.now ?? new Date();

  const [session] = await db
    .select({
      id: patientDeviceSessions.id,
      revokedAt: patientDeviceSessions.revokedAt,
      caregiverId: patients.caregiverId,
    })
    .from(patientDeviceSessions)
    .innerJoin(patients, eq(patientDeviceSessions.patientId, patients.id))
    .where(eq(patientDeviceSessions.id, input.sessionId))
    .limit(1);

  if (!session) {
    return { status: "not_found" };
  }

  if (session.caregiverId !== input.caregiverId) {
    return { status: "forbidden" };
  }

  if (!session.revokedAt) {
    await db
      .update(patientDeviceSessions)
      .set({ revokedAt: now })
      .where(eq(patientDeviceSessions.id, session.id));
  }

  return { status: "ok", sessionId: session.id };
}

export interface ResolvedPatientDeviceSession {
  sessionId: string;
  patientId: string;
  patientDisplayName: string;
  deviceLabel: string;
}

export async function resolvePatientDeviceSession(
  db: Database,
  rawCookieToken: string | null | undefined,
  now?: Date,
): Promise<ResolvedPatientDeviceSession | null> {
  if (!rawCookieToken) {
    return null;
  }

  const trimmed = rawCookieToken.trim();
  if (trimmed.length < 16 || trimmed.length > 256) {
    return null;
  }

  const currentTime = now ?? new Date();
  const tokenHash = hashToken(trimmed);
  const [session] = await db
    .select({
      sessionId: patientDeviceSessions.id,
      patientId: patientDeviceSessions.patientId,
      deviceLabel: patientDeviceSessions.deviceLabel,
      lastUsedAt: patientDeviceSessions.lastUsedAt,
      patientDisplayName: patients.displayName,
    })
    .from(patientDeviceSessions)
    .innerJoin(patients, eq(patientDeviceSessions.patientId, patients.id))
    .where(
      and(
        eq(patientDeviceSessions.tokenHash, tokenHash),
        isNull(patientDeviceSessions.revokedAt),
        gt(patientDeviceSessions.expiresAt, currentTime),
      ),
    )
    .limit(1);

  if (!session) {
    return null;
  }

  // Throttle lastUsedAt updates to at most once every 5 minutes.
  const fiveMinutesMs = 5 * 60 * 1000;
  if (
    !session.lastUsedAt ||
    currentTime.getTime() - session.lastUsedAt.getTime() >= fiveMinutesMs
  ) {
    await db
      .update(patientDeviceSessions)
      .set({ lastUsedAt: currentTime })
      .where(eq(patientDeviceSessions.id, session.sessionId));
  }

  return {
    sessionId: session.sessionId,
    patientId: session.patientId,
    patientDisplayName: session.patientDisplayName,
    deviceLabel: session.deviceLabel,
  };
}
