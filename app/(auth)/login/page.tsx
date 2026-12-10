import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { AuthShell } from "@/features/auth/components/auth-shell";
import { LoginForm } from "@/features/auth/components/login-form";
import { getSessionContext } from "@/features/auth/session";

export const metadata: Metadata = {
  title: "دخول المرافق",
};

async function RedirectIfCaregiverSignedIn() {
  await connection();
  const session = await getSessionContext();
  if (session?.actorRole === "caregiver") {
    redirect("/caregiver/profile");
  }
  return null;
}

export default function LoginPage() {
  return (
    <>
      <Suspense fallback={null}>
        <RedirectIfCaregiverSignedIn />
      </Suspense>
      <AuthShell
        mode="login"
        heading="دخول المرافق"
        lead="لإدارة الملف الصحي والحدود اليومية، وتوليد رابط الدخول السريع لهاتف المريضة، واستخراج تقرير زيارة الطبيب."
      >
        <LoginForm />
      </AuthShell>
    </>
  );
}
