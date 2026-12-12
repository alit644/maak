# Handoff — معك (Maak)

> **آخر تحديث:** 2026-12-12  ·  **المرحلة الحالية:** `Phase 7/8 — Feature Loop` (`F1 ✅`, `F2 ✅`, `F3 ✅`, `F4 ✅`, `F5 ✅`)  ·  **الخطوة القادمة:** `Feature F6 — Home Glucose & BP Log + Critical Safety Alerts`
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
| **Phase 7 — Features F1..F5** | ✅ مكتمل | `F1` (Auth + Disclaimer + Patient Device Pass) · `F2` (Health Profile & Custom Limits) · `F3` (`40` أكلة شامية + `"use cache"` + Zero-AI Search) · `F4` (Multi-Condition Rules Engine `0 AI` + «صحن الحكم التفاعلي» + `المناسب لي`) · `F5` (Daily Meal Log + `/api/meals` + شاشة `يومي` `/today` بأشرطة الميزانية والخط الزمني والحذف) — `65/65` اختبار Vitest ناجح |

---

## 3. القواعد غير القابلة للتفاوض (Guardrails)
1. **السلامة الطبية (`ADR-004`):**
   - **يُمنع تماماً** حساب أو اقتراح أو تعديل جرعات الإنسولين أو الأدوية في أي كود أو نص.
   - النسخة الأولى لمرضى **قصور الكلى بدون غسيل فقط** (`is_dialysis = false` مفروض بـ DB CHECK + Zod + UI).
   - لمستخدمي الإنسولين: لا ينصح النظام أبداً بقطع النشويات تماماً لتفادي هبوط السكر (`Hypoglycemia`).
   - تنبيهات حرجة فورية عند سكر `< 70` أو `>= 250 mg/dL` أو ضغط `>= 180/120`.
2. **قلب النظام بدون AI (`ADR-002`):** محرّك القواعد الغذائية (`features/rules-engine/`) حتمي 100% (`Pure TypeScript` + قاعدة بيانات موثقة بمراجع `USDA` و`KDIGO/NKF` و`ADA`). طبقة المحادثة الذكية (`AI Chat`) مؤجلة إلى `V1.1` (`F8`).
3. **الدخول والأمان (`ADR-003`):** `Better Auth` للمرافق + `Patient Device Pass` (رابط ربط لمرة واحدة لـ 15 دقيقة يُنشئ جلسة `HttpOnly` طويلة الأمد قابلة للإلغاء لهاتف الوالدة). الصلاحيات مفروضة 100% على الخادم مع منع IDOR.
4. **الهوية البصرية المشرقة لكبار السن (`docs/ui-ux.md` + `antialgorithm`):** خلفية كريمية دافئة `#FAF8F3` + لون أساسي أزرق هادئ دافئ `#1D5B8C` (Hover `#16476E`) + أسطح صباحية `#EDF4FA` و`#FDF5E4` + خط `Alexandria` (`16px` للمرافق و`17–18px` للمريضة) + أزرار واضحة `>= 48–56px` + عدم الاعتماد على اللون وحده. شاشة المريضة `/` تعتمد نمط **«سفرة الوقت الحالي»** (`PatientHomeTable` + `DishMotif` — 4 أطباق فقط لوقت اليوم مع 4 أبواب وجبات وبحث فوري عند الكتابة، دون رصّ الـ 40 أكلة أبداً).
5. **قواعد Next.js 16 (`cacheComponents: true` مفعّل في `next.config.ts`):**
   - اقرأ الأدلة ذات الصلة في `node_modules/next/dist/docs/` قبل كتابة أي API خاص بـ Next.js 16.
   - **ممنوع** استخدام `export const dynamic = "force-dynamic"`؛ تُعزل قراءة الجلسة والبيانات اللحظية داخل `<Suspense>` مع `await connection()`، وتُستخدم `"use cache"` مع `cacheLife` و`cacheTag` للبيانات العامة المشتركة (مثل `features/foods/catalog-cache.ts`).
   - لا تضع `= new Date()` كمعامل افتراضي لدالة تُستدعى قبل `await connection()`.
