import { NextRequest, NextResponse } from "next/server";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import {
  calculateSnowQuote,
  formatCurrency,
  type QuoteAddonId,
  type RoofMaterialId,
  type RoofPitchId,
  type RoofSizeId,
  type SnowDepthId,
} from "@/lib/pricing";
import { getLocationBySlug } from "@/lib/locations";
import { SITE_CONFIG } from "@/lib/services";
import {
  LEAD_PHOTO_TYPE_ERROR,
  validateLeadPhotoDataUrl,
  type ValidatedLeadPhoto,
} from "@/lib/lead-photos";
import {
  buildCustomerEmailHtml,
  buildDispatchEmailHtml,
} from "@/lib/quote-email";
import { toSafeHttpUrl } from "@/lib/html";
import {
  buildIdahoSnowCrmPayload,
  isAllowedCrmUrl,
  resolveCrmWebhookSecret,
  resolveCrmWebhookUrl,
} from "@/lib/crmPayload";

const quoteSubmissionSchema = z.object({
  locationSlug: z.string().min(2, "Please select a service location."),
  roofSize: z.enum(["under-1500", "1500-2500", "2500-4000", "4000-plus"]),
  roofMaterial: z.enum([
    "standing-seam-metal",
    "architectural-shingle",
    "cedar-wood-shake",
    "flat-low-slope",
  ]),
  roofPitch: z.enum(["low-walkable", "moderate", "steep-a-frame"]),
  snowDepth: z.enum(["1-2-ft", "2-4-ft", "4-plus-ft"]),
  addons: z
    .array(
      z.enum([
        "ice-dam-removal",
        "deck-porch-walkway",
        "priority-24hr-dispatch",
        "seasonal-cabin-monitoring",
      ])
    )
    .default([]),
  flexibleRouteDay: z.boolean().default(false),
  propertyType: z
    .enum(["primary_home", "cabin_second_home", "vrbo_str", "commercial"])
    .optional(),
  property_type: z
    .enum(["primary_home", "cabin_second_home", "vrbo_str", "commercial"])
    .optional(),
  wantsMonitoringRetainer: z.boolean().optional().default(false),
  wants_monitoring_retainer: z.boolean().optional(),
  waiverAccepted: z.literal(true, {
    errorMap: () => ({
      message:
        "You must accept the roof-clearing liability waiver to schedule.",
    }),
  }),
  smsOptIn: z.boolean().optional().default(false),
  sms_opt_in: z.boolean().optional(),
  portfolioCount: z.string().trim().max(120).optional().nullable(),
  attribution: z.record(z.string(), z.unknown()).optional(),
  name: z.string().trim().min(2, "Please enter your full name.").max(120),
  phone: z
    .string()
    .trim()
    .min(7, "Please enter a valid callback phone number.")
    .max(30),
  email: z.string().trim().email("Please enter a valid email address.").max(160),
  propertyAddress: z
    .string()
    .trim()
    .min(4, "Please enter the cabin or property address.")
    .max(240),
  preferredTiming: z
    .string()
    .trim()
    .min(2, "Please choose your preferred service timing.")
    .max(120),
  urgency: z.string().trim().max(120).optional().nullable(),
  sourceUrl: z.string().trim().max(600).optional().nullable(),
  photoName: z.string().max(180).optional().nullable(),
  photoDataUrl: z.string().max(3_500_000).optional().nullable(),
  notes: z.string().max(1600).optional().nullable(),
});

function generateReferenceId(): string {
  const randomDigits = Math.floor(1000 + Math.random() * 9000);
  const year = new Date().getFullYear().toString().slice(-2);
  return `ISC-${year}${randomDigits}`;
}

function getSupabaseServerClient(): SupabaseClient | null {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseKey) {
    return null;
  }

  return createClient(supabaseUrl, supabaseKey, {
    auth: { persistSession: false },
  });
}

