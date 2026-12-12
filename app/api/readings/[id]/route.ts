import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { getDb } from "@/db";
import {
  authErrorToResponse,
  requirePatientOrCaregiver,
} from "@/features/auth/session";
import { readingIdParamSchema } from "@/features/readings/schemas";
import {
  deleteHealthReading,
  ReadingForbiddenError,
  ReadingNotFoundError,
} from "@/features/readings/service";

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
  const parsed = readingIdParamSchema.safeParse(rawParams);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "معرّف القراءة غير صالح." },
      { status: 400 },
    );
  }

  try {
    await deleteHealthReading(getDb(), {
      patientId: session.patientId,
      readingId: parsed.data.id,
    });

    try {
      revalidatePath("/readings");
      revalidatePath("/today");
    } catch {
      // Safe no-op outside Next.js request store
    }

    return NextResponse.json({ deleted: true }, { status: 200 });
  } catch (error) {
    if (error instanceof ReadingNotFoundError) {
      return NextResponse.json({ error: error.message }, { status: 404 });
    }
    if (error instanceof ReadingForbiddenError) {
      return NextResponse.json({ error: error.message }, { status: 403 });
    }
    throw error;
  }
}
