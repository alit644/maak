# Architecture — معك (Maak)

> Status: **Approved**  ·  Last updated: 2026-12-10  ·  📍 Phase 3/8 — Solution Architecture

## 1. Tech Stack

| Layer | Choice | Alternatives considered | Why |
|---|---|---|---|
| **Framework** | **Next.js (App Router, TypeScript strict)** | Remix, SvelteKit, Separate React + Express | تطبيق واحد متكامل (UI + API + SSR) يقلل التعقيد والتكلفة، ويدعم PWA ممتازاً على Android Chrome |
| **Database** | **PostgreSQL (Neon Free Tier)** | Supabase Postgres, SQLite/Turso | علائقي مثالي لبيانات الأكلات والحصص والسجلات والتقارير؛ Neon لا يتوقف بعد 7 أيام خمول مثل باقة Supabase المجانية ويوفر DB branching |
| **ORM** | **Drizzle ORM** | Prisma | خفيف، سريع في بيئة Serverless، Type-safe بالكامل، واستعلامات SQL واضحة وقريبة من PostgreSQL |
| **Auth** | **Better Auth (للمرافق) + Patient Device Pass (للمريضة)** | Auth.js (NextAuth), Clerk | Better Auth يدعم Drizzle مباشرة وبلا قيود باقات خارجية؛ مع جلسة جهاز قابلة للإلغاء للمريضة حتى لا تحتاج تذكّر كلمة مرور |
| **Validation** | **Zod** | Valibot, Yup | تحقق صارم مشترك بين الواجهة والخادم لكل المدخلات الطبية والغذائية |
| **UI & Styling** | **Tailwind CSS + shadcn/ui (RTL-first)** | MUI, Chakra UI | تحكم كامل بحجم الخطوط والتباين العالي لكبار السن، ودعم أصيل لاتجاه `RTL` والخطوط العربية |
| **PWA** | **Next.js `app/manifest.ts` + Lightweight Service Worker** | Capacitor, React Native | تثبيت فوري كأيقونة على `Redmi Note 15 Pro`، تحديثات فورية بدون متاجر، وتكلفة \$0 |
| **Testing** | **Vitest (Unit + Integration) + Playwright (E2E)** | Jest, Cypress | Vitest سريع جداً لاختبار محرّك القواعد الغذائية بدقة 100%، وPlaywright يختبر التدفقات على مقاس شاشة الموبايل |
| **Hosting** | **Vercel (Hobby \$0) + Neon PostgreSQL (\$0)** | Cloudflare Pages, Railway | نشر تلقائي لكل PR مع بيئة Preview مجانية وتكلفة تشغيل \$0 خلال تجربة الوالدة |
| **AI Layer (V1.1 — لاحقاً)** | **Provider-agnostic adapter (Vercel AI SDK)** | Direct vendor SDK | معزول خلف واجهة اختيارية + Cache + حد يومي؛ **غير مستخدم في الـ MVP** لضمان العمل 100% بدون AI |

---

## 2. System Overview

```mermaid
flowchart LR
  Patient["المريضة (Redmi Note 15 Pro PWA)"] --> NextApp["Next.js App Router (Vercel)"]
  Caregiver["المرافق (Mobile / Desktop)"] --> NextApp

  subgraph Core["Next.js Server Layer"]
    Auth["Auth & Role Guard"]
    Rules["Multi-Condition Rules Engine (Pure TS · 0 AI)"]
    Reports["Doctor Report Generator"]
    DAL["Drizzle ORM Data Layer"]
  end

  NextApp --> Auth
  Auth --> Rules
  Auth --> Reports
  Auth --> DAL
  Rules --> DAL
  Reports --> DAL
  DAL --> DB[("Neon PostgreSQL")]

  subgraph FutureV11["V1.1 Optional AI Layer (Not in MVP)"]
    AICache["AI Query Cache & Daily Limit"]
    AIProvider["Small LLM API (Dish Text Only · No PII)"]
  end

  NextApp -.-> AICache
  AICache -.-> AIProvider
  AICache -.-> Rules
```

### مبدأ عمل محرّك القواعد (`Multi-Condition Rules Engine`)
يعمل **بدون أي AI** عبر دالة TypeScript نقية (`pure function`) قابلة للاختبار الكامل:
1. **المدخلات:** الأكلة/الوجبة + الحصة المختارة بمقياس البيت + `patient_profile` + `patient_limits` + ما أكلته المريضة اليوم (`today_consumed`).
2. **التقييم المستقل لكل مرض نشط:**
   - **السكري (مع مراعاة الإنسولين):** فحص النشويات مقابل حد الوجبة والمتبقي اليومي؛ ولا ينصح أبداً بقطع النشويات تماماً لمستخدمي الإنسولين.
   - **الضغط:** فحص الصوديوم مقابل حصة الوجبة (~33% من الحد اليومي) والمتبقي اليومي.
   - **قصور الكلى (Stages 3–4 بدون غسيل):** فحص البوتاسيوم والفوسفور والصوديوم والاعتدال في البروتين.
