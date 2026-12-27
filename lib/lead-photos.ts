export const ALLOWED_LEAD_PHOTO_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/heic",
  "image/heif",
] as const;

export const ALLOWED_LEAD_PHOTO_EXTENSIONS = [
  ".jpg",
  ".jpeg",
  ".png",
  ".webp",
  ".heic",
  ".heif",
] as const;

export const LEAD_PHOTO_ACCEPT =
  "image/jpeg,image/png,image/webp,image/heic,image/heif,.jpg,.jpeg,.png,.webp,.heic,.heif";

export const LEAD_PHOTO_MAX_BYTES = 2_500_000;

export const LEAD_PHOTO_TYPE_ERROR =
  "Please upload a JPG, PNG, WEBP, or HEIC photo.";

const ALLOWED_MIME_SET = new Set<string>(ALLOWED_LEAD_PHOTO_MIME_TYPES);
const ALLOWED_EXTENSION_SET = new Set<string>(ALLOWED_LEAD_PHOTO_EXTENSIONS);

const HEIF_BRANDS = new Set([
  "heic",
  "heif",
  "heix",
  "hevc",
  "hevx",
  "heim",
  "heis",
  "mif1",
  "msf1",
]);

export type AllowedLeadPhotoMimeType =
  (typeof ALLOWED_LEAD_PHOTO_MIME_TYPES)[number];

export type ValidatedLeadPhoto = {
  mimeType: AllowedLeadPhotoMimeType;
  extension: string;
  bytes: Uint8Array;
};

export type LeadPhotoValidationResult =
  | { ok: true; photo: ValidatedLeadPhoto }
  | { ok: false; error: string };

function normalizeMimeType(mimeType: string): string {
  const normalized = mimeType.trim().toLowerCase();
  if (normalized === "image/jpg") return "image/jpeg";
  return normalized;
}

function getFileExtension(fileName: string | null | undefined): string | null {
  if (!fileName) return null;
  const trimmed = fileName.trim().toLowerCase();
  const lastDot = trimmed.lastIndexOf(".");
  if (lastDot < 0 || lastDot === trimmed.length - 1) return null;
  return trimmed.slice(lastDot);
}

function extensionForMimeType(mimeType: AllowedLeadPhotoMimeType): string {
  switch (mimeType) {
    case "image/jpeg":
      return "jpg";
    case "image/png":
      return "png";
    case "image/webp":
      return "webp";
    case "image/heic":
      return "heic";
    case "image/heif":
      return "heif";
  }
}

function mimeTypeForExtension(
  extension: string | null
): AllowedLeadPhotoMimeType | null {
  switch (extension) {
    case ".jpg":
    case ".jpeg":
      return "image/jpeg";
    case ".png":
      return "image/png";
    case ".webp":
      return "image/webp";
    case ".heic":
      return "image/heic";
    case ".heif":
      return "image/heif";
    default:
      return null;
  }
}

function decodeBase64(base64Data: string): Uint8Array | null {
  try {
    if (typeof Buffer !== "undefined") {
      return new Uint8Array(Buffer.from(base64Data, "base64"));
    }

    const binary = atob(base64Data);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  } catch {
    return null;
  }
}

function readAscii(bytes: Uint8Array, start: number, length: number): string {
  return String.fromCharCode(...bytes.slice(start, start + length));
}

function detectHeifMimeType(bytes: Uint8Array): AllowedLeadPhotoMimeType | null {
  if (bytes.length < 12) return null;
  if (readAscii(bytes, 4, 4) !== "ftyp") return null;

  const boxSize = Math.min(
    bytes.length,
    (bytes[0] << 24) | (bytes[1] << 16) | (bytes[2] << 8) | bytes[3]
  );
  const brands: string[] = [readAscii(bytes, 8, 4)];

  for (let offset = 16; offset + 4 <= boxSize; offset += 4) {
    brands.push(readAscii(bytes, offset, 4));
  }

  if (!brands.some((brand) => HEIF_BRANDS.has(brand))) {
    return null;
  }

  if (
    brands.some(
      (brand) => brand === "heif" || brand === "mif1" || brand === "msf1"
    )
  ) {
    return brands.includes("heic") || brands.includes("heix")
      ? "image/heic"
      : "image/heif";
  }

  return "image/heic";
}

