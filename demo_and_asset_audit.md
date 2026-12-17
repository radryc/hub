# Demo & Asset Audit

**Collected:** 2026-12-17  
**Scope:** `hub/landing/demo/` (`doctor`, `guardian`, `lb-edge`, `agent`, `grafana`, `mock/*.js`, `agent-embed`), `hub/landing/coverage/data.json`, `hub/landing/assets/screens/`, `hub/landing/index.html`, `hub/content/`.

## 1. Screenshots, Videos & Demo Bundles — Freshness Audit

Reference feature dates from repository history:
- Doctor RUM SDK/UI + Backups UI: **2026-12-12**; Errors UI: **2026-12-12**; Profiles flamegraph/diff: **2026-12-13**; On-call UI: **2026-12-11**; Atlas Capacity UI + cost/FinOps: **2026-12-15**; mobile/daylight UI fixes: **2026-12-16**.
- Guardian supply-chain UI: **2026-12-13**; Atlas capacity pool bindings/rollout gates/cluster assets: **2026-12-15**; HCL partition/import support: **2026-12-16**.
- Agent Atlas read-only tools + skills/subagents/web tools: **2026-12-15**.
- LB-Edge last UI feature commits: **2026-12-04/06** (later commits are build/dependency updates); screenshot/demo likely current but should be rechecked after final theme/build.

