export default function HomePage() {
  return (
    <main className="mx-auto flex w-full max-w-xl flex-col gap-6 px-4 py-10">
      <section className="rounded-2xl border border-border-subtle bg-surface p-6 shadow-xs">
        <p className="text-sm font-semibold text-brand">معك — Maak</p>
        <h1 className="mt-2 text-3xl font-bold leading-snug text-ink">
          أهلاً بك في معك
        </h1>
        <p className="mt-3 text-lg text-ink-muted">
          مساعدك اليومي الهادئ لمعرفة الأكل الشامي المناسب للسكري والضغط والكلى
          بمقاييس البيت، وتسجيل قراءاتك لطبيبك بوضوح.
        </p>
      </section>

      <section
        aria-label="حالة تأسيس المشروع"
        className="rounded-2xl border border-safe-border bg-safe-bg p-5 text-safe-ink"
      >
        <p className="font-semibold">تم تأسيس البنية الأساسية للمشروع بنجاح</p>
        <p className="mt-1 text-base">
          الخطوة القادمة: بناء الميزة الأولى (F1 — الدخول المزدوج وربط هاتف
          المريضة).
        </p>
      </section>
    </main>
  );
}
