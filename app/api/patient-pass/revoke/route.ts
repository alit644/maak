import { NextResponse } from "next/server";
import { getDb } from "@/db";
import { revokePatientDeviceSession } from "@/features/auth/patient-pass";
import { revokePatientPassSchema } from "@/features/auth/schemas";
import {
  authErrorToResponse,
  requireCaregiver,
} from "@/features/auth/session";

export async function POST(request: Request): Promise<Response> {
  let caregiver;
  try {
    caregiver = await requireCaregiver({ requestHeaders: request.headers });
  } catch (error) {
    return authErrorToResponse(error);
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

  const parsed = revokePatientPassSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "معرّف الجلسة غير صالح." },
      { status: 400 },
    );
  }

  const result = await revokePatientDeviceSession(getDb(), {
    caregiverId: caregiver.userId,
    sessionId: parsed.data.sessionId,
  });

  if (result.status === "not_found") {
    return NextResponse.json(
      { error: "لم يتم العثور على جلسة الجهاز." },
      { status: 404 },
    );
  }

  if (result.status === "forbidden") {
    return NextResponse.json(
      { error: "لا تملك صلاحية إلغاء جلسة هذا الجهاز." },
      { status: 403 },
    );
  }

  return NextResponse.json(
    { revoked: true, sessionId: result.sessionId },
    { status: 200 },
  );
}
