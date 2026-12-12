"use client";

import {
  CalendarCheck,
  Clock,
  Droplets,
  HeartPulse,
  Loader2,
  Plus,
  Trash2,
  UtensilsCrossed,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { formatLevantTimeAr } from "@/features/meal-logs/budget";
import {
  MEAL_TYPE_LABELS_AR,
  type BudgetStatusLevel,
  type DailyBudgetBar,
  type DailyBudgetSummary,
  type MealLogDto,
} from "@/features/meal-logs/types";
import {
  GLUCOSE_CONTEXT_LABELS_AR,
  type AlertLevel,
  type HealthReadingDto,
} from "@/features/readings/types";
import { VerdictBadge } from "@/features/rules-engine/components/verdict-badge";

interface TodayDashboardProps {
  initialMeals: MealLogDto[];
  initialBudget: DailyBudgetSummary;
  initialReadings?: HealthReadingDto[];
}

const READING_ALERT_STYLES: Record<AlertLevel, { labelAr: string; cls: string }> =
  {
    normal: {
      labelAr: "مريح",
      cls: "border-safe-border bg-safe-bg text-safe-ink",
    },
    warning: {
      labelAr: "انتباه",
      cls: "border-caution-border bg-caution-bg text-caution-ink",
    },
    critical_low: {
      labelAr: "هبوط خطر",
      cls: "border-avoid-border bg-avoid-bg text-avoid-ink",
    },
    critical_high: {
      labelAr: "ارتفاع خطر",
      cls: "border-avoid-border bg-avoid-bg text-avoid-ink",
    },
  };

const STATUS_STYLES: Record<
  BudgetStatusLevel,
  { badge: string; bar: string }
> = {
  comfortable: {
    badge: "border-safe-border bg-safe-bg text-safe-ink",
    bar: "bg-safe-ink",
  },
  approaching: {
    badge: "border-caution-border bg-caution-bg text-caution-ink",
    bar: "bg-caution-ink",
  },
  exceeded: {
    badge: "border-avoid-border bg-avoid-bg text-avoid-ink",
    bar: "bg-avoid-ink",
  },
};

function BudgetBarRow({ bar }: { bar: DailyBudgetBar }) {
  const styles = STATUS_STYLES[bar.status];
  const widthPct = Math.min(100, Math.max(0, bar.percentUsed));

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2 text-sm">
        <span className="font-bold text-ink">{bar.labelAr}</span>
        <div className="flex items-center gap-2">
          <span className="text-xs font-medium tabular-nums text-ink-muted">
            المتبقي{" "}
            <strong className="text-ink">
              {Math.round(bar.remaining)} {bar.unitAr}
            </strong>{" "}
            (من {bar.dailyLimit})
          </span>
          <span
            className={`rounded-full border px-2 py-0.5 text-[11px] font-bold ${styles.badge}`}
          >
            {bar.statusLabelAr}
          </span>
        </div>
      </div>

      <div
        className="h-2 w-full overflow-hidden rounded-full bg-canvas"
        role="progressbar"
        aria-label={bar.labelAr}
        aria-valuenow={widthPct}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div
          className={`h-full rounded-full transition-all duration-200 motion-reduce:transition-none ${styles.bar}`}
          style={{ width: `${widthPct}%` }}
        />
      </div>
    </div>
  );
}