3. **الدمج (Strictest-Wins):** الحكم النهائي يأخذ الأشد حذراً (`🔴 > 🟡 > 🟢`)، ثم يحسب **أكبر حصة منزلية آمنة** (مثلاً: "نصف صحن بدل صحن كامل")، ويعرض **السبب المبسط لكل مرض** مع **نصيحة التعديل/البديل**.

---

## 3. Data Model (Full Picture — MVP tables marked ✅, Post-MVP ⏳)

```mermaid
erDiagram
  USERS ||--o{ PATIENTS : manages
  PATIENTS ||--|| PATIENT_LIMITS : has
  PATIENTS ||--o{ PATIENT_DEVICE_SESSIONS : unlocks
  PATIENTS ||--o{ MEAL_LOGS : logs
  PATIENTS ||--o{ HEALTH_READINGS : records
  PATIENTS ||--o{ MEDICATIONS : takes
  PATIENTS ||--o{ LAB_RESULTS : tracks
  PATIENTS ||--o{ CUSTOM_RECIPES : owns
  FOODS ||--o{ FOOD_PORTIONS : has
  MEAL_LOGS ||--o{ MEAL_LOG_ITEMS : contains
  FOODS ||--o{ MEAL_LOG_ITEMS : referenced_by
  FOOD_PORTIONS ||--o{ MEAL_LOG_ITEMS : sized_by
  MEAL_LOGS ||--o{ HEALTH_READINGS : linked_to

  USERS {
    uuid id PK
    text email UK
    text password_hash
    text name
    text role
    timestamp created_at
  }

  PATIENTS {
    uuid id PK
    uuid caregiver_id FK
    text display_name
    boolean has_diabetes
    text diabetes_treatment
    boolean has_hypertension
    boolean has_ckd
    text ckd_stage
    int ckd_function_percent
    boolean is_dialysis
    timestamp disclaimer_accepted_at
    timestamp created_at
  }

  PATIENT_LIMITS {
    uuid id PK
    uuid patient_id FK
    int daily_carbs_g
    int meal_carbs_g
    int daily_sodium_mg
    int daily_potassium_mg
    int daily_phosphorus_mg
    int daily_protein_g
    int glucose_low_mg_dl
    int glucose_high_mg_dl
    text source
    timestamp updated_at
  }

  PATIENT_DEVICE_SESSIONS {
    uuid id PK
    uuid patient_id FK
    text token_hash UK
    text device_label
    timestamp expires_at
    timestamp revoked_at
    timestamp last_used_at
  }

  FOODS {
    uuid id PK
    text slug UK
    text name_ar
    text aliases_ar
    text category
    text cuisine
    text data_source
    boolean verified_by_dietitian
    text swap_tip_ar
    boolean is_custom
    uuid owner_patient_id FK
  }

  FOOD_PORTIONS {
    uuid id PK
    uuid food_id FK
    text label_ar
    int grams
    numeric carbs_g
    numeric sodium_mg
    numeric potassium_mg
    numeric phosphorus_mg
    numeric protein_g
    numeric calories
    boolean is_default
  }

  MEAL_LOGS {
    uuid id PK
    uuid patient_id FK
    text meal_type
    timestamp logged_at
    numeric total_carbs_g
    numeric total_sodium_mg
    numeric total_potassium_mg
    numeric total_phosphorus_mg
    numeric total_protein_g
    text overall_verdict
    text logged_by_role
    text notes
  }

  MEAL_LOG_ITEMS {
    uuid id PK
    uuid meal_log_id FK
    uuid food_id FK
    uuid portion_id FK
    numeric quantity
    numeric carbs_g
    numeric sodium_mg
    numeric potassium_mg
    numeric phosphorus_mg
    numeric protein_g
  }

  HEALTH_READINGS {
    uuid id PK
    uuid patient_id FK
    text reading_type
    int glucose_mg_dl
    text glucose_context
    int systolic_mmhg
    int diastolic_mmhg
    int pulse_bpm
    uuid related_meal_log_id FK
    text alert_level
    text notes
    timestamp measured_at
  }

  MEDICATIONS {
    uuid id PK
    uuid patient_id FK
    text name
    text note
    date started_on
    date ended_on
  }

  LAB_RESULTS {
    uuid id PK
    uuid patient_id FK
    date measured_on
    numeric egfr
    numeric creatinine
    numeric potassium
    numeric phosphorus
    numeric hba1c
  }

  CUSTOM_RECIPES {
    uuid id PK
    uuid patient_id FK
    uuid food_id FK
    jsonb ingredients_json
  }
```

