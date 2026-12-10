import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { AuthShell } from "@/features/auth/components/auth-shell";
import { RegisterForm } from "@/features/auth/components/register-form";
import { getSessionContext } from "@/features/auth/session";

export const metadata: Metadata = {
  title: "إنشاء حساب مرافق",
};

async function RedirectIfCaregiverSignedIn() {
  await connection();
  const session = await getSessionContext();
  if (session?.actorRole === "caregiver") {
    redirect("/caregiver/profile");
  }
  return null;
}

export default function RegisterPage() {
  return (
    <>
      <Suspense fallback={null}>
        <RedirectIfCaregiverSignedIn />
      </Suspense>
      <AuthShell
        mode="register"
        heading="تجهيز حساب العائلة"
        lead="أنشئ حساب المرافق مرة واحدة، وسنجهّز ملف المريضة بحدود مرجعية آمنة يمكنك تعديلها لاحقاً حسب توجيه الطبيب."
      >
        <RegisterForm />
      </AuthShell>
    </>
  );
}
