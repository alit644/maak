import { describe, expect, it } from "vitest";
import { LEVANTINE_FOODS_SEED } from "@/db/seed/levantine-foods-data";
import { filterAndRankFoods } from "@/features/foods/filter";
import type { FoodItemDto } from "@/features/foods/types";
import {
  matchesArabicQuery,
  normalizeArabic,
} from "@/lib/arabic-normalizer";

describe("F3 Unit — Arabic text normalizer (Zero-AI search)", () => {
  it("normalizes Taa Marbuta, Alef variants, Alef Maksura, diacritics, and tatweel", () => {
    expect(normalizeArabic("ملوخية")).toBe(normalizeArabic("ملوخيه"));
    expect(normalizeArabic("مُـلُـوخِـيَّـة")).toBe("ملوخيه");
    expect(normalizeArabic("إفطار")).toBe(normalizeArabic("افطار"));
    expect(normalizeArabic("آذار")).toBe(normalizeArabic("اذار"));
    expect(normalizeArabic("مقلى")).toBe(normalizeArabic("مقلي"));
  });

  it("unifies standalone أرز / ارز / رز spellings", () => {
    expect(normalizeArabic("أرز")).toBe("رز");
    expect(normalizeArabic("ارز بالشعيرية")).toBe(
      normalizeArabic("رز بالشعيرية"),
    );
  });

  it("converts Arabic-Indic numerals and matches multi-token queries across aliases", () => {
    expect(normalizeArabic("٣ ملاعق")).toBe("3 ملاعق");

    expect(
      matchesArabicQuery(
        ["ملوخية بالدجاج مع رز", "ملوخيه دجاج ارز"],
        "ملوخيه ارز",
      ),
    ).toBe(true);

    expect(
      matchesArabicQuery(
        ["فتوش", "سلطة خس خيار بندورة طماطم"],
        "طماطم",
      ),
    ).toBe(true);

    expect(
      matchesArabicQuery(["فتوش", "سلطة خس خيار"], "سمك"),
    ).toBe(false);
  });
});

describe("F3 Unit — 40 Levantine dishes seed integrity & medical guardrails", () => {
  it("contains 40 unique Levantine dishes covering all 6 meal categories", () => {
    expect(LEVANTINE_FOODS_SEED).toHaveLength(40);

    const slugs = new Set(LEVANTINE_FOODS_SEED.map((f) => f.slug));
    expect(slugs.size).toBe(40);

    for (const item of LEVANTINE_FOODS_SEED) {
      expect(item.slug).toMatch(/^[a-z0-9-]+$/);
      expect(item.nameAr.trim().length).toBeGreaterThanOrEqual(2);
      expect(item.dataSource.trim().length).toBeGreaterThan(5);
      expect(item.swapTipAr.trim().length).toBeGreaterThan(10);
    }

    const categories = new Set(LEVANTINE_FOODS_SEED.map((f) => f.category));
    expect(categories).toEqual(
      new Set(["breakfast", "lunch", "dinner", "side", "snack", "drink"]),
    );
  });

  it("ensures non-negative nutrients, 2-3 household portions, and exactly one default portion per dish", () => {
    for (const food of LEVANTINE_FOODS_SEED) {
      expect(food.portions.length).toBeGreaterThanOrEqual(2);
      expect(food.portions.length).toBeLessThanOrEqual(3);

      const defaults = food.portions.filter((p) => p.isDefault);
      expect(defaults).toHaveLength(1);

      for (const portion of food.portions) {
        expect(portion.labelAr.trim().length).toBeGreaterThan(1);
        expect(portion.grams).toBeGreaterThan(0);
        expect(portion.carbsG).toBeGreaterThanOrEqual(0);
        expect(portion.sodiumMg).toBeGreaterThanOrEqual(0);
        expect(portion.potassiumMg).toBeGreaterThanOrEqual(0);
        expect(portion.phosphorusMg).toBeGreaterThanOrEqual(0);
        expect(portion.proteinG).toBeGreaterThanOrEqual(0);
        expect(portion.calories).toBeGreaterThanOrEqual(0);
      }
    }
  });

  it("never suggests insulin or medication dosage changes in swapTipAr", () => {
    const forbiddenDosePattern = /جرع[ةه]|وحد[ةه]\s*انسولين|وحدات\s*إنسولين|عدّل\s*الدواء/;
    for (const food of LEVANTINE_FOODS_SEED) {
      expect(food.swapTipAr).not.toMatch(forbiddenDosePattern);
    }
  });
});

describe("F3 Unit — filterAndRankFoods pure catalog filter", () => {
  const sampleCatalog: FoodItemDto[] = LEVANTINE_FOODS_SEED.map(
    (item, index) => {
      const portions = item.portions.map((p, pIdx) => ({
        id: `p-${index}-${pIdx}`,
        ...p,
      }));
      return {
        id: `f-${index}`,
        slug: item.slug,
        nameAr: item.nameAr,
        aliasesAr: item.aliasesAr,
        category: item.category,
        dataSource: item.dataSource,
        verifiedByDietitian: false,
        swapTipAr: item.swapTipAr,
        defaultPortion: portions.find((p) => p.isDefault) ?? portions[0] ?? null,
        portions,
      };
    },
  );

  it("filters by category and ranks direct name matches above alias matches", () => {
    const breakfasts = filterAndRankFoods(sampleCatalog, {
      category: "breakfast",
    });
    expect(breakfasts).toHaveLength(9);
    expect(breakfasts.every((f) => f.category === "breakfast")).toBe(true);

    const yabraq = filterAndRankFoods(sampleCatalog, { q: "دوالي" });
    expect(yabraq.some((f) => f.slug === "stuffed-grape-leaves-yabraq")).toBe(
      true,
    );

    const hummus = filterAndRankFoods(sampleCatalog, { q: "حمص" });
    expect(hummus[0]?.nameAr).toContain("حمص");
  });
});
