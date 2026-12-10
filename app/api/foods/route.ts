import { NextResponse } from "next/server";
import { getDb } from "@/db";
import {
  authErrorToResponse,
  requirePatientOrCaregiver,
} from "@/features/auth/session";
import {
  foodSearchQuerySchema,
  searchFoods,
} from "@/features/foods/search";

export async function GET(request: Request): Promise<Response> {
  let session;
  try {
    session = await requirePatientOrCaregiver({
      requestHeaders: request.headers,
    });
  } catch (error) {
    return authErrorToResponse(error);
  }

  const url = new URL(request.url);
  const rawCategory = url.searchParams.get("category") ?? undefined;
  const rawLimit = url.searchParams.get("limit") ?? undefined;

  const parsed = foodSearchQuerySchema.safeParse({
    q: url.searchParams.get("q") ?? "",
    category: rawCategory && rawCategory !== "all" ? rawCategory : undefined,
    limit: rawLimit,
  });

  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "معاملات البحث غير صالحة." },
      { status: 400 },
    );
  }

  const items = await searchFoods(getDb(), {
    q: parsed.data.q,
    category: parsed.data.category,
    patientId: session.patientId,
    limit: parsed.data.limit,
  });

  return NextResponse.json(
    {
      foods: items,
      total: items.length,
    },
    { status: 200 },
  );
}
