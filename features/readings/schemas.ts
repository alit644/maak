import { z } from "zod";
import { GLUCOSE_CONTEXTS } from "@/features/readings/types";

const baseReadingFields = {
  measuredAt: z.string().datetime("تاريخ القياس غير صالح.").optional(),
  notes: z.string().trim().max(300, "الملاحظة طويلة جداً.").optional(),
  relatedMealLogId: z
    .string()
    .uuid("معرّف الوجبة المرتبطة غير صالح.")
    .nullable()
    .optional(),
};

const glucoseReadingSchema = z.object({
  readingType: z.literal("glucose"),
  glucoseMgDl: z.coerce
    .number()
    .int("قراءة السكر يجب أن تكون رقماً صحيحاً.")
    .min(20, "قراءة السكر أقل من الحد المنطقي (20 mg/dL).")
    .max(900, "قراءة السكر أعلى من الحد المنطقي (900 mg/dL)."),
  glucoseContext: z.enum(GLUCOSE_CONTEXTS),
  ...baseReadingFields,
});

const bloodPressureReadingSchema = z
  .object({
    readingType: z.literal("blood_pressure"),
    systolicMmhg: z.coerce
      .number()
      .int("الضغط الانقباضي يجب أن يكون رقماً صحيحاً.")
      .min(50, "الضغط الانقباضي أقل من الحد المنطقي (50).")
      .max(260, "الضغط الانقباضي أعلى من الحد المنطقي (260)."),
    diastolicMmhg: z.coerce
      .number()
      .int("الضغط الانبساطي يجب أن يكون رقماً صحيحاً.")
      .min(30, "الضغط الانبساطي أقل من الحد المنطقي (30).")
      .max(160, "الضغط الانبساطي أعلى من الحد المنطقي (160)."),
    pulseBpm: z.coerce
      .number()
      .int("النبض يجب أن يكون رقماً صحيحاً.")
      .min(30, "النبض أقل من الحد المنطقي (30).")
      .max(220, "النبض أعلى من الحد المنطقي (220).")
      .nullable()
      .optional(),
    ...baseReadingFields,
  })
  .refine((data) => data.systolicMmhg > data.diastolicMmhg, {
    message: "الرقم العلوي للضغط يجب أن يكون أكبر من الرقم السفلي.",
    path: ["systolicMmhg"],
  });

export const createHealthReadingSchema = z.discriminatedUnion("readingType", [
  glucoseReadingSchema,
  bloodPressureReadingSchema,
]);

export const readingIdParamSchema = z.object({
  id: z.string().uuid("معرّف القراءة غير صالح."),
});

export type CreateHealthReadingInput = z.infer<
  typeof createHealthReadingSchema
>;
