# Security notes

## V0.2 deployment boundary

The application supports a local JSON adapter and an optional server-side Supabase adapter. The default configuration uses a signed anonymous browser-owner session and stores normalized image files on the local filesystem. It has no user login, account recovery, production backup, distributed abuse protection, or monitoring. Do not expose the default service to public networks or use it for production/customer data.

The share link is a bearer secret. Anyone who receives it can open the currently published message and photos. The share route is `noindex`, but `noindex` does not provide access control or prevent link holders from copying content.

## Current safeguards

- HMAC-signed random owner cookie, `HttpOnly`, `SameSite=Strict`, and `Secure` under HTTPS.
- Same-origin `Origin` requirement for mutations.
- Owner filters on reads, writes, delete, duplicate, asset association, and storage access.
- Zod request/content validation, UUID resource IDs, bounded text/photo counts, and optimistic version checks.
- Lock-file serialized local writes and atomic rename under one resolved data directory; files are git-ignored.
- Image MIME/signature match, size/pixel limits, image decode, rotation, resize, and WebP re-encoding (removes EXIF).
- Random 160-bit share slug; published snapshots separated from drafts; old slugs revoked on re-publish, delete, and unpublish.
- Public assets served only if referenced by an active publication; `private, no-store` avoids stale shared-cache access after revocation.
- Process-local API/upload rate controls. These do not coordinate across processes.

## Supabase cautions

The adapter uses a server secret for PostgREST, storage, and restricted RPC functions. Service-role credentials bypass RLS; correctness currently depends on signed guest sessions, application owner checks, and owner predicates. The migration includes authenticated-user RLS policies but the current guest IDs are not authenticated Supabase identities. Before production, add real authentication, map each authenticated user to `owner_id`, prefer user-scoped database requests where possible, review restricted RPC grants and storage policies, validate the deployed project, and rotate any credentials that may have been exposed.

## Known gaps / launch blockers

- Replace anonymous guest sessions with reviewed authentication and recovery/claim flows.
- Add distributed rate limiting, abuse monitoring, audit/alerting, and upload cleanup/reconciliation.
- Implement and test account/data deletion, retention, private/password/scheduled access before offering those controls.
- Add automated dependency/security scanning and a production backup/restore drill.
- Complete market-specific privacy, consumer, copyright, and data-residency review.
- Add malware scanning and signed/proxy storage policy as required by the deployment model.

Real payment, AI transfer, and production deployment are disabled/not configured.

## Reporting

No production endpoint or customer dataset is part of this workspace. Report future deployment concerns to the verified service operator contact before public disclosure.

## Release hardening (2026-12-18)

JSON mutations are bounded to 32 KiB during streaming reads; multipart requests are bounded to 10 MiB plus 128 KiB, including multipart overhead. Storage and repository use the same configuration selection. The current safeguards remain a local prototype security baseline; gateway-level request limits, distributed abuse controls, production authentication and verified cloud access are required for public operation.
