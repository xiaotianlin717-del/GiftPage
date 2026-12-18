# GiftPage product brief — first vertical slice

## Product intent

GiftPage helps someone turn a personal message into a small interactive digital gift. The product promise is “用一个网页，送出一份独一无二的礼物。”

## Audience and moments

The first concept targets people preparing a birthday, anniversary, friendship, graduation, holiday, or just-because surprise for someone they know. The tone should feel intimate and calm rather than like a generic store checkout.

## V0.2 experience

1. Discover the brand and browse eight distinct gift concepts.
2. Choose a concept and create a server-backed owner-scoped work.
3. Personalize the recipient, title, message, sign-off, and photos.
4. See the shared interactive renderer update in the editor.
5. Autosave with an optimistic version and revisit from the work dashboard.
6. Publish an immutable snapshot, copy its random share URL, or download its QR.
7. Revoke a publication without deleting its editable draft.

## Design principles

- Warm editorial layout, system fonts, original CSS artwork, generous whitespace.
- Mobile-first gift reading and clear controls.
- No third-party asset dependency in the prototype.
- Communicate local-only storage and unavailable publishing honestly.
- Respect reduced-motion preferences and keyboard focus.

## V0.2 acceptance criteria

- All eight concepts render and are selectable.
- Owner-scoped works create, list, update, duplicate, and soft-delete.
- Saves reject stale versions, and published snapshots remain unchanged by draft edits.
- Re-publish issues a new share slug and invalidates the previous link.
- Unpublish prevents new page and image reads for the old share link.
- Images are validated and re-encoded server-side; uploaded order is persisted.
- The recipient page is independently accessible with the correct interactive template renderer.
- Lint, TypeScript, local repository tests, and production build pass.

## Explicit exclusions

V0.2 includes a local JSON adapter and an optional Supabase adapter/migration. It still does not implement user accounts, photo crop UI, password access, timed access, payment, AI, an admin console, legal approval, production backup, or production hosting. Anonymous cookie ownership is not a substitute for production authentication.

## Future discovery

Validate whether recipients value guided interaction, what privacy defaults creators expect, and whether customers prefer one-time purchases or a free-first model before selecting a payment strategy or final prices.
