# Handoff — معك (Maak)

> **آخر تحديث:** 2026-12-10  ·  **المرحلة الحالية:** `Phase 7/8 — F1 In Review` (`feat/f1-auth-patient-pass`)  ·  **الخطوة القادمة:** موافقة المستخدم ودمج `F1` ثم البدء بـ `F2`
> **المستودع (GitHub Private):** `https://github.com/alit644/maak.git` (فرع `main`)

---

## 1. ملخص المشروع والسياق الإنساني (اقرأه أولاً)
- **اسم المشروع:** **معك (`maak`)** — اسم حنون وهادئ ليشعر المريض أن هناك من يقف بجانبه.
- **المشكلة والمستخدمة الأولى (Primary Persona):** والدة صاحب المشروع (عافاها الله)، ولديها الأمراض الثلاثة معاً:
  1. **السكري:** العلاج الأساسي **إبر إنسولين**، مع ارتفاعات متكررة تصل أحياناً إلى `500 mg/dL`.
  2. **قصور الكلى (بدون غسيل):** تعمل بنسبة **~27%** (`CKD Stage 4` — مرحلة حرجة للحفاظ على الكلى وتجنّب الغسيل).
  3. **ارتفاع ضغط الدم.**
  - **المتابعة اليومية:** تقيس السكر والضغط في البيت بانتظام، وتستخدم هاتف **Android (`Redmi Note 15 Pro`)** بمعرفة تقنية بسيطة–متوسطة (سبق وتحدثت مع أدوات AI).
  - **لماذا لم ينفعها النظام الورقي السابق؟** لم يذكر الأكل الشامي، ولم يجمع قيود الأمراض الثلاثة المتعارضة في جواب واحد، كما أن تغييرات الأدوية قد تؤثر على الكلى فالطبيب يحتاج تقريراً منظماً للوجبات والقراءات.
- **المطبخ والمنطقة:** **المطبخ الشامي** (بلاد الشام)، واجهة عربية بالكامل (`RTL`) بلهجة بسيطة ومريحة لكبار السن، وحدة السكر `mg/dL`.
- **طريقة الاستخدام:** **مشترك** — المريضة تستخدم واجهة مبسّطة جداً (3 تبويبات فقط كـ `PWA` بدون كلمة مرور بعد الربط السريع)، والابن (المرافق) يدير الإعدادات والحدود وتقرير الطبيب.
- **الميزانية والهدف:** البداية للوالدة بتكلفة تشغيل **\$0** (Vercel + Neon Free Tier)، ثم التوسع العام لاحقاً بعد المراجعة الطبية.

---

## 2. ما تم إنجازه واعتماده بالكامل (Phases 1–6)

| المرحلة | الحالة | المرجع (Source of Truth) |
|---|---|---|
| **Phase 1 — Analysis** | ✅ معتمد | `docs/requirements.md` |
| **Phase 2 — MVP Scoping** | ✅ معتمد | `docs/requirements.md` (Section 7) + `docs/features.md` |
| **Phase 3 — Solution Architecture** | ✅ معتمد | `docs/architecture.md` + `docs/decisions.md` (`ADR-001`..`ADR-004`) |
| **Phase 4 — UI/UX Design** | ✅ معتمد | `docs/ui-ux.md` (9 شاشات، توكنز الألوان والخط، "صحن الحكم التفاعلي") |
| **Phase 5 — Feature Backlog** | ✅ معتمد | `docs/features.md` (`F1`–`F7` vertical slices + V1.1 backlog) |
| **Phase 6 — Foundation** | ✅ مكتمل | Next.js `16.5.1` + Drizzle ORM (`db/schema.ts` + initial SQL migration) + Vitest + GitHub Actions CI + PWA manifest + Arabic RTL tokens + `AGENTS.md` |

---

## 3. القواعد غير القابلة للتفاوض (Guardrails)
1. **السلامة الطبية (`ADR-004`):**
   - **يُمنع تماماً** حساب أو اقتراح أو تعديل جرعات الإنسولين أو الأدوية في أي كود أو نص.
   - النسخة الأولى لمرضى **قصور الكلى بدون غسيل فقط** (`is_dialysis = false` مفروض بـ DB CHECK + Zod + UI).
   - لمستخدمي الإنسولين: لا ينصح النظام أبداً بقطع النشويات تماماً لتفادي هبوط السكر (`Hypoglycemia`).
   - تنبيهات حرجة فورية عند سكر `< 70` أو `>= 250 mg/dL` أو ضغط `>= 180/120`.