| Table | MVP | Notes (indexes, constraints) |
|---|---|---|
| `users` | ✅ | Unique index on `email`; `role` in `('caregiver', 'admin')` |
| `patients` | ✅ | Index on `caregiver_id`; `CHECK (is_dialysis = false)` في الـ MVP كحماية إضافية؛ `ckd_function_percent` بين 1 و100 |
| `patient_limits` | ✅ | Unique FK `patient_id` (علاقة 1:1)؛ قيم افتراضية علمية قابلة للتخصيص |
| `patient_device_sessions` | ✅ | Unique index on `token_hash` (SHA-256)؛ `revoked_at` لإلغاء الجلسة فوراً من المرافق |
| `foods` | ✅ | Unique `slug`؛ فهرس بحث على `name_ar` و`aliases_ar` (تطبيع الحروف العربية: أ/إ/آ→ا، ة→ه، ى→ي) |
| `food_portions` | ✅ | Index on `food_id`؛ قيم غذائية موجبة (`>= 0`) |
| `meal_logs` | ✅ | Composite index `(patient_id, logged_at DESC)` لتسريع حساب الميزانية اليومية والتقرير |
| `meal_log_items` | ✅ | Index on `meal_log_id`؛ تحفظ snapshot للقيم وقت التسجيل حتى لا يتغير السجل التاريخي لو عُدّلت الأكلة لاحقاً |
| `health_readings` | ✅ | Composite index `(patient_id, measured_at DESC)`؛ `CHECK` لضمان وجود `glucose_mg_dl` أو `systolic/diastolic` حسب النوع |
| `medications` | ⏳ (V1.1) | سجل تغيّرات الأدوية فقط (بدون حساب جرعات) |
| `lab_results` | ⏳ (V1.1) | تتبع تحاليل الكلى والسكري عبر الزمن |
| `custom_recipes` | ⏳ (V1.1) | حاسبة "طبخة بيتنا" المرتبطة بـ `foods` |
| `ai_query_cache` | ⏳ (V1.1) | كاش لنصوص الأكلات فقط (بلا PII) لتقليل استهلاك الـ AI API |

---

## 4. API Design (Route Handlers & Server Actions)

| Method / Action | Path / Name | Auth (role) | Input (Zod) | Output | Errors |
|---|---|---|---|---|---|
| `POST` | `/api/auth/[...all]` | Public | Email + password (Better Auth) | Session cookie | `400`, `401`, `429` |
| `POST` | `/api/patient-pass/create` | Caregiver | `{ patientId, deviceLabel }` | One-time pairing URL / code (expires 15m) | `401`, `403`, `404` |
| `POST` | `/api/patient-pass/redeem` | Public (token) | `{ pairingCode }` | Sets long-lived `HttpOnly` patient session cookie | `400`, `401`, `410`, `429` |
| `POST` | `/api/patient-pass/revoke` | Caregiver | `{ sessionId }` | `{ revoked: true }` | `401`, `403`, `404` |
| `GET / PATCH` | `/api/patient/profile` | Caregiver (PATCH) · Both (GET) | Conditions, `ckd_function_percent`, `patient_limits` | Updated profile + limits | `400`, `401`, `403`, `422` |
| `GET` | `/api/foods?q=&category=&safeOnly=` | Patient, Caregiver | Query string + optional filters | List of foods with quick verdict badge | `401` |
| `POST` | `/api/foods/evaluate` | Patient, Caregiver | `{ items: [{ foodId, portionId, quantity }] }` | Full verdict (`green/yellow/red`), per-condition reasons, suggested portion, swap tip, projected daily budget | `400`, `401`, `404` |
| `GET / POST` | `/api/meals` | Patient, Caregiver | `{ mealType, items[], loggedAt?, notes? }` | Created meal + updated today's remaining budget | `400`, `401`, `422` |
| `DELETE` | `/api/meals/[id]` | Patient, Caregiver | `id` | `{ deleted: true }` | `401`, `403`, `404` |
| `GET / POST` | `/api/readings` | Patient, Caregiver | Glucose (`mg/dL`, context) or BP (`sys/dia`), optional `relatedMealLogId` | Created reading + `alertLevel` + safety guidance if critical | `400`, `401`, `422` |
| `GET` | `/api/reports/doctor?days=14` | Caregiver | `days` (`7` \| `14` \| `30`) | Structured report: summary stats, high/low spikes linked to preceding meals, daily timeline | `400`, `401`, `403` |

