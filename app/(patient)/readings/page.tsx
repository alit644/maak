import { ArrowRight, HeartPulse } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { getSessionContext } from "@/features/auth/session";

export const metadata: Metadata = {
  title: "قياساتي",
};

async function ReadingsGuard() {
  await connection();
  const session = await getSessionContext();
  if (!session) {
    redirect("/login");
  }

  return (
    <section className="overflow-hidden rounded-3xl border border-border-subtle bg-surface shadow-[0_14px_34px_-24px_rgba(26,36,31,0.22)]">
      <div className="border-b border-border-subtle bg-sunlit-warm/80 px-6 py-6">
        <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-surface text-sunlit-terracotta shadow-xs">
          <HeartPulse className="h-6 w-6" aria-hidden="true" />
        </span>
        <h1 className="mt-4 text-2xl font-bold text-ink">قياساتي اليومية</h1>
        <p className="mt-2 text-base leading-relaxed text-ink-muted">
          قريباً ستسجّلين هنا قراءات السكر والضغط في خطوتين بسيطتين، لتطمئني
          على صحتك وتشاركي طبيبك صورة واضحة ومرتّبة.
        </p>
      </div>
      <div className="px-6 py-5">
        <Link
          href="/"
          className="inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-sunlit px-5 text-sm font-bold text-brand transition-colors hover:bg-safe-bg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
        >
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
          <span>العودة إلى سفرة اليوم</span>
        </Link>
      </div>
    </section>
  );
}

export default function ReadingsPlaceholderPage() {
  return (
    <div className="mx-auto w-full max-w-xl px-4 py-8 sm:px-6">
      <Suspense
        fallback={
          <div className="h-44 w-full animate-pulse rounded-3xl bg-surface" />
        }
      >
        <ReadingsGuard />
      </Suspense>
    </div>
  );
}
