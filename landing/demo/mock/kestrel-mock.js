/* Kestrel demo mock API — all data is local, no network requests leave the page. */
(() => {
  "use strict";

  const realFetch = window.fetch.bind(window);
  const now = Date.now();
  const iso = (minutesAgo) => new Date(now - minutesAgo * 60_000).toISOString();

  try {
    if (!localStorage.getItem("kestrel.principal")) localStorage.setItem("kestrel.principal", "operator");
  } catch { /* storage unavailable */ }

  const projects = [
    { id: "proj-ops", key: "ops", name: "Platform Operations", description: "Deploy reviews, incident follow-ups, and SRE runbooks across the Strata fabric.", createdBy: "operator", createdAt: iso(43200), updatedAt: iso(2) },
    { id: "proj-web", key: "web", name: "Storefront", description: "Customer-facing checkout and catalog work.", createdBy: "mira@strata.example", createdAt: iso(28800), updatedAt: iso(30) },
  ];

  const nextNumbers = { ops: { issue: 12, review: 5 }, web: { issue: 8, review: 2 } };

  const makeItem = (over) => ({
    id: over.id || `${over.projectKey}-${over.kind}-${over.number}`,
    projectId: over.projectId || `proj-${over.projectKey}`,
    projectKey: over.projectKey,
    kind: over.kind,
    issueType: over.issueType,
    number: over.number,
    ref: over.ref || `${over.projectKey.toUpperCase()}-${over.number}`,
    title: over.title,
    body: over.body || "",
    state: over.state || "open",
    priority: over.priority || "medium",
    assignee: over.assignee || "",
    labels: over.labels || [],
    reviewKind: over.reviewKind,
    subjectRef: over.subjectRef,
    risk: over.risk,
    decision: over.decision,
    decidedBy: over.decidedBy,
    decidedAt: over.decidedAt,
    createdBy: over.createdBy || "operator",
    createdAt: over.createdAt || iso(120),
    updatedAt: over.updatedAt || over.createdAt || iso(120),
    commentCount: over.commentCount || 0,
    votes: over.votes || [],
    checks: over.checks || [],
  });

  const items = [
    makeItem({
      projectKey: "ops", kind: "issue", number: 12, ref: "OPS-12", issueType: "bug",
      title: "RUM summary query crosses 500 ms budget at 2 RPS",
      body: "The summary endpoint scans daily RUM JSON batches per request. At 2 RPS the lab run measured p95 712.5 ms, and 20 RPS offered saturates near 16.5 req/s.\n\nNext step: add a daily rollup cache before high-rate dashboards are enabled. Keep the honest caveat in the capability and benchmark pages.",
      state: "in_progress", priority: "high", assignee: "operator", labels: ["rum", "doctor", "perf"],
      createdBy: "mira@strata.example", createdAt: iso(720), updatedAt: iso(18), commentCount: 2,
    }),
    makeItem({
      projectKey: "ops", kind: "issue", number: 11, ref: "OPS-11", issueType: "task",
      title: "Document keg branch and shelve recovery for onboarding",
      body: "Add a short walkthrough showing `keg login`, `keg init`, `keg branch create`, `keg shelve`, and `keg undo` for new contributors. Mention that `monofs-session` remains for low-level session tooling.",
      state: "open", priority: "medium", assignee: "operator", labels: ["keg", "monofs", "docs"],
      createdBy: "operator", createdAt: iso(1400), updatedAt: iso(90), commentCount: 1,
    }),
    makeItem({
      projectKey: "ops", kind: "issue", number: 10, ref: "OPS-10", issueType: "task",
      title: "Verify backup drill cron cadence in Helm values",
      body: "Confirm the default backup, drill, and game-day schedules remain documented as defaults-off and that the signed drill secret is never stored with backups.",
      state: "closed", priority: "low", assignee: "operator", labels: ["backup", "helm"],
      createdBy: "operator", createdAt: iso(2880), updatedAt: iso(500), commentCount: 0,
    }),
    makeItem({
      projectKey: "ops", kind: "review", number: 5, ref: "OPS-5", reviewKind: "deploy",
      title: "Approve checkout-api 1.14.2 canary rollout",
      body: "Promote checkout-api from 25% to 100% after the 30-minute canary bake. Blast radius is limited to the checkout partition; rollback is the previous image tag.",
      state: "open", priority: "high", assignee: "operator", risk: "high",
      subjectRef: "deploy://checkout/checkout-api@r-4a7c2e19",
      labels: ["deploy", "payments", "canary"], createdBy: "mira@strata.example", createdAt: iso(240), updatedAt: iso(12), commentCount: 2,
      checks: [
        { reviewId: "ops-review-5", name: "Guardian DIFF → CHECK → APPLY", status: "passing", detail: "42 assets reconciled · 0 drift", updatedAt: iso(30) },
        { reviewId: "ops-review-5", name: "Canary p95 latency", status: "passing", detail: "p95 53.9 ms across 1,201 iterations", updatedAt: iso(18) },
        { reviewId: "ops-review-5", name: "Supply-chain signature + SBOM", status: "passing", detail: "cosign verified · SLSA provenance present", updatedAt: iso(25) },
      ],
      votes: [
        { reviewId: "ops-review-5", principal: "mira@strata.example", decision: "approve", comment: "Canary metrics are within budget; blast radius is limited to checkout.", createdAt: iso(140) },
      ],
    }),
    makeItem({
      projectKey: "ops", kind: "review", number: 4, ref: "OPS-4", reviewKind: "incident",
      title: "Rollback decision: checkout p95 latency burn",
      body: "Doctor Sentinel opened INC-142 after the fast-burn SLO rule fired (1h burn rate 14.4×). A rollback proposal links the last Guardian rollout, the failing trace, and the RUM error spike.",
      state: "open", priority: "urgent", assignee: "operator", risk: "high",
      subjectRef: "incident://INC-142",
      labels: ["incident", "checkout", "slo"], createdBy: "operator", createdAt: iso(95), updatedAt: iso(8), commentCount: 1,
      checks: [
        { reviewId: "ops-review-4", name: "SLO fast-burn gate", status: "failing", detail: "1h burn 14.4× threshold exceeded", updatedAt: iso(9) },
        { reviewId: "ops-review-4", name: "Trace + RUM evidence attached", status: "passing", detail: "trace 9f3c… and RUM LCP p95 captured", updatedAt: iso(14) },
      ],
      votes: [
        { reviewId: "ops-review-4", principal: "sre@strata.example", decision: "request_changes", comment: "Add the trace span and rollback target revision before we execute.", createdAt: iso(40) },
      ],
    }),
    makeItem({
      projectKey: "ops", kind: "review", number: 3, ref: "OPS-3", reviewKind: "design",
      title: "Design: Atlas spillover policy and budget guardrails",
      body: "Proposal for the next Atlas placement iteration: keep locality-first placement, pre-scale at 0.70 watermark, and require Guardian ChangeProposal approval for FinOps rightsizing.",
      state: "open", priority: "medium", assignee: "operator", risk: "medium",
      subjectRef: "doc://docs/design/atlas-spillover.md",
      labels: ["atlas", "capacity", "design"], createdBy: "operator", createdAt: iso(360), updatedAt: iso(55), commentCount: 0,
      checks: [
        { reviewId: "ops-review-3", name: "Guardrail budget reviewed", status: "neutral", detail: "Awaiting owner review", updatedAt: iso(60) },
      ],
    }),
    makeItem({
      projectKey: "ops", kind: "review", number: 2, ref: "OPS-2", reviewKind: "code",
      title: "Code review: Guardian HCL partition import",
      body: "Adds HCL bundle import support and ensures partition defaults preserve Atlas pool-set bindings across reconciles.",
      state: "approved", priority: "medium", assignee: "operator", risk: "low",
      subjectRef: "monofs://github.com/radryc/guardian/deploy/partitions/checkout.hcl@4a7c2e1",
      labels: ["guardian", "hcl", "code"], createdBy: "mira@strata.example", createdAt: iso(900), updatedAt: iso(480), commentCount: 1,
      decision: "approve", decidedBy: "operator", decidedAt: iso(480),
      checks: [
        { reviewId: "ops-review-2", name: "go test ./...", status: "passing", detail: "2,203 tests passed", updatedAt: iso(500) },
        { reviewId: "ops-review-2", name: "helm lint + template", status: "passing", detail: "chart renders cleanly", updatedAt: iso(500) },
      ],
      votes: [
        { reviewId: "ops-review-2", principal: "operator", decision: "approve", comment: "Looks good — pool-set fan-out stays intact.", createdAt: iso(480) },
      ],
    }),
    makeItem({
      projectKey: "web", kind: "issue", number: 8, ref: "WEB-8", issueType: "bug",
      title: "Cart total briefly shows 0 while payment intent refreshes",
      body: "Client-side total state resets while the payment intent request is in flight. Tracked by RUM JS error issue ERR-2b81.",
      state: "open", priority: "high", assignee: "operator", labels: ["rum", "checkout", "ui"],
      createdBy: "operator", createdAt: iso(450), updatedAt: iso(22), commentCount: 1,
    }),
    makeItem({
      projectKey: "web", kind: "review", number: 2, ref: "WEB-2", reviewKind: "deploy",
      title: "Release catalog-web 2026.12.17",
      body: "Regular weekly release. Includes catalog incremental index flag at 25% rollout.",
      state: "open", priority: "medium", assignee: "operator", risk: "medium",
      subjectRef: "deploy://catalog/catalog-web@2026.12.17",
      labels: ["deploy", "catalog"], createdBy: "mira@strata.example", createdAt: iso(180), updatedAt: iso(30), commentCount: 0,
      checks: [
        { reviewId: "web-review-2", name: "Bundle size budget", status: "passing", detail: "182 KiB gzip", updatedAt: iso(45) },
      ],
    }),
  ];

  const details = new Map();
  for (const it of items) {
    const key = `${it.kind}:${it.ref}`;
    const comments = [];
    const links = [];
    const events = [
      { id: `ev-${it.id}-created`, workItemId: it.id, type: it.kind === "review" ? "review.created" : "issue.created", actor: it.createdBy, payload: {}, createdAt: it.createdAt },
    ];
    if (it.kind === "review" && it.number === 5) {
      comments.push(
        { id: "c-ops5-1", workItemId: it.id, author: "operator", body: "Canary p95 is flat at ~54 ms and error rate is 0. Please confirm the rollback revision stays pinned.", createdAt: iso(60) },
        { id: "c-ops5-2", workItemId: it.id, author: "mira@strata.example", body: "Rollback revision is r-8841bb02. Pool set `prod-eu` remains home-pool only; no spill expected.", createdAt: iso(52) },
      );
      links.push(
        { id: "l-ops5-1", workItemId: it.id, kind: "deploy", ref: "deploy://checkout/checkout-api@r-4a7c2e19", label: "Canary rollout", createdBy: "operator", createdAt: iso(120) },
        { id: "l-ops5-2", workItemId: it.id, kind: "guardian", ref: "guardian://checkout/api-server/checkout-api", label: "Guardian asset", createdBy: "operator", createdAt: iso(118) },
        { id: "l-ops5-3", workItemId: it.id, kind: "trace", ref: "trace://9f3c2a71e4", label: "Canary checkout trace", createdBy: "mira@strata.example", createdAt: iso(70) },
      );
      events.push(
        { id: "ev-ops5-check", workItemId: it.id, type: "review.check", actor: "doctor", payload: { name: "Canary p95 latency" }, createdAt: iso(18) },
        { id: "ev-ops5-vote", workItemId: it.id, type: "review.decision", actor: "mira@strata.example", payload: { decision: "approve" }, createdAt: iso(140) },
        { id: "ev-ops5-link", workItemId: it.id, type: "link.created", actor: "operator", payload: { kind: "trace" }, createdAt: iso(70) },
      );
    } else if (it.kind === "review" && it.number === 4) {
      comments.push(
        { id: "c-ops4-1", workItemId: it.id, author: "operator", body: "Attached the failing trace and RUM LCP outlier. Rollback target is r-8841bb02; need approval before applying.", createdAt: iso(30) },
      );
      links.push(
        { id: "l-ops4-1", workItemId: it.id, kind: "incident", ref: "incident://INC-142", label: "INC-142", createdBy: "operator", createdAt: iso(90) },
        { id: "l-ops4-2", workItemId: it.id, kind: "trace", ref: "trace://9f3c2a71e4", label: "Checkout p99 burn trace", createdBy: "operator", createdAt: iso(32) },
        { id: "l-ops4-3", workItemId: it.id, kind: "monofs", ref: "monofs://radryc/checkout@7c2e1a4", label: "Last source commit", createdBy: "operator", createdAt: iso(31) },
      );
      events.push(
        { id: "ev-ops4-check", workItemId: it.id, type: "review.check", actor: "doctor", payload: { name: "SLO fast-burn gate" }, createdAt: iso(9) },
        { id: "ev-ops4-vote", workItemId: it.id, type: "review.decision", actor: "sre@strata.example", payload: { decision: "request_changes" }, createdAt: iso(40) },
      );
    } else if (it.kind === "review" && it.number === 3) {
      comments.push(
        { id: "c-ops3-1", workItemId: it.id, author: "sre@strata.example", body: "Keep the observe-mode default explicit in the proposal and note the 0.70 watermark.", createdAt: iso(55) },
      );
      links.push(
        { id: "l-ops3-1", workItemId: it.id, kind: "doc", ref: "doc://docs/design/atlas-spillover.md", label: "Design doc", createdBy: "operator", createdAt: iso(300) },
        { id: "l-ops3-2", workItemId: it.id, kind: "monofs", ref: "monofs://radryc/strata@914a1cb", label: "Atlas source", createdBy: "operator", createdAt: iso(290) },
      );
    } else if (it.kind === "review" && it.number === 2) {
      comments.push(
        { id: "c-ops2-1", workItemId: it.id, author: "mira@strata.example", body: "Pool-set bindings are unchanged in reconcile; adding a test for OUT_OF_SYNC marking.", createdAt: iso(520) },
      );
      links.push(
        { id: "l-ops2-1", workItemId: it.id, kind: "monofs", ref: "monofs://radryc/guardian@d6e4fa2", label: "Guardian commit", createdBy: "mira@strata.example", createdAt: iso(600) },
      );
      events.push(
        { id: "ev-ops2-decision", workItemId: it.id, type: "review.decision", actor: "operator", payload: { decision: "approve" }, createdAt: iso(480) },
      );
    } else if (it.kind === "issue" && it.number === 12) {
      comments.push(
        { id: "c-ops12-1", workItemId: it.id, author: "mira@strata.example", body: "Confirmed the ingest path is fast; only the summary scan needs rollups.", createdAt: iso(300) },
        { id: "c-ops12-2", workItemId: it.id, author: "operator", body: "Added the caveat to /capabilities/#rum and /benchmarks/#rum-backup.", createdAt: iso(18) },
      );
      links.push(
        { id: "l-ops12-1", workItemId: it.id, kind: "doc", ref: "doc://doctor/docs/rum.md", label: "RUM docs", createdBy: "operator", createdAt: iso(50) },
        { id: "l-ops12-2", workItemId: it.id, kind: "trace", ref: "trace://rum-summary-2rps", label: "Lab probe", createdBy: "operator", createdAt: iso(48) },
      );
      events.push(
        { id: "ev-ops12-link", workItemId: it.id, type: "link.created", actor: "operator", payload: { kind: "doc" }, createdAt: iso(50) },
      );
    } else if (it.kind === "issue" && it.number === 11) {
      comments.push(
        { id: "c-ops11-1", workItemId: it.id, author: "operator", body: "Covered `keg branch create`, `keg shelve`, and `keg undo` in the draft.", createdAt: iso(90) },
      );
    } else if (it.kind === "issue" && it.number === 8) {
      comments.push(
        { id: "c-web8-1", workItemId: it.id, author: "operator", body: "RUM shows the error grouped under release web@2026.12.16; release candidate includes a fix.", createdAt: iso(22) },
      );
      links.push(
        { id: "l-web8-1", workItemId: it.id, kind: "incident", ref: "incident://ERR-2b81", label: "Grouped JS issue", createdBy: "operator", createdAt: iso(21) },
      );
    }
    details.set(key, { item: it, comments, links, events });
  }

  const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
  const clone = (v) => JSON.parse(JSON.stringify(v));
  const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  function nextRef(projectKey, kind) {
    const n = nextNumbers[projectKey]?.[kind] || 1;
    nextNumbers[projectKey] = nextNumbers[projectKey] || { issue: 1, review: 1 };
    nextNumbers[projectKey][kind] = n + 1;
    return `${projectKey.toUpperCase()}-${n}`;
  }

  function findItem(ref) {
    const it = items.find((x) => x.ref === ref);
    if (!it) return null;
    return details.get(`${it.kind}:${it.ref}`) || null;
  }

  function publicItem(d) {
    return clone(d.item);
  }

  async function handle(input, init) {
    const raw = input instanceof Request ? input.url : String(input);
    const url = new URL(raw, location.href);
    const path = url.pathname;
    if (!path.startsWith("/api/v1") && path !== "/healthz") return realFetch(input, init);
    if (init?.signal?.aborted) throw new DOMException("The operation was aborted.", "AbortError");
    await delay(45 + Math.round(Math.random() * 70));
    const method = (init?.method || (input instanceof Request ? input.method : "GET")).toUpperCase();
    const headers = new Headers(init?.headers || (input instanceof Request ? input.headers : undefined));
    const principal = headers.get("X-Kestrel-Principal") || "operator";
    const body = init?.body ? JSON.parse(typeof init.body === "string" ? init.body : "{}") : {};

    if (path === "/healthz") return json({ status: "ok" });

    // GET endpoints
    if (method === "GET") {
      if (path === "/api/v1/me") return json({ principal, authMode: "dev" });
      if (path === "/api/v1/projects") return json(clone(projects));
      if (path === "/api/v1/inbox") {
        const assigned = items.filter((i) => i.kind === "issue" && (i.assignee === principal || i.assignee === "operator"));
        const reviewQueue = items.filter((i) => i.kind === "review" && i.state === "open");
        const failingChecks = items.filter((i) => i.kind === "review" && (i.checks || []).some((c) => c.status === "failing"));
        const recentActivity = Array.from(details.values()).flatMap((d) => d.events).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)).slice(0, 12);
        return json({ principal, assigned: clone(assigned), reviewQueue: clone(reviewQueue), failingChecks: clone(failingChecks), recentActivity: clone(recentActivity) });
      }
      if (path === "/api/v1/oncall") return json({ configured: true, assignee: "operator", source: "schedule" });
      if (path === "/api/v1/events") return json(clone(Array.from(details.values()).flatMap((d) => d.events).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)).slice(0, 50)));
      let m = path.match(/^\/api\/v1\/projects\/([^/]+)\/(issues|reviews)$/);
      if (m) {
        const key = decodeURIComponent(m[1]);
        const kind = m[2] === "issues" ? "issue" : "review";
        let list = items.filter((i) => i.projectKey === key && i.kind === kind);
        if (kind === "review") {
          const rk = url.searchParams.get("reviewKind");
          if (rk) list = list.filter((i) => i.reviewKind === rk);
        } else {
          const state = url.searchParams.get("state");
          if (state) list = list.filter((i) => i.state === state);
        }
        return json(clone(list));
      }
      m = path.match(/^\/api\/v1\/(issues|reviews)\/([^/]+)(?:\/(checks|votes))?$/);
      if (m) {
        const kind = m[1] === "issues" ? "issue" : "review";
        const ref = decodeURIComponent(m[2]);
        const d = findItem(ref);
        if (!d || d.item.kind !== kind) return json({ error: { message: "work item not found" } }, 404);
        if (m[3] === "checks") return json(clone(d.item.checks || []));
        if (m[3] === "votes") return json(clone(d.item.votes || []));
        return json({ item: publicItem(d), comments: clone(d.comments), links: clone(d.links), events: clone(d.events) });
      }
      return json({ error: { message: "mock endpoint not found" } }, 404);
    }

    // Mutations
    if (method === "POST" && path === "/api/v1/projects") {
      const key = String(body.key || "").toLowerCase();
      const p = { id: `proj-${key}-${Date.now()}`, key, name: body.name || key, description: body.description || "", createdBy: principal, createdAt: iso(0), updatedAt: iso(0) };
      projects.push(p);
      nextNumbers[key] = nextNumbers[key] || { issue: 1, review: 1 };
      return json(clone(p));
    }
    let m = path.match(/^\/api\/v1\/projects\/([^/]+)\/(issues|reviews)$/);
    if (method === "POST" && m) {
      const key = decodeURIComponent(m[1]);
      const kind = m[2] === "issues" ? "issue" : "review";
      const num = parseInt((nextRef(key, kind)).split("-")[1], 10);
      const it = makeItem({
        projectKey: key, kind, number: num, issueType: body.issueType, title: body.title || "Untitled",
        body: body.body || "", state: "open", priority: body.priority || "medium", assignee: body.assignee || "",
        labels: body.labels || [], reviewKind: body.reviewKind, subjectRef: body.subjectRef, risk: body.risk,
        createdBy: principal, createdAt: iso(0), updatedAt: iso(0),
      });
      items.unshift(it);
      details.set(`${it.kind}:${it.ref}`, {
        item: it, comments: [], links: [],
        events: [{ id: `ev-${Date.now()}`, workItemId: it.id, type: it.kind === "review" ? "review.created" : "issue.created", actor: principal, payload: {}, createdAt: iso(0) }],
      });
      return json(clone(it));
    }
    m = path.match(/^\/api\/v1\/(issues|reviews)\/([^/]+)$/);
    if (method === "PATCH" && m) {
      const d = findItem(decodeURIComponent(m[2]));
      if (!d) return json({ error: { message: "work item not found" } }, 404);
      Object.assign(d.item, body);
      d.item.updatedAt = iso(0);
      d.events.push({ id: `ev-${Date.now()}`, workItemId: d.item.id, type: `${d.item.kind}.updated`, actor: principal, payload: body, createdAt: iso(0) });
      return json(clone(d.item));
    }
    m = path.match(/^\/api\/v1\/reviews\/([^/]+)\/decision$/);
    if (method === "POST" && m) {
      const d = findItem(decodeURIComponent(m[1]));
      if (!d) return json({ error: { message: "review not found" } }, 404);
      const decision = body.decision || "approve";
      const item = d.item;
      item.votes = (item.votes || []).filter((v) => v.principal !== principal);
      item.votes.push({ reviewId: item.id, principal, decision, comment: body.comment || "", createdAt: iso(0) });
      item.decision = decision;
      item.decidedBy = principal;
      item.decidedAt = iso(0);
      item.state = decision === "approve" ? "approved" : decision === "reject" ? "rejected" : "open";
      item.updatedAt = iso(0);
      d.events.push({ id: `ev-${Date.now()}`, workItemId: item.id, type: "review.decision", actor: principal, payload: { decision }, createdAt: iso(0) });
      return json(clone(item));
    }
    m = path.match(/^\/api\/v1\/reviews\/([^/]+)\/checks$/);
    if (method === "POST" && m) {
      const d = findItem(decodeURIComponent(m[1]));
      if (!d) return json({ error: { message: "review not found" } }, 404);
      const check = { reviewId: d.item.id, name: body.name || "check", status: body.status || "pending", detail: body.detail || "", updatedAt: iso(0) };
      d.item.checks = [...(d.item.checks || []), check];
      d.events.push({ id: `ev-${Date.now()}`, workItemId: d.item.id, type: "review.check", actor: principal, payload: { name: check.name }, createdAt: iso(0) });
      return json(clone(check));
    }
    m = path.match(/^\/api\/v1\/(issues|reviews)\/([^/]+)\/(comments|links)$/);
    if (method === "POST" && m) {
      const d = findItem(decodeURIComponent(m[2]));
      if (!d) return json({ error: { message: "work item not found" } }, 404);
      if (m[3] === "comments") {
        const c = { id: `c-${Date.now()}`, workItemId: d.item.id, author: principal, body: body.body || "", anchor: body.anchor || "", createdAt: iso(0) };
        d.comments.push(c);
        d.item.commentCount = (d.item.commentCount || 0) + 1;
        d.item.updatedAt = iso(0);
        d.events.push({ id: `ev-${Date.now()}`, workItemId: d.item.id, type: "comment.created", actor: principal, payload: {}, createdAt: iso(0) });
        return json(clone(c));
      }
      const l = { id: `l-${Date.now()}`, workItemId: d.item.id, kind: body.kind || "url", ref: body.ref || "", label: body.label || "", createdBy: principal, createdAt: iso(0) };
      d.links.push(l);
      d.item.updatedAt = iso(0);
      d.events.push({ id: `ev-${Date.now()}`, workItemId: d.item.id, type: "link.created", actor: principal, payload: { kind: l.kind }, createdAt: iso(0) });
      return json(clone(l));
    }
    if (method === "POST" && path === "/api/v1/oncall/sync") {
      return json({ assignee: "operator", source: "schedule", considered: 1, updated: 0, updatedRefs: [] });
    }
    return json({ error: { message: "mock endpoint not found" } }, 404);
  }

  window.fetch = function demoFetch(input, init) {
    return handle(input, init).catch((err) => {
      if (err && (err.name === "AbortError" || err.code === 20)) throw err;
      return json({ error: { message: "Kestrel demo mock API error." } }, 500);
    });
  };
})();
