import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  DEFAULT_BRAND_INTAKE_URL,
  LEGACY_SNOW_WEBHOOK_URL,
  buildIdahoSnowCrmPayload,
  isAllowedCrmUrl,
  resolveCrmWebhookSecret,
  resolveCrmWebhookUrl,
  type IdahoSnowCrmInput,
} from "./crmPayload";

const baseInput: IdahoSnowCrmInput = {
  referenceId: "ISC-261234",
  name: "Val Winter",
  phone: "(208) 555-0199",
  email: "val@example.com",
  address: "101 Pine Rd, McCall, ID",
  city: "McCall",
  travelZone: "Zone A",
  roofSize: "1500-2500",
  roofMaterial: "standing-seam-metal",
  roofPitch: "steep-a-frame",
  snowDepth: "2-4-ft",
  addons: ["ice-dam-removal"],
  estimatedLow: 1100,
  estimatedHigh: 1450,
  urgency: "Priority 24-Hour Emergency Dispatch",
  preferredTiming: "Priority 24-Hour Emergency Dispatch",
  flexibleRouteDay: false,
  waiverAccepted: true,
  waiverAcceptedAt: "2026-12-28T19:00:00.000Z",
  smsOptIn: false,
  photoUrl: "https://example.supabase.co/storage/v1/object/public/snow-lead-photos/roof.jpg",
  sourceUrl: "https://idahosnowco.com/quote?utm_source=google",
  notes: "Steep metal cabin roof",
  attribution: { utm_source: "google" },
};

describe("idaho-snow-co CRM payload builder", () => {
  it("preserves strict sms_opt_in=false in both brand-intake and legacy webhook formats", () => {
    const brandPayload = buildIdahoSnowCrmPayload(
      baseInput,
      "https://crm.premiercleaningpro.com/api/webhooks/brand-intake"
    );
    assert.equal(brandPayload.brand, "idaho-snow-co");
    assert.equal(brandPayload.lead_source, "idahosnowco.com/quote");
    assert.equal(brandPayload.sms_opt_in, false);
    assert.equal(brandPayload.estimated_value, 1275);
    const brandMeta = brandPayload.metadata as Record<string, unknown>;
    assert.equal(brandMeta.sms_opt_in, false);
    assert.equal(brandMeta.property_type, "cabin_second_home");
    assert.equal(brandMeta.town, "McCall");
    assert.equal(brandMeta.roof_pitch_or_type, "standing-seam-metal / steep-a-frame");
    assert.equal(brandMeta.wants_monitoring_retainer, false);
    assert.equal(brandMeta.roof_material, "standing-seam-metal");
    assert.equal(brandMeta.waiver_accepted, true);
    assert.deepEqual(brandMeta.photo_urls, [baseInput.photoUrl]);

    const legacyPayload = buildIdahoSnowCrmPayload(
      baseInput,
      "https://crm.premiercleaningpro.com/api/webhooks/idaho-snow-co"
    );
    assert.equal(legacyPayload.brand, "idaho-snow-co");
    assert.equal(legacyPayload.sms_opt_in, false);
    assert.equal(legacyPayload.estimated_value, 1275);
    assert.equal(legacyPayload.wants_monitoring_retainer, false);
  });

  it("sets sms_opt_in=true when opted in, flags property-manager lead_source, and captures monitoring retainer intent", () => {
    const payload = buildIdahoSnowCrmPayload(
      {
        ...baseInput,
        smsOptIn: true,
        propertyType: "vrbo_str",
        town: "Donnelly",
        wantsMonitoringRetainer: true,
        urgency: "property-manager-partner",
        portfolioCount: "6 – 15 Vacation Properties",
      },
      "https://crm.premiercleaningpro.com/api/webhooks/brand-intake"
    );
    assert.equal(payload.sms_opt_in, true);
    assert.equal(payload.lead_source, "idahosnowco.com/property-manager");
    const meta = payload.metadata as Record<string, unknown>;
    assert.equal(meta.property_type, "vrbo_str");
    assert.equal(meta.town, "Donnelly");
    assert.equal(meta.wants_monitoring_retainer, true);
    assert.equal(meta.portfolio_count, "6 – 15 Vacation Properties");
  });

  it("resolves webhook URL and secrets safely for both brand-intake and legacy webhook", () => {
    assert.equal(isAllowedCrmUrl(DEFAULT_BRAND_INTAKE_URL), true);
    assert.equal(isAllowedCrmUrl("http://insecure.example.com/hook"), false);
    assert.equal(resolveCrmWebhookUrl({}), DEFAULT_BRAND_INTAKE_URL);
    assert.equal(
      resolveCrmWebhookUrl({ CRM_INTAKE_SECRET: "intake-sec" }),
      DEFAULT_BRAND_INTAKE_URL
    );
    assert.equal(
      resolveCrmWebhookUrl({ CRM_WEBHOOK_SECRET: "legacy-sec" }),
      LEGACY_SNOW_WEBHOOK_URL
    );
    assert.equal(
      resolveCrmWebhookUrl({ CRM_INTAKE_URL: " https://crm.example.com/api/webhooks/brand-intake " }),
      "https://crm.example.com/api/webhooks/brand-intake"
    );
    assert.equal(
      resolveCrmWebhookSecret(
        { CRM_WEBHOOK_SECRET: "legacy-sec", CRM_INTAKE_SECRET: "intake-sec" },
        LEGACY_SNOW_WEBHOOK_URL
      ),
      "legacy-sec"
    );
    assert.equal(
      resolveCrmWebhookSecret(
        { CRM_WEBHOOK_SECRET: "legacy-sec", CRM_INTAKE_SECRET: "intake-sec" },
        DEFAULT_BRAND_INTAKE_URL
      ),
      "intake-sec"
    );
    assert.equal(
      resolveCrmWebhookSecret({ BRAND_INTAKE_SECRET: " sec-1 " }),
      "sec-1"
    );
  });
});
