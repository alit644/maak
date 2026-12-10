import { z } from "zod";

export const DIALYSIS_OUT_OF_SCOPE_MESSAGE =
  "قواعد مرضى غسيل الكلى خارج نطاق النسخة الأولى من «معك» لاختلاف احتياجات البروتين والسوائل؛ يرجى المتابعة المباشرة مع طبيب الكلى.";

export const diabetesTreatmentSchema = z.enum([
  "insulin",
  "oral",
  "both",
  "diet_only",
]);

export const ckdStageSchema = z.enum(["none", "stage_3a", "stage_3b", "stage_4"]);

export const limitSourceSchema = z.enum(["reference_default", "doctor_custom"]);

export const patientLimitsSchema = z
  .object({
    dailyCarbsG: z
      .number()
      .int("يرجى إدخال رقم صحيح للنشويات اليومية.")
      .min(
        60,
        "لا يُسمح بخفض حد النشويات اليومي عن 60غ تفادياً لخطر هبوط السكر.",
      )
      .max(500, "حد النشويات اليومي يجب ألا يتجاوز 500غ."),
    mealCarbsG: z
      .number()
      .int("يرجى إدخال رقم صحيح لنشويات الوجبة.")
      .min(15, "حد النشويات للوجبة يجب أن يكون 15غ على الأقل.")
      .max(200, "حد النشويات للوجبة يجب ألا يتجاوز 200غ."),
    dailySodiumMg: z
      .number()
      .int("يرجى إدخال رقم صحيح للصوديوم اليومي.")
      .min(500, "حد الصوديوم اليومي يجب أن يكون 500 ملغ على الأقل.")
      .max(5000, "حد الصوديوم اليومي يجب ألا يتجاوز 5000 ملغ."),
    dailyPotassiumMg: z
      .number()
      .int("يرجى إدخال رقم صحيح للبوتاسيوم اليومي.")
      .min(800, "حد البوتاسيوم اليومي يجب أن يكون 800 ملغ على الأقل.")
      .max(6000, "حد البوتاسيوم اليومي يجب ألا يتجاوز 6000 ملغ."),
    dailyPhosphorusMg: z
      .number()
      .int("يرجى إدخال رقم صحيح للفوسفور اليومي.")
      .min(400, "حد الفوسفور اليومي يجب أن يكون 400 ملغ على الأقل.")
      .max(3000, "حد الفوسفور اليومي يجب ألا يتجاوز 3000 ملغ."),
    dailyProteinG: z
      .number()
      .int("يرجى إدخال رقم صحيح للبروتين اليومي.")
      .min(25, "حد البروتين اليومي يجب أن يكون 25غ على الأقل.")
      .max(200, "حد البروتين اليومي يجب ألا يتجاوز 200غ."),
    glucoseLowMgDl: z
      .number()
      .int("يرجى إدخال رقم صحيح لحد هبوط السكر.")
      .min(50, "حد تنبيه هبوط السكر يجب أن يكون بين 50 و110 mg/dL.")
      .max(110, "حد تنبيه هبوط السكر يجب أن يكون بين 50 و110 mg/dL."),
    glucoseHighMgDl: z
      .number()
      .int("يرجى إدخال رقم صحيح لحد ارتفاع السكر.")
      .min(160, "حد تنبيه ارتفاع السكر يجب أن يكون بين 160 و500 mg/dL.")
      .max(500, "حد تنبيه ارتفاع السكر يجب أن يكون بين 160 و500 mg/dL."),
    source: limitSourceSchema,
  })
  .refine((data) => data.mealCarbsG <= data.dailyCarbsG, {
    path: ["mealCarbsG"],
    message: "حد النشويات للوجبة الواحدة لا يمكن أن يتجاوز الحد اليومي.",
  })
  .refine((data) => data.glucoseHighMgDl > data.glucoseLowMgDl, {
    path: ["glucoseHighMgDl"],
    message: "حد تنبيه ارتفاع السكر يجب أن يكون أعلى من حد الهبوط.",
  });

export const updatePatientProfileSchema = z
  .object({
    displayName: z
      .string()
      .trim()
      .min(2, "يرجى إدخال اسم واضح للمريضة (حرفان على الأقل).")
      .max(80, "الاسم طويل جداً."),
    hasDiabetes: z.boolean(),
    diabetesTreatment: diabetesTreatmentSchema,
    hasHypertension: z.boolean(),
    hasCkd: z.boolean(),
    ckdStage: ckdStageSchema,
    ckdFunctionPercent: z
      .number()
      .int("نسبة عمل الكلى يجب أن تكون رقماً صحيحاً بين 1 و100.")
      .min(1, "نسبة عمل الكلى يجب أن تكون بين 1% و100%.")
      .max(100, "نسبة عمل الكلى يجب أن تكون بين 1% و100%.")
      .nullable(),
    isDialysis: z.literal(false, {
      error: DIALYSIS_OUT_OF_SCOPE_MESSAGE,
    }),
    limits: patientLimitsSchema,
  })
  .superRefine((data, ctx) => {
    if (data.hasCkd && data.ckdStage === "none") {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["ckdStage"],
        message: "يرجى اختيار مرحلة قصور الكلى (3a أو 3b أو 4).",
      });
    }
  });

export type UpdatePatientProfileInput = z.infer<
  typeof updatePatientProfileSchema
>;
