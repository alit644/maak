"use client";

import { CalendarCheck, HeartPulse, UtensilsCrossed } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

const PATIENT_TABS = [
  { href: "/", label: "شو آكل؟", icon: UtensilsCrossed },
  { href: "/readings", label: "قياساتي", icon: HeartPulse },
  { href: "/today", label: "يومي", icon: CalendarCheck },
] as const;

export function PatientBottomNav() {
  const pathname = usePathname();

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-40 px-3 pb-3 pt-2 print:hidden">
      <nav
        aria-label="التنقل الرئيسي للمريضة"
        className="pointer-events-auto mx-auto grid max-w-md grid-cols-3 gap-1.5 rounded-2xl border border-border-subtle/90 bg-surface/95 p-1.5 shadow-[0_14px_34px_-12px_rgba(26,36,31,0.22)] backdrop-blur-md"
      >
        {PATIENT_TABS.map((tab) => {
          const Icon = tab.icon;
          const isActive =
            tab.href === "/"
              ? pathname === "/" || pathname.startsWith("/foods")
              : pathname === tab.href || pathname.startsWith(`${tab.href}/`);

          return (
            <Link
              key={tab.href}
              href={tab.href}
              aria-current={isActive ? "page" : undefined}
              className={`flex min-h-[58px] flex-col items-center justify-center gap-1 rounded-xl px-2 py-1.5 text-sm font-bold transition-all duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand ${
                isActive
                  ? "bg-brand text-brand-foreground shadow-xs"
                  : "text-ink-muted hover:bg-sunlit/70 hover:text-ink"
              }`}
            >
              <Icon
                className="h-5 w-5"
                strokeWidth={isActive ? 2.4 : 2}
                aria-hidden="true"
              />
              <span>{tab.label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
