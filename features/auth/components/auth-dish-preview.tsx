"use client";

import { AlertTriangle, CheckCircle2, Sparkles } from "lucide-react";
import { useState } from "react";

type DishKey = "mujaddara" | "mulukhiyah" | "labneh";
type PortionIndex = 0 | 1;

interface DishPortionPreview {
  label: string;
  verdict: "safe" | "caution";
  headline: string;
  note: string;
  lenses: { label: string; status: string; tone: "safe" | "caution" }[];
}

interface DishShowcaseItem {
  name: string;
  subtitle: string;
  portions: [DishPortionPreview, DishPortionPreview];
}

const DISHES: Record<DishKey, DishShowcaseItem> = {
  mujaddara: {
    name: "مجدرة برغل",
    subtitle: "غداء بيتي دافئ",
    portions: [
      {
        label: "نصف صحن",
        verdict: "safe",
        headline: "مناسب بهذه الكمية",
        note: "مع سلطة خيار وخس بدون ملح إضافي — طعم البيت بأمان.",
        lenses: [
          { label: "السكري", status: "نشويات متوازنة", tone: "safe" },
          { label: "الضغط", status: "ملح خفيف", tone: "safe" },
          { label: "الكلى", status: "بوتاسيوم ضمن الحد", tone: "safe" },
        ],
      },
      {
        label: "صحن وسط",
        verdict: "caution",
        headline: "الأفضل تصغير الكمية لنصف صحن",
        note: "العدس والبرغل ممتازان بكمية صغيرة، لكن الصحن الوسط يرفع البوتاسيوم.",
        lenses: [
          { label: "السكري", status: "نشويات أعلى", tone: "caution" },
          { label: "الضغط", status: "مقبول", tone: "safe" },
          { label: "الكلى", status: "بوتاسيوم مرتفع", tone: "caution" },
        ],
      },
    ],
  },
  mulukhiyah: {
    name: "ملوخية بالدجاج",
    subtitle: "مع 3 ملاعق رز",
    portions: [
      {
        label: "صحن صغير",
        verdict: "safe",
        headline: "خيار لطيف ومريح",
        note: "قدّميها مع عصرة ليمون طازجة وبدون مكعبات مرق مالحة.",
        lenses: [
          { label: "السكري", status: "مناسب جداً", tone: "safe" },
          { label: "الضغط", status: "ملح منخفض", tone: "safe" },
          { label: "الكلى", status: "ضمن الحدود", tone: "safe" },
        ],
      },
      {
        label: "صحن كبير مع رز",
        verdict: "caution",
        headline: "خفّفي الرز لـ 3 ملاعق فقط",
        note: "الملوخية لطيفة، لكن كمية الرز والمرق معاً ترفع السكر والبوتاسيوم.",
        lenses: [
          { label: "السكري", status: "نشويات عالية", tone: "caution" },
          { label: "الضغط", status: "انتباه للملح", tone: "caution" },
          { label: "الكلى", status: "كمية أكبر", tone: "caution" },
        ],
      },
    ],
  },
  labneh: {
    name: "لبنة وزيت زيتون",
    subtitle: "فطور صباحي",
    portions: [
      {
        label: "ملعقتان مع ربع رغيف",
        verdict: "safe",
        headline: "فطور هادئ ولذيذ",
        note: "مع رشة نعنع يابس وخيار مقشّر — يبعث نشاطاً بلا تعب.",
        lenses: [
          { label: "السكري", status: "متوازن للصبح", tone: "safe" },
          { label: "الضغط", status: "صوديوم قليل", tone: "safe" },
          { label: "الكلى", status: "فوسفور خفيف", tone: "safe" },
        ],
      },
      {
        label: "نصف كوب مع رغيف كامل",
        verdict: "caution",
        headline: "الأفضل الاكتفاء بملعقتين",
        note: "زيادة اللبنة مع رغيف كامل ترفع النشويات والفوسفور معاً.",
        lenses: [
          { label: "السكري", status: "نشويات أعلى", tone: "caution" },
          { label: "الضغط", status: "صوديوم متوسط", tone: "safe" },
          { label: "الكلى", status: "فوسفور أعلى", tone: "caution" },
        ],
      },
    ],
  },
};

