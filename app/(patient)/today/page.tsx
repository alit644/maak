import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { getDb } from "@/db";
import { getSessionContext } from "@/features/auth/session";
import { TodayDashboard } from "@/features/meal-logs/components/today-dashboard";
import { listTodayMealLogs } from "@/features/meal-logs/service";
import { listTodayReadings } from "@/features/readings/service";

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

  const db = getDb();
  const now = new Date();
  const [mealsData, readingsData] = await Promise.all([
    listTodayMealLogs(db, {
      patientId: session.patientId,
      now,
    }),
    listTodayReadings(db, {
      patientId: session.patientId,
      now,
    }),
  ]);

  return (
    <TodayDashboard
      key={`${mealsData.budget.mealsCount}-${mealsData.meals[0]?.id ?? "empty"}-${readingsData.readings.length}-${readingsData.readings[0]?.id ?? "empty"}`}
      initialMeals={mealsData.meals}
      initialBudget={mealsData.budget}
      initialReadings={readingsData.readings}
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
