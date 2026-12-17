# Security Posture & Hardening Summary

**Collected:** 2026-12-17  
**Scope:** Strata full stack (`monofs`, `guardian`, `doctor`, `lb`, `agent`, `kvs`, `tlsx`, `atlas`, `packager`, `cfg`) and CI/supply-chain artifacts.  
**Provenance:** Code-derived security architecture assessments and remediation test suites checked into the repositories. **No live third-party penetration-test report, fuzzing campaign, or dynamic red-team artifact was found in the workspace.** `monofs/docs/security-architecture.md` explicitly states its assessment is static/code-derived and no penetration test or dynamic analysis was performed at the time of that document. Public copy should say **security review & hardening** (not “independent penetration test” or “audited pentest”) unless a separate engagement report is supplied.

## 1. Attack Surfaces & Boundaries Reviewed

| Boundary / surface | Controls verified in source/tests |
| :--- | :--- |
| **Human & machine authentication** | OIDC Authorization Code + PKCE (state/verifier, HttpOnly/SameSite/Secure cookies, issuer/audience/expiry/algorithm checks); JWT allowlisted RS/ES/PS algorithms; break-glass tokens constant-time compared; Guardian requires UI auth by default and rejects anonymous mutations; MonoFS router/search require bearer token by default; Agent protects HTTP/WS endpoints, validates OIDC ID tokens (nonce, `alg=none` rejection, signature, issuer/audience, expiry), uses signed SSO markers and Secure cookies on forwarded HTTPS. |
| **mTLS / transport** | Shared `tlsx` contract (`STRATA_TLS_MODE=off|optional|required`) wired across MonoFS, Guardian, Doctor, LB-Edge, KVS, Atlas, Kestrel, and Python Agent; hot-reloaded leaf certs with SPIFFE URI SAN allowlists; non-loopback pusher read APIs reject plaintext HTTP even with a bearer token unless explicit allow-plaintext is set; HTTP servers enforce header/read/write/idle timeouts; LB TCP proxy 5-minute idle deadline and `Host` sanitization. |
| **API input validation / parsing** | Restricted SQL parser and allowlists; label-name validation before ES|QL/BigQuery generation; CloudWatch regex delimiter escaping; query body limits/timeouts and 5xx error envelope with `requestId`; Doctor query sample/series/record budgets and broad-selector guard; RUM body capped at 1 MiB / 200 events with field caps; backup manifest validation and safe-path checks; sourceguard URL/path validation in MonoFS (URL scheme/host rules and path containment tests). |
| **SSRF / path traversal / egress** | Doctor `netguard` requires HTTPS by default and rejects loopback, link-local/cloud-metadata, private, and non-allowlisted hosts unless explicitly opted in; `DOCTOR_SENTINEL_WEBHOOK_ALLOW_PRIVATE=false` and HTTPS required; Agent `web_fetch` re-validates each redirect hop and blocks private/metadata targets; Agent `browser_*` network validation; Guardian path validation rejects traversal names at CLI/UI/repo/result boundaries plus checked root joins; MonoFS native gateway token enforcement + input bounds + read-only namespace and traversal rejection; SQL federation endpoints are catalog-scoped rather than caller-supplied. |
| **Privilege separation / authorization** | Compiled RBAC bundle (`/.access/compiled/policy.json`) shared by Guardian, Doctor, MonoFS, and SQL router; default-deny scopes; partition-scoped reads/writes; Agent tools are scoped allowlists with `mutating`/`confirm=true` approval gates, approval bound to `session_id`; Nightwatch is shadow-mode only; Guardian AWS/GCP read APIs loopback by default with scoped tokens, rate/body limits, optional TLS/mTLS, and observed-diff disabled by default; Kubernetes/Docker/AWS/GCP pushers run as non-root user. |
| **Secret redaction / privacy** | Doctor redacts secret-looking keys and values (tokens, passwords, Bearer headers, JWTs, API keys) and HMAC-SHA256 tokenizes identity/PII/PCI keys (emails, IPs, PANs with Luhn check, SSN, phone, etc.) **before** the fsync WAL / MonoFS storage; query PII/PCI tokenization; external-LLM guard `redact_sensitive_text` strips private keys, Bearer tokens, AWS keys, `sk-...` keys, SSNs, PANs; Agent tests verify redaction only applies for external LLM URLs and not local endpoints. |
| **Backup / restore safety** | Manifests validate required fields, unit names, duplicate units, encryption algorithm, retention buckets; verify re-hashes all objects and fails on mismatch; restore refuses traversal, verifies before restore, restores in dependency order, re-hashes, refuses non-empty targets without `--force`; encryption-key absence fails closed; production restore requires signed expiring manifest-scoped approval + `backup.restore` + `--force-production`; pruning never deletes the newest verified manifest; Object Lock upload rejects past retention. |
| **Supply chain / CI gates** | Monofs `security.yml` runs `govulncheck` and PR dependency review with actions pinned to commit SHAs; Doctor and Guardian CI run tests, vet/UI build/test/typecheck, and `govulncheck`; Kestrel CI enforces a coverage gate; Hub nightly coverage workflow aggregates per-repo coverage and patches through `tier_a_gate.py`; Compressor CI includes `go vet`, race tests, pure-Go build, and fuzz target; Strata umbrella CI builds/ tests CLI and lints/renders Helm chart. Guardian supply-chain gate implemented per P0-05: Trivy + Syft + cosign (keyless or KMS), gitleaks source scan, SBOM digest match, signature verification in CHECK/APPLY, `report`/`warn`/`enforce` modes, expiring waivers, and Kyverno `verifyImages` admission policy. |
| **Post-quantum cryptography** | Hybrid ML-KEM TLS 1.3 (`X25519MLKEM768`, `SecP256r1MLKEM768`, `SecP384r1MLKEM1024`) across Go services and Agent Python; hybrid `X25519 + ML-KEM-768` DEK wrapping; hybrid `Ed25519 + ML-DSA-65` commit/manifest signatures; AES-256-GCM/ChaCha20-Poly1305 AEAD; SHA3-256 content/commit transcripts; `monofs-backup --encryption pq-mlkem`; native tests for PQ TLS/KEM/signing. Boundary: X.509 leaf certs remain classical; hybrid app-layer signatures cover commit/backup authentication. |

