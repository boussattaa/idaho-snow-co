import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { escapeHtml, escapeHtmlUrl, toSafeHttpUrl } from "./html";
import {
  buildCustomerEmailHtml,
  buildDispatchEmailHtml,
  type QuoteEmailFields,
} from "./quote-email";

describe("escapeHtml", () => {
  it("escapes HTML special characters in user-controlled text", () => {
    assert.equal(
      escapeHtml(`<img src=x onerror="alert('xss')"> & more`),
      "&lt;img src=x onerror=&quot;alert(&#39;xss&#39;)&quot;&gt; &amp; more"
    );
  });
});

describe("toSafeHttpUrl", () => {
  it("accepts http and https URLs", () => {
    assert.equal(
      toSafeHttpUrl("https://example.supabase.co/storage/v1/object/public/photo.jpg"),
      "https://example.supabase.co/storage/v1/object/public/photo.jpg"
    );
    assert.equal(toSafeHttpUrl("http://cdn.example.com/a.png"), "http://cdn.example.com/a.png");
  });

  it("rejects javascript, data, and malformed URLs", () => {
    assert.equal(toSafeHttpUrl("javascript:alert(1)"), null);
    assert.equal(toSafeHttpUrl("data:text/html,<script>alert(1)</script>"), null);
    assert.equal(toSafeHttpUrl("not a url"), null);
    assert.equal(escapeHtmlUrl("javascript:alert(1)"), null);
  });
});

const maliciousFields: QuoteEmailFields = {
  referenceId: "ISC-261234",
  name: `<script>alert("name")</script>`,
  phone: `"><img src=x onerror=alert(1)>`,
  email: `attacker@example.com"><script>alert(1)</script>`,
  locationName: `<b>McCall</b>`,
  propertyAddress: `123 Main & <Cabin>`,
  timing: `ASAP<script>`,
  flexibleRouteDay: false,
  waiverAcceptedAt: "2026-12-26T00:00:00.000Z",
  smsOptIn: false,
  roofSize: "1500-2500",
  roofMaterial: "standing-seam-metal",
  roofPitch: "moderate",
  snowDepth: "2-4-ft",
  addonsList: `ice-dam-removal"><script>`,
  photoUrl: `javascript:alert(1)`,
  photoName: `<svg onload=alert(1)>`,
  notes: `<img src=x onerror=alert(1)> gate code`,
  estimateString: "$400 – $600",
};

describe("quote email HTML", () => {
  it("escapes user-controlled fields in the dispatch email", () => {
    const html = buildDispatchEmailHtml(maliciousFields);

    assert.equal(html.includes("<script>"), false);
    assert.equal(html.includes("<img src=x"), false);
    assert.equal(html.includes(`javascript:alert(1)`), false);
    assert.match(html, /&lt;script&gt;alert\(&quot;name&quot;\)&lt;\/script&gt;/);
    assert.match(html, /123 Main &amp; &lt;Cabin&gt;/);
    assert.match(html, /&lt;img src=x onerror=alert\(1\)&gt; gate code/);
    assert.match(html, /&lt;svg onload=alert\(1\)&gt;/);
  });

  it("escapes a validated photo URL and rejects unsafe photo URLs", () => {
    const safeHtml = buildDispatchEmailHtml({
      ...maliciousFields,
      photoUrl: "https://example.supabase.co/storage/v1/object/public/snow-lead-photos/roof.jpg",
      photoName: "roof.jpg",
    });
    assert.match(
      safeHtml,
      /href="https:\/\/example\.supabase\.co\/storage\/v1\/object\/public\/snow-lead-photos\/roof\.jpg"/
    );

    const unsafeHtml = buildDispatchEmailHtml({
      ...maliciousFields,
      photoUrl: `https://evil.example/" onclick="alert(1)`,
      photoName: "roof.jpg",
    });
    assert.equal(unsafeHtml.includes(`onclick="alert(1)`), false);
  });

  it("escapes user-controlled fields in the customer confirmation email", () => {
    const html = buildCustomerEmailHtml(maliciousFields);

    assert.equal(html.includes("<script>"), false);
    assert.match(html, /Hi &lt;script&gt;alert\(&quot;name&quot;\)&lt;\/script&gt;/);
    assert.match(html, /123 Main &amp; &lt;Cabin&gt;/);
    assert.match(html, /&lt;b&gt;McCall&lt;\/b&gt;/);
    assert.match(html, /ASAP&lt;script&gt;/);
  });
});
