# GiftPage

GiftPage is a Chinese-language interactive gift-page prototype. Choose one of eight original gift concepts, personalize its message and photos, save it on the server, publish a versioned snapshot, and share a recipient page and QR code.

> **Prototype and privacy boundary:** the default adapter is local JSON storage in the ignored `data/` directory. Creator identity is an anonymous signed browser cookie, not an account. Works do not sync across browsers. A person with a published link can read its snapshot and photos. No public deployment, real customer-data service, password protection, or payment is configured. Do not use this prototype as a production service.

## What works

- Original responsive Chinese landing page and eight selectable template concepts.
- Server-created works, owner-scoped listing, editing, copy, and soft-delete.
- 500 ms debounced autosave with optimistic version checks, save status, and reconnect retry.
- JPEG/PNG/WebP upload with server signature/size/decode validation, EXIF removal through re-encoding, 2400 px WebP output, and a 10-image basic limit.
- Drag/drop and keyboard/button photo ordering with preview and removal.
- Independent `/g/[slug]` share page backed by a published snapshot; edits do not change a published snapshot until re-published.
- Securely random share identifiers, immediate revoke, QR preview/download, and controlled published-image access.
- Local-development JSON repository with lock-protected atomic writes; optional Supabase repository/object-store adapters and PostgreSQL migration.

## Technology

- Next.js App Router, React, TypeScript, CSS design tokens.
- Zod request and content validation.
- Vitest local repository and domain tests.
- Sharp image decode, rotation, resize and WebP re-encoding.
- Supabase REST/storage server adapters, PostgreSQL migration and RLS.
- `qrcode` PNG generation.

## Requirements

- Node.js 24 LTS (Node.js 22.12 or later)
- npm

## Start locally (PowerShell)

```powershell
npm ci
Copy-Item .env.example .env.local
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). Works and normalized photos are stored beneath `.\data\`. This filesystem adapter is only for local development; keep `data/` private and backed up only as needed. Do not commit the data directory.

If port 3000 is occupied:

```powershell
npm run dev -- --port 3017
```

## Tests and production build

```powershell
npm run lint
npm run typecheck
npm test
npx playwright install chromium
npm run test:e2e
npm run build
npm run test:http
npm start
```

Unit/integration tests exercise template validation and the local repository, including concurrent writes, owner isolation, version conflicts, snapshot behavior, and revocation. Playwright installs/uses Chromium and verifies an independent recipient context, photo upload, QR response, versioned re-publish, and revoked-link behavior.

## Supabase setup

Supabase is optional; no project credentials are included. Create a private Supabase project, apply [202612170001_gift_persistence.sql](supabase/migrations/202612170001_gift_persistence.sql), set the project URL and server-only secret, then restart Next.js:

```powershell
$env:GIFTPAGE_REPOSITORY = "supabase"
$env:NEXT_PUBLIC_SUPABASE_URL = "https://YOUR_PROJECT.supabase.co"
$env:SUPABASE_SECRET_KEY = "YOUR_SERVER_ONLY_SECRET"
npm run dev
```

The legacy `SUPABASE_SERVICE_ROLE_KEY` name is also accepted. Never prefix a server secret with `NEXT_PUBLIC_`, commit it, or send it to the browser. The current Supabase adapter uses a server secret and owner-filtered requests. Its service-role operations bypass RLS; production rollout requires a real authentication provider mapped to owner IDs, review of service-role access, backups, and Supabase project validation. The migration's RLS policies remain defense-in-depth for authenticated direct access.

For a configured database, select it explicitly with `GIFTPAGE_REPOSITORY=supabase`. If the setting is omitted, a complete server URL + secret pair selects Supabase; a partial pair fails closed. `.env.example` contains placeholders only.

## Key routes

- `/` — marketing page and template picker
- `/dashboard` — works for the current browser owner session
- `/editor/[id]` — persistent editor, photos, autosave and publish controls
- `/g/[slug]` — independent published recipient page
- `GET /api/gifts`, `POST /api/gifts`, `/api/gifts/:id` — owner-scoped work lifecycle
- `/api/gifts/:id/publish`, `/unpublish`, `/duplicate` — snapshot and publication lifecycle
- `/api/assets/upload`, `/api/assets/:id` — normalized private/published images
- `/api/share/:slug`, `/api/share/:slug/qrcode` — published snapshot and PNG QR

Full request and response notes are in [GIFT_API.md](docs/api/GIFT_API.md).

## Storage and architecture

The local adapter stores `data/gifts.json`, a session signing key, and normalized files under `data/assets/`. Writes use a lock file, a synced temporary JSON file, and atomic rename. It is a single-machine development adapter, not a shared production database.

`GIFTPAGE_REPOSITORY` selects `local` or `supabase`; storage uses the same mode. The repository and storage boundaries are documented in [PERSISTENCE.md](docs/architecture/PERSISTENCE.md), [PUBLISHING.md](docs/architecture/PUBLISHING.md), and [ASSET_STORAGE.md](docs/architecture/ASSET_STORAGE.md). Apply the migration before selecting Supabase.

## Current limitations and launch blockers

- Anonymous browser sessions are not accounts; cookie loss means works are not recoverable.
- Supabase mode has not been tested against a provisioned project.
- No password-protected sharing or scheduled opening.
- No interactive crop UI, resumable uploads, antivirus scan, distributed throttling, or orphan-media cleanup job.
- No account, admin, moderation, payment, AI, production backup/restore, or public deployment.
- Legal/operator, privacy, copyright, and data-residency review remains necessary before a commercial launch.

Never use private content in the demo service. See [SECURITY.md](SECURITY.md), [PROJECT_STATUS.md](PROJECT_STATUS.md), and [THIRD_PARTY_LICENSES.md](THIRD_PARTY_LICENSES.md).

## Release validation (2026-12-18)

V0.2 milestone (package version 0.1.0). The release audit checked Node.js 24.24.0 and npm 11.21.3 on Linux: lint, generated route types and TypeScript, 20 unit tests, production build and 46 live HTTP checks passed. Full and production npm audits against the official registry each reported zero known vulnerabilities at the time of the scan. The Windows browser workflow must be re-run when Chromium is available. See [release audit](docs/reports/RELEASE_AUDIT.md) and [asset/license inventory](docs/asset-licenses.md). Public website and cloud integration are pending.

## License

Original GiftPage contributions are available under [MIT](LICENSE). Third-party assets and dependencies remain under their respective licenses; see [THIRD_PARTY_LICENSES.md](THIRD_PARTY_LICENSES.md).
