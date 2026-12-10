import { eq } from "drizzle-orm";
import { cookies, headers } from "next/headers";
import { NextResponse } from "next/server";
import { getDb, type Database } from "@/db";
import { patients } from "@/db/schema";
import { getAuth } from "@/features/auth/auth";
import {
  PATIENT_SESSION_COOKIE_NAME,
  resolvePatientDeviceSession,
} from "@/features/auth/patient-pass";

export interface CaregiverSessionContext {
  actorRole: "caregiver";
  userId: string;
  userName: string;
  userEmail: string;
  patientId: string;
  patientDisplayName: string;
}

export interface PatientSessionContext {
  actorRole: "patient";
  deviceSessionId: string;
  deviceLabel: string;
  patientId: string;
  patientDisplayName: string;
}

export type SessionContext = CaregiverSessionContext | PatientSessionContext;

export class AuthError extends Error {
  readonly status: 401 | 403;

  constructor(status: 401 | 403, message: string) {
    super(message);
    this.name = "AuthError";
    this.status = status;
  }
}

export function extractCookieValue(
  cookieHeader: string | null,
  cookieName: string,
): string | null {
  if (!cookieHeader) {
    return null;
  }

  for (const part of cookieHeader.split(";")) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    if (key === cookieName) {
      const raw = part.slice(idx + 1).trim();
      try {
        return decodeURIComponent(raw);
      } catch {
        return raw;
      }
    }
  }

  return null;
}

export interface ResolveSessionInput {
  requestHeaders?: Headers;
  patientCookieToken?: string | null;
  db?: Database;
  now?: Date;
}

/**
 * Resolves the active authenticated session (Caregiver via Better Auth OR
 * Patient via HttpOnly device session cookie). Always derives patientId on the
 * server and never trusts client-supplied patient identifiers.
 */
export async function getSessionContext(
  input: ResolveSessionInput = {},
): Promise<SessionContext | null> {
  const db = input.db ?? getDb();
  const reqHeaders = input.requestHeaders ?? (await headers());

  // 1. Check caregiver Better Auth session
  try {
    const betterAuthSession = await getAuth().api.getSession({
      headers: reqHeaders,
    });

    if (betterAuthSession?.user?.id) {
      const [patient] = await db
        .select({
          id: patients.id,
          displayName: patients.displayName,
        })
        .from(patients)
        .where(eq(patients.caregiverId, betterAuthSession.user.id))
        .limit(1);

      if (patient) {
        return {
          actorRole: "caregiver",
          userId: betterAuthSession.user.id,
          userName: betterAuthSession.user.name,
          userEmail: betterAuthSession.user.email,
          patientId: patient.id,
          patientDisplayName: patient.displayName,
        };
      }
    }
  } catch {
    // Fall through to patient device session check if Better Auth session check fails.
  }

  // 2. Check patient HttpOnly device pass cookie
  let patientToken = input.patientCookieToken;
  if (patientToken === undefined) {
    patientToken = extractCookieValue(
      reqHeaders.get("cookie"),
      PATIENT_SESSION_COOKIE_NAME,
    );

    if (!patientToken && !input.requestHeaders) {
      try {
        const cookieStore = await cookies();
        patientToken =
          cookieStore.get(PATIENT_SESSION_COOKIE_NAME)?.value ?? null;
      } catch {
        patientToken = null;
      }
    }
  }

  if (!patientToken) {
    return null;
  }

  const deviceSession = await resolvePatientDeviceSession(
    db,
    patientToken,
    input.now,
  );

  if (!deviceSession) {
    return null;
  }

  return {
    actorRole: "patient",
    deviceSessionId: deviceSession.sessionId,
    deviceLabel: deviceSession.deviceLabel,
    patientId: deviceSession.patientId,
    patientDisplayName: deviceSession.patientDisplayName,
  };
}

export async function requireCaregiver(
  input: ResolveSessionInput = {},
): Promise<CaregiverSessionContext> {
  const session = await getSessionContext(input);
  if (!session) {
    throw new AuthError(401, "يرجى تسجيل الدخول بحساب المرافق أولاً.");
  }
  if (session.actorRole !== "caregiver") {
    throw new AuthError(403, "هذه الصفحة أو العملية مخصصة للمرافق فقط.");
  }
  return session;
}

export async function requirePatientOrCaregiver(
  input: ResolveSessionInput = {},
): Promise<SessionContext> {
  const session = await getSessionContext(input);
  if (!session) {
    throw new AuthError(401, "يرجى تسجيل الدخول أو تفعيل رابط هاتف المريضة.");
  }
  return session;
}

export function authErrorToResponse(error: unknown): NextResponse {
  if (error instanceof AuthError) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }
  return NextResponse.json(
    { error: "حدث خطأ غير متوقع في الخادم." },
    { status: 500 },
  );
}
