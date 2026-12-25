# Strata Platform Hub

> **Start here:** [`github.com/radryc/strata`](https://github.com/radryc/strata) is
> the umbrella repository — the front door, component map, and bootstrap notes
> for the whole project.

Engineering hub for the Strata open-source infrastructure platform — 17
public repositories and 6 connected planes built and maintained in the open by `@radryc`. Covers
MonoFS, Guardian, Doctor, LB-Edge, Agent (including shadow-mode Nightwatch),
Atlas capacity brokerage and routing, `sqlagregator`, `prefetcher`, `kvs`, `packager`, `cfg`, `tlsx`, `aws`, and `k8s-top`, with native support for GCP, AWS, and on-prem
Kubernetes.

The static site in [`landing/`](landing/) is the **single source of truth**:

- `/` (`landing/index.html`) — Overview, measured proof bar, 5 planes, interactive flow, Nightwatch, engineering log, primitives, and FAQ
- `/architecture/` (`landing/architecture/index.html`) — System topology SVG, Atlas capacity-plane topology and placement pipeline, seven core bets, durability & state ownership, wire ports, failure playbook, and candid boundaries
- `/systems/` (`landing/systems/index.html`) — Filterable 17-repository directory, language distribution, and subsystem deep dives (including the `prefetcher` predictive query cache)
- `/capabilities/` (`landing/capabilities/index.html`) — Feature-level inventory of six planes plus RUM, Backup & Recovery, and Capacity Management (Atlas + Doctor FinOps)
- `/benchmarks/` (`landing/benchmarks/index.html`) — Measured throughput & latency matrix, `kind-strata` soak/failover results, 150k-target chaos budgets, and reproducible in-process Go micro-benchmarks with verified scale budgets
- `/security/` (`landing/security/index.html`) — security review & hardening summary (code-derived reviews, remediation tests, fail-closed defaults, provenance note), post-quantum encryption, pre-WAL privacy funnel, `tlsx` SPIFFE mTLS, ChaCha20/AES-256-GCM, compiled RBAC, SSRF `netguard`, and hash-chained ledgers
- `/about/` (`landing/about/index.html`) — independent maintainer profile for Radek Ryckowski (@radryc), Senior / Tech Lead SRE (20+ years), engineering philosophy, AI-agentic workflow, and candid boundaries
- `/systems/#coverage` (`landing/systems/index.html`) — the repository directory plus the coverage proof: core-path coverage per module, test counts, per-PR diff coverage, and the exclusion policy
- `/demo/` (`landing/demo/index.html`) — interactive sandbox demo: real Doctor, Guardian, Kestrel, FCB (fcm-bridge), LB-Edge, and Agent surfaces with in-browser mock API fixtures (including RUM, backups, Atlas, FSM/on-call, rollouts, supply chain, Kestrel issues/reviews, FCB pages/rotations/overrides), plus simulated MonoFS and Grafana surfaces. No backend, no sign-in, no cost. Rebuild the exact app bundles with `scripts/build-demo-apps.sh`, `scripts/build-demo-agent.sh`, `scripts/build-demo-kestrel.sh`, and `scripts/build-demo-fcb.sh`.

The contact form posts to a Pages Function (`functions/api/contact.js`) that
proxies to the private `stratasre-contact` Worker and sends through Cloudflare
Email Sending. Configuration and deploy order are documented in
[`LANDING.md`](LANDING.md#contact-form).

Hugo is kept only as a build wrapper for hosts that expect a Hugo project; it
copies `landing/` into `public/` verbatim.

## Coverage dashboard

The coverage section on `/systems/#coverage` reads `landing/coverage/data.json`. The
snapshot is built by `scripts/coverage_report.py` from the same Go
`coverpkg=./...` and Python `coverage.py` profiles each repository runs. A module
below the 90% target is published as below-target and tracked on test growth;
it is not a hard merge block.
The policy (Tier A packages, exclusions, thresholds) lives in
`scripts/coverage_policy.json`; the per-repository gate is
`scripts/tier_a_gate.py`.

The nightly `coverage` workflow checks out the public repositories, runs their
test suites, commits a fresh snapshot, and lets Cloudflare Pages redeploy. It
does not run on every request: the page shows the snapshot timestamp and source
commit. See `../docs/testing/tier-a-coverage-plan.md` for the gate mechanics and
the "live vs snapshot" tradeoff.

The "N tests" figures in the landing pages are generated from the same snapshot
by `scripts/sync_test_counts.py`, which the `coverage` workflow runs before
committing and the `strata-build` workflow runs before `hugo` so a published
page never shows a stale count. Run it locally with
`python3 scripts/sync_test_counts.py` (or `--check` to fail on drift).

## Dual-site structure

The repository now powers two separate static websites:

- **`stratasre/` (`stratasre.com`)** — Business & executive site for non-technical TPMs, CEOs, CFOs, and technology buyers (Daylight default theme, plain-English outcomes, interactive stack consolidation estimator, real-world scenarios, and evaluation/governance guide).
- **`landing/` (`sretoolhub.com`)** — Technical & engineering hub (current Midnight technical form: architecture, 17-repo directory, capabilities, benchmarks, security hardening, maintainer profile, and live interactive console sandbox).

Sync shared assets between `landing/assets/` and `stratasre/assets/` with:

```bash
python3 scripts/sync_shared_assets.py
```

## Quick Start

Preview both sites locally side-by-side:

```bash
# Technical hub (sretoolhub.com)
python3 -m http.server 8001 --bind 127.0.0.1 --directory landing

# Business / executive site (stratasre.com)
python3 -m http.server 8002 --bind 127.0.0.1 --directory stratasre
```

Or build the Hugo wrapper (for `sretoolhub.com`) and preview that:

```bash
hugo server -D
```

Open http://localhost:1313 in your browser.

## Production Deployment

For production rollout guidance (and how it differs from local demo bootstrap), see [`PRODUCTION.md`](PRODUCTION.md).

## Build

```bash
hugo --minify
```

Output goes to `public/`. HTML minification is disabled in `hugo.toml` because
the pages carry SHA-256 CSP hashes for their inline JSON-LD blocks.

## Deploy

Each domain deploys as its own independent Cloudflare Pages project:

- `stratasre.com` → project `stratasre` (`stratasre/` via `wrangler.toml`)
- `sretoolhub.com` → project `sretoolhub` (`landing/` via `wrangler.sretoolhub.toml`)

See [`LANDING.md`](LANDING.md) for deployment and contact-form setup.

## License

Licensed under the Apache License, Version 2.0. See [LICENSE](LICENSE).

---

[![Deploy to IONOS](https://images.ionos.space/deploy-now-icons/deploy-to-ionos-btn.svg)](https://ionos.space/setup)
