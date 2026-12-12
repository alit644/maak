"use client";

import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Droplets,
  HeartPulse,
  Loader2,
  ShieldAlert,
  Trash2,
  Utensils,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { formatLevantTimeAr } from "@/features/meal-logs/budget";
import {
  GLUCOSE_CONTEXT_LABELS_AR,
  GLUCOSE_CONTEXTS,
  type AlertLevel,
  type GlucoseContext,
  type HealthReadingDto,
  type ReadingSafetyGuidance,
  type ReadingType,
  type RecentMealOption,
} from "@/features/readings/types";

interface ReadingsPanelProps {
  initialReadings: HealthReadingDto[];
  recentMeals: RecentMealOption[];
}

const ALERT_BADGE_STYLES: Record<AlertLevel, { labelAr: string; cls: string }> =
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

function SafetyCard({ safety }: { safety: ReadingSafetyGuidance }) {
  const isCritical = safety.isCritical;
  const isWarning = safety.alertLevel === "warning";

  const containerClass = isCritical
    ? "border-2 border-avoid-border bg-avoid-bg text-avoid-ink"
    : isWarning
      ? "border border-caution-border bg-caution-bg text-caution-ink"
      : "border border-safe-border bg-safe-bg text-safe-ink";

  const Icon = isCritical
    ? ShieldAlert
    : isWarning
      ? AlertTriangle
      : CheckCircle2;

  return (
    <div
      role={isCritical ? "alert" : "status"}
      className={`rounded-2xl p-4 ${containerClass}`}
    >
      <div className="flex items-start gap-2.5">
        <Icon className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
        <div className="space-y-1">
          <p className="text-base font-bold">{safety.titleAr}</p>
          <p className="text-sm leading-relaxed text-ink">{safety.messageAr}</p>
        </div>
      </div>
    </div>
  );
}

