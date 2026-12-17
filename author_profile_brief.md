# Author Profile Brief — `@radryc`

**Collected:** 2026-12-17  
**Purpose:** Employer-safe personal positioning inputs for `sretoolhub.com` / `stratasre.com` (`radryc/hub`). Positioning is independent open-source engineering and personal technical portfolio — not a commercial offer, employer disclosure, or résumé dump.

## 1. Headline Role Framing

- **Primary headline:** **Senior / Tech Lead SRE — 20+ years in distributed systems, reliability engineering, and infrastructure.**
- **Short variants:**
  - *Radosław “@radryc” Ryckowski — Senior / Tech Lead SRE (20+ years) building distributed systems, storage, observability, and reliability tooling.*
  - *Maintainer of Strata — 20+ years across SRE, distributed systems, Linux/storage, cloud infrastructure, and observability.*
- **Current framing:** Independent open-source maintainer; Apache-2.0 Strata platform authored and maintained in personal capacity; `strata` umbrella + 17 public repositories across storage, deployment, observability, traffic, capacity, assistance, and shared primitives.
- **Tone:** Senior practitioner, first-principles, candid boundaries, evidence-backed (link repos, tests, synthetic-lab benchmarks), no superlatives, no employer references.

## 2. Concise Bio Blocks

### Homepage authority band (recommended ~70-90 words)

> **Built by `@radryc` — Senior / Tech Lead SRE (20+ years).** I have spent more than two decades running distributed systems, storage, and reliability engineering in production and lab environments. Strata is my independent, Apache-2.0 open-source effort to bring source, desired state, traffic, telemetry, capacity, and recovery onto one coherent self-hosted platform. It reflects how I like to build infrastructure: first-principles design, deterministic and fail-closed behavior, observability-driven operations, practical security, and AI-agentic build workflows — with honest boundaries and reproducible lab evidence.

### `/about` long-form themes

1. **Background:** 20+ years across SRE, distributed systems, Linux/SAN/storage, cloud infrastructure, observability, and reliability engineering. (Do not name employers, client names, internal programs, or confidential scale numbers.)
2. **Why Strata exists:** State fragmentation across source, deployment state, traffic policy, telemetry, capacity, and recovery creates drift and handoff loss; Strata puts them on one versioned storage/control fabric.
3. **How it is built:** Declarative desired state, zero external control-plane database where possible, shared identity/TLS contracts, privacy-before-WAL telemetry, reproducible evidence, and AI-agentic workflows that still end in reviewable code and approvals.
4. **Candid boundaries:** Pre-1.0, single-maintainer, interfaces can move; TLS/mTLS available but local defaults are permissive; Atlas is dark-shipped in Helm and observe-mode by default; backup RPO/RTO catalog values are design targets from synthetic/lab drills; security work is code-derived review + remediation tests, not a claimed third-party penetration-test certificate.

## 3. Core Engineering Principles Demonstrated by Strata

Designer should present 3–4 crisp bullets (pick from):

- **First-principles systems design:** Builds the needed primitives instead of stitching opaque SaaS: MonoFS virtual monorepo/storage fabric, Guardian zero-DB CAS queue control plane, Doctor pre-WAL privacy observability, LB-Edge L4 registry/proxy, Atlas capacity brokerage, `kvs` Raft store, `packager` indexed archives, `tlsx` shared mTLS/PQC contract.
- **Low-overhead deterministic systems:** Explicit state machines, monotonic epochs, CAS/optimistic concurrency, content-addressed storage, deterministic compression/encryption primitives, bounded queues/budgets, no hidden control-plane database.
- **Fail-closed safety & practical security:** Default-deny compiled RBAC, OIDC/PKCE and mTLS contracts, pre-WAL secret redaction + HMAC tokenization, SSRF `netguard`, approval-gated mutations (Agent/Nightwatch shadow-only), signed/approved production restores, supply-chain policy/signature gates, post-quantum hybrid TLS/DEK/manifest signatures.
- **Observability-driven operations:** OTLP traces/logs/metrics, SLO burn-rate alerting, Sentinel, on-call/status pages, RUM/profiles/error issues, decision timelines, cost/headroom signals, load/chaos/failure-injection evidence; dashboards are backed by real query/storage paths.
- **AI-agentic build workflows with human gates:** Agent tool loop over live Guardian/Doctor/MonoFS/Atlas evidence with scoped tools and `confirm=true` approvals; Nightwatch investigates/handshakes in shadow mode without mutating infrastructure; code-review-friendly PR flow and evidence ledgers.
- **Evidence over marketing:** Synthetic-lab benchmarks with provenance tags (`SYNTHETIC LAB BENCHMARK`), reproducible scripts, tiered test coverage (8,459 tests, Tier A 92.5% snapshot), candid “what is not done yet” sections.

