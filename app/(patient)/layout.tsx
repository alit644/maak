import { Settings2 } from "lucide-react";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense, type ReactNode } from "react";
import { PatientBottomNav } from "@/components/layout/patient-bottom-nav";
import { getSessionContext } from "@/features/auth/session";

function PatientShellSkeleton() {
  return (
    <div className="min-h-[calc(100dvh-56px)] bg-canvas">
      <div className="h-56 w-full animate-pulse bg-sunlit/50" />
      <div className="mx-auto max-w-xl space-y-4 px-4 py-6">
        <div className="h-36 w-full animate-pulse rounded-3xl bg-surface" />
        <div className="grid grid-cols-3 gap-3">
          <div className="h-28 animate-pulse rounded-2xl bg-surface" />
          <div className="h-28 animate-pulse rounded-2xl bg-surface" />
          <div className="h-28 animate-pulse rounded-2xl bg-surface" />
        </div>
      </div>
    </div>
  );
}

async function PatientSessionShell({ children }: { children: ReactNode }) {
  await connection();
  const session = await getSessionContext();

  if (!session) {
    return <div className="min-h-[calc(100dvh-56px)]">{children}</div>;
  }

  return (
    <div className="relative min-h-[calc(100dvh-56px)] bg-canvas pb-28 text-[17px]">
      {/* Discreet floating pill ONLY when caregiver previews the patient screen — zero navbar clutter for mother */}
      {session.actorRole === "caregiver" ? (
        <div className="pointer-events-none fixed end-4 top-3 z-40 print:hidden">
          <Link
            href="/caregiver/profile"
            className="pointer-events-auto inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-ink/12 bg-surface/90 px-3.5 text-xs font-bold text-brand shadow-sm backdrop-blur-md transition-colors hover:bg-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
          >
            <Settings2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>لوحة المرافق</span>
          </Link>
        </div>
      ) : null}

      <main className="w-full">{children}</main>

      <PatientBottomNav />
    </div>
  );
}

export default function PatientLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<PatientShellSkeleton />}>
      <PatientSessionShell>{children}</PatientSessionShell>
    </Suspense>
  );
}
