"use client";

import {
  AlertCircle,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Link2,
  Loader2,
  MessageCircle,
  ShieldOff,
  Smartphone,
} from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";

export interface DeviceItem {
  id: string;
  deviceLabel: string;
  createdAt: string;
  lastUsedAt: string | null;
  expiresAt: string;
  revokedAt: string | null;
  isActive: boolean;
}

interface GeneratedPass {
  pairingUrl: string;
  deviceLabel: string;
  expiresAt: string;
}

interface DevicesManagerProps {
  patientDisplayName: string;
  initialDevices: DeviceItem[];
}

function formatArabicDateTime(iso: string | null): string {
  if (!iso) return "لم يُستخدم بعد";
  try {
    return new Intl.DateTimeFormat("ar-SY", {
      dateStyle: "medium",
      timeStyle: "short",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

function formatRemaining(ms: number): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

export function DevicesManager({
  patientDisplayName,
  initialDevices,
}: DevicesManagerProps) {
  const [devices, setDevices] = useState<DeviceItem[]>(initialDevices);
  const [state, setState] = useState<{
    deviceLabel: string;
    isCreating: boolean;
    revokingId: string | null;
    confirmRevokeId: string | null;
    generatedPass: GeneratedPass | null;
    copied: boolean;
    error: string | null;
    successNotice: string | null;
  }>({
    deviceLabel: `هاتف ${patientDisplayName}`,
    isCreating: false,
    revokingId: null,
    confirmRevokeId: null,
    generatedPass: null,
    copied: false,
    error: null,
    successNotice: null,
  });

  const [remainingMs, setRemainingMs] = useState<number>(0);

  useEffect(() => {
    if (!state.generatedPass) return;
    const expiresMs = new Date(state.generatedPass.expiresAt).getTime();

    const updateTimer = () => {
      setRemainingMs(Math.max(0, expiresMs - Date.now()));
    };

    updateTimer();
    const interval = setInterval(updateTimer, 1000);
    return () => clearInterval(interval);
  }, [state.generatedPass]);

  async function refreshDevices() {
    try {
      const response = await fetch("/api/patient-pass/devices", {
        cache: "no-store",
      });
      if (!response.ok) return;
      const data = (await response.json()) as { devices?: DeviceItem[] };
      if (data.devices) {
        setDevices(data.devices);
      }
    } catch {
      // Keep current list if refresh fails
    }
  }

  async function handleCreatePass(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmedLabel = state.deviceLabel.trim();

    if (trimmedLabel.length < 2) {
      setState((prev) => ({
        ...prev,
        error: "يرجى كتابة اسم واضح للجهاز (حرفان على الأقل).",
      }));
      return;
    }

    setState((prev) => ({
      ...prev,
      isCreating: true,
      error: null,
      successNotice: null,
      copied: false,
    }));

    try {
      const response = await fetch("/api/patient-pass/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ deviceLabel: trimmedLabel }),
      });

      const data = (await response.json()) as {
        pairingUrl?: string;
        deviceLabel?: string;
        expiresAt?: string;
        error?: string;
      };

      if (!response.ok || !data.pairingUrl || !data.expiresAt) {
        setState((prev) => ({
          ...prev,
          isCreating: false,
          error: data.error ?? "تعذّر إنشاء رابط الربط حالياً.",
        }));
        return;
      }

      setState((prev) => ({
        ...prev,
        isCreating: false,
        generatedPass: {
          pairingUrl: data.pairingUrl!,
          deviceLabel: data.deviceLabel ?? trimmedLabel,
          expiresAt: data.expiresAt!,
        },
        successNotice: "تم إنشاء رابط الربط بنجاح — صالح لمدة 15 دقيقة.",
      }));
    } catch {
      setState((prev) => ({
        ...prev,
        isCreating: false,
        error: "تعذّر الاتصال بالخادم. تحقق من الإنترنت وحاول مرة أخرى.",
      }));
    }
  }

  async function handleCopyLink() {
    if (!state.generatedPass) return;
    try {
      await navigator.clipboard.writeText(state.generatedPass.pairingUrl);
      setState((prev) => ({ ...prev, copied: true }));
      setTimeout(() => {
        setState((prev) => ({ ...prev, copied: false }));
      }, 2500);
    } catch {
      setState((prev) => ({
        ...prev,
        error: "تعذّر النسخ التلقائي — يمكنك تحديد الرابط ونسخه يدوياً.",
      }));
    }
  }

  async function handleRevoke(sessionId: string) {
    setState((prev) => ({
      ...prev,
      revokingId: sessionId,
      error: null,
      successNotice: null,
    }));

    try {
      const response = await fetch("/api/patient-pass/revoke", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId }),
      });

      if (!response.ok) {
        let message = "تعذّر إلغاء جلسة الجهاز حالياً.";
        try {
          const data = (await response.json()) as { error?: string };
          if (data.error) message = data.error;
        } catch {
          // Keep default message
        }
        setState((prev) => ({
          ...prev,
          revokingId: null,
          error: message,
        }));
        return;
      }

      await refreshDevices();
      setState((prev) => ({
        ...prev,
        revokingId: null,
        confirmRevokeId: null,
        successNotice: "تم إلغاء دخول الجهاز فوراً.",
      }));
    } catch {
      setState((prev) => ({
        ...prev,
        revokingId: null,
        error: "تعذّر الاتصال بالخادم أثناء إلغاء الجلسة.",
      }));
    }
  }

  const activeDevices = devices.filter((d) => d.isActive);
  const inactiveDevices = devices.filter((d) => !d.isActive);
  const isPassExpired = Boolean(state.generatedPass) && remainingMs <= 0;

  const whatsappHref = state.generatedPass
    ? `https://wa.me/?text=${encodeURIComponent(
        `رابط الدخول السريع لتطبيق «معك» لـ ${patientDisplayName} (يعمل لمرة واحدة خلال 15 دقيقة):\n${state.generatedPass.pairingUrl}`,
      )}`
    : "#";

  return (
    <div className="space-y-8">
      {/* Alerts */}
      {state.error ? (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-avoid-border bg-avoid-bg p-4 text-sm text-avoid-ink"
        >
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
          <p>{state.error}</p>
        </div>
      ) : null}

      {state.successNotice ? (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-xl border border-safe-border bg-safe-bg p-4 text-sm font-medium text-safe-ink"
        >
          <CheckCircle2
            className="mt-0.5 h-5 w-5 shrink-0"
            aria-hidden="true"
          />
          <p>{state.successNotice}</p>
        </div>
      ) : null}

      {/* Section 1: Create one-time 15-minute pairing link */}
      <section className="overflow-hidden rounded-2xl border border-border-subtle bg-surface">
        <div className="border-b border-border-subtle bg-sunlit px-6 py-5">
          <div className="flex items-center gap-2.5 text-brand">
            <Link2 className="h-5 w-5" aria-hidden="true" />
            <h2 className="text-lg font-bold text-ink">
              إنشاء رابط ربط سريع لهاتف {patientDisplayName}
            </h2>
          </div>
          <p className="mt-1.5 text-sm leading-relaxed text-ink-muted">
            افتح الرابط مرة واحدة على هاتف المريضة واضغط «ابدأ الاستخدام» — بعد
            ذلك تفتح التطبيق مباشرة من غير كلمة مرور.
          </p>
        </div>

        <div className="p-6">
          <form
            onSubmit={handleCreatePass}
            className="flex flex-col gap-4 sm:flex-row sm:items-end"
          >
            <div className="flex-1 space-y-1.5">
              <label
                htmlFor="device-label"
                className="block text-sm font-semibold text-ink"
              >
                اسم الجهاز (للتعرّف عليه لاحقاً)
              </label>
              <input
                id="device-label"
                type="text"
                value={state.deviceLabel}
                onChange={(e) =>
                  setState((prev) => ({ ...prev, deviceLabel: e.target.value }))
                }
                placeholder="مثال: هاتف الوالدة — Redmi Note 15 Pro"
                className="min-h-[48px] w-full rounded-xl border border-border-subtle bg-canvas/45 px-3.5 text-[15px] text-ink focus-visible:border-brand focus-visible:bg-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
              />
            </div>

            <button
              type="submit"
              disabled={state.isCreating}
              className="inline-flex min-h-[48px] shrink-0 items-center justify-center gap-2 rounded-xl bg-brand px-5 text-sm font-semibold text-brand-foreground transition-colors hover:bg-brand-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:opacity-65"
            >
              {state.isCreating ? (
                <>
                  <Loader2
                    className="h-4 w-4 animate-spin"
                    aria-hidden="true"
                  />
                  <span>جاري التوليد...</span>
                </>
              ) : (
                <>
                  <Smartphone className="h-4 w-4" aria-hidden="true" />
                  <span>إنشاء رابط لهاتف المريضة</span>
                </>
              )}
            </button>
          </form>

          {/* Generated pairing pass ticket */}
          {state.generatedPass ? (
            <div
              className={`mt-6 rounded-xl border p-4 ${
                isPassExpired
                  ? "border-avoid-border bg-avoid-bg/70"
                  : "border-caution-border bg-sunlit-warm"
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm font-bold text-ink">
                  رابط جهاز: {state.generatedPass.deviceLabel}
                </span>
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold tabular-nums ${
                    isPassExpired
                      ? "bg-avoid-bg text-avoid-ink"
                      : "bg-surface text-caution-ink"
                  }`}
                >
                  <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                  {isPassExpired
                    ? "انتهت صلاحية الرابط"
                    : `ينتهي خلال ${formatRemaining(remainingMs)}`}
                </span>
              </div>

              <div className="mt-3 rounded-lg border border-border-subtle bg-surface px-3.5 py-2.5">
                <code
                  dir="ltr"
                  className="block break-all text-left text-xs text-ink sm:text-sm"
                >
                  {state.generatedPass.pairingUrl}
                </code>
              </div>

              {!isPassExpired ? (
                <div className="mt-4 flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={handleCopyLink}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-brand px-4 text-sm font-semibold text-brand-foreground transition-colors hover:bg-brand-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
                  >
                    {state.copied ? (
                      <>
                        <Check className="h-4 w-4" aria-hidden="true" />
                        <span>تم نسخ الرابط</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-4 w-4" aria-hidden="true" />
                        <span>نسخ الرابط</span>
                      </>
                    )}
                  </button>

                  <a
                    href={whatsappHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-safe-border bg-safe-bg px-4 text-sm font-semibold text-safe-ink transition-colors hover:bg-safe-border/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
                  >
                    <MessageCircle className="h-4 w-4" aria-hidden="true" />
                    <span>مشاركة عبر WhatsApp</span>
                  </a>
                </div>
              ) : null}
            </div>
          ) : null}
        </div>
      </section>

      {/* Section 2: Active & past device sessions */}
      <section className="rounded-2xl border border-border-subtle bg-surface">
        <div className="flex items-center justify-between border-b border-border-subtle px-6 py-4">
          <h2 className="text-base font-bold text-ink">
            الأجهزة المرتبطة ({activeDevices.length} متصل)
          </h2>
        </div>

        {devices.length === 0 ? (
          <div className="px-6 py-10 text-center">
            <Smartphone
              className="mx-auto h-9 w-9 text-ink-muted/60"
              aria-hidden="true"
            />
            <p className="mt-3 text-base font-semibold text-ink">
              لا يوجد هاتف مرتبط بعد
            </p>
            <p className="mt-1 text-sm text-ink-muted">
              أنشئ رابط ربط من الأعلى، ثم افتحه مرة واحدة على هاتف{" "}
              {patientDisplayName}.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-border-subtle">
            {activeDevices.map((device) => {
              const isConfirming = state.confirmRevokeId === device.id;
              const isRevoking = state.revokingId === device.id;

              return (
                <li
                  key={device.id}
                  className="flex flex-col justify-between gap-4 px-6 py-4 sm:flex-row sm:items-center"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-base font-bold text-ink">
                        {device.deviceLabel}
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-full border border-safe-border bg-safe-bg px-2.5 py-0.5 text-xs font-semibold text-safe-ink">
                        <CheckCircle2
                          className="h-3.5 w-3.5"
                          aria-hidden="true"
                        />
                        <span>متصل</span>
                      </span>
                    </div>
                    <p className="text-xs text-ink-muted">
                      تاريخ الربط: {formatArabicDateTime(device.createdAt)} · آخر
                      استخدام: {formatArabicDateTime(device.lastUsedAt)}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    {isConfirming ? (
                      <>
                        <button
                          type="button"
                          onClick={() => handleRevoke(device.id)}
                          disabled={isRevoking}
                          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-avoid-ink px-4 text-sm font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-60"
                        >
                          {isRevoking ? (
                            <Loader2
                              className="h-4 w-4 animate-spin"
                              aria-hidden="true"
                            />
                          ) : (
                            <ShieldOff className="h-4 w-4" aria-hidden="true" />
                          )}
                          <span>تأكيد الإلغاء</span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setState((prev) => ({
                              ...prev,
                              confirmRevokeId: null,
                            }))
                          }
                          disabled={isRevoking}
                          className="inline-flex min-h-[44px] items-center rounded-xl border border-border-subtle px-3.5 text-sm font-semibold text-ink-muted hover:text-ink"
                        >
                          تراجع
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() =>
                          setState((prev) => ({
                            ...prev,
                            confirmRevokeId: device.id,
                          }))
                        }
                        className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-avoid-border bg-avoid-bg px-4 text-sm font-semibold text-avoid-ink transition-colors hover:bg-avoid-border/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
                      >
                        <ShieldOff className="h-4 w-4" aria-hidden="true" />
                        <span>إلغاء الدخول</span>
                      </button>
                    )}
                  </div>
                </li>
              );
            })}

            {inactiveDevices.map((device) => (
              <li
                key={device.id}
                className="flex flex-col justify-between gap-2 bg-canvas/45 px-6 py-3.5 sm:flex-row sm:items-center"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold text-ink-muted">
                      {device.deviceLabel}
                    </span>
                    <span className="inline-flex items-center rounded-full border border-border-subtle bg-surface px-2.5 py-0.5 text-xs font-medium text-ink-muted">
                      {device.revokedAt ? "تم إلغاء الدخول" : "منتهية الصلاحية"}
                    </span>
                  </div>
                  <p className="text-xs text-ink-muted">
                    {device.revokedAt
                      ? `أُلغي بتاريخ ${formatArabicDateTime(device.revokedAt)}`
                      : `انتهت بتاريخ ${formatArabicDateTime(device.expiresAt)}`}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
