import { toNextJsHandler } from "better-auth/next-js";
import { NextResponse } from "next/server";
import { getAuth } from "@/features/auth/auth";

export async function GET(request: Request): Promise<Response> {
  const { GET: handleGet } = toNextJsHandler(getAuth());
  return handleGet(request);
}

export async function POST(request: Request): Promise<Response> {
  const pathname = new URL(request.url).pathname;

  // Enforce medical disclaimer & initial patient provisioning via /api/auth/register.
  if (pathname.endsWith("/sign-up/email")) {
    return NextResponse.json(
      {
        error:
          "يجب إنشاء الحساب عبر شاشة التسجيل مع الموافقة على إخلاء المسؤولية الطبي.",
      },
      { status: 403 },
    );
  }

  const { POST: handlePost } = toNextJsHandler(getAuth());
  return handlePost(request);
}
