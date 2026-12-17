# Design Gap Audit — `sretoolhub.com` / Strata Hub

**Updated:** 2026-12-17  
**Scope:** Homepage, `/architecture/`, `/capabilities/`, `/systems/`, `/benchmarks/`, `/security/`, `/demo/`, `/about/`.  
**Related handoff spec:** `web_design_handoff_specification.md` · **Data bundle:** `site-data-bundle.json`

## 1. Gaps identified in design review

| # | Gap | Where found | Resolution |
| :-- | :--- | :--- | :--- |
| 1 | "New & expanded capabilities / Three additions that close the SRE loop" over-indexed on only three features and implied everything else was static. | Homepage | Removed that section and replaced it with a broader **Platform capability map** covering all planes, adjacent products, and primitives. |
| 2 | **Keg** — the new human VCS CLI for MonoFS — was missing from homepage, capabilities, architecture, and diagram assets. | Repo `monofs/docs/keg.md`, `monofs/cmd/keg` | Added homepage feature card, `/capabilities/#keg` deep dive + matrix row, homepage flow stage 01, and `keg-vcs-flow.svg`. |
| 3 | **FCB / `fcm-bridge`** was only a passing mention; on-call console, signed webhooks, ack callbacks, and Helm settings were not surfaced. | `capabilities_inventory.md`, `strata/docs/install.md` §FCB, `stratatools/partitions/fcm-bridge` | Expanded `/capabilities/#collab`, homepage capability map, matrix row, local endpoint lists (`fcb.strata.local`), and `oncall-fcb-kestrel-flow.svg`. |
| 4 | **Kestrel** decision/review workflow and Doctor Sentinel integration were under-described on the homepage. | `kestrel/README.md`, `strata/docs/local-kind.md` | Added Kestrel/FCB capability card, expanded capabilities section, FAQ, and on-call diagram. |
| 5 | **Shared primitives** (`access`, `kvs`, `packager`, `cfg`, `sqlagregator`, `prefetcher`, `tlsx`, `compressor`/`nzip`, `sse`, `k8s-top`, `aws`, `strata`) were reduced to a one-line chip strip. | Homepage, capabilities page | Added primitives card to homepage capability map and a full `/capabilities/#primitives` section with boundaries and repo links. |
| 6 | ASCII `<pre>` sketches for RUM, backup, and capacity flows looked broken/unpolished. | `/architecture/#data-flows` | Replaced with three responsive SVG diagram cards using theme CSS variables, explicit lanes, arrow labels, boundary footnotes, and mobile horizontal scroll. |
| 7 | No standalone design source files for the flow diagrams. | `landing/assets/` | Added 5 SVG source files under `landing/assets/diagrams/` plus a usage/theme README. |
| 8 | Local endpoint lists missed `fcb.strata.local`; homepage schematic did not mention Kestrel/FCB/Keg. | Homepage quickstart + demo strip + hero copy | Added endpoints and updated hero/summary/schema/FAQ copy. |
| 9 | FAQ/JSON-LD did not explain Keg, Kestrel, or FCB. | Homepage | Added visible FAQ entries and matching `FAQPage` JSON-LD; CSP hashes recomputed. |
| 10 | Architecture docs lacked a developer/on-call flow band alongside the six-plane topology. | `/architecture/` | Added `#dev-oncall-flows` with inline Keg and Kestrel/FCB diagrams. |
| 11 | Repository/system pages under-represent newer additions (Atlas, `access`, Keg, FCB as external companion) and repository counts need reconciliation against the public GitHub org. | `/systems/`, global counts | **Tracked below — not changed yet to avoid mixing unverified repo-count changes into this design pass.** |
| 12 | Demo had no Kestrel interactive surface; only Doctor/Guardian/LB-Edge/Agent were exact app UIs and Grafana/MonoFS simulated. | `/demo/` | **Fixed** — built real Kestrel React frontend from `kestrel/web`, added `/demo/kestrel/` + `kestrel-mock.js`, added Kestrel tab to `/demo/`, scenario card, truth-table row, and homepage Kestrel band. FCB remains described in capabilities/architecture (no exported standalone UI demo). |

## 2. Design files added in this pass

- `landing/assets/diagrams/rum-ingest-flow.svg`
- `landing/assets/diagrams/backup-restore-flow.svg`
- `landing/assets/diagrams/capacity-signal-loop.svg`
- `landing/assets/diagrams/keg-vcs-flow.svg`
- `landing/assets/diagrams/oncall-fcb-kestrel-flow.svg`
- `landing/assets/diagrams/README.md` (tokens, placement, editing rules)

## 3. Diagram design standard

- All diagrams use the 5-theme CSS token palette (`--bg`, `--panel`, `--ink`, `--muted`, `--faint`, `--line`, `--accent`, `--green`, `--amber`, `--violet`, `--red`).
- Every flow card includes a header explaining the path, a scrollable SVG canvas, and footer chips for defaults, boundaries, and non-claims.
- Numbers inside diagrams are only included when tagged as synthetic-lab or labeled as configured defaults; no production SLA language.
- Mobile behavior: diagram canvas scrolls horizontally while the page itself stays single-column.

## 4. Remaining gaps / recommended next actions

1. **Reconcile public repository count and `/systems/` directory** with the current GitHub org (verify whether the public count is still 17 or now includes Atlas / `access` / `stratatools`; add cards only after confirming the public list).
2. **Add optional demo surfaces for FCB and Kestrel** if they can be clearly labeled `SANDBOX / MOCK DATA` without pretending to be exact exported UIs.
3. **Add a Keg section to `/systems/`** or a code snippet tab if Keg gets its own documentation page; currently it is documented under MonoFS.
4. **Accessibility pass on diagrams**: add long-descriptions or a text summary adjacent to diagrams for screen-reader users if SVG complexity increases further.
5. **Update `/about/` and `/benchmarks/`** with the same Keg/FCB/Kestrel vocabulary only where it adds evidence rather than repeating the capability map.
