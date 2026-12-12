import { ArrowRight, UtensilsCrossed } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { getDb } from "@/db";
import { getSessionContext } from "@/features/auth/session";
import { getCachedStandardFoodBySlug } from "@/features/foods/catalog-cache";
import { FoodDetailPreview } from "@/features/foods/components/food-detail-preview";
import { computeReferenceLimits } from "@/features/patient-profile/defaults";
import {
  getPatientRuleProfile,
  getTodayConsumedTotals,
} from "@/features/rules-engine/service";
import type { PatientRuleProfile } from "@/features/rules-engine/types";

export const metadata: Metadata = {
  title: "صحن الحكم التفاعلي",
};

const FALLBACK_PROFILE: PatientRuleProfile = {
  hasDiabetes: true,
  diabetesTreatment: "insulin",
  hasHypertension: true,
  hasCkd: true,
  ckdStage: "stage_4",
  ckdFunctionPercent: null,
  isDialysis: false,
  limits: computeReferenceLimits({
    hasDiabetes: true,
    diabetesTreatment: "insulin",
    hasHypertension: true,
    hasCkd: true,
    ckdStage: "stage_4",
  }),
};

function FoodDetailSkeleton() {
  return (
    <div className="space-y-6">
      <div className="h-44 w-full animate-pulse bg-sunlit/60" />
      <div className="mx-auto max-w-xl space-y-4 px-4 sm:px-6">
        <div className="h-36 w-full animate-pulse rounded-3xl bg-surface" />
        <div className="h-32 w-full animate-pulse rounded-3xl bg-surface" />
        <div className="h-40 w-full animate-pulse rounded-3xl bg-surface" />
      </div>
    </div>
  );
}

async function FoodDetailContent({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  await connection();
  const session = await getSessionContext();
  if (!session) {
    redirect("/login");
  }

  const { slug } = await params;
  const db = getDb();
  const now = new Date();

  const [food, profile, todayConsumed] = await Promise.all([
    getCachedStandardFoodBySlug(slug),
    getPatientRuleProfile(db, session.patientId),
    getTodayConsumedTotals(db, session.patientId, now),
  ]);

  if (!food) {
    return (
      <div className="mx-auto max-w-xl px-4 py-10 sm:px-6">
        <section className="rounded-3xl border border-border-subtle bg-surface px-6 py-10 text-center">
          <span className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-sunlit text-brand">
            <UtensilsCrossed className="h-6 w-6" aria-hidden="true" />
          </span>
          <h1 className="mt-3 text-xl font-bold text-ink">
            لم نجد هذه الأكلة في القائمة
          </h1>
          <p className="mt-1.5 text-sm text-ink-muted">
            يمكنك العودة إلى سفرة اليوم واختيار الأكلة من القائمة الشامية.
          </p>
          <Link
            href="/"
            className="mt-5 inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-brand px-5 text-sm font-bold text-brand-foreground transition-colors hover:bg-brand-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
          >
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
            <span>العودة إلى السفرة</span>
          </Link>
        </section>
      </div>
    );
  }

  return (
    <FoodDetailPreview
      food={food}
      profile={profile ?? FALLBACK_PROFILE}
      todayConsumed={todayConsumed}
    />
  );
}

export default function FoodDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  return (
    <Suspense fallback={<FoodDetailSkeleton />}>
      <FoodDetailContent params={params} />
    </Suspense>
  );
}
