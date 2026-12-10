import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense, type ReactNode } from "react";
import { CaregiverNav } from "@/components/layout/caregiver-nav";
import { getSessionContext } from "@/features/auth/session";

function CaregiverLayoutSkeleton() {
  return (
    <div className="min-h-[calc(100dvh-56px)] bg-canvas">
      <div className="h-[108px] border-b border-border-subtle bg-surface" />
      <div className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-6">
        <div className="h-8 w-52 animate-pulse rounded-lg bg-border-subtle/70" />
        <div className="h-48 w-full animate-pulse rounded-2xl bg-surface" />
      </div>
    </div>
  );
}

async function CaregiverGuardShell({ children }: { children: ReactNode }) {
  await connection();
  const session = await getSessionContext();

  if (!session) {
    redirect("/login");
  }

  // Strictly block patient device sessions from caregiver routes.
  if (session.actorRole !== "caregiver") {
    redirect("/");
  }

  return (
    <div className="min-h-[calc(100dvh-56px)] bg-canvas">
      <CaregiverNav
        caregiverName={session.userName}
        patientDisplayName={session.patientDisplayName}
      />
      <main className="mx-auto w-full max-w-5xl px-4 py-7 sm:px-6">
        {children}
      </main>
    </div>
  );
}

export default function CaregiverLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<CaregiverLayoutSkeleton />}>
      <CaregiverGuardShell>{children}</CaregiverGuardShell>
    </Suspense>
  );
}
