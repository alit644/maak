import { NextResponse } from "next/server";
import { getDb } from "@/db";
import {
  getPatientSessionCookieOptions,
  PATIENT_SESSION_COOKIE_NAME,
  redeemPairingToken,
} from "@/features/auth/patient-pass";
import { checkRateLimit, getClientIp } from "@/features/auth/rate-limit";
import { redeemPatientPassSchema } from "@/features/auth/schemas";

const REDEEM_RATE_LIMIT = {
  limit: 10,
  windowMs: 15 * 60 * 1000, // 10 attempts per 15 minutes per IP
};

export async function POST(request: Request): Promise<Response> {
  const clientIp = getClientIp(request.headers);
  const rateLimit = checkRateLimit(`patient-pass:redeem:${clientIp}`, REDEEM_RATE_LIMIT);

  if (!rateLimit.allowed) {
    return NextResponse.json(
      {
        error:
          "تم تجاوز عدد المحاولات المسموح بها. يرجى الانتظار قليلاً ثم المحاولة مجدداً.",
      },
      {
        status: 429,
        headers: {
          "Retry-After": String(rateLimit.retryAfterSeconds),
        },
      },
    );
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json(
      { error: "صيغة الطلب غير صالحة." },
      { status: 400 },
    );
  }

  const parsed = redeemPatientPassSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "رمز الربط غير صالح." },
      { status: 400 },
    );
  }

  const result = await redeemPairingToken(getDb(), {
    pairingCode: parsed.data.pairingCode,
  });

  if (result.status === "invalid") {
    return NextResponse.json(
      { error: "رابط الربط غير صالح. اطلب من المرافق إرسال رابط جديد." },
      { status: 401 },
    );
  }

  if (result.status === "expired_or_used") {
    return NextResponse.json(
      {
        error:
          "انتهت صلاحية هذا الرابط أو تم استخدامه مسبقاً. اطلب من المرافق رابطاً جديداً.",
      },
      { status: 410 },
    );
  }

  const response = NextResponse.json(
    {
      activated: true,
      patientDisplayName: result.patientDisplayName,
      deviceLabel: result.deviceLabel,
      expiresAt: result.expiresAt.toISOString(),
    },
    { status: 200 },
  );

  response.cookies.set(
    PATIENT_SESSION_COOKIE_NAME,
    result.sessionToken,
    getPatientSessionCookieOptions(result.expiresAt),
  );

  return response;
}
