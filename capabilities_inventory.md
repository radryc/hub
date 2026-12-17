# Strata Capabilities Inventory

**Collected:** 2026-12-17  
**Scope:** Active `/home/rydzu/strata` repositories and `hub/landing/capabilities/`  
**Provenance:** Open-source repository docs/code and synthetic lab artifacts only. No employer, customer, or production data.

## 1. New / Recently Expanded Capabilities

### 1.1 Real User Monitoring (RUM)

| Field | Verified detail |
| :--- | :--- |
| **Product / plane** | Doctor observability plane (`doctor`), served by `doctor-query` at `/rum.js` and `/v1/rum/ingest`. |
| **What it captures** | Page views; Core Web Vitals LCP, CLS, FCP, TTFB, and INP; JavaScript `error` / `unhandledrejection` events (with stack frames normalized into grouped error issues); Resource Timing counts/durations; optional partition label and `traceparent` (captured, not yet linked to trace search). |
| **Privacy by design** | Respects Do Not Track; stores only a random session id in `sessionStorage` (never a user id); strips URL query strings and fragments; caps URL/message/stack/session fields; rejects request bodies; no DOM text; browser errors can be grouped into Doctor error issues. |
| **Ingestion path** | Browser loads dependency-free SDK `/rum.js` (configured by `window.STRATA_RUM = {tenant, partition?, endpoint?}`). SDK queues events and flushes batches of up to 50 via `navigator.sendBeacon` (fallback `fetch` keepalive) to `POST /v1/rum/ingest`; flushes on `pagehide`. |
| **Ingress controls** | `/rum.js` and `/v1/rum/ingest` are auth-exempt for browser submission (through `doctor-query`); origin allowlist when `DOCTOR_RUM_ALLOWED_ORIGINS` is configured; per-tenant fixed-window rate limit (`DOCTOR_RUM_RATE_PER_MINUTE`, default 600/min); request body capped at 1 MiB and 200 events; optional partition ACL filtering on authenticated summaries. |
| **Storage** | Daily JSON batches under MonoFS `/doctor/v1/rum/<tenant>/<YYYY-MM-DD>/<batch-id>.json` (configurable `DOCTOR_RUM_STORE_ROOT`); tenant directory names sanitized; retention prunes whole day directories older than `DOCTOR_RUM_RETENTION_DAYS` (default 30), at most hourly. |
| **Query / UI** | `GET /v1/rum/summary?from=&to=` returns page views, error count/rate, resource count, web-vital p50/p75/p95, and top pages. Doctor UI route `/rum` renders vitals percentiles, page views, and JS error rate. |
| **Overhead / guardrails** | Dependency-free SDK; no separate RUM ingest service; batches capped at 1 MiB / 200 events; fixed-window per-tenant limiter; retention pruning amortized hourly; enabled by `DOCTOR_RUM_ENABLED=true` (off by default). **Synthetic lab benchmark (2026-12-17):** ingest at 10.03 batches/s × 50 events (501.7 events/s) → p50 20.9 ms, p95 30.4 ms, p99 36.9 ms, 0 errors/0 dropped; summary query scans day JSON batches per request and is slower: 2 RPS → p95 712 ms (fails 500 ms budget), 20 RPS offered saturates at ~16.5 req/s with p95 ~2.9 s and 46 dropped iterations. Cache/daily rollups are the next optimization before high-rate dashboard use. |
| **Where it sits** | Observability plane, separate public browser-intake path on `doctor-query` (not the `doctor-ingest` OTLP pipeline). Summary data sits in MonoFS alongside Doctor state. |
| **Source docs / code** | `doctor/docs/rum.md`, `doctor/internal/rum/rum.go`, `doctor/internal/query/rum_handlers.go`, `doctor/frontend/src/pages/RUMPage.tsx`, `docs/design/sre-gaps/implementation/P0-07-profiling-rum-error-tracking.md`. |

**Boundary to state on the site:** RUM is opt-in; `traceparent` is captured but not yet joined to trace search; it is not a session-replay product.

### 1.2 Backup & Disaster Recovery