2. **قلب النظام بدون AI (`ADR-002`):** محرّك القواعد الغذائية (`features/rules-engine/`) حتمي 100% (`Pure TypeScript` + قاعدة بيانات موثقة بمراجع `USDA` و`KDIGO/NKF` و`ADA`). طبقة المحادثة الذكية (`AI Chat`) مؤجلة إلى `V1.1` (`F8`).
3. **الدخول والأمان (`ADR-003`):** `Better Auth` للمرافق + `Patient Device Pass` (رابط ربط لمرة واحدة لـ 15 دقيقة يُنشئ جلسة `HttpOnly` طويلة الأمد قابلة للإلغاء لهاتف الوالدة). الصلاحيات مفروضة 100% على الخادم مع منع IDOR.
4. **تصميم كبار السن (`docs/ui-ux.md`):** خلفية دافئة `#FAF8F3` + لون أساسي أزرق هادئ دافئ `#1D5B8C` + خط `Alexandria` (`16px` للمرافق و`17–18px` للمريضة) + أزرار لا تقل عن `48–56px` + عدم الاعتماد على اللون وحده.
5. **قاعدة Next.js 16:** اقرأ الأدلة ذات الصلة في `node_modules/next/dist/docs/` قبل كتابة أي API خاص بـ Next.js 16 (انظر `AGENTS.md`).
6. **طريقة العمل (`engineer-mode` + Global Rules):** الرد بالعربية مع المصطلحات التقنية وأسماء الملفات بالإنجليزية؛ كل ميزة في فرع `feat/<short-name>`، تُختَبر وتجتاز `lint + typecheck + test + build` وCI أخضر، ثم **انتظار موافقة المستخدم** قبل الانتقال للميزة التالية.

---

## 4. البنية التقنية المؤسَّسة حالياً
- **Stack:** Next.js `16.5.1` (App Router, `app/` على الجذر) · React `19.3.1` · TypeScript `strict` · Tailwind CSS `4.3.3` · PostgreSQL (Neon / Postgres 16) · Drizzle ORM (`postgres` driver) · Better Auth · Zod · Vitest · `pnpm`.
- **جداول قاعدة البيانات الجاهزة في `db/schema.ts`:** `users`, `sessions`, `accounts`, `verifications`, `patients`, `patient_limits`, `patient_pairing_tokens`, `patient_device_sessions`, `foods`, `food_portions`, `meal_logs`, `meal_log_items`, `health_readings`.
- **ملفات الإعداد الجاهزة:** `drizzle.config.ts`, `db/index.ts`, `db/migrations/*`, `vitest.config.mts`, `.github/workflows/ci.yml`, `.env.example`, `app/manifest.ts`, `app/layout.tsx`, `app/globals.css`, `AGENTS.md`.

---

## 5. الخطوة القادمة بالضبط للجلسة الجديدة (`Phase 7/8 — Feature Loop`)

تم إنجاز **الميزة الأولى `F1 — Auth, Medical Disclaimer & Patient Device Pass`** بالكامل على فرع `feat/f1-auth-patient-pass` مع 20 اختبار `Vitest` (Unit + Integration تشمل التشفير والانتهاء وإعادة الاستخدام والإلغاء الفوري وIDOR وحماية الأدوار وRate Limit):
- بعد اعتماد المستخدم ودمج `F1` في `main`، ابدأ مباشرة من **الميزة الثانية `F2 — Patient Health Profile & Custom Limits`** (تفاصيلها في `docs/features.md`):
  1. اعرض خطة `F2` المختصرة وانتظر موافقة المستخدم (التنفيذ خطوة بخطوة مع ملخص وموافقة بعد كل خطوة).
  2. أنشئ فرع `feat/f2-patient-profile` ونفّذ: `GET/PATCH /api/patient/profile` + حساب الحدود الافتراضية (`KDIGO/NKF` + `ADA`) + منع `is_dialysis = true` برسالة طبية واضحة + شاشة `/caregiver/profile` + اختبارات `Vitest` (Unit + Integration + رفض `403` لجلسة المريضة).

### ملاحظة مفيدة قبل `F3`
عند الوصول إلى `F3 (Levantine Food Database)`، اسأل المستخدم إن أراد تزويدنا بقائمة بأكثر 20–30 أكلة شامية تأكلها والدته فعلياً لتضمينها بالكامل في بذرة الأكلات الأولى (`40` أكلة).

### أمر جاهز لبدء الجلسة الجديدة (انسخه كما هو)
> اقرأ `AGENTS.md` و`handoff.md` و`docs/features.md`، ثم أكمل العمل على مشروع **معك (`maak`)** حسب منهجية `engineer-mode` بدءاً من خطة الميزة **F2** وانتظر موافقتي قبل التنفيذ.
