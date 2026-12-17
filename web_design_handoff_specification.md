# Web Design Specification: `sretoolhub.com` Redesign

**Goal:** Evolve `https://sretoolhub.com/` (`radryc/hub`) into a high-trust entry point that achieves **two goals simultaneously**:
1. **Promote Strata (Product Adoption):** Showcase the full, current platform—including **RUM**, **Backup**, **Capacity Management**, **full-stack load testing**, and **security review & hardening**—so engineers trust and try it.
2. **Promote `@radryc` (Personal Credibility):** Clearly establish the author as a **Senior / Tech Lead SRE with 20+ years of experience** building resilient, low-overhead distributed systems.

**Mandatory Constraint:** **Employment & IP Safe.** This is an independent open-source engineering project and personal technical portfolio. Do **not** include commercial SaaS pricing/enterprise sales funnels, employer references, or unverified production claims.

> **Data Dependency:** Populate every bracketed placeholder (`[FROM: ...]`) using the sanitized bundle produced from `ai_agent_discovery_brief.md`. Start with **`site-data-bundle.json`**, which links:
> - `capabilities_inventory.md` — RUM, Backup/DR, Capacity Management (Atlas + FinOps), core planes/primitives, licenses.
> - `load_test_metrics.json` — provenance-tagged full-stack k6 + in-cluster perf matrix metrics.
> - `security_posture.md` — code-derived security review & remediation posture (no live third-party pen-test claim).
> - `demo_and_asset_audit.md` — demo/screenshot freshness, mock sanitization, verified quickstart.
> - `author_profile_brief.md` — 20+ years SRE narrative, principles, safe links, do-not-mention list.
> - `benchmark_test_guide.md` — small reproducible benchmark-test guide for the `/benchmarks/` page and “Run it yourself” section.

**License status (verified 2026-12-17):** Apache-2.0 `LICENSE` files are present in all Strata component repositories, including **Guardian** and **Atlas** (added 2026-12-17). The `APACHE-2.0 • SELF-HOSTED` badge is safe to use across repo cards.

---

## 1. Visual System & Tone

* **Keep what works:** Retain the technical engineering aesthetic already in `landing/assets/`—dark/light theme toggle (`theme.js`), monospace (`JetBrains Mono`) + grotesk/sans (`Space Grotesk` / `Manrope`) pairing, and clean CSS design tokens (`tokens.css`, `ui.css`, `style.css`).
* **Upgrade scannability:** Replace dense prose walls with structured **spec tables, capability cards, architecture topology bands, and reproducible CLI/config snippets**.
* **Provenance Badges:** Introduce a subtle, consistent pill badge component for metrics and demos:
  * `SYNTHETIC LAB BENCHMARK` (for all lab load/perf numbers)
  * `SANDBOX / MOCK DATA` (inside interactive demos — `demo-shell.js` now mounts a persistent pill in top pages and embedded iframes; style it for both themes)
  * `APACHE-2.0 • SELF-HOSTED` (in hero and repo cards — verified across components)

---

## 2. Information Architecture & Page Blueprint

### A. Homepage (`landing/index.html`) — Dual-Track Flow

1. **Hero Section (Product-First + 60-Second Quickstart)**
   * **Headline:** Clear, technical value proposition for the unified Strata SRE platform (deployment, observability/RUM, resilience/backup, capacity, and CI/CD).
   * **Subheadline:** Concise mention that Strata is an open-source (Apache-2.0), self-hosted suite architected independently by `@radryc`.
   * **Primary CTAs:** `Try Quickstart` (jumps to CLI snippet) · `Explore Live Demos` (`/demo/`) · `View on GitHub` (`github.com/radryc`)
   * **Quickstart Strip — verified command** (`demo_and_asset_audit.md`):
     ```bash
     git clone https://github.com/radryc/strata.git
     cd strata
     make strata
     ./bin/strata up
     ```
     Local endpoints use `http://<service>.strata.local` (see `strata/docs/getting-started.md`), not old localhost ports. Do not use retired `./scripts/bootstrap.sh` or `./start.sh` commands.

