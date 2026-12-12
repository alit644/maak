"use client";

import {
  ArrowLeft,
  CalendarCheck,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Coffee,
  Moon,
  Search,
  Sparkles,
  Sun,
  Sunrise,
  UtensilsCrossed,
  X,
} from "lucide-react";
import Link from "next/link";
import { useMemo, useState, useSyncExternalStore } from "react";
import { CATEGORY_LABELS } from "@/features/foods/categories";
import { DishMotif } from "@/features/foods/components/dish-motif";
import { filterAndRankFoods } from "@/features/foods/filter";
import type { FoodCategory, FoodItemDto } from "@/features/foods/types";
import type { DailyBudgetSummary } from "@/features/meal-logs/types";
import { VerdictBadge } from "@/features/rules-engine/components/verdict-badge";

export type MealDoorId = "breakfast" | "lunch" | "dinner" | "light";

interface PatientHomeTableProps {
  patientDisplayName: string;
  catalog: FoodItemDto[];
  todayBudget?: DailyBudgetSummary;
}

interface DoorConfig {
  id: MealDoorId;
  doorLabel: string;
  tableTitle: string;
  tableSubtitle: string;
  categories: FoodCategory[];
  featuredSlugs: string[];
  quickSuggestions: string[];
  showSidesStrip: boolean;
}

const DOOR_CONFIGS: Record<MealDoorId, DoorConfig> = {
  breakfast: {
    id: "breakfast",
    doorLabel: "الفطور",
    tableTitle: "سفرة الفطور الصباحية",
    tableSubtitle: "خيارات فطور بيتية خفيفة ومريحة لبداية يومك",
    categories: ["breakfast"],
    featuredSlugs: [
      "labneh-olive-oil",
      "low-salt-quraish-cheese",
      "boiled-egg",
      "foul-mudammas",
    ],
    quickSuggestions: ["لبنة", "جبنة", "فول", "بيض", "شاي"],
    showSidesStrip: true,
  },
  lunch: {
    id: "lunch",
    doorLabel: "الغداء",
    tableTitle: "سفرة الغداء الشامية",
    tableSubtitle: "طبخات البيت اليومية بمقاييس الصحن المألوفة",
    categories: ["lunch"],
    featuredSlugs: [
      "mulukhiyah-chicken-rice",
      "mujaddara-bulgur",
      "kousa-mahshi",
      "grilled-chicken-vermicelli-rice",
    ],
    quickSuggestions: ["ملوخية", "مجدرة", "كوسا محشي", "مقلوبة", "فتوش"],
    showSidesStrip: true,
  },
  dinner: {
    id: "dinner",
    doorLabel: "العشاء",
    tableTitle: "سفرة العشاء الهادئة",
    tableSubtitle: "عشاء خفيف يريح المعدة ويحافظ على هدوء السكر في الليل",
    categories: ["dinner"],
    featuredSlugs: [
      "vegetable-vermicelli-soup",
      "cheese-cucumber-sandwich",
      "red-lentil-soup",
      "boiled-potato-mashed",
    ],
    quickSuggestions: ["شوربة خضار", "سندويش جبنة", "شوربة عدس", "زهورات"],
    showSidesStrip: true,
  },
  light: {
    id: "light",
    doorLabel: "خفيف ومشروب",
    tableTitle: "بين الوجبات ومشروبات البيت",
    tableSubtitle: "فواكه طازجة ومشروبات دافئة بلا سكر مضاف",
    categories: ["snack", "drink"],
    featuredSlugs: [
      "fresh-apple",
      "levantine-herbal-zhourat",
      "cucumber-carrot-sticks",
      "black-tea-unsweetened",
    ],
    quickSuggestions: ["تفاح", "زهورات", "شاي", "قهوة", "عيران"],
    showSidesStrip: false,
  },
};

const DOOR_ORDER: MealDoorId[] = ["breakfast", "lunch", "dinner", "light"];

const subscribeNoop = () => () => {};
function getClientHour(): number | null {
  return new Date().getHours();
}
function getServerHour(): number | null {
  return null;
}

interface TimeAtmosphere {
  defaultDoor: MealDoorId;
  timeBadge: string;
  greeting: string;
  skyClass: string;
  accentSunFill: string;
  icon: "morning" | "midday" | "evening";
}

