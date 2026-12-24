/**
 * Configurable site-wide announcement / commercial route capacity & storm dispatch banner settings.
 * Override via NEXT_PUBLIC_STORM_BANNER_ENABLED ("true" | "false") and
 * NEXT_PUBLIC_STORM_BANNER_TEXT in Vercel environment variables without redeploying code.
 */
export const STORM_BANNER_CONFIG = {
  enabled: process.env.NEXT_PUBLIC_STORM_BANNER_ENABLED !== "false",
  liveStatusLabel: "Live Route Slots Open",
  text:
    process.env.NEXT_PUBLIC_STORM_BANNER_TEXT ||
    "Priority commercial snow slots open for Treasure Valley — reserve HOA, retail & medical lot capacity before winter routes fill",
  ctaLabel: "Estimate Lot Rate",
  ctaHref: "/#lot-estimator",
  secondaryCtaLabel: "HOA & Commercial",
  secondaryCtaHref: "/property-managers",
} as const;
