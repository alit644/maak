import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { getDb } from "@/db";
import { DevicesManager } from "@/features/auth/components/devices-manager";
import { listPatientDevices } from "@/features/auth/patient-pass";
import { getSessionContext } from "@/features/auth/session";

export const metadata: Metadata = {
  title: "إدارة أجهزة المريضة",
};

function DevicesSkeleton() {
  return (
    <div className="space-y-6">
      <div className="h-56 w-full animate-pulse rounded-2xl bg-surface" />
      <div className="h-40 w-full animate-pulse rounded-2xl bg-surface" />
    </div>
  );
}

async function DevicesContent() {
  await connection();
  const session = await getSessionContext();

  if (!session) {
    redirect("/login");
  }
  if (session.actorRole !== "caregiver") {
    redirect("/");
  }

  const devices = await listPatientDevices(getDb(), {
    caregiverId: session.userId,
    patientId: session.patientId,
  });

  const initialDevices = devices.map((device) => ({
    id: device.id,
    deviceLabel: device.deviceLabel,
    createdAt: device.createdAt.toISOString(),
    lastUsedAt: device.lastUsedAt ? device.lastUsedAt.toISOString() : null,
    expiresAt: device.expiresAt.toISOString(),
    revokedAt: device.revokedAt ? device.revokedAt.toISOString() : null,
    isActive: device.isActive,
  }));

  return (
    <DevicesManager
      patientDisplayName={session.patientDisplayName}
      initialDevices={initialDevices}
    />
  );
}

export default function CaregiverDevicesPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-ink">أجهزة المريضة</h1>
        <p className="mt-1 text-sm text-ink-muted">
          اربط هاتف المريضة بضغطة واحدة ليدخل مباشرة دون كلمة مرور، وألغِ الوصول
          فوراً في أي وقت.
        </p>
      </div>

      <Suspense fallback={<DevicesSkeleton />}>
        <DevicesContent />
      </Suspense>
    </div>
  );
}
