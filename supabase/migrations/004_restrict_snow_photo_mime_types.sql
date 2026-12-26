-- Migration 004: Restrict snow-lead-photos to raster image MIME types.
-- Excludes image/svg+xml so public object URLs cannot serve scriptable SVG uploads.
-- Apply this on production Supabase if the snow-lead-photos bucket already exists.

UPDATE storage.buckets
SET allowed_mime_types = ARRAY[
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/heic',
  'image/heif'
]
WHERE id = 'snow-lead-photos';
