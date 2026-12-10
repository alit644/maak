import { config } from "dotenv";
import { eq, like } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { POST as betterAuthPost } from "@/app/api/auth/[...all]/route";
import { POST as registerPost } from "@/app/api/auth/register/route";
import { POST as createPassPost } from "@/app/api/patient-pass/create/route";
import { GET as listDevicesGet } from "@/app/api/patient-pass/devices/route";
import { POST as redeemPassPost } from "@/app/api/patient-pass/redeem/route";
import { POST as revokePassPost } from "@/app/api/patient-pass/revoke/route";
import { closeDb, getDb } from "@/db";
import {
  patientDeviceSessions,
  patientLimits,
  patientPairingTokens,
  patients,
  users,
} from "@/db/schema";
import { resetAuthInstanceForTest } from "@/features/auth/auth";
import {
  generateOpaqueToken,
  hashToken,
  inspectPairingToken,
  PATIENT_SESSION_COOKIE_NAME,
} from "@/features/auth/patient-pass";
import { resetRateLimitStoreForTest } from "@/features/auth/rate-limit";
import {
  AuthError,
  getSessionContext,
  requireCaregiver,
  requirePatientOrCaregiver,
} from "@/features/auth/session";

// Load .env.local / .env for local runs without overriding CI env vars.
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

