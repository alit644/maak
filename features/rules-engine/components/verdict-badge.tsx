import { AlertTriangle, CheckCircle2, ShieldAlert } from "lucide-react";
import type { VerdictLevel } from "@/features/rules-engine/types";

export const VERDICT_META: Record<
  VerdictLevel,
  {
    shortLabelAr: string;
    fullLabelAr: string;
    badgeClass: string;
    surfaceClass: string;
    barClass: string;
  }
> = {
  green: {
    shortLabelAr: "مناسب",
    fullLabelAr: "مناسب بهذه الكمية",
    badgeClass: "border-safe-border bg-safe-bg text-safe-ink",
    surfaceClass: "border-safe-border bg-safe-bg text-safe-ink",
    barClass: "bg-safe-ink",
  },
  yellow: {
    shortLabelAr: "بكمية محددة",
    fullLabelAr: "مسموح بكمية محددة",
    badgeClass: "border-caution-border bg-caution-bg text-caution-ink",
    surfaceClass: "border-caution-border bg-caution-bg text-caution-ink",
    barClass: "bg-caution-ink",
  },
  red: {
    shortLabelAr: "تجنّب",
    fullLabelAr: "تجنّب هذه الكمية",
    badgeClass: "border-avoid-border bg-avoid-bg text-avoid-ink",
    surfaceClass: "border-avoid-border bg-avoid-bg text-avoid-ink",
    barClass: "bg-avoid-ink",
  },
};

export function VerdictIcon({
  verdict,
  className = "h-4 w-4",
}: {
  verdict: VerdictLevel;
  className?: string;
}) {
  if (verdict === "green") {
    return <CheckCircle2 className={className} aria-hidden="true" />;
  }
  if (verdict === "yellow") {
    return <AlertTriangle className={className} aria-hidden="true" />;
  }
  return <ShieldAlert className={className} aria-hidden="true" />;
}

export function VerdictBadge({
  verdict,
  size = "sm",
  label,
}: {
  verdict: VerdictLevel;
  size?: "sm" | "md";
  label?: string;
}) {
  const meta = VERDICT_META[verdict];
  const sizing =
    size === "md"
      ? "px-3.5 py-1.5 text-sm gap-1.5"
      : "px-2.5 py-0.5 text-xs gap-1";

  return (
    <span
      className={`inline-flex shrink-0 items-center rounded-full border font-bold ${sizing} ${meta.badgeClass}`}
    >
      <VerdictIcon
        verdict={verdict}
        className={size === "md" ? "h-4 w-4 shrink-0" : "h-3.5 w-3.5 shrink-0"}
      />
      <span>{label ?? meta.shortLabelAr}</span>
    </span>
  );
}
