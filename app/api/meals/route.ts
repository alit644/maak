import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { getDb } from "@/db";
import {
  authErrorToResponse,
  requirePatientOrCaregiver,
} from "@/features/auth/session";
import { createMealLogSchema } from "@/features/meal-logs/schemas";
import {
  createMealLog,
  listTodayMealLogs,
  MealLogInvalidItemError,
  MealLogNotFoundError,
} from "@/features/meal-logs/service";

export async function GET(request: Request): Promise<Response> {
  let session;
  try {
    session = await requirePatientOrCaregiver({
      requestHeaders: request.headers,
    });
  } catch (error) {
    return authErrorToResponse(error);
  }

  const data = await listTodayMealLogs(getDb(), {
    patientId: session.patientId,
    now: new Date(),
  });

  return NextResponse.json(data, { status: 200 });
}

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

  const parsed = createMealLogSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: parsed.error.issues[0]?.message ?? "بيانات تسجيل الوجبة غير صالحة.",
      },
      { status: 400 },
    );
  }

  try {
    const result = await createMealLog(getDb(), {
      patientId: session.patientId,
      actorRole: session.actorRole,
      input: parsed.data,
      now: new Date(),
    });

    try {
      revalidatePath("/today");
      revalidatePath("/");
    } catch {
      // Safe no-op when invoked directly outside Next.js request store (e.g., Vitest)
    }

    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    if (error instanceof MealLogInvalidItemError) {
      return NextResponse.json({ error: error.message }, { status: 422 });
    }
    if (error instanceof MealLogNotFoundError) {
      return NextResponse.json({ error: error.message }, { status: 404 });
    }
    throw error;
  }
}
