import { ArrowRight, UtensilsCrossed } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { getSessionContext } from "@/features/auth/session";
import { getCachedStandardFoodBySlug } from "@/features/foods/catalog-cache";
import { FoodDetailPreview } from "@/features/foods/components/food-detail-preview";

export const metadata: Metadata = {
  title: "تفاصيل الأكلة",
};

function FoodDetailSkeleton() {
  return (
    <div className="space-y-6">
      <div className="h-44 w-full animate-pulse bg-sunlit/60" />
      <div className="mx-auto max-w-xl space-y-4 px-4 sm:px-6">
        <div className="h-40 w-full animate-pulse rounded-3xl bg-surface" />
        <div className="h-28 w-full animate-pulse rounded-3xl bg-surface" />
      </div>
    </div>
  );
}

async function FoodDetailContent({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  await connection();
  const session = await getSessionContext();
  if (!session) {
    redirect("/login");
  }

  const { slug } = await params;
  const food = await getCachedStandardFoodBySlug(slug);

  if (!food) {
    return (
      <div className="mx-auto max-w-xl px-4 py-10 sm:px-6">
        <section className="rounded-3xl border border-border-subtle bg-surface px-6 py-10 text-center">
          <span className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-sunlit text-brand">
            <UtensilsCrossed className="h-6 w-6" aria-hidden="true" />
          </span>
          <h1 className="mt-3 text-xl font-bold text-ink">
            لم نجد هذه الأكلة في القائمة
          </h1>
          <p className="mt-1.5 text-sm text-ink-muted">
            يمكنك العودة إلى سفرة اليوم واختيار الأكلة من القائمة الشامية.
          </p>
          <Link
            href="/"
            className="mt-5 inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-brand px-5 text-sm font-bold text-brand-foreground transition-colors hover:bg-brand-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
          >
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
            <span>العودة إلى السفرة</span>
          </Link>
        </section>
      </div>
    );
  }

  return <FoodDetailPreview food={food} />;
}

export default function FoodDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  return (
    <Suspense fallback={<FoodDetailSkeleton />}>
      <FoodDetailContent params={params} />
    </Suspense>
  );
}