2. **New & Expanded Capabilities Strip**
   * Add a prominent 3-column feature band directly below the hero/topology for the newest capabilities, paired with links into `/capabilities/`:
     * **RUM (Real User Monitoring):** `[FROM: capabilities_inventory.md]`
     * **Backup & Recovery:** `[FROM: capabilities_inventory.md]`
     * **Capacity Management:** `[FROM: capabilities_inventory.md]`

3. **Architecture Overview Band (6 Planes + Shared Primitives)**
   * Visual topology showing `Agent`, `LB-Edge`, `Doctor`, `Guardian`, `MonoFS`, and `Atlas` plus shared primitives (`kvs`, `packager`, `sqlagregator`, `prefetcher`, `tlsx`) with **updated integration points** showing where RUM, Backup, and Capacity Management attach `[FROM: capabilities_inventory.md]`.

4. **Proof Band: Load Testing & Security Review (Side-by-Side)**
   * **Left — Full-Stack Load Testing Summary:** 3–4 crisp KPI tiles (`throughput`, `p95/p99 latency`, `resource footprint`) tagged `SYNTHETIC LAB BENCHMARK` `[FROM: load_test_metrics.json]` + link to `/benchmarks/` and “Run it yourself” guide (`benchmark_test_guide.md`). New RUM and backup lab figures are available from the 2026-12-17 suite: RUM ingest 501.7 events/s at p95 30.4 ms; RUM summary known scaling boundary (2 RPS p95 712 ms; ~16.5 req/s saturation at 20 RPS offered); backup CLI 9,001 files/33.7 MB worker avg 254.9 ms (~132 MB/s), drill RTO 81.3 ms. Include the RUM summary caveat honestly rather than implying high-rate summaries are solved.
   * **Right — Security Review & Hardening Summary:** Hardened boundary checklist (auth/mTLS, input/API validation, redaction, supply-chain/CI gates) `[FROM: security_posture.md]` + link to `/security/`. Frame as **code-derived security review, remediation tests, and fail-closed defaults** — do not claim a third-party penetration-test certificate.

5. **Interactive Demo Showcase**
   * Cards launching `landing/demo/` (`doctor`, `guardian`, `lb-edge`, `agent`, `grafana`) using updated screenshots `[FROM: demo_and_asset_audit.md]`, with a clear `SANDBOX / MOCK DATA` indicator. Note: demo bundles/screenshots still need refresh (see audit); banner is implemented.

6. **Personal Authority Band: "Built by `@radryc` — Senior / Tech Lead SRE (20+ Years)"**
   * Positioned cleanly near the bottom third of the homepage so it strengthens trust *without* turning the landing page into a résumé.
   * **Content:** Concise bio `[FROM: author_profile_brief.md]`, 3–4 engineering principle bullets (first-principles systems design, deterministic/fail-closed safety, observability-driven reliability, AI-agentic build workflows), and links to `/about`, GitHub (`@radryc`), LinkedIn, and safe contact.

---

### B. Dedicated Subpages (Update Scope)

