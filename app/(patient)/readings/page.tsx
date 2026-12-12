import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { getDb } from "@/db";
import { getSessionContext } from "@/features/auth/session";
import { ReadingsPanel } from "@/features/readings/components/readings-panel";
import { listTodayReadings } from "@/features/readings/service";

export const metadata: Metadata = {
  title: "قياساتي",
};

function ReadingsSkeleton() {
  return (
    <div className="mx-auto w-full max-w-xl space-y-4 px-4 py-6 sm:px-6">
      <div className="h-12 w-full animate-pulse rounded-2xl bg-surface" />
      <div className="h-52 w-full animate-pulse rounded-2xl bg-surface" />
      <div className="h-24 w-full animate-pulse rounded-2xl bg-surface" />
    </div>
  );
}

async function ReadingsContent() {
  await connection();
  const session = await getSessionContext();
  if (!session) {
    redirect("/login");
  }

  const data = await listTodayReadings(getDb(), {
    patientId: session.patientId,
    now: new Date(),
  });

  return (
    <ReadingsPanel
      key={`${data.readings.length}-${data.readings[0]?.id ?? "empty"}`}
      initialReadings={data.readings}
      recentMeals={data.recentMeals}
    />
  );
}

export default function ReadingsPage() {
  return (
    <Suspense fallback={<ReadingsSkeleton />}>
      <ReadingsContent />
    </Suspense>
  );
}