async function uploadPhotoToStorage(
  supabase: SupabaseClient | null,
  referenceId: string,
  photo: ValidatedLeadPhoto | null,
  photoName?: string | null
): Promise<string | null> {
  if (!supabase || !photo) return null;

  const safeBaseName = (photoName || `roof.${photo.extension}`)
    .replace(/[^a-zA-Z0-9._-]/g, "-")
    .slice(-48);
  const objectPath = `leads/${referenceId}-${Date.now()}-${safeBaseName || `roof.${photo.extension}`}`;

  try {
    const buffer = Buffer.from(photo.bytes);
    const { error } = await supabase.storage
      .from("snow-lead-photos")
      .upload(objectPath, buffer, {
        contentType: photo.mimeType,
        upsert: false,
      });

    if (error) {
      console.warn("[IdahoSnowCo] Storage photo upload warning:", error.message);
      return null;
    }

    const { data: publicUrlData } = supabase.storage
      .from("snow-lead-photos")
      .getPublicUrl(objectPath);

    return toSafeHttpUrl(publicUrlData.publicUrl);
  } catch (err) {
    console.warn("[IdahoSnowCo] Storage upload exception:", err);
    return null;
  }
}

async function storeInSupabase(
  supabase: SupabaseClient | null,
  payload: {
    referenceId: string;
    parsed: z.infer<typeof quoteSubmissionSchema>;
    locationName: string;
    quoteLow: number;
    quoteHigh: number;
    photoUrl: string | null;
    photoDataUrl: string | null;
    flexibleRouteDay: boolean;
    waiverAcceptedAt: string;
  }
): Promise<{ stored: boolean; error?: string }> {
  if (!supabase) {
    return { stored: false };
  }

  const baseInsert = {
    reference_id: payload.referenceId,
    name: payload.parsed.name,
    phone: payload.parsed.phone,
    email: payload.parsed.email,
    property_address: payload.parsed.propertyAddress,
    preferred_timing: payload.parsed.preferredTiming,
    location_slug: payload.parsed.locationSlug,
    location_name: payload.locationName,
    roof_size: payload.parsed.roofSize,
    roof_material: payload.parsed.roofMaterial,
    roof_pitch: payload.parsed.roofPitch,
    snow_depth: payload.parsed.snowDepth,
    addons: payload.parsed.addons,
    estimated_low: payload.quoteLow,
    estimated_high: payload.quoteHigh,
    photo_name: payload.parsed.photoName || null,
    photo_data_url: payload.photoUrl ? null : payload.photoDataUrl,
    notes: payload.parsed.notes || null,
    status: "new",
    source: payload.parsed.sourceUrl || "website-quote-calculator",
  };

  let { error } = await supabase.from("snow_leads").insert({
    ...baseInsert,
    photo_url: payload.photoUrl,
    flexible_route_day: payload.flexibleRouteDay,
    waiver_accepted: true,
    waiver_accepted_at: payload.waiverAcceptedAt,
  });

  // Fallback if 002 or 003 migrations haven't been run yet
  if (
    error &&
    (error.message.includes("photo_url") ||
      error.message.includes("flexible_route_day") ||
      error.message.includes("waiver_accepted"))
  ) {
    const retry = await supabase.from("snow_leads").insert(baseInsert);
    error = retry.error;
  }

  if (error) {
    return { stored: false, error: error.message };
  }

  return { stored: true };
}

