import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { getDb } from "@/db";
import {
  authErrorToResponse,
  requirePatientOrCaregiver,
} from "@/features/auth/session";
import { mealLogIdParamSchema } from "@/features/meal-logs/schemas";
import {
  deleteMealLog,
  listTodayMealLogs,
  MealLogForbiddenError,
  MealLogNotFoundError,
} from "@/features/meal-logs/service";

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> },
): Promise<Response> {
  let session;
  try {
    session = await requirePatientOrCaregiver({
      requestHeaders: request.headers,
    });
  } catch (error) {
    return authErrorToResponse(error);
  }

  const rawParams = await context.params;
  const parsed = mealLogIdParamSchema.safeParse(rawParams);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "معرّف الوجبة غير صالح." },
      { status: 400 },
    );
  }

  const db = getDb();
  try {
    await deleteMealLog(db, {
      patientId: session.patientId,
      mealLogId: parsed.data.id,
    });

    const updated = await listTodayMealLogs(db, {
      patientId: session.patientId,
      now: new Date(),
    });

    try {
      revalidatePath("/today");
      revalidatePath("/");
    } catch {
      // Safe no-op when invoked directly outside Next.js request store (e.g., Vitest)
    }

    return NextResponse.json(
      {
        deleted: true,
        ...updated,
      },
      { status: 200 },
    );
  } catch (error) {
    if (error instanceof MealLogNotFoundError) {
      return NextResponse.json({ error: error.message }, { status: 404 });
    }
    if (error instanceof MealLogForbiddenError) {
      return NextResponse.json({ error: error.message }, { status: 403 });
    }
    throw error;
  }
}