export function detectRasterImageMimeType(
  bytes: Uint8Array
): AllowedLeadPhotoMimeType | null {
  if (
    bytes.length >= 3 &&
    bytes[0] === 0xff &&
    bytes[1] === 0xd8 &&
    bytes[2] === 0xff
  ) {
    return "image/jpeg";
  }

  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return "image/png";
  }

  if (
    bytes.length >= 12 &&
    readAscii(bytes, 0, 4) === "RIFF" &&
    readAscii(bytes, 8, 4) === "WEBP"
  ) {
    return "image/webp";
  }

  return detectHeifMimeType(bytes);
}

export function isAllowedLeadPhotoSelection(file: {
  name: string;
  type: string;
}): boolean {
  const extension = getFileExtension(file.name);
  if (extension && !ALLOWED_EXTENSION_SET.has(extension)) {
    return false;
  }

  const mimeType = normalizeMimeType(file.type || "");
  if (mimeType) {
    return ALLOWED_MIME_SET.has(mimeType);
  }

  return Boolean(extension && ALLOWED_EXTENSION_SET.has(extension));
}

export function validateLeadPhotoDataUrl(
  photoDataUrl: string,
  photoName?: string | null
): LeadPhotoValidationResult {
  const match = photoDataUrl.match(
    /^data:([a-zA-Z0-9.+/-]*);base64,([A-Za-z0-9+/=\s]+)$/
  );
  if (!match) {
    return { ok: false, error: LEAD_PHOTO_TYPE_ERROR };
  }

  const declaredMime = normalizeMimeType(match[1] || "");
  const extension = getFileExtension(photoName);

  if (extension && !ALLOWED_EXTENSION_SET.has(extension)) {
    return { ok: false, error: LEAD_PHOTO_TYPE_ERROR };
  }

  if (
    declaredMime &&
    declaredMime !== "application/octet-stream" &&
    !ALLOWED_MIME_SET.has(declaredMime)
  ) {
    return { ok: false, error: LEAD_PHOTO_TYPE_ERROR };
  }

  const bytes = decodeBase64(match[2].replace(/\s+/g, ""));
  if (!bytes || bytes.length === 0) {
    return { ok: false, error: LEAD_PHOTO_TYPE_ERROR };
  }

  if (bytes.length > LEAD_PHOTO_MAX_BYTES) {
    return {
      ok: false,
      error: "Photo must be under 2.5 MB for instant upload.",
    };
  }

  const detectedMime = detectRasterImageMimeType(bytes);
  if (!detectedMime) {
    return { ok: false, error: LEAD_PHOTO_TYPE_ERROR };
  }

  if (
    declaredMime &&
    declaredMime !== "application/octet-stream" &&
    declaredMime !== detectedMime &&
    !(
      (declaredMime === "image/heic" || declaredMime === "image/heif") &&
      (detectedMime === "image/heic" || detectedMime === "image/heif")
    )
  ) {
    return { ok: false, error: LEAD_PHOTO_TYPE_ERROR };
  }

  const mimeFromExtension = mimeTypeForExtension(extension);
  if (
    mimeFromExtension &&
    mimeFromExtension !== detectedMime &&
    !(
      (mimeFromExtension === "image/heic" || mimeFromExtension === "image/heif") &&
      (detectedMime === "image/heic" || detectedMime === "image/heif")
    )
  ) {
    return { ok: false, error: LEAD_PHOTO_TYPE_ERROR };
  }

  return {
    ok: true,
    photo: {
      mimeType: detectedMime,
      extension: extensionForMimeType(detectedMime),
      bytes,
    },
  };
}