| Route | Required Designer Updates | Data Source |
| :--- | :--- | :--- |
| `/capabilities/` | Add full sections for **RUM**, **Backup**, and **Capacity Management** alongside existing planes/primitives (including Atlas); include "when to use" tables, explicit boundaries (opt-in RUM, backup defaults off, Atlas observe-mode default), and RUM/backup synthetic-lab benchmark notes. | `capabilities_inventory.md` |
| `/architecture/` | Update topology diagrams and data-flow notes to include RUM ingestion, backup snapshot/restore paths, and capacity signal loops (Atlas + FinOps/Guardian integration). | `capabilities_inventory.md` |
| `/benchmarks/` | Replace stale figures with full-stack load test tables, test environment specs, methodology notes, and `SYNTHETIC LAB BENCHMARK` labels. Include the new **RUM ingest/summary** and **Backup/restore/drill** lab results with their caveats. Add a **“Run it yourself” / benchmark methodology guide** section linking the reproduction commands, provenance rules, and caveats from `benchmark_test_guide.md`. | `load_test_metrics.json`, `benchmark_test_guide.md` |
| `/security/` | Add a **Security Review & Hardening** section summarizing scope, boundary checks, remediation categories/counts, and verified mitigations (no raw exploit details, no unpatched advisory IDs). Add a provenance note that this is code-derived review + remediation tests, not a live third-party pen-test report. | `security_posture.md` |
| `/demo/` | Keep the visible `SANDBOX / MOCK DATA` banner/pill in `demo-shell.js` for top pages and iframes; refresh thumbnails/screenshots and rebuild outdated demo bundles; highlight RUM/backup/capacity scenarios where available. | `demo_and_asset_audit.md` |
| `/about` (`content/about.md`) | Strengthen the **20+ years Senior / Tech Lead SRE** narrative, engineering philosophy, and AI-agentic workflow story—strictly employer-safe. Reconcile route (`/#about` anchor vs a real `/about` page) and replace legacy content; use `author_profile_brief.md`. | `author_profile_brief.md` |

---

## 3. Employment & IP Guardrails for Design & Copy

* **No commercial sales CTAs:** Use *"Open-source collaboration"*, *"Technical feedback"*, *"Speaking / Discussions"*, or *"Connect on LinkedIn"* on the contact form (`functions/api/contact.js`)—never *"Book a demo"*, *"Contact Sales"*, or *"Enterprise Support"*.
* **No employer signals:** Confirm zero employer names, logos, internal metrics, or proprietary screenshots appear anywhere on the site or in `<meta>` / OpenGraph (`og.png`) tags.
* **Clear ownership wording:** Frame Strata as an independent Apache-2.0 open-source engineering project maintained in personal capacity.
* **Demo/mock hygiene:** Keep mock data synthetic/sandbox-only. Cleanups already applied: `.internal` placeholder hostnames → `.example`, personal mock actor name → `operator`, optional provider URL → `api.example.com`. Keep personal contact recipient config server-side only; public contact remains `radryc@sretoolhub.com`.
* **Accurate security wording:** No “pen-tested/certified”, “zero vulnerabilities”, or “production SLA” claims. Use `SYNTHETIC LAB BENCHMARK` and explain lab hardware/environment.

---

## 4. Designer Delivery Checklist

- [ ] Desktop & mobile responsive layouts for Homepage + updated subpages (`/capabilities/`, `/architecture/`, `/benchmarks/`, `/security/`, `/demo/`, `/about`).
- [ ] All bracketed metrics, capability cards, and security items populated strictly from the verified data bundle (`site-data-bundle.json` + referenced artifacts).
- [ ] `SYNTHETIC LAB BENCHMARK` and `SANDBOX / MOCK DATA` pill components styled for both dark and light themes; persistent sandbox banner verified inside all demo iframes.
- [ ] Quickstart uses verified `make strata && ./bin/strata up` flow and `*.strata.local` endpoints; no stale `bootstrap.sh`/`start.sh` references; JSON-LD CSP hashes updated for any changes.
- [ ] `/benchmarks/` includes methodology/test environment and “Run it yourself” section derived from `benchmark_test_guide.md`.
- [ ] Refreshed OpenGraph preview image (`landing/assets/og.png` / `tools/generate-og.py`) reflecting Strata's expanded scope + `@radryc`.
- [ ] Contact section copy verified as non-commercial and conflict-free; no employer/internal/personal secrets exposed.
- [ ] Remaining demo refresh items tracked: rebuild Doctor/Guardian/Agent demo bundles, refresh stale screenshots, align counts/About route.