## 4. Safe Public Links & Contact Endpoints

| Purpose | Safe public value |
| :--- | :--- |
| GitHub profile | `https://github.com/radryc` |
| GitHub repos | `https://github.com/radryc?tab=repositories` |
| Umbrella repository | `https://github.com/radryc/strata` |
| LinkedIn | `https://www.linkedin.com/in/radek-ryckowski/` |
| Portfolio / canonical site | `https://stratasre.com/` |
| Hub / alias site | `https://sretoolhub.com/` |
| Open-source contact form | `https://stratasre.com/#contact` (Pages Function `/api/contact` → private contact worker) |
| Public email | `radryc@sretoolhub.com` (also mailto fallback in landing) |
| Live demo | `https://stratasre.com/demo/` (sanitized mock data; label `SANDBOX / MOCK DATA`) |
| Technical writing / posts | No separate verified public blog URL found in the hub snapshot; the landing site + repo docs (`docs/design/`, `docs/testing/`, `docs/devto-predictive-metric-cache.md` in repo) are the safe technical evidence. If a post is published later, link it here after verifying it contains no employer/confidential material. |

**Contact form copy guardrail:** use collaboration/technical-feedback/speaking/discussion wording only — never “Book a demo”, “Contact Sales”, “Enterprise Support”, “Request pricing”, or SLA offers. Current landing placeholders (“Architecture notes, bug reports, or collaboration...”) are compliant; keep them.

## 5. What NOT to Mention (Employer & IP Safety)

Do **not** publish or imply:

- Current or former **employer names, brands, logos, client names, org charts, or job titles tied to an employer**.
- **Confidential projects, internal programs, internal architecture, internal hostnames/domains, private topologies, internal SLAs, or real production/customer/user identifiers**.
- **Internal scale/cost/usage numbers** from any employer environment; only use the synthetic-lab numbers in `load_test_metrics.json` tagged `SYNTHETIC LAB BENCHMARK`.
- Real **customer names, account IDs, AWS/GCP project IDs, tenant names, IPs, emails, tokens, kubeconfigs, or credentials**.
- **Commercial positioning:** paid SaaS pricing, enterprise sales funnels, “book a demo”, support SLA sales, consulting offers, or statements implying a company/hosted product. Strata is an independent Apache-2.0 open-source project maintained in personal capacity.
- **Unverified claims:** “pen-tested/certified”, “production-proven at scale”, “zero vulnerabilities”, “RUM/backup/Atlas active by default” (RUM/backup are opt-in; Atlas is dark-shipped in Helm and observe-mode by default). Apache-2.0 `LICENSE` files are now present in Guardian and Atlas as well as the rest of the repositories (added 2026-12-17).
- Personal Gmail address in `hub/contact-worker/wrangler.toml` / `hub/LANDING.md` — keep server-side; public contact is `radryc@sretoolhub.com` / form.
- Any mention of unpatched residual risks or raw exploit details from security review docs; summarize only defensive posture and verified remediations.

## 6. Suggested UI Placement

- **Homepage:** bottom-third “Built by `@radryc`” personal authority band with bio, 3–4 principle bullets, and links (GitHub, LinkedIn, contact). Keep product-first hero; do not turn landing into a résumé.
- **About section/page:** replace legacy Hugo `content/about.md` content with the long-form narrative above; align nav `/about` with either a real static page or `/#about` anchor (currently nav points to `/#about` while handoff spec references `/about`).
- **JSON-LD Person:** keep `name` (Radosław Ryckowski), `alternateName` (@radryc), `url` GitHub, `sameAs` GitHub + LinkedIn; keep employer-free.
- **Provenance badges:** use `SYNTHETIC LAB BENCHMARK` on metrics, `SANDBOX / MOCK DATA` in demos, `APACHE-2.0 • SELF-HOSTED` in hero/repo cards (all listed repositories now include Apache-2.0 `LICENSE` files).

## 7. Source Notes

- Existing landing bio/footer/LinkedIn/contact references: `hub/landing/index.html` (lines around `#about`, footer, JSON-LD Person), `hub/contact-worker/wrangler.toml`.
- Repository evidence: `strata/README.md`, `strata/docs/*`, `hub/README.md`, component READMEs, `hub/landing/coverage/data.json`, and discovery artifacts in this bundle.
- No employer-related facts were collected or inferred during discovery.
