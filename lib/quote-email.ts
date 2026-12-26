import { escapeHtml, escapeHtmlUrl } from "./html";

export type QuoteEmailFields = {
  referenceId: string;
  name: string;
  phone: string;
  email: string;
  locationName: string;
  propertyAddress: string;
  timing: string;
  flexibleRouteDay: boolean;
  waiverAcceptedAt: string;
  smsOptIn: boolean;
  roofSize: string;
  roofMaterial: string;
  roofPitch: string;
  snowDepth: string;
  addonsList: string;
  photoUrl: string | null;
  photoName: string | null;
  notes: string | null;
  estimateString: string;
};

export function buildDispatchEmailHtml(fields: QuoteEmailFields): string {
  const safePhotoUrl = escapeHtmlUrl(fields.photoUrl);
  const photoCell = safePhotoUrl
    ? `<a href="${safePhotoUrl}">View Uploaded Photo</a>`
    : escapeHtml(fields.photoName || "None");

  return `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 620px; margin: 0 auto; color: #0F172A;">
      <div style="background: #0F172A; color: #F8FAFC; padding: 20px 24px; border-radius: 12px 12px 0 0;">
        <p style="margin: 0; font-size: 12px; letter-spacing: 0.08em; text-transform: uppercase; color: #38BDF8;">Idaho Snow Co. Dispatch Alert</p>
        <h1 style="margin: 6px 0 0; font-size: 20px;">New Quote Locked: ${escapeHtml(fields.estimateString)}</h1>
      </div>
      <div style="border: 1px solid #E2E8F0; border-top: none; padding: 24px; border-radius: 0 0 12px 12px; background: #FFFFFF;">
        <p style="margin-top: 0;"><strong>Reference:</strong> ${escapeHtml(fields.referenceId)}</p>
        <table style="width: 100%; border-collapse: collapse; font-size: 14px;">
          <tr><td style="padding: 6px 0; color: #475569;">Customer</td><td style="padding: 6px 0;"><strong>${escapeHtml(fields.name)}</strong></td></tr>
          <tr><td style="padding: 6px 0; color: #475569;">Phone</td><td style="padding: 6px 0;"><strong>${escapeHtml(fields.phone)}</strong></td></tr>
          <tr><td style="padding: 6px 0; color: #475569;">Email</td><td style="padding: 6px 0;">${escapeHtml(fields.email)}</td></tr>
          <tr><td style="padding: 6px 0; color: #475569;">Area</td><td style="padding: 6px 0;"><strong>${escapeHtml(fields.locationName)}</strong></td></tr>
          <tr><td style="padding: 6px 0; color: #475569;">Address</td><td style="padding: 6px 0;">${escapeHtml(fields.propertyAddress)}</td></tr>
          <tr><td style="padding: 6px 0; color: #475569;">Timing / Urgency</td><td style="padding: 6px 0;">${escapeHtml(fields.timing)}</td></tr>
          <tr><td style="padding: 6px 0; color: #475569;">Route-Day Discount</td><td style="padding: 6px 0;">${
            fields.flexibleRouteDay ? "Yes (-10% Fri–Sun Corridor Run)" : "No"
          }</td></tr>
          <tr><td style="padding: 6px 0; color: #475569;">Waiver Accepted</td><td style="padding: 6px 0;">Yes (${escapeHtml(fields.waiverAcceptedAt)})</td></tr>
          <tr><td style="padding: 6px 0; color: #475569;">SMS Opt-In</td><td style="padding: 6px 0;">${
            fields.smsOptIn ? "Yes (opted in)" : "No (not opted in)"
          }</td></tr>
          <tr><td style="padding: 6px 0; color: #475569;">Roof Specs</td><td style="padding: 6px 0;">${escapeHtml(fields.roofSize)} | ${escapeHtml(fields.roofMaterial)} | ${escapeHtml(fields.roofPitch)} | ${escapeHtml(fields.snowDepth)}</td></tr>
          <tr><td style="padding: 6px 0; color: #475569;">Add-ons</td><td style="padding: 6px 0;">${escapeHtml(fields.addonsList)}</td></tr>
          <tr><td style="padding: 6px 0; color: #475569;">Photo</td><td style="padding: 6px 0;">${photoCell}</td></tr>
        </table>
        ${
          fields.notes
            ? `<p style="margin-top: 16px; padding: 12px; background: #F8FAFC; border-radius: 8px; font-size: 14px;"><strong>Notes:</strong> ${escapeHtml(fields.notes)}</p>`
            : ""
        }
      </div>
    </div>
  `;
}

export function buildCustomerEmailHtml(fields: QuoteEmailFields): string {
  return `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 620px; margin: 0 auto; color: #0F172A;">
        <div style="background: #0F172A; color: #F8FAFC; padding: 20px 24px; border-radius: 12px 12px 0 0;">
          <p style="margin: 0; font-size: 12px; letter-spacing: 0.08em; text-transform: uppercase; color: #38BDF8;">Idaho Snow Co.</p>
          <h1 style="margin: 6px 0 0; font-size: 20px;">Your Quote Is Locked: ${escapeHtml(fields.estimateString)}</h1>
        </div>
        <div style="border: 1px solid #E2E8F0; border-top: none; padding: 24px; border-radius: 0 0 12px 12px; background: #FFFFFF;">
          <p>Hi ${escapeHtml(fields.name)},</p>
          <p>Thanks for booking with <strong>Idaho Snow Co.</strong> Your roof snow clearing request for <strong>${escapeHtml(fields.propertyAddress)}</strong> (${escapeHtml(fields.locationName)}) is confirmed with reference <strong>${escapeHtml(fields.referenceId)}</strong>.</p>
          <p><strong>Estimated Range:</strong> ${escapeHtml(fields.estimateString)}${fields.flexibleRouteDay ? " (includes -10% Route-Day Discount)" : ""}<br/>
          <strong>Timing:</strong> ${escapeHtml(fields.timing)}</p>
          <p>${
            fields.smsOptIn
              ? "Our Highway 55 dispatch coordinator will text or call you to confirm your crew arrival window."
              : "Our Highway 55 dispatch coordinator will call or email you (and text you if you opted in) to confirm your crew arrival window."
          } You&apos;ll receive timestamped before-and-after roof photos and a Stripe invoice upon completion.</p>
          <p style="margin-top: 16px;">Need urgent leak help? Call or text <strong>(208) 965-4285</strong>.</p>
        </div>
      </div>
    `;
}
