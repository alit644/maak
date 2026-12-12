import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { getDb } from "@/db";
import {
  authErrorToResponse,
  requirePatientOrCaregiver,
} from "@/features/auth/session";
import { createHealthReadingSchema } from "@/features/readings/schemas";
import {
  createHealthReading,
  listTodayReadings,
  ReadingInvalidMealLinkError,
} from "@/features/readings/service";

export async function GET(request: Request): Promise<Response> {
  let session;
  try {
    session = await requirePatientOrCaregiver({
      requestHeaders: request.headers,
    });
  } catch (error) {
    return authErrorToResponse(error);
  }

  const data = await listTodayReadings(getDb(), {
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

  const parsed = createHealthReadingSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error:
          parsed.error.issues[0]?.message ?? "بيانات القياس غير صالحة.",
      },
      { status: 400 },
    );
  }

  try {
    const result = await createHealthReading(getDb(), {
      patientId: session.patientId,
      input: parsed.data,
      now: new Date(),
    });

    try {
      revalidatePath("/readings");
      revalidatePath("/today");
    } catch {
      // Safe no-op outside Next.js request store (e.g., direct Vitest calls)
    }

    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    if (error instanceof ReadingInvalidMealLinkError) {
      return NextResponse.json({ error: error.message }, { status: 422 });
    }
    throw error;
  }
}
