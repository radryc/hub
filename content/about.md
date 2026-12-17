+++
title = "About"
description = "About Radek Ryckowski (@radryc) and the independent Apache-2.0 Strata platform."
+++

# Hi, I’m Radek (@radryc).

I’ve spent 20+ years designing, building, and running systems — from distributed storage and bare-metal infrastructure to intent-based deployments, monitoring, observability, and reliability engineering. **Strata** is my independent, Apache-2.0 open-source project — built and maintained in my free time — to bring those areas onto one coherent, self-hosted fabric.

## Background

More than two decades designing, building, and operating systems end to end — distributed storage, bare-metal and cloud infrastructure, intent-based deployments, monitoring and observability, and reliability engineering. This portfolio focuses on public open-source systems, diagrams, and lab evidence rather than confidential work.

## Why Strata exists

Source, deployment state, traffic policy, telemetry, capacity, and recovery all tend to live in separate tools with separate databases. That state fragmentation creates drift and handoff loss, especially during incidents. Strata puts those concerns on one versioned storage and control fabric so rollout and diagnosis decisions share the same ground truth.

Strata spans 17 public repositories and six planes — MonoFS (source/storage), Guardian (deployment), Doctor (observability incl. RUM), LB-Edge (L4 traffic), Agent (approval-gated assistance), and Atlas (capacity brokerage) — with backup/recovery and FinOps capacity management attached to the same fabric.

## How it is built

- Declarative desired state and zero external control-plane database where possible.
- Shared identity/TLS contracts (`access` policy + `tlsx` SPIFFE mTLS and hybrid post-quantum primitives).
- Privacy-before-WAL telemetry: redaction and HMAC tokenization before records touch storage.
- Reproducible evidence: tests, coverage snapshots, and synthetic-lab benchmarks with dates/commits.
- AI-agentic build workflows with scoped tools, explicit approval gates, and reviewable code output.

## Core engineering principles

1. **First-principles systems design** — build needed primitives instead of stitching opaque SaaS.
2. **Low-overhead deterministic systems** — explicit state machines, monotonic epochs, CAS, content addressing, bounded queues/budgets.
3. **Fail-closed safety and practical security** — default-deny RBAC, pre-WAL redaction, SSRF netguard, approval-gated mutations, signed production restores, supply-chain gates, PQ crypto.
4. **Observability-driven operations** — OTLP, SLO burn alerts, RUM/profiles/errors, decision timelines, cost/headroom signals, load/chaos evidence.
5. **AI-agentic workflows with human gates** — Otto/Steve approvals; Nightwatch investigates in shadow mode without mutating infrastructure.
6. **Evidence over marketing** — `SYNTHETIC LAB BENCHMARK` provenance, reproducible scripts, tiered test coverage, candid boundaries.

## Candid boundaries

- Pre-1.0 and single-maintainer; interfaces can move.
- Local TLS/mTLS defaults are permissive (`STRATA_TLS_MODE=off`); production must enable hardening from `strata/docs/hardening.md`.
- Atlas is dark-shipped in Helm (`atlas.enabled=false`); `strata up` opts into observe mode. Active scaling and Tier-1 spillover are opt-in; Envoy Gateway is optional; LB-Edge remains the default L4 plane.
- Backup Helm defaults are off; RPO/RTO catalog values are design targets from synthetic/lab drills, not production SLAs; v1 is same-region with optional Object Lock.
- RUM is opt-in (`DOCTOR_RUM_ENABLED=true`); summary scans daily JSON batches per request until caching/rollups land.
- Security work is code-derived review, remediation tests, and fail-closed defaults — not a third-party penetration-test certificate and not a zero-vulnerability claim.

## Safe public links

- GitHub: https://github.com/radryc
- Umbrella repository: https://github.com/radryc/strata
- LinkedIn: https://www.linkedin.com/in/radek-ryckowski/
- Canonical site: https://stratasre.com/
- Contact form: https://stratasre.com/#contact
- Public email: `radryc@sretoolhub.com`

## Quickstart

```bash
git clone https://github.com/radryc/strata.git
cd strata
make strata
./bin/strata up
```

Local endpoints resolve at `http://<service>.strata.local` (for example `http://doctor.strata.local`, `http://guardian.strata.local`, `http://atlas.strata.local`).
