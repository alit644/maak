import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { getDb } from "@/db";
import { getSessionContext } from "@/features/auth/session";
import { ProfileEditor } from "@/features/patient-profile/components/profile-editor";
import { getPatientProfileByPatientId } from "@/features/patient-profile/service";

export const metadata: Metadata = {
  title: "الملف الصحي والحدود",
};

function ProfileSkeleton() {
  return (
    <div className="space-y-6">
      <div className="h-24 w-full animate-pulse rounded-3xl bg-surface" />
      <div className="h-72 w-full animate-pulse rounded-3xl bg-surface" />
      <div className="h-64 w-full animate-pulse rounded-3xl bg-surface" />
    </div>
  );
}

async function ProfileContent() {
  await connection();
  const session = await getSessionContext();

  if (!session) {
    redirect("/login");
  }
  if (session.actorRole !== "caregiver") {
    redirect("/");
  }

  const profile = await getPatientProfileByPatientId(
    getDb(),
    session.patientId,
  );

  if (!profile) {
    return (
      <div
        role="alert"
        className="rounded-2xl border border-avoid-border bg-avoid-bg p-5 text-sm text-avoid-ink"
      >
        لم يتم العثور على الملف الصحي المرتبط بهذا الحساب.
      </div>
    );
  }

  return <ProfileEditor initialProfile={profile} />;
}

export default function CaregiverProfilePage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-ink">الملف الصحي والحدود</h1>
        <p className="mt-1 text-sm text-ink-muted">
          ضبط الأمراض النشطة ونسبة عمل الكلى والحدود اليومية التي يبني عليها
          «معك» تقييم كل أكلة.
        </p>
      </div>

      <Suspense fallback={<ProfileSkeleton />}>
        <ProfileContent />
      </Suspense>
    </div>
  );
}
