# Benchmark Test Guide (Synthetic Lab)

**Purpose:** A small, repeatable guide for running and publishing Strata load tests safely. Use it with `load_test_metrics.json` and the `SYNTHETIC LAB BENCHMARK` badge.

## 1. Safety & Provenance Rules

- Run only against local kind/k3d or lab clusters you control. Never run load tests against employer, customer, or shared production systems.
- Tag every published metric with:
  - `SYNTHETIC LAB BENCHMARK`
  - `source: "synthetic-lab"`
  - date and commit SHA
  - test scenario, workload profile, and test environment (nodes, host CPU/RAM, OS, single-node vs cluster)
- Do not turn lab numbers into production SLAs or “production-proven at scale” claims.
- Results under `strata/e2e/load/results/` are local-only and gitignored. Publish only sanitized summaries, never raw logs, tokens, kubeconfigs, or internal hostnames.
- Keep `load_test_metrics.json` as the single source of truth for the site; update it whenever a new baseline is recorded.

## 2. Environment Prerequisites

1. Complete the local quickstart from `strata/README.md`:
   ```bash
   git clone https://github.com/radryc/strata.git
   cd strata
   make strata
   ./bin/strata up
   ```
2. Add the `*.strata.local` hostnames from `strata/docs/getting-started.md` to `/etc/hosts`.
3. Install pinned k6 `v1.4.0` (or use the provided container image) and Node.js if you want to run correlation/report scripts.
4. Confirm the smoke scenario passes before any timed run:
   ```bash
   make load-smoke
   ```
5. Start from a clean data baseline; avoid stale/missing `guardian/*/.state` blobs that cause fetcher retry storms.

## 3. Recommended Full-Stack Test Sequence

Run from the `strata/` repository root. All profiles are open-model (`constant-arrival-rate` / `ramping-arrival-rate`).

```bash
# 1. Cross-service smoke
make load-smoke

# 2. Doctor query baseline (post-fix reference: 100 RPS / 30s; longer run: 300s)
make load-baseline SCENARIO=doctor-query RATE=100 DURATION_SECONDS=30

# 3. Weighted full-stack composite baseline
make load-composite PROFILE=baseline RATE=40 DURATION_SECONDS=30

# 4. Composite soak (use 1800 for a real 30m soak; 30-60s for local verification)
make load-soak SCENARIO=composite DURATION_SECONDS=30

# 5. Optional knee / stress / spike probes
make load-knee SCENARIO=doctor-query BASE_RATE=20 PEAK_RATE=400
make load-stress SCENARIO=doctor-query BASE_RATE=100 PEAK_RATE=800
make load-spike SCENARIO=guardian BASE_RATE=30 BURST_RATE=150

# 6. RUM ingest + summary probes (scenarios added 2026-12-17)
PROFILE=baseline SCENARIO=rum RATE=10 DURATION_SECONDS=30 \
  STRATA_E2E_DOMAIN=strata.local /home/rydzu/.local/bin/k6 run e2e/load/scenarios/rum.js
# summary requires DOCTOR_BREAK_GLASS_TOKEN from the strata-secrets k8s Secret
PROFILE=baseline SCENARIO=rum-summary RATE=2 DURATION_SECONDS=15 \
  DOCTOR_BREAK_GLASS_TOKEN="$DOCTOR_BREAK_GLASS_TOKEN" \
  /home/rydzu/.local/bin/k6 run e2e/load/scenarios/rum-summary.js

# 7. Backup/restore/drill CLI benchmark (synthetic local filesystem)
# Requires go + sqlite3 CLI on PATH (script skips SQLite if sqlite3 is absent).
python3 e2e/load/scripts/bench-backup.py --json-out /tmp/backup-bench.json
python3 e2e/load/scripts/bench-backup.py --meta-files 6000 --guardian-files 3000 \
  --json-out /tmp/backup-bench-large.json

# 8. Correlate a run with metrics/traces (when Prometheus remote-write is enabled)
make load-correlate RUN=e2e/load/results/<timestamp>-<scenario>
```

> Note: `run-load.sh` currently breaks if any secret value in `strata-secrets` is multiline (e.g. `FCM_SERVICE_ACCOUNT_JSON`); run those scenarios directly with `k6` and explicit env vars, or fix the secret parser before relying on the wrapper.

**Composite workload mix** (`e2e/load/scenarios/composite.js`): Guardian overview/partition, Doctor PromQL/logs/SQL, MonoFS status/repos, Kestrel inbox, Atlas pools, LB-Edge overview, Agent Nightwatch overview — weighted HTTP/JSON mix.

**Doctor query mix** (`e2e/load/scenarios/doctor-query.js`): PromQL instant/range, logs search, recent traces, SQL `SELECT 1` (10%), services discover. SQL requests exercise MonoFS SQL sidecars and admission control.