async function sendResendEmail(payload: {
  referenceId: string;
  parsed: z.infer<typeof quoteSubmissionSchema>;
  locationName: string;
  quoteLow: number;
  quoteHigh: number;
  photoUrl: string | null;
  flexibleRouteDay: boolean;
  waiverAcceptedAt: string;
  skipCustomerEmail?: boolean;
}): Promise<void> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    console.warn("[IdahoSnowCo] RESEND_API_KEY is not set; skipping email notification.");
    return;
  }

  const fromAddress =
    process.env.RESEND_FROM_EMAIL ||
    "Idaho Snow Co. <alex@premiercleaningpro.com>";
  const toEmail = process.env.NOTIFICATION_EMAIL || "Boussattaa@gmail.com";
  const estimateString = `${formatCurrency(payload.quoteLow)} – ${formatCurrency(payload.quoteHigh)}`;

  const addonsList =
    payload.parsed.addons.length > 0
      ? payload.parsed.addons.join(", ")
      : "None selected";

  const emailFields = {
    referenceId: payload.referenceId,
    name: payload.parsed.name,
    phone: payload.parsed.phone,
    email: payload.parsed.email,
    locationName: payload.locationName,
    propertyAddress: payload.parsed.propertyAddress,
    timing: payload.parsed.urgency || payload.parsed.preferredTiming,
    flexibleRouteDay: payload.flexibleRouteDay,
    waiverAcceptedAt: payload.waiverAcceptedAt,
    smsOptIn: payload.parsed.smsOptIn === true || payload.parsed.sms_opt_in === true,
    roofSize: payload.parsed.roofSize,
    roofMaterial: payload.parsed.roofMaterial,
    roofPitch: payload.parsed.roofPitch,
    snowDepth: payload.parsed.snowDepth,
    addonsList,
    photoUrl: payload.photoUrl,
    photoName: payload.parsed.photoName || null,
    notes: payload.parsed.notes || null,
    estimateString,
  };

  const dispatchHtml = buildDispatchEmailHtml(emailFields);

  const dispatchRes = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: fromAddress,
      to: [toEmail],
      reply_to: payload.parsed.email,
      subject: `[${payload.referenceId}] ${payload.locationName} Snow Quote (${estimateString}) — ${payload.parsed.name}`,
      html: dispatchHtml,
    }),
    signal: AbortSignal.timeout(10_000),
  });

  if (!dispatchRes.ok) {
    const errText = await dispatchRes.text();
    console.error("[IdahoSnowCo] Resend dispatch email error:", dispatchRes.status, errText);
  }

  // Send customer confirmation receipt only when CRM Speed-to-Lead did not already handle it
  if (!payload.skipCustomerEmail && payload.parsed.email.toLowerCase() !== toEmail.toLowerCase()) {
    const customerHtml = buildCustomerEmailHtml(emailFields);

    const customerRes = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: fromAddress,
        to: [payload.parsed.email],
        reply_to: toEmail,
        subject: `Quote Confirmed (${payload.referenceId}): ${estimateString} — Idaho Snow Co.`,
        html: customerHtml,
      }),
      signal: AbortSignal.timeout(10_000),
    });

    if (!customerRes.ok) {
      const errText = await customerRes.text();
      console.error("[IdahoSnowCo] Resend customer email error:", customerRes.status, errText);
    }
  }
}

