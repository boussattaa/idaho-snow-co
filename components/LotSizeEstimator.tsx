"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  Home,
  ShieldCheck,
  Snowflake,
  Sparkles,
} from "lucide-react";

type Mode = "commercial" | "residential";

const COMMERCIAL_TIERS = [
  {
    id: "small-lot",
    label: "Small Retail / Medical Pad",
    sub: "Up to 15,000 sq ft • 15–35 stalls + walkways",
    retainerMonthly: "$690 – $1,050 / mo",
    perPush: "$185 – $290 / push",
    savingsNote: "Guaranteed pre-7 AM zero-tolerance route slot",
  },
  {
    id: "mid-plaza",
    label: "Mid-Size Plaza / HOA Streets",
    sub: "15,000 – 45,000 sq ft • Multi-entry & sidewalks",
    retainerMonthly: "$1,350 – $2,250 / mo",
    perPush: "$360 – $580 / push",
    savingsNote: "Priority loader + sidewalk crew & COI included",
  },
  {
    id: "large-campus",
    label: "Large HOA / Industrial Campus",
    sub: "45,000+ sq ft • Dock aprons, private lanes & salting",
    retainerMonthly: "$2,600 – $4,400 / mo",
    perPush: "$680 – $1,150 / push",
    savingsNote: "Dedicated heavy equipment staged in Treasure Valley",
  },
] as const;

const RESIDENTIAL_TIERS = [
  {
    id: "std-drive",
    label: "Standard 2–3 Car Driveway & Walk",
    sub: "Suburban Boise / Meridian / Nampa / Eagle home",
    retainerMonthly: "$225 – $340 / mo",
    perPush: "$75 – $120 / push",
    savingsNote: "Automatic clearing every 2\" accumulation",
  },
  {
    id: "acreage-drive",
    label: "Extended Acreage / RV Lane",
    sub: "Long private lane, turnaround & entry steps",
    retainerMonthly: "$390 – $620 / mo",
    perPush: "$135 – $225 / push",
    savingsNote: "Staked edges + polymer/rubber cutting edge option",
  },
  {
    id: "cabin-roof",
    label: "Mountain Roof & Ice-Dam Package",
    sub: "McCall, Donnelly, Tamarack, Cascade & Garden Valley",
    retainerMonthly: "$345 – $550 / mo monitoring",
    perPush: "$525 – $1,150 / clearing",
    savingsNote: "Timestamped before/after roof photo proof",
  },
] as const;

const TRIGGERS = [
  { id: "zero", label: '1" Zero-Tolerance (Medical / Retail)', mult: 1.15 },
  { id: "standard", label: '2" Standard Trigger', mult: 1.0 },
  { id: "heavy", label: '3"+ Heavy Storm / On-Demand', mult: 0.9 },
] as const;

