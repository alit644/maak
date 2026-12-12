import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { getDb } from "@/db";
import { getSessionContext } from "@/features/auth/session";
import { TodayDashboard } from "@/features/meal-logs/components/today-dashboard";
import { listTodayMealLogs } from "@/features/meal-logs/service";

export const metadata: Metadata = {
  title: "يومي",
};

function TodaySkeleton() {
  return (
    <div className="mx-auto w-full max-w-xl space-y-4 px-4 py-6 sm:px-6">
      <div className="h-12 w-full animate-pulse rounded-2xl bg-surface" />
      <div className="h-44 w-full animate-pulse rounded-2xl bg-surface" />
      <div className="h-28 w-full animate-pulse rounded-2xl bg-surface" />
    </div>
  );
}

async function TodayContent() {
  await connection();
  const session = await getSessionContext();
  if (!session) {
    redirect("/login");
  }

  const data = await listTodayMealLogs(getDb(), {
    patientId: session.patientId,
    now: new Date(),
  });

  return (
    <TodayDashboard
      key={`${data.budget.mealsCount}-${data.meals[0]?.id ?? "empty"}`}
      initialMeals={data.meals}
      initialBudget={data.budget}
    />
  );
}

export default function TodayPage() {
  return (
    <Suspense fallback={<TodaySkeleton />}>
      <TodayContent />
    </Suspense>
  );
}