---

## 5. Auth & Authorization

- **Caregiver Authentication:** Email + Password عبر **Better Auth** مع `HttpOnly; Secure; SameSite=Lax` session cookies وتشفير كلمات المرور بـ `scrypt/argon2`.
- **Patient Seamless Access (مخصص لكبار السن):** ينشئ المرافق "رابط ربط سريع" صالح لمدة 15 دقيقة ويفتحه مرة واحدة على هاتف الوالدة (`Redmi Note 15 Pro`) → يتحول إلى جلسة جهاز مشفرة طويلة الأمد (`HttpOnly` cookie, 90 يوماً قابلة للتجديد، مخزّن hash لها في `patient_device_sessions`) → تفتح الوالدة أيقونة الـ PWA وتدخل مباشرة بدون كلمة مرور. ويمكن للمرافق إلغاء الجلسة بضغطة واحدة في أي وقت.
- **Authorization Matrix (مفروضة 100% على الخادم — لا يُوثَق بأي `patientId` قادم من المتصفح):**

| Action | Patient Session | Caregiver Session |
|---|---|---|
| بحث وتقييم الأكلات (`FR-03..05`) | ✅ (لملفها فقط) | ✅ (لملف المريض المرتبط فقط) |
| تسجيل/حذف وجبة أو قراءة (`FR-08, FR-09`) | ✅ (لملفها فقط) | ✅ |
| تعديل الملف الصحي والحدود (`FR-01`) | ❌ (قراءة فقط) | ✅ |
| إنشاء/إلغاء جلسة جهاز المريضة (`FR-02`) | ❌ | ✅ |
| تصدير تقرير زيارة الطبيب (`FR-11`) | ❌ (أو عرض فقط) | ✅ |

---

## 6. Security

- **Input validation:** جميع الـ Route Handlers وServer Actions تتحقق من المدخلات عبر `Zod` مع حدود منطقية طبية (مثلاً قراءة السكر بين `20` و`900 mg/dL` لمنع أخطاء الإدخال).
- **Secrets & env:** المتغيرات الحساسة (`DATABASE_URL`, `BETTER_AUTH_SECRET`) في `.env.local` محلياً وفي Vercel Environment Variables؛ لا تُرفع أبداً إلى Git (يُرفع `.env.example` فقط).
- **Rate limiting:** حماية نقاط تسجيل الدخول (`auth`) وربط جهاز المريضة (`patient-pass/redeem`) ضد التخمين (brute force).
- **OWASP Top Risks & Mitigations:**
  - **A01 Broken Access Control (IDOR):** كل استعلام DB يُصفّى دائماً بـ `patientId` المستخرَج من الجلسة الموثقة على الخادم، مع اختبار تكامل يثبت أن المستخدم A لا يمكنه قراءة أو حذف بيانات المريض B.
  - **A03 Injection:** استعلامات Drizzle ORM مُعلَّمة (parameterized) بالكامل؛ لا SQL نصي مدمج.
  - **A02 Cryptographic Failures:** تشفير HTTPS إجباري (Vercel)، تخزين `SHA-256` لرموز جلسات جهاز المريضة، وتشفير كلمات المرور بـ `scrypt`.
  - **Health Data Privacy:** عدم تسجيل القراءات أو البيانات الطبية في logs العامة؛ وفي V1.1 عدم إرسال أي بيانات شخصية أو طبية لمزوّد الـ AI.

---

## 7. Project Structure

