/* LB Edge demo mock API — the real dashboard shell, local data only. */
(() => {
  "use strict";

  const realFetch = window.fetch.bind(window);
  const iso = () => new Date().toISOString();

  const routes = [
    {
      account: "checkout",
      service_name: "checkout-api",
      protocol: "tcp",
      description: "Checkout API",
      external_port: 443,
      tls: true,
      operator_drained: false,
      backends: [
        { target_ip: "10.42.1.18", target_port: 8080, state: "active", active_connections: 2104, consecutive_failures: 0, operator_drained: false },
      ],
    },
    {
      account: "catalog",
      service_name: "catalog-api",
      protocol: "tcp",
      description: "Catalog API",
      external_port: 8443,
      tls: true,
      operator_drained: false,
      backends: [
        { target_ip: "10.42.2.22", target_port: 8080, state: "active", active_connections: 1982, consecutive_failures: 0, operator_drained: false },
      ],
    },
    {
      account: "payments",
      service_name: "payments-api",
      protocol: "tcp",
      description: "Payments API",
      external_port: 9443,
      tls: true,
      operator_drained: false,
      backends: [
        { target_ip: "10.42.3.9", target_port: 8444, state: "active", active_connections: 1440, consecutive_failures: 0, operator_drained: false },
      ],
    },
    {
      account: "postgres",
      service_name: "postgres-primary",
      protocol: "tcp",
      description: "Primary PostgreSQL",
      external_port: 5432,
      tls: false,
      operator_drained: false,
      backends: [
        { target_ip: "10.42.4.11", target_port: 5432, state: "active", active_connections: 1701, consecutive_failures: 0, operator_drained: false },
      ],
    },
    {
      account: "redis",
      service_name: "redis-cache",
      protocol: "tcp",
      description: "Redis cache",
      external_port: 6379,
      tls: false,
      operator_drained: false,
      backends: [
        { target_ip: "10.42.5.14", target_port: 6379, state: "active", active_connections: 1194, consecutive_failures: 0, operator_drained: false },
      ],
    },
    {
      account: "prometheus",
      service_name: "prometheus",
      protocol: "tcp",
      description: "Monitoring",
      external_port: 9090,
      tls: false,
      operator_drained: false,
      backends: [
        { target_ip: "10.42.6.7", target_port: 9090, state: "unhealthy", active_connections: 0, consecutive_failures: 2, operator_drained: false },
      ],
    },
  ];

  function routeHealth(route) {
    if (!route.backends.length) return "down";
    const active = route.backends.filter((b) => b.state === "active").length;
    if (active === route.backends.length) return "healthy";
    if (active === 0) return "down";
    return "degraded";
  }

  function overview() {
    let active = 0;
    let healthy = 0;
    let total = 0;
    const payload = routes.map((route) => {
      const backends = route.backends.map((backend) => ({ ...backend }));
      const routeActive = backends.reduce((sum, b) => sum + b.active_connections, 0);
      active += routeActive;
      healthy += backends.filter((b) => b.state === "active").length;
      total += backends.length;
      return {
        account: route.account,
        service_name: route.service_name,
        protocol: route.protocol,
        description: route.description,
        external_port: route.external_port,
        active_connections: routeActive,
        health: routeHealth(route),
        operator_drained: route.operator_drained,
        tls: route.tls,
        backends,
      };
    });
    return {
      generated_at: iso(),
      routes: payload,
      active_connections: active,
      healthy_backends: healthy,
      total_backends: total,
      p95_dial_ms: 3.2,
    };
  }

  function drains() {
    const records = [];
    for (const route of routes) {
      if (route.operator_drained) {
        records.push({
          id: `route-${route.external_port}`,
          scope: "route",
          account: route.account,
          service: route.service_name,
          external_port: route.external_port,
          reason: "maintenance window",
          actor: "demo",
          expires_at: null,
        });
      }
      for (const backend of route.backends) {
        if (!backend.operator_drained || route.operator_drained) continue;
        records.push({
          id: `backend-${route.external_port}-${backend.target_ip}-${backend.target_port}`,
          scope: "backend",
          account: route.account,
          service: route.service_name,
          external_port: route.external_port,
          backend_ip: backend.target_ip,
          backend_port: backend.target_port,
          reason: "canary hold",
          actor: "demo",
          expires_at: null,
        });
      }
    }
    return { persisted: true, drains: records };
  }

  function findRoute(port) {
    return routes.find((route) => route.external_port === port);
  }

  function applyAction(port, action, backendIP, backendPort) {
    const route = findRoute(port);
    if (!route) return { status: 404, body: { error: "route not found" } };
    const draining = action === "drain";
    if (backendIP) {
      const backend = route.backends.find(
        (b) => b.target_ip === backendIP && b.target_port === backendPort
      );
      if (!backend) return { status: 404, body: { error: "backend not found" } };
      backend.operator_drained = draining;
    } else {
      route.operator_drained = draining;
      for (const backend of route.backends) backend.operator_drained = draining;
    }
    return {
      status: 200,
      body: { status: "ok", action, route: port, backend: backendIP ? `${backendIP}:${backendPort}` : undefined, persisted: true },
    };
  }

  const json = (value, status = 200) =>
    new Response(JSON.stringify(value), {
      status,
      headers: { "Content-Type": "application/json" },
    });

  window.fetch = async (input, init) => {
    const url = typeof input === "string" ? input : input.url;
    const parsed = new URL(url, window.location.origin);
    const path = parsed.pathname;
    if (!path.startsWith("/api/")) return realFetch(input, init);

    if (path === "/api/me") {
      return json({ authenticated: true, principal: "demo", email: "demo@strata.local", groups: ["platform-admins"] });
    }
    if (path === "/api/overview") return json(overview());
    if (path === "/api/drains") return json(drains());
    if (path === "/api/routes") return json({ routes: overview().routes });
    if (path.startsWith("/api/routes/") && (init?.method || "GET").toUpperCase() === "POST") {
      const parts = path.split("/").filter(Boolean);
      const port = Number(parts[2]);
      const action = parts[parts.length - 1];
      if (action !== "drain" && action !== "restore") return json({ error: "unknown action" }, 404);
      if (parts[3] === "backends") {
        const result = applyAction(port, action, decodeURIComponent(parts[4] || ""), Number(parts[5] || 0));
        return json(result.body, result.status);
      }
      const result = applyAction(port, action);
      return json(result.body, result.status);
    }
    if (path.startsWith("/api/routes/")) {
      const port = Number(path.split("/").filter(Boolean)[2]);
      const route = overview().routes.find((r) => r.external_port === port);
      return route ? json(route) : json({ error: "route not found" }, 404);
    }
    return json({ error: "not found" }, 404);
  };
})();