async function sendTwilioSms(payload: {
  referenceId: string;
  parsed: z.infer<typeof quoteSubmissionSchema>;
  locationName: string;
  quoteLow: number;
  quoteHigh: number;
  photoUrl: string | null;
  flexibleRouteDay: boolean;
  waiverAcceptedAt: string;
}): Promise<void> {
  const sid = process.env.TWILIO_ACCOUNT_SID;
  const token = process.env.TWILIO_AUTH_TOKEN;
  const from = process.env.TWILIO_FROM_NUMBER;
  const to = process.env.TWILIO_TO_NUMBER || "+12089654285";

  if (!sid || !token || !from) return;

  const estimateString = `${formatCurrency(payload.quoteLow)}-${formatCurrency(payload.quoteHigh)}`;
  const safePhotoUrl = toSafeHttpUrl(payload.photoUrl);
  const body = [
    `[IDAHO SNOW CO LEAD] (${payload.referenceId})`,
    `${payload.parsed.name} | ${payload.parsed.phone}`,
    `${payload.locationName}: ${payload.parsed.propertyAddress}`,
    `Est: ${estimateString}${payload.flexibleRouteDay ? " (-10% Route-Day)" : ""} | ${payload.parsed.snowDepth} | ${payload.parsed.urgency || payload.parsed.preferredTiming}`,
    `Waiver Accepted: Yes (${payload.waiverAcceptedAt})`,
    safePhotoUrl ? `Photo: ${safePhotoUrl}` : null,
  ]
    .filter(Boolean)
    .join("\n");

  const auth = Buffer.from(`${sid}:${token}`).toString("base64");
  const form = new URLSearchParams({
    To: to,
    From: from,
    Body: body,
  });

  await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, {
    method: "POST",
    headers: {
      Authorization: `Basic ${auth}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: form.toString(),
  });
}

async function forwardToCrmWebhook(payload: {
  referenceId: string;
  parsed: z.infer<typeof quoteSubmissionSchema>;
  locationName: string;
  travelZoneName: string;
  quoteLow: number;
  quoteHigh: number;
  photoUrl: string | null;
  sourceUrl: string;
  flexibleRouteDay: boolean;
  waiverAcceptedAt: string;
}): Promise<boolean> {
  const webhookUrl = resolveCrmWebhookUrl();
  if (!isAllowedCrmUrl(webhookUrl)) {
    console.error("[IdahoSnowCo] Invalid CRM webhook URL (must be https or localhost http)");
    return false;
  }

  const webhookSecret = resolveCrmWebhookSecret(process.env, webhookUrl);
  if (!webhookSecret) {
    console.warn("[IdahoSnowCo] CRM webhook secret not configured; skipping CRM forward.");
    return false;
  }

  const urgencyValue = payload.parsed.urgency || payload.parsed.preferredTiming;
  const smsOptIn = payload.parsed.smsOptIn === true || payload.parsed.sms_opt_in === true;
  const propertyType = payload.parsed.propertyType || payload.parsed.property_type || "cabin_second_home";
  const wantsMonitoringRetainer =
    payload.parsed.wantsMonitoringRetainer === true ||
    payload.parsed.wants_monitoring_retainer === true ||
    payload.parsed.addons.includes("seasonal-cabin-monitoring");

  const body = buildIdahoSnowCrmPayload(
    {
      referenceId: payload.referenceId,
      name: payload.parsed.name,
      phone: payload.parsed.phone,
      email: payload.parsed.email,
      address: payload.parsed.propertyAddress,
      city: payload.locationName,
      town: payload.locationName,
      propertyType,
      wantsMonitoringRetainer,
      travelZone: payload.travelZoneName,
      roofSize: payload.parsed.roofSize,
      roofMaterial: payload.parsed.roofMaterial,
      roofPitch: payload.parsed.roofPitch,
      snowDepth: payload.parsed.snowDepth,
      addons: payload.parsed.addons,
      estimatedLow: payload.quoteLow,
      estimatedHigh: payload.quoteHigh,
      urgency: urgencyValue,
      preferredTiming: payload.parsed.preferredTiming,
      flexibleRouteDay: payload.flexibleRouteDay,
      waiverAccepted: true,
      waiverAcceptedAt: payload.waiverAcceptedAt,
      smsOptIn,
      photoUrl: payload.photoUrl,
      sourceUrl: payload.sourceUrl,
      notes: payload.parsed.notes || null,
      portfolioCount: payload.parsed.portfolioCount || null,
      attribution: payload.parsed.attribution,
    },
    webhookUrl
  );

  try {
    const res = await fetch(webhookUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-webhook-secret": webhookSecret,
      },
      body: JSON.stringify(body),
      redirect: "error",
      signal: AbortSignal.timeout(15_000),
    });

    if (!res.ok) {
      const text = await res.text().catch(() => "");
      console.error("[IdahoSnowCo] CRM webhook rejected lead:", res.status, text.slice(0, 300));
      return false;
    }
    return true;
  } catch (err) {
    console.error("[IdahoSnowCo] CRM webhook request failed:", err);
    return false;
  }
}

export async function POST(request: NextRequest) {
  try {
    const rawBody = await request.json();
    const validation = quoteSubmissionSchema.safeParse(rawBody);

    if (!validation.success) {
      const firstIssue = validation.error.issues[0];
      return NextResponse.json(
        {
          success: false,
          error: firstIssue?.message || "Please check all required fields.",
          issues: validation.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const parsed = validation.data;
    const location = getLocationBySlug(parsed.locationSlug);
    const locationName = location?.name || parsed.locationSlug;

    const calculated = calculateSnowQuote({
      locationSlug: parsed.locationSlug,
      roofSize: parsed.roofSize as RoofSizeId,
      roofMaterial: parsed.roofMaterial as RoofMaterialId,
      roofPitch: parsed.roofPitch as RoofPitchId,
      snowDepth: parsed.snowDepth as SnowDepthId,
      addons: parsed.addons as QuoteAddonId[],
      flexibleRouteDay: parsed.flexibleRouteDay,
    });

    const flexibleRouteDay = calculated.flexibleRouteDayApplied;
    const waiverAcceptedAt = new Date().toISOString();

    let validatedPhoto: ValidatedLeadPhoto | null = null;
    if (parsed.photoDataUrl) {
      const photoValidation = validateLeadPhotoDataUrl(
        parsed.photoDataUrl,
        parsed.photoName
      );
      if (!photoValidation.ok) {
        return NextResponse.json(
          {
            success: false,
            error: photoValidation.error || LEAD_PHOTO_TYPE_ERROR,
          },
          { status: 400 }
        );
      }
      validatedPhoto = photoValidation.photo;
    }

    const referenceId = generateReferenceId();
    const supabase = getSupabaseServerClient();
    const photoUrl = await uploadPhotoToStorage(
      supabase,
      referenceId,
      validatedPhoto,
      parsed.photoName
    );
    const storedPhotoDataUrl =
      !photoUrl && validatedPhoto
        ? `data:${validatedPhoto.mimeType};base64,${Buffer.from(validatedPhoto.bytes).toString("base64")}`
        : null;

    const dbResult = await storeInSupabase(supabase, {
      referenceId,
      parsed,
      locationName,
      quoteLow: calculated.low,
      quoteHigh: calculated.high,
      photoUrl,
      photoDataUrl: storedPhotoDataUrl,
      flexibleRouteDay,
      waiverAcceptedAt,
    });

    if (dbResult.error) {
      console.error("[IdahoSnowCo] Supabase insert notice:", dbResult.error);
    }

    const sourceUrl =
      parsed.sourceUrl ||
      request.headers.get("referer") ||
      `${SITE_CONFIG.domain}/quote`;

    const [crmOutcome] = await Promise.allSettled([
      forwardToCrmWebhook({
        referenceId,
        parsed,
        locationName,
        travelZoneName: calculated.travelZone.name,
        quoteLow: calculated.low,
        quoteHigh: calculated.high,
        photoUrl,
        sourceUrl,
        flexibleRouteDay,
        waiverAcceptedAt,
      }),
      sendTwilioSms({
        referenceId,
        parsed,
        locationName,
        quoteLow: calculated.low,
        quoteHigh: calculated.high,
        photoUrl,
        flexibleRouteDay,
        waiverAcceptedAt,
      }),
    ]);

    const crmOk = crmOutcome.status === "fulfilled" && crmOutcome.value === true;

    await sendResendEmail({
      referenceId,
      parsed,
      locationName,
      quoteLow: calculated.low,
      quoteHigh: calculated.high,
      photoUrl,
      flexibleRouteDay,
      waiverAcceptedAt,
      skipCustomerEmail: crmOk,
    }).catch((err) => console.error("[IdahoSnowCo] Resend email error:", err));

    return NextResponse.json({
      success: true,
      referenceId,
      photoUrl,
      flexibleRouteDay,
      waiverAcceptedAt,
      estimate: {
        low: calculated.low,
        high: calculated.high,
      },
      locationName,
      message: `Quote ${referenceId} locked for ${locationName}. Dispatch confirmation sent.`,
    });
  } catch (error) {
    console.error("[IdahoSnowCo] /api/quote unexpected error:", error);
    return NextResponse.json(
      {
        success: false,
        error:
          "Unable to process your quote request right now. Please call (208) 965-4285 for immediate dispatch.",
      },
      { status: 500 }
    );
  }
}
