"use client";

import {
  AlertCircle,
  ArrowLeft,
  RefreshCw,
  Search,
  Sparkles,
  UtensilsCrossed,
  X,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  CATEGORY_LABELS,
  FOOD_CATEGORY_TABS,
} from "@/features/foods/categories";
import { filterAndRankFoods } from "@/features/foods/filter";
import type { FoodCategory, FoodItemDto } from "@/features/foods/types";

const REMOTE_SEARCH_DEBOUNCE_MS = 450;

interface FoodExplorerProps {
  initialFoods: FoodItemDto[];
  /**
   * When false (default in MVP where all 40 dishes are preloaded from the
   * Next.js `"use cache"` catalog), search and category filters run locally
   * in memory with 0 server requests. When enabled for larger catalogs later,
   * remote queries wait 450ms after typing stops before hitting `/api/foods`.
   */
  enableRemoteSearch?: boolean;
}

interface ExplorerState {
  query: string;
  category: FoodCategory | "all";
  remoteFoods: FoodItemDto[];
  isLoading: boolean;
  error: string | null;
}

export function FoodExplorer({
  initialFoods,
  enableRemoteSearch = false,
}: FoodExplorerProps) {
  const [state, setState] = useState<ExplorerState>({
    query: "",
    category: "all",
    remoteFoods: initialFoods,
    isLoading: false,
    error: null,
  });

  const isFirstRender = useRef(true);
  const [retryTick, setRetryTick] = useState(0);

  // Instant Zero-AI local filtering over preloaded cached catalog (0 server calls)
  const localFilteredFoods = useMemo(
    () =>
      filterAndRankFoods(initialFoods, {
        q: state.query,
        category: state.category,
      }),
    [initialFoods, state.query, state.category],
  );

  useEffect(() => {
    if (!enableRemoteSearch) {
      return;
    }

    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setState((prev) => ({ ...prev, isLoading: true, error: null }));

      try {
        const params = new URLSearchParams();
        if (state.query.trim()) {
          params.set("q", state.query.trim());
        }
        if (state.category !== "all") {
          params.set("category", state.category);
        }

        const qs = params.toString();
        const response = await fetch(`/api/foods${qs ? `?${qs}` : ""}`, {
          signal: controller.signal,
          cache: "no-store",
        });

        if (!response.ok) {
          throw new Error("REQUEST_FAILED");
        }

        const data = (await response.json()) as { foods?: FoodItemDto[] };
        setState((prev) => ({
          ...prev,
          remoteFoods: data.foods ?? [],
          isLoading: false,
          error: null,
        }));
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") {
          return;
        }
        setState((prev) => ({
          ...prev,
          isLoading: false,
          error:
            "تعذّر تحميل قائمة الأكلات حالياً. تأكد من الاتصال وحاول مرة أخرى.",
        }));
      }
    }, REMOTE_SEARCH_DEBOUNCE_MS);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [enableRemoteSearch, state.query, state.category, retryTick]);

  function handleResetFilters() {
    setState((prev) => ({
      ...prev,
      query: "",
      category: "all",
      error: null,
    }));
  }

  const displayedFoods = enableRemoteSearch
    ? state.remoteFoods
    : localFilteredFoods;

  const hasActiveFilter =
    state.query.trim().length > 0 || state.category !== "all";

  return (
    <section aria-label="البحث في الأكلات الشامية" className="space-y-5">
      {/* Large senior-friendly search input (supports Android Gboard voice dictation natively) */}
      <div className="space-y-3">
        <label htmlFor="food-search-input" className="sr-only">
          ابحث عن اسم الأكلة الشامية
        </label>
        <div className="relative">
          <Search
            className="pointer-events-none absolute inset-y-0 start-4 my-auto h-5 w-5 text-brand"
            aria-hidden="true"
          />
          <input
            id="food-search-input"
            type="search"
            lang="ar"
            inputMode="search"
            autoComplete="off"
            value={state.query}
            onChange={(e) =>
              setState((prev) => ({ ...prev, query: e.target.value }))
            }
            placeholder="شو حابة تاكلي؟ (ملوخية، مجدرة، لبنة، فتوش...)"
            className="min-h-[56px] w-full rounded-2xl border border-border-subtle bg-surface pe-12 ps-12 text-base font-medium text-ink shadow-[0_10px_26px_-20px_rgba(29,91,140,0.3)] placeholder:text-ink-muted/75 focus-visible:border-brand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
          />
          {state.query ? (
            <button
              type="button"
              onClick={() => setState((prev) => ({ ...prev, query: "" }))}
              aria-label="مسح نص البحث"
              className="absolute inset-y-0 end-1.5 my-auto flex h-11 w-11 items-center justify-center rounded-xl text-ink-muted transition-colors hover:bg-canvas hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          ) : null}
        </div>

        {/* Large tactile category buttons */}
        <div
          role="group"
          aria-label="تصنيفات الأكلات"
          className="flex flex-wrap gap-2"
        >
          {FOOD_CATEGORY_TABS.map((tab) => {
            const active = state.category === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() =>
                  setState((prev) => ({ ...prev, category: tab.id }))
                }
                aria-pressed={active}
                className={`min-h-[46px] rounded-xl border px-4 text-sm font-bold transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand ${
                  active
                    ? "border-brand bg-brand text-brand-foreground shadow-xs"
                    : "border-border-subtle bg-surface text-ink hover:border-brand/45 hover:bg-sunlit/60"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Results header */}
      <div className="flex items-center justify-between px-1 text-sm text-ink-muted">
        <p className="font-semibold">
          {state.isLoading
            ? "جاري البحث..."
            : `الأكلات المتوفرة (${displayedFoods.length})`}
        </p>
        {hasActiveFilter ? (
          <button
            type="button"
            onClick={handleResetFilters}
            className="text-xs font-bold text-brand underline underline-offset-4 hover:text-brand-hover"
          >
            عرض الكل
          </button>
        ) : null}
      </div>

      {/* Error State */}
      {state.error ? (
        <div
          role="alert"
          className="space-y-3 rounded-2xl border border-avoid-border bg-avoid-bg p-5 text-avoid-ink"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle
              className="mt-0.5 h-5 w-5 shrink-0"
              aria-hidden="true"
            />
            <p className="text-base font-semibold">{state.error}</p>
          </div>
          <button
            type="button"
            onClick={() => setRetryTick((prev) => prev + 1)}
            className="inline-flex min-h-[46px] items-center gap-2 rounded-xl bg-surface px-4 text-sm font-bold text-ink shadow-xs hover:bg-canvas focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            <span>إعادة المحاولة</span>
          </button>
        </div>
      ) : null}

      {/* Loading Skeleton State (5 rows) */}
      {state.isLoading ? (
        <div
          aria-busy="true"
          aria-label="جاري تحميل قائمة الأكلات"
          className="space-y-3"
        >
          {[0, 1, 2, 3, 4].map((idx) => (
            <div
              key={idx}
              className="h-[88px] w-full animate-pulse rounded-2xl border border-border-subtle bg-surface"
            />
          ))}
        </div>
      ) : null}

      {/* Empty State */}
      {!state.isLoading && !state.error && displayedFoods.length === 0 ? (
        <div className="rounded-3xl border border-border-subtle bg-surface px-6 py-10 text-center">
          <span className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-sunlit text-brand">
            <UtensilsCrossed className="h-6 w-6" aria-hidden="true" />
          </span>
          <p className="mt-3 text-lg font-bold text-ink">
            ما لقينا هالأكلة حالياً
          </p>
          <p className="mt-1 text-sm leading-relaxed text-ink-muted">
            جرّبي كتابة اسم أبسط (مثل «عدس» أو «جبنة» أو «دجاج»)، أو تصفّحي
            الأكلات حسب الوجبة.
          </p>
          {hasActiveFilter ? (
            <button
              type="button"
              onClick={handleResetFilters}
              className="mt-5 inline-flex min-h-[48px] items-center justify-center rounded-xl bg-brand px-6 text-sm font-bold text-brand-foreground transition-colors hover:bg-brand-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
            >
              عرض كل الأكلات الشامية
            </button>
          ) : null}
        </div>
      ) : null}

      {/* Success Food List */}
      {!state.isLoading && !state.error && displayedFoods.length > 0 ? (
        <ul className="space-y-3">
          {displayedFoods.map((food) => (
            <li key={food.id}>
              <Link
                href={`/foods/${food.slug}`}
                className="group flex items-center justify-between gap-4 rounded-2xl border border-border-subtle bg-surface p-4 shadow-[0_8px_22px_-18px_rgba(29,91,140,0.22)] transition-all hover:border-brand/45 hover:bg-sunlit/25 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
              >
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-lg font-bold text-ink group-hover:text-brand">
                      {food.nameAr}
                    </h2>
                    <span className="rounded-full bg-sunlit px-2.5 py-0.5 text-xs font-semibold text-brand">
                      {CATEGORY_LABELS[food.category]}
                    </span>
                  </div>

                  {food.defaultPortion ? (
                    <p className="text-sm font-medium text-ink-muted">
                      الحصة المعتادة:{" "}
                      <span className="font-bold text-ink">
                        {food.defaultPortion.labelAr}
                      </span>{" "}
                      <span className="text-xs tabular-nums">
                        ({food.defaultPortion.grams}غ)
                      </span>
                    </p>
                  ) : null}

                  {food.swapTipAr ? (
                    <p className="line-clamp-1 flex items-center gap-1.5 text-xs text-ink-muted">
                      <Sparkles
                        className="h-3.5 w-3.5 shrink-0 text-sunlit-gold"
                        aria-hidden="true"
                      />
                      <span className="truncate">{food.swapTipAr}</span>
                    </p>
                  ) : null}
                </div>

                <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-canvas text-ink-muted transition-all group-hover:bg-brand group-hover:text-brand-foreground">
                  <ArrowLeft className="h-5 w-5" aria-hidden="true" />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}
