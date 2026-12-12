"use client";

import {
  Activity,
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronDown,
  ChevronUp,
  Droplets,
  HeartPulse,
  Info,
  Loader2,
  ShieldCheck,
  Sparkles,
  Utensils,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { CATEGORY_LABELS } from "@/features/foods/categories";
import { DishMotif } from "@/features/foods/components/dish-motif";
import type { FoodItemDto } from "@/features/foods/types";
import {
  VERDICT_META,
  VerdictBadge,
  VerdictIcon,
} from "@/features/rules-engine/components/verdict-badge";
import {
  evaluateMeal,
  evaluateQuickVerdict,
} from "@/features/rules-engine/engine";
import type {
  ConditionKey,
  NutrientBudgetStatus,
  NutrientTotals,
  PatientRuleProfile,
  VerdictLevel,
} from "@/features/rules-engine/types";

interface FoodDetailPreviewProps {
  food: FoodItemDto;
  profile: PatientRuleProfile;
  todayConsumed: NutrientTotals;
}

function PortionRingIcon({
  index,
  total,
  active,
}: {
  index: number;
  total: number;
  active: boolean;
}) {
  const ratio = total <= 1 ? 0.75 : 0.45 + (index / (total - 1)) * 0.45;
  const innerRadius = Math.round(ratio * 11);

  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 28 28"
      className="h-7 w-7 shrink-0"
      fill="none"
    >
      <circle
        cx="14"
        cy="14"
        r="12"
        stroke="currentColor"
        strokeOpacity={active ? 0.45 : 0.25}
        strokeWidth="1.6"
      />
      <circle
        cx="14"
        cy="14"
        r={innerRadius}
        fill="currentColor"
        fillOpacity={active ? 0.9 : 0.28}
      />
    </svg>
  );
}

function ConditionIcon({ condition }: { condition: ConditionKey }) {
  if (condition === "diabetes") {
    return <Droplets className="h-5 w-5 shrink-0 text-brand" aria-hidden="true" />;
  }
  if (condition === "hypertension") {
    return (
      <HeartPulse className="h-5 w-5 shrink-0 text-brand" aria-hidden="true" />
    );
  }
  return <Activity className="h-5 w-5 shrink-0 text-brand" aria-hidden="true" />;
}

function budgetStatusText(status: VerdictLevel): string {
  if (status === "green") return "مريح";
  if (status === "yellow") return "قريب من الحد";
  return "تجاوز الحد";
}

function BudgetRow({ item }: { item: NutrientBudgetStatus }) {
  const meta = VERDICT_META[item.status];
  const clampedPercent = Math.min(100, Math.max(0, item.percentOfDaily));

  return (
    <div className="space-y-1.5">
      <div className="flex items-baseline justify-between gap-2 text-sm">
        <span className="font-bold text-ink">{item.labelAr}</span>
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold tabular-nums text-ink-muted">
            {Math.round(item.projectedTotal)} / {item.dailyLimit} {item.unitAr}
          </span>
          <span
            className={`rounded-full border px-2 py-0.5 text-[11px] font-bold ${meta.badgeClass}`}
          >
            {budgetStatusText(item.status)}
          </span>
        </div>
      </div>
      <div
        className="h-2.5 w-full overflow-hidden rounded-full bg-canvas"
        role="progressbar"
        aria-label={item.labelAr}
        aria-valuenow={clampedPercent}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div
          className={`h-full rounded-full transition-all duration-200 motion-reduce:transition-none ${meta.barClass}`}
          style={{ width: `${clampedPercent}%` }}
        />
      </div>
    </div>
  );
}

