# GiftPage project status

**Version:** 0.2.0 local persistence and sharing prototype
**Current stage:** Core draft → publish → recipient link
**Status updated:** 2026-12-17
**Production deployment:** None; local production build at `http://127.0.0.1:3017`
**Supabase credentials detected:** No
**Default adapter:** `LocalDevelopmentRepository` (`data/`, local development only)

## V0.1 audit

- V0.1 was an empty workspace initialization followed by an editorial landing page, eight static template concepts, one `GiftDraft` shape, an inline editor, one `localStorage` draft, a shared client preview component, and five unit tests.
- No routes, data repository, account authentication, uploads, publish snapshots, or database existed.
- Existing editable fields were recipient, sender, title, and message. A browser-local draft was restored with `useSyncExternalStore`.
- Template rendering was a single `GiftPreview` component with birthday and a few template-specific moments.
- V0.1 styles, template list, component, metadata, lockfile, CI, security notes, and docs were retained; the inline local editor was replaced with a server-backed editor route. A V0.1 local draft can be imported from `/dashboard`.
- Audit found a separate application on port 3000 (`TimeLetter`); GiftPage was served from port 3017. These processes are not treated as the same application.

## Implemented

| Capability | Status | Evidence |
|---|---|---|
| V0.1 responsive brand landing page and eight concepts | VERIFIED | `/`, original template registry and design |
| Signed anonymous browser-owner session | IMPLEMENTED | `GET /api/session`; HttpOnly, SameSite cookie; HMAC integrity |
| Local development repository | IMPLEMENTED | `src/server/gifts/local-repository.ts`; lock file and atomic rename under `data/` |
| Owner-scoped create/list/read/save/delete/duplicate | IMPLEMENTED | `/api/gifts`, `/api/gifts/:id`; optimistic version conflict |
| Server auto-save and works dashboard | IMPLEMENTED | `/editor/[id]`, `/dashboard`, 500 ms debounce |
| Optional Supabase repository and Storage adapter | IMPLEMENTED, NOT CONNECTED | `src/server/gifts/supabase-repository.ts`, `src/server/gifts/storage.ts` |
| PostgreSQL tables, constraints, RPCs, and RLS | IMPLEMENTED, NOT APPLIED | `supabase/migrations/202612170001_gift_persistence.sql` |
| Image signatures, decode, resize, WebP re-encode, and EXIF removal | IMPLEMENTED | `/api/assets/upload`, Sharp pipeline |
| Photo preview, remove, and order | IMPLEMENTED | Editor photo gallery; drag/drop and controls |
| Publish snapshot, 160-bit slug, re-publish, and unpublish | IMPLEMENTED | `/api/gifts/:id/publish`, `/unpublish` |
| Independent recipient page and invalid/revoked route | IMPLEMENTED | `/g/[slug]` |
| Public asset access constrained to live snapshots | IMPLEMENTED | `/api/assets/:id`, `no-store` |
| QR PNG generation/preview/download | IMPLEMENTED | `/api/share/:slug/qrcode` |
| V0.1 local draft import | IMPLEMENTED | `/dashboard` import card |
| Automated local repository/domain tests | VERIFIED | 12 tests: owner isolation, version conflicts, locking, photos, and publication lifecycle |

## Still blocked or not implemented

| Capability | Status | Reason / boundary |
|---|---|---|
| Real creator accounts, account recovery, cross-device ownership | BLOCKED | Anonymous signed guest sessions only; choose and configure production auth |
| Supabase real-project operation | BLOCKED | No URL/secret configured and migration not applied to a project |
| Database owner ID linked to authenticated auth.users | BLOCKED | Auth provider and account policy are not selected |
| Interactive image crop UI | PLANNED | No crop editor in V0.2 |
| Resumable uploads, antivirus scan, distributed rate limiting | PLANNED | Requires production storage and abuse controls |
| Password access and scheduled opening | PLANNED | Schema fields reserved; no verification/session enforcement or UI |
| Photo cleanup/reconciliation after abrupt process termination | PLANNED | Ordinary failures compensate; orphan cleanup job not built |
| Production backups, restore drill, monitoring, CDN | BLOCKED | Hosting and storage accounts are not configured |
| Real payment, AI, admin, moderation, legal review | BLOCKED | Out of scope and requires separate authorization/decision |

## Environment audit

- Workspace: `E:\项目\GiftPage`; Node.js `v24.22.1`, npm `11.19.1`, Git `2.56.0`.
- Initial audit found V0.1 on `http://127.0.0.1:3017`; port 3000 returned a separate TimeLetter application. The V0.1 server was stopped to release its locked Next.js native module during clean install. Port 3017 now runs the rebuilt V0.2 production preview; the 3000 and 3100 services were not changed.
- No matching Supabase/database credentials were configured. Only variable names were checked.
- No project `.env` file existed; `.env.example` contains placeholders.
- Data files, session signing key, and uploads are written only after API use; `data/` is git-ignored.

## Validation record

- `npm ci` — exit 0; reproducible lockfile installation (426 packages added).
- `npm run lint` — exit 0.
- `npm run typecheck` — exit 0.
- `npm test` — 2 files, 12 tests passed.
- `npx playwright install chromium` — exit 0.
- `npm run test:e2e` — 1 Chromium workflow passed. Covered create/edit/autosave, optimized photo upload, publish, no-cookie recipient context, QR PNG, owner isolation, immutable snapshots, re-publish, old-slug revocation, active-photo delete protection, and deletion after unpublishing. Isolated test data is cleaned automatically.
- `npm run build` — exit 0; static landing/dashboard, partial-prerendered editor/share routes, and dynamic API routes generated with Next.js Cache Components.
- Production HTTP smoke — `/` and `/dashboard` each return HTTP 200; browser tab `http://127.0.0.1:3017/` renders the GiftPage title and eight templates.

No Supabase connection, RLS execution, real mobile device, physical QR scan, external storage, or production hosting was available or claimed.

## Security notes

- Owner identifiers are random UUIDs in HMAC-signed HttpOnly cookies; all owner APIs check owner ID.
- Mutation routes require same origin; APIs validate Zod schemas and limits; expected version prevents lost updates.
- Public content is available only under unguessable links. Share pages are `noindex`; recipient assets are served only for active snapshots.
- Current owner session remains anonymous and filesystem-backed. Do not expose this service publicly or store real customer data.
- Supabase service-role access bypasses RLS; production rollout requires a real auth identity mapping and security review.

## Next milestone

Select an operating/auth model, configure an isolated Supabase project and private bucket, apply the migration, map authenticated creator IDs, run cross-owner RLS/integration tests, implement crop UI and scheduled/password access if required, and complete production backup/deletion/privacy review before external exposure.

## 2026-12-18 release audit

- 20 unit tests, 46 live HTTP checks, lint, generated route typecheck and build passed.
- Official npm audits of all and production dependencies: zero known vulnerabilities reported.
- Browser re-run blocked by Chromium download HTTP 403.
- Owner authorized LT-12345/GiftPage (private first) and MIT; GitHub sign-in pending, CSDN publication and real cloud deployment pending.
- See docs/reports/RELEASE_AUDIT.md.
