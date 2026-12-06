/* Grafana-style mockup for the Strata hub demo.
 *
 * Everything on this page is deterministic canned data. The point is to show
 * how Doctor's Prometheus / Loki / Tempo compatible APIs look when queried by
 * stock Grafana panels — no custom plugin, no backend, no network calls.
 */
(() => {
  "use strict";

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const SERIES_COLORS = [
    "var(--strata-chart-1)",
    "var(--strata-chart-2)",
    "var(--strata-chart-3)",
    "var(--strata-chart-4)",
    "var(--strata-chart-5)",
    "var(--strata-chart-6)",
  ];

  let seed = 42;
  function rand() {
    seed = (seed * 9301 + 49297) % 233280;
    return seed / 233280;
  }

  /* ── Chart helpers ────────────────────────────────────────────────── */

  function series(n, base, amplitude, trend, wobble) {
    const out = [];
    for (let i = 0; i < n; i++) {
      const noise = (rand() - 0.5) * amplitude * 0.55;
      const wave = Math.sin(i * 0.55 + wobble) * amplitude;
      out.push(Math.max(0, base + trend * i + wave + noise));
    }
    return out;
  }

  function pathFor(values, width, height, min, max, pad) {
    const span = max - min || 1;
    const step = width / Math.max(1, values.length - 1);
    return values
      .map((v, i) => {
        const x = pad.left + i * ((width - pad.left - pad.right) / Math.max(1, values.length - 1));
        const y = pad.top + (height - pad.top - pad.bottom) * (1 - (v - min) / span);
        return (i ? "L" : "M") + x.toFixed(1) + " " + y.toFixed(1);
      })
      .join(" ");
  }

  function niceMax(value) {
    if (value <= 0) return 1;
    const power = Math.pow(10, Math.floor(Math.log10(value)));
    const scaled = value / power;
    const step = scaled <= 1 ? 1 : scaled <= 2 ? 2 : scaled <= 5 ? 5 : 10;
    return step * power;
  }

  function drawLineChart(svg, config) {
    if (!svg) return;
    const width = 760;
    const height = 220;
    const pad = { top: 12, right: 10, bottom: 24, left: 38 };
    const values = config.series.flatMap((s) => s.values);
    const max = niceMax(Math.max(...values, 1) * 1.08);
    const min = 0;
    const plotW = width - pad.left - pad.right;
    const plotH = height - pad.top - pad.bottom;

    const gridlines = [];
    for (let i = 0; i <= 4; i++) {
      const y = pad.top + (plotH * i) / 4;
      const value = max - ((max - min) * i) / 4;
      gridlines.push(
        '<line class="gf-gridline" x1="' + pad.left + '" y1="' + y.toFixed(1) + '" x2="' + (width - pad.right) + '" y2="' + y.toFixed(1) + '"/>' +
          '<text x="' + (pad.left - 6) + '" y="' + (y + 3).toFixed(1) + '" text-anchor="end">' + fmtAxis(value, config.unit) + "</text>"
      );
    }

    const labels = config.labels || [];
    const labelNodes = labels
      .map((label, i) => {
        if (labels.length > 8 && i % 2 !== 0) return "";
        const x = pad.left + (plotW * i) / Math.max(1, labels.length - 1);
        return '<text x="' + x.toFixed(1) + '" y="' + (height - 6) + '" text-anchor="middle">' + esc(label) + "</text>";
      })
      .join("");

    const paths = config.series
      .map((s, index) => {
        if (s.off) return "";
        const d = pathFor(s.values, width, height, min, max, pad);
        const color = SERIES_COLORS[index % SERIES_COLORS.length];
        const area =
          s.area !== false
            ? '<path d="' + d + " L" + (width - pad.right) + " " + (height - pad.bottom) + " L" + pad.left + " " + (height - pad.bottom) + ' Z" fill="' + color + '" opacity="0.10"/>'
            : "";
        return area + '<path d="' + d + '" fill="none" stroke="' + color + '" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>';
      })
      .join("");

    svg.setAttribute("viewBox", "0 0 " + width + " " + height);
    svg.innerHTML =
      '<line class="gf-axis" x1="' + pad.left + '" y1="' + pad.top + '" x2="' + pad.left + '" y2="' + (height - pad.bottom) + '"/>' +
      '<line class="gf-axis" x1="' + pad.left + '" y1="' + (height - pad.bottom) + '" x2="' + (width - pad.right) + '" y2="' + (height - pad.bottom) + '"/>' +
      gridlines.join("") +
      paths +
      labelNodes;
  }

  function fmtAxis(value, unit) {
    if (value >= 1000) return (value / 1000).toFixed(value >= 10000 ? 0 : 1) + "k";
    if (value >= 10) return Math.round(value) + (unit === "%" ? "%" : "");
    return value.toFixed(1) + (unit === "%" ? "%" : "");
  }

  function drawSpark(svg, values, color) {
    if (!svg) return;
    const w = 240;
    const h = 34;
    const min = Math.min(...values);
    const max = Math.max(...values);
    const span = max - min || 1;
    const pts = values.map((v, i) => {
      const x = (i / Math.max(1, values.length - 1)) * w;
      const y = h - 3 - ((v - min) / span) * (h - 8);
      return [x, y];
    });
    const line = pts.map(([x, y], i) => (i ? "L" : "M") + x.toFixed(1) + " " + y.toFixed(1)).join(" ");
    const area = line + " L" + w + " " + h + " L0 " + h + " Z";
    svg.setAttribute("viewBox", "0 0 " + w + " " + h);
    svg.innerHTML =
      '<path d="' + area + '" fill="' + color + '" opacity="0.12"/>' +
      '<path d="' + line + '" fill="none" stroke="' + color + '" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>';
  }

  function renderLegend(node, seriesList) {
    if (!node) return;
    node.innerHTML = seriesList
      .map(
        (s, i) =>
          '<button type="button" data-gf-series="' +
          i +
          '" class="' +
          (s.off ? "is-off" : "") +
          '" style="color:' +
          SERIES_COLORS[i % SERIES_COLORS.length] +
          '"><i></i><span style="color:var(--strata-text-secondary)">' +
          esc(s.name) +
          "</span></button>"
      )
      .join("");
  }

  /* ── Range handling ───────────────────────────────────────────────── */

  const RANGES = {
    "5m": { points: 12, step: "30s", spread: 5 },
    "30m": { points: 16, step: "2m", spread: 30 },
    "1h": { points: 16, step: "5m", spread: 60 },
    "6h": { points: 16, step: "30m", spread: 360 },
  };

  function labelsFor(range) {
    const cfg = RANGES[range] || RANGES["30m"];
    const now = new Date();
    const out = [];
    for (let i = cfg.points - 1; i >= 0; i--) {
      const d = new Date(now.getTime() - i * parseStep(cfg.step));
      out.push(formatClock(d, range));
    }
    return out;
  }

  function parseStep(step) {
    const n = parseInt(step, 10);
    if (step.endsWith("s")) return n * 1000;
    if (step.endsWith("h")) return n * 3600 * 1000;
    return n * 60 * 1000;
  }

  function formatClock(date, range) {
    const hh = String(date.getHours()).padStart(2, "0");
    const mm = String(date.getMinutes()).padStart(2, "0");
    if (range === "6h") return hh + ":" + mm;
    return hh + ":" + mm;
  }

  /* ── State ────────────────────────────────────────────────────────── */

  let range = "30m";
  let reqSeries = [];
  let latSeries = [];
  let sparks = {};

  function buildData() {
    const n = (RANGES[range] || RANGES["30m"]).points;
    seed = range === "5m" ? 7 : range === "1h" ? 19 : range === "6h" ? 31 : 42;

    reqSeries = [
      { name: "doctor-query", values: series(n, 620, 120, 4, 0.2), off: false },
      { name: "doctor-ingest", values: series(n, 360, 90, 2, 1.6), off: false },
      { name: "guardian-api", values: series(n, 180, 55, 1, 3.1), off: false },
    ];
    latSeries = [
      { name: "p50", values: series(n, 46, 8, 0.3, 0.8), off: false, area: false },
      { name: "p95", values: series(n, 214, 26, 1.1, 2.4), off: false },
      { name: "p99", values: series(n, 390, 46, 1.8, 4.2), off: false, area: false },
    ];
    sparks = {
      req: series(18, 980, 120, 12, 0.5),
      err: series(18, 0.24, 0.05, -0.002, 1.9),
      lat: series(18, 206, 18, 0.8, 3.3),
      spans: series(18, 44000, 4000, 220, 2.1),
      logs: series(18, 300, 24, 1.2, 4.6),
    };
  }

  function renderCharts() {
    const labels = labelsFor(range);
    drawLineChart($("#gfReqChart"), { series: reqSeries, labels, unit: "req" });
    drawLineChart($("#gfLatChart"), { series: latSeries, labels, unit: "ms" });
    renderLegend($("#gfReqLegend"), reqSeries);
    renderLegend($("#gfLatLegend"), latSeries);
    drawSpark($("#gfSparkReq"), sparks.req, "var(--strata-chart-1)");
    drawSpark($("#gfSparkErr"), sparks.err, "var(--strata-chart-5)");
    drawSpark($("#gfSparkLat"), sparks.lat, "var(--strata-chart-4)");
    drawSpark($("#gfSparkSpans"), sparks.spans, "var(--strata-chart-2)");
    drawSpark($("#gfSparkLogs"), sparks.logs, "var(--strata-chart-3)");
    renderKpis();
  }

  function renderKpis() {
    const last = (arr) => arr[arr.length - 1];
    const req = Math.round(last(sparks.req));
    const err = last(sparks.err);
    const lat = Math.round(last(sparks.lat));
    const spans = last(sparks.spans);
    const logs = Math.round(last(sparks.logs));
    setKpi("req", req >= 1000 ? (req / 1000).toFixed(2) + "k" : String(req));
    setKpi("err", err.toFixed(2) + "<small>%</small>");
    setKpi("lat", lat + "<small>ms</small>");
    setKpi("spans", (spans / 1000).toFixed(1) + "k");
    setKpi("logs", String(logs));
  }

  function setKpi(name, html) {
    const node = $('[data-kpi="' + name + '"]');
    if (node) node.innerHTML = html;
  }

  /* ── Logs, errors, traces ─────────────────────────────────────────── */

  const LOGS = [
    { t: "12:41:08", level: "info", msg: "doctor-query span completed <em>GET /v1/traces</em> 214ms · trace 9f21c4" },
    { t: "12:41:02", level: "info", msg: "guardian rollout <em>agent/lagent-backend</em> healthy @ 20261206-1433" },
    { t: "12:40:57", level: "warn", msg: "doctor-ingest queue depth 1.8k · backpressure applied for 2.4s" },
    { t: "12:40:49", level: "info", msg: "loki stream <em>monofs/router</em> flushed 12.4 MB to MonoFS logengine" },
    { t: "12:40:41", level: "error", msg: "lb-edge upstream <em>node-c:9000</em> reset connection; retry succeeded" },
    { t: "12:40:33", level: "info", msg: "tempo batch committed · 48.2k spans · 6 services" },
    { t: "12:40:20", level: "warn", msg: "doctor-rules evaluation slow: 84ms (threshold 50ms)" },
    { t: "12:40:12", level: "info", msg: "guardian reconcile fcm-bridge · 3 intents healthy" },
    { t: "12:40:04", level: "info", msg: "prometheus scrape <em>monofs-router</em> 200 · 18.4ms" },
    { t: "12:39:58", level: "error", msg: "clickhouse insert retry 1/3 · audit.events (recovered)" },
  ];

  function renderLogs(level) {
    const list = $("#gfLogList");
    if (!list) return;
    const rows = LOGS.filter((l) => level === "all" || l.level === level);
    list.innerHTML = rows
      .map(
        (l) =>
          '<div class="gf-log-row"><span class="gf-log-time">' +
          l.t +
          '</span><span class="gf-log-level ' +
          l.level +
          '">' +
          l.level +
          '</span><span class="gf-log-msg">' +
          l.msg +
          "</span></div>"
      )
      .join("");
  }

  const ERRORS = [
    { name: "doctor-ingest", value: 14 },
    { name: "lb-edge", value: 9 },
    { name: "doctor-query", value: 5 },
    { name: "guardian-api", value: 3 },
    { name: "monofs-router", value: 2 },
  ];

  function renderErrors() {
    const node = $("#gfErrBars");
    if (!node) return;
    const max = Math.max(...ERRORS.map((e) => e.value), 1);
    node.innerHTML = ERRORS.map(
      (e) =>
        '<div class="gf-bar-row"><span>' +
        esc(e.name) +
        '</span><span class="gf-bar-track"><span class="gf-bar-fill" style="width:' +
        ((e.value / max) * 100).toFixed(0) +
        '%"></span></span><b>' +
        e.value +
        "</b></div>"
    ).join("");
  }

  const TRACES = [
    {
      id: "9f21c4a8b7e10d32",
      service: "doctor-query",
      duration: "214 ms",
      spans: 12,
      status: "ok",
      root: "GET /v1/traces",
      waterfall: [
        ["GET /v1/traces", 0, 100, "214ms"],
        ["authz.check", 2, 12, "21ms"],
        ["query.plan", 16, 30, "58ms"],
        ["logengine.scan", 50, 34, "66ms"],
        ["tempo.merge", 84, 14, "27ms"],
        ["json.encode", 98, 2, "4ms"],
      ],
    },
    {
      id: "3c77be01d94f2a55",
      service: "doctor-ingest",
      duration: "48 ms",
      spans: 8,
      status: "ok",
      root: "POST /v1/otlp/v1/traces",
      waterfall: [
        ["POST /v1/otlp/v1/traces", 0, 100, "48ms"],
        ["otlp.decode", 4, 16, "8ms"],
        ["span.batch", 20, 42, "20ms"],
        ["wal.append", 62, 30, "14ms"],
        ["ack", 92, 8, "4ms"],
      ],
    },
    {
      id: "b18d2ee4c0719f60",
      service: "guardian-api",
      duration: "132 ms",
      spans: 15,
      status: "warn",
      root: "POST /v1/partitions/agent/reconcile",
      waterfall: [
        ["POST /reconcile", 0, 100, "132ms"],
        ["policy.check", 3, 14, "18ms"],
        ["plan.diff", 17, 36, "48ms"],
        ["k8s.apply", 53, 40, "52ms"],
        ["audit.write", 93, 7, "9ms"],
      ],
    },
    {
      id: "c40a9b1182d3e77a",
      service: "lb-edge",
      duration: "19 ms",
      spans: 5,
      status: "ok",
      root: "dial node-c:9000",
      waterfall: [
        ["dial node-c:9000", 0, 100, "19ms"],
        ["resolve", 4, 18, "3ms"],
        ["tls.handshake", 22, 40, "8ms"],
        ["forward", 62, 38, "7ms"],
      ],
    },
    {
      id: "77e2f0c9a4b18d13",
      service: "monofs-router",
      duration: "22 ms",
      spans: 9,
      status: "ok",
      root: "GET /api/partitions",
      waterfall: [
        ["GET /api/partitions", 0, 100, "22ms"],
        ["kvs.get", 3, 34, "7ms"],
        ["cache.lookup", 37, 22, "5ms"],
        ["policy.filter", 59, 28, "6ms"],
        ["render", 87, 13, "3ms"],
      ],
    },
  ];

  function renderTraces() {
    const body = $("#gfTraceRows");
    if (!body) return;
    body.innerHTML = TRACES.map(
      (t, i) =>
        '<tr data-gf-trace="' +
        i +
        '"><td><code>' +
        t.id.slice(0, 12) +
        "…</code></td><td>" +
        esc(t.service) +
        "</td><td>" +
        t.duration +
        "</td><td>" +
        t.spans +
        '</td><td><span class="gf-status ' +
        (t.status === "warn" ? "warn" : "ok") +
        '">' +
        (t.status === "warn" ? "degraded" : "ok") +
        "</span></td></tr>"
    ).join("");
  }

  function openTrace(index) {
    const trace = TRACES[index];
    if (!trace) return;
    const meta = $("#gfDrawerMeta");
    const waterfall = $("#gfWaterfall");
    if (meta) {
      meta.innerHTML =
        '<span class="gf-tag">' +
        esc(trace.service) +
        '</span><span class="gf-tag">' +
        trace.spans +
        ' spans</span><span class="gf-tag">' +
        trace.duration +
        '</span><span class="gf-tag">trace ' +
        esc(trace.id.slice(0, 12)) +
        "…</span>";
    }
    if (waterfall) {
      const minStart = Math.min(...trace.waterfall.map((w) => w[1]));
      const maxEnd = Math.max(...trace.waterfall.map((w) => w[1] + w[2]));
      const span = maxEnd - minStart || 1;
      waterfall.innerHTML = trace.waterfall
        .map(([name, start, width, dur]) => {
          const left = ((start - minStart) / span) * 100;
          const w = Math.max(2, (width / span) * 100);
          return (
            '<div class="gf-span"><span class="gf-span-name">' +
            esc(name) +
            '</span><span class="gf-span-track"><span class="gf-span-bar" style="left:' +
            left.toFixed(1) +
            "%;width:" +
            w.toFixed(1) +
            '%"></span></span><span class="gf-span-dur">' +
            dur +
            "</span></div>"
          );
        })
        .join("");
    }
    const drawer = $("#gfDrawer");
    if (drawer) drawer.hidden = false;
  }

  function closeDrawer() {
    const drawer = $("#gfDrawer");
    if (drawer) drawer.hidden = true;
  }

  /* ── UI wiring ────────────────────────────────────────────────────── */

  let toastNode = null;
  let toastTimer = 0;
  function toast(message) {
    if (!toastNode) {
      toastNode = document.createElement("div");
      toastNode.className = "gf-toast";
      toastNode.setAttribute("role", "status");
      toastNode.setAttribute("aria-live", "polite");
      document.body.appendChild(toastNode);
    }
    toastNode.textContent = message;
    toastNode.classList.add("is-visible");
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => toastNode.classList.remove("is-visible"), 2200);
  }

  function markUpdated() {
    const node = $("#gfUpdated");
    if (!node) return;
    const now = new Date();
    node.textContent = "updated " + String(now.getHours()).padStart(2, "0") + ":" + String(now.getMinutes()).padStart(2, "0") + ":" + String(now.getSeconds()).padStart(2, "0");
  }

  function refresh() {
    seed += 17;
    buildData();
    renderCharts();
    markUpdated();
    toast("Dashboard refreshed · canned data");
  }

  function bind() {
    const rangeSelect = $("#gfRange");
    if (rangeSelect) {
      rangeSelect.value = range;
      rangeSelect.addEventListener("change", () => {
        range = rangeSelect.value;
        buildData();
        renderCharts();
        markUpdated();
      });
    }

    const refreshBtn = $("#gfRefresh");
    if (refreshBtn) refreshBtn.addEventListener("click", refresh);

    const addPanel = $("#gfAddPanel");
    if (addPanel) addPanel.addEventListener("click", () => toast("Panel editor is outside this mockup"));

    const themeSelect = $("#themeSelect");
    if (themeSelect) {
      if (window.StrataTheme) themeSelect.value = window.StrataTheme.read();
      themeSelect.addEventListener("change", () => {
        if (window.StrataTheme) window.StrataTheme.apply(themeSelect.value, true);
      });
    }

    $$("[data-gf-dashboard]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const dashboard = btn.dataset.gfDashboard;
        if (dashboard === "doctor") return;
        toast("Only Doctor · Golden Signals is wired in this mockup");
      });
    });

    $$("[data-gf-ds]").forEach((row) => {
      row.addEventListener("click", () => toast("Doctor " + row.dataset.gfDs + " datasource · 200 OK · mockup"));
    });

    $$("#gfReqLegend [data-gf-series]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const i = Number(btn.dataset.gfSeries);
        if (!reqSeries[i]) return;
        reqSeries[i].off = !reqSeries[i].off;
        renderCharts();
      });
    });

    $$("#gfLatLegend [data-gf-series]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const i = Number(btn.dataset.gfSeries);
        if (!latSeries[i]) return;
        latSeries[i].off = !latSeries[i].off;
        renderCharts();
      });
    });

    $$("#gfLogFilters [data-gf-level]").forEach((btn) => {
      btn.addEventListener("click", () => {
        $$("#gfLogFilters .gf-log-filter").forEach((b) => b.classList.toggle("is-active", b === btn));
        renderLogs(btn.dataset.gfLevel);
      });
    });

    const traceRows = $("#gfTraceRows");
    if (traceRows) {
      traceRows.addEventListener("click", (event) => {
        const row = event.target.closest("[data-gf-trace]");
        if (row) openTrace(Number(row.dataset.gfTrace));
      });
    }

    const drawerClose = $("#gfDrawerClose");
    if (drawerClose) drawerClose.addEventListener("click", closeDrawer);
    const drawer = $("#gfDrawer");
    if (drawer) {
      drawer.addEventListener("click", (event) => {
        if (event.target === drawer) closeDrawer();
      });
    }
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape") closeDrawer();
    });

    if (!reduceMotion) {
      const observer = new MutationObserver(() => {
        /* no-op hook for future animations */
      });
      observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    }
  }

  function esc(value) {
    return String(value).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }

  buildData();
  renderCharts();
  renderErrors();
  renderLogs("all");
  renderTraces();
  bind();
  markUpdated();
})();
