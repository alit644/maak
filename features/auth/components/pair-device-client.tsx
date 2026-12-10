"use client";

import { AlertCircle, ArrowLeft, CheckCircle2, Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

interface PairDeviceClientProps {
  pairingCode: string;
  patientDisplayName: string;
}

export function PairDeviceClient({
  pairingCode,
  patientDisplayName,
}: PairDeviceClientProps) {
  const router = useRouter();
  const [status, setStatus] = useState<"idle" | "loading" | "success" | "error">(
    "idle",
  );
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  async function handleActivate() {
    setStatus("loading");
    setErrorMessage(null);

    try {
      const response = await fetch("/api/patient-pass/redeem", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pairingCode }),
      });

      if (!response.ok) {
        let message =
          "تعذّر تفعيل الرابط. اطلب من المرافق إرسال رابط ربط جديد.";
        try {
          const data = (await response.json()) as { error?: string };
          if (data.error) message = data.error;
        } catch {
          // Keep default message
        }
        setStatus("error");
        setErrorMessage(message);
        return;
      }

      setStatus("success");
      router.replace("/");
      router.refresh();
    } catch {
      setStatus("error");
      setErrorMessage(
        "تعذّر الاتصال بالإنترنت. تأكد من الاتصال ثم اضغط مرة أخرى.",
      );
    }
  }

  return (
    <div className="space-y-5">
      {errorMessage ? (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-xl border border-avoid-border bg-avoid-bg p-4 text-base text-avoid-ink"
        >
          <AlertCircle className="mt-0.5 h-6 w-6 shrink-0" aria-hidden="true" />
          <p>{errorMessage}</p>
        </div>
      ) : null}

      {status === "success" ? (
        <div
          role="status"
          className="flex items-center gap-3 rounded-xl border border-safe-border bg-safe-bg p-5 text-lg font-semibold text-safe-ink"
        >
          <CheckCircle2 className="h-6 w-6 shrink-0" aria-hidden="true" />
          <span>تم تفعيل هاتف {patientDisplayName} — جاري فتح التطبيق...</span>
        </div>
      ) : (
        <button
          type="button"
          onClick={handleActivate}
          disabled={status === "loading"}
          className="flex min-h-[62px] w-full items-center justify-center gap-3 rounded-xl bg-brand px-6 text-xl font-bold text-brand-foreground transition-colors hover:bg-brand-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:cursor-not-allowed disabled:opacity-65"
        >
          {status === "loading" ? (
            <>
              <Loader2 className="h-6 w-6 animate-spin" aria-hidden="true" />
              <span>جاري تفعيل هاتفك...</span>
            </>
          ) : (
            <>
              <span>ابدأ الاستخدام</span>
              <ArrowLeft className="h-6 w-6" aria-hidden="true" />
            </>
          )}
        </button>
      )}
    </div>
  );
}
