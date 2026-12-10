import { FileText } from "lucide-react";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "تقرير زيارة الطبيب",
};

export default function CaregiverReportPlaceholderPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-ink">تقرير زيارة الطبيب</h1>
        <p className="mt-1 text-sm text-ink-muted">
          ملخص طبي منظم قابل للطباعة أو الحفظ كـ PDF يربط الوجبات بقراءات السكر
          والضغط.
        </p>
      </div>

      <section className="overflow-hidden rounded-3xl border border-border-subtle bg-surface shadow-[0_14px_34px_-24px_rgba(26,36,31,0.18)]">
        <div className="bg-sunlit-warm/70 px-6 py-6">
          <div className="flex items-start gap-3">
            <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-surface text-caution-ink shadow-xs">
              <FileText className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-base font-bold text-ink">
                جاهز لتجميع سجل آخر 7 أو 14 أو 30 يوماً
              </h2>
              <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-ink-muted">
                فور تفعيل سجل الوجبات اليومية والقياسات المنزلية، ستعرض هذه
                الصفحة تقريراً مطبوعاً نظيفاً يسهّل على الطبيب قراءة الصورة
                الكاملة خلال دقائق الزيارة.
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
