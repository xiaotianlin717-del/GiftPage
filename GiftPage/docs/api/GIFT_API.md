# GiftPage API reference (V0.2)

All JSON responses use:

```json
{
  "success": true,
  "data": {},
  "error": null,
  "requestId": "..."
}
```

Errors contain `errorCode` and a user-safe `message`. The browser first calls `GET /api/session` to receive an HttpOnly signed anonymous owner cookie. Mutation endpoints require the same-origin `Origin`; owner-scoped endpoints require that cookie.

| Method | Route | Access | Behavior |
|---|---|---|---|
| GET | `/api/session` | Local browser | Verify/create anonymous local owner cookie |
| GET | `/api/gifts` | Owner session | List non-deleted works ordered by update time |
| POST | `/api/gifts` | Owner session | Create a template-backed draft; optional validated legacy draft content |
| GET | `/api/gifts/:id` | Owner session | Read draft, available owner assets, and active publication metadata |
| PATCH | `/api/gifts/:id` | Owner session | Optimistic-version content save |
| POST | `/api/gifts/:id/save` | Owner session | Optimistic-version content save |
| DELETE | `/api/gifts/:id` | Owner session | Soft-delete work and revoke links; delete associated files |
| POST | `/api/gifts/:id/duplicate` | Owner session | Duplicate content and copy its owned photos |
| POST | `/api/gifts/:id/publish` | Owner session | Validate and publish an immutable snapshot |
| POST | `/api/gifts/:id/unpublish` | Owner session | Revoke active recipient links |
| POST | `/api/assets/upload` | Owner session | Validate, normalize, store, and register an image |
| GET | `/api/assets/:id` | Owner or active link | Read a controlled WebP resource |
| DELETE | `/api/assets/:id` | Owner session | Delete an unpublished image and detach it from draft content |
| GET | `/api/share/:slug` | Active link | Read the published snapshot |
| GET | `/api/share/:slug/qrcode` | Active link | Return a PNG QR code for the published page |
| GET | `/g/:slug` | Active link | Independent interactive recipient page |

`POST /api/gifts` accepts `{ "templateId": "birthday" }`; during V0.1 migration it can also accept a validated `content` object. Save bodies contain `{ "content": { "recipient": "...", "sender": "...", "title": "...", "message": "...", "photoIds": [] }, "expectedVersion": 1 }`.

Images are multipart fields `giftId` and `file`. Upload metadata exposes the normalized `image/webp` resource ID, not a filesystem path.

Expected response codes include 201 for creation/upload, 400 for invalid payloads or incomplete publications, 401 for a missing/invalid owner session, 403 for owner/origin violations, 404 for inaccessible IDs and inactive slugs, 409 for stale versions or image constraints, and 413 for oversized requests.

No separate password verification endpoint is exposed; password protection is not implemented.