| Asset | Last modified | Relative to current UI | Missing / stale features | Action |
| :--- | :--- | :--- | :--- | :--- |
| `landing/demo/doctor/` (`assets/index-Ds-y-B11.js`, `doctor.png`) | 2026-12-06 | **Out of date** | Bundle predates RUM, Backups, Profiles, Errors, On-call, Atlas Capacity, Cost/FinOps, rejected-series/quota updates, and 2026-12-16 UI fixes. Grep of bundle finds `RUM: 0`, `Backups: 0`, `Profiles: 0`, `Atlas: 0`, `Cost: 0`. | Rebuild demo app with current Doctor (`scripts/build-demo-apps.sh` after updating sibling checkout); add mock endpoints for `/v1/rum/*`, `/v1/backup/catalog`, `/v1/errors*`, `/v1/profiles/*`, `/v1/atlas/*`, `/v1/cost/*`, `/v1/oncall/*`; refresh thumbnail. |
| `landing/demo/guardian/` (`app.js`, `guardian.png`, `index.html`) | 2026-12-06 | **Out of date** | Predates supply-chain posture/waivers (12-13), Atlas `defaults.capacity.poolSet` bindings + planning fan-out (12-15), feature flags/rollout gates/cluster assets (12-15), HCL bundle import (12-16), and 2026-12-16 daylight/search polish. | Rebuild demo bundle; add mock fixtures for supply-chain attestations/policy/waivers, rollouts/flags, capacity pool set, HCL/import views if exposed. |
| `landing/demo/agent/` bundle + `otto.mp4`, `steve.mp4`, `*-avatar.jpg`, `otto-poster.jpg` | Bundle 2026-12-04; media 2026-12-04 | **Out of date for feature demo** | Bundle predates Agent Atlas tools, skills/subagents/memory/web tools (12-15) and new UI copy; videos are 10s persona loops (no embedded metadata beyond encoder) and are not UI-feature-specific, but are older than current build. | Rebuild demo Agent bundle; refresh/keep videos only if persona visuals unchanged; add at least one mock scenario showing Atlas explain/simulate or skills/subagents if current UI exposes them. |
| `landing/demo/lb-edge/` (`index.html`, `dashboard.js`, `theme*.js`) | 2026-12-04 / 2026-12-06 | **Likely current** | Matches 12-04 upstream/connection/failover views + 12-06 theme persistence; no later LB UI feature commits found. | Re-verify against current LB UI; regenerate thumbnail/screenshot if theme tokens changed. |
| `landing/demo/grafana/` simulated surface | 2026-12-06 | **Stale for new capabilities** | Simulated Grafana-style dashboard does not show RUM, Backup/RTO-RPO, or Atlas Capacity/RUM dashboards; still labeled simulated surface. | Add/refresh simulated panels for RUM vitals, backup catalog, Atlas capacity; keep “simulated surface” label. |
| `landing/demo/mock/doctor-mock.js` | 2026-12-04 | **Out of date** | No handlers for `/v1/rum/*`, `/v1/backup/*`, `/v1/errors*`, `/v1/profiles/*`, `/v1/atlas/*`, `/v1/cost/*`, `/v1/oncall/*`. Existing handlers cover alerts/SLOs/incidents/traces/logs/SQL/quota/cache/federation/probes. | Add synthetic fixtures for new capabilities; normalize identifiers listed in §2. |
| `landing/demo/mock/guardian-mock.js` | 2026-12-04 | **Out of date** | Handlers limited to overview/partitions/catalog/pushers/repos/scans/sets/display-profiles/AWS unmanaged; no supply-chain, rollout/flags, capacity pool bindings. | Add synthetic fixtures or document omitted views. |
| `landing/demo/mock/agent-mock.js` | 2026-12-04 | **Out of date** | Sessions/Nightwatch/agent status/proposal/settings only; no Atlas tool/skills/subagent surfaces. | Refresh fixtures alongside Agent bundle. |
| `landing/demo/mock/lb-edge-mock.js` | 2026-12-04 | **Current enough** | Routes/overview/drains/me match LB dashboard views; synthetic data. | Optional identifier normalization (see §2). |
| `landing/demo/assets/demo-shell.js` | 2026-12-17 (patched) | **Fixed** | Persistent `SANDBOX / MOCK DATA · simulated local data` pill/badge now mounts in both top-level demo pages and embedded iframes; keeps reset/exit controls. Still needs visual styling/theme pass by designer. | Verify light/dark contrast and mobile placement during redesign. |
| `landing/assets/screens/doctor.webp` | 2026-12-06 | **Out of date** | Alt text mentions On-Call Triage/firing Sentinel alerts; screenshot predates On-call/RUM/Backups/Profiles/Errors/Atlas/Cost views and new 22-item sidebar. | Replace with updated Doctor screenshot (ideally showing RUM/Backups/Atlas or updated sidebar + overview). |
| `landing/assets/screens/guardian.webp` | 2026-12-06 | **Out of date** | Missing supply-chain, capacity pool bindings, rollout gates/flags, HCL UI polish. | Replace with updated Guardian screenshot. |
| `landing/assets/screens/lbedge.webp` | 2026-12-06 | **Likely current** | Matches LB-Edge Routes console; no later LB UI features. | Re-verify/regenerate for consistency. |
| `landing/assets/screens/grafana.webp` | 2026-12-06 | **Stale for new capabilities** | No RUM/backup/capacity panels. | Regenerate if new dashboards added; otherwise label as illustrative Grafana-style mockup. |
| `landing/assets/screens/kestrel.webp` | 2026-12-16 | **Current** | Matches 12-16 Kestrel workspace copy/sidebar. | Keep; no RUM/backup/capacity views expected here. |
| `landing/demo/index.html` | 2026-12-16 | **Shell current, content stale** | Tab list has Doctor, Guardian, MonoFS, Grafana, LB-Edge, Agent — no Atlas Capacity/RUM/Backup scenario tab/card; still describes only 4 exact product UIs + 2 simulated surfaces. | Update cards/copy to include newly expanded capabilities; keep truthful exact-vs-simulated labels; add `SANDBOX / MOCK DATA`. |

**Screenshot/video metadata check:** MP4 tags contain only `major_brand`, `minor_version`, `compatible_brands`, `encoder=Google`; no personal/EXIF/GPS tags found. Images could not be metadata-inspected with `exiftool` (not installed in environment); filenames/HTML alt text reviewed. Re-export new screenshots with metadata stripped.

## 2. Mock Dataset & Asset Sanitization Audit

### 2.1 Synthetic/sandbox identifiers confirmed

Scanned `landing/demo/mock/*.js`, `landing/demo/assets/demo-shell.js`, `landing/demo/**/index.html`, `landing/coverage/data.json`, and text references in landing HTML. No live secrets, API keys, bearer tokens, real employer domains, real customer names, or production hostnames were found. Representative values are synthetic:

