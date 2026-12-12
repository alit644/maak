import { NextResponse } from "next/server";
import { getDb } from "@/db";
import {
  authErrorToResponse,
  requirePatientOrCaregiver,
} from "@/features/auth/session";
import { evaluateFoodsRequestSchema } from "@/features/rules-engine/schemas";
import {
  evaluateFoodsForPatient,
  EvaluationNotFoundError,
} from "@/features/rules-engine/service";

export async function POST(request: Request): Promise<Response> {
  let session;
  try {
    session = await requirePatientOrCaregiver({
      requestHeaders: request.headers,
    });
  } catch (error) {
    return authErrorToResponse(error);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "صيغة الطلب غير صالحة." },
      { status: 400 },
    );
  }

  const parsed = evaluateFoodsRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error:
          parsed.error.issues[0]?.message ?? "بيانات تقييم الوجبة غير صالحة.",
      },
      { status: 400 },
    );
  }

  try {
    const result = await evaluateFoodsForPatient(getDb(), {
      patientId: session.patientId,
      items: parsed.data.items,
      now: new Date(),
    });

    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    if (error instanceof EvaluationNotFoundError) {
      return NextResponse.json({ error: error.message }, { status: 404 });
    }
    throw error;
  }
}
