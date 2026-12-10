# معك (Maak)

تطبيق ويب عربي (`PWA` — `RTL`) مساند للمرضى المزمنين المصابين بـ **السكري (إنسولين) + ارتفاع ضغط الدم + قصور الكلى بدون غسيل (`CKD Stages 3–4`)** ومرافقيهم.

> **تنبيه طبي:** تطبيق «معك» أداة مساندة لتنظيم الأكل الشامي اليومي وتوثيق القراءات المنزلية لعرضها على الطبيب. **لا يصف ولا يعدّل جرعات الإنسولين أو الأدوية، ولا يغني عن الطبيب أو أخصائي التغذية العلاجية.**

## المزايا الأساسية (MVP)
- **محرّك قواعد متعدد الأمراض (بدون AI):** يقيّم الأكلات الشامية بمقاييس البيت وفق الأمراض الثلاثة معاً (`🟢 مناسب` / `🟡 بكمية محددة` / `🔴 تجنّب`) مع اقتراح حصة آمنة وتعديل عملي.
- **تجربة مزدوجة:** واجهة مبسّطة لكبار السن (3 تبويبات فقط، خط كبير `18px+`، بدون كلمة مرور بعد الربط السريع) + لوحة للمرافق لضبط الملف الصحي والحدود.
- **المتابعة اليومية وتقرير الطبيب:** سجل الوجبات والميزانية المتبقية، تسجيل السكر (`mg/dL`) والضغط مع تنبيهات السلامة الحرجة، وتقرير زيارة طبيب جاهز لطباعة `A4 / PDF`.

## التقنيات
- **Framework:** Next.js 16 (App Router) · React 19 · TypeScript (strict)
- **Styling:** Tailwind CSS 4 (RTL-first · `IBM Plex Sans Arabic`) · `lucide-react`
- **Database:** PostgreSQL (Neon) · Drizzle ORM
- **Auth & Validation:** Better Auth + Patient Device Pass · Zod
- **Testing & CI:** Vitest · GitHub Actions

## التشغيل المحلي

```bash
# 1. تثبيت الحزم
pnpm install

# 2. نسخ ملف البيئة وتعبئة DATABASE_URL و BETTER_AUTH_SECRET
cp .env.example .env.local

# 3. تطبيق migrations على قاعدة البيانات
pnpm db:migrate

# 4. تشغيل خادم التطوير
pnpm dev
```

## الأوامر الشائعة
- `pnpm dev` — تشغيل خادم التطوير
- `pnpm lint` — فحص ESLint
- `pnpm typecheck` — توليد أنواع Next.js وفحص TypeScript (`next typegen && tsc --noEmit`)
- `pnpm test` — تشغيل اختبارات Vitest
- `pnpm build` — بناء الإنتاج
- `pnpm db:generate` — توليد Drizzle SQL migration
- `pnpm db:migrate` — تطبيق migrations على قاعدة البيانات

## التوثيق (`docs/`)
- [`handoff.md`](./handoff.md) — ملخص الحالة الحالية والخطوة القادمة
- [`docs/requirements.md`](./docs/requirements.md) — تحليل المشكلة والمتطلبات ونطاق الـ MVP
- [`docs/architecture.md`](./docs/architecture.md) — التصميم التقني، قاعدة البيانات، الـ APIs، والأمان
- [`docs/ui-ux.md`](./docs/ui-ux.md) — تدفقات المستخدم، الشاشات، والهوية البصرية
- [`docs/features.md`](./docs/features.md) — خطة الميزات (`F1`–`F7`) ومعايير القبول
- [`docs/decisions.md`](./docs/decisions.md) — سجل القرارات المعمارية (`ADR`)
