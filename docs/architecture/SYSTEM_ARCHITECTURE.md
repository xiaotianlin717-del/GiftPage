# Architecture — current prototype and next boundary

## Current request/data flow

```mermaid
flowchart LR
  Browser[Browser] --> Page[Next.js App Router page]
  Page --> Registry[Typed template registry]
  Page --> Preview[Shared interactive gift preview]
  Page --> Storage[Browser localStorage]
```

The current application is intentionally client-side for editing. No API route, external service, database, or file store is configured. The template catalogue is static TypeScript data; preview, editor, and landing-page demo use the same `GiftPreview` component.

## Proposed production flow (not implemented)

```mermaid
flowchart LR
  Creator[Creator browser] --> App[Next.js presentation]
  App --> Auth[Authentication/session]
  App --> GiftService[Gift application service]
  GiftService --> OwnerCheck[Owner and entitlement checks]
  GiftService --> DB[(PostgreSQL)]
  GiftService --> Media[Private object storage]
  GiftService --> Publish[Immutable published snapshot]
  Recipient[Recipient browser] --> Share[Public share handler]
  Share --> Publish
```

Production implementation must keep authorization server-side. The recipient share handler should return only an active published snapshot; revocation and protected media access must be checked server-side.

## Boundaries for future implementation

- **Presentation:** landing page, editor, renderer, recipient view.
- **Application:** draft, asset, publish, share, account, and order use cases.
- **Domain:** template schema/version, gift lifecycle, publication, access policy, entitlements.
- **Infrastructure:** database, authentication provider, object storage, payment adapter, audit logging.

Do not treat the browser-local draft or mock UI as an authorization boundary. Select a backend and data-residency strategy before implementing persistent customer data.
