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
import { evaluateQuickVerdict } from "@/features/rules-engine/engine";
import {
  getPatientRuleProfile,
  getTodayConsumedTotals,
} from "@/features/rules-engine/service";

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
  const rawSafeOnly = url.searchParams.get("safeOnly") ?? undefined;

  const parsed = foodSearchQuerySchema.safeParse({
    q: url.searchParams.get("q") ?? "",
    category: rawCategory && rawCategory !== "all" ? rawCategory : undefined,
    safeOnly: rawSafeOnly,
    limit: rawLimit,
  });

  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "معاملات البحث غير صالحة." },
      { status: 400 },
    );
  }

  const db = getDb();
  const now = new Date();

  const [rawItems, profile, todayConsumed] = await Promise.all([
    searchFoods(db, {
      q: parsed.data.q,
      category: parsed.data.category,
      patientId: session.patientId,
      // Fetch full matching set before safeOnly filter so limit applies accurately
      limit: parsed.data.safeOnly ? 100 : parsed.data.limit,
    }),
    getPatientRuleProfile(db, session.patientId),
    getTodayConsumedTotals(db, session.patientId, now),
  ]);

  const enriched = profile
    ? rawItems.map((food) => ({
        ...food,
        quickVerdict: evaluateQuickVerdict({
          profile,
          portion: food.defaultPortion,
          todayConsumed,
        }),
      }))
    : rawItems;

  const filtered = parsed.data.safeOnly
    ? enriched
        .filter((food) => food.quickVerdict === "green")
        .slice(0, parsed.data.limit)
    : enriched;

  return NextResponse.json(
    {
      foods: filtered,
      total: filtered.length,
    },
    { status: 200 },
  );
}
