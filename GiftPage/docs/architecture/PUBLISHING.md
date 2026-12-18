# Publishing and recipient access

## Publish lifecycle

```text
draft -> published -> unpublished -> published
  \                         ^
   \---- soft deleted ------/
```

The draft is saved independently from its publication. Publishing validates the draft and linked assets, copies the versioned content into a `PublishedPage` snapshot, and issues a new 20-byte cryptographic random slug (160 bits of entropy). A subsequent draft save does not alter that snapshot. Re-publishing revokes the old slug and issues another slug; unpublishing revokes all active snapshots for the work. Old slugs return an unavailable page and their image references no longer authorize reads.

## Routes

- `POST /api/gifts/:id/publish` — owner-only validation and publication; returns the absolute URL and publication version.
- `POST /api/gifts/:id/unpublish` — owner-only immediate revocation.
- `GET /api/share/:slug` — active public snapshot API.
- `GET /api/share/:slug/qrcode` — PNG QR encoding the same `/g/:slug` URL.
- `GET /g/:slug` — independent recipient page using the shared `GiftPreview` renderer.
- `GET /api/assets/:id` — owner access or active-published-snapshot reference required; responses are `private, no-store`.

The share page and its metadata are `noindex`. The random link is a bearer secret: anyone who receives it can open the gift. Names, message, and photos are part of the link-visible snapshot. Do not use the link mode for sensitive information. The Supabase migration does not grant anonymous table-level reads of published snapshots; public access is mediated by the server API, which looks up only the requested active slug.

## Current limitations

Password verification sessions, scheduled openings, per-page expiry enforcement, password hashing, and rate-limited password attempts are not implemented. `page_access.expires_at`, `scheduled_at`, and reserved access types are schema preparation only; no UI or route should claim those controls are active.

The anonymous local cookie is browser-specific. Cross-device works through an authenticated creator account are not implemented. No CDN cache is configured; assets and share APIs deliberately avoid shared caching so revocation takes effect on subsequent requests.
