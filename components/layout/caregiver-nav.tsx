"use client";

import {
  ClipboardList,
  ExternalLink,
  FileText,
  Loader2,
  LogOut,
  Smartphone,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { authClient } from "@/features/auth/auth-client";

interface CaregiverNavProps {
  caregiverName: string;
  patientDisplayName: string;
}

const CAREGIVER_LINKS = [
  { href: "/caregiver/profile", label: "الملف الصحي", icon: ClipboardList },
  { href: "/caregiver/devices", label: "أجهزة المريضة", icon: Smartphone },
  { href: "/caregiver/report", label: "تقرير الطبيب", icon: FileText },
] as const;

export function CaregiverNav({
  caregiverName,
  patientDisplayName,
}: CaregiverNavProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [isSigningOut, setIsSigningOut] = useState(false);

  async function handleSignOut() {
    setIsSigningOut(true);
    try {
      await authClient.signOut();
    } finally {
      router.replace("/login");
      router.refresh();
    }
  }

  return (
    <header className="sticky top-0 z-30 border-b border-border-subtle bg-surface/95 backdrop-blur-xs print:hidden">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-3">
          <Link
            href="/caregiver/devices"
            className="flex items-center gap-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
          >
            <Image
              src="/logo.svg"
              alt="شعار معك"
              width={36}
              height={36}
              className="h-9 w-9 rounded-xl shadow-xs"
              priority
            />
            <span className="text-lg font-bold text-ink">معك</span>
          </Link>

          <span className="hidden h-5 w-px bg-border-subtle sm:inline-block" />

          <div className="flex items-center gap-2 text-xs sm:text-sm">
            <span className="rounded-full bg-sunlit px-2.5 py-1 font-semibold text-brand">
              ملف {patientDisplayName}
            </span>
            <span className="hidden text-ink-muted md:inline">
              المرافق: {caregiverName}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Link
            href="/"
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-border-subtle bg-canvas/70 px-3 text-xs font-semibold text-ink transition-colors hover:border-brand hover:text-brand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand sm:text-sm"
          >
            <ExternalLink className="h-4 w-4" aria-hidden="true" />
            <span>واجهة المريضة</span>
          </Link>

          <button
            type="button"
            onClick={handleSignOut}
            disabled={isSigningOut}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-border-subtle px-3 text-xs font-semibold text-ink-muted transition-colors hover:border-avoid-border hover:bg-avoid-bg hover:text-avoid-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:opacity-60 sm:text-sm"
          >
            {isSigningOut ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <LogOut className="h-4 w-4" aria-hidden="true" />
            )}
            <span>خروج</span>
          </button>
        </div>
      </div>

      <nav
        aria-label="التنقل في لوحة المرافق"
        className="mx-auto flex max-w-5xl gap-1 overflow-x-auto border-t border-border-subtle/70 px-4 sm:px-6"
      >
        {CAREGIVER_LINKS.map((item) => {
          const Icon = item.icon;
          const isActive =
            pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={isActive ? "page" : undefined}
              className={`inline-flex min-h-[48px] shrink-0 items-center gap-2 border-b-2 px-3.5 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-brand ${
                isActive
                  ? "border-brand text-brand"
                  : "border-transparent text-ink-muted hover:text-ink"
              }`}
            >
              <Icon className="h-4 w-4" aria-hidden="true" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>
    </header>
  );
}