export function LotSizeEstimator() {
  const [mode, setMode] = useState<Mode>("commercial");
  const [tierIdx, setTierIdx] = useState<number>(0);
  const [triggerId, setTriggerId] = useState<string>("standard");
  const [deicing, setDeicing] = useState<boolean>(true);

  const tiers = mode === "commercial" ? COMMERCIAL_TIERS : RESIDENTIAL_TIERS;
  const activeTier = tiers[tierIdx] ?? tiers[0];

  return (
    <section
      id="lot-estimator"
      aria-labelledby="lot-estimator-heading"
      className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8"
    >
      <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xl sm:p-10">
        <div className="flex flex-col justify-between gap-6 border-b border-slate-100 pb-7 lg:flex-row lg:items-end">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-3 py-1 text-xs font-extrabold uppercase tracking-wider text-amber-900">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              Treasure Valley &amp; Corridor Quick Estimator
            </span>
            <h2
              id="lot-estimator-heading"
              className="mt-3 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl"
            >
              Commercial Lot vs. Residential Quick Estimator
            </h2>
            <p className="mt-1.5 max-w-2xl text-sm text-slate-600 sm:text-base">
              Compare predictable <strong>Seasonal Priority Retainers</strong> against{" "}
              <strong>Per-Push / Per-Dispatch</strong> rates across Boise, Meridian, Nampa, Eagle,
              and Highway 55.
            </p>
          </div>

          {/* Segmented Mode Toggle */}
          <div
            role="group"
            aria-label="Select commercial lot or residential property"
            className="inline-flex rounded-2xl border border-slate-200 bg-slate-100 p-1 self-start"
          >
            <button
              type="button"
              aria-pressed={mode === "commercial"}
              onClick={() => {
                setMode("commercial");
                setTierIdx(0);
              }}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs sm:text-sm font-extrabold transition-all ${
                mode === "commercial"
                  ? "bg-[#0F172A] text-white shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <Building2 className="h-4 w-4 text-amber-400" aria-hidden="true" />
              <span>Commercial / HOA Lot</span>
            </button>
            <button
              type="button"
              aria-pressed={mode === "residential"}
              onClick={() => {
                setMode("residential");
                setTierIdx(0);
              }}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs sm:text-sm font-extrabold transition-all ${
                mode === "residential"
                  ? "bg-[#0F172A] text-white shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <Home className="h-4 w-4 text-sky-400" aria-hidden="true" />
              <span>Residential / Cabin</span>
            </button>
          </div>
        </div>

        <div className="mt-8 grid gap-8 lg:grid-cols-12">
          {/* Left Tap-Cards */}
          <div className="space-y-6 lg:col-span-7">
            <div>
              <p className="mb-3 text-xs font-extrabold uppercase tracking-wider text-slate-500">
                1. Select {mode === "commercial" ? "Commercial Lot Tier" : "Property Scope"}
              </p>
              <div className="grid gap-3" role="radiogroup" aria-label="Lot or property tier">
                {tiers.map((tier, idx) => {
                  const selected = idx === tierIdx;
                  return (
                    <button
                      key={tier.id}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => setTierIdx(idx)}
                      className={`w-full rounded-2xl border-2 p-4 text-left transition-all ${
                        selected
                          ? "border-sky-500 bg-sky-50/60 shadow-sm"
                          : "border-slate-200 bg-slate-50/50 hover:border-slate-300 hover:bg-white"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm sm:text-base font-extrabold text-slate-900">
                          {tier.label}
                        </span>
                        <CheckCircle2
                          className={`h-5 w-5 shrink-0 ${
                            selected ? "text-sky-600" : "text-slate-300"
                          }`}
                          aria-hidden="true"
                        />
                      </div>
                      <p className="mt-1 text-xs text-slate-600">{tier.sub}</p>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <p className="mb-2 text-xs font-extrabold uppercase tracking-wider text-slate-500">
                  2. Dispatch Trigger Depth
                </p>
                <div className="space-y-2" role="radiogroup" aria-label="Snow trigger depth">
                  {TRIGGERS.map((tr) => {
                    const selected = triggerId === tr.id;
                    return (
                      <button
                        key={tr.id}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        onClick={() => setTriggerId(tr.id)}
                        className={`w-full rounded-xl border px-3.5 py-2.5 text-left text-xs font-bold transition-colors ${
                          selected
                            ? "border-[#0F172A] bg-[#0F172A] text-white"
                            : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                        }`}
                      >
                        {tr.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <p className="mb-2 text-xs font-extrabold uppercase tracking-wider text-slate-500">
                  3. Ice Mitigation &amp; Pretreatment
                </p>
                <button
                  type="button"
                  aria-pressed={deicing}
                  onClick={() => setDeicing((prev) => !prev)}
                  className={`w-full rounded-2xl border-2 p-4 text-left transition-all ${
                    deicing
                      ? "border-emerald-500 bg-emerald-50/70"
                      : "border-slate-200 bg-slate-50"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs sm:text-sm font-extrabold text-slate-900">
                      Include Ice-Melt &amp; Walkways
                    </span>
                    <Snowflake
                      className={`h-4 w-4 ${deicing ? "text-emerald-600" : "text-slate-400"}`}
                      aria-hidden="true"
                    />
                  </div>
                  <p className="mt-1.5 text-xs text-slate-600 leading-relaxed">
                    {deicing
                      ? "Concrete-safe ice melt applied to entries, ADA ramps & walkways."
                      : "Plow / snow clearing only — tap to add ice-melt application."}
                  </p>
                </button>
              </div>
            </div>
          </div>

          {/* Right Side-by-Side Seasonal Retainer vs Per-Push Comparison */}
          <div className="lg:col-span-5 flex flex-col justify-between rounded-3xl bg-[#0F172A] p-6 text-white shadow-xl">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-sky-400">
                  Instant Rate Comparison
                </span>
                <span className="rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-[11px] font-extrabold text-emerald-300">
                  Slots Open
                </span>
              </div>

              {/* Option A: Seasonal Retainer */}
              <div className="rounded-2xl border-2 border-amber-400/70 bg-slate-900 p-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold uppercase tracking-wider text-amber-300">
                    Seasonal Priority Retainer
                  </span>
                  <span className="rounded-md bg-amber-500 px-2 py-0.5 text-[10px] font-black text-slate-950">
                    MOST POPULAR
                  </span>
                </div>
                <p className="mt-2 text-2xl font-black text-white">{activeTier.retainerMonthly}</p>
                <p className="mt-1 text-xs text-slate-300">{activeTier.savingsNote}</p>
                <ul className="mt-3 space-y-1 text-xs text-slate-300">
                  <li className="flex items-center gap-1.5">
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                    <span>Guaranteed route capacity during major Treasure Valley storms</span>
                  </li>
                  <li className="flex items-center gap-1.5">
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                    <span>
                      {deicing
                        ? "Includes entry & sidewalk ice-melt pretreatment"
                        : "Add ice-melt anytime per storm"}
                    </span>
                  </li>
                </ul>
              </div>

              {/* Option B: Per-Push */}
              <div className="rounded-2xl border border-slate-700 bg-slate-900/60 p-4">
                <span className="text-xs font-bold uppercase tracking-wider text-sky-300">
                  Per-Push / Per-Dispatch Option
                </span>
                <p className="mt-1.5 text-xl font-extrabold text-white">{activeTier.perPush}</p>
                <p className="mt-1 text-xs text-slate-400">
                  Pay only when snow hits your trigger threshold ({TRIGGERS.find((t) => t.id === triggerId)?.label}).
                </p>
              </div>
            </div>

            <div className="mt-6 space-y-3 pt-4 border-t border-slate-800">
              {mode === "commercial" ? (
                <Link
                  href="/property-managers"
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-amber-500 px-5 py-3.5 text-sm font-extrabold text-slate-950 shadow-lg hover:bg-amber-400 transition-colors"
                >
                  <span>Reserve Commercial / HOA Route Slot</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              ) : (
                <a
                  href="#quote-calculator"
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-sky-400 px-5 py-3.5 text-sm font-extrabold text-slate-950 shadow-lg hover:bg-sky-300 transition-colors"
                >
                  <span>Customize Exact 3-Step Quote Below</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </a>
              )}
              <p className="text-center text-[11px] text-slate-400 flex items-center justify-center gap-1">
                <ShieldCheck className="h-3.5 w-3.5 text-sky-400 shrink-0" aria-hidden="true" />
                <span>Illustrative ballpark ranges; exact site map confirmed free within 24 hrs.</span>
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
