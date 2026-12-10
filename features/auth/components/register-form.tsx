"use client";

import {
  AlertCircle,
  Eye,
  EyeOff,
  Loader2,
  ShieldAlert,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { registerCaregiverSchema } from "@/features/auth/schemas";

interface RegisterApiError {
  error?: string;
  fieldErrors?: Record<string, string>;
}

interface RegisterFormValues {
  name: string;
  patientDisplayName: string;
  email: string;
  password: string;
  disclaimerAccepted: boolean;
}

const INITIAL_VALUES: RegisterFormValues = {
  name: "",
  patientDisplayName: "الوالدة",
  email: "",
  password: "",
  disclaimerAccepted: false,
};

export function RegisterForm() {
  const router = useRouter();
  const [values, setValues] = useState<RegisterFormValues>(INITIAL_VALUES);
  const [status, setStatus] = useState<{
    showPassword: boolean;
    isSubmitting: boolean;
    formError: string | null;
    fieldErrors: Record<string, string>;
  }>({
    showPassword: false,
    isSubmitting: false,
    formError: null,
    fieldErrors: {},
  });

  function updateField<K extends keyof RegisterFormValues>(
    field: K,
    value: RegisterFormValues[K],
  ) {
    setValues((prev) => ({ ...prev, [field]: value }));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setStatus((prev) => ({ ...prev, formError: null, fieldErrors: {} }));

    const parsed = registerCaregiverSchema.safeParse(values);

    if (!parsed.success) {
      const nextErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0];
        if (typeof key === "string" && !nextErrors[key]) {
          nextErrors[key] = issue.message;
        }
      }
      setStatus((prev) => ({ ...prev, fieldErrors: nextErrors }));
      return;
    }

    setStatus((prev) => ({ ...prev, isSubmitting: true }));
    try {
      const response = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      });

      if (!response.ok) {
        let data: RegisterApiError = {};
        try {
          data = (await response.json()) as RegisterApiError;
        } catch {
          data = {};
        }
        setStatus((prev) => ({
          ...prev,
          isSubmitting: false,
          fieldErrors: data.fieldErrors ?? {},
          formError:
            data.error ?? "تعذّر إنشاء الحساب حالياً. يرجى المحاولة مرة أخرى.",
        }));
        return;
      }

      router.replace("/caregiver/profile");
      router.refresh();
    } catch {
      setStatus((prev) => ({
        ...prev,
        isSubmitting: false,
        formError:
          "تعذّر الاتصال بالخادم حالياً. تحقق من الإنترنت وحاول مجدداً.",
      }));
    }
  }

  const { fieldErrors, formError, isSubmitting, showPassword } = status;

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4">
      {formError ? (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-avoid-border bg-avoid-bg p-3.5 text-sm text-avoid-ink"
        >
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
          <p>{formError}</p>
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <label
            htmlFor="register-name"
            className="block text-sm font-semibold text-ink"
          >
            اسم المرافق
          </label>
          <input
            id="register-name"
            name="name"
            type="text"
            autoComplete="name"
            required
            value={values.name}
            onChange={(e) => updateField("name", e.target.value)}
            placeholder="مثال: علي"
            aria-invalid={Boolean(fieldErrors.name)}
            aria-describedby={
              fieldErrors.name ? "register-name-error" : undefined
            }
            className="min-h-[48px] w-full rounded-xl border border-border-subtle bg-canvas/45 px-3.5 text-[15px] text-ink placeholder:text-ink-muted/60 focus-visible:border-brand focus-visible:bg-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
          />
          {fieldErrors.name ? (
            <p
              id="register-name-error"
              className="text-xs font-medium text-avoid-ink"
            >
              {fieldErrors.name}
            </p>
          ) : null}
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="register-patient-name"
            className="block text-sm font-semibold text-ink"
          >
            الاسم الظاهر للمريضة
          </label>
          <input
            id="register-patient-name"
            name="patientDisplayName"
            type="text"
            required
            value={values.patientDisplayName}
            onChange={(e) => updateField("patientDisplayName", e.target.value)}
            placeholder="مثال: الوالدة / أم علي"
            aria-invalid={Boolean(fieldErrors.patientDisplayName)}
            aria-describedby={
              fieldErrors.patientDisplayName
                ? "register-patient-name-error"
                : undefined
            }
            className="min-h-[48px] w-full rounded-xl border border-border-subtle bg-canvas/45 px-3.5 text-[15px] text-ink placeholder:text-ink-muted/60 focus-visible:border-brand focus-visible:bg-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
          />
          {fieldErrors.patientDisplayName ? (
            <p
              id="register-patient-name-error"
              className="text-xs font-medium text-avoid-ink"
            >
              {fieldErrors.patientDisplayName}
            </p>
          ) : null}
        </div>
      </div>

      <div className="space-y-1.5">
        <label
          htmlFor="register-email"
          className="block text-sm font-semibold text-ink"
        >
          البريد الإلكتروني
        </label>
        <input
          id="register-email"
          name="email"
          type="email"
          dir="ltr"
          autoComplete="email"
          required
          value={values.email}
          onChange={(e) => updateField("email", e.target.value)}
          placeholder="name@example.com"
          aria-invalid={Boolean(fieldErrors.email)}
          aria-describedby={
            fieldErrors.email ? "register-email-error" : undefined
          }
          className="min-h-[48px] w-full rounded-xl border border-border-subtle bg-canvas/45 px-3.5 text-left text-[15px] text-ink placeholder:text-ink-muted/60 focus-visible:border-brand focus-visible:bg-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
        />
        {fieldErrors.email ? (
          <p
            id="register-email-error"
            className="text-xs font-medium text-avoid-ink"
          >
            {fieldErrors.email}
          </p>
        ) : null}
      </div>

      <div className="space-y-1.5">
        <label
          htmlFor="register-password"
          className="block text-sm font-semibold text-ink"
        >
          كلمة المرور
        </label>
        <div className="relative">
          <input
            id="register-password"
            name="password"
            type={showPassword ? "text" : "password"}
            dir="ltr"
            autoComplete="new-password"
            required
            value={values.password}
            onChange={(e) => updateField("password", e.target.value)}
            placeholder="8 أحرف على الأقل"
            aria-invalid={Boolean(fieldErrors.password)}
            aria-describedby={
              fieldErrors.password
                ? "register-password-error"
                : "register-password-hint"
            }
            className="min-h-[48px] w-full rounded-xl border border-border-subtle bg-canvas/45 pe-12 ps-3.5 text-left text-[15px] text-ink placeholder:text-ink-muted/60 focus-visible:border-brand focus-visible:bg-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
          />
          <button
            type="button"
            onClick={() =>
              setStatus((prev) => ({
                ...prev,
                showPassword: !prev.showPassword,
              }))
            }
            aria-label={
              showPassword ? "إخفاء كلمة المرور" : "إظهار كلمة المرور"
            }
            className="absolute inset-y-0 end-0 flex min-w-[46px] items-center justify-center rounded-e-xl text-ink-muted transition-colors hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-brand"
          >
            {showPassword ? (
              <EyeOff className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Eye className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </div>
        {fieldErrors.password ? (
          <p
            id="register-password-error"
            className="text-xs font-medium text-avoid-ink"
          >
            {fieldErrors.password}
          </p>
        ) : (
          <p id="register-password-hint" className="text-xs text-ink-muted">
            تُستخدم فقط لحساب المرافق، ولن يُطلب من المريضة حفظها.
          </p>
        )}
      </div>

      {/* Explicit Medical Disclaimer Pledge — warm, clear, respectful */}
      <div className="rounded-xl border border-caution-border border-s-4 bg-sunlit-warm p-3.5">
        <div className="flex items-center gap-2 text-sm font-bold text-caution-ink">
          <ShieldAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>إقرار السلامة الطبية</span>
        </div>
        <p className="mt-1.5 text-xs leading-relaxed text-ink">
          تطبيق «معك» أداة مساندة لتنظيم الأكل اليومي وتسجيل القراءات لمرضى
          السكري والضغط وقصور الكلى (بدون غسيل). التطبيق لا يغني عن الطبيب ولا
          يحسب أو يعدّل جرعات الإنسولين أو أي دواء.
        </p>

        <label
          htmlFor="register-disclaimer"
          className="mt-2.5 flex min-h-[44px] cursor-pointer items-start gap-2.5 rounded-lg bg-surface/90 p-2.5 text-sm font-medium text-ink"
        >
          <input
            id="register-disclaimer"
            name="disclaimerAccepted"
            type="checkbox"
            checked={values.disclaimerAccepted}
            onChange={(e) =>
              updateField("disclaimerAccepted", e.target.checked)
            }
            aria-invalid={Boolean(fieldErrors.disclaimerAccepted)}
            aria-describedby={
              fieldErrors.disclaimerAccepted
                ? "register-disclaimer-error"
                : undefined
            }
            className="mt-0.5 h-5 w-5 shrink-0 accent-brand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
          />
          <span>أقرّ بفهم ذلك وأوافق على استخدام التطبيق كأداة مساعدة فقط.</span>
        </label>

        {fieldErrors.disclaimerAccepted ? (
          <p
            id="register-disclaimer-error"
            className="mt-2 text-xs font-semibold text-avoid-ink"
          >
            {fieldErrors.disclaimerAccepted}
          </p>
        ) : null}
      </div>

      <button
        type="submit"
        disabled={isSubmitting}
        className="flex min-h-[50px] w-full items-center justify-center gap-2 rounded-xl bg-brand px-5 text-base font-semibold text-brand-foreground transition-colors hover:bg-brand-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:cursor-not-allowed disabled:opacity-65"
      >
        {isSubmitting ? (
          <>
            <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
            <span>جاري إنشاء الحساب...</span>
          </>
        ) : (
          <span>إنشاء الحساب والمتابعة</span>
        )}
      </button>
    </form>
  );
}