## 2. Security Review Findings & Verified Remediations

### 2.1 Doctor (`doctor/docs/security-architecture.md`)

- **Fixed in remediation pass (14 grouped items):** ingest auth + tenant allowlisting; real rules-API mutation authorization; federation token encryption + stale-shard revocation; break-glass admin identity bypass handling; observe-mode would-filter counting; HTTP timeouts + localhost pprof + configurable TLS; `/metrics` + dependency-aware `/ready`; telemetry endpoint TLS inference + non-root runtime; Prometheus label stripping/dedupe; TraceQL routing correctness; AWS dimension-only partition canonicalization; label-name validation + CloudWatch delimiter escaping; ACL case normalization + OIDC partial-config failure; Guardian topology concurrency bound/trace-cache cap/scheduler catch-up/501 handling/dashboard-store error handling.
- **Residual-risk register:** 7 items documented separately (2 High, 1 Accepted, 2 Medium, 2 Low) in the source doc; not reproduced here because the summary is intentionally defensive/architectural only. Operators must follow the secure deployment checklist in that doc.
- **Verified controls:** OIDC + PKCE, constant-time break-glass, partition policy filtering, encrypted federation token shards, SQL/privacy safety, audit logging, and graceful degradation/circuit breakers.

### 2.2 Guardian (`guardian/docs/security-architecture.md`)

- **Threat model register:** 18 threats (T1–T18) with controls and residual gaps; P0+P1 mitigation pass reflected in the code-derived document.
- **Verified controls:** UI auth required by default with Origin/Referer + CSP checks; fail-closed mutation policy; MonoFS token over TLS with explicit plaintext escape hatch only; pusher result provenance validation; secret redaction in state/results/UI; path validation/traversal rejection; scoped read APIs with loopback defaults, token scopes, rate/body limits, optional mTLS; webhook replay protection (`X-Guardian-Timestamp` + HMAC `X-Guardian-Signature-V2`); signed production approvals; KMS supply-chain signing; audit anchors with Object Lock; non-root images.
- **Residual gaps:** documented in the source threat model and operator checklist; not reproduced as exploit guidance.

### 2.3 MonoFS (`monofs/docs/security-architecture.md` and code/tests)

- **Assessment categories & counts documented:** 8 critical findings (C1–C8), 18 high findings (H1–H18), plus medium/low hardening items across router, fetcher, search, registry, pipeline, Bazel cache, native gateway, FUSE client, and deployment defaults.
- **Implemented/verified in current tree:** router/search bearer auth by default; compiled access policy enforcement/fail-closed behavior; native gateway shared-token enforcement + input validation + read-only semantics; pipeline executor token auth + body cap; release workflow no longer deletes `go.sum` and checksum verification restored; source URL/path guards (`internal/sourceguard`); bearer/token/TLS/PQ cryptography; backup/restore safety; new security tests in router/server/authz/logengine.
- **Boundary:** source doc notes default local/compose posture is permissive unless TLS/policy/auth are explicitly required; operators must use `docs/hardening.md` and `STRATA_TLS_MODE=required` for real deployments.

### 2.4 Agent security remediation test suite

`agent/tests/test_security_remediations.py` contains **42 test functions across 8 remediation test classes** (excluding the helper response class), verifying:

