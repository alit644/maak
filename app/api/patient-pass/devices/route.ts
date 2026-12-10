import { NextResponse } from "next/server";
import { getDb } from "@/db";
import { listPatientDevices } from "@/features/auth/patient-pass";
import {
  authErrorToResponse,
  requireCaregiver,
} from "@/features/auth/session";

export async function GET(request: Request): Promise<Response> {
  let caregiver;
  try {
    caregiver = await requireCaregiver({ requestHeaders: request.headers });
  } catch (error) {
    return authErrorToResponse(error);
  }

  const devices = await listPatientDevices(getDb(), {
    caregiverId: caregiver.userId,
    patientId: caregiver.patientId,
  });

  return NextResponse.json(
    {
      patientDisplayName: caregiver.patientDisplayName,
      devices: devices.map((device) => ({
        id: device.id,
        deviceLabel: device.deviceLabel,
        createdAt: device.createdAt.toISOString(),
        lastUsedAt: device.lastUsedAt ? device.lastUsedAt.toISOString() : null,
        expiresAt: device.expiresAt.toISOString(),
        revokedAt: device.revokedAt ? device.revokedAt.toISOString() : null,
        isActive: device.isActive,
      })),
    },
    { status: 200 },
  );
}
