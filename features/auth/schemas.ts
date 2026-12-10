import { z } from "zod";

export const loginCaregiverSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email("يرجى إدخال بريد إلكتروني صحيح."),
  password: z
    .string()
    .min(1, "يرجى إدخال كلمة المرور.")
    .max(128, "كلمة المرور طويلة جداً."),
});

export const registerCaregiverSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "يرجى إدخال اسم المرافق (حرفان على الأقل).")
    .max(80, "اسم المرافق طويل جداً."),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email("يرجى إدخال بريد إلكتروني صحيح."),
  password: z
    .string()
    .min(8, "كلمة المرور يجب أن تكون 8 أحرف على الأقل.")
    .max(128, "كلمة المرور طويلة جداً."),
  patientDisplayName: z
    .string()
    .trim()
    .min(2, "يرجى إدخال اسم المريض أو اللقب المحبّب (مثل: الوالدة).")
    .max(80, "اسم المريض طويل جداً."),
  disclaimerAccepted: z.literal(true, {
    error: "يجب الموافقة على إخلاء المسؤولية الطبي لإتمام إنشاء الحساب.",
  }),
});

export type LoginCaregiverInput = z.infer<typeof loginCaregiverSchema>;
export type RegisterCaregiverInput = z.infer<typeof registerCaregiverSchema>;

export const createPatientPassSchema = z.object({
  patientId: z.string().uuid("معرّف المريض غير صالح.").optional(),
  deviceLabel: z
    .string()
    .trim()
    .min(2, "يرجى كتابة اسم واضح للجهاز (مثل: هاتف الوالدة).")
    .max(80, "اسم الجهاز طويل جداً."),
});

export const redeemPatientPassSchema = z.object({
  pairingCode: z
    .string()
    .trim()
    .min(16, "رمز الربط غير صالح.")
    .max(128, "رمز الربط غير صالح."),
});

export const revokePatientPassSchema = z.object({
  sessionId: z.string().uuid("معرّف الجلسة غير صالح."),
});

export type CreatePatientPassInput = z.infer<typeof createPatientPassSchema>;
export type RedeemPatientPassInput = z.infer<typeof redeemPatientPassSchema>;
export type RevokePatientPassInput = z.infer<typeof revokePatientPassSchema>;