export function AuthDishPreview() {
  const [selection, setSelection] = useState<{
    dish: DishKey;
    portionIndex: PortionIndex;
  }>({
    dish: "mujaddara",
    portionIndex: 0,
  });

  const activeDish = DISHES[selection.dish];
  const current = activeDish.portions[selection.portionIndex];
  const isSafe = current.verdict === "safe";

  return (
    <div
      className="relative overflow-hidden rounded-3xl border border-border-subtle bg-surface p-5 shadow-[0_18px_40px_-24px_rgba(29,91,140,0.26)] transition-all duration-200"
      aria-label="معاينة تفاعلية لأكلات البيت الشامي في معك"
    >
      {/* Dish selector pills — warm and inviting */}
      <div className="flex flex-wrap items-center gap-2 pb-4">
        <span className="inline-flex items-center gap-1 text-xs font-semibold text-sunlit-terracotta">
          <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
          <span>جرّب أكلة:</span>
        </span>
        {(Object.keys(DISHES) as DishKey[]).map((key) => {
          const active = selection.dish === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => setSelection({ dish: key, portionIndex: 0 })}
              aria-pressed={active}
              className={`min-h-[34px] rounded-full px-3 text-xs font-semibold transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand ${
                active
                  ? "bg-brand text-brand-foreground shadow-xs"
                  : "bg-canvas text-ink-muted hover:bg-sunlit hover:text-ink"
              }`}
            >
              {DISHES[key].name}
            </button>
          );
        })}
      </div>

      {/* Dish title + household portion switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border-subtle pt-4">
        <div>
          <p className="text-base font-bold text-ink">{activeDish.name}</p>
          <p className="text-xs text-ink-muted">{activeDish.subtitle}</p>
        </div>

        <div
          role="group"
          aria-label="اختيار الكمية بمقياس البيت"
          className="inline-flex rounded-xl border border-border-subtle bg-canvas p-1"
        >
          {activeDish.portions.map((portion, idx) => {
            const index = idx as PortionIndex;
            const active = selection.portionIndex === index;
            return (
              <button
                key={portion.label}
                type="button"
                onClick={() =>
                  setSelection((prev) => ({ ...prev, portionIndex: index }))
                }
                aria-pressed={active}
                className={`min-h-[36px] rounded-lg px-3 text-xs font-semibold transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand ${
                  active
                    ? "bg-surface text-brand shadow-xs"
                    : "text-ink-muted hover:text-ink"
                }`}
              >
                {portion.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Live sunlit verdict plate */}
      <div
        className={`mt-4 flex items-start gap-3 rounded-2xl border px-4 py-3.5 transition-colors duration-200 ${
          isSafe
            ? "border-safe-border bg-safe-bg text-safe-ink"
            : "border-caution-border bg-sunlit-warm text-caution-ink"
        }`}
      >
        {isSafe ? (
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
        ) : (
          <AlertTriangle
            className="mt-0.5 h-5 w-5 shrink-0"
            aria-hidden="true"
          />
        )}
        <div>
          <p className="text-sm font-bold">{current.headline}</p>
          <p className="mt-0.5 text-xs leading-relaxed text-ink/85">
            {current.note}
          </p>
        </div>
      </div>

      {/* Three condition lenses */}
      <div className="mt-3.5 grid grid-cols-3 gap-2">
        {current.lenses.map((lens) => (
          <div
            key={lens.label}
            className="rounded-xl border border-border-subtle/80 bg-canvas/75 px-2.5 py-2"
          >
            <p className="text-[11px] font-semibold text-ink-muted">
              {lens.label}
            </p>
            <p
              className={`mt-0.5 text-xs font-bold ${
                lens.tone === "safe" ? "text-safe-ink" : "text-caution-ink"
              }`}
            >
              {lens.status}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}