function getAtmosphereForHour(hour: number | null): TimeAtmosphere {
  if (hour === null || (hour >= 5 && hour < 11)) {
    return {
      defaultDoor: "breakfast",
      timeBadge: "صباح البيت · وقت الفطور",
      greeting: "صباح النور",
      skyClass: "from-[#FFF1D6] via-[#FDF8EE] to-canvas",
      accentSunFill: "#F5CA69",
      icon: "morning",
    };
  }

  if (hour >= 11 && hour < 17) {
    return {
      defaultDoor: "lunch",
      timeBadge: "وسط النهار · وقت الغداء",
      greeting: "طاب يومك",
      skyClass: "from-[#E4EFFB] via-[#F4F8FC] to-canvas",
      accentSunFill: "#9DC5EE",
      icon: "midday",
    };
  }

  return {
    defaultDoor: "dinner",
    timeBadge: "هدوء المساء · وقت العشاء",
    greeting: "مساء العافية",
    skyClass: "from-[#FBE9DC] via-[#FCF4EC] to-canvas",
    accentSunFill: "#E8A57B",
    icon: "evening",
  };
}

export function PatientHomeTable({
  patientDisplayName,
  catalog,
  todayBudget,
}: PatientHomeTableProps) {
  const hour = useSyncExternalStore(subscribeNoop, getClientHour, getServerHour);
  const atmosphere = getAtmosphereForHour(hour);

  const [ui, setUi] = useState<{
    query: string;
    chosenDoor: MealDoorId | null;
    showAllInDoor: boolean;
    safeOnly: boolean;
  }>({
    query: "",
    chosenDoor: null,
    showAllInDoor: false,
    safeOnly: false,
  });

  const activeDoorId = ui.chosenDoor ?? atmosphere.defaultDoor;
  const activeDoor = DOOR_CONFIGS[activeDoorId];
  const trimmedQuery = ui.query.trim();
  const isSearching = trimmedQuery.length > 0;

  const activeCatalog = useMemo(() => {
    if (!ui.safeOnly) return catalog;
    return catalog.filter((item) => item.quickVerdict === "green");
  }, [catalog, ui.safeOnly]);

  // Instant Zero-AI search results (capped at 8 to prevent vertical list fatigue)
  const searchResults = useMemo(() => {
    if (!isSearching) return [];
    return filterAndRankFoods(activeCatalog, { q: trimmedQuery, limit: 8 });
  }, [activeCatalog, isSearching, trimmedQuery]);

  // Curated dishes for the active meal door ONLY (never all 40!)
  const doorDishes = useMemo(() => {
    const matching = activeCatalog.filter((item) =>
      activeDoor.categories.includes(item.category),
    );
    const bySlug = new Map(matching.map((f) => [f.slug, f]));
    const featured: FoodItemDto[] = [];

    for (const slug of activeDoor.featuredSlugs) {
      const found = bySlug.get(slug);
      if (found) featured.push(found);
    }

    const remaining = matching.filter(
      (f) => !activeDoor.featuredSlugs.includes(f.slug),
    );

    return {
      all: [...featured, ...remaining],
      curatedFour: [...featured, ...remaining].slice(0, 4),
    };
  }, [activeCatalog, activeDoor]);

  // Companion bread & mezze sides (6 items, shown quietly as compact side plates)
  const sidePlates = useMemo(
    () => activeCatalog.filter((item) => item.category === "side"),
    [activeCatalog],
  );

  const visibleTableDishes = ui.showAllInDoor
    ? doorDishes.all
    : doorDishes.curatedFour;
  const leadDish = visibleTableDishes[0] ?? null;
  const gridDishes = visibleTableDishes.slice(1);
  const hiddenCount = Math.max(
    0,
    doorDishes.all.length - doorDishes.curatedFour.length,
  );

  const PeriodIcon =
    atmosphere.icon === "morning"
      ? Sunrise
      : atmosphere.icon === "midday"
        ? Sun
        : Moon;

  return (
    <div className="min-h-[calc(100dvh-56px)]">
      {/* Full-bleed poster-scale sky horizon that shifts with the hour of the day */}
      <section
        className={`relative overflow-hidden bg-gradient-to-b ${atmosphere.skyClass} px-4 pb-7 pt-7 sm:px-6`}
      >
        <svg
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full"
          viewBox="0 0 560 280"
          preserveAspectRatio="xMidYMid slice"
          fill="none"
        >
          <circle
            cx="72"
            cy="34"
            r="118"
            fill={atmosphere.accentSunFill}
            opacity="0.28"
          />
          <path
            d="M385 -15 C385 95, 465 155, 575 155"
            stroke="#1D5B8C"
            strokeOpacity="0.09"
            strokeWidth="1.5"
          />
          <path
            d="M340 -15 C340 125, 445 198, 575 198"
            stroke="#C96342"
            strokeOpacity="0.12"
            strokeWidth="1.5"
          />
        </svg>

        <div className="relative z-10 mx-auto max-w-xl">
          <div className="inline-flex items-center gap-2 rounded-full border border-ink/10 bg-surface/80 px-3.5 py-1 text-xs font-bold text-ink backdrop-blur-xs">
            <PeriodIcon className="h-4 w-4 text-brand" aria-hidden="true" />
            <span>{atmosphere.timeBadge}</span>
          </div>

          <h1 className="mt-4 text-3xl font-bold tracking-tight text-ink sm:text-4xl">
            {atmosphere.greeting} يا {patientDisplayName}
          </h1>
          <p className="mt-1.5 text-base text-ink-muted">
            شو طابخين أو شو على بالك تاكلي هلق؟
          </p>

          {/* Commanding Focal Question Bar */}
          <div className="mt-5">
            <label htmlFor="patient-food-question" className="sr-only">
              اكتبي أو احكي اسم الأكلة
            </label>
            <div className="relative">
              <Search
                className="pointer-events-none absolute inset-y-0 start-4 my-auto h-5 w-5 text-brand"
                aria-hidden="true"
              />
              <input
                id="patient-food-question"
                type="search"
                lang="ar"
                inputMode="search"
                autoComplete="off"
                value={ui.query}
                onChange={(e) =>
                  setUi((prev) => ({ ...prev, query: e.target.value }))
                }
                placeholder="اكتبي أو احكي اسم الأكلة (مثل: ملوخية، لبنة...)"
                className="min-h-[60px] w-full rounded-2xl border border-ink/12 bg-surface pe-12 ps-12 text-[17px] font-medium text-ink shadow-[0_14px_34px_-18px_rgba(26,36,31,0.22)] placeholder:text-ink-muted/70 focus-visible:border-brand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
              />
              {ui.query ? (
                <button
                  type="button"
                  onClick={() => setUi((prev) => ({ ...prev, query: "" }))}
                  aria-label="مسح السؤال والرجوع للسفرة"
                  className="absolute inset-y-0 end-1.5 my-auto flex h-11 w-11 items-center justify-center rounded-xl text-ink-muted transition-colors hover:bg-canvas hover:text-ink"
                >
                  <X className="h-5 w-5" aria-hidden="true" />
                </button>
              ) : null}
            </div>

            {/* Safe-only filter toggle + one-tap conversational quick suggestions */}
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  setUi((prev) => ({ ...prev, safeOnly: !prev.safeOnly }))
                }
                aria-pressed={ui.safeOnly}
                className={`inline-flex min-h-[42px] items-center gap-1.5 rounded-full border px-4 text-sm font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand ${
                  ui.safeOnly
                    ? "border-safe-ink bg-safe-ink text-white shadow-xs"
                    : "border-safe-border bg-safe-bg text-safe-ink hover:border-safe-ink"
                }`}
              >
                <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>المناسب لي</span>
              </button>

              {!isSearching ? (
                <>
                  <span className="pe-0.5 text-xs font-semibold text-ink-muted">
                    سؤال سريع:
                  </span>
                  {activeDoor.quickSuggestions.map((word) => (
                    <button
                      key={word}
                      type="button"
                      onClick={() =>
                        setUi((prev) => ({ ...prev, query: word }))
                      }
                      className="min-h-[36px] rounded-full border border-border-subtle bg-surface/85 px-3 text-xs font-semibold text-ink transition-colors hover:border-brand hover:text-brand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
                    >
                      {word}
                    </button>
                  ))}
                </>
              ) : null}
            </div>
          </div>
        </div>
      </section>

      {/* Main Content Stage */}
      <div className="mx-auto max-w-xl space-y-7 px-4 pb-8 pt-3 sm:px-6">
        {/* Quiet Daily Summary Strip (only shown when at least 1 meal is logged today) */}
        {todayBudget && todayBudget.mealsCount > 0 && !isSearching ? (
          <Link
            href="/today"
            className="group flex items-center justify-between gap-3 rounded-2xl border border-border-subtle bg-surface px-4 py-3 text-sm transition-colors hover:border-brand/50 hover:bg-sunlit/30 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
          >
            <div className="flex items-center gap-2.5">
              <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-sunlit text-brand">
                <CalendarCheck className="h-4 w-4" aria-hidden="true" />
              </span>
              <div>
                <p className="font-bold text-ink">
                  سجّلتِ اليوم {todayBudget.mealsCount}{" "}
                  {todayBudget.mealsCount === 1
                    ? "وجبة"
                    : todayBudget.mealsCount === 2
                      ? "وجبتين"
                      : "وجبات"}
                </p>
                <p className="text-xs text-ink-muted">
                  اضغطي لمتابعة المتبقي من ميزانية يومك
                </p>
              </div>
            </div>
            <span className="inline-flex items-center gap-1 text-xs font-bold text-brand">
              <span>يومي</span>
              <ArrowLeft
                className="h-4 w-4 transition-transform group-hover:-translate-x-0.5"
                aria-hidden="true"
              />
            </span>
          </Link>
        ) : null}
        {isSearching ? (
          /* ================================================================
             FOCUSED SEARCH STAGE (Only appears when she asks about a dish!)
             ================================================================ */
          <section aria-label="نتائج سؤالك" className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-ink">
                نتائج البحث عن «{trimmedQuery}»
              </h2>
              <button
                type="button"
                onClick={() => setUi((prev) => ({ ...prev, query: "" }))}
                className="min-h-[40px] rounded-xl px-3 text-sm font-bold text-brand hover:bg-sunlit"
              >
                الرجوع للسفرة
              </button>
            </div>

            {searchResults.length === 0 ? (
              <div className="rounded-3xl border border-border-subtle bg-surface px-6 py-10 text-center">
                <span className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-sunlit text-brand">
                  <UtensilsCrossed className="h-6 w-6" aria-hidden="true" />
                </span>
                <p className="mt-3 text-lg font-bold text-ink">
                  {ui.safeOnly
                    ? `ما لقينا خياراً مناسباً تماماً لـ «${trimmedQuery}» حالياً`
                    : `ما لقينا «${trimmedQuery}» في القائمة الحالية`}
                </p>
                <p className="mt-1 text-sm text-ink-muted">
                  {ui.safeOnly
                    ? "جرّبي إيقاف فلتر «المناسب لي» لمشاهدة الأكلة مع الحصة المخفّفة المناسبة."
                    : "جرّبي كلمة أقصر مثل «عدس» أو «دجاج» أو «جبنة»، أو اختاري من سفرة اليوم."}
                </p>
                <div className="mt-5 flex flex-wrap justify-center gap-2.5">
                  {ui.safeOnly ? (
                    <button
                      type="button"
                      onClick={() =>
                        setUi((prev) => ({ ...prev, safeOnly: false }))
                      }
                      className="inline-flex min-h-[48px] items-center justify-center rounded-xl border border-brand bg-surface px-5 text-sm font-bold text-brand hover:bg-sunlit"
                    >
                      عرض جميع النتائج
                    </button>
                  ) : null}
                  <button
                    type="button"
                    onClick={() => setUi((prev) => ({ ...prev, query: "" }))}
                    className="inline-flex min-h-[48px] items-center justify-center rounded-xl bg-brand px-6 text-sm font-bold text-brand-foreground hover:bg-brand-hover"
                  >
                    العودة إلى {activeDoor.tableTitle}
                  </button>
                </div>
              </div>
            ) : (
              <ul className="space-y-2.5">
                {searchResults.map((food) => (
                  <li key={food.id}>
                    <Link
                      href={`/foods/${food.slug}`}
                      className="group flex items-center gap-3.5 rounded-2xl border border-border-subtle bg-surface p-3.5 transition-all hover:border-brand/50 hover:shadow-xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
                    >
                      <DishMotif category={food.category} slug={food.slug} />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-base font-bold text-ink group-hover:text-brand">
                            {food.nameAr}
                          </h3>
                          {food.quickVerdict ? (
                            <VerdictBadge verdict={food.quickVerdict} size="sm" />
                          ) : null}
                          <span className="text-xs text-ink-muted">
                            · {CATEGORY_LABELS[food.category]}
                          </span>
                        </div>
                        {food.defaultPortion ? (
                          <p className="mt-0.5 text-sm text-ink-muted">
                            الحصة المألوفة:{" "}
                            <span className="font-semibold text-ink">
                              {food.defaultPortion.labelAr}
                            </span>
                          </p>
                        ) : null}
                      </div>
                      <ArrowLeft
                        className="h-5 w-5 shrink-0 text-ink-muted transition-transform group-hover:-translate-x-1 group-hover:text-brand"
                        aria-hidden="true"
                      />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        ) : (
          /* ================================================================
             THE TIME-OF-DAY TABLE (Curated 4 dishes + 4 Meal Doors)
             ================================================================ */
          <>
            {/* 4 Meal Doors Switcher — clean human moments instead of 7 DB enum chips */}
            <nav aria-label="أوقات السفرة" className="grid grid-cols-4 gap-2">
              {DOOR_ORDER.map((doorId) => {
                const door = DOOR_CONFIGS[doorId];
                const active = doorId === activeDoorId;
                const DoorIcon =
                  doorId === "breakfast"
                    ? Sunrise
                    : doorId === "lunch"
                      ? Sun
                      : doorId === "dinner"
                        ? Moon
                        : Coffee;

                return (
                  <button
                    key={doorId}
                    type="button"
                    onClick={() =>
                      setUi((prev) => ({
                        ...prev,
                        chosenDoor: doorId,
                        showAllInDoor: false,
                      }))
                    }
                    aria-pressed={active}
                    className={`flex min-h-[58px] flex-col items-center justify-center gap-1 rounded-2xl border px-2 py-2 text-center transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand ${
                      active
                        ? "border-brand bg-brand text-brand-foreground shadow-xs"
                        : "border-border-subtle bg-surface text-ink-muted hover:border-brand/40 hover:text-ink"
                    }`}
                  >
                    <DoorIcon className="h-4 w-4" aria-hidden="true" />
                    <span className="text-xs font-bold sm:text-sm">
                      {door.doorLabel}
                    </span>
                  </button>
                );
              })}
            </nav>

            {/* Active Meal Table Header */}
            <section aria-label={activeDoor.tableTitle} className="space-y-4">
              <div className="flex items-end justify-between border-b border-border-subtle pb-3">
                <div>
                  <h2 className="text-xl font-bold text-ink">
                    {activeDoor.tableTitle}
                  </h2>
                  <p className="mt-0.5 text-sm text-ink-muted">
                    {activeDoor.tableSubtitle}
                  </p>
                </div>
              </div>

              {/* Lead Dish Card (Asymmetric Focal Dish #1) */}
              {leadDish ? (
                <Link
                  href={`/foods/${leadDish.slug}`}
                  className="group block overflow-hidden rounded-3xl border border-border-subtle bg-surface p-5 shadow-[0_14px_34px_-22px_rgba(29,91,140,0.24)] transition-all hover:border-brand/55 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-sunlit-warm px-3 py-0.5 text-xs font-bold text-caution-ink">
                          <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>طبق مقترح لهذا الوقت</span>
                        </span>
                        {leadDish.quickVerdict ? (
                          <VerdictBadge
                            verdict={leadDish.quickVerdict}
                            size="sm"
                          />
                        ) : null}
                      </div>
                      <h3 className="text-xl font-bold text-ink group-hover:text-brand">
                        {leadDish.nameAr}
                      </h3>
                      {leadDish.defaultPortion ? (
                        <p className="text-sm font-medium text-ink-muted">
                          مقياس البيت:{" "}
                          <span className="rounded-lg bg-sunlit px-2.5 py-0.5 font-bold text-brand">
                            {leadDish.defaultPortion.labelAr}
                          </span>
                        </p>
                      ) : null}
                    </div>
                    <DishMotif
                      category={leadDish.category}
                      slug={leadDish.slug}
                      size="lg"
                    />
                  </div>

                  {leadDish.swapTipAr ? (
                    <p className="mt-3.5 border-t border-border-subtle/80 pt-3 text-sm leading-relaxed text-ink-muted">
                      {leadDish.swapTipAr}
                    </p>
                  ) : null}
                </Link>
              ) : ui.safeOnly ? (
                <div className="rounded-3xl border border-border-subtle bg-surface px-6 py-8 text-center">
                  <p className="text-base font-bold text-ink">
                    لا توجد أطباق بشارة «مناسب» في {activeDoor.doorLabel} حالياً
                  </p>
                  <p className="mt-1 text-sm text-ink-muted">
                    يمكنك إيقاف الفلتر لرؤية الخيارات بكمية محددة أو اختيار وقت
                    آخر.
                  </p>
                  <button
                    type="button"
                    onClick={() =>
                      setUi((prev) => ({ ...prev, safeOnly: false }))
                    }
                    className="mt-4 inline-flex min-h-[46px] items-center justify-center rounded-xl bg-brand px-5 text-sm font-bold text-brand-foreground hover:bg-brand-hover"
                  >
                    عرض جميع خيارات {activeDoor.doorLabel}
                  </button>
                </div>
              ) : null}

              {/* Companion Dishes Grid (3 calm ceramic cards — NOT a 40-item wall!) */}
              {gridDishes.length > 0 ? (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  {gridDishes.map((dish) => (
                    <Link
                      key={dish.id}
                      href={`/foods/${dish.slug}`}
                      className="group flex items-center gap-3.5 rounded-2xl border border-border-subtle bg-surface p-4 transition-all hover:border-brand/50 hover:bg-sunlit/20 sm:flex-col sm:items-start sm:justify-between focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
                    >
                      <div className="flex shrink-0 items-center justify-between gap-2 sm:w-full">
                        <DishMotif category={dish.category} slug={dish.slug} />
                        {dish.quickVerdict ? (
                          <span className="hidden sm:inline-flex">
                            <VerdictBadge
                              verdict={dish.quickVerdict}
                              size="sm"
                            />
                          </span>
                        ) : null}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <h3 className="text-base font-bold leading-snug text-ink group-hover:text-brand">
                            {dish.nameAr}
                          </h3>
                          {dish.quickVerdict ? (
                            <span className="sm:hidden">
                              <VerdictBadge
                                verdict={dish.quickVerdict}
                                size="sm"
                              />
                            </span>
                          ) : null}
                        </div>
                        {dish.defaultPortion ? (
                          <p className="mt-1 text-xs font-semibold text-ink-muted">
                            {dish.defaultPortion.labelAr}
                          </p>
                        ) : null}
                      </div>
                      <ArrowLeft
                        className="h-4 w-4 shrink-0 text-ink-muted sm:hidden"
                        aria-hidden="true"
                      />
                    </Link>
                  ))}
                </div>
              ) : null}

              {/* Quiet progressive disclosure for the remaining items in THIS meal only */}
              {hiddenCount > 0 ? (
                <button
                  type="button"
                  onClick={() =>
                    setUi((prev) => ({
                      ...prev,
                      showAllInDoor: !prev.showAllInDoor,
                    }))
                  }
                  className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-border-subtle bg-surface/60 px-4 text-sm font-bold text-brand transition-colors hover:border-brand/50 hover:bg-sunlit/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
                >
                  {ui.showAllInDoor ? (
                    <>
                      <ChevronUp className="h-4 w-4" aria-hidden="true" />
                      <span>اكتفي بالأطباق الأربعة المختارة</span>
                    </>
                  ) : (
                    <>
                      <ChevronDown className="h-4 w-4" aria-hidden="true" />
                      <span>
                        شوفي باقي خيارات {activeDoor.doorLabel} ({hiddenCount}{" "}
                        أطباق إضافية)
                      </span>
                    </>
                  )}
                </button>
              ) : null}
            </section>

            {/* Companion Bread & Mezzeh Strip (Horizontal tactile side plates) */}
            {activeDoor.showSidesStrip && sidePlates.length > 0 ? (
              <section
                aria-label="مكمّلات السفرة من خبز وسلطات"
                className="space-y-3"
              >
                <div className="flex items-baseline justify-between">
                  <h2 className="text-base font-bold text-ink">
                    مع السفرة: خبز ومقبلات
                  </h2>
                  <span className="text-xs text-ink-muted">
                    المسي الطبق لمعرفة الحصة
                  </span>
                </div>

                <div className="flex gap-2.5 overflow-x-auto pb-2">
                  {sidePlates.map((side) => (
                    <Link
                      key={side.id}
                      href={`/foods/${side.slug}`}
                      className="group flex min-w-[162px] shrink-0 items-center gap-2.5 rounded-2xl border border-border-subtle bg-surface p-3 transition-colors hover:border-brand/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
                    >
                      <DishMotif
                        category={side.category}
                        slug={side.slug}
                        size="sm"
                      />
                      <div className="min-w-0 flex-1 space-y-1">
                        <p className="truncate text-sm font-bold text-ink group-hover:text-brand">
                          {side.nameAr}
                        </p>
                        {side.quickVerdict ? (
                          <VerdictBadge verdict={side.quickVerdict} size="sm" />
                        ) : side.defaultPortion ? (
                          <p className="truncate text-xs text-ink-muted">
                            {side.defaultPortion.labelAr}
                          </p>
                        ) : null}
                      </div>
                    </Link>
                  ))}
                </div>
              </section>
            ) : null}
          </>
        )}
      </div>
    </div>
  );
}