describe.skipIf(!hasDatabase)("F1 Integration — Auth, Patient Pass & IDOR", () => {
  const runId = `f1_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const emailA = `${runId}_a@maak.test`;
  const emailB = `${runId}_b@maak.test`;
  const password = "MaakTestPassword!2026";

  let caregiverACookie = "";
  let caregiverAPatientId = "";
  let caregiverBCookie = "";
  let pairingCodeA = "";
  let patientCookieA = "";
  let patientSessionIdA = "";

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
      // Delete any users created by this test run (cascades to patients, limits, tokens, and sessions).
      await db.delete(users).where(like(users.email, `${runId}%@maak.test`));
    } finally {
      resetRateLimitStoreForTest();
      resetAuthInstanceForTest();
      await closeDb();
    }
  });

  it("blocks direct Better Auth /api/auth/sign-up/email to enforce medical disclaimer", async () => {
    const response = await betterAuthPost(
      new Request("http://localhost:3000/api/auth/sign-up/email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: "Bypass Attempt",
          email: `${runId}_bypass@maak.test`,
          password,
        }),
      }),
    );

    expect(response.status).toBe(403);
  });

  it("rejects caregiver registration when medical disclaimer is not accepted", async () => {
    const response = await registerPost(
      new Request("http://localhost:3000/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: "علي",
          email: emailA,
          password,
          patientDisplayName: "الوالدة",
          disclaimerAccepted: false,
        }),
      }),
    );

    expect(response.status).toBe(400);
  });

  it("registers Caregiver A with disclaimer, provisions initial pre-dialysis patient & limits, and rejects duplicate email", async () => {
    const response = await registerPost(
      new Request("http://localhost:3000/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: "علي",
          email: emailA,
          password,
          patientDisplayName: "الوالدة أم علي",
          disclaimerAccepted: true,
        }),
      }),
    );

    expect(response.status).toBe(201);
    const body = (await response.json()) as {
      user: { id: string; email: string };
      patient: { id: string; displayName: string };
    };
    expect(body.user.email).toBe(emailA);
    expect(body.patient.displayName).toBe("الوالدة أم علي");

    caregiverAPatientId = body.patient.id;
    caregiverACookie = extractCookieHeaderFromResponse(response);
    expect(caregiverACookie).toContain("better-auth");

    // Verify DB records: pre-dialysis guardrail + disclaimer timestamp + default limits
    const db = getDb();
    const [patientRow] = await db
      .select()
      .from(patients)
      .where(eq(patients.id, caregiverAPatientId))
      .limit(1);

    expect(patientRow).toBeDefined();
    expect(patientRow?.isDialysis).toBe(false);
    expect(patientRow?.disclaimerAcceptedAt).toBeInstanceOf(Date);

    const [limitRow] = await db
      .select()
      .from(patientLimits)
      .where(eq(patientLimits.patientId, caregiverAPatientId))
      .limit(1);

    expect(limitRow).toBeDefined();
    expect(limitRow?.dailySodiumMg).toBe(1500);
    expect(limitRow?.dailyPotassiumMg).toBe(2000);

    // Duplicate email returns 409
    const duplicate = await registerPost(
      new Request("http://localhost:3000/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: "علي مكرر",
          email: emailA,
          password,
          patientDisplayName: "الوالدة",
          disclaimerAccepted: true,
        }),
      }),
    );
    expect(duplicate.status).toBe(409);
  });

  it("creates a 15-min pairing link (hashed in DB), redeems it once for HttpOnly session, and blocks replay", async () => {
    const createRes = await createPassPost(
      new Request("http://localhost:3000/api/patient-pass/create", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          cookie: caregiverACookie,
        },
        body: JSON.stringify({
          deviceLabel: "Redmi Note 15 Pro",
        }),
      }),
    );

    expect(createRes.status).toBe(201);
    const created = (await createRes.json()) as {
      pairingCode: string;
      pairingUrl: string;
      expiresAt: string;
    };
    expect(created.pairingCode.length).toBeGreaterThanOrEqual(24);
    expect(created.pairingUrl).toContain(`/pair/${created.pairingCode}`);
    pairingCodeA = created.pairingCode;

    // DB must store only SHA-256 hash, never raw pairing code
    const db = getDb();
    const [tokenRow] = await db
      .select()
      .from(patientPairingTokens)
      .where(eq(patientPairingTokens.codeHash, hashToken(pairingCodeA)))
      .limit(1);
    expect(tokenRow).toBeDefined();
    expect(tokenRow?.codeHash).not.toBe(pairingCodeA);

    // Inspecting before redeem succeeds without consuming token
    const inspectBefore = await inspectPairingToken(db, pairingCodeA);
    expect(inspectBefore.status).toBe("valid");

    // Redeem once -> 200 + HttpOnly maak_patient_session cookie
    const redeemRes = await redeemPassPost(
      new Request("http://localhost:3000/api/patient-pass/redeem", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-forwarded-for": "198.51.100.10",
        },
        body: JSON.stringify({ pairingCode: pairingCodeA }),
      }),
    );

    expect(redeemRes.status).toBe(200);
    const setCookieRaw = redeemRes.headers.get("set-cookie") ?? "";
    expect(setCookieRaw).toContain(`${PATIENT_SESSION_COOKIE_NAME}=`);
    expect(setCookieRaw.toLowerCase()).toContain("httponly");

    patientCookieA = extractCookieHeaderFromResponse(redeemRes);

    // Replay attempt must fail with 410 Gone
    const replayRes = await redeemPassPost(
      new Request("http://localhost:3000/api/patient-pass/redeem", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-forwarded-for": "198.51.100.11",
        },
        body: JSON.stringify({ pairingCode: pairingCodeA }),
      }),
    );
    expect(replayRes.status).toBe(410);

    // Unknown code fails with 401
    const invalidRes = await redeemPassPost(
      new Request("http://localhost:3000/api/patient-pass/redeem", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-forwarded-for": "198.51.100.12",
        },
        body: JSON.stringify({ pairingCode: generateOpaqueToken(24) }),
      }),
    );
    expect(invalidRes.status).toBe(401);

    // Expired pairing token fails with 410
    const expiredCode = generateOpaqueToken(24);
    await db.insert(patientPairingTokens).values({
      patientId: caregiverAPatientId,
      codeHash: hashToken(expiredCode),
      deviceLabel: "Expired Device",
      expiresAt: new Date(Date.now() - 60_000),
    });

    const expiredRes = await redeemPassPost(
      new Request("http://localhost:3000/api/patient-pass/redeem", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-forwarded-for": "198.51.100.13",
        },
        body: JSON.stringify({ pairingCode: expiredCode }),
      }),
    );
    expect(expiredRes.status).toBe(410);
  });

  it("enforces server-side role guards: patient session accesses own profile but is blocked (403) from caregiver endpoints", async () => {
    const patientHeaders = new Headers({ cookie: patientCookieA });
    const session = await requirePatientOrCaregiver({
      requestHeaders: patientHeaders,
    });
    expect(session.actorRole).toBe("patient");
    expect(session.patientId).toBe(caregiverAPatientId);
    if (session.actorRole === "patient") {
      patientSessionIdA = session.deviceSessionId;
    }

    // requireCaregiver throws 403 for patient session
    await expect(
      requireCaregiver({ requestHeaders: patientHeaders }),
    ).rejects.toMatchObject({ status: 403 } satisfies Partial<AuthError>);

    // Patient cannot create pairing passes, list devices, or revoke sessions
    const createAttempt = await createPassPost(
      new Request("http://localhost:3000/api/patient-pass/create", {
        method: "POST",
        headers: { "Content-Type": "application/json", cookie: patientCookieA },
        body: JSON.stringify({ deviceLabel: "Sneaky Device" }),
      }),
    );
    expect(createAttempt.status).toBe(403);

    const listAttempt = await listDevicesGet(
      new Request("http://localhost:3000/api/patient-pass/devices", {
        headers: { cookie: patientCookieA },
      }),
    );
    expect(listAttempt.status).toBe(403);

    const revokeAttempt = await revokePassPost(
      new Request("http://localhost:3000/api/patient-pass/revoke", {
        method: "POST",
        headers: { "Content-Type": "application/json", cookie: patientCookieA },
        body: JSON.stringify({ sessionId: patientSessionIdA }),
      }),
    );
    expect(revokeAttempt.status).toBe(403);

    // Unauthenticated call returns 401
    const unauthAttempt = await listDevicesGet(
      new Request("http://localhost:3000/api/patient-pass/devices"),
    );
    expect(unauthAttempt.status).toBe(401);
  });

  it("prevents IDOR: Caregiver B cannot create passes, view devices, or revoke sessions of Caregiver A's patient", async () => {
    const regB = await registerPost(
      new Request("http://localhost:3000/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: "مرافق آخر",
          email: emailB,
          password,
          patientDisplayName: "مريض آخر",
          disclaimerAccepted: true,
        }),
      }),
    );
    expect(regB.status).toBe(201);
    caregiverBCookie = extractCookieHeaderFromResponse(regB);

    // IDOR 1: Caregiver B tries to create pairing link for Caregiver A's patientId
    const idorCreate = await createPassPost(
      new Request("http://localhost:3000/api/patient-pass/create", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          cookie: caregiverBCookie,
        },
        body: JSON.stringify({
          patientId: caregiverAPatientId,
          deviceLabel: "Attacker Phone",
        }),
      }),
    );
    expect(idorCreate.status).toBe(403);

    // IDOR 2: Caregiver B tries to revoke Caregiver A's patient device session
    const idorRevoke = await revokePassPost(
      new Request("http://localhost:3000/api/patient-pass/revoke", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          cookie: caregiverBCookie,
        },
        body: JSON.stringify({ sessionId: patientSessionIdA }),
      }),
    );
    expect(idorRevoke.status).toBe(403);

    // IDOR 3: Caregiver B's devices list must not include Caregiver A's device
    const listBRes = await listDevicesGet(
      new Request("http://localhost:3000/api/patient-pass/devices", {
        headers: { cookie: caregiverBCookie },
      }),
    );
    expect(listBRes.status).toBe(200);
    const listB = (await listBRes.json()) as { devices: { id: string }[] };
    expect(listB.devices).toHaveLength(0);
  });

  it("immediately invalidates patient session upon Caregiver A revocation", async () => {
    const revokeRes = await revokePassPost(
      new Request("http://localhost:3000/api/patient-pass/revoke", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          cookie: caregiverACookie,
        },
        body: JSON.stringify({ sessionId: patientSessionIdA }),
      }),
    );
    expect(revokeRes.status).toBe(200);
    const revokeBody = (await revokeRes.json()) as { revoked: boolean };
    expect(revokeBody.revoked).toBe(true);

    // DB shows revokedAt populated
    const db = getDb();
    const [sessionRow] = await db
      .select()
      .from(patientDeviceSessions)
      .where(eq(patientDeviceSessions.id, patientSessionIdA))
      .limit(1);
    expect(sessionRow?.revokedAt).toBeInstanceOf(Date);

    // Patient cookie is immediately rejected
    const resolved = await getSessionContext({
      requestHeaders: new Headers({ cookie: patientCookieA }),
    });
    expect(resolved).toBeNull();
  });

  it("rate limits excessive pairing code redemption attempts (429)", async () => {
    const ip = "203.0.113.99";
    const fakeCode = generateOpaqueToken(24);

    for (let i = 0; i < 10; i++) {
      const res = await redeemPassPost(
        new Request("http://localhost:3000/api/patient-pass/redeem", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-forwarded-for": ip,
          },
          body: JSON.stringify({ pairingCode: fakeCode }),
        }),
      );
      expect(res.status).toBe(401);
    }

    const rateLimited = await redeemPassPost(
      new Request("http://localhost:3000/api/patient-pass/redeem", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-forwarded-for": ip,
        },
        body: JSON.stringify({ pairingCode: fakeCode }),
      }),
    );
    expect(rateLimited.status).toBe(429);
    expect(rateLimited.headers.get("retry-after")).toBeTruthy();
  });
});
