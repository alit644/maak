import { ArrowLeft } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { getDb } from "@/db";
import { AuthDishPreview } from "@/features/auth/components/auth-dish-preview";
import { getSessionContext } from "@/features/auth/session";
import { getCachedStandardFoodsCatalog } from "@/features/foods/catalog-cache";
import { PatientHomeTable } from "@/features/foods/components/patient-home-table";
import { listTodayMealLogs } from "@/features/meal-logs/service";
import { evaluateQuickVerdict } from "@/features/rules-engine/engine";
import { getPatientRuleProfile } from "@/features/rules-engine/service";

function HomeSkeleton() {
  return (
    <div className="space-y-6">
      <div className="h-56 w-full animate-pulse bg-sunlit/50" />
      <div className="mx-auto max-w-xl space-y-4 px-4">
        <div className="h-14 w-full animate-pulse rounded-2xl bg-surface" />
        <div className="h-40 w-full animate-pulse rounded-3xl bg-surface" />
      </div>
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
              <Image
                src="/logo.svg"
                alt="شعار معك"
                width={40}
                height={40}
                className="h-10 w-10 rounded-xl shadow-xs"
                priority
              />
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

  const db = getDb();
  const now = new Date();
  const [rawCatalog, profile, todayData] = await Promise.all([
    getCachedStandardFoodsCatalog(),
    getPatientRuleProfile(db, session.patientId),
    listTodayMealLogs(db, { patientId: session.patientId, now }),
  ]);

  const catalog = profile
    ? rawCatalog.map((food) => ({
        ...food,
        quickVerdict: evaluateQuickVerdict({
          profile,
          portion: food.defaultPortion,
          todayConsumed: todayData.consumed,
        }),
      }))
    : rawCatalog;

  return (
    <PatientHomeTable
      patientDisplayName={session.patientDisplayName}
      catalog={catalog}
      todayBudget={todayData.budget}
    />
  );
}

export default function HomePage() {
  return (
    <Suspense fallback={<HomeSkeleton />}>
      <HomeContent />
    </Suspense>
  );
}
