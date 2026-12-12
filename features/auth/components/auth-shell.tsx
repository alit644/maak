import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { AuthDishPreview } from "@/features/auth/components/auth-dish-preview";

interface AuthShellProps {
  mode: "login" | "register";
  heading: string;
  lead: string;
  children: ReactNode;
}

function SunlitCourtyardBackdrop() {
  return (
    <svg
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 h-full w-full"
      preserveAspectRatio="xMidYMid slice"
      viewBox="0 0 600 800"
      fill="none"
    >
      {/* Warm morning sun disc */}
      <circle cx="96" cy="96" r="170" fill="#FBF2D8" opacity="0.85" />
      <circle cx="510" cy="690" r="210" fill="#DCEAF6" opacity="0.72" />

      {/* Subtle Levantine arched ceramic lattice lines */}
      <path
        d="M420 -20 C420 110, 520 180, 620 180"
        stroke="#1D5B8C"
        strokeOpacity="0.11"
        strokeWidth="1.5"
      />
      <path
        d="M360 -20 C360 155, 490 245, 620 245"
        stroke="#C86442"
        strokeOpacity="0.14"
        strokeWidth="1.5"
      />
      <path
        d="M-20 620 C110 620, 190 700, 190 820"
        stroke="#1D5B8C"
        strokeOpacity="0.11"
        strokeWidth="1.5"
      />

      {/* Minimal botanical leaf silhouette */}
      <path
        d="M522 108 C504 128, 488 158, 484 188 C514 176, 538 148, 548 118 C540 112, 531 108, 522 108 Z"
        fill="#1D5B8C"
        fillOpacity="0.09"
      />
      <path
        d="M472 138 C452 142, 434 156, 422 174 C446 178, 470 168, 484 150 C480 144, 476 140, 472 138 Z"
        fill="#E6B84C"
        fillOpacity="0.22"
      />
    </svg>
  );
}

export function AuthShell({ mode, heading, lead, children }: AuthShellProps) {
  return (
    <main className="min-h-[calc(100dvh-56px)] bg-canvas lg:grid lg:grid-cols-[minmax(360px,45%)_1fr]">
      {/* Sunlit Levantine Courtyard side — bright, warm, alive with a clickable dish preview */}
      <aside className="relative overflow-hidden border-b border-border-subtle bg-sunlit px-6 py-8 sm:px-10 lg:flex lg:flex-col lg:justify-between lg:border-b-0 lg:border-e lg:px-11 lg:py-10">
        <SunlitCourtyardBackdrop />

        <div className="relative z-10">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <Image
                src="/logo.svg"
                alt="شعار معك"
                width={36}
                height={36}
                className="h-9 w-9 rounded-xl shadow-xs"
                priority
              />
              <span className="text-xl font-bold tracking-tight text-ink">
                معك
              </span>
            </div>
            <span className="rounded-full border border-brand/20 bg-surface/80 px-3 py-1 text-xs font-semibold text-brand">
              حساب المرافق
            </span>
          </div>

          <h1 className="mt-7 text-2xl font-bold leading-snug text-ink sm:text-[1.75rem]">
            {heading}
          </h1>
          <p className="mt-2.5 max-w-md text-[15px] leading-relaxed text-ink-muted">
            {lead}
          </p>
        </div>

        {/* Interactive sunlit plate preview — shows the soul of Maak immediately */}
        <div className="relative z-10 mt-7 hidden lg:block">
          <AuthDishPreview />
        </div>

        <div className="relative z-10 mt-6 grid grid-cols-2 gap-3 border-t border-brand/12 pt-5 text-xs">
          <div className="rounded-xl bg-surface/75 px-3.5 py-2.5">
            <p className="font-bold text-brand">دور المرافق</p>
            <p className="mt-1 leading-relaxed text-ink-muted">
              الحدود اليومية، ربط الهاتف، وتقرير الطبيب.
            </p>
          </div>
          <div className="rounded-xl bg-sunlit-warm/90 px-3.5 py-2.5">
            <p className="font-bold text-caution-ink">هاتف المريضة</p>
            <p className="mt-1 leading-relaxed text-ink-muted">
              دخول فوري بضغطة واحدة من غير كلمة مرور.
            </p>
          </div>
        </div>
      </aside>

      {/* Clean bright workspace */}
      <section className="flex flex-col justify-center bg-surface px-6 py-8 sm:px-10 lg:px-16 lg:py-10">
        <div className="mx-auto w-full max-w-md">
          <nav
            aria-label="التبديل بين الدخول وإنشاء حساب"
            className="mb-7 inline-flex w-full rounded-xl border border-border-subtle bg-canvas/70 p-1"
          >
            <Link
              href="/login"
              aria-current={mode === "login" ? "page" : undefined}
              className={`flex min-h-[44px] flex-1 items-center justify-center rounded-lg px-4 text-sm font-semibold transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand ${
                mode === "login"
                  ? "bg-surface text-brand shadow-xs"
                  : "text-ink-muted hover:text-ink"
              }`}
            >
              تسجيل الدخول
            </Link>
            <Link
              href="/register"
              aria-current={mode === "register" ? "page" : undefined}
              className={`flex min-h-[44px] flex-1 items-center justify-center rounded-lg px-4 text-sm font-semibold transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand ${
                mode === "register"
                  ? "bg-surface text-brand shadow-xs"
                  : "text-ink-muted hover:text-ink"
              }`}
            >
              إنشاء حساب جديد
            </Link>
          </nav>

          {children}
        </div>
      </section>
    </main>
  );
}
