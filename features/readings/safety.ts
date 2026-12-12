import type { ReadingSafetyGuidance } from "@/features/readings/types";

export interface ReadingSafetyThresholds {
  glucoseLowMgDl: number;
  glucoseHighMgDl: number;
}

export const DEFAULT_READING_THRESHOLDS: ReadingSafetyThresholds = {
  glucoseLowMgDl: 70,
  glucoseHighMgDl: 250,
};

export type ReadingSafetyInput =
  | {
      readingType: "glucose";
      glucoseMgDl: number;
    }
  | {
      readingType: "blood_pressure";
      systolicMmhg: number;
      diastolicMmhg: number;
    };

/**
 * Pure deterministic safety evaluator for home glucose & blood pressure readings.
 * Non-negotiable medical guardrail: NEVER suggests, calculates, or modifies
 * insulin or any medication doses.
 */
export function evaluateReadingSafety(
  input: ReadingSafetyInput,
  thresholds: ReadingSafetyThresholds = DEFAULT_READING_THRESHOLDS,
): ReadingSafetyGuidance {
  if (input.readingType === "glucose") {
    const value = input.glucoseMgDl;

    if (value < thresholds.glucoseLowMgDl) {
      return {
        alertLevel: "critical_low",
        isCritical: true,
        titleAr: "تنبيه هبوط سكر فوري",
        messageAr: `قراءة السكر (${value} mg/dL) منخفضة. تعاملي فوراً مع الهبوط وفق خطة طبيبك، وأعيدي القياس بعد 15 دقيقة وتواصلي مع الطبيب أو المرافق عند استمرار الأعراض.`,
      };
    }

    if (value >= thresholds.glucoseHighMgDl) {
      return {
        alertLevel: "critical_high",
        isCritical: true,
        titleAr: "تنبيه ارتفاع سكر خطر",
        messageAr: `قراءة السكر (${value} mg/dL) مرتفعة جداً. راقبي أي أعراض طارئة (مثل الغثيان أو الدوخة أو ضيق التنفس) وتواصلي مع الطبيب أو الطوارئ فوراً دون تعديل خطة العلاج بنفسك.`,
      };
    }

    if (value >= 180) {
      return {
        alertLevel: "warning",
        isCritical: false,
        titleAr: "سكر مرتفع نسبياً",
        messageAr: `القراءة (${value} mg/dL) أعلى من المعدل المريح؛ احرصي على شرب الماء حسب توجيه طبيب الكلى وشاركي القراءة في زيارتك القادمة.`,
      };
    }

    return {
      alertLevel: "normal",
      isCritical: false,
      titleAr: "قراءة ضمن النطاق المريح",
      messageAr: `قراءة السكر (${value} mg/dL) مستقرة حالياً — تم حفظها في سجل اليوم.`,
    };
  }

  // Blood pressure evaluation
  const { systolicMmhg, diastolicMmhg } = input;

  if (systolicMmhg >= 180 || diastolicMmhg >= 120) {
    return {
      alertLevel: "critical_high",
      isCritical: true,
      titleAr: "تنبيه ارتفاع ضغط خطر",
      messageAr: `قراءة الضغط (${systolicMmhg}/${diastolicMmhg} mmHg) مرتفعة جداً. ارتاحي فوراً وتواصلي مع الطبيب أو الطوارئ خاصة عند وجود صداع شديد أو ألم في الصدر أو ضيق نفس.`,
    };
  }

  if (systolicMmhg >= 140 || diastolicMmhg >= 90) {
    return {
      alertLevel: "warning",
      isCritical: false,
      titleAr: "ضغط مرتفع نسبياً",
      messageAr: `القراءة (${systolicMmhg}/${diastolicMmhg} mmHg) أعلى من المعتاد؛ ارتاحي لبضع دقائق وتجنّبي الأطعمة المالحة وتابعي القراءات مع الطبيب.`,
    };
  }

  if (systolicMmhg < 90 || diastolicMmhg < 60) {
    return {
      alertLevel: "warning",
      isCritical: false,
      titleAr: "ضغط منخفض نسبياً",
      messageAr: `القراءة (${systolicMmhg}/${diastolicMmhg} mmHg) منخفضة قليلاً؛ اجلسي وارتاحي وتواصلي مع الطبيب إذا شعرتِ بدوخة أو تعب.`,
    };
  }

  return {
    alertLevel: "normal",
    isCritical: false,
    titleAr: "قراءة ضغط مستقرة",
    messageAr: `قراءة الضغط (${systolicMmhg}/${diastolicMmhg} mmHg) ضمن النطاق المريح — تم حفظها في سجل اليوم.`,
  };
}
