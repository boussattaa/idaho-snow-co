export interface IdahoSnowCrmInput {
  referenceId: string;
  name: string;
  phone: string;
  email: string;
  address: string;
  city: string;
  town?: string;
  propertyType?: "primary_home" | "cabin_second_home" | "vrbo_str" | "commercial";
  wantsMonitoringRetainer?: boolean;
  travelZone: string;
  roofSize: string;
  roofMaterial: string;
  roofPitch: string;
  snowDepth: string;
  addons: string[];
  estimatedLow: number;
  estimatedHigh: number;
  urgency: string;
  preferredTiming: string;
  flexibleRouteDay: boolean;
  waiverAccepted: boolean;
  waiverAcceptedAt: string;
  smsOptIn: boolean;
  photoUrl: string | null;
  sourceUrl: string;
  notes: string | null;
  portfolioCount?: string | null;
  attribution?: Record<string, unknown>;
}

export function isAllowedCrmUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === "https:") return true;
    return (
      parsed.protocol === "http:" &&
      (parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1")
    );
  } catch {
    return false;
  }
}

export const DEFAULT_BRAND_INTAKE_URL =
  "https://crm.premiercleaningpro.com/api/webhooks/brand-intake";
export const LEGACY_SNOW_WEBHOOK_URL =
  "https://crm.premiercleaningpro.com/api/webhooks/idaho-snow-co";

export function resolveCrmWebhookUrl(
  env: Record<string, string | undefined> = process.env
): string {
  const intakeUrl = env.CRM_INTAKE_URL?.trim();
  if (intakeUrl) return intakeUrl;

  const webhookUrl = env.CRM_WEBHOOK_URL?.trim();
  if (webhookUrl) return webhookUrl;

  const hasLegacySecret = Boolean(env.CRM_WEBHOOK_SECRET?.trim());
  const hasIntakeSecret = Boolean(
    env.CRM_INTAKE_SECRET?.trim() || env.BRAND_INTAKE_SECRET?.trim()
  );
  if (hasLegacySecret && !hasIntakeSecret) {
    return LEGACY_SNOW_WEBHOOK_URL;
  }

  return DEFAULT_BRAND_INTAKE_URL;
}

export function resolveCrmWebhookSecret(
  env: Record<string, string | undefined> = process.env,
  webhookUrl?: string
): string {
  if (webhookUrl?.includes("/api/webhooks/idaho-snow-co")) {
    return (
      env.CRM_WEBHOOK_SECRET?.trim() ||
      env.CRM_INTAKE_SECRET?.trim() ||
      env.BRAND_INTAKE_SECRET?.trim() ||
      ""
    );
  }

  return (
    env.CRM_INTAKE_SECRET?.trim() ||
    env.BRAND_INTAKE_SECRET?.trim() ||
    env.CRM_WEBHOOK_SECRET?.trim() ||
    ""
  );
}

export function buildIdahoSnowCrmPayload(
  input: IdahoSnowCrmInput,
  webhookUrl: string
): Record<string, unknown> {
  const smsOptIn = input.smsOptIn === true;
  const estimatedValue = Math.round((input.estimatedLow + input.estimatedHigh) / 2);
  const isB2BPartner = input.urgency.toLowerCase().includes("property-manager");
  const leadSource = isB2BPartner
    ? "idahosnowco.com/property-manager"
    : "idahosnowco.com/quote";
  const photoUrls = input.photoUrl ? [input.photoUrl] : [];
  const wantsMonitoringRetainer =
    input.wantsMonitoringRetainer === true ||
    input.addons.includes("seasonal-cabin-monitoring");
  const town = input.town || input.city;
  const roofPitchOrType = `${input.roofMaterial} / ${input.roofPitch}`;

  const metadata: Record<string, unknown> = {
    property_type: input.propertyType || "cabin_second_home",
    town,
    travel_zone: input.travelZone,
    roof_size: input.roofSize,
    roof_material: input.roofMaterial,
    roof_pitch: input.roofPitch,
    roof_pitch_or_type: roofPitchOrType,
    snow_depth: input.snowDepth,
    addons: input.addons,
    wants_monitoring_retainer: wantsMonitoringRetainer,
    estimated_low: input.estimatedLow,
    estimated_high: input.estimatedHigh,
    estimated_value: estimatedValue,
    urgency: input.urgency,
    preferred_timing: input.preferredTiming,
    flexible_route_day: input.flexibleRouteDay === true,
    waiver_accepted: input.waiverAccepted === true,
    waiver_accepted_at: input.waiverAcceptedAt,
    photo_url: input.photoUrl,
    ...(photoUrls.length > 0 ? { photo_urls: photoUrls } : {}),
    ...(input.portfolioCount ? { portfolio_count: input.portfolioCount } : {}),
    ...(input.notes ? { notes: input.notes } : {}),
    sms_opt_in: smsOptIn,
  };

  if (webhookUrl.includes("/brand-intake")) {
    return {
      brand: "idaho-snow-co",
      lead_source: leadSource,
      name: input.name,
      phone: input.phone,
      email: input.email,
      address: input.address,
      city: input.city,
      service: isB2BPartner ? "Property Manager Multi-Cabin Route" : "Roof Snow Removal",
      message: input.notes || undefined,
      source_url: input.sourceUrl.slice(0, 600),
      reference_id: input.referenceId,
      photo_url: input.photoUrl || undefined,
      estimated_low: input.estimatedLow,
      estimated_high: input.estimatedHigh,
      estimated_value: estimatedValue,
      sms_opt_in: smsOptIn,
      metadata,
      extra: metadata,
      ...(input.attribution ? { attribution: input.attribution } : {}),
    };
  }

  return {
    brand: "idaho-snow-co",
    lead_source: leadSource,
    reference_id: input.referenceId,
    name: input.name,
    phone: input.phone,
    email: input.email,
    address: input.address,
    city: input.city,
    town,
    property_type: input.propertyType || "cabin_second_home",
    travel_zone: input.travelZone,
    roof_size: input.roofSize,
    roof_material: input.roofMaterial,
    roof_pitch: input.roofPitch,
    roof_pitch_or_type: roofPitchOrType,
    snow_depth: input.snowDepth,
    addons: input.addons,
    wants_monitoring_retainer: wantsMonitoringRetainer,
    estimated_low: input.estimatedLow,
    estimated_high: input.estimatedHigh,
    estimated_value: estimatedValue,
    urgency: input.urgency,
    flexible_route_day: input.flexibleRouteDay === true,
    waiver_accepted: input.waiverAccepted === true,
    waiver_accepted_at: input.waiverAcceptedAt,
    sms_opt_in: smsOptIn,
    photo_url: input.photoUrl,
    photo_urls: photoUrls,
    source_url: input.sourceUrl.slice(0, 600),
    notes: input.notes,
    ...(input.attribution ? { attribution: input.attribution } : {}),
    metadata,
  };
}
