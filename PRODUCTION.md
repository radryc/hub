# Strata Production Installation Guide

Strata is self-hosted. This guide covers a production control plane and the
workload targets it drives.

> **Not a production installer:** `./scripts/bootstrap.sh up` creates a local
> `kind` demo cluster, and the `guardianctl dev *` commands are development
> tooling. Use the `k8s` and `aws` paths below for production.

## 1) What you install

Strata has one control plane and one or more workload targets.

| Part | Role | Where it runs |
| --- | --- | --- |
| **MonoFS** | Storage and source fabric; also holds Guardian state and telemetry chunks | Control plane |
| **Guardian** | Deployment control plane: partitions, intents, drift, reconcile | Control plane |
| **Doctor** | Observability plane: OTLP ingest, privacy filter, query APIs/UI | Control plane; separate `ObservabilityStack` on AWS |
| **LB-Edge** | L4 registry and TCP proxy | Kubernetes (optional manifest); AWS uses the ALB |
| **Agent** | Optional approval-gated assistance plane | Kubernetes (optional manifest) |

Workload targets are where Guardian deploys:

- **Kubernetes** — the `k8s-main` pusher is installed with the Kubernetes
  control plane.
- **AWS** — `guardian-pusher-aws` / `AwsPusherStack` runs in ECS.
- **GCP** — `guardian-pusher-gcp` runs as a worker alongside the control plane
  (typically in Kubernetes) and deploys workloads into a GCP project.

**GCP is a workload target, not a control-plane host.** There is no GCP
equivalent of the AWS CDK stack or the Kubernetes bootstrap that installs
MonoFS, Guardian, and Doctor into GCP.

## 2) Supported control-plane topologies

| Topology | Command | Notes |
| --- | --- | --- |
| **Kubernetes** | `./scripts/bootstrap.sh k8s --build --push` | Existing cluster via `KUBECONFIG`; installs MonoFS, Guardian, the Kubernetes pusher, and Doctor |
| **AWS ECS/Fargate** | `./scripts/bootstrap.sh aws --with-pusher -y` | CDK stack with ALB/CloudFront, Cognito SSO, and the AWS pusher |
| **GCP** | — | Attach a `guardian-pusher-gcp` worker to an existing control plane (typically Kubernetes; see §6) |

You can attach AWS and GCP pushers to the same control plane. They pull work
from MonoFS queues; no inbound deployment port is opened by Guardian.

## 3) Prerequisites

Common:

- Git, Docker with BuildKit, Go 1.26+, OpenSSL, `kubectl`, and `envsubst`.
- Node.js 18+ when building the AWS CDK app.
- `guardianctl` on `PATH` (build it with
  `cd guardian && go build -o bin/guardianctl ./cmd/guardianctl`).
- A registry the cluster can pull from, plus DNS, TLS, and an OIDC provider for
  the Guardian and Doctor UIs.
- A secret manager for production tokens. Do not use the generated
  development secrets in `.strata/dev.env`.

Kubernetes:

- A reachable cluster and `KUBECONFIG`, a default StorageClass for MonoFS, and
  cluster-admin rights for the bootstrap RBAC.
- An ingress or load balancer for Guardian (`:8090`), Doctor (`:18080`), and
  MonoFS HTTP (`:8080`) / gRPC (`:9090`). `kind` is not required.

AWS:

- An AWS account and CLI profile with permission to create VPC, ECS, EFS, S3,
  Secrets Manager, IAM, ALB, CloudFront, and Cognito resources.
- CDK bootstrapped in the target account/region.
- `AWS_PROFILE` and `AWS_REGION`. Set `STRATA_ADMIN_PASSWORD` to choose the
  initial Cognito password; otherwise `deploy.sh` generates one and prints it
  once.

GCP:

- A project with billing enabled and the APIs the GCP pusher needs (Compute,
  Cloud Run, Storage, Cloud SQL, Filestore, Secret Manager, Cloud Monitoring,
  Cloud Logging, Cloud Trace, Cloud Asset Inventory, Cloud KMS, Service
  Networking, Artifact Registry, IAM, and Service Usage).
- A `guardian-deployer@<project>` service account, a versioned GCS state
  bucket, and a KMS key for OpenTofu state encryption.
- Application Default Credentials with permission to impersonate the deployer
  service account. Do not create service-account keys.

## 4) Kubernetes install

From the public `strata` checkout:

```bash
git clone https://github.com/radryc/strata.git
cd strata
./scripts/clone.sh

export STRATA_IMAGE_PREFIX=ghcr.io/your-org/strata
export STRATA_IMAGE_TAG=2026-11-29
docker login ghcr.io

./scripts/bootstrap.sh k8s --build --push
```

The script builds and pushes the platform images, creates the `strata`
namespace and secrets, applies MonoFS, Guardian (with the Kubernetes pusher),
and Doctor, waits for rollouts, and registers the platform repositories.