1. **CORS remediation** — safe default origins; wildcard disables credentials; disallowed origin blocked.
2. **Cookie security** — signed SSO cookie `HttpOnly`/`Secure` on forwarded HTTPS; `Secure` omitted only on plain HTTP.
3. **OIDC ID-token validation** — valid token succeeds; rejects missing token, `alg=none`, tampered signature, unknown kid, missing/mismatched nonce, mismatched issuer/audience, multi-audience without matching `azp`, expired token.
4. **Approval session binding** — mismatched session rejected without consuming approval; approval requires `session_id`; workspace mutation requires `confirm=true`.
5. **External LLM redaction** — sensitive patterns redacted; only external LLM URLs trigger redaction path.
6. **API/WebSocket auth & RBAC** — security defaults; protected endpoints 401 without auth; wrong/unconfigured bearer rejected; valid bearer/OIDC session accepted; non-admin OIDC cannot mutate settings; admin group can; WS chat rejects unauthenticated with code 1008; terminal start/exec blocked when disabled.
7. **Dockerfile hardening** — no passwordless sudo; uv installer pinned; LLM/frontend containers run non-root.
8. **OTLP TLS defaults** — insecure inferred from endpoint scheme; explicit override wins.

### 2.5 Supply-chain security (P0-05)

Implemented and tested: policy/evaluation/attestation layout keyed by image digest; gitleaks/Syft/Trivy/cosign pipeline stages; `guardianctl supplychain verify|policy|waiver|attestation`; Guardian CHECK/APPLY signature + SBOM digest + policy verification; report/warn/enforce modes; per-partition override policy; expired waivers ignored; Kyverno admission policy rendering; KMS signing path; malformed policy fails closed in enforce mode. Test plan in `docs/design/sre-gaps/implementation/P0-05-supply-chain-security.md` covers blocked critical CVE, unsigned image block, SBOM digest mismatch block, gitleaks failure, waiver expiry, CLI parity, re-scan history, KMS verify, and scanner-down failure injection.

## 3. Hardening / Operational Defaults to Surface on the Site

- Self-hosted, open-source Apache-2.0 initiative — no hosted tier, seat pricing, usage meter, SLA sales funnel, or commercial consulting offer.
- Security posture should be framed as **defense in depth + explicit boundaries**: TLS/mTLS is available everywhere but `STRATA_TLS_MODE` defaults to `off` for zero-friction local dev; `STRATA_TLS_PQC=required` rejects classical-only handshakes; production must enable policy enforcement, auth, TLS, and audit log settings via `strata/docs/hardening.md`.
- Pre-WAL privacy funnel, compiled RBAC, SSRF `netguard`, hash-chained audit ledgers, signed/immutable production restore approvals, and supply-chain gates are concrete, test-backed claims.
- Prefer wording: *“code-derived security reviews, remediation test suites, and fail-closed defaults”*; avoid implying a third-party penetration-test certificate or “zero vulnerabilities” claim.

## 4. Automated Security Checks Actually Present in `.github/workflows/`

| Repository / workflow | Checks observed |
| :--- | :--- |
| `monofs/.github/workflows/security.yml` | Weekly + push/PR `govulncheck`; PR `dependency-review-action`; actions pinned to commit SHAs. |
| `monofs/.github/workflows/ci-go.yml` | Go vet/fmt-check/unit/race/build/UI-build jobs; repository actions pinned to commit SHAs. |
| `doctor/.github/workflows/tests.yml` | Frontend `npm ci`/build/test/typecheck; Go test/vet; `govulncheck`. |
| `guardian/.github/workflows/tests.yml` | Go test/vet; UI build; Forge/bundle tests/build; `govulncheck`. |
| `agent/.github/workflows/tests.yml` | Python dependency install + `unittest discover -s tests -v` (includes security remediation suite). |
| `kestrel/.github/workflows/ci.yml` | Go vet + test with coverage profile + `scripts/coverage_gate.py`; web build with `npm ci`. |
| `hub/.github/workflows/coverage.yml` | Nightly multi-repo Go/Python coverage aggregation + Tier A gate snapshot. |
| `compressor/.github/workflows/ci.yml` | `go vet`, build, tests, pure-Go tests, race tests, fuzz target. |
| `strata/.github/workflows/tests.yml` | Build/test CLI; `helm lint` and `helm template`. |
| Other Go/TS repos (`aws`, `cfg`, `k8s-top`, `kvs`, `lb`, `packager`) | Test workflows run `go test ./...` or `npm test`; multiple repos still use tag references for actions rather than SHA pins — a known hardening improvement called out in source docs. |

**Coverage snapshot:** `hub/landing/coverage/data.json` — 8,459 tests / 15 modules; Tier A 92.5%; generated 2026-12-14 from commit `e0ec4625a628`.

## 5. Explicit Redaction Check

- [x] No live credentials, bearer tokens, API keys, kubeconfigs, or private keys are included in this summary.
- [x] No exploit payloads, PoCs, weaponized requests, or raw vulnerability reproduction steps are included.
- [x] No unpatched advisory IDs or sensitive residual-risk details are reproduced; source docs retain the detailed registers for maintainers.
- [x] Only defensive controls, scope boundaries, remediation categories, and test/count verification are included.
- [x] No employer, customer, or internal production identifiers are present.

**Note for designer:** do not add a “pen-tested / certified” badge. Use **“Hardened • fail-closed security gates”** / **“Security review & remediation tests”** and link to the security page + repositories. If a real penetration-test artifact is later produced, add its scope/date and non-sensitive remediation counts here first.