```text
├── docs/                        # requirements.md, features.md, architecture.md, decisions.md, ui-ux.md
├── handoff.md                   # ملخص الانتقال السلس بين الجلسات
├── app/
│   ├── (auth)/                  # login, register, pair/[code]
│   ├── (patient)/               # الصفحة الرئيسية للمريضة: بحث، تقييم، تسجيل سريع، اليوم
│   ├── (caregiver)/             # إعداد الملف الصحي، الحدود، أجهزة المريضة، تقرير الطبيب
│   ├── api/                     # Route Handlers
│   ├── manifest.ts              # PWA manifest (عربي RTL + أيقونات)
│   ├── globals.css              # Design tokens (معك — Maak)
│   └── layout.tsx               # dir="rtl", IBM Plex Sans Arabic, Medical Disclaimer footer
├── components/ui/               # shadcn/ui primitives
├── db/
│   ├── schema.ts                # Drizzle schema (MVP tables)
│   ├── index.ts                 # PostgreSQL / Neon Drizzle client
│   ├── migrations/              # Drizzle SQL migrations
│   └── seed/                    # 40 Levantine foods + household portions
├── features/
│   ├── auth/                    # Better Auth + Patient Device Pass
│   ├── patient-profile/         # Profile & limits logic + UI
│   ├── foods/                   # Arabic text normalization + search + food cards
│   ├── rules-engine/            # Pure TS multi-condition engine (0 AI)
│   ├── meal-logs/               # Daily logging & remaining budget calculation
│   ├── readings/                # Glucose/BP logging + critical safety alerts
│   └── reports/                 # Doctor visit report aggregation & print layout
├── lib/                         # env validation, cn(), arabic normalizer, date/tz helpers
├── tests/
│   ├── unit/                    # Rules engine, Arabic search normalizer, safety alerts
│   ├── integration/             # API + DB + IDOR authorization tests
│   └── e2e/                     # Playwright mobile-viewport flows
├── .github/workflows/ci.yml
└── AGENTS.md
```

---

## 8. Testing Strategy

- **Unit (`Vitest`):**
  - **أولوية قصوى:** تغطية شاملة لـ `rules-engine` (كل تركيبات السكري + الإنسولين + الضغط + الكلى 27%، حالات الحدود، اقتراح الحصة الأصغر، ومنع توصية "صفر نشويات" لمستخدم الإنسولين).
  - اختبارات `safety-alerts` (`< 70`, `>= 250`, ضغط مرتفع).
  - اختبارات تطبيع النص العربي في البحث (`ملوخيه` = `ملوخية`, `أرز` = `ارز`).
- **Integration (`Vitest`):**
  - اختبارات الـ API/DB على قاعدة اختبار (تسجيل وجبة → تحديث الميزانية اليومية؛ ربط قراءة سكر بالوجبة؛ **واختبارات صلاحيات IDOR** للتأكد من عزل بيانات كل مريض).
- **E2E (`Playwright` — مقاس موبايل):**
  - تدفق المريضة الكامل: فتح التطبيق → البحث عن "مجدرة" → رؤية الحكم والحصة → تسجيل الوجبة → تسجيل قراءة سكر مرتفعة ورؤية تنبيه السلامة.
  - تدفق المرافق: تعديل حد الصوديوم → تغيّر الحكم → فتح تقرير الطبيب.

---

## 9. CI/CD & Environments

- **CI (`.github/workflows/ci.yml`):** يعمل تلقائياً على كل push وPR: `install` → `lint` → `typecheck` → `test (unit)` → `build`.
- **Environments:**
  - `Development`: محلياً مع Neon dev branch (أو Docker Postgres).
  - `Preview`: Vercel Preview Deployment تلقائياً لكل PR.
  - `Production`: فرع `main` على Vercel + Neon production branch.
- **Migrations strategy:** `drizzle-kit generate` لتوليد ملفات SQL migrations داخل Git، وتُطبَّق عبر `drizzle-kit migrate` قبل/أثناء النشر (لا `push` عشوائي على الإنتاج).

---

## 10. Risks & Unknowns

| Risk | Impact | Mitigation |
|---|---|---|
| **دقة القيم الغذائية للأكلات الشامية المطبوخة** | متوسط–عالٍ | الاعتماد على حساب المكونات من `USDA` + جداول إقليمية، وتوضيح أن الأرقام تقديرية، ومراجعتها لاحقاً مع طبيب/أخصائي تغذية |
| **سوء فهم المستخدم للنتيجة كبديل عن الطبيب** | عالٍ | إخلاء مسؤولية واضح في التسجيل وكل شاشة تقييم، وتنبيهات فورية للقراءات الخطرة، وعدم ذكر جرعات الإنسولين نهائياً |
| **Neon Cold Start (~300ms) بعد فترة خمول** | منخفض | مقبول تماماً لباقة \$0، مع Loading skeleton واضح للمريضة |
| **دعم PWA على Chrome (Redmi Note 15 Pro)** | منخفض | التحقق الفعلي على الهاتف بعد أول نشر (التثبيت، حجم الخط، الإملاء الصوتي) |
| **تغيّر شروط خصوصية مزوّدي الـ AI عند V1.1** | منخفض (مؤجل) | مراجعة شروط المزوّد قبل بناء V1.1، مع بقاء التطبيق عاملاً 100% بدون AI |
