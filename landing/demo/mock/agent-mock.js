/* Agent demo mock API + socket — the real Agent UI, local data only.
   Loaded before the product bundle. Nothing leaves the page. */
(() => {
  "use strict";

  const realFetch = window.fetch.bind(window);
  const now = Date.now();
  const iso = (minutesAgo) => new Date(now - minutesAgo * 60_000).toISOString();

  const sessions = [
    {
      id: "sess-checkout-p95",
      title: "Investigate checkout p95 burn",
      active_persona: "otto",
      created_at: iso(96),
      updated_at: iso(18),
    },
    {
      id: "sess-edge-upstream",
      title: "Edge route 443 upstream failure",
      active_persona: "otto",
      created_at: iso(410),
      updated_at: iso(52),
    },
    {
      id: "sess-payments-rollback",
      title: "Payments revision 1842 rollback",
      active_persona: "steve",
      created_at: iso(880),
      updated_at: iso(120),
    },
    {
      id: "sess-audit-export",
      title: "Audit ledger export check",
      active_persona: "steve",
      created_at: iso(1440),
      updated_at: iso(700),
    },
  ];

  const sessionMessages = {
    "sess-checkout-p95": [
      {
        id: "m1",
        role: "user",
        content: "Checkout p95 is burning the 99.9% SLO at 1.8x. What changed?",
        persona: null,
        metadata: null,
        created_at: iso(95),
      },
      {
        id: "m2",
        role: "assistant",
        content:
          "Guardian revision 1842 rolled out 38 minutes before onset. Doctor shows checkout-api p95 at 512 ms against a 480 ms threshold, while the error rate stays at 0.02%. LB-Edge reports 5/6 healthy upstreams; the failing one is prometheus, outside the checkout path.\n\nThe strongest candidate is a latency regression in this revision, not an error storm. A guarded rollback to 1843 at 25% is the lowest-risk next step.",
        persona: "otto",
        metadata: null,
        created_at: iso(93),
      },
    ],
    "sess-edge-upstream": [
      {
        id: "m1",
        role: "user",
        content: "Why does edge route 443 have no healthy upstream?",
        persona: null,
        metadata: null,
        created_at: iso(400),
      },
      {
        id: "m2",
        role: "assistant",
        content:
          "The backend at 10.42.6.7:9090 has been marked unhealthy after two consecutive dial failures. The route still has one other backend, so traffic is not fully down, but capacity is reduced. I would restore the backend only after the readiness probe passes.",
        persona: "otto",
        metadata: null,
        created_at: iso(398),
      },
    ],
    "sess-payments-rollback": [
      {
        id: "m1",
        role: "user",
        content: "Draft a rollback for the payments worker change.",
        persona: null,
        metadata: null,
        created_at: iso(870),
      },
      {
        id: "m2",
        role: "assistant",
        content:
          "Draft prepared: roll payments-worker back to revision 1843 at 25% canary, hold for one observation window, then continue. No mutation is applied automatically; the draft waits for approval in Guardian.",
        persona: "steve",
        metadata: null,
        created_at: iso(868),
      },
    ],
    "sess-audit-export": [
      {
        id: "m1",
        role: "user",
        content: "Is the audit ledger export complete for checkout?",
        persona: null,
        metadata: null,
        created_at: iso(1430),
      },
      {
        id: "m2",
        role: "assistant",
        content:
          "The last export covers the full checkout window with no gaps. 42 events are present, hash-chained, and the newest event matches the current head.",
        persona: "steve",
        metadata: null,
        created_at: iso(1428),
      },
    ],
  };

  const assignments = [
    { partition: "checkout", enabled: true, source: "auto", discovered_at: iso(6000), last_seen_at: iso(2) },
    { partition: "catalog", enabled: true, source: "auto", discovered_at: iso(6000), last_seen_at: iso(2) },
    { partition: "payments", enabled: true, source: "manual", discovered_at: iso(6000), last_seen_at: iso(2) },
    { partition: "edge", enabled: true, source: "auto", discovered_at: iso(6000), last_seen_at: iso(2) },
  ];

  const incidents = [
    {
      id: "inc-checkout-p95",
      partition: "checkout",
      correlation_key: "checkout:latency:p95",
      title: "checkout-api p95 latency burn",
      status: "investigating",
      severity: "critical",
      started_at: iso(34),
      updated_at: iso(3),
      closed_at: null,
      last_investigated_at: iso(3),
      root_cause_partition: "payments",
      root_cause_service: "payments-worker",
      confidence: 0.82,
      summary:
        "checkout-api p95 rose from 210 ms to 512 ms after revision 1842 of payments-worker. Error rate stayed flat, so the impact is latency rather than availability.",
      handoff_status: "not_handed_off",
      escalation_status: "not_required",
      escalation_target: null,
      escalation_reason: null,
      recommended_action: "guarded rollback",
      recommendation_target: "payments-worker@1843",
      investigation_error: null,
      rationale:
        "The only change in the correlation window is revision 1842. Upstream health, connection counts, and error rate are all stable, which rules out a dependency outage.",
      falsification:
        "If p95 stays elevated after rolling payments-worker back to 1843, the change correlation is wrong and the next candidate is the database connection pool.",
      alert_count: 2,
      causal_chain: [
        { stage: "change", timestamp: iso(38), partition: "payments", service: "payments-worker", summary: "Revision 1842 applied" },
        { stage: "root_cause", timestamp: iso(36), partition: "payments", service: "payments-worker", summary: "Connection pool contention" },
        { stage: "propagation", timestamp: iso(34), partition: "checkout", service: "checkout-api", summary: "Upstream latency propagates" },
        { stage: "symptom", timestamp: iso(30), partition: "checkout", service: "checkout-api", summary: "p95 crosses 480 ms threshold" },
      ],
      evidence_ids: ["ev-checkout-trace", "ev-payments-revision", "ev-lb-upstreams"],
      deep_links: [
        { label: "Doctor trace", url: "#", service: "checkout-api" },
        { label: "Guardian revision", url: "#", service: "payments-worker" },
      ],
      related_incident_ids: ["inc-edge-upstream"],
      change_correlations: [
        {
          intent: "payments-worker",
          revision: "1842",
          applied_at: iso(38),
          minutes_before_onset: 4,
          assets: ["payments-worker"],
          health_status: "attention",
          summary: "Revision 1842 applied four minutes before onset",
        },
      ],
      slo_impacts: [
        {
          slo_id: "checkout-p95",
          name: "checkout p95 latency",
          service: "checkout-api",
          status: "burning",
          objective: 99.9,
          current_sli: 99.1,
          budget_remaining: 0.34,
          fast_burn: 1.8,
        },
      ],
      golden_signals: [
        { signal: "latency", status: "burning", summary: "p95 512 ms vs 480 ms threshold" },
        { signal: "errors", status: "healthy", summary: "0.02% error rate" },
        { signal: "traffic", status: "healthy", summary: "Requests steady" },
        { signal: "saturation", status: "attention", summary: "Connections 8.4k of 10k" },
      ],
    },
    {
      id: "inc-edge-upstream",
      partition: "edge",
      correlation_key: "edge:upstream:443",
      title: "Edge route 443 has no healthy upstream",
      status: "escalated",
      severity: "warning",
      started_at: iso(52),
      updated_at: iso(9),
      closed_at: null,
      last_investigated_at: iso(9),
      root_cause_partition: "edge",
      root_cause_service: "prometheus",
      confidence: 0.61,
      summary:
        "The prometheus backend on route 443 has failed two consecutive readiness probes. One backend remains active, so the route is degraded rather than down.",
      handoff_status: "not_handed_off",
      escalation_status: "recommended",
      escalation_target: "platform-oncall",
      escalation_reason: "Readiness probes keep failing after the node was drained.",
      recommended_action: "inspect node readiness",
      recommendation_target: "edge/prometheus",
      investigation_error: null,
      rationale: "Both dial attempts time out at the same address, while the rest of the fleet is healthy.",
      falsification: "If a manual dial succeeds from another node, the probe path itself is at fault.",
      alert_count: 1,
      causal_chain: [
        { stage: "root_cause", timestamp: iso(52), partition: "edge", service: "prometheus", summary: "Backend stops answering dials" },
        { stage: "symptom", timestamp: iso(50), partition: "edge", service: "route:443", summary: "Consecutive failures reach 2" },
      ],
      evidence_ids: ["ev-lb-health", "ev-node-events"],
      deep_links: [{ label: "LB-Edge route", url: "#", service: "prometheus" }],
      related_incident_ids: ["inc-checkout-p95"],
      change_correlations: [],
      slo_impacts: [],
      golden_signals: [{ signal: "availability", status: "attention", summary: "1 of 2 backends healthy" }],
    },
  ];

  const activity = [
    {
      id: "evt-1",
      incident_id: "inc-checkout-p95",
      seq: 4,
      ts: iso(3),
      type: "incident.correlated",
      actor: "nightwatch",
      summary: "Linked checkout latency to payments revision 1842",
      payload: {},
      evidence_ids: ["ev-checkout-trace", "ev-payments-revision"],
      prev_hash: "0".repeat(12),
      hash: "a1b2c3d4e5f6",
      incident_partition: "checkout",
      incident_title: "checkout-api p95 latency burn",
      incident_status: "investigating",
    },
    {
      id: "evt-2",
      incident_id: "inc-edge-upstream",
      seq: 3,
      ts: iso(9),
      type: "incident.escalated",
      actor: "nightwatch",
      summary: "Recommended platform-oncall for repeated probe failures",
      payload: {},
      evidence_ids: ["ev-lb-health"],
      prev_hash: "1".repeat(12),
      hash: "b2c3d4e5f6a1",
      incident_partition: "edge",
      incident_title: "Edge route 443 has no healthy upstream",
      incident_status: "escalated",
    },
    {
      id: "evt-3",
      incident_id: "inc-checkout-p95",
      seq: 2,
      ts: iso(18),
      type: "incident.opened",
      actor: "nightwatch",
      summary: "Opened incident from CheckoutLatencyP95 alert",
      payload: {},
      evidence_ids: [],
      prev_hash: "2".repeat(12),
      hash: "c3d4e5f6a1b2",
      incident_partition: "checkout",
      incident_title: "checkout-api p95 latency burn",
      incident_status: "open",
    },
  ];

  function incidentDetail(incident) {
    const isCheckout = incident.id === "inc-checkout-p95";
    return {
      ...incident,
      alerts: [
        {
          incident_id: incident.id,
          fingerprint: `fp-${incident.id}`,
          alertname: isCheckout ? "CheckoutLatencyP95" : "EdgeUpstreamDown",
          status: "firing",
          severity: incident.severity,
          labels: { partition: incident.partition, service: isCheckout ? "checkout-api" : "prometheus" },
          annotations: { summary: incident.title },
          starts_at: incident.started_at,
          ends_at: null,
        },
      ],
      events: activity.filter((event) => event.incident_id === incident.id),
      evidence: [
        {
          id: isCheckout ? "ev-checkout-trace" : "ev-lb-health",
          incident_id: incident.id,
          kind: isCheckout ? "trace" : "topology_probe",
          query: isCheckout ? "p95(checkout-api) by 5m" : "dial(10.42.6.7:9090)",
          from_ts: incident.started_at,
          to_ts: incident.updated_at,
          result_summary: isCheckout ? "p95 512 ms, baseline 210 ms" : "2 consecutive dial timeouts",
          result_hash: "sha256:demo",
          source: isCheckout ? "doctor" : "lb-edge",
          metadata: {},
          created_at: incident.updated_at,
        },
      ],
      findings: [
        {
          id: `find-${incident.id}`,
          incident_id: incident.id,
          candidate_partition: incident.root_cause_partition,
          candidate_service: incident.root_cause_service,
          score: 0.82,
          confidence: incident.confidence,
          rationale: incident.rationale,
          handoff_status: "not_handed_off",
          created_at: incident.updated_at,
        },
      ],
      improvements: [],
    };
  }

  const overview = {
    available: true,
    mode: "shadow",
    enabled: true,
    assignments: 4,
    open_incidents: 2,
    investigating: 1,
    handed_off: 0,
    escalated: 1,
    resolved: 7,
    last_poll_at: iso(0.5),
    last_error: "",
  };

  const guardianOverview = {
    generatedAt: iso(1),
    summary: {
      partitions: 4,
      intents: 17,
      assets: 124,
      healthyAssets: 118,
      attentionAssets: 5,
      failingAssets: 1,
      healthyIntents: 15,
      driftedIntents: 2,
      failedIntents: 0,
      servicesHealthy: 9,
      servicesAttention: 2,
    },
    partitions: [
      {
        name: "checkout",
        status: "healthy",
        displayStatus: "Healthy",
        health: "healthy",
        intentCount: 4,
        assetCount: 42,
        healthyAssets: 40,
        attentionAssets: 2,
        failingAssets: 0,
        healthyIntents: 4,
        driftedIntents: 0,
        failedIntents: 0,
        lastReconciledAt: iso(2),
      },
      {
        name: "catalog",
        status: "healthy",
        displayStatus: "Healthy",
        health: "healthy",
        intentCount: 4,
        assetCount: 31,
        healthyAssets: 31,
        attentionAssets: 0,
        failingAssets: 0,
        healthyIntents: 4,
        driftedIntents: 0,
        failedIntents: 0,
        lastReconciledAt: iso(3),
      },
      {
        name: "payments",
        status: "attention",
        displayStatus: "Attention",
        health: "attention",
        intentCount: 5,
        assetCount: 33,
        healthyAssets: 30,
        attentionAssets: 3,
        failingAssets: 0,
        healthyIntents: 4,
        driftedIntents: 1,
        failedIntents: 0,
        lastReconciledAt: iso(1),
      },
      {
        name: "edge",
        status: "degraded",
        displayStatus: "Degraded",
        health: "critical",
        intentCount: 4,
        assetCount: 18,
        healthyAssets: 17,
        attentionAssets: 0,
        failingAssets: 1,
        healthyIntents: 3,
        driftedIntents: 1,
        failedIntents: 0,
        lastReconciledAt: iso(1),
      },
    ],
  };

  const agentStatus = {
    personas: [
      {
        id: "otto",
        name: "Outage Otto",
        role: "SRE Assistant",
        summary: "Keeps the infrastructure alive",
        avatar: "otto",
        accent: "blue",
        engine: { id: "local", label: "Local model", available: true, detail: "llama.cpp" },
      },
      {
        id: "steve",
        name: "Software Steve",
        role: "Software Engineer",
        summary: "Ships the code",
        avatar: "steve",
        accent: "purple",
        engine: { id: "local", label: "Local model", available: true, detail: "llama.cpp" },
      },
    ],
    workspace: {
      mount: "/workspace",
      overlay: "/workspace/.overlay",
      router: "monofs://strata",
      mounted: true,
      socket: true,
      writable: true,
    },
    auto_switch_enabled: true,
    auto_push_enabled: true,
    agent_flow_enabled: true,
    public_urls: { doctor: "/demo/doctor/", guardian: "/demo/guardian/" },
    agents: [
      { id: "local", name: "Local", description: "Local model", available: true, default: true },
      { id: "opencode", name: "OpenCode", description: "Remote coding agent", available: true, default: false },
    ],
    active: "local",
  };

  const settings = {
    system_prompt: "You are Outage Otto, an SRE assistant.",
    llm_mode: "local",
    llm_mode_effective: "local",
    llm_profile: "default",
    llm_base_url: "http://localhost:8080",
    llm_model: "demo-model",
    llm_api_key: "",
    llm_api_key_set: false,
    llm_api_key_masked: "",
    llm_grammar_enabled: true,
    llm_tool_grammar: "",
    llm_request_extra: "",
    llm_hybrid_enabled: false,
    llm_hybrid_after_rounds: 3,
    llm_max_tool_rounds: 8,
    llm_fallback_base_url: "https://api.deepseek.com",
    llm_fallback_model: "deepseek-chat",
    llm_fallback_api_key: "",
    llm_fallback_api_key_set: false,
    llm_fallback_api_key_masked: "",
    llm_fallback_provider: "deepseek",
    llm_providers_configured: true,
    gemini_api_key: "",
    gemini_api_key_set: false,
    gemini_api_key_masked: "",
    gemini_image_model: "gemini-2.5-flash-image",
    gemini_image_aspect_ratio: "1:1",
    gemini_image_count: 1,
    opencode_api_key: "",
    opencode_api_key_set: false,
    opencode_api_key_masked: "",
    opencode_server_url: "",
    opencode_model: "",
    opencode_provider_id: "",
    opencode_system_prompt: "",
    steve_engine: "local",
    steve_llm_base_url: "http://localhost:8080",
    steve_llm_model: "demo-model",
    steve_llm_api_key: "",
    steve_llm_api_key_set: false,
    steve_llm_api_key_masked: "",
    steve_system_prompt: "You are Software Steve.",
    steve_harness_enabled: true,
    steve_max_rounds: 8,
    steve_interlock_enabled: true,
    steve_verify_exec_enabled: true,
    auto_switch_enabled: true,
    auto_push_enabled: true,
    agent_flow_enabled: true,
    monofs_router: "monofs://strata",
    monofs_mount: "/workspace",
    monofs_overlay: "/workspace/.overlay",
    agent_oidc_issuer: "",
    agent_oidc_token_url: "",
    agent_oidc_authorization_url: "",
    agent_oidc_device_authorization_url: "",
    agent_oidc_redirect_url: "",
    agent_oidc_client_id: "",
    agent_oidc_client_secret: "",
    agent_oidc_client_secret_set: false,
    agent_oidc_client_secret_masked: "",
    agent_oidc_audience: "",
    agent_oidc_scope: "",
    agent_oidc_token: "",
    agent_oidc_token_set: false,
    agent_oidc_token_masked: "",
    agent_oidc_public_base_url: "",
    workspace: agentStatus.workspace,
  };

  const models = {
    mode: "local",
    default_profile: "default",
    local: {
      provider: "local",
      base_url: "http://localhost:8080",
      current_model: "demo-model",
      profile: "default",
      models: [{ id: "demo-model", name: "Demo model" }],
      presets: [],
      grammar_enabled: true,
    },
    profiles: [{ id: "default", available: true, label: "Default", base_url: "http://localhost:8080", model: "demo-model" }],
    opencode: { models: [], providers: [] },
  };

  const harness = {
    harness: {
      version: "seed-v1",
      parent_version: "",
      created_at: iso(5000),
      evolved_with_model: "demo-model",
      evolved_on_domain: "sre",
      max_rounds: 8,
      head_chars: 4000,
      tail_chars: 2000,
      budget_reminder_ratio: 0.8,
      enable_quote_repair: true,
      enable_placeholder_guard: true,
      interlock_enabled: true,
      max_gate_rejections: 2,
      require_evidence_before_complete: true,
      require_read_before_edit: true,
      require_verify_after_edit: true,
      require_diff_before_complete: true,
      enable_contract_quality_notice: true,
      prompt_clauses: [],
      contract_checklist: [],
    },
    sim: {
      problem_count: 0,
      attempt_count: 0,
      accepted_count: 0,
      carried_from: null,
      aliases: {},
      problems: [],
    },
    runtime_telemetry: {
      turns_total: 0,
      quote_repairs_succeeded: 0,
      gate_rejections_by_kind: {},
      verify_runs: 0,
      verify_failures_caught: 0,
      by_model: {},
    },
  };

  const json = (value, status = 200) =>
    new Response(JSON.stringify(value), {
      status,
      headers: { "Content-Type": "application/json" },
    });

  function findSession(id) {
    return sessions.find((session) => session.id === id);
  }

  function handleApi(path, method, body) {
    if (path === "/api/health") return json({ status: "ok", llm: "demo", version: "demo" });
    if (path === "/api/agent") {
      return json({ name: "Outage Otto", system_prompt: settings.system_prompt, model: settings.llm_model });
    }
    if (path === "/api/auth/status") {
      return json({
        configured: true,
        authenticated: true,
        authenticated_as_user: true,
        source: "oidc",
        subject: "demo@strata.local",
        expires_at: null,
        error: "",
        device_flow_available: true,
        browser_login_available: true,
        token_url: "",
        issuer: "",
        public_base_url: "",
      });
    }
    if (path === "/api/auth/logout") return json({ status: "ok" });

    if (path === "/api/sessions" && method === "GET") return json(sessions);
    if (path === "/api/sessions" && method === "POST") {
      const session = {
        id: `sess-demo-${Date.now()}`,
        title: "New chat",
        active_persona: "auto",
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };
      sessions.unshift(session);
      sessionMessages[session.id] = [];
      return json({ id: session.id, title: session.title });
    }
    const sessionMatch = path.match(/^\/api\/sessions\/([^/]+)$/);
    if (sessionMatch) {
      const id = decodeURIComponent(sessionMatch[1]);
      const session = findSession(id);
      if (!session) return json({ detail: "Session not found" }, 404);
      if (method === "DELETE") {
        const index = sessions.findIndex((item) => item.id === id);
        if (index >= 0) sessions.splice(index, 1);
        return json({ ok: true });
      }
      if (method === "PATCH") {
        const title = body && typeof body.title === "string" ? body.title : session.title;
        session.title = title;
        session.updated_at = new Date().toISOString();
        return json({ id: session.id, title: session.title });
      }
      return json({
        id: session.id,
        title: session.title,
        active_persona: session.active_persona,
        messages: sessionMessages[id] || [],
      });
    }

    if (path === "/api/settings" && method === "GET") return json(settings);
    if (path === "/api/settings" && method === "PUT") {
      Object.assign(settings, body || {});
      return json(settings);
    }

    if (path === "/api/agent/models") return json(models);
    if (path === "/api/agent/status") return json(agentStatus);
    if (path === "/api/guardian/overview") return json(guardianOverview);
    if (path === "/api/agent/steve/harness") return json(harness);
    if (path === "/api/agent/steve/harness/reset") return json({ ok: true, harness: harness.harness, sim: harness.sim });
    if (path === "/api/agent/proposal") return json({ session_id: "sess-payments-rollback", status: "drafted" });

    if (path === "/api/nightwatch/overview") return json(overview);
    if (path === "/api/nightwatch/assignments") return json({ available: true, assignments });
    if (path === "/api/nightwatch/incidents") return json({ available: true, incidents });
    if (path === "/api/nightwatch/activity") return json({ available: true, activity });
    if (path === "/api/nightwatch/brief") {
      return json({
        available: true,
        generated_at: iso(1),
        since: iso(480),
        counts: {
          incidents: 2,
          resolved: 7,
          handed_off: 0,
          escalated: 1,
          failed: 0,
          recommendations: 2,
        },
        partitions: [
          { partition: "checkout", open: 1, resolved: 4, handed_off: 0 },
          { partition: "edge", open: 1, resolved: 3, handed_off: 0 },
        ],
        incidents,
        notable_events: activity.slice(0, 2),
      });
    }
    const incidentMatch = path.match(/^\/api\/nightwatch\/incidents\/([^/]+)(\/reinvestigate|\/chat)?$/);
    if (incidentMatch) {
      const id = decodeURIComponent(incidentMatch[1]);
      const incident = incidents.find((item) => item.id === id);
      if (!incident) return json({ detail: "Incident not found" }, 404);
      if (incidentMatch[2] === "/chat") {
        return json({
          session_id: "sess-checkout-p95",
          title: incident.title,
          prompt: `Investigate ${incident.title} in ${incident.partition}.`,
        });
      }
      return json(incidentDetail(incident));
    }

    return json({ detail: "Not found" }, 404);
  }

  window.fetch = async (input, init) => {
    const url = typeof input === "string" ? input : input.url;
    const parsed = new URL(url, window.location.origin);
    if (!parsed.pathname.startsWith("/api/")) return realFetch(input, init);
    const method = (init?.method || "GET").toUpperCase();
    let body = null;
    if (init?.body && typeof init.body === "string") {
      try {
        body = JSON.parse(init.body);
      } catch {
        body = null;
      }
    }
    return handleApi(parsed.pathname, method, body);
  };

  class DemoWebSocket {
    static CONNECTING = 0;
    static OPEN = 1;
    static CLOSING = 2;
    static CLOSED = 3;

    constructor(url) {
      this.url = url;
      this.readyState = DemoWebSocket.CONNECTING;
      this.onopen = null;
      this.onmessage = null;
      this.onclose = null;
      this.onerror = null;
      window.setTimeout(() => {
        if (this.readyState !== DemoWebSocket.CONNECTING) return;
        this.readyState = DemoWebSocket.OPEN;
        if (typeof this.onopen === "function") this.onopen();
      }, 20);
    }

    send(raw) {
      if (this.readyState !== DemoWebSocket.OPEN) return;
      let message = null;
      try {
        message = JSON.parse(raw);
      } catch {
        return;
      }
      if (!message || message.type === "ping") return;
      if (message.type === "message") {
        const text =
          "This demo answers locally. In the real Agent, this turn is grounded in Doctor traces, logs, metrics, Guardian state, and the current view.";
        window.setTimeout(() => {
          this.emit({ type: "persona", persona: "otto", name: "Outage Otto", role: "SRE Assistant", avatar: "otto", accent: "blue", engine: "local", engine_label: "Local model" });
        }, 120);
        text.split(" ").forEach((word, index) => {
          window.setTimeout(() => this.emit({ type: "token", data: (index ? " " : "") + word }), 180 + index * 32);
        });
        window.setTimeout(() => this.emit({ type: "done" }), 240 + text.split(" ").length * 32);
      }
      if (message.type === "approval") return;
    }

    emit(payload) {
      if (typeof this.onmessage === "function") {
        this.onmessage({ data: JSON.stringify(payload) });
      }
    }

    close() {
      this.readyState = DemoWebSocket.CLOSED;
      if (typeof this.onclose === "function") this.onclose();
    }

    addEventListener() {}
    removeEventListener() {}
  }

  window.WebSocket = DemoWebSocket;

  // Open the demo on the Nightwatch view. This happens before the React bundle
  // mounts, so BrowserRouter reads the sub-path on its first render.
  if (window.location.pathname === "/demo/agent/" || window.location.pathname === "/demo/agent/index.html") {
    window.history.replaceState(null, "", "/demo/agent/nightwatch");
  }
})();
