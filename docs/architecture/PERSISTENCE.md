# GiftPage persistence

## Repository boundary

The editor and route handlers use `GiftRepository` through `getGiftRepository()`:

```text
Next.js route handlers
        |
   GiftRepository
      /       \
 local JSON   Supabase PostgREST + transactional RPC
```

`GIFTPAGE_REPOSITORY=local` selects `LocalDevelopmentRepository`. It stores gift rows, published snapshots, and asset metadata in `data/gifts.json`. Writes acquire an exclusive lock file, write and sync a unique temporary file, and atomically rename it into place. A stale lock is reclaimed after 30 seconds; lock acquisition times out after 10 seconds. The configured data root is resolved once on server startup and checked before data-file operations.

Local uploads and the HMAC session secret are held under the same ignored `data/` directory. Do not mount this filesystem as a multi-instance production database. Back up the directory only for local development.

When `GIFTPAGE_REPOSITORY` is unset, a complete Supabase URL + server secret selects Supabase; a partial URL/secret configuration fails closed. Set `GIFTPAGE_REPOSITORY=local` to force the local adapter. The Supabase adapter uses owner-filtered server-side queries and RPC functions for optimistic saves and publication transitions. It uses a server secret and therefore bypasses row-level security; API session validation and owner predicates remain mandatory. Do not expose the secret to the browser. Supabase mode is not production-ready until proper account authentication maps each owner to an authenticated identity and security review is complete.

## Owner session

The prototype has no login. `GET /api/session` creates a random UUID owner ID and signs it with a server-generated secret in the local data directory. The signature is placed in an `HttpOnly`, `SameSite=Strict`, path-rooted cookie; it is `Secure` under HTTPS. Each owner-scoped API verifies the signature and checks ownership in the repository. State is private to the browser carrying that cookie, but this is an anonymous bearer session, not a user account, identity proof, or recoverable cross-device account. Clearing the cookie loses access to those works.

Mutation APIs reject requests without a same-origin `Origin` header. The in-memory per-owner rate guard is a development baseline, not a distributed production limiter.

## Data model

- `GiftRecord`: owner, template/version, draft status, optimistic version, title, soft-delete and publication metadata.
- `GiftContent`: bounded text and ordered `photoIds`, schema version 1.
- `PublishedPage`: cryptographically random 160-bit slug and immutable content snapshot. Re-publishing revokes the previous snapshot and creates a new slug.
- `GiftAsset`: owner/work association, random storage key, normalized MIME type and image dimensions.

The local JSON store wraps these records as `schemaVersion: 1`. The Supabase schema and owner policies live in `supabase/migrations/202612170001_gift_persistence.sql`.

## Concurrency and deletion

Each draft save supplies an `expectedVersion`; stale writes return HTTP 409. Publish writes the snapshot and status change under the local file lock or in a PostgreSQL function transaction. Delete soft-deletes a gift, revokes active snapshots, then removes associated assets. Photo removal is rejected while the current public snapshot uses that asset.

Filesystem storage can leave an orphan after process termination between writing bytes and inserting metadata. The metadata and byte operations are compensated on ordinary errors; a production object-store cleanup job is still required.

## Run and inspect

```powershell
Copy-Item .env.example .env.local
npm run dev
Get-Content .\data\gifts.json
```

`data/` is git-ignored. Never commit real user gifts, photos, or session secrets.
