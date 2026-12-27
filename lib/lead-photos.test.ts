import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  isAllowedLeadPhotoSelection,
  validateLeadPhotoDataUrl,
} from "./lead-photos";

const JPEG_BYTES = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46]);
const PNG_BYTES = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
]);
const SVG_BYTES = Buffer.from(
  `<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>`
);

function toDataUrl(mimeType: string, bytes: Buffer): string {
  return `data:${mimeType};base64,${bytes.toString("base64")}`;
}

describe("isAllowedLeadPhotoSelection", () => {
  it("allows raster photo types and rejects SVG", () => {
    assert.equal(
      isAllowedLeadPhotoSelection({ name: "roof.jpg", type: "image/jpeg" }),
      true
    );
    assert.equal(
      isAllowedLeadPhotoSelection({ name: "roof.png", type: "image/png" }),
      true
    );
    assert.equal(
      isAllowedLeadPhotoSelection({ name: "roof.webp", type: "image/webp" }),
      true
    );
    assert.equal(
      isAllowedLeadPhotoSelection({ name: "roof.heic", type: "image/heic" }),
      true
    );
    assert.equal(
      isAllowedLeadPhotoSelection({ name: "roof.svg", type: "image/svg+xml" }),
      false
    );
    assert.equal(
      isAllowedLeadPhotoSelection({ name: "roof.svg", type: "image/jpeg" }),
      false
    );
    assert.equal(
      isAllowedLeadPhotoSelection({ name: "roof.jpg", type: "image/svg+xml" }),
      false
    );
  });
});

describe("validateLeadPhotoDataUrl", () => {
  it("accepts JPEG and PNG data URLs with matching raster bytes", () => {
    const jpeg = validateLeadPhotoDataUrl(toDataUrl("image/jpeg", JPEG_BYTES), "roof.jpg");
    assert.equal(jpeg.ok, true);
    if (jpeg.ok) {
      assert.equal(jpeg.photo.mimeType, "image/jpeg");
    }

    const png = validateLeadPhotoDataUrl(toDataUrl("image/png", PNG_BYTES), "roof.png");
    assert.equal(png.ok, true);
    if (png.ok) {
      assert.equal(png.photo.mimeType, "image/png");
    }
  });

  it("rejects SVG uploads even when labeled as an image", () => {
    const svg = validateLeadPhotoDataUrl(
      toDataUrl("image/svg+xml", SVG_BYTES),
      "roof.svg"
    );
    assert.equal(svg.ok, false);

    const disguisedSvg = validateLeadPhotoDataUrl(
      toDataUrl("image/jpeg", SVG_BYTES),
      "roof.jpg"
    );
    assert.equal(disguisedSvg.ok, false);
  });
});
