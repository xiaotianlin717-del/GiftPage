# Asset and license inventory / 2026-12-18

Scope: source repository and package lock. License metadata is a preliminary inventory, not a legal clearance.

| Resource | Origin / rights | Review |
| --- | --- | --- |
| GiftPage UI, CSS and template text | Existing project code; Owner confirmed rights on 2026-12-18 | MIT for project-original code and assets |
| Create Next App scaffold, public/*.svg, favicon.ico | Initial Create Next App commit; unused Next/Vercel scaffold visuals removed from current tree | Scaffold attribution retained in docs/licenses/NEXT-MIT.txt; brand marks must not imply endorsement. Original history is preserved; scaffold license retained. |
| Runtime/development packages | npm lockfile; see dependency-licenses.tsv | 543 package entries, metadata present; includes platform optional packages |
| Sharp/libvips | Apache-2.0 / LGPL-3.0-or-later combinations | Preserve license notices and review LGPL obligations before binary redistribution |
| Lightning CSS / axe-core | MPL-2.0 | Review distribution or modified covered files and preserve notices |
| caniuse-lite | CC-BY-4.0 | Preserve attribution and license information if redistributing data |
| Fonts | System font stack | No bundled font |
| Audio, model weights, datasets | None in current source inventory | No related distribution |
| Photos/test fixtures | Synthetic generated images used for testing only | No real personal photos included |

The TSV is derived directly from the lockfile; package license files and source/NOTICE requirements take precedence. Source-only delivery excludes node_modules and build artifacts. For binary, Docker or commercial distribution, independently review all bundled dependency notices and required source/attribution obligations. The project owner confirmed rights and selected MIT for original project contributions. Third-party assets and dependencies retain their respective licenses.