- Emails: `demo@strata.local`, `oncall@strata.demo`, `admin@example.com` (from `strata.example`/`acme.example` fixtures).
- Domains/URLs: `*.acme.example`, `strata.local`, `strata.demo`, `example.com`, `github.com/radryc/...` (public project links), `github.com/acme/platform` (synthetic org).
- IPs: RFC1918 documentation-style synthetic cluster addresses `10.42.x.x`, `10.0.0.9`.
- AWS account: `123456789012` (standard example placeholder); ARNs/resources use `acme` placeholder names.
- Coverage data (`landing/coverage/data.json`): only `github.com/radryc/*` repo URLs, package names, coverage/test counts — no employer/customer data.
- `sk-` regex hits in `guardian-mock.js` were false positives inside task IDs (`task-current-...`, `task-rollback-1`); no secret-like token values found.

### 2.2 Flags / cleanups

| File / location | Finding | Status / action |
| :--- | :--- | :--- |
| `landing/demo/mock/doctor-mock.js` lines 673, 770 | Synthetic `.internal` hostnames: `http://catalog-api.internal:8080/healthz`, `http://doctor-ingest.internal:18080/healthz`. | **Fixed** — replaced with `*.example`. |
| `landing/demo/mock/guardian-mock.js` line 154 | Generated endpoint `name + ".internal"`. | **Fixed** — replaced with `name + ".acme.example"`. |
| `landing/demo/guardian/index.html` line 463 | Placeholder `http://guardian-awsread:19090`. | **Fixed** — replaced with `http://guardian-awsread.example:19090`. |
| `landing/demo/mock/doctor-mock.js` lines 841, 852; `guardian-mock.js` lines 558, 560 | Personal first name `radek` used as owner/actor in synthetic incidents/rollouts. | **Fixed** — replaced with `operator`. |
| `landing/demo/mock/agent-mock.js` lines 487-492 | Real third-party provider base URL `https://api.deepseek.com` / model `deepseek-chat` in synthetic settings. No key stored. | **Fixed** — neutralized to `https://api.example.com` / `demo-model` / `example` provider. |
| `landing/demo/agent/assets/index-Cnx8jxLm.js` (product UI placeholders) | Local kind/dev service placeholders like `http://authentik.authentik.svc.cluster.local:9000/...`. These are local-lab cluster DNS examples, not employer infrastructure, but match `.svc.cluster.local` pattern. | **Pending bundle rebuild** — normalize placeholders when rebuilding demo Agent bundle. |
| Outside demo scope: `hub/contact-worker/wrangler.toml` and `hub/LANDING.md` | Personal Gmail recipient address appears in server-side contact config and docs (not rendered on landing/demo/coverage). | Keep recipient server-side only; do not expose in public page copy/screenshots/JSON-LD. Public contact address remains `radryc@sretoolhub.com`. |

### 2.3 Demo network behavior

- Doctor, Guardian, Agent, and LB-Edge mocks monkey-patch `window.fetch` and serve in-browser canned data; `agent-mock` uses mock WebSocket/timer behavior; no backend calls are required. Placeholder URLs inside fixture strings are not invoked.
- Grafana and MonoFS surfaces are explicitly simulated HTML/JS surfaces, labeled “simulated surface”.
- Contact form copy is non-commercial (“Architecture notes, bug reports, or collaboration...”); no “book a demo”, “contact sales”, “enterprise support”, or pricing CTAs found in landing/functions/contact-worker.

## 3. Quickstart / CLI Command Audit

### 3.1 Current verified quickstart

Verified against `strata/README.md`, `strata/docs/getting-started.md`, `strata/Makefile`, and local executables on 2026-12-17:

```bash
git clone https://github.com/radryc/strata.git
cd strata
make strata
./bin/strata up
```

