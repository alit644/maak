import { ArrowLeft, CalendarCheck, HeartPulse } from "lucide-react";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { PatientGreetingHero } from "@/components/layout/patient-greeting-hero";
import { AuthDishPreview } from "@/features/auth/components/auth-dish-preview";
import { getSessionContext } from "@/features/auth/session";

function HomeSkeleton() {
  return (
    <div className="mx-auto max-w-xl space-y-5 px-4 py-10">
      <div className="h-36 w-full animate-pulse rounded-3xl bg-surface" />
      <div className="h-48 w-full animate-pulse rounded-3xl bg-surface" />
    </div>
  );
}

async function HomeContent() {
  await connection();
  const session = await getSessionContext();

  if (!session) {
    return (
      <main className="relative min-h-[calc(100dvh-56px)] overflow-hidden bg-gradient-to-b from-sunlit-warm/65 via-canvas to-sunlit/60 px-6 py-10 sm:px-10">
        <div className="mx-auto grid max-w-5xl items-center gap-10 lg:grid-cols-[1.08fr_0.92fr]">
          <div>
            <div className="inline-flex items-center gap-2.5">
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-brand text-base font-bold text-brand-foreground shadow-xs">
                م
              </span>
              <span className="text-2xl font-bold text-ink">معك</span>
            </div>

            <h1 className="mt-6 text-3xl font-bold leading-snug text-ink sm:text-4xl">
              استمتع بأكل البيت الشامي بطمأنينة، مع السكري والضغط والكلى
            </h1>
            <p className="mt-3 max-w-xl text-base leading-relaxed text-ink-muted">
              بدل الحيرة والحرمان، اعرف خلال ثوانٍ الكمية المريحة من أكلاتنا
              اليومية بمقياس البيت، واحفظ قراءات السكر والضغط في تقرير مرتّب
              للطبيب.
            </p>

            <div className="mt-7 flex flex-wrap gap-3">
              <Link
                href="/register"
                className="inline-flex min-h-[50px] items-center gap-2 rounded-xl bg-brand px-6 text-base font-semibold text-brand-foreground shadow-xs transition-colors hover:bg-brand-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
              >
                <span>إنشاء حساب العائلة</span>
                <ArrowLeft className="h-5 w-5" aria-hidden="true" />
              </Link>
              <Link
                href="/login"
                className="inline-flex min-h-[50px] items-center rounded-xl border border-border-subtle bg-surface px-6 text-base font-semibold text-ink transition-colors hover:border-brand hover:text-brand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
              >
                تسجيل الدخول
              </Link>
            </div>

            <p className="mt-5 text-sm text-ink-muted">
              لهاتف المريضة: يرسل المرافق رابط تفعيل سريع لمرة واحدة ليفتح
              التطبيق كل يوم مباشرة دون كلمة مرور.
            </p>
          </div>

          <AuthDishPreview />
        </div>
      </main>
    );
  }

  return (
    <div className="space-y-6">
      <PatientGreetingHero patientDisplayName={session.patientDisplayName} />

      {/* Living Levantine dish showcase — warm, appetizing, interactive */}
      <section className="space-y-3">
        <div className="flex items-baseline justify-between px-1">
          <h2 className="text-lg font-bold text-ink">من سفرة البيت الشامي</h2>
          <span className="text-xs font-medium text-ink-muted">
            بدّلي الكمية وشوفي النتيجة
          </span>
        </div>
        <AuthDishPreview />
      </section>

      {/* Warm daily companion shortcuts */}
      <section
        aria-label="رفيقك اليومي"
        className="grid grid-cols-1 gap-3 sm:grid-cols-2"
      >
        <Link
          href="/readings"
          className="group flex items-center justify-between rounded-2xl border border-border-subtle bg-surface p-4 shadow-[0_8px_22px_-16px_rgba(26,36,31,0.18)] transition-all hover:border-brand/40 hover:bg-sunlit/35 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
        >
          <div className="flex items-center gap-3">
            <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-sunlit-warm text-sunlit-terracotta">
              <HeartPulse className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <p className="text-base font-bold text-ink">قياساتي اليوم</p>
              <p className="text-xs text-ink-muted">
                متابعة السكر والضغط بهدوء
              </p>
            </div>
          </div>
          <ArrowLeft
            className="h-4 w-4 text-ink-muted transition-transform group-hover:-translate-x-1 group-hover:text-brand"
            aria-hidden="true"
          />
        </Link>

        <Link
          href="/today"
          className="group flex items-center justify-between rounded-2xl border border-border-subtle bg-surface p-4 shadow-[0_8px_22px_-16px_rgba(26,36,31,0.18)] transition-all hover:border-brand/40 hover:bg-sunlit/35 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
        >
          <div className="flex items-center gap-3">
            <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-sunlit text-brand">
              <CalendarCheck className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <p className="text-base font-bold text-ink">توازن يومي</p>
              <p className="text-xs text-ink-muted">وجباتي وما تبقى لي اليوم</p>
            </div>
          </div>
          <ArrowLeft
            className="h-4 w-4 text-ink-muted transition-transform group-hover:-translate-x-1 group-hover:text-brand"
            aria-hidden="true"
          />
        </Link>
      </section>
    </div>
  );
}

export default function HomePage() {
  return (
    <Suspense fallback={<HomeSkeleton />}>
      <HomeContent />
    </Suspense>
  );
}
