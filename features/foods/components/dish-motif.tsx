import type { FoodCategory } from "@/features/foods/types";

interface DishMotifProps {
  category: FoodCategory;
  slug?: string;
  size?: "sm" | "md" | "lg";
}

/**
 * Handcrafted Levantine ceramic & tableware SVG motifs (waisted tea glass,
 * mezze plate, warm casserole bowl, soup zibdiyeh, pita & olive, fruit bowl)
 * so every dish feels like real home tableware rather than a generic SaaS row.
 */
export function DishMotif({
  category,
  slug = "",
  size = "md",
}: DishMotifProps) {
  const dimension =
    size === "lg" ? "h-16 w-16" : size === "sm" ? "h-10 w-10" : "h-12 w-12";

  if (category === "drink") {
    const isCoffee = slug.includes("coffee");
    return (
      <div
        aria-hidden="true"
        className={`${dimension} flex shrink-0 items-center justify-center rounded-2xl bg-[#FDF3E1] text-[#B85E2B]`}
      >
        <svg viewBox="0 0 48 48" className="h-8 w-8" fill="none">
          {/* Gentle steam */}
          <path
            d="M20 11 C19 8, 22 7, 21 4"
            stroke="#C96342"
            strokeWidth="1.6"
            strokeLinecap="round"
            opacity="0.65"
          />
          <path
            d="M27 12 C26 9, 29 8, 28 5"
            stroke="#E5A93C"
            strokeWidth="1.6"
            strokeLinecap="round"
            opacity="0.7"
          />
          {isCoffee ? (
            <>
              {/* Arabic finjan cup */}
              <path
                d="M13 18 H35 L32 33 C31.4 36, 28.8 38, 24 38 C19.2 38, 16.6 36, 16 33 L13 18 Z"
                fill="#FFFFFF"
                stroke="#1D5B8C"
                strokeWidth="1.8"
              />
              <path
                d="M15 24 H33"
                stroke="#C96342"
                strokeWidth="1.6"
                strokeDasharray="2 2"
              />
              <path
                d="M11 40 H37"
                stroke="#1D5B8C"
                strokeWidth="1.8"
                strokeLinecap="round"
              />
            </>
          ) : (
            <>
              {/* Levantine waisted tea glass (كاسة شاي مخصّرة) */}
              <path
                d="M15 15 H33 C31 22, 29.5 25, 31.5 34 C32 36.5, 30.5 39, 24 39 C17.5 39, 16 36.5, 16.5 34 C18.5 25, 17 22, 15 15 Z"
                fill="#FFFFFF"
                stroke="#1D5B8C"
                strokeWidth="1.8"
              />
              <path
                d="M17.5 24 H30.5 L30.8 35 C30 37, 27.5 37.5, 24 37.5 C20.5 37.5, 18 37, 17.2 35 L17.5 24 Z"
                fill="#E5A93C"
                fillOpacity="0.38"
              />
            </>
          )}
        </svg>
      </div>
    );
  }

  if (category === "breakfast") {
    return (
      <div
        aria-hidden="true"
        className={`${dimension} flex shrink-0 items-center justify-center rounded-2xl bg-[#FFF4DC] text-[#1D5B8C]`}
      >
        <svg viewBox="0 0 48 48" className="h-8 w-8" fill="none">
          {/* Ceramic breakfast mezze dish with olive oil swirl */}
          <circle
            cx="24"
            cy="24"
            r="16"
            fill="#FFFFFF"
            stroke="#1D5B8C"
            strokeWidth="1.8"
          />
          <circle
            cx="24"
            cy="24"
            r="11.5"
            stroke="#E5A93C"
            strokeWidth="1.5"
            strokeDasharray="3 2"
          />
          <path
            d="M19 25 C19 21.5, 22.5 19, 26 20.5 C29 21.8, 29 26, 25 27.5 C22 28.6, 19.5 27, 21 24"
            stroke="#E5A93C"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <circle cx="27" cy="21" r="2" fill="#175C38" />
        </svg>
      </div>
    );
  }

  if (category === "dinner") {
    return (
      <div
        aria-hidden="true"
        className={`${dimension} flex shrink-0 items-center justify-center rounded-2xl bg-[#FCEEE4] text-[#C96342]`}
      >
        <svg viewBox="0 0 48 48" className="h-8 w-8" fill="none">
          {/* Warm evening soup zibdiyeh bowl */}
          <path
            d="M21 13 C20 10, 23 9, 22 6"
            stroke="#C96342"
            strokeWidth="1.5"
            strokeLinecap="round"
            opacity="0.65"
          />
          <path
            d="M27 14 C26 11, 29 10, 28 7"
            stroke="#E5A93C"
            strokeWidth="1.5"
            strokeLinecap="round"
            opacity="0.7"
          />
          <path
            d="M10 21 H38 C38 30.5, 32 36, 24 36 C16 36, 10 30.5, 10 21 Z"
            fill="#FFFFFF"
            stroke="#1D5B8C"
            strokeWidth="1.8"
          />
          <path
            d="M13 24.5 H35"
            stroke="#E5A93C"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <path
            d="M17 39 H31"
            stroke="#1D5B8C"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
        </svg>
      </div>
    );
  }

  if (category === "side") {
    return (
      <div
        aria-hidden="true"
        className={`${dimension} flex shrink-0 items-center justify-center rounded-2xl bg-[#EAF5EE] text-[#175C38]`}
      >
        <svg viewBox="0 0 48 48" className="h-8 w-8" fill="none">
          {/* Salad / bread side dish */}
          <ellipse
            cx="24"
            cy="27"
            rx="15"
            ry="9"
            fill="#FFFFFF"
            stroke="#1D5B8C"
            strokeWidth="1.8"
          />
          <path
            d="M17 25 C17 20, 22 17, 25 22 C28 17, 32 20, 31 25"
            fill="#A6DBBE"
            fillOpacity="0.65"
            stroke="#175C38"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
          <circle cx="22" cy="26" r="1.8" fill="#C96342" />
          <circle cx="27" cy="27" r="1.6" fill="#E5A93C" />
        </svg>
      </div>
    );
  }

  if (category === "snack") {
    return (
      <div
        aria-hidden="true"
        className={`${dimension} flex shrink-0 items-center justify-center rounded-2xl bg-[#FEF4E2] text-[#C96342]`}
      >
        <svg viewBox="0 0 48 48" className="h-8 w-8" fill="none">
          {/* Fresh orchard fruit motif */}
          <path
            d="M24 14 C24 10.5, 27 9, 29.5 9"
            stroke="#175C38"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
          <path
            d="M24 14 C21 12, 18 12.5, 17 14.5 C19.5 15.8, 22 15.5, 24 14 Z"
            fill="#175C38"
            fillOpacity="0.7"
          />
          <path
            d="M24 15.5 C17.5 14.5, 13.5 19.5, 14 26.5 C14.5 33, 19 38, 24 37 C29 38, 33.5 33, 34 26.5 C34.5 19.5, 30.5 14.5, 24 15.5 Z"
            fill="#FFFFFF"
            stroke="#C96342"
            strokeWidth="1.8"
          />
          <path
            d="M19 22 C18 25, 18.5 29, 20.5 32"
            stroke="#E5A93C"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
        </svg>
      </div>
    );
  }

  // Default: Lunch home-cooked pot / ceramic platter
  return (
    <div
      aria-hidden="true"
      className={`${dimension} flex shrink-0 items-center justify-center rounded-2xl bg-[#E8F1FA] text-[#1D5B8C]`}
    >
      <svg viewBox="0 0 48 48" className="h-8 w-8" fill="none">
        <path
          d="M24 10 V13"
          stroke="#C96342"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <path
          d="M12 23 C12 16.8, 17.4 13, 24 13 C30.6 13, 36 16.8, 36 23 H12 Z"
          fill="#FFFFFF"
          stroke="#1D5B8C"
          strokeWidth="1.8"
        />
        <path
          d="M9 23 H39"
          stroke="#1D5B8C"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <path
          d="M12 23 L14 34 C14.5 36.5, 17 38, 24 38 C31 38, 33.5 36.5, 34 34 L36 23"
          fill="#EDF4FA"
          stroke="#1D5B8C"
          strokeWidth="1.8"
        />
        <path
          d="M17 29 H31"
          stroke="#E5A93C"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
      </svg>
    </div>
  );
}