| Field | Verified detail |
| :--- | :--- |
| **Product / tooling** | `monofs-backup` CLI/worker (`monofs/cmd/monofs-backup`, `monofs/pkg/backup`), wired through Helm `backup.*` values and the `backup` partition bundle. |
| **Supported targets / units** | MonoFS metadata checkpoint (live Pebble checkpoint via node `POST /admin/checkpoint`, flushed WAL, captured under `--checkpoint-root`); MonoFS content / content-addressed object manifest; generic prefix snapshots (e.g. `guardian/` and `guardian-system/` NDJSON export); Kestrel SQLite via `VACUUM INTO` (`--sqlite-unit`); extra configured `--unit name=path` units. Agent state is an emptyDir and has no durable backup unit in the current chart; telemetry is treated as retention-only, not backed up. |
| **Consistency / snapshot approach** | Content-addressed manifest per run with per-object SHA-256 checksums; units record method (`checkpoint`, `prefix`, `sqlite`, `wal`), object counts, and revision where available; manifests chain via `previousId` / `previousHash`; scheduler builds, verifies, and prunes on a fixed cadence. |
| **Verification / restore testing** | `verify` re-reads every recorded checksum and fails on mismatch; `restore --manifest --dir --target` re-verifies, restores in dependency order (`object-store → metadata → logengine → guardian-state → app-stores`), re-hashes files, refuses non-empty targets without `--force`, and writes a restore report. Weekly scheduled `monofs-backup drill` verifies the newest manifests, measures RTO, signs results with `STRATA_BACKUP_DRILL_SECRET`, and fails the CronJob on failure. Quarterly `game-day` CronJob restores into a throw-away target and records a report. Production restore requires `backup.restore` scope + Plan-13 approval + `--force-production` and a signed, expiring, manifest-scoped approval (`STRATA_BACKUP_APPROVAL_KEY`). |
| **Retention / immutability** | Default retention counts daily 7 / weekly 4 / monthly 6 (`monofs-backup` flags); scheduler `--keep=10` prunes oldest manifests but never deletes the newest verified manifest. Optional S3 Object Lock upload (`--object-lock-mode GOVERNANCE|COMPLIANCE --object-lock-until 8760h`); encryption metadata never stores keys. Encryption supports `age`, KMS, and `pq-mlkem`; key-unavailable restore fails closed. |
| **Cadence** | Helm defaults: daily backup `0 2 * * *`; weekly drill `0 3 * * 0`; quarterly game day `0 4 1 */3 *`; `backup.enabled=false` by default, `--once` worker invoked by CronJob. |
| **RPO/RTO design catalog** | Published by `backup.Catalog` and surfaced in Doctor Backups UI via `GET /v1/backup/catalog` (returns `{catalog, restoreOrder}`). **Values are design targets in the synthetic/lab catalog, not production SLAs.** |

**RPO/RTO catalog (design targets):**

| Component | RPO | RTO | Method | Cadence |
| :--- | ---: | ---: | :--- | :--- |
| `monofs-metadata` | 15 min | 1 h | checkpoint + replica | monthly |
| `monofs-content` | 0 (content-addressed) | 2 h | object store + manifest | quarterly |
| `guardian-state` | 15 min | 1 h | prefix snapshot | monthly |
| `kestrel` | 1 h | 30 min | sqlite backup + ledger | quarterly |
| `agent` | 24 h | 1 h | sqlite backup | quarterly |
| `audit` | 0 (anchored) | 4 h | WAL + anchor | quarterly |

**Alerts / integration:** worker posts `BackupFailed` Alertmanager alert to Sentinel when `--notify-url` is set; drill failure fails the CronJob; Doctor `/backups` page renders the RPO/RTO catalog, methods, drill cadence, and restore order (run/drill history files live on the backup PVC / report artifacts; no dedicated history API is present in this snapshot).

**Synthetic lab benchmark (2026-12-17, local filesystem, `monofs-backup` CLI):** 901 files / 3.9 MB (prefix units + SQLite VACUUM INTO) → worker avg 42.9 ms (~91 MB/s), verify 14.8 ms, restore 35.8 ms, signed drill RTO 11.3 ms, max RSS ~26 MB; 9,001 files / 33.7 MB → worker avg 254.9 ms (~132 MB/s), verify 105.7 ms, restore 381.3 ms, signed drill RTO 81.3 ms, max RSS ~33 MB; 3-manifest chain verified and all objects/checksums restored. This measures local backup/restore/drill CLI behavior, not cloud upload throughput or payload encryption throughput (manifest encryption field was `age`).

**Source docs / code:** `docs/design/sre-gaps/implementation/P0-10-backup-dr.md`, `docs/design/sre-gaps/P0-10-backup-dr.md`, `monofs/pkg/backup/backup.go`, `monofs/pkg/backup/schedule.go`, `monofs/pkg/backup/drill.go`, `strata/deploy/helm/strata/values.yaml` (`backup:`), `strata/deploy/helm/strata/files/partitions/backup.yaml`, `doctor/frontend/src/pages/BackupsPage.tsx`.

