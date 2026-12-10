import { ClockAlert, ShieldAlert, Smartphone } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { getDb } from "@/db";
import { PairDeviceClient } from "@/features/auth/components/pair-device-client";
import { inspectPairingToken } from "@/features/auth/patient-pass";

export const metadata: Metadata = {
  title: "تفعيل هاتف المريضة",
};

function PairDeviceSkeleton() {
  return (
    <main className="flex min-h-[calc(100dvh-56px)] flex-col bg-surface">
      <div className="border-b border-border-subtle bg-sunlit px-6 pb-10 pt-8 sm:px-10 sm:py-12">
        <div className="mx-auto max-w-xl animate-pulse space-y-4">
          <div className="h-6 w-28 rounded bg-brand/15" />
          <div className="h-9 w-56 rounded bg-brand/20" />
          <div className="h-5 w-full max-w-md rounded bg-brand/10" />
        </div>
      </div>
      <div className="mx-auto w-full max-w-xl px-6 py-8 sm:px-10">
        <div className="h-[58px] w-full animate-pulse rounded-xl bg-canvas" />
      </div>
    </main>
  );
}

async function PairDeviceContent({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  await connection();
  const { code } = await params;
  const inspection = await inspectPairingToken(getDb(), code);

  if (inspection.status !== "valid") {
    const isExpiredOrUsed =
      inspection.status === "expired" || inspection.status === "used";

    return (
      <main className="flex min-h-[calc(100dvh-56px)] flex-col bg-surface">
        <header
          className={`border-b px-6 py-10 sm:px-10 ${
            isExpiredOrUsed
              ? "border-caution-border bg-caution-bg text-caution-ink"
              : "border-avoid-border bg-avoid-bg text-avoid-ink"
          }`}
        >
          <div className="mx-auto max-w-xl">
            <div className="flex items-center gap-2.5">
              {isExpiredOrUsed ? (
                <ClockAlert className="h-7 w-7 shrink-0" aria-hidden="true" />
              ) : (
                <ShieldAlert className="h-7 w-7 shrink-0" aria-hidden="true" />
              )}
              <span className="text-sm font-semibold">معك — ربط الهاتف</span>
            </div>
            <h1 className="mt-4 text-2xl font-bold leading-snug sm:text-3xl">
              {inspection.status === "used"
                ? "تم استخدام هذا الرابط من قبل"
                : inspection.status === "expired"
                  ? "انتهت صلاحية رابط الربط"
                  : "رابط الربط غير صالح"}
            </h1>
            <p className="mt-2.5 text-base leading-relaxed text-ink">
              {isExpiredOrUsed
                ? "روابط ربط الهاتف تعمل لمرة واحدة فقط خلال 15 دقيقة حفاظاً على خصوصية الملف الصحي. اطلب من المرافق إرسال رابط جديد."
                : "تأكد من فتح الرابط الكامل كما أرسله المرافق، أو اطلب منه إنشاء رابط جديد."}
            </p>
          </div>
        </header>

        <section className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-start px-6 py-8 sm:px-10">
          <Link
            href="/login"
            className="inline-flex min-h-[52px] items-center justify-center rounded-xl border border-border-subtle bg-canvas px-6 text-base font-semibold text-ink transition-colors hover:border-brand hover:text-brand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
          >
            دخول المرافق لإنشاء رابط جديد
          </Link>
        </section>
      </main>
    );
  }

  return (
    <main className="flex min-h-[calc(100dvh-56px)] flex-col bg-surface">
      {/* Sunlit morning welcome threshold — warm, luminous, clear for senior eyes */}
      <header className="relative overflow-hidden border-b border-border-subtle bg-sunlit px-6 pb-10 pt-8 sm:px-10 sm:py-12">
        <svg
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full"
          preserveAspectRatio="xMidYMid slice"
          viewBox="0 0 600 320"
          fill="none"
        >
          <circle cx="80" cy="40" r="140" fill="#FBF2D8" opacity="0.9" />
          <path
            d="M440 -10 C440 110, 520 175, 620 175"
            stroke="#1D5B8C"
            strokeOpacity="0.12"
            strokeWidth="1.5"
          />
          <path
            d="M390 -10 C390 140, 495 220, 620 220"
            stroke="#C86442"
            strokeOpacity="0.15"
            strokeWidth="1.5"
          />
        </svg>

        <div className="relative z-10 mx-auto max-w-xl">
          <div className="flex items-center justify-between border-b border-brand/12 pb-4 text-sm font-medium text-ink-muted">
            <div className="flex items-center gap-2">
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-brand text-sm font-bold text-brand-foreground">
                م
              </span>
              <span className="text-lg font-bold text-ink">معك</span>
            </div>
            <span className="rounded-full bg-surface/85 px-3 py-1 text-xs font-semibold text-brand">
              {inspection.deviceLabel}
            </span>
          </div>

          <h1 className="mt-7 text-3xl font-bold leading-tight text-ink sm:text-4xl">
            أهلاً يا {inspection.patientDisplayName}
          </h1>
          <p className="mt-3 text-lg leading-relaxed text-ink-muted">
            اضغط الزر بالأسفل مرة واحدة ليفتح «معك» على هاتفك كل يوم مباشرة من
            غير كلمة مرور.
          </p>
        </div>
      </header>

      <section className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-between gap-10 px-6 py-8 sm:px-10">
        <PairDeviceClient
          pairingCode={code}
          patientDisplayName={inspection.patientDisplayName}
        />

        <div className="rounded-2xl border border-border-subtle bg-sunlit-warm/70 p-4">
          <div className="flex items-start gap-3 text-ink">
            <Smartphone
              className="mt-0.5 h-5 w-5 shrink-0 text-brand"
              aria-hidden="true"
            />
            <div>
              <h2 className="text-base font-bold text-ink">
                تثبيت الأيقونة على الشاشة الرئيسية
              </h2>
              <p className="mt-1 text-sm leading-relaxed text-ink-muted">
                بعد الدخول، افتح قائمة المتصفح (⋮) في أعلى Chrome واختر «إضافة
                إلى الشاشة الرئيسية» ليظهر «معك» كتطبيق عادي على الهاتف.
              </p>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}

export default function PairDevicePage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  return (
    <Suspense fallback={<PairDeviceSkeleton />}>
      <PairDeviceContent params={params} />
    </Suspense>
  );
}
