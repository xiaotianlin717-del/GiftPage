# Third-party software and asset notes

This is an inventory of direct project dependencies and asset sourcing. It is not a legal opinion; review the installed lockfile and dependency licenses before redistribution or commercial operation.

## Direct runtime dependencies

| Package | Use | License |
|---|---|---|
| Next.js | App framework | MIT |
| React / React DOM | UI runtime | MIT |
| Zod | Runtime schema validation | MIT |
| Sharp | Image decoding and processing | Apache-2.0 |
| qrcode | QR PNG generation | MIT |

## Direct development dependencies

| Package | Use | License |
|---|---|---|
| TypeScript | Type checking | Apache-2.0 |
| ESLint / eslint-config-next | Static analysis | MIT |
| Tailwind CSS / @tailwindcss/turbopack | CSS tooling | MIT |
| Vitest | Unit tests | MIT |
| @types/qrcode | TypeScript declarations for QR generation | MIT |

Transitive dependencies are pinned by `package-lock.json`; their individual licenses are not reproduced here. Verify the complete dependency tree when preparing a public or commercial release.

## Non-code assets

- No third-party photos, fonts, music, or icon packs are used.
- Typography uses system font stacks.
- The wordmark, page illustrations, template artwork, and interface icons are original project code/CSS.
- Unicode decorative characters are text glyphs rendered by the user's system font.
