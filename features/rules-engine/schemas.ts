import { z } from "zod";

export const evaluateFoodItemSchema = z.object({
  foodId: z.string().uuid("معرّف الأكلة غير صالح."),
  portionId: z.string().uuid("معرّف الحصة غير صالح."),
  quantity: z.coerce
    .number()
    .positive("الكمية يجب أن تكون أكبر من صفر.")
    .max(10, "الكمية كبيرة جداً للتقييم.")
    .optional()
    .default(1),
});

export const evaluateFoodsRequestSchema = z.object({
  items: z
    .array(evaluateFoodItemSchema)
    .min(1, "يرجى اختيار أكلة واحدة على الأقل للتقييم.")
    .max(10, "الحد الأقصى للتقييم في المرة الواحدة هو 10 أصناف."),
});

export type EvaluateFoodsRequestInput = z.infer<
  typeof evaluateFoodsRequestSchema
>;
