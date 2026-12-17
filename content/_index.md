+++
title = "Strata Platform"
description = "Distributed infrastructure platform: MonoFS, Guardian, Doctor, Agent, LB-Edge, and more."
+++

Strata is a self-hosted distributed infrastructure platform. Every component works together — from storage and networking to observability and AI — orchestrated by a Kubernetes-style control plane.

## Components

| Component | Role |
|-----------|------|
| **[MonoFS](/tools/#monofs)** | Distributed filesystem — FUSE client, router, 5-node storage cluster, full-text search, OCI registry proxy |
| **[Guardian](/tools/#guardian)** | Control plane — async reconciliation, HCL/Terraform, OpenTofu (GCP), Helm, and AWS CDK-compatible deployment syntax, multi-runtime pushers (Docker, K8s, AWS CDK), partition intent model |
| **[Doctor](/tools/#doctor)** | Telemetry service — OTLP ingest, backpressure pipeline, Grafana-compatible query API |
| **[Agent](/tools/#agent)** | AI agent — FastAPI backend, React 19 frontend, llama.cpp LLM runtime, tool execution |
| **[LB-Edge](/tools/#lb-edge)** | L4 TCP load balancer — registry-backed discovery, K8s agent, circuit breaking, multi-backend proxy |
| **[KVS](/tools/#kvs)** | Versioned key-value store — Pebble + Raft + gRPC, hot/cold tier semantics, strong consistency |
| **[K8s-Top](/tools/#k8s-top)** | Kubernetes metrics scraper — OpenTelemetry export, namespace-aware, distroless deployment |
| **[Packager](/tools/#packager)** | Encrypted archive library — ChaCha20-Poly1305, S3/GCS backends, WORM immutability |
| **[CFG](/tools/#cfg)** | Configuration library — versioned hot/cold tier storage, encryption-at-rest |
| **[Commit-All](/tools/#commit-all)** | AI commit message CLI — zero-dependency, Ollama LLM, dry-run mode |
| **[Stratatools](/tools/#stratatools)** | Platform toolkit — K8s bootstrap manifests and partition configs, plus a minimal Python CLI stub |

## Architecture

```
                  ┌──────────────┐
                  │   Guardian    │  Control plane
                  │  reconciliation│  (async reconciliation loop)
                  └──────┬───────┘
                         │ intents
    ┌────────────────────┼────────────────────┐
    │                    │                    │
┌───┴───┐          ┌────┴────┐         ┌────┴────┐
│MonoFS │          │ LB-Edge │         │ Doctor  │
│ filesystem       │ L4 proxy│         │ telemetry│
└───┬───┘          └────┬────┘         └────┬────┘
    │                   │                   │
    └───────────────────┼───────────────────┘
                        │
                   ┌────┴────┐
                   │  Agent  │
                   │ AI + LLM │
                   └─────────┘
```

## Quick Start

```bash
# Clone and build the portable strata CLI
git clone https://github.com/radryc/strata.git && cd strata
make strata

# Create a local kind cluster and install the full platform (Atlas enabled by default)
./bin/strata up
```

Add the `*.strata.local` hostnames from `strata/docs/getting-started.md` to `/etc/hosts`. Access points after startup:

| Service | URL |
|---------|-----|
| Guardian UI | `http://guardian.strata.local` |
| Doctor UI | `http://doctor.strata.local` |
| MonoFS UI | `http://monofs.strata.local` |
| Atlas API | `http://atlas.strata.local` |
| Authentik SSO | `http://authentik.strata.local` |

## Quick Links

- [Browse All Components](/tools/)
- [About the Platform](/about/)
- [Read Posts](/posts/)
