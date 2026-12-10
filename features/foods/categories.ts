import type { FoodCategory } from "@/features/foods/types";

export interface CategoryMeta {
  id: FoodCategory | "all";
  label: string;
}

export const FOOD_CATEGORY_TABS: CategoryMeta[] = [
  { id: "all", label: "الكل" },
  { id: "breakfast", label: "فطور" },
  { id: "lunch", label: "غداء" },
  { id: "dinner", label: "عشاء" },
  { id: "side", label: "مقبلات وخبز" },
  { id: "snack", label: "فواكه وسناك" },
  { id: "drink", label: "مشروبات" },
];

export const CATEGORY_LABELS: Record<FoodCategory, string> = {
  breakfast: "فطور",
  lunch: "غداء",
  dinner: "عشاء",
  side: "مقبلات وخبز",
  snack: "فواكه وسناك",
  drink: "مشروبات",
};
