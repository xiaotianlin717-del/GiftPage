# GiftPage asset handling

## Upload pipeline

1. The browser accepts JPEG, PNG, or WebP and gives immediate size/type feedback.
2. The same-origin upload endpoint requires a signed owner session and a valid gift ID.
3. The server enforces a 10 MB limit, a per-owner in-process request limit, and a 40-megapixel decode limit.
4. File signatures are checked against the declared MIME type; SVG and active formats are rejected.
5. Sharp decodes and auto-rotates the image, resizes to at most 2400 × 2400, and encodes a fresh WebP. Re-encoding removes EXIF metadata.
6. A UUID-based key (`owner UUID / gift UUID / random UUID.webp`) is stored in the local `data/assets/` directory or the private Supabase `gift-assets` bucket.
7. Validated metadata is recorded in `gift_assets`; the editor saves ordered photo IDs in the versioned gift draft.

The public and private resource path is always the controlled `/api/assets/:id` endpoint. A valid creator session can access its own asset; a recipient can access it only while an active publication references it. A photo used by the current publication cannot be deleted until that publication is revoked or replaced.

## Limits

- 10 MB per original upload.
- 10 photos per basic gift.
- Up to 30 is reserved in the content schema for future entitlement checks; it is not granted by this prototype.
- Normalized output: WebP, max 2400 px on either side, 40 megapixels max on input.

The local adapter stores normalized files in `data/assets/`; the Supabase adapter stores private objects under the `gift-assets` bucket. Supabase storage policies are created by the migration. The server-side adapter uses a secret service credential, so ownership checks must not be bypassed in the application API.

## Not included yet

Interactive crop positioning, replace-in-place UI, background upload resumability, malware scanning, storage lifecycle cleanup, signed URLs, and a distributed upload throttle. The editor supports preview, deletion, keyboard order controls, and drag sorting; uploads are single-request rather than resumable.
