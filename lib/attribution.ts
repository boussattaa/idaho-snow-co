"use client";

const ATTRIBUTION_STORAGE_KEY = "isc_utm_attribution_v1";

const TRACKED_PARAM_KEYS = [
  "utm_source",
  "utm_medium",
  "utm_campaign",
  "utm_term",
  "utm_content",
  "gclid",
  "fbclid",
  "msclkid",
] as const;

export type AttributionParams = Partial<
  Record<(typeof TRACKED_PARAM_KEYS)[number], string>
> & {
  landing_url?: string;
  referrer?: string;
};

export function captureAttributionFromWindow(): void {
  if (typeof window === "undefined") return;

  try {
    const searchParams = new URLSearchParams(window.location.search);
    const incoming: AttributionParams = {};
    let hasTrackedParam = false;

    for (const key of TRACKED_PARAM_KEYS) {
      const val = searchParams.get(key);
      if (val && val.trim()) {
        incoming[key] = val.trim();
        hasTrackedParam = true;
      }
    }

    const existingRaw = window.sessionStorage.getItem(ATTRIBUTION_STORAGE_KEY);
    const existing: AttributionParams = existingRaw
      ? (JSON.parse(existingRaw) as AttributionParams)
      : {};

    if (!existing.landing_url) {
      existing.landing_url = window.location.href;
    }
    if (!existing.referrer && document.referrer) {
      existing.referrer = document.referrer;
    }

    const merged: AttributionParams = hasTrackedParam
      ? { ...existing, ...incoming }
      : existing;

    window.sessionStorage.setItem(
      ATTRIBUTION_STORAGE_KEY,
      JSON.stringify(merged)
    );
  } catch {
    // Ignore storage errors in private browsing modes
  }
}

export function getAttribution(): AttributionParams {
  if (typeof window === "undefined") return {};

  try {
    const raw = window.sessionStorage.getItem(ATTRIBUTION_STORAGE_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as AttributionParams;
  } catch {
    return {};
  }
}

/**
 * Builds a `sourceUrl` string (<= 300 chars for `/api/quote` Zod validation)
 * preserving any captured UTM / click-ID query parameters across internal navigation.
 */
export function getSourceUrlWithAttribution(fallbackUrl?: string): string {
  if (typeof window === "undefined") {
    return (fallbackUrl || "https://www.idahosnowco.com").slice(0, 300);
  }

  try {
    const url = new URL(window.location.href);
    const stored = getAttribution();

    for (const key of TRACKED_PARAM_KEYS) {
      const storedVal = stored[key];
      if (storedVal && !url.searchParams.has(key)) {
        url.searchParams.set(key, storedVal);
      }
    }

    const full = url.toString();
    if (full.length <= 300) {
      return full;
    }
    return window.location.href.slice(0, 300);
  } catch {
    return window.location.href.slice(0, 300);
  }
}