For a production run without operator-machine port-forwards:

```bash
export MONOFS_ROUTER=monofs.example.com:9090
export GUARDIAN_URL=https://guardian.example.com

./scripts/bootstrap.sh k8s --build --push --no-port-forward
```

`--no-port-forward` requires `MONOFS_ROUTER` for repository ingestion and
`GUARDIAN_URL` for the sample-app push; without them those steps are skipped.
Expose the services through your ingress with TLS. The checked-in bootstrap
applies MonoFS, Guardian, and Doctor only — apply
`bootstrap/k8s/40-lb.yaml` and `bootstrap/k8s/50-agent.yaml` separately if you
want LB-Edge or Agent, and build/push those images with the same
`STRATA_IMAGE_PREFIX` and `STRATA_IMAGE_TAG` first.

See `docs/kubernetes.md` in the umbrella repository for the manifest layout,
secrets, and production notes.

## 5) AWS install

From the same checkout:

```bash
export AWS_PROFILE=my-profile
export AWS_REGION=eu-west-1
export STRATA_ADMIN_PASSWORD='<14+ chars, upper/lower/digit/symbol>'

./scripts/bootstrap.sh aws --with-pusher -y
```

This deploys `StrataStack` (MonoFS, Guardian, ALB/CloudFront, Cognito) and
`AwsPusherStack`. Read the outputs:

```bash
aws cloudformation describe-stacks --stack-name StrataStack \
  --query 'Stacks[0].Outputs' --output table
```

The important outputs are `AppUrl`, `MonofsUrl`, `MonofsTokenSecretArn`,
`MonofsRouterEndpoint`, and, from `AwsPusherStack`, `PusherName`,
`AwsReadApiUrl`, and `AwsReadTokenSecretArn`.

Register the AWS pusher with Guardian using those outputs; the full command is
in `docs/aws.md`.

The Doctor and OTLP gateway **workloads** live in `ObservabilityStack`, not in
`StrataStack`; `StrataStack` only creates the Doctor CloudFront distribution and
`DoctorUrl` output. The CDK app enables `ObservabilityStack` with
`deployObservability=true`, but `deploy.sh` does not deploy it. Deploy it
explicitly with `npx cdk deploy ObservabilityStack` (with the same CDK context)
when you need AWS-side observability.

## 6) GCP workload target

GCP projects host workloads that Guardian deploys. The shipped installers do
not deploy (yet) the Strata control plane to GCP.

### 6.1 Provision and verify the project

Provision the project with your own Terraform: enable the required APIs, create
the deployer service account, the GCS state bucket, and the KMS key, and grant
the credentials that will run the pusher permission to impersonate the
deployer. In the full source tree, `scripts/gcp-bootstrap.sh` automates this
for a sandbox project; production should still use your own Terraform.

Then run the read-only readiness check:

```bash
export GCP_PROJECT=my-project
export GCP_REGION=europe-west1

guardianctl gcp setup \
  --project "$GCP_PROJECT" \
  --region "$GCP_REGION"
```

`guardianctl gcp setup` verifies the project, APIs, service account, state
bucket, and KMS key. **It does not create resources and does not install
Strata.** It prints the remediation for anything missing.

### 6.2 Deploy the GCP pusher

Print the environment the worker expects:

```bash
guardianctl gcp init \
  --project "$GCP_PROJECT" \
  --region "$GCP_REGION"
```

Build the worker image:

```bash
cd guardian
make pusher-gcp-image-build
```

Deploy `guardian-pusher-gcp` in the Guardian namespace next to `guardiand` (or
as a long-running container with network access to MonoFS when the control
plane is on AWS), using the `gcp init` environment plus the normal
`GUARDIAN_MONOFS_*` and read-token settings. The platform bootstrap manifest is
`stratatools/deploy/bootstrap/guardian/deploy-pusher-gcp.yaml`; use it as the
reference for the Deployment and Service. Authenticate with GKE Workload
Identity or ADC impersonation — never mount a service-account key.

`guardiand` must watch the GCP queue. If you set `GUARDIAN_GCP_PROJECT` in the
bootstrap configuration and use its GCP pusher manifest, the queue is added
automatically; otherwise patch `GUARDIAN_PUSHERS` to include:

```text
gcp-<project>:/.queues/gcp-<project>
```

### 6.3 Target GCP from an intent

Set the pusher name and target project/region in the partition's intent:

```yaml
spec:
  targetPusher: gcp-<project>
  target:
    account: <project>
    region: europe-west1
```

Verify the worker and its read API:

```bash
kubectl -n guardian get deploy,svc guardian-pusher-gcp
kubectl -n guardian port-forward deploy/guardian-pusher-gcp 19091:19091

TOKEN="$(kubectl -n guardian get secret guardian-secrets \
  -o jsonpath='{.data.gcp-read-token}' | base64 -d)"
curl -fsS -H "Authorization: Bearer $TOKEN" \
  http://127.0.0.1:19091/healthz
```

