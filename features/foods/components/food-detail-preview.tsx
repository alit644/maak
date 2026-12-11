"use client";

import {
  ArrowRight,
  ChevronDown,
  ChevronUp,
  Info,
  Sparkles,
} from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { CATEGORY_LABELS } from "@/features/foods/categories";
import { DishMotif } from "@/features/foods/components/dish-motif";
import type { FoodItemDto } from "@/features/foods/types";

interface FoodDetailPreviewProps {
  food: FoodItemDto;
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

export function FoodDetailPreview({ food }: FoodDetailPreviewProps) {
  const defaultId = food.defaultPortion?.id ?? food.portions[0]?.id ?? "";
  const [ui, setUi] = useState<{
    selectedPortionId: string;
    showFullNutrition: boolean;
  }>({
    selectedPortionId: defaultId,
    showFullNutrition: false,
  });

  const selectedPortion =
    food.portions.find((p) => p.id === ui.selectedPortionId) ??
    food.defaultPortion ??
    food.portions[0] ??
    null;

  return (
    <div className="min-h-[calc(100dvh-56px)]">
      {/* Full-bleed sunlit dish stage */}
      <header className="relative overflow-hidden bg-gradient-to-b from-sunlit via-[#F6FAFD] to-canvas px-4 pb-8 pt-6 sm:px-6">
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

          <div className="mt-6 flex items-center gap-4">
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

      {/* Main Dish Sheet */}
      <div className="mx-auto max-w-xl space-y-6 px-4 pb-10 sm:px-6">
        {/* Visual Household Portion Selector */}
        <section
          aria-label="اختيار الكمية بمقياس البيت"
          className="rounded-3xl border border-border-subtle bg-surface p-5 shadow-[0_14px_34px_-24px_rgba(29,91,140,0.22)]"
        >
          <p className="text-sm font-bold text-ink">اختاري حجم الصحن أو الحصة</p>
          <p className="mt-0.5 text-xs text-ink-muted">
            بدّلي الحجم لترين كيف تتغيّر القيم التقديرية لهذه الوجبة.
          </p>

          <div
            role="group"
            aria-label="الحصص المنزلية"
            className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-3"
          >
            {food.portions.map((portion, idx) => {
              const active = selectedPortion?.id === portion.id;
              return (
                <button
                  key={portion.id}
                  type="button"
                  onClick={() =>
                    setUi((prev) => ({
                      ...prev,
                      selectedPortionId: portion.id,
                    }))
                  }
                  aria-pressed={active}
                  className={`flex min-h-[64px] items-center gap-3 rounded-2xl border px-3.5 py-2.5 text-start transition-all sm:flex-col sm:justify-center sm:text-center focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand ${
                    active
                      ? "border-brand bg-brand text-brand-foreground shadow-xs"
                      : "border-border-subtle bg-canvas/55 text-ink hover:border-brand/50"
                  }`}
                >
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
                </button>
              );
            })}
          </div>
        </section>

        {/* Warm Practical Kitchen Advice — front and center for daily comfort */}
        {food.swapTipAr ? (
          <section className="rounded-3xl border border-caution-border border-s-4 bg-sunlit-warm p-5">
            <div className="flex items-center gap-2 text-base font-bold text-caution-ink">
              <Sparkles className="h-5 w-5 shrink-0" aria-hidden="true" />
              <span>فكرة لطيفة من مطبخ البيت</span>
            </div>
            <p className="mt-2 text-base leading-relaxed text-ink">
              {food.swapTipAr}
            </p>
          </section>
        ) : null}

        {/* Calm, Quiet Nutrient Ledger (non-alarming, clean horizontal summary + expandable details) */}
        {selectedPortion ? (
          <section className="rounded-3xl border border-border-subtle bg-surface p-5">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-sm font-bold text-ink">
                ملخص العناصر الأساسية في هذه الحصة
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
                className="inline-flex min-h-[38px] items-center gap-1 rounded-xl px-2.5 text-xs font-bold text-brand hover:bg-sunlit focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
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
      </div>
    </div>
  );
}
