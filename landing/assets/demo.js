/* Strata interactive demo — tab shell + simulated surfaces.
   No dependencies. No network calls. */

(() => {
  "use strict";

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ── Tabs ─────────────────────────────────────────── */

  const tabs = $$(".demo-tab");
  const panes = new Map($$("[data-pane]").map((pane) => [pane.dataset.pane, pane]));
  const modePill = $("#demoModePill");
  const modeText = $("#demoModeText");
  const fullLink = $("#demoFullLink");
  const openTab = $("#demoOpenTab");
  const doctorFrame = $("#doctorFrame");
  const guardianFrame = $("#guardianFrame");
  const lbEdgeFrame = $("#lbEdgeFrame");
  const agentFrame = $("#agentFrame");
  const grafanaFrame = $("#grafanaFrame");
  const kestrelFrame = $("#kestrelFrame");
  const fcbFrame = $("#fcbFrame");
  const frames = [doctorFrame, guardianFrame, lbEdgeFrame, agentFrame, kestrelFrame, fcbFrame, grafanaFrame].filter(Boolean);

  const EXACT = new Set(["doctor", "guardian", "kestrel", "fcb", "lb-edge", "agent"]);

  function currentThemePreference() {
    if (window.StrataTheme) return window.StrataTheme.read();
    return (
      document.documentElement.dataset.themePreference ||
      document.documentElement.dataset.theme ||
      "system"
    );
  }

  function postTheme(frame) {
    if (!frame || !frame.contentWindow) return;
    frame.contentWindow.postMessage(
      { type: "strata-demo-theme", theme: currentThemePreference() },
      location.origin
    );
  }

  function syncThemes() {
    frames.forEach(postTheme);
  }

  // A product UI inside an iframe (Doctor, Guardian, Agent, LB-Edge) emits
  // `strata:themechange` when its own theme picker changes. Adopt that choice
  // for the whole demo instead of letting the next load reset it.
  window.addEventListener("message", (event) => {
    if (event.origin !== location.origin) return;
    const data = event.data;
    if (!data || data.type !== "strata-theme-change") return;
    const theme = data.theme;
    if (window.StrataTheme) {
      window.StrataTheme.apply(theme, true);
    } else {
      if (!theme) return;
      document.documentElement.dataset.theme = theme === "system" ? "midnight" : theme;
      document.documentElement.dataset.themePreference = theme;
    }
    syncThemes();
  });

  function activate(id, options = {}) {
    const { updateHash = true, focus = false } = options;
    if (!panes.has(id)) id = "doctor";

    tabs.forEach((tab) => {
      const active = tab.dataset.target === id;
      tab.classList.toggle("is-active", active);
      tab.setAttribute("aria-selected", String(active));
      tab.tabIndex = active ? 0 : -1;
      if (active && focus) tab.focus();
    });

    panes.forEach((pane, key) => {
      const active = key === id;
      if (pane.classList.contains("demo-frame-pane")) {
        pane.classList.toggle("is-active", active);
      } else {
        pane.hidden = !active;
      }
    });

    if (id === "guardian" && guardianFrame && !guardianFrame.src) {
      guardianFrame.src = guardianFrame.dataset.src;
      guardianFrame.addEventListener("load", () => postTheme(guardianFrame), { once: true });
    }
    if (id === "lb-edge" && lbEdgeFrame && !lbEdgeFrame.src) {
      lbEdgeFrame.src = lbEdgeFrame.dataset.src;
      lbEdgeFrame.addEventListener("load", () => postTheme(lbEdgeFrame), { once: true });
    }
    if (id === "kestrel" && kestrelFrame && !kestrelFrame.src) {
      kestrelFrame.src = kestrelFrame.dataset.src;
      kestrelFrame.addEventListener("load", () => postTheme(kestrelFrame), { once: true });
    }
    if (id === "fcb" && fcbFrame && !fcbFrame.src) {
      fcbFrame.src = fcbFrame.dataset.src;
      fcbFrame.addEventListener("load", () => postTheme(fcbFrame), { once: true });
    }
    if (id === "agent" && agentFrame && !agentFrame.src) {
      agentFrame.src = agentFrame.dataset.src;
      agentFrame.addEventListener("load", () => postTheme(agentFrame), { once: true });
    }

    if (openTab) {
      openTab.href = "/demo/?console=1#" + id;
      openTab.setAttribute("aria-label", "Open the " + id + " demo in a new tab");
    }

    const exact = EXACT.has(id);
    modePill.classList.toggle("is-sim", !exact);
    modeText.textContent = exact
      ? "Sandbox / mock data · exact UI"
      : id === "grafana"
        ? "Grafana mockup · canned data"
        : "Simulated surface";
    const fullHref =
      id === "guardian"
        ? "/demo/guardian/?partition=checkout"
        : id === "lb-edge"
          ? "/demo/lb-edge/"
          : id === "kestrel"
            ? "/demo/kestrel/"
            : id === "fcb"
              ? "/demo/fcb/"
              : id === "agent"
              ? "/demo/agent/"
              : id === "grafana"
              ? "/demo/grafana/"
              : "/demo/doctor/";
    if (exact || id === "grafana") {
      fullLink.hidden = false;
      fullLink.href = fullHref;
      fullLink.setAttribute("aria-label", "Open " + id + " full page");
    } else {
      fullLink.hidden = true;
    }

    if (updateHash) {
      try {
        history.replaceState(null, "", location.pathname + location.search + "#" + id);
      } catch {
        /* ignore */
      }
    }
    if (id === "monofs") drawMonofsSpark();
    if (id === "lb-edge") {
      drawLbSpark();
      const connectionsView = $("#pane-lb-edge .sim-view[data-lb-view='connections']");
      if (connectionsView && !connectionsView.hidden) drawLbConnSpark();
    }
  }

  tabs.forEach((tab) => {
    tab.addEventListener("click", () => activate(tab.dataset.target));
    tab.addEventListener("keydown", (event) => {
      if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
      event.preventDefault();
      const index = tabs.indexOf(tab);
      const next = tabs[(index + (event.key === "ArrowRight" ? 1 : -1) + tabs.length) % tabs.length];
      activate(next.dataset.target, { focus: true });
    });
  });

  if (doctorFrame) doctorFrame.addEventListener("load", () => postTheme(doctorFrame));
  if (guardianFrame) guardianFrame.addEventListener("load", () => postTheme(guardianFrame));
  if (grafanaFrame) grafanaFrame.addEventListener("load", () => postTheme(grafanaFrame));
  if (fcbFrame) fcbFrame.addEventListener("load", () => postTheme(fcbFrame));

  const themeObserver = new MutationObserver(syncThemes);
  themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });

  /* ── Toast ────────────────────────────────────────── */

  let toastNode = null;
  let toastTimer = 0;
  function toast(message) {
    if (!toastNode) {
      toastNode = document.createElement("div");
      toastNode.className = "demo-toast";
      toastNode.setAttribute("role", "status");
      toastNode.setAttribute("aria-live", "polite");
      document.body.appendChild(toastNode);
    }
    toastNode.textContent = message;
    toastNode.classList.add("is-visible");
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => toastNode.classList.remove("is-visible"), 2400);
  }

  /* ── Sparklines ───────────────────────────────────── */

  function sparkline(svg, values, options = {}) {
    if (!svg || !values.length) return;
    const width = options.width || 320;
    const height = options.height || 64;
    const min = Math.min(...values);
    const max = Math.max(...values);
    const span = max - min || 1;
    const step = width / Math.max(1, values.length - 1);
    const points = values.map((v, i) => {
      const x = i * step;
      const y = height - 6 - ((v - min) / span) * (height - 14);
      return [x, y];
    });
    const line = points.map(([x, y], i) => (i ? "L" : "M") + x.toFixed(1) + " " + y.toFixed(1)).join(" ");
    const area = line + " L" + width + " " + height + " L0 " + height + " Z";
    svg.setAttribute("viewBox", "0 0 " + width + " " + height);
    svg.innerHTML =
      '<defs><linearGradient id="demo-spark-fill-' + (svg.id || "x") + '" x1="0" y1="0" x2="0" y2="1">' +
      '<stop offset="0%" stop-color="var(--accent)" stop-opacity=".24"/>' +
      '<stop offset="100%" stop-color="var(--accent)" stop-opacity="0"/>' +
      "</linearGradient></defs>" +
      '<path d="' + area + '" fill="url(#demo-spark-fill-' + (svg.id || "x") + ')"/>' +
      '<path d="' + line + '" fill="none" stroke="var(--accent)" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>';
  }

  const monofsSparkValues = [58, 62, 61, 68, 72, 70, 76, 81, 79, 84, 88, 86, 91, 94, 92, 96, 95, 97];
  function drawMonofsSpark() {
    sparkline($("#monofsSpark"), monofsSparkValues, { height: 64 });
  }

  const lbSparkValues = [42, 48, 45, 61, 58, 70, 66, 78, 74, 82, 77, 86, 83, 91, 88, 95, 90, 98, 93, 102, 97, 105];
  function drawLbSpark() {
    sparkline($("#lbSpark"), lbSparkValues, { height: 120 });
  }
  const lbConnSparkValues = [18, 22, 20, 28, 26, 34, 31, 39, 36, 44, 41, 50, 47, 55, 52, 61, 58, 66, 63, 72, 69, 78];
  function drawLbConnSpark() {
    sparkline($("#lbConnSpark"), lbConnSparkValues, { height: 120 });
  }
  drawMonofsSpark();
  drawLbSpark();

  let initial = "doctor";
  try {
    const hash = (location.hash || "").replace(/^#/, "");
    if (panes.has(hash)) initial = hash;
  } catch {
    /* ignore */
  }
  activate(initial, { updateHash: false });

  /* ── MonoFS simulated surface ─────────────────────── */

  const filePreview = {
    "README.md":
      "# MonoFS\nA distributed, content-addressed workspace fabric.\n\nThis demo is a simulated surface. The file preview is canned data;\nno workspace is mounted and no repository is cloned.",
    "go.mod":
      "module github.com/radryc/monofs\n\ngo 1.26.11\n\nrequire (\n  github.com/radryc/kvs v0.4.2\n  github.com/radryc/cfg v0.9.0\n  google.golang.org/grpc v1.71.0\n)",
    "internal/router/main.go":
      'package router\n\n// Router serves the MonoFS control plane.\nfunc main() {\n  cfg := loadConfig()\n  srv := newRouter(cfg)\n  srv.ListenAndServe()\n}',
    "internal/cas/store.go":
      'package cas\n\n// Store is content-addressed and range-readable.\ntype Store struct {\n  backend Backend\n  index   Index\n}\n\nfunc (s *Store) Get(ctx context.Context, key Key) (Blob, error) {\n  return s.backend.RangeGet(ctx, key)\n}',
    "deploy/partition.yaml":
      "apiVersion: guardian.strata.io/v1\nkind: Partition\nmetadata:\n  name: monofs\nspec:\n  deletionPolicy: orphan\n  reconciliation:\n    mode: auto\n    interval: 2m",
  };

  $$(".mono-file").forEach((button) => {
    button.addEventListener("click", () => {
      $$(".mono-file").forEach((b) => b.classList.remove("is-active"));
      button.classList.add("is-active");
      const preview = $("#monofsPreview");
      if (preview) preview.textContent = filePreview[button.dataset.file] || "# " + button.dataset.file;
    });
  });

  const hydrateBtn = $("#hydrateBtn");
  const hydrateLog = $("#hydrateLog");
  const cacheMeter = $("#cacheMeter");
  const cacheMeterText = $("#cacheMeterText");
  let hydrateTimer = 0;

  const hydrateSteps = [
    "resolve manifest · monofs/strata@main",
    "fetch index shards · 3 objects",
    "range-read pack · 18.4 MB",
    "verify sha256 · ok",
    "predictive prefetch · 42 templates",
    "workspace ready · /workspace/strata",
  ];

  function resetHydration(announce = false) {
    window.clearInterval(hydrateTimer);
    hydrateTimer = 0;
    if (hydrateBtn) {
      hydrateBtn.disabled = false;
      hydrateBtn.textContent = "Hydrate cold workspace";
    }
    if (cacheMeter) cacheMeter.style.width = "96%";
    if (cacheMeterText) cacheMeterText.textContent = "96% resident";
    if (hydrateLog) hydrateLog.innerHTML = '<span class="sim-log-line">ready · prefetcher model rev 42</span>';
    if (announce) toast("Demo state reset.");
  }

  if (hydrateBtn && hydrateLog) {
    hydrateBtn.addEventListener("click", () => {
      if (hydrateBtn.disabled) return;
      hydrateBtn.disabled = true;
      hydrateBtn.textContent = "Hydrating…";
      if (cacheMeter) cacheMeter.style.width = "18%";
      if (cacheMeterText) cacheMeterText.textContent = "18% resident";
      hydrateLog.innerHTML = "";
      let index = 0;
      const total = hydrateSteps.length;
      hydrateTimer = window.setInterval(() => {
        if (index >= total) {
          window.clearInterval(hydrateTimer);
          hydrateTimer = 0;
          hydrateBtn.disabled = false;
          hydrateBtn.textContent = "Hydrate cold workspace";
          if (cacheMeter) cacheMeter.style.width = "100%";
          if (cacheMeterText) cacheMeterText.textContent = "100% resident";
          hydrateLog.insertAdjacentHTML("beforeend", '<span class="sim-log-line is-ok">done · 6 objects materialized</span>');
          toast("Cache hydration simulated — no workspace was mounted.");
          return;
        }
        const pct = Math.round(((index + 1) / total) * 100);
        if (cacheMeter) cacheMeter.style.width = pct + "%";
        if (cacheMeterText) cacheMeterText.textContent = pct + "% resident";
        hydrateLog.insertAdjacentHTML("beforeend", '<span class="sim-log-line">' + hydrateSteps[index] + "</span>");
        hydrateLog.scrollTop = hydrateLog.scrollHeight;
        index += 1;
      }, reduceMotion ? 220 : 520);
    });
  }

  const monofsPanels = new Map($$("[data-monofs-view-panel]").map((panel) => [panel.dataset.monofsViewPanel, panel]));
  const monofsTitle = $("#monofsTopbarTitle");
  const monofsTitles = {
    dashboard: "Dashboard",
    repositories: "Repositories",
    ci: "CI / CD",
    cache: "Cache",
    replication: "Replication",
  };

  function activateMonofsView(name) {
    const target = monofsPanels.has(name) ? name : "dashboard";
    $$("[data-monofs-view]").forEach((button) => {
      button.classList.toggle("is-active", button.dataset.monofsView === target);
    });
    monofsPanels.forEach((panel, key) => {
      const active = key === target;
      panel.hidden = !active;
      panel.classList.toggle("is-active", active);
    });
    if (monofsTitle) monofsTitle.textContent = "MonoFS / " + (monofsTitles[target] || "Dashboard");
    if (target === "dashboard") drawMonofsSpark();
  }

  $$("[data-monofs-view]").forEach((button) => {
    button.addEventListener("click", () => activateMonofsView(button.dataset.monofsView));
  });

  const repoFilter = $("#monofsRepoFilter");
  if (repoFilter) {
    repoFilter.addEventListener("input", () => {
      const q = repoFilter.value.trim().toLowerCase();
      $$("#monofsRepoTable tbody tr").forEach((row) => {
        row.style.display = !q || row.textContent.toLowerCase().includes(q) ? "" : "none";
      });
    });
  }

  const repoTable = $("#monofsRepoTable");
  if (repoTable) {
    repoTable.addEventListener("click", (event) => {
      const button = event.target instanceof Element ? event.target.closest("[data-repo-action]") : null;
      if (!button) return;
      toast(button.dataset.repoAction === "check"
        ? "Repository check queued (simulated)."
        : "Rebalance started (simulated).");
    });
  }

  // Non-MonoFS simulated sidebars scroll to the relevant block.
  $$(".sim-nav-item:not([data-monofs-view])").forEach((button) => {
    button.addEventListener("click", () => {
      const pane = button.closest("[data-pane]");
      if (pane?.dataset.pane === "lb-edge") {
        setLbView(button);
        return;
      }
      if (pane?.dataset.pane === "agent") {
        setAgentView(button);
        return;
      }
      $$(".sim-nav-item", pane || document).forEach((b) => b.classList.remove("is-active"));
      button.classList.add("is-active");
    });
  });

  /* ── LB-Edge simulated surface ────────────────────── */

  function setLbView(button) {
    const pane = $("#pane-lb-edge");
    if (!pane || !button) return;
    const view = button.dataset.lbView || "routes";
    const label = button.textContent.trim() || "Routes";
    $$(".sim-nav-item", pane).forEach((item) => item.classList.toggle("is-active", item === button));
    $$(".sim-view", pane).forEach((section) => {
      section.hidden = section.dataset.lbView !== view;
    });
    const topbar = $("#lbTopbar");
    if (topbar) topbar.textContent = "LB-Edge / " + label;
    if (view === "routes") drawLbSpark();
    if (view === "connections") drawLbConnSpark();
  }

  function updateRouteViews(routeKey, draining) {
    if (!routeKey) return;
    const prometheus = routeKey === "prometheus";
    const upstreamLabel = draining ? "draining" : prometheus ? "degraded" : "healthy";
    const upstreamClass = draining || prometheus ? "sim-status-warn" : "sim-status-ok";
    const connectionLabel = draining ? "draining" : prometheus ? "draining" : "active";
    const connectionClass = draining || prometheus ? "sim-status-warn" : "sim-status-ok";
    const routeRow = $(`#lbRouteTable tr[data-route="${routeKey}"]`);
    if (routeRow) {
      routeRow.classList.toggle("is-draining", draining);
      const status = routeRow.querySelector(".sim-status");
      if (status) {
        status.className = "sim-status " + (draining ? "sim-status-warn" : "sim-status-ok");
        status.textContent = draining ? "draining" : "healthy";
      }
      const button = routeRow.querySelector("[data-drain]");
      if (button) {
        button.textContent = draining ? "Restore" : "Drain";
        button.setAttribute("aria-label", draining ? "Restore route" : "Drain route");
      }
    }
    const upstreamRow = $(`[data-upstream="${routeKey}"]`);
    if (upstreamRow) {
      upstreamRow.classList.toggle("is-draining", draining);
      const status = upstreamRow.querySelector(".sim-status");
      if (status) {
        status.className = "sim-status " + upstreamClass;
        status.textContent = upstreamLabel;
      }
      const button = upstreamRow.querySelector("[data-drain]");
      if (button) {
        button.textContent = draining ? "Restore" : "Drain";
        button.setAttribute("aria-label", draining ? "Restore route" : "Drain route");
      }
    }
    const connection = $(`[data-conn-route="${routeKey}"] .sim-status`);
    if (connection) {
      connection.className = "sim-status " + connectionClass;
      connection.textContent = connectionLabel;
    }
  }

  const lbHealthy = $("#lbHealthy");
  const lbConnections = $("#lbConnections");
  let lbConnectionsValue = 8421;

  function updateLbKpis() {
    const rows = $$("#lbRouteTable tbody tr");
    const drained = rows.filter((row) => row.classList.contains("is-draining")).length;
    if (lbHealthy) lbHealthy.textContent = (13 - drained) + " / 14";
    const upstreamHealthy = $("#lbUpstreamHealthy");
    if (upstreamHealthy) upstreamHealthy.textContent = (13 - drained) + " / 14";
    if (lbConnections) lbConnections.textContent = lbConnectionsValue.toLocaleString("en-US");
  }

  $$("#lbRouteTable [data-drain], #lbUpstreamsTable [data-drain]").forEach((button) => {
    button.addEventListener("click", () => {
      const row = button.closest("tr");
      if (!row) return;
      const draining = row.classList.toggle("is-draining");
      const status = row.querySelector(".sim-status");
      if (draining) {
        button.textContent = "Restore";
        button.setAttribute("aria-label", "Restore route");
        if (status) {
          status.className = "sim-status sim-status-warn";
          status.textContent = "draining";
        }
        lbConnectionsValue = Math.max(0, lbConnectionsValue - 1400);
        toast("Route drained (simulated). No traffic was changed.");
      } else {
        button.textContent = "Drain";
        button.setAttribute("aria-label", "Drain route");
        if (status) {
          status.className = "sim-status sim-status-ok";
          status.textContent = "healthy";
        }
        lbConnectionsValue = Math.min(9800, lbConnectionsValue + 1400);
        toast("Route restored (simulated).");
      }
      updateLbKpis();
      updateRouteViews(row.dataset.route, draining);
    });
  });

  function resetLb() {
    $$("#lbRouteTable tbody tr").forEach((row) => {
      row.classList.remove("is-draining");
      const status = row.querySelector(".sim-status");
      if (status) {
        status.className = "sim-status sim-status-ok";
        status.textContent = "healthy";
      }
      const button = row.querySelector("[data-drain]");
      if (button) {
        button.textContent = "Drain";
        button.setAttribute("aria-label", "Drain route");
      }
    });
    $$("[data-upstream]").forEach((row) => {
      row.classList.remove("is-draining");
      const status = row.querySelector(".sim-status");
      if (status) {
        const degraded = row.dataset.upstream === "prometheus";
        status.className = "sim-status " + (degraded ? "sim-status-warn" : "sim-status-ok");
        status.textContent = degraded ? "degraded" : "healthy";
      }
      const button = row.querySelector("[data-drain]");
      if (button) {
        button.textContent = "Drain";
        button.setAttribute("aria-label", "Drain route");
      }
    });
    $$("[data-conn-route]").forEach((row) => {
      const status = row.querySelector(".sim-status");
      if (!status) return;
      const draining = row.dataset.connRoute === "prometheus";
      status.className = "sim-status " + (draining ? "sim-status-warn" : "sim-status-ok");
      status.textContent = draining ? "draining" : "active";
    });
    lbConnectionsValue = 8421;
    updateLbKpis();
    drawLbSpark();
    setLbView($('#pane-lb-edge .sim-nav-item[data-lb-view="routes"]'));
  }

  let lbTimer = window.setInterval(() => {
    if (document.hidden) return;
    lbConnectionsValue = Math.max(4200, Math.min(9900, lbConnectionsValue + Math.round((Math.random() - 0.45) * 160)));
    updateLbKpis();
  }, 3200);

  /* ── Agent / Nightwatch simulated surface ─────────── */

  const nwPane = $("#pane-agent");
  const nwIncidentButtons = $$("[data-nw-incident]", nwPane || document);
  const nwTitle = $("#nwTitle");
  const nwPartition = $("#nwPartition");
  const nwRoot = $("#nwRoot");
  const nwConfidence = $("#nwConfidence");
  const nwConfBar = $("#nwConfBar");
  const nwSummary = $("#nwSummary");
  const nwRecommendation = $("#nwRecommendation");
  const nwSeverity = $("#nwSeverity");
  const nwStatus = $("#nwStatus");

  function setAgentView(button) {
    const pane = $("#pane-agent");
    if (!pane || !button) return;
    const view = button.dataset.agentView || "nightwatch";
    const label = button.dataset.agentLabel || button.textContent.trim();
    $$(".sim-nav-item", pane).forEach((item) => item.classList.toggle("is-active", item === button));
    $$(".sim-view", pane).forEach((section) => {
      section.hidden = section.dataset.agentView !== view;
    });
    const topbar = $("#agentTopbar");
    if (topbar) topbar.textContent = "Agent / " + label;
  }

  function selectNwIncident(button) {
    if (!button) return;
    nwIncidentButtons.forEach((item) => item.classList.toggle("is-active", item === button));
    const data = button.dataset;
    if (nwTitle) nwTitle.textContent = data.title || "";
    if (nwPartition) nwPartition.textContent = data.partition || "";
    if (nwRoot) nwRoot.textContent = data.root || "";
    if (nwConfidence) nwConfidence.textContent = (data.confidence || "0") + "%";
    if (nwConfBar) nwConfBar.style.width = (data.confidence || "0") + "%";
    if (nwSummary) nwSummary.textContent = data.summary || "";
    if (nwRecommendation) nwRecommendation.textContent = data.recommendation || "";
    if (nwSeverity) {
      nwSeverity.className = "sim-status " + (data.severity === "critical" ? "sim-status-bad" : "sim-status-warn");
      nwSeverity.textContent = data.severity || "warning";
    }
    if (nwStatus) {
      nwStatus.className = "sim-status " + (data.status === "investigating" ? "sim-status-warn" : "");
      nwStatus.textContent = data.status || "open";
    }
  }

  nwIncidentButtons.forEach((button) => {
    button.addEventListener("click", () => selectNwIncident(button));
  });

  if (nwPane) {
    nwPane.addEventListener("click", (event) => {
      const target = event.target instanceof Element ? event.target : null;
      if (!target) return;

      const reinvestigate = target.closest("[data-nw-reinvestigate]");
      if (reinvestigate instanceof HTMLButtonElement) {
        if (reinvestigate.disabled) return;
        const label = reinvestigate.textContent;
        reinvestigate.disabled = true;
        reinvestigate.textContent = "Investigating…";
        window.setTimeout(() => {
          reinvestigate.disabled = false;
          reinvestigate.textContent = label;
          toast("Nightwatch re-investigation completed (simulated).");
        }, reduceMotion ? 300 : 1500);
        return;
      }

      const tab = target.closest("[data-nw-tab]");
      if (tab) {
        $$("[data-nw-tab]", nwPane).forEach((b) => b.classList.toggle("is-active", b === tab));
        $$("[data-nw-timeline]", nwPane).forEach((list) => {
          list.hidden = list.dataset.nwTimeline !== tab.dataset.nwTab;
        });
        return;
      }

      const filter = target.closest("[data-nw-evidence]");
      if (filter) {
        const kind = filter.dataset.nwEvidence;
        $$("[data-nw-evidence]", nwPane).forEach((b) => b.classList.toggle("is-active", b === filter));
        $$("[data-nw-ev-kind]", nwPane).forEach((item) => {
          item.hidden = kind !== "all" && item.dataset.nwEvKind !== kind;
        });
        return;
      }

      if (target.closest("[data-nw-refresh]")) {
        toast("Nightwatch refreshed (simulated).");
        return;
      }
      if (target.closest("[data-nw-otto]")) {
        toast("Otto chat would open with the investigation context (simulated).");
        return;
      }
      if (target.closest("[data-nw-steve]")) {
        toast("Software Steve would draft a reviewable workspace diff (simulated).");
        return;
      }
      if (target.closest("[data-nw-related]")) {
        const edge = nwIncidentButtons.find((button) => button.dataset.nwIncident === "edge");
        if (edge) {
          selectNwIncident(edge);
          toast("Selected related incident inc-edge-upstream.");
        }
        return;
      }
      if (target.closest("[data-agent-open-incident]")) {
        const key = target.closest("[data-agent-open-incident]").dataset.agentOpenIncident;
        const nav = $('#pane-agent .sim-nav-item[data-agent-view="nightwatch"]');
        if (nav) setAgentView(nav);
        const incident = nwIncidentButtons.find((button) => button.dataset.nwIncident === key);
        if (incident) selectNwIncident(incident);
        return;
      }
      if (target.closest("[data-agent-open-session]")) {
        toast("Chat sessions are available in the real Agent UI (simulated).");
        return;
      }
      if (target.closest("[data-agent-refresh]")) {
        toast("Agent status refreshed (simulated).");
        return;
      }
      if (target.closest("[data-agent-terminal]")) {
        toast("Terminal shell is simulated in this demo.");
        return;
      }
      if (target.closest("[data-agent-approve]")) {
        toast("Approval recorded (simulated). No deployment was triggered.");
        return;
      }
      if (target.closest("[data-agent-deny]")) {
        toast("Approval denied (simulated).");
        return;
      }
      const deepLink = target.closest("[data-nw-link]");
      if (deepLink) {
        toast((deepLink.dataset.nwLink || "Deep link") + " opened in the product UI (simulated).");
      }
    });
  }

  function resetAgent() {
    setAgentView($('#pane-agent .sim-nav-item[data-agent-view="nightwatch"]'));
    const first = nwIncidentButtons[0];
    if (first) selectNwIncident(first);
    if (nwPane) {
      $$("[data-nw-tab]", nwPane).forEach((b) => b.classList.toggle("is-active", b.dataset.nwTab === "telemetry"));
      $$("[data-nw-timeline]", nwPane).forEach((list) => { list.hidden = list.dataset.nwTimeline !== "telemetry"; });
      $$("[data-nw-evidence]", nwPane).forEach((b) => b.classList.toggle("is-active", b.dataset.nwEvidence === "all"));
      $$("[data-nw-ev-kind]", nwPane).forEach((item) => { item.hidden = false; });
    }
  }

  /* ── Reset + guide ────────────────────────────────── */

  function reloadFrame(frame) {
    if (!frame) return;
    const src = frame.getAttribute("src") || frame.dataset.src;
    if (!src) return;
    frame.setAttribute("src", src);
  }

  const resetButton = $("#demoReset");
  if (resetButton) {
    resetButton.addEventListener("click", () => {
      reloadFrame(doctorFrame);
      if (guardianFrame && guardianFrame.getAttribute("src")) reloadFrame(guardianFrame);
      if (lbEdgeFrame && lbEdgeFrame.getAttribute("src")) reloadFrame(lbEdgeFrame);
      if (agentFrame && agentFrame.getAttribute("src")) reloadFrame(agentFrame);
      if (kestrelFrame && kestrelFrame.getAttribute("src")) reloadFrame(kestrelFrame);
      if (fcbFrame && fcbFrame.getAttribute("src")) reloadFrame(fcbFrame);
      resetHydration();
      resetLb();
      resetAgent();
      activateMonofsView("dashboard");
      const filter = $("#monofsRepoFilter");
      if (filter) filter.value = "";
      $$("#monofsRepoTable tbody tr").forEach((row) => { row.style.display = ""; });
      toast("Demo reset. Reloading the real frontends…");
    });
  }

  const guideLink = $("#demoGuideLink");
  const notes = $("#demo-notes");
  if (guideLink && notes) {
    guideLink.addEventListener("click", () => {
      notes.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
    });
  }
  const guideClose = $("#demoGuideClose");
  if (guideClose) {
    guideClose.addEventListener("click", () => {
      const consoleSection = $(".demo-console");
      if (consoleSection) consoleSection.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
    });
  }

  /* Reset simulation state if the page is restored from bfcache. */
  window.addEventListener("pageshow", (event) => {
    if (event.persisted) {
      resetHydration();
      resetLb();
      resetAgent();
    }
  });
})();