**Boundary to state on the site:** v1 is same-region with optional Object Lock; no cross-region backup; telemetry is retention-only; chart backup defaults are off; RPO/RTO are catalog targets.

### 1.3 Capacity Management

Capacity management is split across two cooperating components:

#### Atlas — active multi-cloud capacity brokerage and routing (`atlas/`)

| Field | Verified detail |
| :--- | :--- |
| **Plane / binaries** | Capacity & routing plane: `atlasd` (control plane), `atlas-agent` (per-cluster daemon), `atlas-gateway` (L7 API/LLM proxy), `atlasctl` (operator CLI). |
| **Signals / metrics used** | `atlas-agent` reports `SupplySnapshot`s from Kubernetes Nodes, Pods (including `Pending` age), Metrics, Karpenter `NodeClaim` / Cluster Autoscaler events, RTT, and cloud spot termination notices. `WorkloadCapacity` carries desired/ready/pending replicas, max pending age, queue depth, utilization, p99 latency, and 429 error rate. Effective unit rates come from `PoolRate`/`Commitment` in MonoFS and from `doctor-cost` amortized rates when `<48h` fresh (fallback marks stale). |
| **Forecasting / headroom** | Optimization tick default 5s (immediate on stockout/preemption/429). Locality-First with Cost Waterfall tier order `reserved → on-prem → spot → on-demand → api`; packs home pool and unused commitments first, then residual demand; deterministic scoring blends compute + egress + RTT + cold start − commitment bonus. Proactive pre-scale when home pool crosses `utilizationWatermark` (default **0.70**); `minWarmPerSpillPool` warm headroom; hysteresis via `MinSavingsRatio`/`DwellSeconds` (defaults 15% / 15m) for non-emergency moves; drain-back when pressure recedes below `utilizationWatermark - 0.15`. Companion FinOps forecasting in Doctor uses an EWMA(alpha=0.4) × weekday-factor 30/90-day spend forecast with ±1.96σ band, p95 rightsizing with 1.2× headroom and manual-approval Guardian `ChangeProposal`, and budget alerts at 50/80/100%. |
| **Saturation alerts / guardrails** | `Saturation` trigger when avg utilization ≥ watermark, queue depth ≥ watermark, p99 latency > threshold, or 429 rate > threshold; `PendingTimeout` trigger; stockout (`InsufficientInstanceCapacity`) / preemption emergency triggers bypass cost hysteresis; pool health states include `STOCKOUT_COOLDOWN` (2m→5m→15m ± jitter), `PREEMPTING`, `DRAINING`; guardrails: `maxHourlySpendUsd`, `maxScaleStepPerMin`, freeze/unfreeze, 5xx negative-feedback breaker (two consecutive 15s windows), Guardian `joins` downstream-health gate; decision traces emitted to Doctor `/v1/atlas/events` timeline; Doctor UI Atlas Capacity page proxies explain/simulate/drain/restore/freeze/keys/timeline. |
| **Scaling / placement integration** | Sits above K8s clusters and delegates node scaling to Karpenter / Cluster Autoscaler / GKE Autopilot. Guardian Partitions may set `defaults.capacity.poolSet` (gated `GUARDIAN_ATLAS_POOLS_ENABLED`); Guardian fans manifests to reachable pools, marks unreachable pools `OUT_OF_SYNC`, ignores `spec.replicas` diff for `atlas.strata.io/managed: "true"` workloads, bootstraps home replicas at `minReplicas` and spill pools at `minWarmPerSpillPool`. `atlas-agent` applies monotonic-epoch plans to Deployments and optionally reconciles optional Tier-1 Envoy Gateway `HTTPRoute`/`Backend`/`BackendTLSPolicy` (SPIFFE mTLS + `X-Strata-Atlas-Hop: 1`) when `ATLAS_GATEWAY_NAME` is set. `atlas-gateway` enforces virtual keys, model/pool ACLs, RPM/TPM/concurrency/USD budgets, SSE token accounting, and pre-flush 429/502/503 failover across OpenAI/Anthropic/Gemini/OpenAI-compatible providers. |
| **State / resilience** | All durable state under MonoFS `/atlas/v1` (CAS versions + `MutationContext` audit) with local fail-static disk cache; single-writer `atlasd` lease and one-way region mirroring/replication (`ATLAS_HA_MODE=active-active`, `ATLAS_REPLICA_*`); `atlas-agent` peer gossip / local fallback planning during control-plane outage. |
| **UI / CLI / Agent** | `atlasctl pools|plan|explain|simulate|drain|restore|freeze|unfreeze|keys`; Doctor `/atlas` page; Agent read-only tools `atlas_explain` and `atlas_simulate`. |
| **Rollout boundaries** | Helm `atlas.enabled=false` and `atlas.gatewayEnabled=false` by default; `strata up` opts in (`atlas.mode=observe` default, active scaling/Tier-1 spillover opt-in). Envoy Gateway is optional and not installed by the chart; LB-Edge remains the default L4 traffic plane. Cross-region sync is a one-way mirror per configured peer, not multi-writer consensus. `ATLAS_COST_BLEND` / `ATLAS_JOINS_GATE` default false. |
| **Source docs / code** | `docs/products/atlas.md`, `atlas/README.md`, `docs/design/sre-gaps/P0-32-atlas-capacity-management.md`, `docs/design/sre-gaps/implementation/P0-32-atlas-capacity-management.md`, `atlas/internal/optimizer/*`, `docs/design/sre-gaps/implementation/P0-09-finops-capacity.md`, `doctor/internal/cost/*`, `strata/deploy/helm/strata/templates/atlas.yaml`. |

