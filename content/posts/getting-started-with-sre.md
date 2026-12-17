+++
title = 'Getting Started with Strata'
date = 2026-06-30T12:00:00Z
draft = false
+++

The Strata platform bundles storage, deployment control, privacy-first telemetry, L4 traffic routing, capacity management, an approval-gated AI agent, and shared primitives — bootstrapped through the portable `strata` CLI.

## Prerequisites

- **Docker** — running daemon
- **kubectl** — Kubernetes CLI
- **Helm** — 3.12+
- **kind** (or **k3d**) — local Kubernetes cluster
- **Go** — 1.26.12+ for local sibling image builds (the `strata` CLI module itself declares Go 1.24)

## Quick Start

```bash
# Clone and build the portable CLI
git clone https://github.com/radryc/strata.git && cd strata
make strata

# Create a local kind cluster and install the platform (Atlas enabled by default)
./bin/strata up
```

`strata up` creates the `strata-dev` kind cluster, installs ingress-nginx and the Helm release, enables Atlas capacity defaults in observe mode, deploys Authentik SSO, and waits for workloads. Add the `*.strata.local` hostnames listed in `strata/docs/getting-started.md` to `/etc/hosts`.

## Accessing Services

| Service | URL | Description |
|---------|-----|-------------|
| Guardian UI | `http://guardian.strata.local` | Deployment control plane |
| Doctor UI | `http://doctor.strata.local` | Observability, RUM, backups, Atlas views |
| MonoFS UI | `http://monofs.strata.local` | Workspace storage and telemetry fabric |
| Kestrel UI | `http://kestrel.strata.local` | Issues and unified review |
| Atlas API | `http://atlas.strata.local` | Capacity management control plane |
| Authentik SSO | `http://authentik.strata.local` | Local identity provider |

## Key Concepts

### Partitions

A partition is a deployable unit — a Docker container or Kubernetes workload described by a YAML intent file. Guardian watches partition intents and reconciles them into running services. Examples:

- `monofs` — storage cluster
- `guardian-configs` — control plane configuration
- `doctor` — telemetry service
- `agent` — AI agent
- `lb-edge` — load balancer
- `lb-agent` — k8s service discovery agent

### Reconciliation

Guardian runs a continuous reconciliation loop. It compares the declared intent (what you want) with the observed state (what exists) and takes actions to converge them. If a pod crashes, Guardian detects the drift and re-deploys it.

### Image Build Pipeline

Guardian supports two build modes:

- **Source build** — Guardian stages source code, runs `docker build`
- **Tar push** — Guardian loads a pre-built OCI tar and pushes it to the registry

This means you can develop locally with source builds and ship production images as signed tars.

## Releasing Updates

```bash
# Release all partitions with version bumps
cd guardian && go run ./cmd/guardianctl/ release run --all --bump

# Release a single partition and wait for reconciliation
cd guardian && go run ./cmd/guardianctl/ release run --partition doctor --bump --wait

# Release without bumping versions
cd guardian && go run ./cmd/guardianctl/ release run --partition agent --wait
```

## Stopping

```bash
# Scale everything to zero (data persists)
cd guardian && go run ./cmd/guardianctl/ dev stop

# Full teardown
cd guardian && go run ./cmd/guardianctl/ dev destroy
```

## Next Steps

- [Browse all components](/tools/) — detailed descriptions of every service
- [About the platform](/about/) — design principles and architecture