export function FoodDetailPreview({
  food,
  profile,
  todayConsumed,
}: FoodDetailPreviewProps) {
  const router = useRouter();
  const defaultId = food.defaultPortion?.id ?? food.portions[0]?.id ?? "";
  const [ui, setUi] = useState<{
    selectedPortionId: string;
    showFullNutrition: boolean;
    consumed: NutrientTotals;
    logStatus: "idle" | "saving" | "saved" | "error";
    logError: string | null;
    lastLoggedLabel: string | null;
  }>({
    selectedPortionId: defaultId,
    showFullNutrition: false,
    consumed: todayConsumed,
    logStatus: "idle",
    logError: null,
    lastLoggedLabel: null,
  });

  const selectedPortion =
    food.portions.find((p) => p.id === ui.selectedPortionId) ??
    food.defaultPortion ??
    food.portions[0] ??
    null;

  // Deterministic live evaluation (0 AI) — updates instantaneously on portion tap
  const evaluation = useMemo(() => {
    if (!selectedPortion) return null;
    return evaluateMeal({
      profile,
      mealTotals: selectedPortion,
      todayConsumed: ui.consumed,
      selectedPortionId: selectedPortion.id,
      availablePortions: food.portions,
      swapTipAr: food.swapTipAr,
    });
  }, [food.portions, food.swapTipAr, profile, selectedPortion, ui.consumed]);

  const portionVerdicts = useMemo(() => {
    const map = new Map<string, VerdictLevel>();
    for (const portion of food.portions) {
      map.set(
        portion.id,
        evaluateQuickVerdict({
          profile,
          portion,
          todayConsumed: ui.consumed,
        }),
      );
    }
    return map;
  }, [food.portions, profile, ui.consumed]);

  async function handleLogMeal() {
    if (!selectedPortion || ui.logStatus === "saving") return;

    setUi((prev) => ({
      ...prev,
      logStatus: "saving",
      logError: null,
    }));

    try {
      const response = await fetch("/api/meals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items: [
            {
              foodId: food.id,
              portionId: selectedPortion.id,
              quantity: 1,
            },
          ],
        }),
      });

      const data = (await response.json()) as {
        error?: string;
        consumed?: NutrientTotals;
      };

      if (!response.ok) {
        setUi((prev) => ({
          ...prev,
          logStatus: "error",
          logError: data.error ?? "تعذّر تسجيل الوجبة، يرجى المحاولة مرة أخرى.",
        }));
        return;
      }

      setUi((prev) => ({
        ...prev,
        consumed: data.consumed ?? prev.consumed,
        logStatus: "saved",
        logError: null,
        lastLoggedLabel: `${food.nameAr} (${selectedPortion.labelAr})`,
      }));
      router.refresh();
    } catch {
      setUi((prev) => ({
        ...prev,
        logStatus: "error",
        logError: "تعذّر الاتصال بالخادم، يرجى المحاولة مجدداً.",
      }));
    }
  }

  const verdictMeta = evaluation
    ? VERDICT_META[evaluation.overallVerdict]
    : VERDICT_META.yellow;

  const budgetItems = evaluation
    ? [
        evaluation.projectedBudget.carbsG,
        evaluation.projectedBudget.sodiumMg,
        evaluation.projectedBudget.potassiumMg,
        evaluation.projectedBudget.phosphorusMg,
      ]
    : [];

  return (
    <div className="min-h-[calc(100dvh-56px)]">
      {/* Full-bleed sunlit dish stage */}
      <header className="relative overflow-hidden bg-gradient-to-b from-sunlit via-[#F6FAFD] to-canvas px-4 pb-6 pt-6 sm:px-6">
        <div className="mx-auto max-w-xl">
          <div className="flex items-center justify-between gap-3">
            <Link
              href="/"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-ink/10 bg-surface/90 px-4 text-sm font-bold text-ink shadow-xs backdrop-blur-xs transition-colors hover:border-brand hover:text-brand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
            >
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
              <span>العودة للسفرة</span>
            </Link>

            <span className="rounded-full bg-surface/85 px-3.5 py-1 text-xs font-bold text-brand">
              {CATEGORY_LABELS[food.category]}
            </span>
          </div>

          <div className="mt-5 flex items-center gap-4">
            <DishMotif category={food.category} slug={food.slug} size="lg" />
            <div className="min-w-0 flex-1">
              <h1 className="text-2xl font-bold leading-snug text-ink sm:text-3xl">
                {food.nameAr}
              </h1>
              {selectedPortion ? (
                <p className="mt-1 text-sm font-medium text-ink-muted">
                  الحصة المختارة:{" "}
                  <span className="font-bold text-brand">
                    {selectedPortion.labelAr}
                  </span>{" "}
                  <span className="tabular-nums">({selectedPortion.grams}غ)</span>
                </p>
              ) : null}
            </div>
          </div>
        </div>
      </header>

      {/* Main Interactive Verdict Plate Sheet */}
      <div className="mx-auto max-w-xl space-y-5 px-4 pb-10 sm:px-6">
        {/* 1. Interactive Verdict Banner (Live Multi-Condition Plate) */}
        {evaluation ? (
          <section
            aria-label="صحن الحكم التفاعلي"
            aria-live="polite"
            className={`rounded-3xl border-2 p-5 shadow-xs transition-colors duration-200 motion-reduce:transition-none ${verdictMeta.surfaceClass}`}
          >
            <div className="flex items-start gap-3.5">
              <span className="mt-0.5 inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-surface/80 shadow-xs">
                <VerdictIcon
                  verdict={evaluation.overallVerdict}
                  className="h-6 w-6"
                />
              </span>
              <div className="min-w-0 flex-1">
                <h2 className="text-2xl font-bold leading-snug sm:text-[28px]">
                  {evaluation.headlineAr}
                </h2>
                <p className="mt-1.5 text-base leading-relaxed text-ink">
                  {evaluation.summaryAr}
                </p>
              </div>
            </div>

            {evaluation.suggestedPortion ? (
              <div className="mt-4 border-t border-current/15 pt-4">
                <button
                  type="button"
                  onClick={() =>
                    setUi((prev) => ({
                      ...prev,
                      selectedPortionId: evaluation.suggestedPortion!.portionId,
                    }))
                  }
                  className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-brand px-4 text-base font-bold text-brand-foreground shadow-xs transition-colors hover:bg-brand-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
                >
                  <ShieldCheck className="h-5 w-5 shrink-0" aria-hidden="true" />
                  <span>
                    اختاري الحصة الأفضل: {evaluation.suggestedPortion.labelAr}
                  </span>
                </button>
              </div>
            ) : null}
          </section>
        ) : null}

        {/* 2. Visual Household Portion Selector */}
        <section
          aria-label="اختيار الكمية بمقياس البيت"
          className="rounded-3xl border border-border-subtle bg-surface p-5 shadow-[0_14px_34px_-24px_rgba(29,91,140,0.22)]"
        >
          <p className="text-base font-bold text-ink">
            بدّلي الكمية وشوفي كيف يتغيّر الحكم فوراً
          </p>
          <p className="mt-0.5 text-sm text-ink-muted">
            مقياس البيت الشامي المألوف بدون حسابات معقدة.
          </p>

          <div
            role="group"
            aria-label="الحصص المنزلية"
            className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-3"
          >
            {food.portions.map((portion, idx) => {
              const active = selectedPortion?.id === portion.id;
              const pVerdict = portionVerdicts.get(portion.id) ?? "yellow";
              return (
                <button
                  key={portion.id}
                  type="button"
                  onClick={() =>
                    setUi((prev) => ({
                      ...prev,
                      selectedPortionId: portion.id,
                      logStatus: prev.logStatus === "saved" ? "idle" : prev.logStatus,
                      logError: null,
                    }))
                  }
                  aria-pressed={active}
                  className={`flex min-h-[72px] items-center justify-between gap-3 rounded-2xl border px-3.5 py-3 text-start transition-all sm:flex-col sm:justify-center sm:text-center focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand ${
                    active
                      ? "border-brand bg-brand text-brand-foreground shadow-xs"
                      : "border-border-subtle bg-canvas/55 text-ink hover:border-brand/50"
                  }`}
                >
                  <div className="flex items-center gap-3 sm:flex-col sm:gap-1.5">
                    <PortionRingIcon
                      index={idx}
                      total={food.portions.length}
                      active={active}
                    />
                    <div>
                      <p className="text-sm font-bold leading-snug">
                        {portion.labelAr}
                      </p>
                      <p
                        className={`text-xs tabular-nums ${
                          active ? "text-white/85" : "text-ink-muted"
                        }`}
                      >
                        {portion.grams} غرام
                      </p>
                    </div>
                  </div>
                  <VerdictBadge verdict={pVerdict} size="sm" />
                </button>
              );
            })}
          </div>

          {/* One-tap meal logging action (medium, calm proportion) */}
          {selectedPortion ? (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-border-subtle/80 pt-4">
              <button
                type="button"
                onClick={handleLogMeal}
                disabled={ui.logStatus === "saving"}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-brand px-5 py-2 text-sm font-bold text-brand-foreground shadow-xs transition-colors hover:bg-brand-hover disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
              >
                {ui.logStatus === "saving" ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    <span>جاري التسجيل...</span>
                  </>
                ) : (
                  <>
                    <Utensils className="h-4 w-4" aria-hidden="true" />
                    <span>أكلتها — سجّلها بيومي</span>
                  </>
                )}
              </button>

              {ui.logStatus === "saved" && ui.lastLoggedLabel ? (
                <div
                  role="status"
                  className="flex flex-wrap items-center gap-2.5 rounded-xl border border-safe-border bg-safe-bg px-3.5 py-2 text-xs font-bold text-safe-ink"
                >
                  <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>تم حفظ «{ui.lastLoggedLabel}»</span>
                  <Link
                    href="/today"
                    prefetch={false}
                    className="inline-flex items-center gap-1 underline underline-offset-4 hover:opacity-80"
                  >
                    <span>شوفي يومي</span>
                    <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                </div>
              ) : null}

              {ui.logStatus === "error" && ui.logError ? (
                <p
                  role="alert"
                  className="w-full rounded-xl border border-avoid-border bg-avoid-bg px-3.5 py-2 text-xs font-bold text-avoid-ink"
                >
                  {ui.logError}
                </p>
              ) : null}
            </div>
          ) : null}
        </section>

        {/* 3. Three Transparent Condition Lenses */}
        {evaluation && evaluation.conditions.length > 0 ? (
          <section
            aria-label="تقييم الأمراض النشطة"
            className="space-y-3 rounded-3xl border border-border-subtle bg-surface p-5"
          >
            <h2 className="text-base font-bold text-ink">
              كيف تؤثر هذه الحصة على صحتك؟
            </h2>

            <ul className="space-y-2.5">
              {evaluation.conditions.map((cond) => (
                <li
                  key={cond.condition}
                  className="rounded-2xl border border-border-subtle/80 bg-canvas/50 p-3.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <ConditionIcon condition={cond.condition} />
                      <span className="text-base font-bold text-ink">
                        {cond.titleAr}
                      </span>
                    </div>
                    <VerdictBadge verdict={cond.verdict} size="sm" />
                  </div>
                  <p className="mt-2 text-sm leading-relaxed text-ink-muted">
                    {cond.reasonAr}
                  </p>
                </li>
              ))}
            </ul>

            {evaluation.insulinSafetyNoteAr ? (
              <div className="rounded-2xl border border-brand/25 bg-sunlit p-3.5 text-sm leading-relaxed text-ink">
                <p className="font-semibold text-brand">
                  {evaluation.insulinSafetyNoteAr}
                </p>
              </div>
            ) : null}
          </section>
        ) : null}

        {/* 4. Projected Daily Budget Impact */}
        {budgetItems.length > 0 ? (
          <section
            aria-label="أثر الوجبة على ميزانية اليوم"
            className="space-y-4 rounded-3xl border border-border-subtle bg-surface p-5"
          >
            <div>
              <h2 className="text-base font-bold text-ink">
                أثر هذه الحصة على ميزانية يومك
              </h2>
              <p className="mt-0.5 text-xs text-ink-muted">
                يشمل ما تم تسجيله اليوم مع إضافة هذه الحصة.
              </p>
            </div>

            <div className="space-y-3.5">
              {budgetItems.map((item) => (
                <BudgetRow key={item.key} item={item} />
              ))}
            </div>
          </section>
        ) : null}

        {/* 5. Warm Practical Kitchen Advice */}
        {food.swapTipAr ? (
          <section className="rounded-3xl border border-caution-border border-s-4 bg-sunlit-warm p-5">
            <div className="flex items-center gap-2 text-base font-bold text-caution-ink">
              <Sparkles className="h-5 w-5 shrink-0" aria-hidden="true" />
              <span>تعديل ذكي من مطبخ البيت</span>
            </div>
            <p className="mt-2 text-base leading-relaxed text-ink">
              {food.swapTipAr}
            </p>
          </section>
        ) : null}

        {/* 6. Calm, Expandable Nutrient Ledger */}
        {selectedPortion ? (
          <section className="rounded-3xl border border-border-subtle bg-surface p-5">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-sm font-bold text-ink">
                الأرقام التقديرية لهذه الحصة
              </h2>
              <button
                type="button"
                onClick={() =>
                  setUi((prev) => ({
                    ...prev,
                    showFullNutrition: !prev.showFullNutrition,
                  }))
                }
                aria-expanded={ui.showFullNutrition}
                className="inline-flex min-h-[40px] items-center gap-1 rounded-xl px-2.5 text-xs font-bold text-brand hover:bg-sunlit focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
              >
                <span>
                  {ui.showFullNutrition ? "إخفاء التفاصيل" : "باقي الأرقام"}
                </span>
                {ui.showFullNutrition ? (
                  <ChevronUp className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <ChevronDown className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            </div>

            <dl className="mt-4 grid grid-cols-2 divide-y divide-border-subtle/70 rounded-2xl border border-border-subtle/80 bg-canvas/45 sm:grid-cols-4 sm:divide-x sm:divide-y-0 sm:divide-x-reverse">
              <div className="px-3.5 py-3">
                <dt className="text-xs text-ink-muted">النشويات</dt>
                <dd className="mt-0.5 text-base font-bold tabular-nums text-ink">
                  {Math.round(selectedPortion.carbsG)} غ
                </dd>
              </div>
              <div className="px-3.5 py-3">
                <dt className="text-xs text-ink-muted">الصوديوم</dt>
                <dd className="mt-0.5 text-base font-bold tabular-nums text-ink">
                  {Math.round(selectedPortion.sodiumMg)} ملغ
                </dd>
              </div>
              <div className="px-3.5 py-3">
                <dt className="text-xs text-ink-muted">البوتاسيوم</dt>
                <dd className="mt-0.5 text-base font-bold tabular-nums text-ink">
                  {Math.round(selectedPortion.potassiumMg)} ملغ
                </dd>
              </div>
              <div className="px-3.5 py-3">
                <dt className="text-xs text-ink-muted">الفوسفور</dt>
                <dd className="mt-0.5 text-base font-bold tabular-nums text-ink">
                  {Math.round(selectedPortion.phosphorusMg)} ملغ
                </dd>
              </div>
            </dl>

            {ui.showFullNutrition ? (
              <div className="mt-4 space-y-3 border-t border-border-subtle pt-4">
                <dl className="flex flex-wrap gap-6 text-sm">
                  <div>
                    <dt className="text-xs text-ink-muted">البروتين</dt>
                    <dd className="font-bold tabular-nums text-ink">
                      {Math.round(selectedPortion.proteinG)} غ
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-ink-muted">السعرات التقديرية</dt>
                    <dd className="font-bold tabular-nums text-ink">
                      {Math.round(selectedPortion.calories)} سعرة
                    </dd>
                  </div>
                </dl>

                <div className="flex items-start gap-2 text-xs text-ink-muted">
                  <Info
                    className="mt-0.5 h-4 w-4 shrink-0"
                    aria-hidden="true"
                  />
                  <p>
                    المصدر: {food.dataSource}. الأرقام تقديرية لتنظيم الأكل
                    اليومي.
                  </p>
                </div>
              </div>
            ) : null}
          </section>
        ) : null}

        {/* 7. Calm Medical Disclaimer */}
        {evaluation ? (
          <p className="px-2 text-center text-xs leading-relaxed text-ink-muted">
            {evaluation.disclaimerAr}
          </p>
        ) : null}
      </div>
    </div>
  );
}
