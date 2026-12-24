"use client";

import { useEffect } from "react";
import { captureAttributionFromWindow } from "@/lib/attribution";

export function AttributionTracker() {
  useEffect(() => {
    captureAttributionFromWindow();
  }, []);

  return null;
}