6. **طريقة العمل المعتمدة مع صاحب المشروع (`engineer-mode` + Global Rules):**
   - **خطوة بخطوة دائماً:** اعرض الخطة أولاً وانتظر الموافقة، ثم نفّذ **خطوة واحدة فقط في كل مرة**، أعطِ ملخصاً وانتظر مراجعة وموافقة المستخدم قبل الانتقال للخطوة التالية.
   - في نماذج React، اجمع الحقول في كائن حالة منظم (`Object State`) بدل كثرة `useState` المتفرقة.
   - كل ميزة في فرع `feat/<short-name>`، تجتاز `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build` محلياً وCI أخضر عبر PR، ثم تُحدَّث `docs/features.md` و`handoff.md`.

---

## 4. البنية التقنية المؤسَّسة حالياً
- **Stack:** Next.js `16.5.1` (App Router, `app/` على الجذر) · React `19.3.1` · TypeScript `strict` · Tailwind CSS `4.3.3` · PostgreSQL (Neon / Postgres 16) · Drizzle ORM (`postgres` driver) · Better Auth · Zod · Vitest · `pnpm`.
- **جداول قاعدة البيانات الجاهزة في `db/schema.ts`:** `users`, `sessions`, `accounts`, `verifications`, `patients`, `patient_limits`, `patient_pairing_tokens`, `patient_device_sessions`, `foods`, `food_portions`, `meal_logs`, `meal_log_items`, `health_readings`.
- **ملفات الإعداد الجاهزة:** `drizzle.config.ts`, `db/index.ts`, `db/migrations/*`, `vitest.config.mts`, `.github/workflows/ci.yml`, `.env.example`, `app/manifest.ts`, `app/layout.tsx`, `app/globals.css`, `AGENTS.md`.

---

## 5. الخطوة القادمة بالضبط للجلسة الجديدة (`Phase 7/8 — Feature F6`)

تم إنجاز **`F1` ✅** و**`F2` ✅** و**`F3` ✅** و**`F4` ✅** و**`F5` ✅** (`65/65` اختبار `Vitest` ناجح).

ابدأ الجلسة القادمة مباشرة من **الميزة السادسة `F6 — Home Glucose & BP Log + Critical Safety Alerts`** (تفاصيلها في `docs/features.md`):
1. اقرأ `AGENTS.md` و`handoff.md` و`docs/features.md` (قسم `F6`) و`docs/architecture.md` (قسم 3 و4) و`docs/ui-ux.md` (شاشة `قياساتي` `/readings`).
2. **اعرض خطة `F6` مقسّمة لخطوات صغيرة واضحة وانتظر موافقة المستخدم** قبل كتابة أي كود.
3. أنشئ فرع `feat/f6-readings-safety-alerts` ونفّذ خطوة بخطوة:
   - دالة `evaluateReadingSafety` النقية لتنبيهات السلامة الحرجة (`< 70`, `>= 250 mg/dL`, ضغط `>= 180/120`) **دون أي ذكر أو اقتراح لجرعات الإنسولين أو الأدوية**.
   - `GET/POST /api/readings` و`DELETE /api/readings/[id]` مع الربط التلقائي بآخر وجبة خلال 4 ساعات عند اختيار `بعد الأكل بساعتين` وعزل IDOR.
   - شاشة `/readings` بحجم متوسط ومرتّب + دمج قراءات اليوم في الخط الزمني داخل `/today`.
   - اختبارات Unit + Integration شاملة للقيم الحدية وعزل الصلاحيات.

### أمر جاهز لبدء الجلسة الجديدة (انسخه كما هو)
> اقرأ `AGENTS.md` و`handoff.md` و`docs/features.md`، ثم أكمل العمل على مشروع **معك (`maak`)** حسب منهجية `engineer-mode` (خطوة بخطوة مع انتظار موافقتي بعد كل خطوة) بدءاً من خطة الميزة **F6**.
