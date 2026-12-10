import { NextResponse } from "next/server";
import { getDb } from "@/db";
import { createPairingToken } from "@/features/auth/patient-pass";
import { createPatientPassSchema } from "@/features/auth/schemas";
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

  const parsed = createPatientPassSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error:
          parsed.error.issues[0]?.message ?? "يرجى التحقق من اسم الجهاز المدخل.",
      },
      { status: 400 },
    );
  }

  const result = await createPairingToken(getDb(), {
    caregiverId: caregiver.userId,
    patientId: parsed.data.patientId,
    deviceLabel: parsed.data.deviceLabel,
  });

  if (result.status === "forbidden") {
    return NextResponse.json(
      { error: "لا تملك صلاحية إنشاء رابط لهذا الملف." },
      { status: 403 },
    );
  }

  if (result.status === "not_found") {
    return NextResponse.json(
      { error: "لم يتم العثور على ملف المريض." },
      { status: 404 },
    );
  }

  return NextResponse.json(
    {
      pairingCode: result.pairingCode,
      pairingUrl: result.pairingUrl,
      deviceLabel: result.deviceLabel,
      expiresAt: result.expiresAt.toISOString(),
    },
    { status: 201 },
  );
}