**RUM mix** (`e2e/load/scenarios/rum.js`): default 50 events/batch (5 page, 10 LCP, 5 INP, 5 CLS, 5 FCP, 5 TTFB, 5 resource, 10 error), synthetic `*.acme.example` URLs, tenant default, Origin aligned to `DOCTOR_RUM_ALLOWED_ORIGINS`; default per-tenant limiter is 600 req/min. Summary scenario (`rum-summary.js`) requires a bearer token and currently scans day JSON batches — expect p95 > 500 ms at 2 RPS until caching/pre-aggregation lands.

**Backup benchmark** (`e2e/load/scripts/bench-backup.py`): generates deterministic synthetic files + SQLite DB in a temp dir, runs 3 chained `worker --once` manifests, `verify-chain`, `verify`, `restore-plan`, isolated `restore`, and signed `drill` with `/usr/bin/time` wall/RSS capture. Use small (600+300 files) and larger (6000+3000 files) scale points; results are local-only synthetic numbers.

## 4. In-Cluster Perf Matrix / Micro-Benchmarks (Optional Deep Dive)

The `perf/` harness (local workspace, not confirmed public) runs gRPC/OTLP load generators against a 3-node `kind-strata` cluster:

```bash
perf/scripts/build-loadgen.sh
kubectl apply -f perf/namespace.yaml -f perf/loadgen.yaml
kubectl -n perf rollout status deploy/loadgen
PROM_URL=http://127.0.0.1:39091 perf/scripts/run-fastpath.sh
```

Micro-benchmarks are run with Go from each repository; commands are listed in `load_test_metrics.json` and on `/benchmarks/`. Treat in-process benchmarks as allocator/CPU micro-measurements, not cluster capacity.

## 5. What to Capture for Every Published Run

| Field | Example / requirement |
| :--- | :--- |
| Scenario / profile | `composite` baseline, `doctor-query` 100 RPS, etc. |
| Workload | protocol, read/write mix, payload size, concurrency / arrival rate, duration |
| Throughput | iterations/s or ops/s; requests/records; errors; dropped iterations |
| Latency | p50, p95, p99 (and max if relevant) overall + per endpoint |
| Resources | CPU cores, memory, disk/network I/O peaks (or explicitly `recorded: false`) |
| Environment | cluster type, node count, host vCPU/RAM, OS, single-node vs cluster, images/commit |
| Provenance | `source: "synthetic-lab"`, date, commit SHA, script/scenario path |
| Notes | failures, fixes, caveats, what is NOT measured |

## 6. Acceptance & Reporting Checklist

- [ ] `make load-smoke` passes with zero unexpected 5xx before timed runs.
- [ ] Thresholds PASS; `http_req_failed == 0`, `dropped_iterations == 0`.
- [ ] Per-endpoint thresholds hold (e.g. doctor_query p95 < 150 ms, doctor_sql p95 < 1000 ms).
- [ ] Results directory recorded locally and never committed/published raw.
- [ ] New numbers added to `load_test_metrics.json` with date, commit SHA, `source: "synthetic-lab"`, and script path.
- [ ] Site copy uses `SYNTHETIC LAB BENCHMARK` and describes the environment honestly.
- [ ] Any claim about RUM/backup/Atlas capacity is clearly labeled if no dedicated benchmark exists.

## 7. Current Reference Runs

See `load_test_metrics.json` for verified numbers:
- Full-stack k6 (2026-12-16): composite 40/s baseline, composite 80/s soak, doctor-query 100 RPS post-fix, knee/stress, guardian spike.
- In-cluster perf matrix (2026-11-12): MonoFS read/metadata/ingest/large-blob, LB-Edge, Doctor query/ingest, Agent health, soak/failover, controlled A/B fixes.
- **RUM & Backup (2026-12-17):**
  - RUM ingest: 10.03 batches/s × 50 events = 501.7 events/s; p50 20.9 ms, p95 30.4 ms, p99 36.9 ms; 0 errors/dropped.
  - RUM summary: 2 RPS → p95 712 ms (fails 500 ms budget); 20 RPS offered saturates ~16.5 req/s (p95 ~2.9 s, 46 dropped).
  - Backup CLI: 901 files/3.9 MB → worker avg 42.9 ms (~91 MB/s), verify 14.8 ms, restore 35.8 ms, drill RTO 11.3 ms, RSS ~26 MB; 9,001 files/33.7 MB → worker avg 254.9 ms (~132 MB/s), verify 105.7 ms, restore 381.3 ms, drill RTO 81.3 ms, RSS ~33 MB.
  - Manifest verify micro: ~227 ns/op, 128 B/op, 2 allocs/op.
- Methodology and troubleshooting: `strata/docs/testing/load-runbook.md` and `strata/docs/testing/functional-and-load-testing-plan.md`.
