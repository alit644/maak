import { NextResponse } from "next/server";
import { getDb } from "@/db";
import {
  authErrorToResponse,
  requireCaregiver,
  requirePatientOrCaregiver,
} from "@/features/auth/session";
import {
  DIALYSIS_OUT_OF_SCOPE_MESSAGE,
  updatePatientProfileSchema,
} from "@/features/patient-profile/schemas";
import {
  getPatientProfileByPatientId,
  updatePatientProfileForCaregiver,
} from "@/features/patient-profile/service";

export async function GET(request: Request): Promise<Response> {
  let session;
  try {
    session = await requirePatientOrCaregiver({
      requestHeaders: request.headers,
    });
  } catch (error) {
    return authErrorToResponse(error);
  }

  const profile = await getPatientProfileByPatientId(
    getDb(),
    session.patientId,
  );

  if (!profile) {
    return NextResponse.json(
      { error: "لم يتم العثور على الملف الصحي للمريض." },
      { status: 404 },
    );
  }

  return NextResponse.json(
    {
      profile,
      canEdit: session.actorRole === "caregiver",
    },
    { status: 200 },
  );
}

export async function PATCH(request: Request): Promise<Response> {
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

  // Explicit medical safety guardrail: pre-dialysis CKD only in v1 (HTTP 422).
  if (
    typeof rawBody === "object" &&
    rawBody !== null &&
    "isDialysis" in rawBody &&
    (rawBody as { isDialysis?: unknown }).isDialysis === true
  ) {
    return NextResponse.json(
      {
        code: "DIALYSIS_OUT_OF_SCOPE",
        error: DIALYSIS_OUT_OF_SCOPE_MESSAGE,
        fieldErrors: {
          isDialysis: DIALYSIS_OUT_OF_SCOPE_MESSAGE,
        },
      },
      { status: 422 },
    );
  }

  const parsed = updatePatientProfileSchema.safeParse(rawBody);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const pathKey = issue.path.join(".");
      if (pathKey && !fieldErrors[pathKey]) {
        fieldErrors[pathKey] = issue.message;
      }
    }

    return NextResponse.json(
      {
        error:
          parsed.error.issues[0]?.message ??
          "يرجى مراجعة القيم المدخلة في الملف الصحي.",
        fieldErrors,
      },
      { status: 400 },
    );
  }

  const updated = await updatePatientProfileForCaregiver(getDb(), {
    caregiverId: caregiver.userId,
    patientId: caregiver.patientId,
    input: parsed.data,
  });

  if (!updated) {
    return NextResponse.json(
      { error: "لم يتم العثور على ملف المريض المرتبط بهذا الحساب." },
      { status: 404 },
    );
  }

  return NextResponse.json(
    {
      profile: updated,
      canEdit: true,
    },
    { status: 200 },
  );
}