## 2. Existing Core Planes & Shared Primitives

**Snapshot commits checked:** 2026-12-17 working tree.  
**Test counts / coverage snapshot:** `hub/landing/coverage/data.json`, generated 2026-12-14T22:19:26Z, commit `e0ec4625a628`: **8,459 tests across 15 measured modules**; Tier A coverage 92.5% (69,258 / 74,872 statements). `tlsx` shows 0 tests in this snapshot (coverage not measured there).

| Component (repo) | Plane / role | Current status | Apache-2.0 license status | Latest commit | Tests (snapshot) | One-line description |
| :--- | :--- | :--- | :--- | :--- | ---: | :--- |
| **Agent** (`agent`) | Assistance plane | Active; pre-1.0; working tree includes 2026-12-15 Atlas tools + skills/subagents/web tools | `LICENSE` present — Apache License 2.0 | `78621ce` (2026-12-16) | 940 | Approval-gated platform assistant with Otto/Steve personas, scoped tool loop over Guardian/Doctor/MonoFS/Atlas, proposal gates, and shadow-mode Nightwatch worker. |
| **LB-Edge** (`lb`) | Traffic plane | Active; 4 dashboard views, operator drain API/auth, lbctl, k8s agent | `LICENSE` present — Apache License 2.0 | `8bc7082` (2026-12-12) | 178 | L4 load balancer with a decoupled registry control plane and TCP proxy data plane (K8s endpoints, static bootstrap, Guardian intent, passive breaker, drains). |
| **Doctor** (`doctor`) | Observability plane | Active; includes RUM, backups, profiles, errors, cost/FinOps, Atlas UI, on-call, SLOs, Sentinel | `LICENSE` present — Apache License 2.0 | `e3a630d` (2026-12-16) | 2,171 | Privacy-first OTLP observability backend and query gateway with Prometheus/Loki/Tempo-compatible APIs, embedded UI, SLO/alerting, RUM, profiles, error issues, backups catalog, and Atlas/cost views. |
| **Guardian** (`guardian`) | Deployment plane | Active; HCL/Terraform partitions, supply-chain policy, feature flags, rollouts, Atlas pool-set bindings | `LICENSE` present — Apache License 2.0 (added 2026-12-17) | `d6e4fa2` (2026-12-16) | 2,203 | Zero-DB declarative deployment control plane: compiles desired state into typed assets, computes drift, and queues `DIFF → CHECK → APPLY` across Kubernetes, AWS, GCP, Docker, or local backends using MonoFS as store and message bus. |
| **MonoFS** (`monofs`) | Source + storage / shared fabric | Active; checkpoints, backup package, headless client, logengine, KVS managed namespaces, PQ crypto | `LICENSE` present — Apache License 2.0 | `33f0000` (2026-12-17) | 2,028 | Distributed filesystem and workspace service for large monorepos, separating metadata, content, and coordination; stores Guardian/Doctor state, OCI images, search indexes, and telemetry chunks. |
| **kvs** (`kvs`) | Shared primitive | Active; Raft-replicated versioned KV; embedded/offload tiers | `LICENSE` present — Apache License 2.0 | `9da840f` (2026-12-16) | 173 | Raft-replicated, versioned key-value store with optimistic concurrency, batch revisions, prefix listing, watches, and hot/cold archive offload; embedded by MonoFS and used for platform state. |
| **packager** (`packager`) | Shared primitive | Active; Indexed-Tail encrypted archives, zstd, WORM, S3/GCS/local | `LICENSE` present — Apache License 2.0 | `72b226e` (2026-12-16) | 117 | High-performance Go library that packs multiple files into one encrypted, compressed archive optimized for object storage with O(1) random access. |
| **sqlagregator** (`sqlagregator`) | Shared primitive / federation | Active; coordinator + live drivers for CloudWatch Omni, Logs Insights, BigQuery, ClickHouse, DuckDB | `LICENSE` present — Apache License 2.0 | `aad54dc` (2026-12-02) | 221 | Federated SQL coordinator with restricted parser, two-phase planner, dialect pushdown, and pure-Go merge across cloud and MonoFS SQL engines. |
| **prefetcher** (`prefetcher`) | Shared primitive | Active; Go library + Python Event LLM planner; L1/Valkey cache; drift watcher | `LICENSE` present — Apache License 2.0 | `905c4d0` (2026-12-02) | 41 | Self-learning two-brain predictive query cache: habit engine in Go plus closed-menu event LLM planner, drift-aware closed loop, and tiered cache. |
| **tlsx** (`tlsx`) | Shared primitive | Active; hot-reload mTLS, SPIFFE, hybrid ML-KEM TLS 1.3, CLI | `LICENSE` present — Apache License 2.0 | `b3b312e` (2026-12-16) | 0 in snapshot (coverage not measured) | Shared TLS/mTLS toolkit for Strata services: hot-reloading certs, SPIFFE URI SAN verification, post-quantum hybrid ML-KEM key exchange, and gRPC transport credentials. |

