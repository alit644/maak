import { z } from "zod";
import { MEAL_TYPES } from "@/features/meal-logs/types";
import { evaluateFoodItemSchema } from "@/features/rules-engine/schemas";

export const createMealLogSchema = z.object({
  mealType: z.enum(MEAL_TYPES).optional(),
  items: z
    .array(evaluateFoodItemSchema)
    .min(1, "يرجى اختيار أكلة واحدة على الأقل لتسجيل الوجبة.")
    .max(10, "الحد الأقصى لتسجيل الوجبة الواحدة هو 10 أصناف."),
  loggedAt: z.string().datetime("تاريخ الوجبة غير صالح.").optional(),
  notes: z.string().trim().max(300, "الملاحظة طويلة جداً.").optional(),
});

export const mealLogIdParamSchema = z.object({
  id: z.string().uuid("معرّف الوجبة غير صالح."),
});

export type CreateMealLogInput = z.infer<typeof createMealLogSchema>;
