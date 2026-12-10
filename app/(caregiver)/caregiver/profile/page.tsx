import { ArrowLeft, ClipboardList, Smartphone } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "الملف الصحي والحدود",
};

export default function CaregiverProfilePlaceholderPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-ink">الملف الصحي والحدود</h1>
        <p className="mt-1 text-sm text-ink-muted">
          تم تجهيز الملف الصحي الأولي بحدود مرجعية آمنة ومتوازنة يمكنك تعديلها
          قريباً حسب توجيه الطبيب.
        </p>
      </div>

      <section className="overflow-hidden rounded-3xl border border-border-subtle bg-surface shadow-[0_14px_34px_-24px_rgba(26,36,31,0.18)]">
        <div className="border-b border-border-subtle bg-sunlit px-6 py-5">
          <div className="flex items-start gap-3">
            <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-surface text-brand shadow-xs">
              <ClipboardList className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-base font-bold text-ink">
                تخصيص الحالة والحدود اليومية قادم في الخطوة التالية
              </h2>
              <p className="mt-1 max-w-2xl text-sm leading-relaxed text-ink-muted">
                ستتمكن هنا من ضبط نسبة وظيفة الكلى والحدود اليومية للنشويات
                والملح والبوتاسيوم والفوسفور. يمكنك الآن البدء بربط هاتف المريضة
                لتجربة الواجهة اليومية مباشرة.
              </p>
            </div>
          </div>
        </div>

        <div className="px-6 py-5">
          <Link
            href="/caregiver/devices"
            className="inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-brand px-5 text-sm font-semibold text-brand-foreground transition-colors hover:bg-brand-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
          >
            <Smartphone className="h-4 w-4" aria-hidden="true" />
            <span>ربط هاتف المريضة الآن</span>
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      </section>
    </div>
  );
}
