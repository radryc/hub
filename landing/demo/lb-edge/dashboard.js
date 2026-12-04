(function () {
  "use strict";
  var TOKEN_KEY = "lb.control.token";
  var token = "";
  try { token = sessionStorage.getItem(TOKEN_KEY) || ""; } catch (e) { /* ignore */ }
  var samples = [];
  var lastOverview = null;
  var expanded = Object.create(null);
  var routeBody = document.getElementById("lbRouteBody");
  var routeEmpty = document.getElementById("lbRouteEmpty");
  var routeWrap = document.getElementById("lbRouteWrap");
  var routeCount = document.getElementById("lbRouteCount");
  var filterCount = document.getElementById("lbFilterCount");
  var filterSearch = document.getElementById("lbFilterSearch");
  var filterAccount = document.getElementById("lbFilterAccount");
  var filterHealth = document.getElementById("lbFilterHealth");
  var notice = document.getElementById("lbNotice");
  var tokenBar = document.getElementById("lbTokenBar");
  var tokenInput = document.getElementById("lbTokenInput");
  var errorBox = document.getElementById("lbError");
  var planeState = document.getElementById("lbPlaneState");
  var kpiRoutes = document.getElementById("lbKpiRoutes");
  var kpiConnections = document.getElementById("lbKpiConnections");
  var kpiHealthy = document.getElementById("lbKpiHealthy");
  var kpiP95 = document.getElementById("lbKpiP95");
  var spark = document.getElementById("lbSpark");
  var sparkCopy = document.getElementById("lbSparkCopy");
  var flashBox = document.getElementById("lbFlash");
  var drainBody = document.getElementById("lbDrainBody");
  var drainEmpty = document.getElementById("lbDrainsEmpty");
  var drainWrap = document.getElementById("lbDrainsWrap");
  var drainStore = document.getElementById("lbDrainStore");
  var modal = document.getElementById("lbDrainModal");
  var modalTitle = document.getElementById("lbDrainTitle");
  var modalTarget = document.getElementById("lbDrainTarget");
  var modalReason = document.getElementById("lbDrainReason");
  var modalTTL = document.getElementById("lbDrainTTL");
  var modalCancel = document.getElementById("lbDrainCancel");
  var modalConfirm = document.getElementById("lbDrainConfirm");
  var userBox = document.getElementById("lbUser");
  var userName = document.getElementById("lbUserName");
  var userOut = document.getElementById("lbUserOut");
  var pendingDrain = null;
  var identity = null;
  var flashTimer = null;
  var pageTitle = document.getElementById("lbPageTitle");
  var contentTitle = document.getElementById("lbContentTitle");
  var sidebarState = document.getElementById("lbSidebarState");
  var upstreamsBody = document.getElementById("lbUpstreamsBody");
  var upstreamsEmpty = document.getElementById("lbUpstreamsEmpty");
  var upstreamsWrap = document.getElementById("lbUpstreamsWrap");
  var upstreamCount = document.getElementById("lbUpstreamCount");
  var connectionsBody = document.getElementById("lbConnectionsBody");
  var connectionsEmpty = document.getElementById("lbConnectionsEmpty");
  var connectionsWrap = document.getElementById("lbConnectionsWrap");
  var connectionCount = document.getElementById("lbConnectionCount");
  var breakersBody = document.getElementById("lbBreakersBody");
  var breakersEmpty = document.getElementById("lbBreakersEmpty");
  var breakersWrap = document.getElementById("lbBreakersWrap");
  var breakerCount = document.getElementById("lbBreakerCount");
  var VIEW_LABELS = { routes: "Routes", upstreams: "Upstreams", connections: "Connections", failover: "Failover" };

  function headers(json) {
    var h = { "Accept": "application/json" };
    if (json) h["Content-Type"] = "application/json";
    if (token) h["Authorization"] = "Bearer " + token;
    return h;
  }

  function setError(message) {
    if (!errorBox) return;
    if (!message) { errorBox.hidden = true; errorBox.textContent = ""; return; }
    errorBox.hidden = false;
    errorBox.textContent = message;
  }

  function setNotice(message, critical) {
    if (!notice) return;
    if (!message) { notice.hidden = true; notice.textContent = ""; notice.className = "lb-notice"; return; }
    notice.hidden = false;
    notice.textContent = message;
    notice.className = "lb-notice" + (critical ? " is-critical" : "");
  }

  function flash(message, critical) {
    if (!flashBox) return;
    flashBox.textContent = message;
    flashBox.className = "lb-flash" + (critical ? " is-critical" : "");
    flashBox.hidden = false;
    if (flashTimer) clearTimeout(flashTimer);
    flashTimer = setTimeout(function () {
      flashBox.hidden = true;
      flashBox.textContent = "";
    }, 6000);
  }

  function showToken() {
    if (tokenBar) tokenBar.hidden = false;
    if (planeState) planeState.textContent = "token required";
  }

  function fmt(n) {
    if (n === null || n === undefined || isNaN(n)) return "—";
    return Number(n).toLocaleString("en-US");
  }

  function esc(value) {
    return String(value === null || value === undefined ? "" : value)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }

  function renderIdentity(user) {
    identity = user;
    if (!userBox || !userName) return;
    if (!user || !user.authenticated) {
      userBox.hidden = true;
      return;
    }
    userName.textContent = user.email || user.principal || "signed in";
    userName.title = [user.principal, user.email].concat(user.groups || []).filter(Boolean).join(" · ");
    userBox.hidden = false;
  }

  function loadIdentity() {
    fetch("/api/me", { headers: headers(), cache: "no-store" })
      .then(function (response) {
        if (!response.ok) return null;
        return response.json();
      })
      .then(renderIdentity)
      .catch(function () { renderIdentity(null); });
  }

  function drainRow(record) {
    var target = record.scope === "backend"
      ? esc(record.backend_ip) + ":" + esc(record.backend_port)
      : ":" + esc(record.external_port);
    var service = [record.service, record.account].filter(Boolean).map(esc).join(" · ");
    var expires = record.expires_at ? new Date(record.expires_at).toLocaleString() : "never";
    return '<tr>' +
      '<td><span class="s-badge">' + esc(String(record.scope || "route").toUpperCase()) + '</span></td>' +
      '<td><div class="lb-drain-target"><strong>' + target + '</strong><small>' + service + '</small></div></td>' +
      '<td>' + esc(record.actor || "—") + '</td>' +
      '<td>' + esc(expires) + '</td>' +
      '<td class="lb-drain-reason">' + esc(record.reason || "—") + '</td>' +
      '<td class="lb-drain-actions"><button type="button" data-drain-clear="' + esc(record.id) + '">Clear</button></td>' +
      '</tr>';
  }

  function renderDrains(data) {
    var persisted = !!(data && data.persisted);
    if (drainStore) {
      drainStore.textContent = persisted ? "durable · KVS" : "memory only";
      drainStore.className = "s-badge lb-store-badge" + (persisted ? "" : " is-memory");
    }
    var records = (data && data.drains) || [];
    if (!records.length) {
      if (drainWrap) drainWrap.hidden = true;
      if (drainEmpty) {
        drainEmpty.hidden = false;
        drainEmpty.textContent = persisted
          ? "No active operator drains."
          : "Memory-only drain store: drains are process-local and disappear on restart. Set LB_DRAIN_STORE=kvs for durable drains.";
      }
      return;
    }
    if (drainEmpty) drainEmpty.hidden = true;
    if (drainWrap) drainWrap.hidden = false;
    if (drainBody) drainBody.innerHTML = records.map(drainRow).join("");
  }

  function loadDrains() {
    fetch("/api/drains", { headers: headers(), cache: "no-store" })
      .then(function (response) {
        if (response.status === 401) {
          showToken();
          throw new Error("Bearer token required for drain state.");
        }
        if (!response.ok) throw new Error("Drain API returned " + response.status);
        return response.json();
      })
      .then(renderDrains)
      .catch(function (err) {
        if (!drainEmpty) return;
        drainWrap.hidden = true;
        drainEmpty.hidden = false;
        drainEmpty.textContent = "Could not load drain state: " + (err && err.message ? err.message : "unknown error");
      });
  }

  function openDrainDialog(port, backend) {
    if (!modal) return;
    pendingDrain = { port: port, backend: backend };
    var target = backend ? "backend " + backend.ip + ":" + backend.port + " on route :" + port : "route :" + port;
    if (modalTitle) modalTitle.textContent = "Drain " + target;
    if (modalTarget) modalTarget.textContent = backend
      ? "New connections to this backend will stop until it is restored."
      : "New connections to every backend on this route will stop until it is restored.";
    if (modalReason) modalReason.value = "";
    if (modalTTL) modalTTL.value = "24h";
    modal.hidden = false;
    if (modalReason) modalReason.focus();
  }

  function closeDrainDialog() {
    if (modal) modal.hidden = true;
    pendingDrain = null;
  }

  function applyControl(port, action, backend, body) {
    var path = backend
      ? "/api/routes/" + encodeURIComponent(port) + "/backends/" + encodeURIComponent(backend.ip) + "/" + encodeURIComponent(backend.port) + "/" + action
      : "/api/routes/" + encodeURIComponent(port) + "/" + action;
    var options = { method: "POST", headers: headers(!!body), cache: "no-store" };
    if (body) options.body = JSON.stringify(body);
    fetch(path, options)
      .then(function (response) {
        if (response.status === 401) { showToken(); throw new Error("Bearer token required for control."); }
        if (!response.ok) {
          return response.json().then(function (payload) { throw new Error(payload.error || "Control failed"); });
        }
        return response.json().catch(function () { return {}; });
      })
      .then(function (result) {
        var persisted = result && result.persisted;
        if (action === "drain" && persisted === false) {
          flash("Drain applied in memory only. Set LB_DRAIN_STORE=kvs for durable drains.", true);
        } else {
          flash((action === "drain" ? "Drain" : "Restore") + " applied" + (persisted ? " and persisted in KVS." : "."), false);
        }
        loadAll();
      })
      .catch(function (err) {
        setError(err && err.message ? err.message : "Control failed");
        flash(err && err.message ? err.message : "Control failed", true);
      });
  }

  function control(port, action, backend) {
    var label = (backend ? "backend " + backend.ip + ":" + backend.port + " on " : "") + "route :" + port;
    if (action === "drain") {
      openDrainDialog(port, backend);
      return;
    }
    if (!confirm("Restore " + label + "?")) return;
    applyControl(port, action, backend, null);
  }

  function healthClass(health) {
    var value = String(health || "unknown").toLowerCase();
    if (value === "healthy") return "is-healthy";
    if (value === "degraded" || value === "draining") return "is-degraded";
    if (value === "down" || value === "unhealthy") return "is-down";
    return "is-unknown";
  }

  function backendAttached(backends) {
    return (backends || []).some(function (b) { return b.state && b.state !== "unknown"; });
  }

  function backendMarkup(backends) {
    if (!backends || !backends.length) return '<span class="lb-backend-state">no backends</span>';
    return backends.map(function (b) {
      var cls = b.state === "active" ? "is-active" : b.state === "draining" ? "is-draining" : b.state === "unhealthy" ? "is-unhealthy" : "";
      var drained = b.operator_drained ? " · drained" : "";
      return '<span>' + esc(b.target_ip) + ':' + b.target_port +
        ' <span class="lb-backend-state ' + cls + '">' + esc(b.state || "unknown") + drained + '</span></span>';
    }).join("");
  }

  function copyText(value) {
    function done() { flash("Copied " + value, false); }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(value).then(done).catch(function () { fallbackCopy(value, done); });
      return;
    }
    fallbackCopy(value, done);
  }

  function fallbackCopy(value, done) {
    var area = document.createElement("textarea");
    area.value = value;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.select();
    try { document.execCommand("copy"); done(); } catch (e) { flash("Copy failed", true); }
    document.body.removeChild(area);
  }

  function listenerCell(route) {
    var port = ":" + route.external_port;
    var host = (window.location && window.location.hostname) || "localhost";
    var protocol = String(route.protocol || "tcp").toLowerCase();
    var address = host + port;
    if (protocol === "http") {
      var scheme = route.tls ? "https" : "http";
      var url = scheme + "://" + address;
      return '<td><a class="lb-listener-link" href="' + esc(url) + '" target="_blank" rel="noopener noreferrer" title="Open ' + esc(url) + ' in a new tab. The port must be reachable from this browser.">' + esc(port) + ' ↗</a></td>';
    }
    return '<td><code>' + esc(port) + '</code> <button type="button" class="lb-copy" data-copy="' + esc(address) + '" title="Copy address. gRPC/TCP listeners are not browser-addressable.">Copy</button></td>';
  }

  function renderSpark() {
    if (!spark || samples.length === 0) return;
    var width = 320, height = 48;
    var min = Math.min.apply(null, samples);
    var max = Math.max.apply(null, samples);
    var span = max - min || 1;
    var step = width / Math.max(1, samples.length - 1);
    var points = samples.map(function (value, index) {
      var x = index * step;
      var y = height - 6 - ((value - min) / span) * (height - 14);
      return (index ? "L" : "M") + x.toFixed(1) + " " + y.toFixed(1);
    }).join(" ");
    spark.innerHTML = '<path d="' + points + '" fill="none" stroke="var(--strata-accent)" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"></path>';
    if (sparkCopy) sparkCopy.textContent = samples[samples.length - 1] + " active connections";
  }

  function populateAccounts(routes) {
    if (!filterAccount) return;
    var selected = filterAccount.value;
    var accounts = {};
    routes.forEach(function (route) { accounts[route.account || "default"] = true; });
    var names = Object.keys(accounts).sort();
    filterAccount.innerHTML = '<option value="">All accounts</option>' + names.map(function (name) {
      return '<option value="' + esc(name) + '">' + esc(name) + '</option>';
    }).join("");
    if (selected && accounts[selected]) filterAccount.value = selected;
  }

  function routeMatches(route) {
    var search = (filterSearch && filterSearch.value || "").trim().toLowerCase();
    var account = filterAccount && filterAccount.value || "";
    var health = filterHealth && filterHealth.value || "";
    if (account && (route.account || "default") !== account) return false;
    if (health && (route.health || "unknown") !== health) return false;
    if (!search) return true;
    var haystack = [route.external_port, route.service_name, route.account, route.protocol, route.health]
      .concat((route.backends || []).map(function (b) { return b.target_ip + ":" + b.target_port + " " + b.state; }))
      .join(" ").toLowerCase();
    return haystack.indexOf(search) !== -1;
  }

  function backendRow(route, backend) {
    var attached = backend.state && backend.state !== "unknown";
    var drained = !!backend.operator_drained;
    var routeDrained = !!route.operator_drained;
    var action = drained ? "restore" : "drain";
    var label = routeDrained && drained ? "Route drained" : drained ? "Restore" : "Drain";
    var disabled = !attached || (routeDrained && drained);
    var stateCls = backend.state === "active" ? "is-active" : backend.state === "draining" ? "is-draining" : backend.state === "unhealthy" ? "is-unhealthy" : "";
    return '<tr>' +
      '<td><code>' + esc(backend.target_ip) + ':' + backend.target_port + '</code></td>' +
      '<td><span class="lb-backend-state ' + stateCls + '">' + esc(backend.state || "unknown") + (drained ? " · drained" : "") + '</span></td>' +
      '<td>' + fmt(backend.active_connections || 0) + '</td>' +
      '<td>' + fmt(backend.consecutive_failures || 0) + '</td>' +
      '<td class="lb-backend-actions"><button type="button" data-backend-action="' + action + '" data-port="' + route.external_port + '" data-ip="' + esc(backend.target_ip) + '" data-backend-port="' + backend.target_port + '"' + (disabled ? " disabled" : "") + ' title="' + (disabled && routeDrained ? "Restore the route to re-enable this backend" : "") + '">' + label + '</button></td>' +
      '</tr>';
  }

  function routeDetail(route) {
    var backends = route.backends || [];
    return '<tr class="lb-route-detail"><td colspan="7">' +
      '<div class="lb-route-detail__head"><strong>Backends for :' + route.external_port + '</strong><span>' + esc(route.service_name) + ' · ' + esc(route.account || "default") + '</span></div>' +
      '<table class="lb-backend-table"><thead><tr><th>Target</th><th>State</th><th>Connections</th><th>Failures</th><th></th></tr></thead><tbody>' +
      (backends.length ? backends.map(function (b) { return backendRow(route, b); }).join("") : '<tr><td colspan="5">No backends registered.</td></tr>') +
      '</tbody></table></td></tr>';
  }

  function routeRow(route) {
    var backends = route.backends || [];
    var attached = backendAttached(backends);
    var drained = !!route.operator_drained || (backends.length > 0 && backends.every(function (b) { return b.operator_drained; }));
    var action = drained ? "restore" : "drain";
    var label = drained ? "Restore" : "Drain";
    var isOpen = !!expanded[route.external_port];
    var row = '<tr data-route-row="' + route.external_port + '">' +
      listenerCell(route) +
      '<td><div class="lb-route-service"><strong>' + esc(route.service_name) + '</strong><small>' + esc(route.account || "default") + '</small></div></td>' +
      '<td><span class="s-badge">' + esc(String(route.protocol || "tcp").toUpperCase()) + '</span></td>' +
      '<td><span class="lb-health ' + healthClass(route.health) + '">' + esc(route.health || "unknown") + '</span></td>' +
      '<td>' + fmt(route.active_connections || 0) + '</td>' +
      '<td><div class="lb-route-backends">' + backendMarkup(backends) + '</div></td>' +
      '<td><div class="lb-route-actions">' +
      '<button type="button" data-route-details="' + route.external_port + '">' + (isOpen ? "Hide" : "Details") + '</button>' +
      '<button type="button" data-route-action="' + action + '" data-port="' + route.external_port + '"' + (attached ? "" : " disabled") + '>' + label + '</button>' +
      '</div></td></tr>';
    return row + (isOpen ? routeDetail(route) : "");
  }

  function renderTable() {
    var routes = (lastOverview && lastOverview.routes) || [];
    var filtered = routes.filter(routeMatches);
    if (routeCount) routeCount.textContent = filtered.length + (filtered.length === 1 ? " route" : " routes");
    if (filterCount) filterCount.textContent = routes.length + " total";
    if (!routes.length) {
      if (routeWrap) routeWrap.hidden = true;
      if (routeEmpty) { routeEmpty.hidden = false; routeEmpty.textContent = "No routes registered yet. Annotate a Kubernetes Service with guardian.intent/expose=true or seed LB_BOOTSTRAP."; }
      return;
    }
    if (!filtered.length) {
      if (routeWrap) routeWrap.hidden = true;
      if (routeEmpty) { routeEmpty.hidden = false; routeEmpty.textContent = "No routes match the current filters."; }
      return;
    }
    if (routeWrap) routeWrap.hidden = false;
    if (routeEmpty) routeEmpty.hidden = true;
    if (routeBody) routeBody.innerHTML = filtered.map(routeRow).join("");
  }

  function showView(name) {
    if (!VIEW_LABELS[name]) name = "routes";
    var views = document.querySelectorAll(".lb-view");
    for (var i = 0; i < views.length; i++) {
      var view = views[i];
      var active = view.getAttribute("data-lb-view") === name;
      view.hidden = !active;
      view.classList.toggle("is-active", active);
    }
    var navs = document.querySelectorAll(".s-nav-item[data-lb-view]");
    for (var j = 0; j < navs.length; j++) {
      var activeNav = navs[j].getAttribute("data-lb-view") === name;
      navs[j].classList.toggle("is-active", activeNav);
      if (activeNav) navs[j].setAttribute("aria-current", "page"); else navs[j].removeAttribute("aria-current");
    }
    if (pageTitle) pageTitle.textContent = VIEW_LABELS[name];
    if (contentTitle) contentTitle.textContent = VIEW_LABELS[name];
    document.title = "LB Edge — " + VIEW_LABELS[name];
  }

  var viewButtons = document.querySelectorAll(".s-nav-item[data-lb-view]");
  for (var vb = 0; vb < viewButtons.length; vb++) {
    viewButtons[vb].addEventListener("click", function () { showView(this.getAttribute("data-lb-view")); });
  }

  var sidebarToggle = document.getElementById("lbSidebarToggle");
  var sidebar = document.querySelector(".s-sidebar");
  if (sidebarToggle && sidebar) {
    sidebarToggle.addEventListener("click", function () { sidebar.classList.toggle("is-open"); });
  }

  function backendStateClass(state) {
    return state === "active" ? "is-active" : state === "draining" ? "is-draining" : state === "unhealthy" ? "is-unhealthy" : "";
  }

  function backendAction(route, backend) {
    var attached = backend.state && backend.state !== "unknown";
    var drained = !!backend.operator_drained;
    var routeDrained = !!route.operator_drained;
    var action = drained ? "restore" : "drain";
    var label = routeDrained && drained ? "Route drained" : drained ? "Restore" : "Drain";
    var disabled = !attached || (routeDrained && drained);
    return { action: action, label: label, disabled: disabled };
  }

  function renderUpstreams(data) {
    if (!upstreamsBody) return;
    var rows = [];
    (data.routes || []).forEach(function (route) {
      (route.backends || []).forEach(function (backend) {
        var act = backendAction(route, backend);
        rows.push('<tr>' +
          '<td><code>' + esc(backend.target_ip) + ':' + backend.target_port + '</code></td>' +
          '<td><code>:' + route.external_port + '</code></td>' +
          '<td>' + esc(route.service_name) + ' <small>' + esc(route.account || "default") + '</small></td>' +
          '<td><span class="lb-backend-state ' + backendStateClass(backend.state) + '">' + esc(backend.state || "unknown") + (backend.operator_drained ? " · drained" : "") + '</span></td>' +
          '<td>' + fmt(backend.active_connections || 0) + '</td>' +
          '<td>' + fmt(backend.consecutive_failures || 0) + '</td>' +
          '<td><button type="button" data-upstream-action="' + act.action + '" data-port="' + route.external_port + '" data-ip="' + esc(backend.target_ip) + '" data-backend-port="' + backend.target_port + '"' + (act.disabled ? " disabled" : "") + '>' + act.label + '</button></td>' +
          '</tr>');
      });
    });
    if (upstreamCount) upstreamCount.textContent = rows.length + (rows.length === 1 ? " upstream" : " upstreams");
    if (!rows.length) {
      if (upstreamsWrap) upstreamsWrap.hidden = true;
      if (upstreamsEmpty) { upstreamsEmpty.hidden = false; upstreamsEmpty.textContent = "No upstreams registered."; }
      return;
    }
    if (upstreamsWrap) upstreamsWrap.hidden = false;
    if (upstreamsEmpty) upstreamsEmpty.hidden = true;
    upstreamsBody.innerHTML = rows.join("");
  }

  function renderConnections(data) {
    if (!connectionsBody) return;
    var rows = [];
    (data.routes || []).forEach(function (route) {
      (route.backends || []).forEach(function (backend) {
        rows.push('<tr>' +
          '<td><code>:' + route.external_port + '</code></td>' +
          '<td>' + esc(route.service_name) + '</td>' +
          '<td><code>' + esc(backend.target_ip) + ':' + backend.target_port + '</code></td>' +
          '<td><span class="lb-backend-state ' + backendStateClass(backend.state) + '">' + esc(backend.state || "unknown") + '</span></td>' +
          '<td>' + fmt(backend.active_connections || 0) + '</td>' +
          '</tr>');
      });
    });
    if (connectionCount) connectionCount.textContent = fmt(data.active_connections || 0) + " active";
    if (!rows.length) {
      if (connectionsWrap) connectionsWrap.hidden = true;
      if (connectionsEmpty) { connectionsEmpty.hidden = false; connectionsEmpty.textContent = "No backends registered."; }
      return;
    }
    if (connectionsWrap) connectionsWrap.hidden = false;
    if (connectionsEmpty) connectionsEmpty.hidden = true;
    connectionsBody.innerHTML = rows.join("");
  }

  function renderFailover(data) {
    if (!breakersBody) return;
    var rows = [];
    (data.routes || []).forEach(function (route) {
      (route.backends || []).forEach(function (backend) {
        rows.push('<tr>' +
          '<td><code>' + esc(backend.target_ip) + ':' + backend.target_port + '</code></td>' +
          '<td><code>:' + route.external_port + '</code></td>' +
          '<td><span class="lb-backend-state ' + backendStateClass(backend.state) + '">' + esc(backend.state || "unknown") + '</span></td>' +
          '<td>' + fmt(backend.consecutive_failures || 0) + ' / 3</td>' +
          '<td>' + fmt(backend.active_connections || 0) + '</td>' +
          '</tr>');
      });
    });
    if (breakerCount) breakerCount.textContent = rows.length + (rows.length === 1 ? " breaker" : " breakers");
    if (!rows.length) {
      if (breakersWrap) breakersWrap.hidden = true;
      if (breakersEmpty) { breakersEmpty.hidden = false; breakersEmpty.textContent = "No backends registered."; }
      return;
    }
    if (breakersWrap) breakersWrap.hidden = false;
    if (breakersEmpty) breakersEmpty.hidden = true;
    breakersBody.innerHTML = rows.join("");
  }

  function render(data) {
    setError("");
    if (tokenBar) tokenBar.hidden = true;
    lastOverview = data;
    var routes = data.routes || [];
    if (kpiRoutes) kpiRoutes.textContent = fmt(routes.length);
    if (kpiConnections) kpiConnections.textContent = fmt(data.active_connections || 0);
    if (kpiHealthy) kpiHealthy.textContent = fmt(data.healthy_backends || 0) + " / " + fmt(data.total_backends || 0);
    if (kpiP95) kpiP95.textContent = data.p95_dial_ms ? Number(data.p95_dial_ms).toFixed(1) + " ms" : "—";
    if (planeState) {
      var attached = routes.some(function (route) { return backendAttached(route.backends); });
      planeState.textContent = routes.length === 0 ? "no routes" : attached ? "data plane attached" : "registry only";
    }
    if (!routes.length) {
      setNotice("", false);
    } else if (!routes.some(function (route) { return backendAttached(route.backends); })) {
      setNotice("Registry-only mode: no data plane is attached, so health and connection statistics are unavailable. Drain and restore are disabled.", false);
    } else if ((data.healthy_backends || 0) === 0) {
      setNotice("No healthy upstreams across the visible routes. Inspect backend state before sending traffic.", true);
    } else if (routes.length > 0 && routes.every(function (route) { return route.health === "draining"; })) {
      setNotice("Every visible route is operator-drained. Restore a route to return it to rotation.", false);
    } else {
      setNotice("", false);
    }
    populateAccounts(routes);
    renderTable();
    renderUpstreams(data);
    renderConnections(data);
    renderFailover(data);
    if (sidebarState) sidebarState.textContent = planeState ? planeState.textContent : "—";
    samples.push(Number(data.active_connections || 0));
    if (samples.length > 30) samples.shift();
    renderSpark();
  }

  function load() {
    fetch("/api/overview", { headers: headers(), cache: "no-store" })
      .then(function (response) {
        if (response.status === 401) {
          showToken();
          throw new Error("Bearer token required for registry data.");
        }
        if (!response.ok) throw new Error("Registry API returned " + response.status);
        return response.json();
      })
      .then(render)
      .catch(function (err) { setError(err && err.message ? err.message : "Failed to load route state"); });
  }

  function loadAll() {
    load();
    loadDrains();
  }

  if (upstreamsBody) {
    upstreamsBody.addEventListener("click", function (event) {
      var target = event.target;
      if (!target || !target.closest) return;
      var button = target.closest("[data-upstream-action]");
      if (!button) return;
      control(button.dataset.port, button.dataset.upstreamAction, {
        ip: button.dataset.ip,
        port: Number(button.dataset.backendPort)
      });
    });
  }

  if (routeBody) {
    routeBody.addEventListener("click", function (event) {
      var target = event.target;
      if (!target || !target.closest) return;
      var details = target.closest("[data-route-details]");
      if (details) {
        var port = details.dataset.routeDetails;
        expanded[port] = !expanded[port];
        renderTable();
        return;
      }
      var copyButton = target.closest("[data-copy]");
      if (copyButton) { copyText(copyButton.dataset.copy); return; }
      var routeButton = target.closest("[data-route-action]");
      if (routeButton) { control(routeButton.dataset.port, routeButton.dataset.routeAction, null); return; }
      var backendButton = target.closest("[data-backend-action]");
      if (backendButton) {
        control(backendButton.dataset.port, backendButton.dataset.backendAction, {
          ip: backendButton.dataset.ip,
          port: backendButton.dataset.backendPort,
        });
      }
    });
  }
  if (drainBody) drainBody.addEventListener("click", function (event) {
    var button = event.target && event.target.closest ? event.target.closest("[data-drain-clear]") : null;
    if (!button) return;
    if (!confirm("Clear this drain and restore the target?")) return;
    fetch("/api/drains/" + encodeURIComponent(button.dataset.drainClear), {
      method: "DELETE", headers: headers(), cache: "no-store"
    }).then(function (response) {
      if (response.status === 401) { showToken(); throw new Error("Bearer token required for control."); }
      if (!response.ok) return response.json().then(function (body) { throw new Error(body.error || "Clear drain failed"); });
      flash("Drain cleared.", false);
      loadAll();
    }).catch(function (err) {
      setError(err && err.message ? err.message : "Clear drain failed");
      flash(err && err.message ? err.message : "Clear drain failed", true);
    });
  });
  if (userOut) userOut.addEventListener("click", function () {
    try { sessionStorage.removeItem(TOKEN_KEY); } catch (e) { /* ignore */ }
    token = "";
    if (identity && identity.auth === "oidc") {
      location.href = "/auth/logout";
      return;
    }
    location.reload();
  });
  if (modalCancel) modalCancel.addEventListener("click", closeDrainDialog);
  if (modal) modal.addEventListener("click", function (event) {
    if (event.target === modal) closeDrainDialog();
  });
  document.addEventListener("keydown", function (event) {
    if (event.key === "Escape" && modal && !modal.hidden) closeDrainDialog();
  });
  if (modalConfirm) modalConfirm.addEventListener("click", function () {
    if (!pendingDrain) return;
    var pending = pendingDrain;
    var body = {
      reason: modalReason ? modalReason.value.trim() : "",
      ttl: modalTTL && modalTTL.value.trim() ? modalTTL.value.trim() : "24h",
    };
    closeDrainDialog();
    applyControl(pending.port, "drain", pending.backend, body);
  });
  if (filterSearch) filterSearch.addEventListener("input", renderTable);
  if (filterAccount) filterAccount.addEventListener("change", renderTable);
  if (filterHealth) filterHealth.addEventListener("change", renderTable);

  var refresh = document.getElementById("lbRefresh");
  if (refresh) refresh.addEventListener("click", loadAll);
  var save = document.getElementById("lbTokenSave");
  if (save) save.addEventListener("click", function () {
    token = tokenInput ? tokenInput.value.trim() : "";
    try { sessionStorage.setItem(TOKEN_KEY, token); } catch (e) { /* ignore */ }
    if (tokenBar) tokenBar.hidden = true;
    loadAll();
    loadIdentity();
  });
  if (tokenInput) tokenInput.addEventListener("keydown", function (event) {
    if (event.key === "Enter" && save) save.click();
  });

  loadAll();
  loadIdentity();
  window.setInterval(function () { if (!document.hidden) loadAll(); }, 5000);
})();
