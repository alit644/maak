"use client";

import {
  Activity,
  AlertCircle,
  CheckCircle2,
  Droplets,
  HeartPulse,
  Info,
  Loader2,
  RotateCcw,
  Save,
  ShieldAlert,
  Smartphone,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import {
  computeReferenceLimits,
  suggestCkdStageFromPercent,
  type CkdStage,
  type DiabetesTreatment,
  type LimitSource,
} from "@/features/patient-profile/defaults";
import {
  DIALYSIS_OUT_OF_SCOPE_MESSAGE,
  updatePatientProfileSchema,
} from "@/features/patient-profile/schemas";
import type { PatientProfileDto } from "@/features/patient-profile/service";

interface ProfileEditorProps {
  initialProfile: PatientProfileDto;
}

interface ProfileFormState {
  displayName: string;
  hasDiabetes: boolean;
  diabetesTreatment: DiabetesTreatment;
  hasHypertension: boolean;
  hasCkd: boolean;
  ckdStage: CkdStage;
  ckdFunctionPercentText: string;
  limits: {
    dailyCarbsG: string;
    mealCarbsG: string;
    dailySodiumMg: string;
    dailyPotassiumMg: string;
    dailyPhosphorusMg: string;
    dailyProteinG: string;
    glucoseLowMgDl: string;
    glucoseHighMgDl: string;
    source: LimitSource;
  };
}

interface ProfileUiState {
  isSaving: boolean;
  dialysisAttempted: boolean;
  formError: string | null;
  successMessage: string | null;
  fieldErrors: Record<string, string>;
}

const TREATMENT_OPTIONS: { value: DiabetesTreatment; label: string }[] = [
  { value: "insulin", label: "إبر إنسولين" },
  { value: "oral", label: "حبوب" },
  { value: "both", label: "إنسولين وحبوب" },
  { value: "diet_only", label: "حمية فقط" },
];

const CKD_STAGE_OPTIONS: { value: Exclude<CkdStage, "none">; label: string; range: string }[] = [
  { value: "stage_3a", label: "المرحلة 3a", range: "45–59%" },
  { value: "stage_3b", label: "المرحلة 3b", range: "30–44%" },
  { value: "stage_4", label: "المرحلة 4", range: "15–29%" },
];

const LIMIT_FIELDS: {
  key: keyof Omit<ProfileFormState["limits"], "source">;
  label: string;
  unit: string;
  hint: string;
}[] = [
  {
    key: "dailyCarbsG",
    label: "النشويات اليومية",
    unit: "غ",
    hint: "لضبط السكر دون هبوط",
  },
  {
    key: "mealCarbsG",
    label: "النشويات للوجبة الواحدة",
    unit: "غ",
    hint: "الحد المريح في كل وجبة رئيسية",
  },
  {
    key: "dailySodiumMg",
    label: "الصوديوم (الملح) اليومي",
    unit: "ملغ",
    hint: "مهم جداً لضغط الدم والكلى",
  },
  {
    key: "dailyPotassiumMg",
    label: "البوتاسيوم اليومي",
    unit: "ملغ",
    hint: "لحماية الكلى في المراحل 3–4",
  },
  {
    key: "dailyPhosphorusMg",
    label: "الفوسفور اليومي",
    unit: "ملغ",
    hint: "للمحافظة على وظائف الكلى",
  },
  {
    key: "dailyProteinG",
    label: "البروتين اليومي",
    unit: "غ",
    hint: "اعتدال مناسب لقصور الكلى بدون غسيل",
  },
  {
    key: "glucoseLowMgDl",
    label: "تنبيه هبوط السكر (أقل من)",
    unit: "mg/dL",
    hint: "المرجع العلمي: 70 mg/dL",
  },
  {
    key: "glucoseHighMgDl",
    label: "تنبيه ارتفاع السكر (أعلى من)",
    unit: "mg/dL",
    hint: "المرجع العلمي: 250 mg/dL",
  },
];

function profileToFormState(profile: PatientProfileDto): ProfileFormState {
  return {
    displayName: profile.displayName,
    hasDiabetes: profile.hasDiabetes,
    diabetesTreatment: profile.diabetesTreatment,
    hasHypertension: profile.hasHypertension,
    hasCkd: profile.hasCkd,
    ckdStage: profile.ckdStage,
    ckdFunctionPercentText:
      profile.ckdFunctionPercent !== null
        ? String(profile.ckdFunctionPercent)
        : "",
    limits: {
      dailyCarbsG: String(profile.limits.dailyCarbsG),
      mealCarbsG: String(profile.limits.mealCarbsG),
      dailySodiumMg: String(profile.limits.dailySodiumMg),
      dailyPotassiumMg: String(profile.limits.dailyPotassiumMg),
      dailyPhosphorusMg: String(profile.limits.dailyPhosphorusMg),
      dailyProteinG: String(profile.limits.dailyProteinG),
      glucoseLowMgDl: String(profile.limits.glucoseLowMgDl),
      glucoseHighMgDl: String(profile.limits.glucoseHighMgDl),
      source: profile.limits.source,
    },
  };
}

function parseIntField(value: string): number {
  const trimmed = value.trim();
  if (!trimmed) return Number.NaN;
  const parsed = Number(trimmed);
  return Number.isInteger(parsed) ? parsed : Number.NaN;
}

export function ProfileEditor({ initialProfile }: ProfileEditorProps) {
  const router = useRouter();
  const [form, setForm] = useState<ProfileFormState>(() =>
    profileToFormState(initialProfile),
  );
  const [ui, setUi] = useState<ProfileUiState>({
    isSaving: false,
    dialysisAttempted: false,
    formError: null,
    successMessage: null,
    fieldErrors: {},
  });

  function updateCondition<K extends keyof Omit<ProfileFormState, "limits">>(
    key: K,
    value: ProfileFormState[K],
  ) {
    setForm((prev) => {
      const next = { ...prev, [key]: value };
      if (key === "hasCkd") {
        if (value === true && prev.ckdStage === "none") {
          next.ckdStage = "stage_4";
        }
        if (value === false) {
          next.ckdStage = "none";
          next.ckdFunctionPercentText = "";
        }
      }
      return next;
    });
    setUi((prev) => ({ ...prev, successMessage: null, formError: null }));
  }

  function updateLimitField(
    key: keyof Omit<ProfileFormState["limits"], "source">,
    value: string,
  ) {
    setForm((prev) => ({
      ...prev,
      limits: {
        ...prev.limits,
        [key]: value,
        source: "doctor_custom",
      },
    }));
    setUi((prev) => ({ ...prev, successMessage: null, formError: null }));
  }

  function handleApplyReferenceLimits() {
    const computed = computeReferenceLimits({
      hasDiabetes: form.hasDiabetes,
      diabetesTreatment: form.diabetesTreatment,
      hasHypertension: form.hasHypertension,
      hasCkd: form.hasCkd,
      ckdStage: form.hasCkd ? form.ckdStage : "none",
    });

    setForm((prev) => ({
      ...prev,
      limits: {
        dailyCarbsG: String(computed.dailyCarbsG),
        mealCarbsG: String(computed.mealCarbsG),
        dailySodiumMg: String(computed.dailySodiumMg),
        dailyPotassiumMg: String(computed.dailyPotassiumMg),
        dailyPhosphorusMg: String(computed.dailyPhosphorusMg),
        dailyProteinG: String(computed.dailyProteinG),
        glucoseLowMgDl: String(computed.glucoseLowMgDl),
        glucoseHighMgDl: String(computed.glucoseHighMgDl),
        source: "reference_default",
      },
    }));

    setUi((prev) => ({
      ...prev,
      fieldErrors: {},
      formError: null,
      successMessage:
        "تم احتساب القيم المرجعية العلمية حسب الأمراض المفعّلة — اضغط «حفظ الملف» لاعتمادها.",
    }));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setUi((prev) => ({
      ...prev,
      formError: null,
      successMessage: null,
      fieldErrors: {},
    }));

    const trimmedPercent = form.ckdFunctionPercentText.trim();
    const parsedPercent =
      form.hasCkd && trimmedPercent !== ""
        ? parseIntField(trimmedPercent)
        : null;

    const payload = {
      displayName: form.displayName,
      hasDiabetes: form.hasDiabetes,
      diabetesTreatment: form.diabetesTreatment,
      hasHypertension: form.hasHypertension,
      hasCkd: form.hasCkd,
      ckdStage: form.hasCkd ? form.ckdStage : ("none" as const),
      ckdFunctionPercent: parsedPercent,
      isDialysis: false as const,
      limits: {
        dailyCarbsG: parseIntField(form.limits.dailyCarbsG),
        mealCarbsG: parseIntField(form.limits.mealCarbsG),
        dailySodiumMg: parseIntField(form.limits.dailySodiumMg),
        dailyPotassiumMg: parseIntField(form.limits.dailyPotassiumMg),
        dailyPhosphorusMg: parseIntField(form.limits.dailyPhosphorusMg),
        dailyProteinG: parseIntField(form.limits.dailyProteinG),
        glucoseLowMgDl: parseIntField(form.limits.glucoseLowMgDl),
        glucoseHighMgDl: parseIntField(form.limits.glucoseHighMgDl),
        source: form.limits.source,
      },
    };

    const parsed = updatePatientProfileSchema.safeParse(payload);
    if (!parsed.success) {
      const nextErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path.join(".");
        if (key && !nextErrors[key]) {
          nextErrors[key] = issue.message;
        }
      }
      setUi((prev) => ({
        ...prev,
        fieldErrors: nextErrors,
        formError:
          parsed.error.issues[0]?.message ??
          "يرجى مراجعة القيم المحددة باللون الأحمر قبل الحفظ.",
      }));
      return;
    }

    setUi((prev) => ({ ...prev, isSaving: true }));
    try {
      const response = await fetch("/api/patient/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      });

      const data = (await response.json()) as {
        profile?: PatientProfileDto;
        error?: string;
        fieldErrors?: Record<string, string>;
      };

      if (!response.ok || !data.profile) {
        setUi((prev) => ({
          ...prev,
          isSaving: false,
          fieldErrors: data.fieldErrors ?? {},
          formError:
            data.error ?? "تعذّر حفظ الملف الصحي حالياً. يرجى المحاولة مجدداً.",
        }));
        return;
      }

      setForm(profileToFormState(data.profile));
      setUi((prev) => ({
        ...prev,
        isSaving: false,
        dialysisAttempted: false,
        fieldErrors: {},
        formError: null,
        successMessage: "تم حفظ الملف الصحي وتحديث قواعد التقييم بنجاح.",
      }));
      router.refresh();
    } catch {
      setUi((prev) => ({
        ...prev,
        isSaving: false,
        formError: "تعذّر الاتصال بالخادم. تحقق من الإنترنت وحاول مرة أخرى.",
      }));
    }
  }

  const parsedPercentHint =
    form.hasCkd && form.ckdFunctionPercentText.trim() !== ""
      ? parseIntField(form.ckdFunctionPercentText)
      : null;

  const suggestedStage =
    parsedPercentHint !== null &&
    !Number.isNaN(parsedPercentHint) &&
    parsedPercentHint >= 1 &&
    parsedPercentHint <= 100
      ? suggestCkdStageFromPercent(parsedPercentHint)
      : null;

  const usesInsulin =
    form.hasDiabetes &&
    (form.diabetesTreatment === "insulin" || form.diabetesTreatment === "both");

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-7">
      {/* Sunlit overview bar */}
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-border-subtle bg-sunlit px-6 py-5">
        <div className="space-y-1.5">
          <p className="text-xs font-semibold text-brand">الملف المعتمد لقواعد الأكل</p>
          <div className="flex flex-wrap items-center gap-2">
            {form.hasDiabetes ? (
              <span className="rounded-full bg-surface px-3 py-1 text-xs font-semibold text-ink shadow-xs">
                السكري (
                {
                  TREATMENT_OPTIONS.find(
                    (o) => o.value === form.diabetesTreatment,
                  )?.label
                }
                )
              </span>
            ) : null}
            {form.hasHypertension ? (
              <span className="rounded-full bg-surface px-3 py-1 text-xs font-semibold text-ink shadow-xs">
                ارتفاع الضغط
              </span>
            ) : null}
            {form.hasCkd ? (
              <span className="rounded-full bg-surface px-3 py-1 text-xs font-semibold text-ink shadow-xs">
                قصور الكلى{" "}
                {form.ckdFunctionPercentText.trim()
                  ? `(${form.ckdFunctionPercentText.trim()}%)`
                  : ""}
              </span>
            ) : null}
            {!form.hasDiabetes && !form.hasHypertension && !form.hasCkd ? (
              <span className="text-xs text-ink-muted">
                لم يتم تفعيل أي حالة مزمنة بعد
              </span>
            ) : null}
          </div>
        </div>

        <Link
          href="/caregiver/devices"
          className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-brand/20 bg-surface px-4 text-sm font-semibold text-brand transition-colors hover:bg-canvas focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
        >
          <Smartphone className="h-4 w-4" aria-hidden="true" />
          <span>أجهزة المريضة</span>
        </Link>
      </section>

      {/* Form status messages */}
      {ui.formError ? (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-2xl border border-avoid-border bg-avoid-bg p-4 text-sm text-avoid-ink"
        >
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
          <p>{ui.formError}</p>
        </div>
      ) : null}

      {ui.successMessage ? (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-2xl border border-safe-border bg-safe-bg p-4 text-sm font-medium text-safe-ink"
        >
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
          <p>{ui.successMessage}</p>
        </div>
      ) : null}

      {/* Section 1: Name & Active Conditions */}
      <section className="rounded-3xl border border-border-subtle bg-surface p-6 shadow-[0_14px_34px_-24px_rgba(26,36,31,0.16)]">
        <h2 className="text-lg font-bold text-ink">بيانات المريضة والأمراض النشطة</h2>
        <p className="mt-1 text-sm text-ink-muted">
          يعتمد محرّك التقييم الغذائي على هذه الإعدادات مباشرة عند فحص كل أكلة.
        </p>

        {/* Patient display name */}
        <div className="mt-5 max-w-md space-y-1.5">
          <label
            htmlFor="patient-display-name"
            className="block text-sm font-semibold text-ink"
          >
            الاسم الظاهر للمريضة في التطبيق
          </label>
          <input
            id="patient-display-name"
            type="text"
            value={form.displayName}
            onChange={(e) => updateCondition("displayName", e.target.value)}
            aria-invalid={Boolean(ui.fieldErrors.displayName)}
            className="min-h-[48px] w-full rounded-xl border border-border-subtle bg-canvas/55 px-3.5 text-[15px] text-ink focus-visible:border-brand focus-visible:bg-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
          />
          {ui.fieldErrors.displayName ? (
            <p className="text-xs font-medium text-avoid-ink">
              {ui.fieldErrors.displayName}
            </p>
          ) : null}
        </div>

        {/* 3 Condition Cards */}
        <div className="mt-6 space-y-4">
          {/* Diabetes */}
          <div className="rounded-2xl border border-border-subtle bg-canvas/40 p-4">
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sunlit text-brand">
                  <Droplets className="h-5 w-5" aria-hidden="true" />
                </span>
                <div>
                  <p className="text-base font-bold text-ink">السكري</p>
                  <p className="text-xs text-ink-muted">
                    مراقبة النشويات لكل وجبة ولليوم وتنبيهات الهبوط والارتفاع.
                  </p>
                </div>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={form.hasDiabetes}
                aria-label="تفعيل متابعة السكري"
                onClick={() => updateCondition("hasDiabetes", !form.hasDiabetes)}
                className={`relative inline-flex h-8 w-14 shrink-0 items-center rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand ${
                  form.hasDiabetes ? "bg-brand" : "bg-border-subtle"
                }`}
              >
                <span
                  className={`inline-block h-6 w-6 rounded-full bg-white shadow-xs transition-transform ${
                    form.hasDiabetes ? "-translate-x-7" : "-translate-x-1"
                  }`}
                />
              </button>
            </div>

            {form.hasDiabetes ? (
              <div className="mt-4 space-y-3 border-t border-border-subtle/80 pt-4">
                <p className="text-xs font-semibold text-ink-muted">
                  نوع علاج السكري
                </p>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {TREATMENT_OPTIONS.map((opt) => {
                    const active = form.diabetesTreatment === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() =>
                          updateCondition("diabetesTreatment", opt.value)
                        }
                        aria-pressed={active}
                        className={`min-h-[44px] rounded-xl border px-3 text-sm font-semibold transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand ${
                          active
                            ? "border-brand bg-brand text-brand-foreground"
                            : "border-border-subtle bg-surface text-ink hover:border-brand/50"
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>

                {usesInsulin ? (
                  <div className="flex items-start gap-2 rounded-xl border border-brand/20 bg-sunlit/80 px-3.5 py-2.5 text-xs leading-relaxed text-ink">
                    <Info
                      className="mt-0.5 h-4 w-4 shrink-0 text-brand"
                      aria-hidden="true"
                    />
                    <p>
                      لحماية المريضة من هبوط السكر مع الإنسولين، لا ينصح «معك»
                      أبداً بقطع النشويات تماماً، ولا يحسب أو يعدّل جرعات
                      الإنسولين.
                    </p>
                  </div>
                ) : null}
              </div>
            ) : null}
          </div>

          {/* Hypertension */}
          <div className="rounded-2xl border border-border-subtle bg-canvas/40 p-4">
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sunlit-warm text-sunlit-terracotta">
                  <HeartPulse className="h-5 w-5" aria-hidden="true" />
                </span>
                <div>
                  <p className="text-base font-bold text-ink">ارتفاع ضغط الدم</p>
                  <p className="text-xs text-ink-muted">
                    ضبط الصوديوم والملح في الأكلات الشامية والمخللات والأجبان.
                  </p>
                </div>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={form.hasHypertension}
                aria-label="تفعيل متابعة ارتفاع ضغط الدم"
                onClick={() =>
                  updateCondition("hasHypertension", !form.hasHypertension)
                }
                className={`relative inline-flex h-8 w-14 shrink-0 items-center rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand ${
                  form.hasHypertension ? "bg-brand" : "bg-border-subtle"
                }`}
              >
                <span
                  className={`inline-block h-6 w-6 rounded-full bg-white shadow-xs transition-transform ${
                    form.hasHypertension ? "-translate-x-7" : "-translate-x-1"
                  }`}
                />
              </button>
            </div>
          </div>

          {/* Pre-Dialysis CKD */}
          <div className="rounded-2xl border border-border-subtle bg-canvas/40 p-4">
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-safe-bg text-safe-ink">
                  <Activity className="h-5 w-5" aria-hidden="true" />
                </span>
                <div>
                  <p className="text-base font-bold text-ink">
                    قصور الكلى (بدون غسيل)
                  </p>
                  <p className="text-xs text-ink-muted">
                    مراقبة البوتاسيوم والفوسفور والصوديوم والاعتدال في البروتين.
                  </p>
                </div>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={form.hasCkd}
                aria-label="تفعيل متابعة قصور الكلى"
                onClick={() => updateCondition("hasCkd", !form.hasCkd)}
                className={`relative inline-flex h-8 w-14 shrink-0 items-center rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand ${
                  form.hasCkd ? "bg-brand" : "bg-border-subtle"
                }`}
              >
                <span
                  className={`inline-block h-6 w-6 rounded-full bg-white shadow-xs transition-transform ${
                    form.hasCkd ? "-translate-x-7" : "-translate-x-1"
                  }`}
                />
              </button>
            </div>

            {form.hasCkd ? (
              <div className="mt-4 space-y-4 border-t border-border-subtle/80 pt-4">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <label
                      htmlFor="ckd-percent"
                      className="block text-sm font-semibold text-ink"
                    >
                      نسبة عمل الكلى (%) — اختياري
                    </label>
                    <div className="relative">
                      <input
                        id="ckd-percent"
                        type="number"
                        inputMode="numeric"
                        min={1}
                        max={100}
                        placeholder="مثال: 27"
                        value={form.ckdFunctionPercentText}
                        onChange={(e) =>
                          updateCondition("ckdFunctionPercentText", e.target.value)
                        }
                        aria-invalid={Boolean(ui.fieldErrors.ckdFunctionPercent)}
                        className="min-h-[48px] w-full rounded-xl border border-border-subtle bg-surface pe-12 ps-3.5 text-base font-semibold tabular-nums text-ink focus-visible:border-brand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
                      />
                      <span className="pointer-events-none absolute inset-y-0 end-3.5 flex items-center text-sm font-bold text-ink-muted">
                        %
                      </span>
                    </div>
                    {ui.fieldErrors.ckdFunctionPercent ? (
                      <p className="text-xs font-medium text-avoid-ink">
                        {ui.fieldErrors.ckdFunctionPercent}
                      </p>
                    ) : suggestedStage && suggestedStage !== form.ckdStage ? (
                      <button
                        type="button"
                        onClick={() => updateCondition("ckdStage", suggestedStage)}
                        className="text-xs font-semibold text-brand underline underline-offset-4 hover:text-brand-hover"
                      >
                        توافق غالباً{" "}
                        {
                          CKD_STAGE_OPTIONS.find(
                            (o) => o.value === suggestedStage,
                          )?.label
                        }{" "}
                        — اضغط لاختيارها
                      </button>
                    ) : null}
                  </div>

                  <div className="space-y-1.5">
                    <p className="text-sm font-semibold text-ink">مرحلة الكلى</p>
                    <div className="grid grid-cols-3 gap-2">
                      {CKD_STAGE_OPTIONS.map((opt) => {
                        const active = form.ckdStage === opt.value;
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() => updateCondition("ckdStage", opt.value)}
                            aria-pressed={active}
                            className={`flex min-h-[48px] flex-col items-center justify-center rounded-xl border px-2 py-1 text-center transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand ${
                              active
                                ? "border-brand bg-brand text-brand-foreground"
                                : "border-border-subtle bg-surface text-ink hover:border-brand/50"
                            }`}
                          >
                            <span className="text-xs font-bold">{opt.label}</span>
                            <span
                              className={`text-[11px] tabular-nums ${
                                active ? "text-white/85" : "text-ink-muted"
                              }`}
                            >
                              {opt.range}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                    {ui.fieldErrors.ckdStage ? (
                      <p className="text-xs font-medium text-avoid-ink">
                        {ui.fieldErrors.ckdStage}
                      </p>
                    ) : null}
                  </div>
                </div>

                {/* Dialysis Out-of-Scope Safety Guardrail */}
                <div className="rounded-xl border border-caution-border bg-sunlit-warm/80 p-3.5">
                  <label className="flex min-h-[44px] cursor-pointer items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-bold text-ink">
                        هل المريضة على غسيل الكلى (Dialysis)؟
                      </p>
                      <p className="text-xs text-ink-muted">
                        النسخة الأولى مخصصة لقصور الكلى قبل الغسيل فقط.
                      </p>
                    </div>
                    <input
                      type="checkbox"
                      checked={false}
                      onChange={() =>
                        setUi((prev) => ({ ...prev, dialysisAttempted: true }))
                      }
                      aria-label="تحديد غسيل الكلى (غير مدعوم في النسخة الأولى)"
                      className="h-5 w-5 shrink-0 accent-avoid-ink"
                    />
                  </label>

                  {ui.dialysisAttempted ? (
                    <div
                      role="alert"
                      className="mt-3 flex items-start gap-2.5 rounded-xl border border-avoid-border bg-avoid-bg p-3 text-xs leading-relaxed text-avoid-ink"
                    >
                      <ShieldAlert
                        className="mt-0.5 h-5 w-5 shrink-0"
                        aria-hidden="true"
                      />
                      <p className="font-medium">
                        {DIALYSIS_OUT_OF_SCOPE_MESSAGE}
                      </p>
                    </div>
                  ) : null}
                </div>
              </div>
            ) : null}
          </div>
        </div>
      </section>

      {/* Section 2: Daily & Meal Limits */}
      <section className="rounded-3xl border border-border-subtle bg-surface p-6 shadow-[0_14px_34px_-24px_rgba(26,36,31,0.16)]">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border-subtle pb-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-bold text-ink">
                الحدود الغذائية اليومية وتنبيهات السكر
              </h2>
              <span
                className={`rounded-full px-3 py-0.5 text-xs font-bold ${
                  form.limits.source === "doctor_custom"
                    ? "border border-brand/25 bg-sunlit text-brand"
                    : "border border-safe-border bg-safe-bg text-safe-ink"
                }`}
              >
                {form.limits.source === "doctor_custom"
                  ? "مخصّصة حسب الطبيب"
                  : "قيم مرجعية علمية (KDIGO / ADA)"}
              </span>
            </div>
            <p className="mt-1 text-sm text-ink-muted">
              يمكنك الاعتماد على القيم المرجعية المقترحة أو تعديل أي رقم حسب
              توصية الطبيب المعالج.
            </p>
          </div>

          <button
            type="button"
            onClick={handleApplyReferenceLimits}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-border-subtle bg-canvas px-4 text-sm font-semibold text-ink transition-colors hover:border-brand hover:text-brand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            <span>إعادة القيم المرجعية</span>
          </button>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
          {LIMIT_FIELDS.map((field) => {
            const errorKey = `limits.${field.key}`;
            const errorText = ui.fieldErrors[errorKey];

            return (
              <div key={field.key} className="space-y-1.5">
                <label
                  htmlFor={`limit-${field.key}`}
                  className="block text-sm font-semibold text-ink"
                >
                  {field.label}
                </label>
                <div className="relative">
                  <input
                    id={`limit-${field.key}`}
                    type="number"
                    inputMode="numeric"
                    value={form.limits[field.key]}
                    onChange={(e) => updateLimitField(field.key, e.target.value)}
                    aria-invalid={Boolean(errorText)}
                    aria-describedby={
                      errorText
                        ? `limit-${field.key}-error`
                        : `limit-${field.key}-hint`
                    }
                    className="min-h-[48px] w-full rounded-xl border border-border-subtle bg-canvas/55 pe-16 ps-3.5 text-base font-semibold tabular-nums text-ink focus-visible:border-brand focus-visible:bg-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
                  />
                  <span className="pointer-events-none absolute inset-y-0 end-3.5 flex items-center text-xs font-bold text-ink-muted">
                    {field.unit}
                  </span>
                </div>
                {errorText ? (
                  <p
                    id={`limit-${field.key}-error`}
                    className="text-xs font-medium text-avoid-ink"
                  >
                    {errorText}
                  </p>
                ) : (
                  <p
                    id={`limit-${field.key}-hint`}
                    className="text-xs text-ink-muted"
                  >
                    {field.hint}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Primary Save Action */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <p className="text-xs text-ink-muted">
          التعديلات تنعكس فوراً على تقييم الأكلات وتنبيهات السكر لهاتف المريضة.
        </p>

        <button
          type="submit"
          disabled={ui.isSaving}
          className="inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-xl bg-brand px-7 text-base font-semibold text-brand-foreground shadow-xs transition-colors hover:bg-brand-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:cursor-not-allowed disabled:opacity-65 sm:w-auto"
        >
          {ui.isSaving ? (
            <>
              <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
              <span>جاري الحفظ...</span>
            </>
          ) : (
            <>
              <Save className="h-5 w-5" aria-hidden="true" />
              <span>حفظ الملف وتحديث القواعد</span>
            </>
          )}
        </button>
      </div>
    </form>
  );
}
