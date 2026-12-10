"use client";

import { ArrowRight, Info, Sparkles } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { CATEGORY_LABELS } from "@/features/foods/categories";
import type { FoodItemDto } from "@/features/foods/types";

interface FoodDetailPreviewProps {
  food: FoodItemDto;
}

export function FoodDetailPreview({ food }: FoodDetailPreviewProps) {
  const defaultId =
    food.defaultPortion?.id ?? food.portions[0]?.id ?? "";
  const [selectedPortionId, setSelectedPortionId] = useState<string>(defaultId);

  const selectedPortion =
    food.portions.find((p) => p.id === selectedPortionId) ??
    food.defaultPortion ??
    food.portions[0] ??
    null;

  const nutrientCards = selectedPortion
    ? [
        {
          label: "النشويات",
          value: `${Math.round(selectedPortion.carbsG)} غ`,
          context: "السكري",
        },
        {
          label: "الصوديوم (الملح)",
          value: `${Math.round(selectedPortion.sodiumMg)} ملغ`,
          context: "الضغط والكلى",
        },
        {
          label: "البوتاسيوم",
          value: `${Math.round(selectedPortion.potassiumMg)} ملغ`,
          context: "الكلى",
        },
        {
          label: "الفوسفور",
          value: `${Math.round(selectedPortion.phosphorusMg)} ملغ`,
          context: "الكلى",
        },
        {
          label: "البروتين",
          value: `${Math.round(selectedPortion.proteinG)} غ`,
          context: "توازن الكلى",
        },
        {
          label: "السعرات",
          value: `${Math.round(selectedPortion.calories)} سعرة`,
          context: "الطاقة",
        },
      ]
    : [];

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/"
          className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-border-subtle bg-surface px-4 text-sm font-bold text-ink transition-colors hover:border-brand hover:text-brand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
        >
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
          <span>العودة إلى شو آكل؟</span>
        </Link>
      </div>

      {/* Sunlit Dish Header */}
      <section className="overflow-hidden rounded-3xl border border-border-subtle bg-surface shadow-[0_14px_34px_-24px_rgba(29,91,140,0.22)]">
        <div className="border-b border-border-subtle bg-sunlit px-6 py-6">
          <span className="inline-flex rounded-full bg-surface px-3 py-1 text-xs font-bold text-brand shadow-xs">
            {CATEGORY_LABELS[food.category]}
          </span>
          <h1 className="mt-3 text-2xl font-bold text-ink sm:text-3xl">
            {food.nameAr}
          </h1>
          <p className="mt-1.5 text-sm text-ink-muted">
            اختاري الكمية بمقياس البيت لرؤية القيم الغذائية التقديرية لهذه الحصة.
          </p>
        </div>

        {/* Household Portion Selector */}
        <div className="space-y-5 p-6">
          <div className="space-y-2.5">
            <p className="text-sm font-bold text-ink">اختاري الكمية بمقياس البيت</p>
            <div
              role="group"
              aria-label="الحصص المنزلية"
              className="grid grid-cols-1 gap-2.5 sm:grid-cols-3"
            >
              {food.portions.map((portion) => {
                const active = selectedPortion?.id === portion.id;
                return (
                  <button
                    key={portion.id}
                    type="button"
                    onClick={() => setSelectedPortionId(portion.id)}
                    aria-pressed={active}
                    className={`flex min-h-[54px] flex-col items-center justify-center rounded-2xl border px-3 py-2 text-center transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand ${
                      active
                        ? "border-brand bg-brand text-brand-foreground shadow-xs"
                        : "border-border-subtle bg-canvas/55 text-ink hover:border-brand/50"
                    }`}
                  >
                    <span className="text-sm font-bold">{portion.labelAr}</span>
                    <span
                      className={`text-xs tabular-nums ${
                        active ? "text-white/85" : "text-ink-muted"
                      }`}
                    >
                      {portion.grams} غرام
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Nutrient breakdown for selected household portion */}
          {selectedPortion ? (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {nutrientCards.map((item) => (
                <div
                  key={item.label}
                  className="rounded-2xl border border-border-subtle bg-canvas/55 p-3.5"
                >
                  <p className="text-xs font-semibold text-ink-muted">
                    {item.label}
                  </p>
                  <p className="mt-1 text-lg font-bold tabular-nums text-ink">
                    {item.value}
                  </p>
                  <p className="mt-0.5 text-[11px] text-ink-muted">
                    {item.context}
                  </p>
                </div>
              ))}
            </div>
          ) : null}

          {/* Practical Kitchen Tip */}
          {food.swapTipAr ? (
            <div className="rounded-2xl border border-caution-border bg-sunlit-warm p-4">
              <div className="flex items-center gap-2 text-sm font-bold text-caution-ink">
                <Sparkles className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>فكرة لطيفة من مطبخ البيت</span>
              </div>
              <p className="mt-1.5 text-sm leading-relaxed text-ink">
                {food.swapTipAr}
              </p>
            </div>
          ) : null}

          {/* Data Source */}
          <div className="flex items-start gap-2 border-t border-border-subtle pt-4 text-xs text-ink-muted">
            <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <p>
              المصدر: {food.dataSource}. الأرقام تقديرية لتنظيم الوجبات اليومية
              وتُعرض قريباً ضمن «صحن الحكم التفاعلي» المخصّص حسب ملفك الصحي.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
