import { Settings2 } from "lucide-react";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense, type ReactNode } from "react";
import { PatientBottomNav } from "@/components/layout/patient-bottom-nav";
import { getSessionContext } from "@/features/auth/session";

function PatientShellSkeleton() {
  return (
    <div className="min-h-[calc(100dvh-56px)] bg-canvas">
      <div className="mx-auto max-w-xl space-y-5 px-4 py-8">
        <div className="h-10 w-48 animate-pulse rounded-xl bg-surface" />
        <div className="h-44 w-full animate-pulse rounded-2xl bg-surface" />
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
    <div className="min-h-[calc(100dvh-56px)] bg-canvas pb-28">
      <header className="border-b border-border-subtle/80 bg-surface/90 px-4 py-3 backdrop-blur-md">
        <div className="mx-auto flex max-w-xl items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-brand text-sm font-bold text-brand-foreground shadow-xs">
              م
            </span>
            <div>
              <p className="text-sm font-bold leading-tight text-ink">معك</p>
              <p className="text-xs text-ink-muted">
                سفرة {session.patientDisplayName}
              </p>
            </div>
          </div>

          {session.actorRole === "caregiver" ? (
            <Link
              href="/caregiver/devices"
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-brand/20 bg-sunlit px-3 text-xs font-semibold text-brand transition-colors hover:bg-safe-bg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
            >
              <Settings2 className="h-4 w-4" aria-hidden="true" />
              <span>لوحة المرافق</span>
            </Link>
          ) : null}
        </div>
      </header>

      <main className="mx-auto w-full max-w-xl px-4 py-6 text-[17px]">
        {children}
      </main>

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
