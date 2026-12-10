import { afterEach, describe, expect, it } from "vitest";
import {
  buildPairingUrl,
  generateOpaqueToken,
  getPatientSessionCookieOptions,
  hashToken,
  isTokenExpired,
  PAIRING_TOKEN_TTL_MS,
} from "@/features/auth/patient-pass";
import {
  checkRateLimit,
  getClientIp,
  resetRateLimitStoreForTest,
} from "@/features/auth/rate-limit";
import {
  createPatientPassSchema,
  loginCaregiverSchema,
  redeemPatientPassSchema,
  registerCaregiverSchema,
  revokePatientPassSchema,
} from "@/features/auth/schemas";
import { extractCookieValue } from "@/features/auth/session";

describe("F1 Unit — Patient Device Pass crypto & helpers", () => {
  afterEach(() => {
    resetRateLimitStoreForTest();
  });

  it("generates unique high-entropy URL-safe opaque tokens", () => {
    const tokenA = generateOpaqueToken(24);
    const tokenB = generateOpaqueToken(24);

    expect(tokenA).not.toBe(tokenB);
    expect(tokenA.length).toBeGreaterThanOrEqual(32);
    expect(tokenA).toMatch(/^[A-Za-z0-9_-]+$/);
  });

  it("hashes tokens deterministically with SHA-256 hex and never returns raw token", () => {
    const raw = "sample-pairing-code-1234567890";
    const hash1 = hashToken(raw);
    const hash2 = hashToken(raw);
    const otherHash = hashToken(`${raw}-other`);

    expect(hash1).toBe(hash2);
    expect(hash1).toHaveLength(64);
    expect(hash1).toMatch(/^[a-f0-9]{64}$/);
    expect(hash1).not.toBe(raw);
    expect(hash1).not.toBe(otherHash);
  });

  it("evaluates token expiry accurately across boundaries", () => {
    const now = new Date("2026-12-10T12:00:00.000Z");
    const past = new Date(now.getTime() - 1000);
    const exact = new Date(now.getTime());
    const future = new Date(now.getTime() + PAIRING_TOKEN_TTL_MS);

    expect(isTokenExpired(past, now)).toBe(true);
    expect(isTokenExpired(exact, now)).toBe(true);
    expect(isTokenExpired(future, now)).toBe(false);
  });

  it("builds clean pairing URLs without duplicate slashes", () => {
    expect(buildPairingUrl("abc_123", "https://maak.app/")).toBe(
      "https://maak.app/pair/abc_123",
    );
  });

  it("enforces HttpOnly and SameSite=Lax on patient device cookies", () => {
    const expires = new Date("2027-03-10T12:00:00.000Z");
    const options = getPatientSessionCookieOptions(expires);

    expect(options.httpOnly).toBe(true);
    expect(options.sameSite).toBe("lax");
    expect(options.path).toBe("/");
    expect(options.expires).toEqual(expires);
  });

  it("extracts named cookie values from raw Cookie header", () => {
    const header =
      "other=1; maak_patient_session=tok_value_123; better-auth.session_token=abc";
    expect(extractCookieValue(header, "maak_patient_session")).toBe(
      "tok_value_123",
    );
    expect(extractCookieValue(header, "missing")).toBeNull();
    expect(extractCookieValue(null, "maak_patient_session")).toBeNull();
  });

  it("enforces sliding-window rate limits and resets after window expiry", () => {
    const start = 1_000_000;
    const opts = { limit: 2, windowMs: 60_000, now: start };

    expect(checkRateLimit("ip:1", opts).allowed).toBe(true);
    expect(checkRateLimit("ip:1", opts).allowed).toBe(true);

    const blocked = checkRateLimit("ip:1", opts);
    expect(blocked.allowed).toBe(false);
    expect(blocked.remaining).toBe(0);
    expect(blocked.retryAfterSeconds).toBeGreaterThan(0);

    // After window elapses, requests are allowed again.
    const afterWindow = checkRateLimit("ip:1", {
      limit: 2,
      windowMs: 60_000,
      now: start + 61_000,
    });
    expect(afterWindow.allowed).toBe(true);
  });

  it("extracts client IP safely from forwarding headers", () => {
    const headers = new Headers({ "x-forwarded-for": "203.0.113.5, 10.0.0.1" });
    expect(getClientIp(headers)).toBe("203.0.113.5");
    expect(getClientIp(new Headers())).toBe("unknown");
  });
});

describe("F1 Unit — Zod auth & medical disclaimer schemas", () => {
  it("rejects caregiver registration without explicit medical disclaimer acceptance", () => {
    const withoutDisclaimer = registerCaregiverSchema.safeParse({
      name: "علي",
      email: "caregiver@example.com",
      password: "StrongPassword123",
      patientDisplayName: "الوالدة",
      disclaimerAccepted: false,
    });

    expect(withoutDisclaimer.success).toBe(false);

    const valid = registerCaregiverSchema.safeParse({
      name: "علي",
      email: "Caregiver@Example.com",
      password: "StrongPassword123",
      patientDisplayName: "الوالدة",
      disclaimerAccepted: true,
    });

    expect(valid.success).toBe(true);
    if (valid.success) {
      expect(valid.data.email).toBe("caregiver@example.com");
    }
  });

  it("validates login and patient-pass payloads strictly", () => {
    expect(
      loginCaregiverSchema.safeParse({ email: "bad", password: "x" }).success,
    ).toBe(false);

    expect(
      createPatientPassSchema.safeParse({ deviceLabel: "أ" }).success,
    ).toBe(false);
    expect(
      createPatientPassSchema.safeParse({
        deviceLabel: "هاتف الوالدة Redmi Note 15 Pro",
      }).success,
    ).toBe(true);

    expect(
      redeemPatientPassSchema.safeParse({ pairingCode: "short" }).success,
    ).toBe(false);
    expect(
      revokePatientPassSchema.safeParse({ sessionId: "not-a-uuid" }).success,
    ).toBe(false);
  });
});
