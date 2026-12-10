import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { getDb } from "@/db";
import { users } from "@/db/schema";
import { getAuth } from "@/features/auth/auth";
import { ensureCaregiverPatient } from "@/features/auth/caregiver-onboarding";
import { registerCaregiverSchema } from "@/features/auth/schemas";

interface BetterAuthSignUpPayload {
  user?: {
    id: string;
    name: string;
    email: string;
  };
  message?: string;
  code?: string;
}

function copySetCookieHeaders(from: Headers, to: Headers): void {
  const getSetCookie = (
    from as Headers & { getSetCookie?: () => string[] }
  ).getSetCookie;
  if (typeof getSetCookie === "function") {
    for (const cookie of getSetCookie.call(from)) {
      to.append("set-cookie", cookie);
    }
    return;
  }

  const single = from.get("set-cookie");
  if (single) {
    to.append("set-cookie", single);
  }
}

export async function POST(request: Request): Promise<Response> {
  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json(
      { error: "صيغة الطلب غير صالحة." },
      { status: 400 },
    );
  }

  const parsed = registerCaregiverSchema.safeParse(rawBody);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path[0];
      if (typeof key === "string" && !fieldErrors[key]) {
        fieldErrors[key] = issue.message;
      }
    }
    return NextResponse.json(
      {
        error:
          parsed.error.issues[0]?.message ??
          "يرجى التأكد من صحة البيانات المدخلة.",
        fieldErrors,
      },
      { status: 400 },
    );
  }

  const { name, email, password, patientDisplayName } = parsed.data;
  const auth = getAuth();

  let signUpResponse: Response;
  try {
    signUpResponse = await auth.api.signUpEmail({
      body: {
        name,
        email,
        password,
      },
      headers: request.headers,
      asResponse: true,
    });
  } catch {
    return NextResponse.json(
      { error: "تعذّر إنشاء الحساب حالياً. يرجى المحاولة مرة أخرى." },
      { status: 500 },
    );
  }

  let payload: BetterAuthSignUpPayload | null = null;
  try {
    payload = (await signUpResponse.json()) as BetterAuthSignUpPayload;
  } catch {
    payload = null;
  }

  if (!signUpResponse.ok || !payload?.user?.id) {
    const isDuplicateEmail =
      signUpResponse.status === 422 ||
      payload?.code === "USER_ALREADY_EXISTS" ||
      payload?.code === "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL";

    return NextResponse.json(
      {
        error: isDuplicateEmail
          ? "هذا البريد الإلكتروني مسجّل بالفعل. جرّب تسجيل الدخول."
          : "تعذّر إنشاء الحساب. تأكد من صحة البيانات وحاول مجدداً.",
      },
      { status: isDuplicateEmail ? 409 : signUpResponse.status || 400 },
    );
  }

  const db = getDb();
  const createdUser = payload.user;

  try {
    const patient = await ensureCaregiverPatient(db, {
      caregiverId: createdUser.id,
      displayName: patientDisplayName,
      disclaimerAcceptedAt: new Date(),
    });

    const response = NextResponse.json(
      {
        user: {
          id: createdUser.id,
          name: createdUser.name,
          email: createdUser.email,
        },
        patient: {
          id: patient.id,
          displayName: patient.displayName,
        },
      },
      { status: 201 },
    );

    copySetCookieHeaders(signUpResponse.headers, response.headers);
    return response;
  } catch {
    // Roll back the user record if provisioning the patient profile fails.
    try {
      await db.delete(users).where(eq(users.id, createdUser.id));
    } catch {
      // Ignore cleanup failure; original error is returned below.
    }

    return NextResponse.json(
      {
        error:
          "حدث خطأ أثناء تجهيز الملف الصحي الأولي. يرجى المحاولة مرة أخرى.",
      },
      { status: 500 },
    );
  }
}
