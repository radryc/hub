# Strata architecture diagram files

Standalone SVG design files supporting the `/architecture/` and `/capabilities/` pages. Each diagram uses a `1120px` viewBox, the Strata dark palette, and a `prefers-color-scheme: light` fallback. The same diagrams are inlined on `/architecture/` so they follow the site's 5-theme switcher via CSS variables.

| File | Shows | Page placement |
| --- | --- | --- |
| `rum-ingest-flow.svg` | Browser RUM SDK → `doctor-query` intake → MonoFS daily JSON batches → Doctor `/rum` + error issues | `/architecture/#data-flows` (inline) |
| `backup-restore-flow.svg` | `monofs-backup` units → chained SHA-256 manifests → verify/restore order → signed drills, catalog, alerts | `/architecture/#data-flows` (inline) |
| `capacity-signal-loop.svg` | `atlas-agent` supply → `atlasd` 5s optimizer → MonoFS `/atlas/v1` CAS → execution, Doctor FinOps, Agent tools, Guardian pool sets | `/architecture/#data-flows` (inline) |
| `keg-vcs-flow.svg` | Keg login/init, local VCS workflow on a per-user MonoFS overlay, session socket, push/pull, and `monofs-session` compatibility | `/architecture/#dev-oncall-flows` (inline) |
| `oncall-fcb-kestrel-flow.svg` | Doctor Sentinel → Kestrel non-critical issues + FCB critical pages → devices/ack callbacks → `fcb.strata.local` console | `/architecture/#dev-oncall-flows` (inline) |

## Design tokens used

- Background: `#060a14` dark / `#f4f6fa` light
- Panel: `#0d1220` / `#ffffff`
- Ink: `#e5ecf4` / `#111827`
- Muted: `#9bb0cf` / `#4b5563`
- Faint: `#7c8fa3` / `#5f6b7a`
- Accent: `#00ade4` / `#0284c7`
- Green: `#00c369` / `#059669`
- Amber: `#fcb519` / `#d97706`
- Violet: `#8b7cf6` / `#7c3aed`
- Red: `#ee5f54` / `#dc2626`

## Editing rules

1. Keep `viewBox` width at `1120` and minimum label font size at `9px` (mono) / `10.8px` (body) so the diagram remains readable when scrolled on mobile.
2. Keep endpoint names, JSON paths, env flags, and defaults in sync with `capabilities_inventory.md`, `site-data-bundle.json`, and `strata/docs/`.
3. Preserve boundary chips: opt-in defaults, missing features, and non-claims are part of the design, not decoration.
4. Update both the standalone SVG and the inline copy in `landing/architecture/index.html` when a flow changes.
5. Use `SYNTHETIC LAB BENCHMARK` provenance for any number placed inside a diagram.
