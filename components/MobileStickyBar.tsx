"use client";

import Link from "next/link";
import { Calculator, Phone } from "lucide-react";
import { trackPhoneClick } from "@/lib/analytics";
import { SITE_CONFIG } from "@/lib/services";

export function MobileStickyBar() {
  return (
    <div
      className="fixed inset-x-0 bottom-0 z-50 border-t border-slate-700/90 bg-[#0F172A]/95 px-3 pt-2.5 pb-[calc(0.65rem+env(safe-area-inset-bottom))] shadow-[0_-8px_30px_rgba(2,6,23,0.55)] backdrop-blur-md md:hidden"
      role="region"
      aria-label="Quick mobile actions"
    >
      <div className="mx-auto grid max-w-md grid-cols-2 gap-2.5">
        <a
          href="tel:+12089654285"
          onClick={() => trackPhoneClick("mobile_sticky_bar")}
          aria-label={`Call Now at ${SITE_CONFIG.phoneDisplay}`}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-amber-500 px-2.5 py-2.5 text-slate-950 shadow-lg shadow-amber-500/20 hover:bg-amber-400 active:scale-[0.99] transition-colors"
        >
          <Phone className="h-4 w-4 shrink-0" />
          <span className="flex flex-col items-start leading-tight">
            <span className="text-xs font-extrabold">Call Now</span>
            <span className="text-[11px] font-bold">{SITE_CONFIG.phoneDisplay}</span>
          </span>
        </a>

        <Link
          href="/quote"
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-sky-400 px-3 py-2.5 text-xs font-extrabold text-slate-950 shadow-lg shadow-sky-400/20 hover:bg-sky-300 active:scale-[0.99] transition-colors sm:text-sm"
        >
          <Calculator className="h-4 w-4 shrink-0" />
          <span>Get Instant Quote</span>
        </Link>
      </div>
    </div>
  );
}