- `make strata` succeeded and built `./bin/strata`.
- `./bin/strata --help` and `./bin/strata version` work; `./bin/strata up --dry-run --cluster kind --skip-build` prints the expected kind/Helm install flow (including Atlas defaults) without executing workload rollout in dry-run mode.
- `./scripts/strata-demo.py --list` works and lists 22 guided tour steps including `appobs` (RUM/profiles/errors), `atlas`, `backup`, `finops`, `supplychain`, `oncall`, `status`.
- `strata up` creates the `strata-dev` kind cluster, installs ingress-nginx, deploys the Helm chart, and enables Atlas defaults (`atlas.enabled=true`, observe mode, gateway enabled, default pool set).
- Prerequisites from docs: Docker, `kubectl`, Helm 3.12+, `kind` (or `k3d`), Go 1.24+ for CLI; **note** sibling modules `doctor`/`monofs` declare `go 1.26.12`, so local sibling image builds (`strata up --local`) require Go 1.26.12+ (update docs/landing prerequisites accordingly).
- Local endpoints after `strata up` are `http://<service>.strata.local` (add hosts entries as in `docs/getting-started.md`; includes `guardian`, `monofs`, `doctor`, `agent`, `lb`, `fcb`, `grafana`, `prometheus`, `authentik`, `kestrel`, `atlas`, `atlas-gateway`, plus `*.lb.strata.local` app ports) — **not** the old `localhost:28090/28080/28081/29020` ports shown in the current landing quickstart.
- Hub preview command verified: `cd hub/landing && python3 -m http.server 8000` serves `index.html` (tested on local port 18099 with curl). `hugo --minify` wrapper exists but was not rebuilt during this audit.

### 3.2 Outdated quickstart / command references — fixed 2026-12-17

| Location | Previous stale text | Current status |
| :--- | :--- | :--- |
| `landing/index.html` hero command | `strata/scripts/bootstrap.sh up` | **Fixed** — `git clone https://github.com/radryc/strata.git && cd strata && make strata && ./bin/strata up` |
| `landing/index.html` quickstart section | `bootstrap.sh up`; old localhost ports 28080-29020; old prereqs; `bootstrap.sh k8s/aws` | **Fixed** — current `make strata && ./bin/strata up`, `*.strata.local` endpoints, Helm 3.12+/Docker/kind/Go 1.26.12+ note, existing-cluster/cloud guidance |
| `landing/index.html` answer card | `./scripts/bootstrap.sh up` | **Fixed** — `make strata && ./bin/strata up` |
| `landing/index.html` FAQ visible + JSON-LD | `./scripts/bootstrap.sh up` with BuildKit/OpenSSL | **Fixed** — updated both copies, `dateModified` → 2026-12-17, `_headers` JSON-LD CSP hashes recomputed |
| `landing/systems/index.html` repo description | `./scripts/bootstrap.sh up` | **Fixed** — `make strata && ./bin/strata up` |
| `hub/content/_index.md`, `content/about.md`, `content/posts/getting-started-with-sre.md` | Legacy `./start.sh`, `your-org`, old URLs/service list | **Fixed** — updated to current commands/endpoints and expanded capabilities; legacy Hugo wrapper still disabled for content |
| `hub/landing/index.html` footer/nav/JSON-LD counts | 5 connected planes / 17 repos / 8,459 tests vs 6 planes with Atlas | **Pending designer** — align plane count and About route (`/#about` vs `/about`) across pages during redesign. |

## 4. Handoff Actions for Designer

1. **Pending:** Rebuild/refresh Doctor, Guardian, Agent, and Grafana demo surfaces + mock fixtures; add RUM, Backup/RTO-RPO, and Atlas Capacity/Cost scenarios or cards.
2. **Done (style pass pending):** `SANDBOX / MOCK DATA` pill/banner added to `demo-shell.js` for top pages and iframes; designer should style `SYNTHETIC LAB BENCHMARK` and sandbox badges for both themes.
3. **Pending:** Replace stale Doctor/Guardian/Grafana screenshots and refresh thumbnails; keep Kestrel; verify LB.
4. **Done:** Quickstart copy/JSON-LD/legacy content fixed; `_headers` JSON-LD CSP hashes updated. Designer should align plane counts and About route during redesign.
5. **Done:** Mock `.internal` hostnames, `radek` actor names, and optional external provider URL normalized.
6. **Done / keep:** Contact copy non-commercial; never render personal Gmail/config secrets.
7. **New:** Link the benchmarks page to `benchmark_test_guide.md` / “Run it yourself” guide and keep `SYNTHETIC LAB BENCHMARK` labels.