export function TodayDashboard({
  initialMeals,
  initialBudget,
  initialReadings = [],
}: TodayDashboardProps) {
  const router = useRouter();
  const [state, setState] = useState<{
    meals: MealLogDto[];
    budget: DailyBudgetSummary;
    confirmingDeleteId: string | null;
    deletingId: string | null;
    errorMessage: string | null;
  }>({
    meals: initialMeals,
    budget: initialBudget,
    confirmingDeleteId: null,
    deletingId: null,
    errorMessage: null,
  });

  async function handleConfirmDelete(mealId: string) {
    if (state.deletingId) return;

    setState((prev) => ({
      ...prev,
      deletingId: mealId,
      errorMessage: null,
    }));

    try {
      const response = await fetch(`/api/meals/${mealId}`, {
        method: "DELETE",
      });

      const data = (await response.json()) as {
        error?: string;
        meals?: MealLogDto[];
        budget?: DailyBudgetSummary;
      };

      if (!response.ok) {
        setState((prev) => ({
          ...prev,
          deletingId: null,
          confirmingDeleteId: null,
          errorMessage: data.error ?? "تعذّر حذف الوجبة، يرجى المحاولة مجدداً.",
        }));
        return;
      }

      setState((prev) => ({
        ...prev,
        meals: data.meals ?? prev.meals.filter((m) => m.id !== mealId),
        budget: data.budget ?? prev.budget,
        deletingId: null,
        confirmingDeleteId: null,
        errorMessage: null,
      }));
      router.refresh();
    } catch {
      setState((prev) => ({
        ...prev,
        deletingId: null,
        confirmingDeleteId: null,
        errorMessage: "تعذّر الاتصال بالخادم، يرجى المحاولة مرة أخرى.",
      }));
    }
  }

  return (
    <div className="mx-auto w-full max-w-xl space-y-5 px-4 py-6 sm:px-6">
      {/* Compact Header */}
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-sunlit text-brand">
            <CalendarCheck className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <h1 className="text-xl font-bold text-ink">توازن يومي</h1>
            <p className="text-xs text-ink-muted">
              {state.budget.mealsCount === 0
                ? "لم تُسجَّل وجبات اليوم بعد"
                : `عدد وجبات اليوم: ${state.budget.mealsCount}`}
            </p>
          </div>
        </div>

        <Link
          href="/"
          className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-brand px-4 text-sm font-bold text-brand-foreground shadow-xs transition-colors hover:bg-brand-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>إضافة وجبة</span>
        </Link>
      </header>

      {/* Error Alert */}
      {state.errorMessage ? (
        <div
          role="alert"
          className="rounded-2xl border border-avoid-border bg-avoid-bg px-4 py-3 text-sm font-bold text-avoid-ink"
        >
          {state.errorMessage}
        </div>
      ) : null}

      {/* Remaining Daily Budget Card (4 medium-proportioned bars) */}
      <section
        aria-label="المتبقي من ميزانية اليوم"
        className="space-y-3.5 rounded-2xl border border-border-subtle bg-surface p-4 shadow-xs"
      >
        <div className="flex items-baseline justify-between gap-2">
          <h2 className="text-base font-bold text-ink">
            المتبقي لكِ بأمان اليوم
          </h2>
          <span className="text-xs text-ink-muted">يتحدّث مع كل وجبة</span>
        </div>

        <div className="space-y-3">
          {state.budget.bars.map((bar) => (
            <BudgetBarRow key={bar.key} bar={bar} />
          ))}
        </div>
      </section>

      {/* Today's Meals Timeline */}
      <section aria-label="وجبات اليوم" className="space-y-3">
        <h2 className="text-base font-bold text-ink">وجبات اليوم</h2>

        {state.meals.length === 0 ? (
          <div className="rounded-2xl border border-border-subtle bg-surface px-5 py-8 text-center">
            <span className="mx-auto inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-sunlit text-brand">
              <UtensilsCrossed className="h-5 w-5" aria-hidden="true" />
            </span>
            <p className="mt-3 text-base font-bold text-ink">
              بداية يوم جديد
            </p>
            <p className="mt-1 text-sm text-ink-muted">
              اختاري أول وجبة من «شو آكل؟» وسجّليها لتتابعي توازن يومك بسهولة.
            </p>
            <Link
              href="/"
              className="mt-4 inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-brand px-4 text-sm font-bold text-brand-foreground hover:bg-brand-hover"
            >
              <span>الذهاب إلى شو آكل؟</span>
            </Link>
          </div>
        ) : (
          <ul className="space-y-2.5">
            {state.meals.map((meal) => {
              const isConfirming = state.confirmingDeleteId === meal.id;
              const isDeleting = state.deletingId === meal.id;

              return (
                <li
                  key={meal.id}
                  className="rounded-2xl border border-border-subtle bg-surface p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-lg bg-sunlit px-2.5 py-0.5 text-xs font-bold text-brand">
                        {MEAL_TYPE_LABELS_AR[meal.mealType]}
                      </span>
                      <span className="inline-flex items-center gap-1 text-xs font-medium tabular-nums text-ink-muted">
                        <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                        {formatLevantTimeAr(meal.loggedAt)}
                      </span>
                      <VerdictBadge verdict={meal.overallVerdict} size="sm" />
                    </div>

                    {isConfirming ? (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleConfirmDelete(meal.id)}
                          disabled={isDeleting}
                          className="inline-flex min-h-[36px] items-center gap-1 rounded-lg bg-avoid-ink px-3 text-xs font-bold text-white hover:opacity-90 disabled:opacity-60"
                        >
                          {isDeleting ? (
                            <Loader2
                              className="h-3.5 w-3.5 animate-spin"
                              aria-hidden="true"
                            />
                          ) : null}
                          <span>تأكيد الحذف</span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setState((prev) => ({
                              ...prev,
                              confirmingDeleteId: null,
                            }))
                          }
                          disabled={isDeleting}
                          className="inline-flex min-h-[36px] items-center rounded-lg border border-border-subtle bg-canvas px-2.5 text-xs font-bold text-ink-muted hover:text-ink"
                        >
                          إلغاء
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() =>
                          setState((prev) => ({
                            ...prev,
                            confirmingDeleteId: meal.id,
                          }))
                        }
                        aria-label="حذف هذه الوجبة"
                        className="inline-flex min-h-[36px] items-center gap-1 rounded-lg px-2.5 text-xs font-semibold text-ink-muted transition-colors hover:bg-avoid-bg hover:text-avoid-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>حذف</span>
                      </button>
                    )}
                  </div>

                  {/* Logged Dish Items */}
                  <ul className="mt-2.5 space-y-1">
                    {meal.items.map((item) => (
                      <li
                        key={item.id}
                        className="flex items-baseline justify-between gap-2 text-sm"
                      >
                        <Link
                          href={`/foods/${item.foodSlug}`}
                          className="font-bold text-ink hover:text-brand"
                        >
                          {item.foodNameAr}
                        </Link>
                        <span className="text-xs font-medium text-ink-muted">
                          {item.portionLabelAr}
                          {item.quantity !== 1 ? ` × ${item.quantity}` : ""}
                        </span>
                      </li>
                    ))}
                  </ul>

                  {/* Compact Nutrient Snapshot Footer */}
                  <div className="mt-2.5 flex flex-wrap gap-3 border-t border-border-subtle/70 pt-2 text-xs tabular-nums text-ink-muted">
                    <span>نشويات {Math.round(meal.totals.carbsG)}غ</span>
                    <span>ملح {Math.round(meal.totals.sodiumMg)} ملغ</span>
                    <span>
                      بوتاسيوم {Math.round(meal.totals.potassiumMg)} ملغ
                    </span>
                    <span>
                      فوسفور {Math.round(meal.totals.phosphorusMg)} ملغ
                    </span>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Today's Health Readings Section */}
      <section aria-label="قياسات اليوم" className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-bold text-ink">قياسات اليوم</h2>
          <Link
            href="/readings"
            className="inline-flex min-h-[36px] items-center gap-1 rounded-xl border border-border-subtle bg-surface px-3 text-xs font-bold text-brand hover:border-brand/50 hover:bg-sunlit/40"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>تسجيل قياس</span>
          </Link>
        </div>

        {initialReadings.length === 0 ? (
          <div className="rounded-2xl border border-border-subtle bg-surface px-4 py-5 text-center">
            <p className="text-sm font-medium text-ink-muted">
              لا توجد قراءات سكر أو ضغط مسجّلة اليوم بعد.
            </p>
          </div>
        ) : (
          <ul className="space-y-2">
            {initialReadings.map((reading) => {
              const badge = READING_ALERT_STYLES[reading.alertLevel];
              return (
                <li
                  key={reading.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-border-subtle bg-surface p-3.5"
                >
                  <div className="flex items-center gap-2.5">
                    <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-sunlit text-brand">
                      {reading.readingType === "glucose" ? (
                        <Droplets className="h-4 w-4" aria-hidden="true" />
                      ) : (
                        <HeartPulse className="h-4 w-4" aria-hidden="true" />
                      )}
                    </span>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          dir="ltr"
                          className="text-base font-bold tabular-nums text-ink"
                        >
                          {reading.readingType === "glucose"
                            ? `${reading.glucoseMgDl} mg/dL`
                            : `${reading.systolicMmhg}/${reading.diastolicMmhg} mmHg`}
                        </span>
                        <span
                          className={`rounded-full border px-2 py-0.5 text-[11px] font-bold ${badge.cls}`}
                        >
                          {badge.labelAr}
                        </span>
                      </div>
                      <p className="text-xs text-ink-muted">
                        <span className="tabular-nums">
                          {formatLevantTimeAr(reading.measuredAt)}
                        </span>
                        {reading.glucoseContext
                          ? ` · ${GLUCOSE_CONTEXT_LABELS_AR[reading.glucoseContext]}`
                          : ""}
                        {reading.relatedMealSummaryAr
                          ? ` · ${reading.relatedMealSummaryAr}`
                          : ""}
                      </p>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