Use `https://` and the client certificate when `STRATA_TLS_MODE=required`.
The read API on `:19091` is what Doctor federates for GCP logs, metrics, traces,
and observed resources.

## 7) Post-install checks

Kubernetes:

```bash
kubectl -n strata get deploy,pods

kubectl -n strata port-forward svc/guardiand 18090:8090
curl -fsS http://127.0.0.1:18090/health

kubectl -n strata port-forward svc/doctor-query 18080:18080
curl -fsS http://127.0.0.1:18080/healthz

kubectl -n strata port-forward svc/monofs-router 18082:8080
curl -fsS http://127.0.0.1:18082/health
```

If you deployed LB-Edge:

```bash
kubectl -n strata port-forward svc/lb-edge 18081:18081
curl -fsS http://127.0.0.1:18081/services
```

AWS: use the `AppUrl` output for Guardian and the `DoctorUrl` output from
`StrataStack` once `ObservabilityStack` is deployed. GCP: check the pusher
Deployment and `:19091/healthz` as shown above.

Also confirm OIDC login, TLS/mTLS between planes, the published access policy,
and telemetry ingestion before exposing production traffic.

## 8) First production rollout

A partition push takes a directory; `--partition` is used by reconcile, wait,
and status:

```bash
guardianctl --guardian-url "$GUARDIAN_URL" partition push \
  --dir ./guardian/partitions/<partition>

guardianctl --guardian-url "$GUARDIAN_URL" partition reconcile \
  --partition <partition>

guardianctl --guardian-url "$GUARDIAN_URL" partition wait \
  --partition <partition>
```

Repo-managed partitions refuse a direct `partition push` unless you pass
`--break-glass`. Use the repository flow instead:

```bash
guardianctl --guardian-url "$GUARDIAN_URL" repo add \
  --name <repo> \
  --pusher k8s-main \
  --partition <partition> \
  --source <git-url>

guardianctl --guardian-url "$GUARDIAN_URL" repo sync \
  --name <repo> --synth
```

Use `aws-<account>` or `gcp-<project>` as the pusher when the partition targets
AWS or GCP.

## 9) Harden before exposure

The bootstrap defaults are developer-friendly. At minimum:

- Require UI authentication with OIDC:
  `GUARDIAN_REQUIRE_UI_AUTH=true`,
  `GUARDIAN_ALLOW_LOOPBACK_ANONYMOUS=false`, and a real OIDC issuer.
- Enforce authorization: `GUARDIAN_ACCESS_ENFORCE=true` and publish the
  compiled policy. Scope the Kubernetes pusher RBAC to the namespaces and
  resources you actually use.
- Enable transport security and post-quantum encryption:
  `STRATA_TLS_MODE=required`, `STRATA_TLS_PQC=required` (enforces TLS 1.3 with
  `X25519MLKEM768`, `SecP256r1MLKEM768`, and `SecP384r1MLKEM1024`), mount
  per-service certificates, and use SPIFFE allowlists. Terminate external TLS at
  the ingress.
- Provision post-quantum at-rest key wrapping and hybrid commit signatures:
  generate the `strata-pq` bundle with `monofs-pqkey` (`X25519 + ML-KEM-768`
  DEK wrapping and `Ed25519 + ML-DSA-65` signatures), reference it via Helm
  `pq.existingSecret=strata-pq` or AWS `-c pqSecretArn=... -c tlsPqc=required`,
  and set `MONOFS_PQ_REQUIRE_COMMIT_SIG=true`. Use
  `monofs-backup --encryption pq-mlkem --pq-signing-key ...` for quantum-safe
  backups.
- Harden Doctor: `DOCTOR_ACCESS_MODE=enforce`, a high-entropy
  `DOCTOR_PRIVACY_HMAC_KEY`, and TLS to MonoFS.
- Keep secrets in your secret manager, not in `.strata/dev.env` or ConfigMaps.
- Pin image digests instead of `:dev`/`:latest`, and back up the MonoFS
  encryption key and storage.

The full checklist is in `docs/hardening.md` in the umbrella repository.

## References

- Umbrella repository: <https://github.com/radryc/strata>
- Kubernetes guide: <https://github.com/radryc/strata/blob/main/docs/kubernetes.md>
- AWS guide: <https://github.com/radryc/strata/blob/main/docs/aws.md>
- Hardening guide: <https://github.com/radryc/strata/blob/main/docs/hardening.md>
- Guardian (including `guardianctl gcp` and the GCP pusher):
  <https://github.com/radryc/guardian>
- Hub architecture deep dive: `landing/architecture/index.html`
- Hub security deep dive: `landing/security/index.html`