**Additional active components referenced in navigation:** **Atlas** (`atlas`, capacity plane; latest `914a1cb`, 2026-12-16; `LICENSE` present — Apache License 2.0, added 2026-12-17); **Kestrel** (`kestrel`, human decision layer; `LICENSE` Apache-2.0; latest `588d1ce`, 2026-12-16; 57 tests snapshot); **strata** umbrella CLI/docs (`LICENSE` Apache-2.0; latest `5c79481`, 2026-12-17).

## 3. Integration Points for Architecture Topology

- **RUM:** Browser → `doctor-query` `/rum.js` + `POST /v1/rum/ingest` → sanitize/rate-limit → MonoFS `/doctor/v1/rum/<tenant>/<date>/` → `GET /v1/rum/summary` / Doctor `/rum` UI; browser errors also feed Doctor's grouped error-issue store.
- **Backup:** `backup` CronJobs / `monofs-backup` → checkpoint (`node POST /admin/checkpoint`), prefix/SQLite/NDJSON snapshots → manifest + SHA-256 checksums + optional PQ/age/KMS encryption → local backup PVC / S3 Object Lock → verify/drill/game-day restore reports → Doctor Backups UI + Sentinel `BackupFailed` alert. Doctor backup catalog endpoint is `GET /v1/backup/catalog`.
- **Capacity:** Atlas agent supply streams → `atlasd` optimizer/guard → MonoFS `/atlas/v1` CAS → `atlas-agent` scaling + optional Tier-1 Envoy routes / `atlas-gateway` API pools; Guardian partitions bind `defaults.capacity.poolSet`; Doctor exposes `/v1/cost/rates`, `/v1/atlas/*` proxy, decision timeline and Atlas UI; Agent exposes `atlas_explain` / `atlas_simulate`; LB-Edge remains the default stateless L4 plane.

## 4. Gaps / Items to Keep Out of Marketing Claims

1. **License files:** **Fixed 2026-12-17** — Apache-2.0 `LICENSE` files were added to `guardian/` and `atlas/`; all core planes/primitives listed above now have Apache-2.0 license files present.
2. **RUM summary scaling:** Ingest is fast (lab p95 30 ms at 10 batches/s), but `GET /v1/rum/summary` scans daily JSON batches per request (lab p95 712 ms at 2 RPS; ~16.5 req/s saturation at 20 RPS offered). Add caching/rollups before high-rate dashboard use; don't advertise high-rate summary as solved.
3. **Backup RPO/RTO:** Published catalog values are design targets for synthetic/lab drills; do not label them production SLAs. Local CLI benchmark numbers are synthetic lab figures, not cloud object-store throughput.
4. **Atlas defaults:** Atlas is dark-shipped in Helm (`atlas.enabled=false`; `strata up` opts in with observe mode). Do not claim active autonomous scaling is on by default.
5. **No live pen-test artifact:** see `security_posture.md` provenance note; use “security review & hardening” wording.