export function ReadingsPanel({
  initialReadings,
  recentMeals,
}: ReadingsPanelProps) {
  const router = useRouter();
  const [form, setForm] = useState<{
    readingType: ReadingType;
    glucoseMgDl: string;
    glucoseContext: GlucoseContext;
    relatedMealLogId: string;
    systolicMmhg: string;
    diastolicMmhg: string;
    pulseBpm: string;
    notes: string;
    readings: HealthReadingDto[];
    submitting: boolean;
    errorMessage: string | null;
    lastSavedSafety: ReadingSafetyGuidance | null;
    confirmingDeleteId: string | null;
    deletingId: string | null;
  }>({
    readingType: "glucose",
    glucoseMgDl: "",
    glucoseContext: "post_meal_2h",
    relatedMealLogId: recentMeals[0]?.id ?? "",
    systolicMmhg: "",
    diastolicMmhg: "",
    pulseBpm: "",
    notes: "",
    readings: initialReadings,
    submitting: false,
    errorMessage: null,
    lastSavedSafety: null,
    confirmingDeleteId: null,
    deletingId: null,
  });

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (form.submitting) return;

    setForm((prev) => ({
      ...prev,
      submitting: true,
      errorMessage: null,
      lastSavedSafety: null,
    }));

    const payload =
      form.readingType === "glucose"
        ? {
            readingType: "glucose" as const,
            glucoseMgDl: Number(form.glucoseMgDl),
            glucoseContext: form.glucoseContext,
            relatedMealLogId:
              form.glucoseContext === "post_meal_2h"
                ? form.relatedMealLogId || null
                : null,
            notes: form.notes.trim() || undefined,
          }
        : {
            readingType: "blood_pressure" as const,
            systolicMmhg: Number(form.systolicMmhg),
            diastolicMmhg: Number(form.diastolicMmhg),
            pulseBpm: form.pulseBpm.trim() ? Number(form.pulseBpm) : null,
            notes: form.notes.trim() || undefined,
          };

    try {
      const response = await fetch("/api/readings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = (await response.json()) as {
        error?: string;
        reading?: HealthReadingDto;
        safety?: ReadingSafetyGuidance;
      };

      if (!response.ok || !data.reading) {
        setForm((prev) => ({
          ...prev,
          submitting: false,
          errorMessage: data.error ?? "يرجى التحقق من الرقم المدخل والمحاولة مجدداً.",
        }));
        return;
      }

      setForm((prev) => ({
        ...prev,
        glucoseMgDl: "",
        systolicMmhg: "",
        diastolicMmhg: "",
        pulseBpm: "",
        notes: "",
        readings: [data.reading!, ...prev.readings],
        submitting: false,
        errorMessage: null,
        lastSavedSafety: data.safety ?? data.reading!.safety,
      }));
      router.refresh();
    } catch {
      setForm((prev) => ({
        ...prev,
        submitting: false,
        errorMessage: "تعذّر الاتصال بالخادم، يرجى المحاولة مرة أخرى.",
      }));
    }
  }

  async function handleConfirmDelete(readingId: string) {
    if (form.deletingId) return;

    setForm((prev) => ({ ...prev, deletingId: readingId, errorMessage: null }));

    try {
      const response = await fetch(`/api/readings/${readingId}`, {
        method: "DELETE",
      });

      if (!response.ok) {
        const data = (await response.json()) as { error?: string };
        setForm((prev) => ({
          ...prev,
          deletingId: null,
          confirmingDeleteId: null,
          errorMessage: data.error ?? "تعذّر حذف القراءة.",
        }));
        return;
      }

      setForm((prev) => ({
        ...prev,
        readings: prev.readings.filter((r) => r.id !== readingId),
        deletingId: null,
        confirmingDeleteId: null,
      }));
      router.refresh();
    } catch {
      setForm((prev) => ({
        ...prev,
        deletingId: null,
        confirmingDeleteId: null,
        errorMessage: "تعذّر الاتصال بالخادم.",
      }));
    }
  }

  return (
    <div className="mx-auto w-full max-w-xl space-y-5 px-4 py-6 sm:px-6">
      {/* Compact Header */}
      <header className="flex items-center gap-2.5">
        <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-sunlit-warm text-sunlit-terracotta">
          <HeartPulse className="h-5 w-5" aria-hidden="true" />
        </span>
        <div>
          <h1 className="text-xl font-bold text-ink">قياساتي اليومية</h1>
          <p className="text-xs text-ink-muted">
            سجّلي السكر أو الضغط بخطوتين لتظهر مرتّبة في يومك وتقرير الطبيب.
          </p>
        </div>
      </header>

      {/* Immediate Safety Feedback Card after saving */}
      {form.lastSavedSafety ? (
        <SafetyCard safety={form.lastSavedSafety} />
      ) : null}

      {/* Medium-proportioned Entry Form */}
      <section className="rounded-2xl border border-border-subtle bg-surface p-4 shadow-xs">
        {/* Reading Type Switcher */}
        <div
          role="tablist"
          aria-label="نوع القياس"
          className="grid grid-cols-2 gap-2 rounded-xl bg-canvas p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={form.readingType === "glucose"}
            onClick={() =>
              setForm((prev) => ({
                ...prev,
                readingType: "glucose",
                errorMessage: null,
              }))
            }
            className={`flex min-h-[42px] items-center justify-center gap-1.5 rounded-lg text-sm font-bold transition-colors ${
              form.readingType === "glucose"
                ? "bg-brand text-brand-foreground shadow-xs"
                : "text-ink-muted hover:text-ink"
            }`}
          >
            <Droplets className="h-4 w-4" aria-hidden="true" />
            <span>سكر الدم</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={form.readingType === "blood_pressure"}
            onClick={() =>
              setForm((prev) => ({
                ...prev,
                readingType: "blood_pressure",
                errorMessage: null,
              }))
            }
            className={`flex min-h-[42px] items-center justify-center gap-1.5 rounded-lg text-sm font-bold transition-colors ${
              form.readingType === "blood_pressure"
                ? "bg-brand text-brand-foreground shadow-xs"
                : "text-ink-muted hover:text-ink"
            }`}
          >
            <HeartPulse className="h-4 w-4" aria-hidden="true" />
            <span>ضغط الدم</span>
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          {form.readingType === "glucose" ? (
            <>
              <div className="space-y-1.5">
                <label
                  htmlFor="glucose-value"
                  className="block text-sm font-bold text-ink"
                >
                  قراءة السكر (mg/dL)
                </label>
                <input
                  id="glucose-value"
                  type="number"
                  inputMode="numeric"
                  min={20}
                  max={900}
                  required
                  dir="ltr"
                  placeholder="مثال: 135"
                  value={form.glucoseMgDl}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      glucoseMgDl: e.target.value,
                    }))
                  }
                  className="h-12 w-full rounded-xl border border-border-subtle bg-canvas/60 px-4 text-center text-2xl font-bold tabular-nums text-ink placeholder:text-base placeholder:font-normal placeholder:text-ink-muted/60 focus-visible:border-brand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
                />
              </div>

              <div className="space-y-1.5">
                <span className="block text-sm font-bold text-ink">
                  توقيت القياس
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {GLUCOSE_CONTEXTS.map((ctx) => {
                    const active = form.glucoseContext === ctx;
                    return (
                      <button
                        key={ctx}
                        type="button"
                        onClick={() =>
                          setForm((prev) => ({
                            ...prev,
                            glucoseContext: ctx,
                          }))
                        }
                        aria-pressed={active}
                        className={`min-h-[36px] rounded-full border px-3 text-xs font-bold transition-colors ${
                          active
                            ? "border-brand bg-brand text-brand-foreground"
                            : "border-border-subtle bg-canvas/50 text-ink hover:border-brand/50"
                        }`}
                      >
                        {GLUCOSE_CONTEXT_LABELS_AR[ctx]}
                      </button>
                    );
                  })}
                </div>
              </div>

              {form.glucoseContext === "post_meal_2h" &&
              recentMeals.length > 0 ? (
                <div className="space-y-1.5">
                  <label
                    htmlFor="related-meal-select"
                    className="block text-xs font-bold text-ink-muted"
                  >
                    ربط تلقائي بآخر وجبة (خلال 4 ساعات)
                  </label>
                  <select
                    id="related-meal-select"
                    value={form.relatedMealLogId}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        relatedMealLogId: e.target.value,
                      }))
                    }
                    className="h-10 w-full rounded-xl border border-border-subtle bg-canvas/60 px-3 text-sm font-medium text-ink focus-visible:border-brand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
                  >
                    {recentMeals.map((meal) => (
                      <option key={meal.id} value={meal.id}>
                        {meal.summaryAr} ({formatLevantTimeAr(meal.loggedAt)})
                      </option>
                    ))}
                    <option value="">بدون ربط بوجبة</option>
                  </select>
                </div>
              ) : null}
            </>
          ) : (
            <div className="grid grid-cols-3 gap-2.5">
              <div className="space-y-1">
                <label
                  htmlFor="bp-systolic"
                  className="block text-xs font-bold text-ink"
                >
                  العلوي (الانقباضي)
                </label>
                <input
                  id="bp-systolic"
                  type="number"
                  inputMode="numeric"
                  min={50}
                  max={260}
                  required
                  dir="ltr"
                  placeholder="130"
                  value={form.systolicMmhg}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      systolicMmhg: e.target.value,
                    }))
                  }
                  className="h-12 w-full rounded-xl border border-border-subtle bg-canvas/60 px-2 text-center text-xl font-bold tabular-nums text-ink focus-visible:border-brand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
                />
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="bp-diastolic"
                  className="block text-xs font-bold text-ink"
                >
                  السفلي (الانبساطي)
                </label>
                <input
                  id="bp-diastolic"
                  type="number"
                  inputMode="numeric"
                  min={30}
                  max={160}
                  required
                  dir="ltr"
                  placeholder="80"
                  value={form.diastolicMmhg}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      diastolicMmhg: e.target.value,
                    }))
                  }
                  className="h-12 w-full rounded-xl border border-border-subtle bg-canvas/60 px-2 text-center text-xl font-bold tabular-nums text-ink focus-visible:border-brand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
                />
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="bp-pulse"
                  className="block text-xs font-bold text-ink-muted"
                >
                  النبض (اختياري)
                </label>
                <input
                  id="bp-pulse"
                  type="number"
                  inputMode="numeric"
                  min={30}
                  max={220}
                  dir="ltr"
                  placeholder="72"
                  value={form.pulseBpm}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      pulseBpm: e.target.value,
                    }))
                  }
                  className="h-12 w-full rounded-xl border border-border-subtle bg-canvas/60 px-2 text-center text-xl font-bold tabular-nums text-ink focus-visible:border-brand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
                />
              </div>
            </div>
          )}

          {form.errorMessage ? (
            <p
              role="alert"
              className="rounded-xl border border-avoid-border bg-avoid-bg px-3.5 py-2 text-xs font-bold text-avoid-ink"
            >
              {form.errorMessage}
            </p>
          ) : null}

          <div className="flex items-center justify-end">
            <button
              type="submit"
              disabled={form.submitting}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-brand px-5 text-sm font-bold text-brand-foreground shadow-xs transition-colors hover:bg-brand-hover disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
            >
              {form.submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  <span>جاري الحفظ...</span>
                </>
              ) : (
                <span>حفظ القراءة</span>
              )}
            </button>
          </div>
        </form>
      </section>

      {/* Today's Readings List */}
      <section aria-label="قياسات اليوم" className="space-y-2.5">
        <h2 className="text-base font-bold text-ink">قياسات اليوم</h2>

        {form.readings.length === 0 ? (
          <div className="rounded-2xl border border-border-subtle bg-surface px-5 py-7 text-center">
            <p className="text-sm font-bold text-ink">
              لسه ما سجّلتي قياسات اليوم
            </p>
            <p className="mt-1 text-xs text-ink-muted">
              أدخلي أول قراءة سكر أو ضغط بالأعلى لتُحفظ تلقائياً في سجل اليوم.
            </p>
          </div>
        ) : (
          <ul className="space-y-2.5">
            {form.readings.map((reading) => {
              const badge = ALERT_BADGE_STYLES[reading.alertLevel];
              const isConfirming = form.confirmingDeleteId === reading.id;
              const isDeleting = form.deletingId === reading.id;

              return (
                <li
                  key={reading.id}
                  className="rounded-2xl border border-border-subtle bg-surface p-3.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-sunlit text-brand">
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
                            className="text-lg font-bold tabular-nums text-ink"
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
                        <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-ink-muted">
                          <span className="inline-flex items-center gap-1 tabular-nums">
                            <Clock className="h-3 w-3" aria-hidden="true" />
                            {formatLevantTimeAr(reading.measuredAt)}
                          </span>
                          {reading.glucoseContext ? (
                            <span>
                              ·{" "}
                              {GLUCOSE_CONTEXT_LABELS_AR[reading.glucoseContext]}
                            </span>
                          ) : null}
                          {reading.pulseBpm ? (
                            <span className="tabular-nums">
                              · نبض {reading.pulseBpm}
                            </span>
                          ) : null}
                        </div>
                      </div>
                    </div>

                    {isConfirming ? (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleConfirmDelete(reading.id)}
                          disabled={isDeleting}
                          className="inline-flex min-h-[34px] items-center gap-1 rounded-lg bg-avoid-ink px-2.5 text-xs font-bold text-white"
                        >
                          {isDeleting ? (
                            <Loader2
                              className="h-3.5 w-3.5 animate-spin"
                              aria-hidden="true"
                            />
                          ) : null}
                          <span>تأكيد</span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setForm((prev) => ({
                              ...prev,
                              confirmingDeleteId: null,
                            }))
                          }
                          disabled={isDeleting}
                          className="inline-flex min-h-[34px] items-center rounded-lg border border-border-subtle bg-canvas px-2 text-xs font-bold text-ink-muted"
                        >
                          إلغاء
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() =>
                          setForm((prev) => ({
                            ...prev,
                            confirmingDeleteId: reading.id,
                          }))
                        }
                        aria-label="حذف القراءة"
                        className="inline-flex min-h-[34px] items-center gap-1 rounded-lg px-2 text-xs font-semibold text-ink-muted hover:bg-avoid-bg hover:text-avoid-ink"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>حذف</span>
                      </button>
                    )}
                  </div>

                  {reading.relatedMealSummaryAr ? (
                    <p className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-canvas px-2.5 py-1 text-xs font-medium text-ink-muted">
                      <Utensils className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
                      <span>مرتبطة بـ {reading.relatedMealSummaryAr}</span>
                    </p>
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
