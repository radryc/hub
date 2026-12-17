/* Doctor demo mock API — all data is local, no network requests leave the page. */
(() => {
  "use strict";

  const realFetch = window.fetch.bind(window);
  const now = Date.now();
  const iso = (minutesAgo) => new Date(now - minutesAgo * 60_000).toISOString();
  const isoSecondsAgo = (secondsAgo) => new Date(now - secondsAgo * 1000).toISOString();

  window.STRATA_AGENT_URL = "/demo/agent-embed";

  const partitions = [
    {
      name: "checkout",
      labels: { team: "payments", region: "eu-west-1", runtime: "aws" },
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
      servicesHealthy: 5,
      servicesAttention: 1,
      lastReconciledAt: iso(2),
    },
    {
      name: "catalog",
      labels: { team: "commerce", region: "eu-west-1", runtime: "aws" },
      status: "healthy",
      displayStatus: "Healthy",
      health: "healthy",
      intentCount: 3,
      assetCount: 34,
      healthyAssets: 34,
      attentionAssets: 0,
      failingAssets: 0,
      healthyIntents: 3,
      driftedIntents: 0,
      failedIntents: 0,
      servicesHealthy: 4,
      servicesAttention: 0,
      lastReconciledAt: iso(3),
    },
    {
      name: "payments",
      labels: { team: "payments", region: "europe-west1", runtime: "gcp" },
      status: "attention",
      displayStatus: "Attention",
      health: "attention",
      intentCount: 3,
      assetCount: 26,
      healthyAssets: 23,
      attentionAssets: 3,
      failingAssets: 0,
      healthyIntents: 2,
      driftedIntents: 1,
      failedIntents: 0,
      servicesHealthy: 3,
      servicesAttention: 1,
      lastReconciledAt: iso(6),
    },
    {
      name: "edge",
      labels: { team: "platform", region: "global", runtime: "kubernetes" },
      status: "failing",
      displayStatus: "Failing",
      health: "failing",
      intentCount: 2,
      assetCount: 22,
      healthyAssets: 18,
      attentionAssets: 3,
      failingAssets: 1,
      healthyIntents: 1,
      driftedIntents: 1,
      failedIntents: 0,
      servicesHealthy: 1,
      servicesAttention: 1,
      lastReconciledAt: iso(1),
    },
  ];

  const summary = {
    partitions: 4,
    intents: 12,
    assets: 124,
    healthyAssets: 115,
    attentionAssets: 8,
    failingAssets: 1,
    healthyIntents: 10,
    driftedIntents: 2,
    failedIntents: 0,
    servicesHealthy: 13,
    servicesAttention: 3,
  };

  const alerts = [
    {
      id: "alert-checkout-latency",
      fingerprint: "chk-latency-7f3a",
      source: "sentinel",
      tenant: "default",
      partition: "checkout",
      status: "firing",
      severity: "warning",
      labels: {
        alertname: "CheckoutLatencyP95",
        service: "checkout-api",
        partition: "checkout",
        severity: "warning",
        slo: "checkout-latency",
      },
      annotations: {
        summary: "checkout-api p95 latency is burning the 99.9% SLO at 1.8x",
        description: "p95 has been above 480 ms for 18 minutes. The checkout-api intent is serving the current revision without errors.",
        runbook_url: "https://github.com/radryc/strata",
      },
      startsAt: iso(18),
      endsAt: null,
      value: "1.8x",
      delivery: "sentinel",
      createdAt: iso(18),
      updatedAt: iso(1),
      acked: false,
    },
    {
      id: "alert-edge-upstream",
      fingerprint: "edge-upstream-2b91",
      source: "sentinel",
      tenant: "default",
      partition: "edge",
      status: "firing",
      severity: "critical",
      labels: {
        alertname: "EdgeUpstreamDown",
        service: "edge-lb",
        partition: "edge",
        severity: "critical",
        upstream: "checkout-api",
      },
      annotations: {
        summary: "Edge route 443/checkout-api has no healthy upstream",
        description: "LB-Edge marked the checkout-api upstream unhealthy after three failed probes. Traffic is being served by the fallback pool.",
        runbook_url: "https://github.com/radryc/strata",
      },
      startsAt: iso(7),
      endsAt: null,
      value: "1",
      delivery: "sentinel",
      createdAt: iso(7),
      updatedAt: iso(0),
      acked: false,
    },
    {
      id: "alert-payments-drift",
      fingerprint: "pay-drift-a43c",
      source: "sentinel",
      tenant: "default",
      partition: "payments",
      status: "firing",
      severity: "warning",
      labels: {
        alertname: "IntentDrifted",
        service: "payments-worker",
        partition: "payments",
        severity: "warning",
        intent: "payments-worker",
      },
      annotations: {
        summary: "payments-worker drifted from its desired state",
        description: "Observed container image differs from the applied revision. Guardian will reconcile on the next interval.",
      },
      startsAt: iso(26),
      endsAt: null,
      value: "1",
      delivery: "sentinel",
      createdAt: iso(26),
      updatedAt: iso(4),
      acked: false,
    },
  ];

  const traceServices = ["checkout-api", "catalog-api", "payments-worker", "edge-lb", "monofs-router"];
  const serviceMeta = {
    "checkout-api": { partition: "checkout", intent: "checkout" },
    "catalog-api": { partition: "catalog", intent: "catalog" },
    "payments-worker": { partition: "payments", intent: "payments" },
    "edge-lb": { partition: "edge", intent: "edge" },
    "monofs-router": { partition: "platform", intent: "platform" },
    "guardian": { partition: "platform", intent: "platform" },
    "doctor-ingest": { partition: "platform", intent: "platform" },
  };
  const traceNames = [
    "POST /v1/checkout",
    "GET /v1/catalog/{id}",
    "charge.card",
    "proxy/tcp",
    "resolve/blob",
    "GET /healthz",
    "POST /v1/cart",
    "publish.order",
    "LOOKUP route",
    "open/cas",
  ];
  const traces = Array.from({ length: 14 }, (_, i) => {
    const service = traceServices[i % traceServices.length];
    const meta = serviceMeta[service] || { partition: "platform", intent: "platform" };
    const duration = [182, 241, 96, 38, 12, 7, 318, 64, 4, 21, 143, 88, 57, 29][i];
    const start = isoSecondsAgo(30 + i * 47);
    return {
      trace_id: `4bf92f3577b34da6a3ce929d0e0e${(i + 100).toString(16)}`,
      service,
      partition: meta.partition,
      intent: meta.intent,
      asset: service,
      span_count: [14, 9, 7, 4, 3, 2, 12, 6, 3, 2, 8, 5, 4, 3][i],
      min_time: start,
      max_time: new Date(new Date(start).getTime() + duration).toISOString(),
      duration_ms: duration,
    };
  });

  const spanPlan = [
    ["POST /v1/checkout", "server", "checkout-api", 0, 182, ""],
    ["auth.verify", "internal", "checkout-api", 2, 18, "checkout-api"],
    ["cart.load", "client", "checkout-api", 20, 46, "checkout-api"],
    ["catalog.resolve", "client", "catalog-api", 68, 54, "checkout-api"],
    ["payments.authorize", "client", "payments-worker", 122, 43, "checkout-api"],
    ["orders.persist", "client", "monofs-router", 165, 13, "checkout-api"],
  ];

  const traceSpans = spanPlan.map(([name, kind, service, offset, duration, parent], i) => {
    const start = new Date(now - 42_000 + offset).toISOString();
    return {
      tenant: "default",
      trace_id: traces[0].trace_id,
      span_id: `00f067aa0ba902b${i}`,
      parent_span_id: parent ? "00f067aa0ba902b0" : undefined,
      name,
      kind,
      service,
      partition: "checkout",
      intent: "checkout",
      asset: service,
      start_time: start,
      end_time: new Date(new Date(start).getTime() + duration).toISOString(),
      status_code: i === 4 ? "ERROR" : "OK",
      status_message: i === 4 ? "upstream timeout after 43ms" : undefined,
      duration_ms: String(duration),
      resource_attributes: { "service.name": service, "deployment.environment": "prod" },
      attributes: { "http.method": "POST", "http.route": "/v1/checkout" },
    };
  });

  const logBodies = [
    ["INFO", 9, "checkout-api", "checkout request completed status=200 dur_ms=182"],
    ["WARN", 13, "checkout-api", "p95 latency budget consumed: 1.8x over 5m window"],
    ["INFO", 9, "catalog-api", "catalog lookup cache=hit key=sku_8f21"],
    ["ERROR", 17, "edge-lb", "upstream checkout-api marked unhealthy after 3 failed probes"],
    ["INFO", 9, "guardian", "reconcile partition=edge revision=1842 status=healthy"],
    ["DEBUG", 5, "monofs-router", "cas read blob=sha256:4f2a range=0-65535"],
    ["INFO", 9, "payments-worker", "charge authorized provider=stripe amount=42.00"],
    ["WARN", 13, "payments-worker", "image drift detected desired=1.14.2 observed=1.13.9"],
    ["INFO", 9, "doctor-ingest", "ingested 43812 records/s from 14 targets"],
    ["INFO", 9, "checkout-api", "trace exported service=checkout-api spans=14"],
  ];
  const logs = Array.from({ length: 48 }, (_, i) => {
    const [severity, severityNumber, service, body] = logBodies[i % logBodies.length];
    const meta = serviceMeta[service] || { partition: "platform", intent: "platform" };
    return {
      tenant: "default",
      service,
      partition: meta.partition,
      intent: meta.intent,
      asset: service,
      timestamp: isoSecondsAgo(8 + i * 11),
      severity_number: severityNumber,
      severity_text: severity,
      body,
      trace_id: traces[i % traces.length].trace_id,
      span_id: `00f067aa0ba90${i}`,
      resource_attributes: { "service.name": service, "deployment.environment": "prod" },
      attributes: { "log.source": "otel" },
    };
  });

  const slos = [
    {
      slo: {
        version: 1,
        id: "checkout-availability",
        tenant: "default",
        partition: "checkout",
        name: "Checkout availability",
        description: "Successful checkout requests across the public API.",
        service: "checkout-api",
        labels: { tier: "critical" },
        objective: 99.9,
        window: "28d",
        enabled: true,
        sli: { kind: "http_errors", service: "checkout-api", filters: { route: "/v1/checkout" } },
        burn: {
          fast: { window: "5m", threshold: 14.4, severity: "critical" },
          slow: { window: "1h", threshold: 6, severity: "warning" },
        },
        notify: ["platform-oncall"],
      },
      status: {
        id: "checkout-availability",
        tenant: "default",
        partition: "checkout",
        evaluatedAt: iso(0),
        sli: 0.99942,
        objective: 99.9,
        budgetRemaining: 0.68,
        burnFast: 1.2,
        burnSlow: 1.1,
        state: "healthy",
        fastThreshold: 14.4,
        slowThreshold: 6,
      },
      expressions: { good: "sum(rate(http_requests_total{route=\"/v1/checkout\",code!~\"5..\"}[5m]))", valid: "sum(rate(http_requests_total{route=\"/v1/checkout\"}[5m]))" },
    },
    {
      slo: {
        version: 1,
        id: "checkout-latency",
        tenant: "default",
        partition: "checkout",
        name: "Checkout p95 latency",
        description: "Share of checkout requests served under 480 ms.",
        service: "checkout-api",
        labels: { tier: "critical" },
        objective: 99,
        window: "28d",
        enabled: true,
        sli: { kind: "http_latency", service: "checkout-api", threshold: "480ms" },
      },
      status: {
        id: "checkout-latency",
        tenant: "default",
        partition: "checkout",
        evaluatedAt: iso(0),
        sli: 0.9881,
        objective: 99,
        budgetRemaining: 0.31,
        burnFast: 1.8,
        burnSlow: 1.4,
        state: "slow_burn",
        fastThreshold: 14.4,
        slowThreshold: 6,
      },
    },
    {
      slo: {
        version: 1,
        id: "catalog-availability",
        tenant: "default",
        partition: "catalog",
        name: "Catalog availability",
        description: "Catalog reads served without a 5xx response.",
        service: "catalog-api",
        objective: 99.95,
        window: "28d",
        enabled: true,
        sli: { kind: "http_errors", service: "catalog-api" },
      },
      status: {
        id: "catalog-availability",
        tenant: "default",
        partition: "catalog",
        evaluatedAt: iso(0),
        sli: 0.99981,
        objective: 99.95,
        budgetRemaining: 0.92,
        burnFast: 0.4,
        burnSlow: 0.5,
        state: "healthy",
      },
    },
    {
      slo: {
        version: 1,
        id: "edge-route-health",
        tenant: "default",
        partition: "edge",
        name: "Edge route health",
        description: "Percentage of L4 routes with a healthy upstream.",
        service: "edge-lb",
        objective: 99.99,
        window: "7d",
        enabled: true,
        sli: { kind: "probe_availability", service: "edge-lb", probe: "tcp-connect" },
      },
      status: {
        id: "edge-route-health",
        tenant: "default",
        partition: "edge",
        evaluatedAt: iso(0),
        sli: 0.9713,
        objective: 99.99,
        budgetRemaining: 0.02,
        burnFast: 10.9,
        burnSlow: 4.1,
        state: "fast_burn",
      },
    },
  ];

  const apmServices = [
    {
      name: "checkout-api",
      full_name: "checkout-api",
      alias: "checkout",
      kind: "runtime",
      runtime: true,
      partition: "checkout",
      intent: "checkout-api",
      asset: "checkout-api",
      cluster: "eu-west-1",
      pusher: "aws-pusher",
      last_seen: iso(0.2),
      has_metrics: true,
      has_traces: true,
      has_logs: true,
      trace_count: 4210,
      log_count: 2841,
      error_rate: 0.0007,
      metric_names: ["http_server_request_duration_count", "http_requests_total", "process_cpu_seconds_total"],
      suggested_dashboards: ["APM overview", "Checkout SLOs"],
      rps: 142.4,
      latency_p95_ms: 182,
      latency_p99_ms: 318,
    },
    {
      name: "catalog-api",
      full_name: "catalog-api",
      alias: "catalog",
      kind: "runtime",
      runtime: true,
      partition: "catalog",
      intent: "catalog-api",
      asset: "catalog-api",
      cluster: "eu-west-1",
      pusher: "aws-pusher",
      last_seen: iso(0.3),
      has_metrics: true,
      has_traces: true,
      has_logs: true,
      trace_count: 3104,
      log_count: 1920,
      error_rate: 0.0002,
      metric_names: ["http_server_request_duration_count", "http_requests_total"],
      suggested_dashboards: ["APM overview"],
      rps: 98.1,
      latency_p95_ms: 64,
      latency_p99_ms: 121,
    },
    {
      name: "payments-api",
      full_name: "payments-api",
      alias: "payments",
      kind: "runtime",
      runtime: true,
      partition: "payments",
      intent: "payments-api",
      asset: "payments-api",
      cluster: "europe-west1",
      pusher: "gcp-pusher",
      last_seen: iso(0.4),
      has_metrics: true,
      has_traces: true,
      has_logs: true,
      trace_count: 1842,
      log_count: 884,
      error_rate: 0.0021,
      metric_names: ["http_server_request_duration_count", "http_requests_total"],
      suggested_dashboards: ["Payments SLOs"],
      rps: 42.7,
      latency_p95_ms: 240,
      latency_p99_ms: 412,
    },
    {
      name: "payments-worker",
      full_name: "payments-worker",
      alias: "settlement",
      kind: "runtime",
      runtime: true,
      partition: "payments",
      intent: "payments-worker",
      asset: "payments-worker",
      cluster: "europe-west1",
      pusher: "gcp-pusher",
      last_seen: iso(0.5),
      has_metrics: true,
      has_traces: true,
      has_logs: true,
      trace_count: 912,
      log_count: 1402,
      error_rate: 0.012,
      metric_names: ["process_cpu_seconds_total", "payments_settlement_total"],
      suggested_dashboards: ["Payments SLOs"],
      rps: 12.4,
      latency_p95_ms: 380,
      latency_p99_ms: 610,
    },
    {
      name: "edge-lb",
      full_name: "edge-lb",
      alias: "edge",
      kind: "runtime",
      runtime: true,
      partition: "edge",
      intent: "edge-lb",
      asset: "edge-lb",
      cluster: "global",
      pusher: "aws-pusher",
      last_seen: iso(0.2),
      has_metrics: true,
      has_traces: true,
      has_logs: true,
      trace_count: 1680,
      log_count: 741,
      error_rate: 0.041,
      metric_names: ["lb_edge_connections_total", "lb_edge_upstreams_healthy"],
      suggested_dashboards: ["Edge traffic"],
      rps: 512.6,
      latency_p95_ms: 3.2,
      latency_p99_ms: 8.9,
    },
    {
      name: "doctor-ingest",
      full_name: "doctor-ingest",
      alias: "ingest",
      kind: "runtime",
      runtime: true,
      partition: "platform",
      intent: "platform",
      asset: "doctor-ingest",
      cluster: "eu-west-1",
      pusher: "aws-pusher",
      last_seen: iso(0.1),
      has_metrics: true,
      has_traces: false,
      has_logs: true,
      trace_count: 0,
      log_count: 4821,
      error_rate: 0.0001,
      metric_names: ["doctor_ingest_records_total", "doctor_ingest_bytes_total"],
      suggested_dashboards: ["Doctor ingest"],
      rps: 43812,
      latency_p95_ms: 12,
      latency_p99_ms: 28,
    },
    {
      name: "monofs-router",
      full_name: "monofs-router",
      alias: "storage",
      kind: "runtime",
      runtime: true,
      partition: "platform",
      intent: "platform",
      asset: "monofs-router",
      cluster: "eu-west-1",
      pusher: "aws-pusher",
      last_seen: iso(0.2),
      has_metrics: true,
      has_traces: true,
      has_logs: true,
      trace_count: 2204,
      log_count: 1180,
      error_rate: 0.0004,
      metric_names: ["monofs_cache_hit_ratio", "monofs_router_requests_total"],
      suggested_dashboards: ["MonoFS health"],
      rps: 321.8,
      latency_p95_ms: 1.8,
      latency_p99_ms: 4.2,
    },
    {
      name: "guardian",
      full_name: "guardian",
      alias: "deploy",
      kind: "runtime",
      runtime: true,
      partition: "platform",
      intent: "platform",
      asset: "guardian",
      cluster: "eu-west-1",
      pusher: "aws-pusher",
      last_seen: iso(0.3),
      has_metrics: true,
      has_traces: true,
      has_logs: true,
      trace_count: 642,
      log_count: 2210,
      error_rate: 0.0009,
      metric_names: ["guardian_reconcile_total", "guardian_asset_health"],
      suggested_dashboards: ["Guardian reconcile"],
      rps: 6.2,
      latency_p95_ms: 88,
      latency_p99_ms: 142,
    },
  ];

  const probes = [
    {
      probeID: "probe-checkout-health",
      service: "checkout-api",
      fullName: "checkout-api · HTTPS /healthz",
      pusher: "aws-pusher",
      cluster: "eu-west-1",
      partition: "checkout",
      intent: "checkout-api",
      asset: "checkout-api",
      name: "checkout-api-healthz",
      type: "http",
      mode: "explicit",
      target: "https://checkout.acme.example/healthz",
      path: "/healthz",
      status: "up",
      success: true,
      durationMs: 42,
      statusCode: 200,
      checkedAt: iso(0.2),
      lastSuccessAt: iso(0.2),
      consecutiveFailures: 0,
      labels: { team: "payments", kind: "authored" },
    },
    {
      probeID: "probe-checkout-purchase",
      service: "checkout-api",
      fullName: "checkout purchase journey",
      pusher: "aws-pusher",
      cluster: "eu-west-1",
      partition: "checkout",
      intent: "checkout-api",
      asset: "checkout-api",
      name: "checkout-purchase-journey",
      type: "journey",
      mode: "explicit",
      target: "https://checkout.acme.example",
      status: "up",
      success: true,
      durationMs: 1840,
      checkedAt: iso(1),
      lastSuccessAt: iso(1),
      consecutiveFailures: 0,
      steps: [
        { name: "Load storefront", type: "http", method: "GET", target: "https://checkout.acme.example", path: "/", status: "up", success: true, durationMs: 120, statusCode: 200 },
        { name: "Add to cart", type: "http", method: "POST", target: "https://checkout.acme.example", path: "/api/cart", status: "up", success: true, durationMs: 88, statusCode: 201 },
        { name: "Submit checkout", type: "http", method: "POST", target: "https://checkout.acme.example", path: "/v1/checkout", status: "up", success: true, durationMs: 240, statusCode: 200 },
        { name: "Authorize payment", type: "http", method: "POST", target: "https://checkout.acme.example", path: "/v1/payments/authorize", status: "up", success: true, durationMs: 1320, statusCode: 200, captured: ["payment authorized", "order 8842"] },
        { name: "Load confirmation", type: "http", method: "GET", target: "https://checkout.acme.example", path: "/orders/8842", status: "up", success: true, durationMs: 72, statusCode: 200 },
      ],
      labels: { team: "payments", kind: "journey" },
    },
    {
      probeID: "probe-catalog-health",
      service: "catalog-api",
      fullName: "catalog-api",
      pusher: "aws-pusher",
      cluster: "eu-west-1",
      partition: "catalog",
      intent: "catalog-api",
      asset: "catalog-api",
      name: "auto-http-catalog-api",
      type: "http",
      mode: "auto",
      target: "http://catalog-api.example:8080/healthz",
      path: "/healthz",
      status: "up",
      success: true,
      durationMs: 18,
      statusCode: 200,
      checkedAt: iso(0.4),
      lastSuccessAt: iso(0.4),
      consecutiveFailures: 0,
      labels: { team: "commerce", kind: "discovered" },
    },
    {
      probeID: "probe-payments-tcp",
      service: "payments-api",
      fullName: "payments-api · TCP 8443",
      pusher: "gcp-pusher",
      cluster: "europe-west1",
      partition: "payments",
      intent: "payments-api",
      asset: "payments-lb",
      name: "auto-tcp-payments-api",
      type: "tcp",
      mode: "auto",
      target: "10.42.0.18:8443",
      status: "down",
      success: false,
      durationMs: 3000,
      error: "dial tcp 10.42.0.18:8443: connect: connection refused",
      checkedAt: iso(0.3),
      lastSuccessAt: iso(9),
      lastFailureAt: iso(0.3),
      consecutiveFailures: 3,
      labels: { team: "payments", kind: "discovered" },
    },
    {
      probeID: "probe-edge-failover",
      service: "edge-lb",
      fullName: "edge failover journey",
      pusher: "aws-pusher",
      cluster: "global",
      partition: "edge",
      intent: "edge-lb",
      asset: "edge-route",
      name: "edge-failover-journey",
      type: "journey",
      mode: "explicit",
      target: "https://edge.acme.example/route/checkout",
      status: "down",
      success: false,
      durationMs: 523,
      failedStep: "connect",
      error: "connection reset by peer",
      checkedAt: iso(0.4),
      lastSuccessAt: iso(18),
      lastFailureAt: iso(0.4),
      consecutiveFailures: 2,
      steps: [
        { name: "Resolve edge", type: "dns", target: "edge.acme.example", status: "up", success: true, durationMs: 2 },
        { name: "Open TCP connection", type: "tcp", target: "edge.acme.example:443", status: "down", success: false, durationMs: 520, error: "connection reset by peer" },
        { name: "TLS handshake", type: "tls", target: "edge.acme.example:443", status: "skipped", success: false, durationMs: 0 },
        { name: "Route checkout", type: "http", method: "GET", target: "https://edge.acme.example", path: "/route/checkout", status: "skipped", success: false, durationMs: 0 },
      ],
      labels: { team: "platform", kind: "journey" },
    },
    {
      probeID: "probe-edge-stale",
      service: "edge-lb",
      fullName: "edge-lb",
      pusher: "edge-pusher",
      cluster: "global",
      partition: "edge",
      intent: "edge-lb",
      asset: "edge-lb",
      name: "auto-tcp-edge-lb",
      type: "tcp",
      mode: "auto",
      target: "10.0.0.9:443",
      status: "up",
      success: true,
      durationMs: 38,
      checkedAt: iso(9),
      lastSuccessAt: iso(9),
      consecutiveFailures: 0,
      labels: { team: "platform", kind: "discovered" },
    },
    {
      probeID: "probe-doctor-ingest",
      service: "doctor-ingest",
      fullName: "doctor-ingest",
      pusher: "aws-pusher",
      cluster: "eu-west-1",
      partition: "platform",
      intent: "platform",
      asset: "doctor-ingest",
      name: "auto-http-doctor-ingest",
      type: "http",
      mode: "auto",
      target: "http://doctor-ingest.example:18080/healthz",
      path: "/healthz",
      status: "up",
      success: true,
      durationMs: 12,
      statusCode: 200,
      checkedAt: iso(0.3),
      lastSuccessAt: iso(0.3),
      consecutiveFailures: 0,
      labels: { team: "platform", kind: "discovered" },
    },
    {
      probeID: "probe-monofs-cas",
      service: "monofs-router",
      fullName: "monofs-router · TCP 9091",
      pusher: "aws-pusher",
      cluster: "eu-west-1",
      partition: "platform",
      intent: "platform",
      asset: "monofs-router",
      name: "auto-tcp-monofs-cas",
      type: "tcp",
      mode: "auto",
      target: "10.42.0.11:9091",
      status: "up",
      success: true,
      durationMs: 4,
      checkedAt: iso(0.5),
      lastSuccessAt: iso(0.5),
      consecutiveFailures: 0,
      labels: { team: "platform", kind: "discovered" },
    },
  ];

  const incidents = [
    {
      id: "inc-checkout-latency",
      tenant: "default",
      partition: "checkout",
      set: "oncall",
      groupKey: "checkout-latency",
      groupLabels: { service: "checkout-api", severity: "warning" },
      title: "Checkout p95 latency burn",
      severity: "warning",
      state: "open",
      owner: "",
      openedAt: iso(18),
      acknowledgedAt: null,
      mitigatedAt: null,
      resolvedAt: null,
      memberFingerprints: ["chk-latency-7f3a"],
      memberAlerts: [
        { fingerprint: "chk-latency-7f3a", alertname: "CheckoutLatencyP95", source: "sentinel", severity: "warning", status: "firing", startsAt: iso(18), labels: { service: "checkout-api" } },
      ],
      timeline: [
        { seq: 1, at: iso(18), kind: "opened", actor: "sentinel", message: "Incident opened from CheckoutLatencyP95." },
      ],
      seq: 1,
      createdAt: iso(18),
      updatedAt: iso(1),
    },
    {
      id: "inc-edge-upstream",
      tenant: "default",
      partition: "edge",
      set: "oncall",
      groupKey: "edge-upstream",
      groupLabels: { service: "edge-lb", severity: "critical" },
      title: "Edge upstream unhealthy",
      severity: "critical",
      state: "acknowledged",
      owner: "operator",
      openedAt: iso(7),
      acknowledgedAt: iso(5),
      mitigatedAt: null,
      resolvedAt: null,
      memberFingerprints: ["edge-upstream-2b91"],
      memberAlerts: [
        { fingerprint: "edge-upstream-2b91", alertname: "EdgeUpstreamDown", source: "sentinel", severity: "critical", status: "firing", startsAt: iso(7), labels: { service: "edge-lb" } },
      ],
      timeline: [
        { seq: 1, at: iso(7), kind: "opened", actor: "sentinel", message: "Incident opened from EdgeUpstreamDown." },
        { seq: 2, at: iso(5), kind: "acknowledged", actor: "operator", message: "Acknowledged; checking LB-Edge route table." },
      ],
      seq: 2,
      createdAt: iso(7),
      updatedAt: iso(2),
    },
  ];

  const proxyEndpoints = [
    ["checkout-api", "service", true, "active", "eu-west-1"],
    ["catalog-api", "service", true, "active", "eu-west-1"],
    ["payments-worker", "worker", false, "degraded", "europe-west1"],
    ["edge-lb", "loadbalancer", true, "active", "global"],
    ["monofs-router", "storage", true, "active", "eu-west-1"],
    ["doctor-ingest", "ingester", true, "active", "eu-west-1"],
    ["guardian", "control-plane", true, "active", "eu-west-1"],
    ["kvs-node-1", "kv", true, "active", "eu-west-1"],
    ["kvs-node-2", "kv", true, "active", "eu-west-1"],
    ["kvs-node-3", "kv", true, "active", "eu-west-1"],
    ["agent", "control-plane", true, "active", "eu-west-1"],
    ["prefetcher", "cache", true, "active", "eu-west-1"],
  ].map(([name, kind, healthy, status, region]) => ({
    name,
    kind,
    signals: kind === "storage" ? ["metrics", "logs"] : ["metrics", "logs", "traces"],
    healthy,
    status,
    region,
    provider: region === "europe-west1" ? "gcp" : region === "global" ? "cloudflare" : "aws",
    version: "1.14.2",
    lastHeartbeat: iso(0),
    capabilities: ["query", "health"],
  }));

  const federationStatus = {
    enabled: true,
    targets: 150000,
    accounts: { "acme-prod": 92000, "acme-staging": 41000, "acme-dr": 17000 },
    account_count: 3,
    max_fanout: 64,
    version: "2026.11",
    source: "monofs:/guardian/federation/catalog.json",
    loaded_at: iso(0),
    stale: false,
    regions: { "eu-west-1": 110000, "europe-west1": 30000, "us-east-1": 10000 },
    partitions: { checkout: 42000, catalog: 51000, payments: 30000, edge: 27000 },
    partition_count: 4,
    open_circuits: 0,
    circuits: [],
    recent_errors: [],
    client_pool_size: 32,
  };

  const federationTargets = [
    { id: "aws-eu-1", account: "acme-prod", region: "eu-west-1", provider: "aws", partitions: ["checkout", "catalog"], endpoint: "https://otlp.eu-west-1.acme.example", version: "1.14.2", healthy: true, circuit: { open: false, failures: 0 }, lastHeartbeat: iso(0) },
    { id: "aws-eu-2", account: "acme-staging", region: "eu-west-1", provider: "aws", partitions: ["checkout", "edge"], endpoint: "https://otlp.staging.acme.example", version: "1.14.1", healthy: true, circuit: { open: false, failures: 0 }, lastHeartbeat: iso(1) },
    { id: "gcp-eu-1", account: "acme-prod", region: "europe-west1", provider: "gcp", partitions: ["payments"], endpoint: "https://otlp.europe-west1.acme.example", version: "1.14.2", healthy: true, circuit: { open: false, failures: 0 }, lastHeartbeat: iso(0) },
    { id: "k8s-edge", account: "acme-prod", region: "global", provider: "kubernetes", partitions: ["edge"], endpoint: "https://otlp.edge.acme.example", version: "1.14.2", healthy: true, circuit: { open: false, failures: 0 }, lastHeartbeat: iso(0) },
  ];

  const metricSamples = (count = 48, base = 0.34) =>
    Array.from({ length: count }, (_, i) => {
      const t = new Date(now - (count - i) * 15_000).toISOString();
      return { timestamp: t, value: Number((base + Math.sin(i / 4) * 0.05 + Math.sin(i / 11) * 0.02).toFixed(4)) };
    });

  const metricNames = [
    "http_request_duration_seconds_bucket",
    "http_requests_total",
    "process_cpu_seconds_total",
    "process_resident_memory_bytes",
    "doctor_ingest_records_total",
    "guardian_asset_health",
    "monofs_cache_hit_ratio",
    "lb_edge_connections_total",
  ];

  const profiles = [{ id: "canonical", name: "Canonical labels" }];

  const errorIssues = [
    { id: "err-7f3a", tenant: "default", partition: "checkout", service: "checkout-web", type: "TypeError: Cannot read properties of undefined (reading 'total')", fingerprint: "sha256:7f3a91", firstSeen: iso(1840), lastSeen: iso(3), count: 42, status: "open", owner: "payments", assignee: "operator", release: "web@2026.12.16", regression: true },
    { id: "err-2b81", tenant: "default", partition: "catalog", service: "catalog-web", type: "ChunkLoadError: Loading chunk 14 failed", fingerprint: "sha256:2b81c4", firstSeen: iso(640), lastSeen: iso(12), count: 17, status: "open", owner: "commerce", assignee: "operator", release: "web@2026.12.15" },
    { id: "err-9c04", tenant: "default", partition: "checkout", service: "checkout-web", type: "UnhandledRejection: payment intent timeout", fingerprint: "sha256:9c04d2", firstSeen: iso(4320), lastSeen: iso(90), count: 9, status: "resolved", owner: "payments", release: "web@2026.12.14" },
  ];

  const rumSummary = {
    from: iso(1440),
    to: iso(0),
    summary: {
      pageViews: 18420,
      errorCount: 42,
      errorRate: 0.0023,
      vitals: {
        LCP: { count: 18204, p50: 1840, p75: 2420, p95: 3680 },
        CLS: { count: 17980, p50: 0.03, p75: 0.06, p95: 0.12 },
        FCP: { count: 18310, p50: 920, p75: 1280, p95: 1960 },
        TTFB: { count: 18420, p50: 240, p75: 410, p95: 760 },
        INP: { count: 16840, p50: 84, p75: 148, p95: 312 },
      },
      topPages: [
        { url: "/checkout", count: 6410 },
        { url: "/cart", count: 4020 },
        { url: "/catalog", count: 3280 },
        { url: "/orders", count: 2140 },
        { url: "/account", count: 1120 },
      ],
    },
  };

  const backupCatalog = {
    catalog: [
      { component: "monofs-metadata", rpo: 900e9, rto: 3600e9, method: "checkpoint + replica", cadence: "monthly" },
      { component: "monofs-content", rpo: 0, rto: 7200e9, method: "object store + manifest", cadence: "quarterly" },
      { component: "guardian-state", rpo: 900e9, rto: 3600e9, method: "prefix snapshot", cadence: "monthly" },
      { component: "kestrel", rpo: 3600e9, rto: 1800e9, method: "sqlite backup + ledger", cadence: "quarterly" },
      { component: "agent", rpo: 86400e9, rto: 3600e9, method: "sqlite backup", cadence: "quarterly" },
      { component: "audit", rpo: 0, rto: 14400e9, method: "WAL + anchor", cadence: "quarterly" },
    ],
    restoreOrder: ["object-store", "metadata", "logengine", "guardian-state", "app-stores"],
  };

  const profileRecords = [
    { id: "prof-001", partition: "checkout", bytes: 248320, createdAt: iso(18), meta: { service: "checkout-api", type: "cpu", at: iso(20), pod: "checkout-api-7d9f", version: "1.14.2" } },
    { id: "prof-002", partition: "checkout", bytes: 241104, createdAt: iso(1440), meta: { service: "checkout-api", type: "cpu", at: iso(1460), pod: "checkout-api-6c8e", version: "1.14.1" } },
    { id: "prof-003", partition: "catalog", bytes: 188410, createdAt: iso(42), meta: { service: "catalog-api", type: "cpu", at: iso(44), pod: "catalog-api-5f7c", version: "1.14.2" } },
    { id: "prof-004", partition: "payments", bytes: 154220, createdAt: iso(70), meta: { service: "payments-worker", type: "memory", at: iso(72), pod: "payments-worker-3a1d", version: "1.14.2" } },
  ];

  const profileSummary = [
    { service: "checkout-api", type: "cpu", partition: "checkout", date: iso(0).slice(0, 10), count: 184, bytes: 2140000 },
    { service: "catalog-api", type: "cpu", partition: "catalog", date: iso(0).slice(0, 10), count: 96, bytes: 1180000 },
    { service: "payments-worker", type: "memory", partition: "payments", date: iso(0).slice(0, 10), count: 72, bytes: 840000 },
  ];

  const profileStacks = [
    { stack: "checkout-api;main.handleCheckout;redis.Get;0", value: 1840 },
    { stack: "checkout-api;main.handleCheckout;payments.Authorize;0", value: 1260 },
    { stack: "checkout-api;runtime.mcall;gcBgMarkWorker;0", value: 620 },
    { stack: "checkout-api;main.(*Server).ServeHTTP;json.Unmarshal;0", value: 410 },
    { stack: "checkout-api;main.track;otlpexporter.Export;0", value: 240 },
  ];

  const atlasPools = [
    { apiVersion: "atlas.strata.io/v1alpha1", kind: "CapacityPool", metadata: { name: "aws-eu-home", labels: { cloud: "aws", region: "eu-west-1" } }, spec: { kind: "kubernetes", cloud: "aws", region: "eu-west-1", marketTier: "reserved", enabled: true, kubernetes: { pusherRef: "aws-pusher", clusterName: "aws-eu-1", nodePool: "general", ingressEndpoint: "https://api.aws-eu-1.acme.example", tlsSAN: "spiffe://strata/aws-eu-1" } } },
    { apiVersion: "atlas.strata.io/v1alpha1", kind: "CapacityPool", metadata: { name: "gcp-eu-spill", labels: { cloud: "gcp", region: "europe-west1" } }, spec: { kind: "kubernetes", cloud: "gcp", region: "europe-west1", marketTier: "spot", enabled: true, kubernetes: { pusherRef: "gcp-pusher", clusterName: "gcp-eu-1", nodePool: "burst", ingressEndpoint: "https://api.gcp-eu-1.acme.example", tlsSAN: "spiffe://strata/gcp-eu-1" } } },
    { apiVersion: "atlas.strata.io/v1alpha1", kind: "CapacityPool", metadata: { name: "llm-api-pool", labels: { provider: "api", region: "eu" } }, spec: { kind: "api", cloud: "api", region: "eu", marketTier: "ondemand", enabled: true, api: { provider: "openai-compatible", baseUrl: "https://api.example.com/v1", models: ["demo-model"], rpmLimit: 600, tpmLimit: 120000, maxConcurrency: 16 } } },
  ];

  const atlasPoolSets = [
    { apiVersion: "atlas.strata.io/v1alpha1", kind: "CapacityPoolSet", metadata: { name: "prod-eu" }, spec: { tenant: "default", pools: ["aws-eu-home", "gcp-eu-spill", "llm-api-pool"], poolPriority: ["aws-eu-home", "gcp-eu-spill", "llm-api-pool"] } },
  ];

  const atlasWorkloads = [
    { apiVersion: "atlas.strata.io/v1alpha1", kind: "WorkloadCapacity", metadata: { name: "checkout-api" }, spec: { tenant: "default", partition: "checkout", service: "checkout-api", namespace: "checkout", deploymentName: "checkout-api", poolSet: "prod-eu", homePool: "aws-eu-home", strategy: "locality-first", versionSkewPolicy: "two", shape: { cpuMillicores: 500, memoryBytes: 536870912, estEgressGbPerHr: 2.4 }, bounds: { minReplicas: 3, maxReplicas: 18, maxHourlySpendUsd: 120, maxScaleStepPerMin: 4 } } },
    { apiVersion: "atlas.strata.io/v1alpha1", kind: "WorkloadCapacity", metadata: { name: "catalog-api" }, spec: { tenant: "default", partition: "catalog", service: "catalog-api", namespace: "catalog", deploymentName: "catalog-api", poolSet: "prod-eu", homePool: "aws-eu-home", strategy: "locality-first", shape: { cpuMillicores: 400, memoryBytes: 402653184, estEgressGbPerHr: 1.8 }, bounds: { minReplicas: 2, maxReplicas: 12, maxHourlySpendUsd: 80, maxScaleStepPerMin: 3 } } },
  ];

  const atlasKeys = [
    { keyId: "vk-checkout-01", tenant: "default", partition: "checkout", keyHashSha256: "9f2c9a6d4b1e", allowedPoolSets: ["prod-eu"], allowedModels: ["demo-model"], rpmLimit: 60, tpmLimit: 100000, maxConcurrency: 4, dailyBudgetUsd: 25, monthlyBudgetUsd: 500, enabled: true },
  ];

  const atlasEvents = [
    { id: 3, kind: "placement", workloadKey: "default/checkout/checkout-api", tenant: "default", partition: "checkout", service: "checkout-api", epoch: 42, trigger: "utilization", state: "PRE_SCALING_SPILL", summary: "Home pool at 0.74 utilization; warming one replica in gcp-eu-spill", timestamp: iso(2), receivedAt: iso(2), allocations: [{ pool: "aws-eu-home", targetReplicas: 6, trafficWeight: 0.8, state: "ACTIVE", estHourlyUsd: 12.4 }, { pool: "gcp-eu-spill", targetReplicas: 1, trafficWeight: 0.2, state: "WARMING", estHourlyUsd: 3.1 }] },
    { id: 2, kind: "placement", workloadKey: "default/checkout/checkout-api", tenant: "default", partition: "checkout", service: "checkout-api", epoch: 41, trigger: "steady", state: "STEADY_LOCAL", summary: "All traffic on home pool", timestamp: iso(82), receivedAt: iso(82), allocations: [{ pool: "aws-eu-home", targetReplicas: 6, trafficWeight: 1, state: "ACTIVE", estHourlyUsd: 12.4 }] },
    { id: 1, kind: "guardrail", workloadKey: "default/catalog/catalog-api", tenant: "default", partition: "catalog", service: "catalog-api", epoch: 18, trigger: "steady", state: "STEADY_LOCAL", summary: "Capacity guardrails clear", timestamp: iso(140), receivedAt: iso(140) },
  ];

  const atlasPlan = {
    epoch: 42,
    workloadKey: "default/checkout/checkout-api",
    generatedAt: iso(1),
    dwellUntil: iso(-14),
    state: "PRE_SCALING_SPILL",
    allocations: [{ pool: "aws-eu-home", targetReplicas: 6, trafficWeight: 0.8, state: "ACTIVE", estHourlyUsd: 12.4 }, { pool: "gcp-eu-spill", targetReplicas: 1, trafficWeight: 0.2, state: "WARMING", estHourlyUsd: 3.1 }],
    trace: {
      epoch: 42,
      timestamp: iso(1),
      trigger: "utilization",
      summary: "Home pool at 0.74 utilization; proactive spill warm-up",
      estimatedSpendUsd: 15.5,
      candidates: [
        { pool: "aws-eu-home", accepted: true, computeCostUsd: 12.4, egressCostUsd: 0.4, rttPenalty: 0.02, coldStartPenalty: 0, commitmentBonus: 2.1, totalScore: 10.84 },
        { pool: "gcp-eu-spill", accepted: true, computeCostUsd: 3.1, egressCostUsd: 0.6, rttPenalty: 0.18, coldStartPenalty: 0.3, commitmentBonus: 0, totalScore: 4.18 },
        { pool: "llm-api-pool", accepted: false, rejectionReason: "not-applicable", rejectionDetail: "API pool serves gateway workloads only", totalScore: 0 },
      ],
    },
  };

  const onCallSchedules = [
    { version: 1, id: "primary", name: "Primary on-call", tenant: "default", partition: "checkout", timezone: "UTC", teams: ["payments"], rotations: [{ id: "primary", users: ["operator"], start: iso(360), duration: "168h", handoff: "Slack" }] },
  ];
  const onCallOverrides = [
    { version: 1, id: "ov-104", tenant: "default", partition: "checkout", schedule: "primary", user: "operator", from: iso(-120), to: iso(-480), reason: "Conference coverage swap", createdBy: "operator", createdAt: iso(900) },
  ];
  const onCallEscalations = [
    { version: 1, id: "critical-default", tenant: "default", partition: "checkout", match: { severity: "critical" }, steps: [{ delay: "0m", target: { schedule: "primary", channel: "pager", runbook: "docs/runbooks/checkout.md" } }, { delay: "10m", target: { schedule: "primary", notify: ["secondary"] } }], repeat: "15m", until: "acknowledged" },
  ];

  const routes = [
    ["/v1/ui/config", () => ({ default_tenant: "default", guardian_url: "", default_partition: "checkout", accessible_partitions: ["checkout", "catalog", "payments", "edge"] })],
    ["/v1/ui/user", () => ({ authenticated: true, subject: "demo", email: "oncall@strata.demo", display: "on-call · demo", groups: ["platform", "oncall"] })],
    ["/healthz", () => ({ status: "ok" })],
    ["/v1/guardian/overview", () => ({ generatedAt: iso(0), summary, partitions })],
    ["/v1/guardian/health", () => ({ overall_health: { score: 96, level: "healthy", reason: "4 partitions reconciling", check_at: iso(0) } })],
    ["/v1/guardian/topology", () => ({ tenant: "default", nodes: [], edges: [], built_at: iso(0) })],
    ["/v1/guardian/events", () => ({ tenant: "default", events: [
      { kind: "deploy", partition: "checkout", intent: "checkout", asset: "checkout-api", timestamp: iso(2), status: "healthy", message: "revision 1842 applied" },
      { kind: "drift", partition: "payments", intent: "payments-worker", asset: "payments-worker", timestamp: iso(26), status: "attention", message: "image drift detected" },
    ], returned: 2 })],
    ["/v1/federation/status", () => federationStatus],
    ["/v1/federation/targets", () => ({ targets: federationTargets, total: 150000, matched: federationTargets.length, hasMore: false })],
    ["/v1/proxy/endpoints", () => ({
      endpoints: proxyEndpoints,
      summary: { total: proxyEndpoints.length, healthy: proxyEndpoints.filter((e) => e.healthy).length, unhealthy: proxyEndpoints.filter((e) => !e.healthy).length, byKind: { service: 2, worker: 1, loadbalancer: 1, storage: 1 } },
      totalMatched: proxyEndpoints.length,
    })],
    ["/v1/display-profiles", () => ({ profiles })],
    ["/v1/display-profiles/effective", () => ({ profile: "canonical" })],
    ["/v1/traces/recent", () => ({ traces, returned: traces.length, has_more: false, page_size: 50 })],
    ["/v1/logs/services", () => ({ services: [...new Set(logs.map((l) => l.service))], partitions: partitions.map((p) => p.name), identities: logs.slice(0, 8).map((l) => ({ service: l.service, partition: l.partition, intent: l.intent, asset: l.asset })), log_groups: ["application", "audit"] })],
    ["/v1/slos", () => ({ slos, returned: slos.length })],
    ["/v1/slos/suggestions", () => ({ suggestions: [], returned: 0 })],
    ["/v1/incidents", () => ({ incidents, returned: incidents.length })],
    ["/v1/alerts", () => ({ alerts, returned: alerts.length })],
    ["/v1/alerts/silences", () => ({ silences: [] })],
    ["/v1/alerts/capabilities", () => ({ tenant: "default", partition: "checkout", user: "oncall@strata.demo", capabilities: ["read", "ack", "silence", "write"] })],
    ["/v1/alerts/inventory", () => ({ tenant: "default", partition: "checkout", definitions: [
      { name: "CheckoutLatencyP95", engine: "sentinel", source: "sentinel", group: "checkout", mode: "alert", expr: "histogram_quantile(0.95, sum(rate(http_request_duration_seconds_bucket{route=\"/v1/checkout\"}[5m])) by (le)) > 0.48", for: "10m", severity: "warning", summary: "p95 latency burn", defined: true, instances: { firing: 1, pending: 0, silenced: 0, resolved: 0, no_data: 0, error: 0, total: 1 } },
      { name: "EdgeUpstreamDown", engine: "sentinel", source: "sentinel", group: "edge", mode: "alert", expr: "lb_edge_upstreams_healthy == 0", for: "2m", severity: "critical", summary: "route has no healthy upstream", defined: true, instances: { firing: 1, pending: 0, silenced: 0, resolved: 0, no_data: 0, error: 0, total: 1 } },
    ] })],
    ["/v1/alerts/rules", () => ({ groups: [{ name: "checkout", tenant: "default", partition: "checkout", interval: "30s", rules: [{ alert: "CheckoutLatencyP95", expr: "histogram_quantile(0.95, sum(rate(http_request_duration_seconds_bucket[5m])) by (le)) > 0.48", for: "10m", severity: "warning" }] }] })],
    ["/v1/alerts/sources", () => ({ sources: [{ name: "sentinel", mode: "managed", status: "healthy" }, { name: "guardian", mode: "managed", status: "healthy" }] })],
    ["/v1/alerts/delivery", () => ({ delivery: [], returned: 0 })],
    ["/v1/alerts/receivers", () => ({ receivers: [{ name: "platform-oncall", type: "webhook", events: ["firing", "resolved"] }] })],
    ["/v1/rules", () => ({ groups: [{ partition: "checkout", group: "slo", interval: "30s", rules: 4 }] })],
    ["/v1/rules/status", () => ({ enabled: true, rulerId: "doctor-ruler-1", leader: true, scheduler: { groups: 1, due: 0, evaluated: 8421, lastLoad: iso(0) } })],
    ["/v1/quota", () => ({ enabled: true, policy_ready: true, policy_version: "v7", mode: "enforce", defaults: { max_partitions: 50, max_assets: 500 }, partitions: [], generated_at: iso(0) })],
    ["/v1/cache/stats", () => ({
      mode: "predictive", llmMode: "off", store: "memory", driftState: "stable", modelRevision: "rev-42", halfLifeDays: 7, activeBudget: 512, driftEvents: [], tenant: "default",
      window15m: { overallHitRate: 0.91, prefetchPrecision: 0.78, savedLatencyMs: 18420, wastedLatencyMs: 2120, hitsNormal: 18420, hitsPrefetch: 6201, misses: 2104, expiredUnused: 301 },
      tiers: { memory: { enabled: true, backend: "freelru", connected: true, latencyMs: 0.12, entries: 18420, usedBytes: 118_000_000, maxBytes: 512_000_000, evictions: 214 } },
      brains: { default: { samples: 8421, hitRate: 0.91, precision: 0.78, updatedAt: iso(0) } },
      topTemplates: [],
    })],
    ["/v1/guardian/probes", () => ({ probes, pusherSummary: { total: 3, available: 2, down: 1 } })],
    ["/v1/services/discover", () => ({ services: apmServices, total_services: apmServices.length, include_assets: false, window: "1h", discovered_at: iso(0) })],
    ["/v1/services/suggest", () => ({ suggestions: ["checkout-api", "catalog-api", "payments-worker", "edge-lb"] })],
    ["/v1/dashboards", () => ({ dashboards: [] })],
    ["/v1/postmortem-engines", () => ({ engines: [] })],
    ["/v1/dashboards/bundle", () => ({ dashboards: [] })],
    ["/api/v1/status/buildinfo", () => ({ status: "success", data: { version: "1.14.2-demo", revision: "demo", branch: "main", goVersion: "go1.26" } })],
    ["/api/v1/label/__name__/values", () => ({ status: "success", data: metricNames })],
    ["/api/v1/labels", () => ({ status: "success", data: ["__name__", "service", "partition", "intent", "asset", "severity"] })],
    ["/api/v1/metadata", () => ({ status: "success", data: {} })],
    ["/v1/rum/summary", () => rumSummary],
    ["/v1/backup/catalog", () => backupCatalog],
    ["/v1/errors", () => ({ tenant: "default", partition: "checkout", issues: errorIssues })],
    ["/v1/profiles/services", () => ({ services: ["checkout-api", "catalog-api", "payments-worker"] })],
    ["/v1/profiles/summary", () => ({ summary: profileSummary })],
    ["/v1/profiles/query", () => ({ profiles: profileRecords })],
    ["/v1/atlas/pools", () => atlasPools],
    ["/v1/atlas/poolsets", () => atlasPoolSets],
    ["/v1/atlas/workloads", () => atlasWorkloads],
    ["/v1/atlas/keys", () => atlasKeys],
    ["/v1/atlas/events", () => ({ events: atlasEvents, count: atlasEvents.length })],
    ["/v1/oncall/resolve", () => ({ tenant: "default", partition: "checkout", schedule: "primary", user: "operator", rotation: "primary", source: "schedule", at: iso(0) })],
    ["/v1/oncall/schedules", () => ({ schedules: onCallSchedules })],
    ["/v1/oncall/overrides", () => ({ overrides: onCallOverrides })],
    ["/v1/oncall/escalations", () => ({ escalations: onCallEscalations })],
    ["/v1/access/metrics/rejected", () => ({ rejected: [] })],
  ];

  const routeMap = new Map(routes);

  function metricMatrixResponse(url) {
    const params = new URL(url, location.origin).searchParams;
    const end = Number(params.get("end")) || Math.floor(now / 1000);
    const start = Number(params.get("start")) || end - 3600;
    const step = Number(params.get("step")) || 60;
    const series = ["rate(http_requests_total[5m])", "histogram_quantile(0.95, http_request_duration_seconds_bucket)"];
    return {
      status: "success",
      data: {
        resultType: "matrix",
        result: series.map((metric, idx) => ({
          metric: { __name__: idx === 0 ? "http_requests_total" : "http_request_duration_seconds", service: idx === 0 ? "checkout-api" : "gateway", partition: "checkout" },
          values: Array.from({ length: Math.min(80, Math.max(8, Math.floor((end - start) / step))) }, (_, i) => {
            const t = start + i * step;
            const value = 120 + Math.sin(i / 4) * 18 + idx * 7;
            return [t, idx === 1 ? (0.32 + Math.sin(i / 6) * 0.07).toFixed(4) : value.toFixed(2)];
          }),
        })),
      },
    };
  }

  function metricVectorResponse(url) {
    const params = new URL(url, location.origin).searchParams;
    const query = params.get("query") || "";
    const match = /service="([^"]+)"/.exec(query);
    const service = match ? match[1] : "checkout-api";
    const svc = apmServices.find((item) => item.name === service) || apmServices[0];
    const probeState = {
      "checkout-api": { up: 1, latency: 0.042, failures: 0, lastSuccess: 12 },
      "catalog-api": { up: 1, latency: 0.018, failures: 0, lastSuccess: 24 },
      "payments-api": { up: 0, latency: 3.0, failures: 3, lastSuccess: 540 },
      "payments-worker": { up: 1, latency: 0.071, failures: 0, lastSuccess: 31 },
      "edge-lb": { up: 0, latency: 0.52, failures: 2, lastSuccess: 18 },
      "doctor-ingest": { up: 1, latency: 0.012, failures: 0, lastSuccess: 6 },
      "monofs-router": { up: 1, latency: 0.004, failures: 0, lastSuccess: 8 },
      guardian: { up: 1, latency: 0.088, failures: 0, lastSuccess: 30 },
    }[service] || { up: 1, latency: 0.05, failures: 0, lastSuccess: 30 };

    let value = svc.rps;
    let metricName = "http_requests_total";
    if (query.includes("guardian_probe_up")) {
      value = probeState.up;
      metricName = "guardian_probe_up";
    } else if (query.includes("guardian_probe_duration_seconds")) {
      value = probeState.latency;
      metricName = "guardian_probe_duration_seconds";
    } else if (query.includes("guardian_probe_consecutive_failures")) {
      value = probeState.failures;
      metricName = "guardian_probe_consecutive_failures";
    } else if (query.includes("guardian_probe_last_success_timestamp_seconds")) {
      value = probeState.lastSuccess;
      metricName = "guardian_probe_last_success_age_seconds";
    } else if (query.includes("histogram_quantile(0.95")) {
      value = svc.latency_p95_ms;
      metricName = "http_request_duration_p95_ms";
    } else if (query.includes("histogram_quantile(0.99")) {
      value = svc.latency_p99_ms;
      metricName = "http_request_duration_p99_ms";
    } else if (query.includes("* 100") && (query.includes("5..") || query.includes("status_code"))) {
      value = svc.error_rate * 100;
      metricName = "http_request_error_ratio_percent";
    } else if (query.includes("up{") || query.includes("max(up")) {
      value = 1;
      metricName = "up";
    }

    return {
      status: "success",
      data: {
        resultType: "vector",
        result: [{
          metric: { __name__: metricName, service },
          value: [Math.floor(now / 1000), String(Number(value.toFixed(4)))],
        }],
      },
    };
  }

  function logsForRequest(url) {
    const params = new URL(url, location.origin).searchParams;
    const service = params.get("service") || "";
    const partition = params.get("partition") || "";
    const sev = (params.get("severity") || params.get("sev") || "").toUpperCase();
    const query = (params.get("q") || params.get("query") || "").toLowerCase();
    let results = logs;
    if (service) results = results.filter((l) => l.service === service);
    if (partition) results = results.filter((l) => l.partition === partition);
    if (sev) results = results.filter((l) => (l.severity_text || "").toUpperCase().includes(sev));
    if (query) results = results.filter((l) => l.body.toLowerCase().includes(query));
    return { results: results.slice(0, 50) };
  }

  function alertsForRequest(url) {
    const params = new URL(url, location.origin).searchParams;
    const partition = params.get("partition");
    const status = params.get("status");
    let results = alerts;
    if (partition) results = results.filter((a) => a.partition === partition);
    if (status) results = results.filter((a) => a.status === status);
    return { alerts: results, returned: results.length };
  }

  function json(body, status = 200, headers = {}) {
    return new Response(JSON.stringify(body), {
      status,
      headers: { "Content-Type": "application/json", ...headers },
    });
  }

  function delay(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  async function mockFetch(input, init) {
    const raw = input instanceof Request ? input.url : String(input);
    let url;
    try {
      url = new URL(raw, location.href);
    } catch {
      return realFetch(input, init);
    }
    const path = url.pathname;
    if (!/^\/(api|v1|loki|healthz)(\/|$)/.test(path)) {
      return realFetch(input, init);
    }

    if (init?.signal?.aborted) {
      throw new DOMException("The operation was aborted.", "AbortError");
    }

    await delay(60 + Math.round(Math.random() * 90));

    const method = (init?.method || (input instanceof Request ? input.method : "GET")).toUpperCase();

    if (method === "POST" && path === "/v1/sql/query") {
      let body = {};
      try { body = JSON.parse(init?.body || "{}"); } catch { /* ignore */ }
      const dataset = body.dataset || "logs";
      const rowsByDataset = {
        logs: [
          ["checkout-api", "INFO", 2841],
          ["checkout-api", "WARN", 43],
          ["catalog-api", "INFO", 1920],
          ["edge-lb", "ERROR", 12],
          ["payments-worker", "INFO", 884],
        ],
        metrics: [
          ["checkout-api", "http_request_duration_seconds", 8640, 0.412],
          ["catalog-api", "http_request_duration_seconds", 7200, 0.188],
          ["edge-lb", "lb_edge_connections_total", 8640, 8421.0],
          ["doctor-ingest", "doctor_ingest_records_total", 8640, 43812.0],
        ],
        traces: [
          ["checkout-api", "OK", 4210],
          ["catalog-api", "OK", 3104],
          ["edge-lb", "ERROR", 18],
          ["payments-worker", "OK", 912],
        ],
      };
      const columnsByDataset = {
        logs: ["service", "level", "rows"],
        metrics: ["service", "metric_name", "points", "avg_value"],
        traces: ["service", "status_code", "spans"],
      };
      const rows = rowsByDataset[dataset] || rowsByDataset.logs;
      const columns = columnsByDataset[dataset] || columnsByDataset.logs;
      return json({
        dataset,
        restricted: true,
        visible_partitions: ["checkout", "catalog", "payments", "edge", "platform"],
        nodes: [
          {
            node_id: "monofs-01",
            address: "10.42.0.11:9091",
            result: {
              dataset,
              columns,
              rows: rows.slice(0, 3),
              row_count: Math.min(3, rows.length),
              truncated: false,
              duration_ms: 11,
            },
          },
          {
            node_id: "monofs-02",
            address: "10.42.0.12:9091",
            result: {
              dataset,
              columns,
              rows: rows.slice(3),
              row_count: Math.max(0, rows.length - 3),
              truncated: false,
              duration_ms: 9,
            },
          },
        ],
      });
    }

    // New capability views: RUM, backups, errors, profiles, on-call, Atlas.
    if (method === "GET" && path.startsWith("/v1/atlas/plans/")) return json(atlasPlan);
    if (method === "GET" && path.startsWith("/v1/atlas/decisions/")) return json(atlasPlan.trace);
    if (method === "POST" && path === "/v1/atlas/simulate") {
      let body = {};
      try { body = JSON.parse(init?.body || "{}"); } catch { /* ignore */ }
      return json({ ...atlasPlan, workloadKey: `${body.tenant || "default"}/${body.partition || "checkout"}/${body.service || "checkout-api"}`, state: body.freeze ? "FROZEN_GUARDRAIL" : atlasPlan.state });
    }
    if (method === "POST" && path === "/v1/atlas/freeze") return json({ status: "frozen", reason: "operator action" });
    if (method === "POST" && path === "/v1/atlas/unfreeze") return json({ status: "unfrozen" });
    if (method === "POST" && path.includes("/v1/atlas/pools/") && path.endsWith("/drain")) return json({ status: "draining" });
    if (method === "POST" && path.includes("/v1/atlas/pools/") && path.endsWith("/restore")) return json({ status: "restored" });
    if (method === "POST" && path === "/v1/atlas/keys") {
      let body = {};
      try { body = JSON.parse(init?.body || "{}"); } catch { /* ignore */ }
      return json({ keyId: body.keyId || "vk-demo-new", tenant: body.tenant || "default", partition: body.partition || "checkout", keyHashSha256: "demo-hash", allowedPoolSets: body.allowedPoolSets || ["prod-eu"], allowedModels: body.allowedModels || ["*"], rpmLimit: body.rpmLimit || 60, tpmLimit: body.tpmLimit || 100000, maxConcurrency: body.maxConcurrency || 4, dailyBudgetUsd: body.dailyBudgetUsd || 0, monthlyBudgetUsd: body.monthlyBudgetUsd || 0, enabled: true });
    }
    if (method === "DELETE" && path.startsWith("/v1/atlas/keys/")) return json({ status: "revoked" });
    if (method === "GET" && path === "/v1/errors") {
      const params = new URL(url, location.origin).searchParams;
      const partition = params.get("partition");
      const status = params.get("status");
      let issues = errorIssues.slice();
      if (partition) issues = issues.filter((i) => i.partition === partition || i.partition === undefined);
      if (status) issues = issues.filter((i) => i.status === status);
      return json({ tenant: "default", partition: partition || "checkout", issues });
    }
    if (method === "GET" && path.startsWith("/v1/errors/")) {
      const id = decodeURIComponent(path.slice("/v1/errors/".length));
      return json(errorIssues.find((i) => i.id === id) || errorIssues[0]);
    }
    if (method === "POST" && /^\/v1\/errors\/[^/]+\/status$/.test(path)) {
      let body = {};
      try { body = JSON.parse(init?.body || "{}"); } catch { /* ignore */ }
      const id = decodeURIComponent(path.split("/")[3]);
      const found = errorIssues.find((i) => i.id === id) || errorIssues[0];
      return json({ ...found, status: body.status || found.status, assignee: body.assignee ?? found.assignee, release: body.release ?? found.release });
    }
    if (method === "GET" && path === "/v1/profiles/flamegraph") {
      const params = new URL(url, location.origin).searchParams;
      const id = params.get("id") || "prof-001";
      const diff = params.get("diff");
      if (diff) {
        return json({ currentId: id, baselineId: diff, currentTotal: 4370, baselineTotal: 3820, stacks: profileStacks.map((row, i) => ({ stack: row.stack, current: row.value, baseline: Math.round(row.value * (i % 2 ? 0.72 : 1.08)), delta: Math.round(row.value * (i % 2 ? 0.28 : -0.08)) })) });
      }
      return json({ id, total: 4370, stacks: profileStacks });
    }
    if (method !== "GET" && method !== "HEAD") {
      if (path.startsWith("/v1/oncall/schedules") && method === "PUT") {
        let body = {};
        try { body = JSON.parse(init?.body || "{}"); } catch { /* ignore */ }
        return json({ ...body, tenant: "default", partition: "checkout", id: body.id || "primary" });
      }
      if (path.startsWith("/v1/oncall/schedules") && method === "DELETE") return json({ ok: true, id: "primary" });
      if (path === "/v1/oncall/import" && method === "POST") return json({ provider: "pagerduty", dryRun: true, imported: [], skipped: [], schedules: onCallSchedules });
      if (path.startsWith("/v1/oncall/overrides") && method === "POST") {
        let body = {};
        try { body = JSON.parse(init?.body || "{}"); } catch { /* ignore */ }
        return json({ ...body, tenant: "default", partition: "checkout", id: body.id || "ov-demo" });
      }
      if (path.startsWith("/v1/oncall/overrides") && method === "DELETE") return json({ ok: true, id: "ov-demo" });
      if (path.startsWith("/v1/oncall/escalations") && (method === "PUT" || method === "POST")) {
        let body = {};
        try { body = JSON.parse(init?.body || "{}"); } catch { /* ignore */ }
        return json({ ...body, tenant: "default", partition: "checkout", id: body.id || "esc-demo" });
      }
      if (path.startsWith("/v1/oncall/escalations") && method === "DELETE") return json({ ok: true, id: "esc-demo" });
      if (path === "/v1/slos" && method === "POST") {
        let body = {};
        try { body = JSON.parse(init?.body || "{}"); } catch { /* ignore */ }
        return json({
          ...body,
          id: body.id || "demo-slo-" + Date.now().toString(36),
          tenant: body.tenant || "default",
          partition: body.partition || "checkout",
          version: 1,
        });
      }
      if (path.startsWith("/v1/slos/") && method === "PUT") {
        let body = {};
        try { body = JSON.parse(init?.body || "{}"); } catch { /* ignore */ }
        return json({ ...body, tenant: body.tenant || "default", partition: body.partition || "checkout" });
      }
      if (path.startsWith("/v1/slos") || path.startsWith("/v1/alerts") || path.startsWith("/v1/incidents") || path.startsWith("/v1/rules") || path.startsWith("/v1/dashboards")) {
        return json({ status: "ok" });
      }
    }

    if (path === "/v1/traces/recent") return json({ traces, returned: traces.length, has_more: false, page_size: 50 });
    if (path.startsWith("/v1/traces/")) {
      const id = decodeURIComponent(path.slice("/v1/traces/".length));
      const summary = traces.find((t) => t.trace_id === id) || traces[0];
      return json({ trace_id: summary.trace_id, spans: traceSpans.map((span) => ({ ...span, trace_id: summary.trace_id })) });
    }
    if (path === "/v1/logs/search") return json(logsForRequest(url));
    if (path === "/v1/alerts") return json(alertsForRequest(url));
    if (path.startsWith("/v1/incidents/") && path.endsWith("/postmortem")) {
      return json({
        incidentId: path.split("/")[3],
        tenant: "default",
        partition: "checkout",
        revision: 1,
        status: "draft",
        engine: "builtin",
        markdown: "# Checkout p95 latency burn\n\nSynthetic postmortem for the interactive demo.",
        createdAt: iso(5),
        updatedAt: iso(0),
      });
    }
    if (path.startsWith("/v1/incidents/")) {
      const id = decodeURIComponent(path.slice("/v1/incidents/".length));
      return json(incidents.find((incident) => incident.id === id) || incidents[0]);
    }
    if (path.startsWith("/v1/slos/") && path.endsWith("/series")) {
      const id = path.split("/")[3];
      const slo = slos.find((s) => s.slo.id === id) || slos[0];
      return json({
        tenant: "default",
        partition: slo.slo.partition,
        id: slo.slo.id,
        objective: slo.slo.objective,
        window: slo.slo.window,
        from: iso(60),
        to: iso(0),
        step: "1m",
        points: Array.from({ length: 60 }, (_, i) => ({
          t: new Date(now - (60 - i) * 60_000).toISOString(),
          sli: Math.min(0.9999, 0.988 + Math.sin(i / 7) * 0.008),
          good: 990 + Math.round(Math.sin(i / 4) * 8),
          valid: 1000,
          bad: 10,
          burn: 2.1,
        })),
      });
    }
    if (path.startsWith("/v1/slos/")) {
      const id = decodeURIComponent(path.slice("/v1/slos/".length));
      const view = slos.find((s) => s.slo.id === id) || slos[0];
      return json(view);
    }
    if (path === "/v1/metrics/range") {
      const metric = new URL(url, location.origin).searchParams.get("metric") || "process_cpu_seconds_total";
      return json({ metric, points: metricSamples() });
    }
    if (path === "/api/v1/query_range" || path === "/api/metrics/query_range") return json(metricMatrixResponse(url));
    if (path === "/api/v1/query") return json(metricVectorResponse(url));
    if (path === "/api/search") {
      return json({ traces: traces.slice(0, 8).map((t) => ({ traceID: t.trace_id, rootServiceName: t.service, rootTraceName: t.service, startTimeUnixNano: String(new Date(t.min_time).getTime() * 1e6), durationMs: t.duration_ms })) });
    }
    if (path === "/loki/api/v1/query_range") {
      return json({ status: "success", data: { resultType: "streams", result: [{ stream: { service: "checkout-api", partition: "checkout" }, values: logs.slice(0, 12).map((l) => [String(new Date(l.timestamp).getTime() * 1e6), l.body]) }] } });
    }
    if (path === "/loki/api/v1/labels") return json({ status: "success", data: ["service", "partition", "severity"] });
    if (path.startsWith("/loki/api/v1/label/")) return json({ status: "success", data: ["checkout-api", "catalog-api", "payments-worker"] });
    if (path === "/loki/api/v1/index/volume_range" || path === "/loki/api/v1/index/stats") return json({ status: "success", data: { result: [] } });

    const exact = routeMap.get(path);
    if (exact) {
      const body = exact();
      const headers = {};
      if (path === "/api/v1/label/__name__/values") {
        headers["X-Doctor-Partial"] = "";
        headers["X-Doctor-Metric-Truncated"] = "false";
      }
      return json(body, 200, headers);
    }

    if (path.startsWith("/v1/rules/")) {
      return new Response("groups:\n  - name: slo\n    interval: 30s\n    rules:\n      - record: job:http_request_duration_seconds:p95\n        expr: histogram_quantile(0.95, sum(rate(http_request_duration_seconds_bucket[5m])) by (le))\n", {
        status: 200,
        headers: { "Content-Type": "application/yaml" },
      });
    }

    // Unknown but well-formed endpoints return an empty, typed-looking body so
    // secondary screens degrade to their empty state instead of an error.
    if (path.startsWith("/api/")) return json({ status: "success", data: [] });
    if (path.includes("/alerts")) return json({ alerts: [], returned: 0 });
    if (path.includes("/incidents")) return json({ incidents: [], returned: 0 });
    if (path.includes("/silences")) return json({ silences: [] });
    if (path.includes("/receivers")) return json({ receivers: [] });
    if (path.includes("/delivery")) return json({ delivery: [], returned: 0 });
    if (path.includes("/rules")) return json({ groups: [] });
    if (path.includes("/dashboards")) return json({ dashboards: [] });
    return json({});
  }

  window.fetch = function demoFetch(input, init) {
    return mockFetch(input, init).catch((err) => {
      if (err && (err.name === "AbortError" || err.code === 20)) throw err;
      return json({ error: "Demo mock API does not handle this request." }, 200);
    });
  };
})();
