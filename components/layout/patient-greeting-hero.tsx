"use client";

import { Sun, Sunrise, Sunset } from "lucide-react";
import { useSyncExternalStore } from "react";

interface PatientGreetingHeroProps {
  patientDisplayName: string;
}

interface DayMoment {
  greeting: string;
  wish: string;
  period: "morning" | "afternoon" | "evening";
}

const subscribeNoop = () => () => {};

function getClientHour(): number | null {
  return new Date().getHours();
}

function getServerHour(): number | null {
  return null;
}

function getMomentForHour(hour: number | null): DayMoment {
  if (hour === null) {
    return {
      greeting: "أهلاً بكِ",
      wish: "أكل البيت الطيب ممكن دائماً، بالكمية التي تسعدك وتحافظ على صحتك.",
      period: "morning",
    };
  }
  if (hour >= 5 && hour < 12) {
    return {
      greeting: "صباح الخير",
      wish: "نهارك هادئ ومبارك — فطور طيب وبداية خفيفة تريح قلبك وجسمك.",
      period: "morning",
    };
  }
  if (hour >= 12 && hour < 18) {
    return {
      greeting: "طاب يومك",
      wish: "أكل البيت الطيب ممكن دائماً، بالكمية التي تسعدك وتحافظ على صحتك.",
      period: "afternoon",
    };
  }
  return {
    greeting: "مساء الخير",
    wish: "مساء هادئ ودافئ — عشاء خفيف يختم يومك براحة وطمأنينة.",
    period: "evening",
  };
}

export function PatientGreetingHero({
  patientDisplayName,
}: PatientGreetingHeroProps) {
  const hour = useSyncExternalStore(subscribeNoop, getClientHour, getServerHour);
  const moment = getMomentForHour(hour);

  const PeriodIcon =
    moment.period === "morning"
      ? Sunrise
      : moment.period === "afternoon"
        ? Sun
        : Sunset;

  return (
    <section className="relative overflow-hidden rounded-3xl border border-sunlit-gold/35 bg-gradient-to-bl from-sunlit-warm via-surface to-sunlit p-6 shadow-[0_14px_34px_-22px_rgba(29,91,140,0.26)]">
      {/* Handcrafted sunlit courtyard & jasmine blossom SVG accent */}
      <svg
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full"
        viewBox="0 0 500 220"
        preserveAspectRatio="xMidYMid slice"
        fill="none"
      >
        <circle cx="52" cy="36" r="92" fill="#F7DF9D" opacity="0.48" />
        <path
          d="M360 -20 C360 85, 435 140, 520 140"
          stroke="#1D5B8C"
          strokeOpacity="0.11"
          strokeWidth="1.5"
        />
        <path
          d="M315 -20 C315 112, 415 178, 520 178"
          stroke="#C96342"
          strokeOpacity="0.14"
          strokeWidth="1.5"
        />
        {/* Gentle botanical leaf silhouettes */}
        <path
          d="M74 168 C58 182, 46 198, 44 216 C64 206, 80 190, 88 172 C84 169, 79 167, 74 168 Z"
          fill="#1D5B8C"
          fillOpacity="0.09"
        />
        <path
          d="M104 182 C92 186, 80 196, 74 208 C90 210, 106 202, 114 190 C111 186, 108 183, 104 182 Z"
          fill="#E5A93C"
          fillOpacity="0.22"
        />
      </svg>

      <div className="relative z-10">
        <div className="inline-flex items-center gap-2 rounded-full border border-sunlit-gold/40 bg-surface/90 px-3.5 py-1 text-xs font-bold text-caution-ink">
          <PeriodIcon className="h-4 w-4 text-sunlit-gold" aria-hidden="true" />
          <span>{moment.greeting}</span>
        </div>

        <h1 className="mt-4 text-2xl font-bold leading-snug text-ink sm:text-[1.75rem]">
          {moment.greeting} يا {patientDisplayName}
        </h1>
        <p className="mt-2 max-w-md text-base leading-relaxed text-ink-muted">
          {moment.wish}
        </p>
      </div>
    </section>
  );
}
