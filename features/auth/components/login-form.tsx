"use client";

import { AlertCircle, Eye, EyeOff, Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { authClient } from "@/features/auth/auth-client";
import { loginCaregiverSchema } from "@/features/auth/schemas";

interface LoginFormValues {
  email: string;
  password: string;
}

export function LoginForm() {
  const router = useRouter();
  const [values, setValues] = useState<LoginFormValues>({
    email: "",
    password: "",
  });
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

  function updateField<K extends keyof LoginFormValues>(
    field: K,
    value: LoginFormValues[K],
  ) {
    setValues((prev) => ({ ...prev, [field]: value }));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setStatus((prev) => ({ ...prev, formError: null, fieldErrors: {} }));

    const parsed = loginCaregiverSchema.safeParse(values);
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
      const result = await authClient.signIn.email({
        email: parsed.data.email,
        password: parsed.data.password,
      });

      if (result.error) {
        setStatus((prev) => ({
          ...prev,
          isSubmitting: false,
          formError:
            "البريد الإلكتروني أو كلمة المرور غير صحيحة. تأكد منهما وحاول مرة أخرى.",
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
    <form onSubmit={handleSubmit} noValidate className="space-y-5">
      {formError ? (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-avoid-border bg-avoid-bg p-3.5 text-sm text-avoid-ink"
        >
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
          <p>{formError}</p>
        </div>
      ) : null}

      <div className="space-y-1.5">
        <label
          htmlFor="login-email"
          className="block text-sm font-semibold text-ink"
        >
          البريد الإلكتروني
        </label>
        <input
          id="login-email"
          name="email"
          type="email"
          dir="ltr"
          autoComplete="email"
          required
          value={values.email}
          onChange={(e) => updateField("email", e.target.value)}
          placeholder="name@example.com"
          aria-invalid={Boolean(fieldErrors.email)}
          aria-describedby={fieldErrors.email ? "login-email-error" : undefined}
          className="min-h-[48px] w-full rounded-xl border border-border-subtle bg-canvas/45 px-3.5 text-left text-[15px] text-ink placeholder:text-ink-muted/60 focus-visible:border-brand focus-visible:bg-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
        />
        {fieldErrors.email ? (
          <p id="login-email-error" className="text-xs font-medium text-avoid-ink">
            {fieldErrors.email}
          </p>
        ) : null}
      </div>

      <div className="space-y-1.5">
        <label
          htmlFor="login-password"
          className="block text-sm font-semibold text-ink"
        >
          كلمة المرور
        </label>
        <div className="relative">
          <input
            id="login-password"
            name="password"
            type={showPassword ? "text" : "password"}
            dir="ltr"
            autoComplete="current-password"
            required
            value={values.password}
            onChange={(e) => updateField("password", e.target.value)}
            aria-invalid={Boolean(fieldErrors.password)}
            aria-describedby={
              fieldErrors.password ? "login-password-error" : undefined
            }
            className="min-h-[48px] w-full rounded-xl border border-border-subtle bg-canvas/45 pe-12 ps-3.5 text-left text-[15px] text-ink focus-visible:border-brand focus-visible:bg-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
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
            id="login-password-error"
            className="text-xs font-medium text-avoid-ink"
          >
            {fieldErrors.password}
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
            <span>جاري الدخول...</span>
          </>
        ) : (
          <span>دخول المرافق</span>
        )}
      </button>
    </form>
  );
}
