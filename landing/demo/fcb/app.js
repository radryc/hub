(function() {
  const TOKEN_KEY = "doctor_oncall_admin_token";
  let state = {
    status: null, devices: [], targets: [], pages: [], schedule: null,
    calendar: null, oooEvents: [], rosterDraft: [], targetRosterDraft: [],
    editingTargetId: null, rotationTargetId: null, me: null,
    pageFilter: "all", pageSearch: "", editingDeviceId: null
  };
  let toastTimer = null;

  const $ = (id) => document.getElementById(id);
  const THEME_KEY = "strata.theme";
  const THEMES = ["system", "midnight", "graphite", "ocean", "forest", "daylight"];

  function applyTheme(theme) {
    const next = THEMES.includes(theme) ? theme : "system";
    let resolved = next;
    if (next === "system") {
      resolved = window.matchMedia && window.matchMedia("(prefers-color-scheme: light)").matches
        ? "daylight"
        : "midnight";
    }
    document.documentElement.dataset.theme = resolved;
    document.documentElement.dataset.themePreference = next;
    const picker = $("theme-select");
    if (picker) picker.value = next;
  }

  function initTheme() {
    applyTheme(localStorage.getItem(THEME_KEY) || "system");
    $("theme-select").addEventListener("change", (event) => {
      localStorage.setItem(THEME_KEY, event.target.value);
      applyTheme(event.target.value);
      try {
        window.dispatchEvent(new CustomEvent("strata:themechange", {
          detail: {
            preference: event.target.value,
            resolved: document.documentElement.dataset.theme,
            source: "product"
          }
        }));
      } catch (_) {}
    });
    if (window.matchMedia) {
      const media = window.matchMedia("(prefers-color-scheme: light)");
      if (media.addEventListener) {
        media.addEventListener("change", () => {
          if ((localStorage.getItem(THEME_KEY) || "system") === "system") applyTheme("system");
        });
      }
    }
  }

  window.addEventListener("message", (event) => {
    if (event.source !== window.parent || event.origin !== location.origin) return;
    const data = event.data;
    if (!data || data.type !== "strata-demo-theme" || !THEMES.includes(data.theme)) return;
    try { localStorage.setItem(THEME_KEY, data.theme); } catch (_) {}
    applyTheme(data.theme);
  });

  const VIEWS = {
    overview: { title: "Overview", subtitle: "Who is on-call and what needs attention right now" },
    pages: { title: "Pages", subtitle: "Dispatched alerts, acknowledgements, and automatic escalation" },
    schedules: { title: "Schedules", subtitle: "Primary rotation, upcoming shifts, and per-partition rotations" },
    targets: { title: "Targets & Policies", subtitle: "Partition routing and primary/secondary escalation policies" },
    devices: { title: "Devices", subtitle: "Registered on-call phones and notification targets" },
    overrides: { title: "Overrides", subtitle: "Temporary coverage for the default rotation or a partition" },
    "time-off": { title: "Time Off & Calendars", subtitle: "Out-of-office windows skipped by rotation and escalation" }
  };

  function currentInitialView() {
    const hash = (location.hash || "").replace(/^#/, "");
    return VIEWS[hash] ? hash : "overview";
  }

  function closeSidebar() {
    const sb = $("sidebar");
    const bd = $("sidebar-backdrop");
    if (sb) sb.classList.remove("open");
    if (bd) bd.classList.remove("show");
  }

  function showView(view, updateHash) {
    if (!VIEWS[view]) view = "overview";
    document.querySelectorAll(".view-panel").forEach((panel) => {
      panel.classList.toggle("active", panel.getAttribute("data-view") === view);
    });
    document.querySelectorAll("[data-view-link]").forEach((btn) => {
      const active = btn.getAttribute("data-view-link") === view;
      btn.classList.toggle("active", active);
      if (active) btn.setAttribute("aria-current", "page"); else btn.removeAttribute("aria-current");
    });
    const meta = VIEWS[view];
    if ($("view-title")) $("view-title").textContent = meta.title;
    if ($("view-subtitle")) $("view-subtitle").textContent = meta.subtitle;
    closeSidebar();
    if (updateHash !== false && location.hash !== "#" + view) {
      try { history.replaceState(null, "", "#" + view); } catch (_) {}
    }
  }

  function setText(id, value) {
    const el = $(id);
    if (el) el.textContent = String(value);
  }

  function fmtAgo(iso) {
    if (!iso) return "";
    const t = new Date(iso).getTime();
    if (!Number.isFinite(t)) return "";
    const diff = Math.max(0, Date.now() - t);
    const mins = Math.floor(diff / 60000);
    if (mins < 1) return "just now";
    if (mins < 60) return mins + "m ago";
    const hours = Math.floor(mins / 60);
    if (hours < 24) return hours + "h ago";
    const days = Math.floor(hours / 24);
    if (days < 30) return days + "d ago";
    return new Date(iso).toLocaleDateString();
  }

  function fmtRemaining(ms) {
    if (!Number.isFinite(ms) || ms <= 0) return "handoff due now";
    const mins = Math.floor(ms / 60000);
    const hours = Math.floor(mins / 60);
    const days = Math.floor(hours / 24);
    if (days > 0) return days + "d " + (hours % 24) + "h left";
    if (hours > 0) return hours + "h " + (mins % 60) + "m left";
    return mins + "m left";
  }

  function initials(name) {
    const s = String(name || "").trim();
    const parts = s.split(/[\s._-]+/).filter(Boolean);
    if (!parts.length) return "?";
    return (parts.length > 1 ? parts[0][0] + parts[1][0] : s.slice(0, 2)).toUpperCase();
  }

  function avatarColor(name) {
    const s = String(name || "");
    let h = 0;
    for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
    return h % 6;
  }

  function avatarHtml(name, size) {
    const cls = "avatar av-" + avatarColor(name) + (size ? " " + size : "");
    return '<span class="' + cls + '" aria-hidden="true">' + esc(initials(name)) + '</span>';
  }

  function setFormOpen(wrapId, open) {
    const wrap = $(wrapId);
    if (!wrap) return;
    wrap.hidden = !open;
  }

  // Populate handoff hour selects 00:00..23:00
  for (const id of ["sched-hour", "rot-hour"]) {
    const sel = $(id);
    for (let h = 0; h < 24; h++) {
      const opt = document.createElement("option");
      opt.value = String(h);
      opt.textContent = String(h).padStart(2, "0") + ":00";
      sel.appendChild(opt);
    }
  }

  function esc(str) {
    return String(str ?? "").replace(/[&<>"']/g, (c) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;"
    }[c]));
  }
  const escapeHtml = esc;

  function toast(msg, kind) {
    const el = $("toast");
    el.textContent = msg;
    el.className = "toast " + (kind || "");
    el.style.display = "block";
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.style.display = "none"; }, 3600);
  }

  function getAdminToken() {
    return localStorage.getItem(TOKEN_KEY) || "";
  }

  function setAdminToken(v) {
    if (v) localStorage.setItem(TOKEN_KEY, v);
    else localStorage.removeItem(TOKEN_KEY);
  }

  async function api(method, path, body) {
    const headers = { "Content-Type": "application/json" };
    const tok = getAdminToken();
    if (tok) headers["X-Admin-Token"] = tok;

    const opts = { method, headers };
    if (body !== undefined) opts.body = JSON.stringify(body);

    const res = await fetch(path, opts);
    let data = {};
    try { data = await res.json(); } catch (_) {}

    if (res.status === 401) {
      $("auth-card").style.display = "block";
      throw new Error(data.error || "Unauthorized: Admin token required");
    }
    if (!res.ok) {
      throw new Error(data.error || (data.errors && data.errors.join("; ")) || ("Request failed (" + res.status + ")"));
    }
    $("auth-card").style.display = "none";
    return data;
  }

  function fmtDate(iso) {
    if (!iso) return "";
    const d = new Date(iso);
    if (isNaN(d.getTime())) return iso;
    return d.toLocaleString(undefined, {
      weekday: "short", month: "short", day: "numeric",
      hour: "2-digit", minute: "2-digit"
    });
  }

  function shortToken(tok) {
    if (!tok) return "";
    if (tok.length <= 22) return tok;
    return tok.slice(0, 10) + "..." + tok.slice(-8);
  }

  function sourceLabel(src) {
    switch (src) {
      case "target": return "Notification Target";
      case "shift_override": return "Shift Override";
      case "override": return "Manual Override";
      case "rotation": return "Rotation Schedule";
      case "fallback_all": return "Fallback: All Enabled Devices";
      default: return "No Active Devices";
    }
  }

  function pagingLabel(mode) {
    switch (mode) {
      case "primary_secondary": return "Primary + secondary";
      case "primary_only": return "Primary only";
      case "broadcast": return "Broadcast";
      default: return "";
    }
  }

  function renderHero() {
    const st = state.status || { activeDevices: [], source: "none" };
    const badge = $("status-badge");
    const paging = st.pagingMode ? " · " + pagingLabel(st.pagingMode) : "";
    badge.textContent = sourceLabel(st.source) + paging;
    badge.className = "badge " + (st.source || "none");

    const testBtn = $("btn-test-oncall");
    if (testBtn) testBtn.disabled = !(st.activeDevices && st.activeDevices.length > 0);
    const activeBox = $("active-devices");
    if (!st.activeDevices || st.activeDevices.length === 0) {
      activeBox.innerHTML = '<div class="empty">No enabled devices are currently registered to receive alerts.</div>';
    } else {
      activeBox.innerHTML = st.activeDevices.map((d) =>
        '<div class="active-pill">' +
          avatarHtml(d.name, "lg") +
          '<div class="active-info">' +
            '<strong>' + esc(d.name) + '</strong>' +
            '<span>' + esc(d.owner || "Unassigned owner") + ' · <code>' + esc(d.id) + '</code></span>' +
          '</div>' +
        '</div>'
      ).join("");
    }

    const secondaryBox = $("secondary-devices");
    if (!st.secondaryDevices || st.secondaryDevices.length === 0) {
      secondaryBox.innerHTML = "";
    } else {
      secondaryBox.innerHTML = '<span class="badge secondary">Fallback / secondary</span>' +
        st.secondaryDevices.map((d) =>
          '<div class="secondary-pill">' + avatarHtml(d.name) +
            '<div><strong>' + esc(d.name) + '</strong>' +
            '<span>' + esc(d.owner || "Unassigned owner") + ' · ' + esc(d.id) + '</span></div>' +
          '</div>'
        ).join("");
    }

    const meta = $("shift-meta");
    if (st.currentShift) {
      const sh = st.currentShift;
      const startMs = new Date(sh.start).getTime();
      const endMs = new Date(sh.end).getTime();
      const nowMs = Date.now();
      let pct = 0;
      if (Number.isFinite(startMs) && Number.isFinite(endMs) && endMs > startMs) {
        pct = Math.max(0, Math.min(100, Math.round(((nowMs - startMs) / (endMs - startMs)) * 100)));
      }
      const remaining = Number.isFinite(endMs) ? fmtRemaining(endMs - nowMs) : "";
      const sec = sh.secondary ? '<span class="badge secondary">Secondary · ' + esc(sh.secondary.name) + '</span>' : '';
      meta.innerHTML =
        '<div class="shift-row">' +
          '<div><strong>Current shift window</strong></div>' +
          '<span class="muted">' + esc(fmtDate(sh.start)) + ' → ' + esc(fmtDate(sh.end)) + '</span>' +
        '</div>' +
        '<div class="progress"><div class="progress-bar" style="width:' + pct + '%"></div></div>' +
        '<div class="meta-sub"><span>' + esc(remaining) + '</span><span>·</span><span>next handoff ' + esc(fmtDate(sh.end)) + '</span></div>';
    } else if (st.source === "shift_override") {
      meta.innerHTML = '<div class="shift-row"><span>A per-shift override is active for the current shift window.</span></div>';
    } else if (st.source === "fallback_all") {
      meta.innerHTML = '<div class="shift-row"><span>Rotation schedule is disabled or empty; all enabled devices will be paged.</span></div>';
    } else {
      meta.innerHTML = '<div class="shift-row"><span>Register at least one enabled device to start receiving pages.</span></div>';
    }
    if (st.oooDevices && st.oooDevices.length > 0) {
      meta.innerHTML += '<div class="meta-sub"><span class="ooo-note">OOO now: ' +
        esc(st.oooDevices.map((d) => d.name).join(", ")) + '</span></div>';
    }

    const ovBanner = $("override-banner");
    if (st.override) {
      const untilTxt = st.override.until ? ("until " + fmtDate(st.override.until)) : "indefinitely until cleared";
      const noteTxt = st.override.note ? (" · Note: " + esc(st.override.note)) : "";
      ovBanner.style.display = "flex";
      ovBanner.innerHTML =
        '<div><strong>Manual override active</strong> (' + esc(untilTxt) + ')' + noteTxt + '</div>' +
        '<button type="button" class="sm warning" data-action="clear-override">Clear Override</button>';
    } else {
      ovBanner.style.display = "none";
      ovBanner.innerHTML = "";
    }
  }

  function renderDevices() {
    const devices = state.devices || [];
    $("device-count").textContent = devices.length + (devices.length === 1 ? " device" : " devices");
    const navCount = $("nav-devices-count");
    if (navCount) navCount.textContent = String(devices.length);
    const list = $("device-list");
    if (devices.length === 0) {
      list.innerHTML = '<div class="empty">No devices registered yet. Copy the FCM device token from DoctorNotify Options and register it above.</div>';
      return;
    }

    const hasShift = Boolean(state.status && state.status.currentShift && state.status.currentShift.end);
    const oooIDs = new Set(((state.status && state.status.oooDevices) || []).map((d) => d.id));
    list.innerHTML = devices.map((d) => {
      const oooBadge = oooIDs.has(d.id) ? '<span class="badge ooo">OOO now</span>' : '';
      const rawStatus = String(d.lastPageStatus || "");
      let statusLabelText = rawStatus;
      let statusTone = "error";
      if (d.lastPageStatus === "ok") { statusLabelText = "Last page OK"; statusTone = "ok"; }
      else if (/^error/i.test(rawStatus) || rawStatus === "failed") statusLabelText = "Last page failed";
      else if (rawStatus === "acked" || rawStatus === "ack") { statusLabelText = "Last page acked"; statusTone = "ok"; }
      else if (rawStatus === "nacked" || rawStatus === "nack") statusLabelText = "Last page nacked";
      else if (rawStatus === "escalated" || rawStatus === "pending") { statusLabelText = "Last page " + rawStatus; statusTone = "warning"; }
      const pageBadge = rawStatus
        ? '<span class="badge ' + statusTone + '" title="' + esc(rawStatus) + '">' +
          esc(statusLabelText) +
          (d.lastPagedAt ? " · " + esc(fmtAgo(d.lastPagedAt)) : "") +
          '</span>'
        : '<span class="badge">Never paged</span>';

      return '<div class="device-item ' + (d.enabled ? "" : "disabled") + '" data-device-id="' + esc(d.id) + '">' +
        '<div class="device-identity">' +
          avatarHtml(d.name, "lg") +
          '<div class="device-meta">' +
            '<div class="device-title">' +
              '<span>' + esc(d.name) + '</span>' +
              (d.owner ? '<span class="badge">' + esc(d.owner) + '</span>' : '') +
              '<span class="badge ' + (d.enabled ? "ok" : "muted") + '">' + (d.enabled ? "Enabled" : "Disabled") + '</span>' +
              oooBadge +
            '</div>' +
            '<div class="device-sub">' +
              '<span>ID <code>' + esc(d.id) + '</code></span>' +
              '<span class="token-chip" title="' + esc(d.token) + '">' + esc(shortToken(d.token)) + '</span>' +
              pageBadge +
            '</div>' +
          '</div>' +
        '</div>' +
        '<div class="device-actions">' +
          '<label class="checkbox-row">' +
            '<input type="checkbox" data-action="toggle-enabled" data-id="' + esc(d.id) + '" ' + (d.enabled ? "checked" : "") + ' />' +
            'Enabled' +
          '</label>' +
          '<select class="override-duration" data-duration-for="' + esc(d.id) + '" ' + (d.enabled ? "" : "disabled") + '>' +
            '<option value="indefinite">Indefinite</option>' +
            '<option value="60">1 hour</option>' +
            '<option value="240">4 hours</option>' +
            '<option value="480">8 hours</option>' +
            '<option value="1440">24 hours</option>' +
            (hasShift ? '<option value="handoff">Until next handoff</option>' : '') +
          '</select>' +
          '<button type="button" class="sm warning" data-action="take-oncall" data-id="' + esc(d.id) + '" ' + (d.enabled ? "" : "disabled") + '>Take On-Call</button>' +
          '<button type="button" class="sm" data-action="edit-device" data-id="' + esc(d.id) + '">Edit</button>' +
          '<button type="button" class="sm" data-action="test-device" data-id="' + esc(d.id) + '">Test Page</button>' +
          '<button type="button" class="sm danger" data-action="delete-device" data-id="' + esc(d.id) + '">Delete</button>' +
        '</div>' +
      '</div>';
    }).join("");
  }

  function renderDeviceCheckboxGrid(box, selectedIDs, dataAttr) {
    const devices = state.devices || [];
    if (devices.length === 0) {
      box.innerHTML = '<div class="empty">Register at least one device first.</div>';
      return;
    }
    const selected = new Set(selectedIDs || []);
    box.innerHTML = devices.map((d) =>
      '<label>' +
        '<input type="checkbox" ' + dataAttr + ' value="' + esc(d.id) + '" ' + (selected.has(d.id) ? "checked" : "") + ' />' +
        '<span>' + esc(d.name) + (d.owner ? ' · ' + esc(d.owner) : '') + (d.enabled ? '' : ' [disabled]') + '</span>' +
      '</label>'
    ).join("");
  }

  function renderTargetDeviceOptions(primaryIDs, secondaryIDs) {
    renderDeviceCheckboxGrid($("target-primary-options"), primaryIDs, "data-target-primary");
    renderDeviceCheckboxGrid($("target-secondary-options"), secondaryIDs, "data-target-secondary");
  }

  function targetDeviceSelection() {
    const primary = Array.from(document.querySelectorAll("[data-target-primary]:checked")).map((el) => el.value);
    const secondary = Array.from(document.querySelectorAll("[data-target-secondary]:checked")).map((el) => el.value);
    return { primary, secondary };
  }

  function renderOverrideOptions(selectedIDs) {
    renderDeviceCheckboxGrid($("override-device-options"), selectedIDs, "data-override-device");
  }

  function overrideDeviceSelection() {
    return Array.from(document.querySelectorAll("[data-override-device]:checked")).map((el) => el.value);
  }

  function renderOverrideScopeOptions() {
    const sel = $("override-scope");
    const current = sel.value;
    const options = ['<option value="">Default rotation / unpartitioned</option>'];
    for (const target of (state.targets || [])) {
      const path = target.partitionPath || ("~/strata/" + target.id);
      options.push('<option value="' + esc(target.id) + '">' + esc(target.name) + ' · ' + esc(path) + '</option>');
    }
    sel.innerHTML = options.join("");
    if (current && Array.from(sel.options).some((o) => o.value === current)) sel.value = current;
  }

  const TARGET_ID_RE = /^[A-Za-z0-9_.~%-]+$/;

  function targetSlug(value) {
    let out = "";
    let lastDash = false;
    for (const ch of String(value || "").trim().toLowerCase()) {
      if (/[a-z0-9]/.test(ch)) {
        out += ch;
        lastDash = false;
      } else if (ch === "-" || ch === "_" || ch === ".") {
        if (!lastDash) {
          out += ch;
          lastDash = true;
        }
      } else if (!lastDash) {
        out += "-";
        lastDash = true;
      }
    }
    out = out.replace(/^[-._]+|[-._]+$/g, "");
    return out || "target";
  }

  function setTargetFieldError(field, message) {
    const el = $(field + "-error");
    if (el) el.textContent = message || "";
  }

  function updateTargetFormHints() {
    const idInput = $("target-id");
    const name = $("target-name").value.trim();
    const id = idInput.value.trim();
    const preview = $("target-id-preview");
    if (idInput.disabled) {
      preview.textContent = id ? "Editing target " + id : "";
      return;
    }
    if (id) {
      preview.textContent = "Saved as: " + id;
    } else {
      preview.textContent = name ? "Auto ID: " + targetSlug(name) : "";
    }
  }

  function validateTargetForm() {
    setTargetFieldError("target-name", "");
    setTargetFieldError("target-id", "");
    let ok = true;
    const name = $("target-name").value.trim();
    const id = $("target-id").value.trim();
    const nameLength = Array.from(name).length;
    if (!name) {
      setTargetFieldError("target-name", "Name is required.");
      ok = false;
    } else if (nameLength > 120) {
      setTargetFieldError("target-name", "Name must be 120 characters or fewer.");
      ok = false;
    } else if (/[\u0000-\u001f<>]/.test(name)) {
      setTargetFieldError("target-name", "Name contains invalid characters.");
      ok = false;
    }
    if (id) {
      if (id.length > 128) {
        setTargetFieldError("target-id", "Target ID must be 128 characters or fewer.");
        ok = false;
      } else if (!TARGET_ID_RE.test(id)) {
        setTargetFieldError("target-id", "Use letters, numbers, -_.~% only.");
        ok = false;
      }
    }
    return ok;
  }

  function resetTargetForm() {
    state.editingTargetId = null;
    $("target-id").value = "";
    $("target-id").disabled = false;
    $("target-name").value = "";
    $("target-desc").value = "";
    $("target-partition").value = "";
    $("target-paging-mode").value = "primary_secondary";
    setTargetFieldError("target-name", "");
    setTargetFieldError("target-id", "");
    updateTargetFormHints();
    renderTargetDeviceOptions([], []);
  }

  function editTarget(id) {
    const target = (state.targets || []).find((item) => item.id === id);
    if (!target) return;
    state.editingTargetId = target.id;
    $("target-id").value = target.id;
    $("target-id").disabled = true;
    $("target-name").value = target.name || "";
    $("target-desc").value = target.description || "";
    $("target-partition").value = target.partitionPath || ("~/strata/" + target.id);
    $("target-paging-mode").value = target.pagingMode || "broadcast";
    setTargetFieldError("target-name", "");
    setTargetFieldError("target-id", "");
    updateTargetFormHints();
    renderTargetDeviceOptions(target.primaryDeviceIds || target.deviceIds || [], target.secondaryDeviceIds || []);
    setFormOpen("target-form-wrap", true);
    $("target-form").scrollIntoView({ behavior: "smooth", block: "start" });
    $("target-name").focus();
  }

  function renderTargets() {
    const targets = state.targets || [];
    $("target-count").textContent = targets.length + (targets.length === 1 ? " partition" : " partitions");
    const navCount = $("nav-targets-count");
    if (navCount) navCount.textContent = String(targets.length);
    const byId = new Map((state.devices || []).map((d) => [d.id, d]));
    const nameOf = (id) => {
      const dev = byId.get(id);
      return dev ? (dev.name + (dev.enabled ? "" : " [disabled]")) : id + " [missing]";
    };
    const list = $("target-list");
    if (targets.length === 0) {
      list.innerHTML = '<div class="empty">No partitions yet. Create one to give a partition (for example ~/strata/payments) its own primary/secondary pager and rotation.</div>';
      return;
    }
    list.innerHTML = targets.map((target) => {
      const primaryIDs = target.primaryDeviceIds && target.primaryDeviceIds.length
        ? target.primaryDeviceIds : (target.deviceIds || []);
      const secondaryIDs = target.secondaryDeviceIds || [];
      const primaryChips = primaryIDs.length
        ? primaryIDs.map((id) => '<span class="badge">' + esc(nameOf(id)) + '</span>').join(" ")
        : '<span class="muted">No primary devices</span>';
      const secondaryChips = secondaryIDs.length
        ? secondaryIDs.map((id) => '<span class="badge">' + esc(nameOf(id)) + '</span>').join(" ")
        : '<span class="muted">No secondary devices</span>';
      const mode = target.pagingMode || "broadcast";
      const rotation = target.schedule && target.schedule.enabled
        ? '<span class="badge rotation">Rotation · ' + esc(target.schedule.strategy || "round_robin") + '</span>'
        : '';
      const override = target.override
        ? '<span class="badge override">Override active' + (target.override.note ? ' · ' + esc(target.override.note) : '') + '</span>'
        : '';
      return '<div class="device-item" data-target-id="' + esc(target.id) + '">' +
        '<div class="device-meta">' +
          '<div class="device-title">' +
            '<span>' + esc(target.name) + '</span>' +
            '<span class="token-chip">' + esc(target.id) + '</span>' +
            '<span class="partition-path">' + esc(target.partitionPath || ("~/strata/" + target.id)) + '</span>' +
            '<span class="badge ' + (mode === "primary_secondary" ? "shift_override" : "") + '">' + esc(pagingLabel(mode)) + '</span>' +
            rotation + override +
          '</div>' +
          (target.description ? '<div class="device-sub"><span>' + esc(target.description) + '</span></div>' : '') +
          '<div class="route-summary">' +
            '<div class="route-row"><span class="route-label"><span class="badge primary">Primary</span></span><span class="route-devices">' + primaryChips + '</span></div>' +
            '<div class="route-row"><span class="route-label"><span class="badge secondary">Secondary</span></span><span class="route-devices">' + secondaryChips + '</span></div>' +
          '</div>' +
        '</div>' +
        '<div class="device-actions">' +
          '<button type="button" class="sm" data-action="edit-target" data-id="' + esc(target.id) + '">Edit</button>' +
          '<button type="button" class="sm" data-action="rotation-target" data-id="' + esc(target.id) + '">Rotation</button>' +
          '<button type="button" class="sm warning" data-action="override-target" data-id="' + esc(target.id) + '">Override</button>' +
          (target.override ? '<button type="button" class="sm danger" data-action="clear-target-override" data-id="' + esc(target.id) + '">Clear Override</button>' : '') +
          '<button type="button" class="sm danger" data-action="delete-target" data-id="' + esc(target.id) + '">Delete</button>' +
        '</div>' +
      '</div>';
    }).join("");
    renderOverrideScopeOptions();
  }

  function overrideEntries() {
    const st = state.status || {};
    const out = [];
    if (st.override) {
      out.push({ default: true, title: "Default rotation", deviceNames: [], until: st.override.until || "", note: st.override.note || "" });
    }
    for (const target of (state.targets || [])) {
      if (!target.override) continue;
      const names = (target.override.deviceIds || []).map((id) => {
        const dev = (state.devices || []).find((d) => d.id === id);
        return dev ? dev.name : id;
      });
      out.push({ default: false, title: target.name, deviceNames: names, until: target.override.until || "", note: target.override.note || "", targetId: target.id });
    }
    return out;
  }

  function renderOverrides() {
    const entries = overrideEntries();
    const items = entries.map((entry) => {
      const until = entry.until ? ("until " + fmtDate(entry.until)) : "indefinite";
      const detail = [entry.default ? "Default rotation" : entry.title, entry.deviceNames.join(", "), until, entry.note]
        .filter(Boolean).join(" · ");
      const clear = entry.default
        ? '<button type="button" class="sm danger" data-action="clear-override">Clear</button>'
        : '<button type="button" class="sm danger" data-action="clear-target-override" data-id="' + esc(entry.targetId) + '">Clear</button>';
      return '<div class="override-item"><div>' + esc(detail) + '</div>' + clear + '</div>';
    });
    $("override-count").textContent = items.length ? (items.length + " active") : "None active";
    $("override-list").innerHTML = items.length
      ? items.join("")
      : '<div class="empty">No active overrides. The default rotation and partition policies are in effect.</div>';
    const navCount = $("nav-overrides-count");
    if (navCount) navCount.textContent = items.length ? String(items.length) : "";
  }

  function updateScheduleFieldVisibility() {
    const t = $("sched-interval-type").value;
    $("field-handoff-weekday").style.display = (t === "weekly") ? "flex" : "none";
    $("field-handoff-hour").style.display = (t === "custom_hours") ? "none" : "flex";
    $("field-shift-hours").style.display = (t === "daily_hours") ? "flex" : "none";
    $("field-interval-count").style.display = (t === "daily_hours") ? "none" : "flex";
  }

  function renderRosterDraft() {
    const byId = new Map((state.devices || []).map((d) => [d.id, d]));
    const list = $("roster-list");
    if (state.rosterDraft.length === 0) {
      list.innerHTML = '<div class="empty">Roster is empty. Add devices below to rotate between them.</div>';
    } else {
      list.innerHTML = state.rosterDraft.map((id, idx) => {
        const dev = byId.get(id);
        const label = dev ? (dev.name + (dev.owner ? " (" + dev.owner + ")" : "") + (dev.enabled ? "" : " [disabled]")) : id;
        return '<div class="roster-row">' +
          '<span><strong>#' + (idx + 1) + '</strong> ' + esc(label) + '</span>' +
          '<div class="inline-row">' +
            '<button type="button" class="sm" data-action="roster-up" data-idx="' + idx + '" ' + (idx === 0 ? "disabled" : "") + '>Up</button>' +
            '<button type="button" class="sm" data-action="roster-down" data-idx="' + idx + '" ' + (idx === state.rosterDraft.length - 1 ? "disabled" : "") + '>Down</button>' +
            '<button type="button" class="sm danger" data-action="roster-remove" data-idx="' + idx + '">Remove</button>' +
          '</div>' +
        '</div>';
      }).join("");
    }

    const addSel = $("roster-add-select");
    const available = (state.devices || []).filter((d) => !state.rosterDraft.includes(d.id));
    if (available.length === 0) {
      addSel.innerHTML = '<option value="">All registered devices are in roster</option>';
      $("btn-roster-add").disabled = true;
    } else {
      addSel.innerHTML = available.map((d) =>
        '<option value="' + esc(d.id) + '">' + esc(d.name + (d.owner ? " (" + d.owner + ")" : "")) + '</option>'
      ).join("");
      $("btn-roster-add").disabled = false;
    }
  }

  function pageStatusLabel(status) {
    switch (status) {
      case "acked": return "Acknowledged";
      case "escalated": return "Escalated";
      case "nacked": return "Nacked";
      default: return "Pending ack";
    }
  }

  function pageStatusClass(status) {
    switch (status) {
      case "acked": return "ok";
      case "escalated": return "escalated";
      case "nacked": return "nacked";
      default: return "pending";
    }
  }

  function severityClass(severity) {
    const s = String(severity || "").toLowerCase();
    if (s === "critical" || s === "error" || s === "high") return "critical";
    if (s === "warning" || s === "warn" || s === "medium") return "warning";
    return "info";
  }

  function renderPages() {
    const allPages = (state.pages || []).slice().sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
    const filter = state.pageFilter || "all";
    const q = (state.pageSearch || "").trim().toLowerCase();
    const pages = allPages.filter((p) => {
      if (filter === "active" && !(p.status === "pending" || p.status === "escalated")) return false;
      if (filter === "acked" && p.status !== "acked") return false;
      if (filter === "nacked" && p.status !== "nacked") return false;
      if (q) {
        const hay = [p.title, p.body, p.targetId, p.source, p.severity, p.status].join(" ").toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    document.querySelectorAll("[data-page-filter]").forEach((btn) => {
      btn.classList.toggle("active", btn.getAttribute("data-page-filter") === filter);
    });
    const countEl = $("pages-count");
    if (countEl) countEl.textContent = allPages.length + (allPages.length === 1 ? " page" : " pages");

    const el = $("pages-list");
    if (!el) return;
    if (!pages.length) {
      el.innerHTML = '<div class="empty">' + (allPages.length ? "No pages match this filter." : "No pages dispatched yet.") + '</div>';
      return;
    }
    el.innerHTML = pages.map((p) => {
      const sevCls = severityClass(p.severity);
      const safeUrl = /^https?:\/\//i.test(p.url || "") ? p.url : "";
      const responses = (p.responses || []).map((r) => {
        const who = r.deviceName || r.deviceId || "unknown device";
        const label = r.action === "ack" ? "ACK" : "NACK";
        const escalated = r.escalatedToName ? ' → escalated to ' + esc(r.escalatedToName) : "";
        const note = r.note ? ' · "' + esc(r.note) + '"' : "";
        return '<div class="response-item response-' + esc(r.action) + '">' +
          '<span class="response-dot"></span>' +
          '<span><strong>' + label + '</strong> by ' + esc(who) + escalated +
          ' <span class="muted">· ' + esc(fmtAgo(r.respondedAt)) + '</span>' + note + '</span>' +
        '</div>';
      }).join("");
      return '<article class="page-card sev-' + sevCls + '">' +
        '<div class="page-sev" aria-hidden="true"></div>' +
        '<div class="page-card-main">' +
          '<div class="page-head-row">' +
            '<div class="page-title-line">' +
              '<span class="sev-badge sev-' + sevCls + '">' + esc(String(p.severity || "alert").toUpperCase()) + '</span>' +
              '<strong class="page-title">' + esc(p.title || p.id) + '</strong>' +
            '</div>' +
            '<span class="badge ' + pageStatusClass(p.status) + '">' + esc(pageStatusLabel(p.status)) + '</span>' +
          '</div>' +
          (p.body ? '<p class="page-body">' + esc(p.body) + '</p>' : '') +
          '<div class="page-meta">' +
            (p.targetId ? '<span class="meta-chip">target <code>' + esc(p.targetId) + '</code></span>' : '') +
            (p.source ? '<span class="meta-chip">route <code>' + esc(p.source) + '</code></span>' : '') +
            '<span class="meta-chip" title="' + esc(fmtDate(p.createdAt)) + '">' + esc(fmtAgo(p.createdAt)) + '</span>' +
            (safeUrl ? '<a class="page-link" href="' + esc(safeUrl) + '" target="_blank" rel="noreferrer">Open alert →</a>' : '') +
          '</div>' +
          (responses
            ? '<div class="responses">' + responses + '</div>'
            : '<div class="responses muted">Waiting for device response' + (p.status === "escalated" ? " — escalated to secondary" : "") + '</div>') +
        '</div>' +
      '</article>';
    }).join("");
  }

  function activePagesList() {
    return (state.pages || [])
      .filter((p) => p.status === "pending" || p.status === "escalated")
      .slice()
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  function renderOverviewStats() {
    const devices = state.devices || [];
    const enabled = devices.filter((d) => d.enabled);
    const activePages = activePagesList();
    const targets = state.targets || [];
    const ooo = (state.status && state.status.oooDevices) || [];

    setText("stat-devices", enabled.length);
    setText("stat-devices-hint", devices.length + " registered" + (devices.length - enabled.length ? " · " + (devices.length - enabled.length) + " disabled" : ""));
    setText("stat-pages", activePages.length);
    setText("stat-pages-hint", activePages.length ? "awaiting acknowledgement" : "all caught up");
    setText("stat-targets", targets.length);
    setText("stat-targets-hint", targets.length ? targets.filter((t) => t.override).length + " with overrides" : "routing policies");
    setText("stat-ooo", ooo.length);
    setText("stat-ooo-hint", ooo.length ? ooo.map((d) => d.name).join(", ").slice(0, 42) : "nobody is out");

    const tones = [
      ["stat-card-pages", activePages.length ? "hot" : "ok"],
      ["stat-card-ooo", ooo.length ? "hot" : ""]
    ];
    tones.forEach(([id, tone]) => {
      const el = $(id);
      if (!el) return;
      el.classList.remove("hot", "ok");
      if (tone) el.classList.add(tone);
    });

    const nav = $("nav-pages-count");
    if (nav) {
      nav.textContent = activePages.length ? String(activePages.length) : "";
      nav.classList.toggle("hot", activePages.length > 0);
    }
  }

  function renderOverview() {
    renderOverviewStats();

    const pages = activePagesList().slice(0, 5);
    const pagesBox = $("overview-pages");
    if (pagesBox) {
      if (!pages.length) {
        pagesBox.innerHTML = '<div class="empty" style="margin:14px 18px">No active pages. Everything is acknowledged.</div>';
      } else {
        pagesBox.innerHTML = pages.map((p) => {
          const sev = severityClass(p.severity);
          const meta = [(p.targetId ? "target " + p.targetId : "default route"), (p.severity || "alert"), fmtAgo(p.createdAt)].join(" · ");
          return '<div class="overview-page sev-' + sev + '">' +
            '<div class="sev-bar" aria-hidden="true"></div>' +
            '<div class="overview-page-main"><strong>' + esc(p.title || p.id) + '</strong><span>' + esc(meta) + '</span></div>' +
            '<span class="badge ' + pageStatusClass(p.status) + '">' + esc(pageStatusLabel(p.status)) + '</span>' +
          '</div>';
        }).join("");
      }
    }

    const shifts = ((state.status && state.status.upcomingShifts) || []).slice(0, 4);
    const shiftsBox = $("overview-shifts");
    if (shiftsBox) {
      if (!shifts.length) {
        shiftsBox.innerHTML = '<div class="empty">No upcoming shifts scheduled.</div>';
      } else {
        shiftsBox.innerHTML = shifts.map((s) =>
          '<div class="mini-row">' +
            '<div><strong>' + esc(s.device.name) + (s.device.owner ? ' · ' + esc(s.device.owner) : '') + '</strong>' +
            '<span>' + esc(fmtDate(s.start)) + ' → ' + esc(fmtDate(s.end)) + '</span></div>' +
            (s.secondary ? '<span class="badge secondary">' + esc(s.secondary.name) + '</span>' : '') +
          '</div>'
        ).join("");
      }
    }

    const overrides = overrideEntries();
    const overridesBox = $("overview-overrides");
    if (overridesBox) {
      if (!overrides.length) {
        overridesBox.innerHTML = '<div class="empty">No active overrides.</div>';
      } else {
        overridesBox.innerHTML = overrides.slice(0, 4).map((o) => {
          const until = o.until ? "until " + fmtDate(o.until) : "indefinite";
          const detail = [o.default ? "global scope" : o.deviceNames.join(", ") || "devices pinned", until, o.note].filter(Boolean).join(" · ");
          return '<div class="mini-row"><div><strong>' + esc(o.default ? "Default rotation" : o.title) + '</strong>' +
            '<span>' + esc(detail) + '</span></div></div>';
        }).join("");
      }
    }
  }

  function renderPartitionRotations() {
    const box = $("partition-rotations");
    if (!box) return;
    const targets = state.targets || [];
    if (!targets.length) {
      box.innerHTML = '<div class="empty">No partitions yet. Create a target to configure per-partition rotation.</div>';
      return;
    }
    box.innerHTML = targets.map((target) => {
      const sc = target.schedule;
      const on = Boolean(sc && sc.enabled);
      const roster = on && Array.isArray(sc.roster) ? sc.roster.length : 0;
      const summary = on
        ? ((sc.strategy || "fair") + " · " + (pagingLabel(sc.pagingMode) || "paging") + " · " + (roster ? roster + " in roster" : "inherits global roster"))
        : "Uses the global rotation schedule";
      return '<div class="mini-row"><div><strong>' + esc(target.name) + '</strong><span>' + esc(summary) + '</span></div>' +
        '<button type="button" class="sm" data-action="rotation-target" data-id="' + esc(target.id) + '">Rotation</button></div>';
    }).join("");
  }

  function renderSchedule(populateInputs) {
    const sc = state.schedule;
    if (sc && populateInputs) {
      $("sched-enabled").checked = Boolean(sc.enabled);
      $("sched-name").value = sc.name || "Primary On-Call";
      $("sched-interval-type").value = sc.intervalType || "weekly";
      $("sched-interval-count").value = String(sc.intervalCount || 1);
      $("sched-shift-hours").value = String(sc.shiftHours || 8);
      $("sched-weekday").value = String(sc.handoffWeekday ?? 1);
      $("sched-hour").value = String(sc.handoffHour ?? 9);
      $("sched-tz").value = sc.timezone || "UTC";
      $("sched-anchor").value = sc.anchorTime || "";
      $("sched-strategy").value = sc.strategy || "fair";
      $("sched-paging-mode").value = sc.pagingMode || "primary_secondary";
      state.rosterDraft = Array.isArray(sc.roster) ? sc.roster.slice() : [];
      updateScheduleFieldVisibility();
    }
    renderRosterDraft();

    const shifts = (state.status && state.status.upcomingShifts) || [];
    const shiftEl = $("upcoming-shifts");
    if (shifts.length === 0) {
      shiftEl.innerHTML = '<div class="empty">Enable rotation and add at least one enabled device to the roster, then save the schedule to preview upcoming shifts.</div>';
    } else {
      const enabledDevices = (state.devices || []).filter((d) => d.enabled);
      shiftEl.innerHTML = shifts.map((s) => {
        const options = enabledDevices.map((d) =>
          '<option value="' + esc(d.id) + '"' + (d.id === s.device.id ? " selected" : "") + '>' +
            esc(d.name + (d.owner ? ' · ' + d.owner : '')) +
          '</option>'
        ).join("");
        const overrideBadge = s.overridden
          ? '<span class="badge shift_override">Shift override' + (s.overrideNote ? ' · ' + esc(s.overrideNote) : '') + '</span>'
          : '';
        const secondary = s.secondary
          ? '<span class="badge secondary">Secondary · ' + esc(s.secondary.name) + '</span>'
          : '';
        return '<div class="shift-item ' + (s.overridden ? 'overridden' : '') + '">' +
          '<strong>' + esc(s.device.name) + (s.device.owner ? ' · ' + esc(s.device.owner) : '') + '</strong>' +
          '<span>' + esc(fmtDate(s.start)) + ' → ' + esc(fmtDate(s.end)) + '</span>' +
          secondary +
          overrideBadge +
          '<div class="shift-actions">' +
            '<select data-shift-device>' + options + '</select>' +
            '<button type="button" class="sm" data-action="override-shift" data-start="' + esc(s.start) + '" data-end="' + esc(s.end) + '">Override</button>' +
            (s.overridden ? '<button type="button" class="sm danger" data-action="clear-shift-override" data-start="' + esc(s.start) + '">Clear</button>' : '') +
          '</div>' +
        '</div>';
      }).join("");
    }
  }

  function updateRotationFieldVisibility() {
    const t = $("rot-interval-type").value;
    $("rot-field-weekday").style.display = (t === "weekly") ? "flex" : "none";
    $("rot-field-hour").style.display = (t === "custom_hours") ? "none" : "flex";
    $("rot-field-shift-hours").style.display = (t === "daily_hours") ? "flex" : "none";
    $("rot-field-interval-count").style.display = (t === "daily_hours") ? "none" : "flex";
  }

  function renderTargetRosterDraft() {
    const byId = new Map((state.devices || []).map((d) => [d.id, d]));
    const list = $("rot-roster-list");
    if (state.targetRosterDraft.length === 0) {
      list.innerHTML = '<div class="empty">Roster is empty. Add devices below to rotate between them.</div>';
    } else {
      list.innerHTML = state.targetRosterDraft.map((id, idx) => {
        const dev = byId.get(id);
        const label = dev ? (dev.name + (dev.owner ? " (" + dev.owner + ")" : "") + (dev.enabled ? "" : " [disabled]")) : id;
        return '<div class="roster-row">' +
          '<span><strong>#' + (idx + 1) + '</strong> ' + esc(label) + '</span>' +
          '<div class="inline-row">' +
            '<button type="button" class="sm" data-action="rot-roster-up" data-idx="' + idx + '" ' + (idx === 0 ? "disabled" : "") + '>Up</button>' +
            '<button type="button" class="sm" data-action="rot-roster-down" data-idx="' + idx + '" ' + (idx === state.targetRosterDraft.length - 1 ? "disabled" : "") + '>Down</button>' +
            '<button type="button" class="sm danger" data-action="rot-roster-remove" data-idx="' + idx + '">Remove</button>' +
          '</div>' +
        '</div>';
      }).join("");
    }
    const addSel = $("rot-roster-add-select");
    const available = (state.devices || []).filter((d) => !state.targetRosterDraft.includes(d.id));
    if (available.length === 0) {
      addSel.innerHTML = '<option value="">All registered devices are in roster</option>';
      $("btn-rot-roster-add").disabled = true;
    } else {
      addSel.innerHTML = available.map((d) =>
        '<option value="' + esc(d.id) + '">' + esc(d.name + (d.owner ? " (" + d.owner + ")" : "")) + '</option>'
      ).join("");
      $("btn-rot-roster-add").disabled = false;
    }
  }

  function renderRotationPreview(route) {
    const box = $("rot-preview");
    if (!route) {
      box.innerHTML = '<div class="empty">Save the rotation to preview its resolved shifts.</div>';
      return;
    }
    const shifts = [];
    if (route.currentShift) shifts.push(route.currentShift);
    for (const shift of (route.upcomingShifts || [])) shifts.push(shift);
    if (shifts.length === 0) {
      box.innerHTML = '<div class="empty">No active rotation. Using ' + esc(pagingLabel(route.pagingMode) || "static assignment") + '.</div>';
      return;
    }
    box.innerHTML = shifts.map((s) =>
      '<div class="shift-item ' + (s.overridden ? "overridden" : "") + '">' +
        '<strong>' + esc(s.device.name) + '</strong>' +
        (s.secondary ? '<span>Secondary: ' + esc(s.secondary.name) + '</span>' : "") +
        '<span>' + esc(fmtDate(s.start)) + ' → ' + esc(fmtDate(s.end)) + '</span>' +
      '</div>'
    ).join("");
  }

  async function refreshRotationPreview() {
    if (!state.rotationTargetId) return;
    try {
      const data = await api("GET", "/api/targets/" + encodeURIComponent(state.rotationTargetId) + "/route?upcoming=5");
      renderRotationPreview(data.route);
    } catch (err) {
      $("rot-preview").innerHTML = '<div class="empty">' + esc(err.message) + '</div>';
    }
  }

  function openRotationDialog(id) {
    const target = (state.targets || []).find((t) => t.id === id);
    if (!target) return;
    state.rotationTargetId = target.id;
    const base = target.schedule || state.schedule || {};
    const schedule = {
      enabled: target.schedule ? Boolean(target.schedule.enabled) : true,
      name: target.schedule && target.schedule.name ? target.schedule.name : (target.name + " rotation"),
      strategy: (target.schedule && target.schedule.strategy) || base.strategy || "fair",
      pagingMode: (target.schedule && target.schedule.pagingMode) || ((target.pagingMode === "primary_only" || target.pagingMode === "broadcast") ? target.pagingMode : "primary_secondary"),
      timezone: (target.schedule && target.schedule.timezone) || base.timezone || "UTC",
      intervalType: (target.schedule && target.schedule.intervalType) || base.intervalType || "weekly",
      intervalCount: (target.schedule && target.schedule.intervalCount) || base.intervalCount || 1,
      shiftHours: (target.schedule && target.schedule.shiftHours) || base.shiftHours || 8,
      handoffHour: (target.schedule && target.schedule.handoffHour != null) ? target.schedule.handoffHour : (base.handoffHour != null ? base.handoffHour : 9),
      handoffWeekday: (target.schedule && target.schedule.handoffWeekday != null) ? target.schedule.handoffWeekday : (base.handoffWeekday != null ? base.handoffWeekday : 1),
      anchorTime: (target.schedule && target.schedule.anchorTime) || base.anchorTime || new Date().toISOString().replace(/\.\d{3}Z$/, "Z"),
      roster: (target.schedule && Array.isArray(target.schedule.roster) && target.schedule.roster.length)
        ? target.schedule.roster.slice()
        : (target.primaryDeviceIds || target.deviceIds || []).concat(target.secondaryDeviceIds || [])
    };
    $("rotation-target-name").textContent = target.partitionPath || ("~/strata/" + target.id);
    $("rot-enabled").checked = Boolean(schedule.enabled);
    $("rot-strategy").value = schedule.strategy || "fair";
    $("rot-paging").value = schedule.pagingMode || "primary_secondary";
    $("rot-interval-type").value = schedule.intervalType || "weekly";
    $("rot-interval-count").value = String(schedule.intervalCount || 1);
    $("rot-shift-hours").value = String(schedule.shiftHours || 8);
    $("rot-weekday").value = String(schedule.handoffWeekday ?? 1);
    $("rot-hour").value = String(schedule.handoffHour ?? 9);
    $("rot-tz").value = schedule.timezone || "UTC";
    $("rot-anchor").value = schedule.anchorTime || "";
    state.targetRosterDraft = Array.from(new Set(schedule.roster));
    updateRotationFieldVisibility();
    renderTargetRosterDraft();
    renderRotationPreview(null);
    if (!$("rotation-dialog").open) $("rotation-dialog").showModal();
    refreshRotationPreview();
  }

  function renderCalendar() {
    const cfg = state.calendar || {};
    $("cal-provider").value = cfg.provider || "ics";
    $("cal-url").value = cfg.icsUrl || "";
    $("cal-keywords").value = (cfg.keywords || []).join(", ");
    $("cal-enabled").checked = Boolean(cfg.enabled);
    const badge = $("calendar-source");
    if (cfg.enabled && cfg.icsUrl) {
      badge.textContent = (cfg.provider || "ics") + " feed";
      badge.className = "badge ok";
    } else {
      badge.textContent = "Not configured";
      badge.className = "badge";
    }
    const status = [];
    if (cfg.lastSyncAt) status.push("Last sync: " + fmtDate(cfg.lastSyncAt));
    if (cfg.lastError) status.push("Error: " + cfg.lastError);
    $("calendar-status").textContent = status.join(" · ");
    if (!$("ooo-start").value && !$("ooo-end").value) {
      const start = new Date();
      start.setMinutes(0, 0, 0);
      const end = new Date(start.getTime() + 24 * 60 * 60 * 1000);
      $("ooo-start").value = new Date(start.getTime() - start.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
      $("ooo-end").value = new Date(end.getTime() - end.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
    }
    const events = state.oooEvents || cfg.events || [];
    const list = $("ooo-list");
    if (!events.length) {
      list.innerHTML = '<div class="empty">No upcoming OOO windows detected.</div>';
      return;
    }
    list.innerHTML = events.map((event) => {
      const source = event.source === "manual" ? "manual" : (event.provider || "ics");
      return '<div class="ooo-item">' +
        '<div><strong>' + esc(event.summary || "Out of office") + '</strong> · ' +
          esc(fmtDate(event.start)) + ' → ' + esc(fmtDate(event.end)) +
          ' <span class="badge ' + (event.source === "manual" ? "manual" : "shift_override") + '">' + esc(source) + '</span></div>' +
        '<button type="button" class="sm danger" data-action="delete-ooo" data-id="' + esc(event.id) + '">Remove</button>' +
      '</div>';
    }).join("");
  }

  function renderMe() {
    const me = state.me;
    const chip = $("user-chip");
    const logout = $("btn-logout");
    if (me && me.authenticated) {
      chip.style.display = "inline-flex";
      chip.textContent = (me.name || me.email || me.id || "signed in") + (me.admin ? " · admin" : "");
      logout.style.display = me.ssoEnabled ? "inline-flex" : "none";
      $("btn-auth-toggle").style.display = "none";
      $("auth-card").style.display = "none";
    } else {
      chip.style.display = "none";
      logout.style.display = "none";
    }
  }

  async function loadMe() {
    try {
      state.me = await api("GET", "/api/me");
      renderMe();
    } catch (_) {
      state.me = null;
    }
  }

  async function refresh(populateScheduleInputs = true) {
    try {
      const data = await api("GET", "/api/status");
      state.status = data.status;
      state.devices = data.devices || [];
      state.targets = data.targets || [];
      state.pages = data.pages || [];
      state.schedule = data.schedule;
      state.calendar = data.calendar || state.calendar;
      state.oooEvents = data.oooEvents || [];
      renderHero();
      renderDevices();
      renderTargets();
      renderOverrides();
      renderCalendar();
      renderPages();
      renderOverview();
      renderPartitionRotations();
      if (state.editingTargetId) {
        const editing = state.targets.find((t) => t.id === state.editingTargetId) || {};
        renderTargetDeviceOptions(editing.primaryDeviceIds || editing.deviceIds || [], editing.secondaryDeviceIds || []);
      } else if (!$("target-primary-options").children.length) {
        renderTargetDeviceOptions([], []);
      }
      const ovSel = overrideDeviceSelection();
      renderOverrideOptions(ovSel.length ? ovSel : []);
      updateTargetFormHints();
      renderSchedule(populateScheduleInputs);
    } catch (err) {
      toast(err.message, "error");
    }
  }

  // Event listeners
  $("btn-refresh").addEventListener("click", () => refresh(true));

  document.querySelectorAll("[data-view-link]").forEach((btn) => {
    btn.addEventListener("click", () => showView(btn.getAttribute("data-view-link")));
  });
  if ($("btn-menu")) $("btn-menu").addEventListener("click", () => {
    $("sidebar").classList.toggle("open");
    $("sidebar-backdrop").classList.toggle("show");
  });
  if ($("sidebar-backdrop")) $("sidebar-backdrop").addEventListener("click", closeSidebar);
  window.addEventListener("hashchange", () => {
    const hash = (location.hash || "").replace(/^#/, "");
    if (VIEWS[hash]) showView(hash, false);
  });

  $("btn-new-device").addEventListener("click", () => {
    const wrap = $("device-form-wrap");
    const open = wrap.hidden;
    setFormOpen("device-form-wrap", open);
    if (open) $("dev-name").focus();
  });
  $("btn-device-cancel").addEventListener("click", () => setFormOpen("device-form-wrap", false));

  $("btn-new-target").addEventListener("click", () => {
    const wrap = $("target-form-wrap");
    const open = wrap.hidden;
    if (open) resetTargetForm();
    setFormOpen("target-form-wrap", open);
    if (open) $("target-name").focus();
  });

  document.querySelectorAll("[data-page-filter]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.pageFilter = btn.getAttribute("data-page-filter") || "all";
      renderPages();
    });
  });
  $("pages-search").addEventListener("input", (e) => {
    state.pageSearch = e.target.value;
    renderPages();
  });

  $("btn-device-edit-cancel").addEventListener("click", () => {
    state.editingDeviceId = null;
    $("device-edit-dialog").close();
  });
  $("device-edit-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!state.editingDeviceId) return;
    const name = $("edit-device-name").value.trim();
    if (!name) {
      toast("Device name is required", "error");
      return;
    }
    try {
      await api("PUT", "/api/devices/" + encodeURIComponent(state.editingDeviceId), {
        name,
        owner: $("edit-device-owner").value.trim()
      });
      $("device-edit-dialog").close();
      state.editingDeviceId = null;
      toast("Device updated", "ok");
      await refresh(false);
    } catch (err) {
      toast(err.message, "error");
    }
  });
  $("btn-logout").addEventListener("click", () => {
    window.location.href = (state.me && state.me.logoutUrl) || "/auth/logout";
  });
  $("btn-auth-toggle").addEventListener("click", () => {
    const el = $("auth-card");
    el.style.display = el.style.display === "block" ? "none" : "block";
    $("admin-token-input").value = getAdminToken();
  });
  $("auth-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    setAdminToken($("admin-token-input").value.trim());
    await refresh(true);
    toast("Admin token saved", "ok");
  });
  $("btn-auth-clear").addEventListener("click", () => {
    setAdminToken("");
    $("admin-token-input").value = "";
    toast("Cleared saved admin token", "");
  });

  $("btn-test-oncall").addEventListener("click", async () => {
    if (!window.confirm("Send a test page to the current on-call devices?")) return;
    try {
      const res = await api("POST", "/api/oncall/test");
      const names = (res.pagedDevices || []).map((d) => d.name).join(", ");
      toast("Test page sent to: " + (names || "on-call"), "ok");
      await refresh(false);
    } catch (err) {
      toast(err.message, "error");
    }
  });

  $("device-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    try {
      const payload = {
        name: $("dev-name").value.trim(),
        owner: $("dev-owner").value.trim(),
        token: $("dev-token").value.trim(),
        enabled: true,
        addToRoster: $("dev-add-roster").checked
      };
      const res = await api("POST", "/api/devices", payload);
      $("dev-name").value = "";
      $("dev-owner").value = "";
      $("dev-token").value = "";
      setFormOpen("device-form-wrap", false);
      toast("Registered device " + res.device.name, "ok");
      await refresh(true);
    } catch (err) {
      toast(err.message, "error");
    }
  });

  $("target-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!validateTargetForm()) {
      toast("Fix the highlighted target fields", "error");
      return;
    }
    try {
      const selected = targetDeviceSelection();
      const payload = {
        name: $("target-name").value.trim(),
        description: $("target-desc").value.trim(),
        partitionPath: $("target-partition").value.trim(),
        pagingMode: $("target-paging-mode").value,
        primaryDeviceIds: selected.primary,
        secondaryDeviceIds: selected.secondary
      };
      if (state.editingTargetId) {
        await api("PUT", "/api/targets/" + encodeURIComponent(state.editingTargetId), payload);
        toast("Partition updated", "ok");
      } else {
        const id = $("target-id").value.trim();
        if (id) payload.id = id;
        await api("POST", "/api/targets", payload);
        toast("Partition created", "ok");
      }
      resetTargetForm();
      setFormOpen("target-form-wrap", false);
      await refresh(true);
    } catch (err) {
      toast(err.message, "error");
    }
  });
  $("btn-target-reset").addEventListener("click", () => {
    resetTargetForm();
    setFormOpen("target-form-wrap", false);
  });
  $("target-name").addEventListener("input", () => {
    setTargetFieldError("target-name", "");
    updateTargetFormHints();
  });
  $("target-id").addEventListener("input", () => {
    setTargetFieldError("target-id", "");
    updateTargetFormHints();
  });

  $("sched-interval-type").addEventListener("change", updateScheduleFieldVisibility);
  $("btn-browser-tz").addEventListener("click", () => {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (tz) $("sched-tz").value = tz;
  });
  $("btn-anchor-now").addEventListener("click", () => {
    $("sched-anchor").value = new Date().toISOString().replace(/\.\d{3}Z$/, "Z");
  });

  $("btn-roster-add").addEventListener("click", () => {
    const id = $("roster-add-select").value;
    if (id && !state.rosterDraft.includes(id)) {
      state.rosterDraft.push(id);
      renderRosterDraft();
    }
  });

  $("schedule-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    try {
      const payload = {
        enabled: $("sched-enabled").checked,
        name: $("sched-name").value.trim(),
        timezone: $("sched-tz").value.trim(),
        intervalType: $("sched-interval-type").value,
        intervalCount: parseInt($("sched-interval-count").value, 10) || 1,
        shiftHours: parseInt($("sched-shift-hours").value, 10) || 8,
        handoffHour: parseInt($("sched-hour").value, 10) || 0,
        handoffWeekday: parseInt($("sched-weekday").value, 10) || 0,
        anchorTime: $("sched-anchor").value.trim(),
        roster: state.rosterDraft,
        strategy: $("sched-strategy").value,
        pagingMode: $("sched-paging-mode").value
      };
      await api("PUT", "/api/schedule", payload);
      toast("Schedule saved", "ok");
      await refresh(true);
    } catch (err) {
      toast(err.message, "error");
    }
  });

  $("override-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const scope = $("override-scope").value;
    const ids = overrideDeviceSelection();
    if (!ids.length) {
      toast("Select at least one enabled device for the override", "error");
      return;
    }
    const mode = $("override-duration").value;
    const body = {
      deviceIds: ids,
      note: $("override-note").value.trim()
    };
    if (scope) body.targetId = scope;
    if (mode === "handoff") {
      let end = "";
      if (scope) {
        try {
          const data = await api("GET", "/api/targets/" + encodeURIComponent(scope) + "/route?upcoming=0");
          end = data.route && data.route.currentShift ? data.route.currentShift.end : "";
        } catch (_) {}
      } else if (state.status && state.status.currentShift) {
        end = state.status.currentShift.end;
      }
      if (!end) {
        toast("No active rotation shift to hand off from; choose a duration instead", "error");
        return;
      }
      body.until = end;
    } else if (mode !== "indefinite") {
      body.durationMinutes = parseInt(mode, 10);
    }
    try {
      await api("PUT", "/api/override", body);
      toast("Override applied", "ok");
      await refresh(false);
    } catch (err) {
      toast(err.message, "error");
    }
  });

  $("btn-override-clear").addEventListener("click", async () => {
    const scope = $("override-scope").value;
    try {
      if (scope) {
        await api("DELETE", "/api/override?targetId=" + encodeURIComponent(scope));
      } else {
        await api("DELETE", "/api/override");
      }
      toast("Override cleared", "ok");
      await refresh(false);
    } catch (err) {
      toast(err.message, "error");
    }
  });

  $("calendar-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    try {
      const keywords = $("cal-keywords").value.split(",").map((k) => k.trim()).filter(Boolean);
      const data = await api("PUT", "/api/calendar", {
        enabled: $("cal-enabled").checked,
        provider: $("cal-provider").value,
        icsUrl: $("cal-url").value.trim(),
        keywords
      });
      state.calendar = data.calendar;
      renderCalendar();
      toast("Calendar settings saved", "ok");
      await refresh(false);
    } catch (err) {
      toast(err.message, "error");
    }
  });

  $("btn-cal-sync").addEventListener("click", async () => {
    try {
      await api("PUT", "/api/calendar", {
        enabled: $("cal-enabled").checked,
        provider: $("cal-provider").value,
        icsUrl: $("cal-url").value.trim(),
        keywords: $("cal-keywords").value.split(",").map((k) => k.trim()).filter(Boolean)
      });
      const data = await api("POST", "/api/calendar/sync");
      state.calendar = data.calendar;
      state.oooEvents = data.oooEvents || [];
      renderCalendar();
      toast("Calendar synced: " + (state.oooEvents.length) + " OOO event(s)", "ok");
      await refresh(false);
    } catch (err) {
      toast(err.message, "error");
    }
  });

  $("ooo-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    try {
      const start = new Date($("ooo-start").value);
      const end = new Date($("ooo-end").value);
      if (isNaN(start.getTime()) || isNaN(end.getTime())) {
        toast("Choose valid OOO start and end times", "error");
        return;
      }
      await api("POST", "/api/calendar/ooo", {
        start: start.toISOString(),
        end: end.toISOString(),
        summary: $("ooo-summary").value.trim() || "Out of office"
      });
      $("ooo-summary").value = "";
      toast("Manual OOO added", "ok");
      await refresh(false);
    } catch (err) {
      toast(err.message, "error");
    }
  });

  $("rot-interval-type").addEventListener("change", updateRotationFieldVisibility);
  $("btn-rot-roster-add").addEventListener("click", () => {
    const id = $("rot-roster-add-select").value;
    if (id && !state.targetRosterDraft.includes(id)) {
      state.targetRosterDraft.push(id);
      renderTargetRosterDraft();
    }
  });
  $("btn-rotation-cancel").addEventListener("click", () => {
    state.rotationTargetId = null;
    $("rotation-dialog").close();
  });
  $("rotation-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!state.rotationTargetId) return;
    try {
      const schedule = {
        enabled: $("rot-enabled").checked,
        name: $("rotation-target-name").textContent + " rotation",
        strategy: $("rot-strategy").value,
        pagingMode: $("rot-paging").value,
        timezone: $("rot-tz").value.trim(),
        intervalType: $("rot-interval-type").value,
        intervalCount: parseInt($("rot-interval-count").value, 10) || 1,
        shiftHours: parseInt($("rot-shift-hours").value, 10) || 8,
        handoffHour: parseInt($("rot-hour").value, 10) || 0,
        handoffWeekday: parseInt($("rot-weekday").value, 10) || 0,
        anchorTime: $("rot-anchor").value.trim(),
        roster: state.targetRosterDraft
      };
      await api("PUT", "/api/targets/" + encodeURIComponent(state.rotationTargetId), { schedule });
      toast("Partition rotation saved", "ok");
      $("rotation-dialog").close();
      const id = state.rotationTargetId;
      state.rotationTargetId = null;
      await refresh(true);
      state.rotationTargetId = id;
      await refreshRotationPreview();
      state.rotationTargetId = null;
    } catch (err) {
      toast(err.message, "error");
    }
  });

  // Delegated actions for dynamic lists & override banner
  document.addEventListener("click", async (e) => {
    const gotoBtn = e.target.closest("[data-goto-view]");
    if (gotoBtn) {
      showView(gotoBtn.getAttribute("data-goto-view"));
      return;
    }
    const btn = e.target.closest("[data-action]");
    if (!btn) return;
    const action = btn.getAttribute("data-action");
    const id = btn.getAttribute("data-id");

    try {
      if (action === "clear-override") {
        await api("DELETE", "/api/override");
        toast("Override cleared", "ok");
        await refresh(false);
      } else if (action === "take-oncall" && id) {
        const sel = document.querySelector('select[data-duration-for="' + CSS.escape(id) + '"]');
        const mode = sel ? sel.value : "indefinite";
        const body = { deviceIds: [id], note: "Manual override from On-Call Console" };
        if (mode === "handoff" && state.status && state.status.currentShift) {
          body.until = state.status.currentShift.end;
        } else if (mode !== "indefinite" && mode !== "handoff") {
          body.durationMinutes = parseInt(mode, 10);
        }
        await api("PUT", "/api/override", body);
        toast("Manual override activated", "ok");
        await refresh(false);
      } else if (action === "override-shift") {
        const start = btn.getAttribute("data-start");
        const end = btn.getAttribute("data-end");
        const select = btn.closest(".shift-actions")?.querySelector("select");
        const deviceId = select ? select.value : "";
        if (!start || !end || !deviceId) {
          toast("Select a device for this shift first", "error");
          return;
        }
        await api("PUT", "/api/shifts/override", {
          start,
          end,
          deviceId,
          note: "Shift override from On-Call Console"
        });
        toast("Shift override saved", "ok");
        await refresh(false);
      } else if (action === "clear-shift-override") {
        const start = btn.getAttribute("data-start");
        if (!start) return;
        await api("DELETE", "/api/shifts/override", { start });
        toast("Shift override cleared", "ok");
        await refresh(false);
      } else if (action === "rotation-target" && id) {
        openRotationDialog(id);
      } else if (action === "override-target" && id) {
        const target = (state.targets || []).find((t) => t.id === id);
        showView("overrides");
        $("override-scope").value = id;
        renderOverrideOptions((target && (target.primaryDeviceIds || target.deviceIds)) || []);
        $("override-note").value = target ? ("Override for " + target.name) : "";
        $("override-form").scrollIntoView({ behavior: "smooth", block: "center" });
        toast("Override scope set to " + (target ? target.name : id) + "; choose devices and apply", "");
      } else if (action === "clear-target-override" && id) {
        await api("DELETE", "/api/override?targetId=" + encodeURIComponent(id));
        toast("Partition override cleared", "ok");
        await refresh(false);
      } else if (action === "delete-ooo" && id) {
        if (!confirm("Remove this OOO window? Synced entries may return on the next calendar sync.")) return;
        await api("DELETE", "/api/calendar/ooo/" + encodeURIComponent(id));
        toast("OOO event removed", "ok");
        await refresh(false);
      } else if (action === "rot-roster-up") {
        const idx = parseInt(btn.getAttribute("data-idx"), 10);
        if (idx > 0) {
          const tmp = state.targetRosterDraft[idx - 1];
          state.targetRosterDraft[idx - 1] = state.targetRosterDraft[idx];
          state.targetRosterDraft[idx] = tmp;
          renderTargetRosterDraft();
        }
      } else if (action === "rot-roster-down") {
        const idx = parseInt(btn.getAttribute("data-idx"), 10);
        if (idx < state.targetRosterDraft.length - 1) {
          const tmp = state.targetRosterDraft[idx + 1];
          state.targetRosterDraft[idx + 1] = state.targetRosterDraft[idx];
          state.targetRosterDraft[idx] = tmp;
          renderTargetRosterDraft();
        }
      } else if (action === "rot-roster-remove") {
        const idx = parseInt(btn.getAttribute("data-idx"), 10);
        state.targetRosterDraft.splice(idx, 1);
        renderTargetRosterDraft();
      } else if (action === "edit-device" && id) {
        const device = (state.devices || []).find((d) => d.id === id);
        if (!device) return;
        state.editingDeviceId = device.id;
        $("edit-device-name").value = device.name || "";
        $("edit-device-owner").value = device.owner || "";
        if (!$("device-edit-dialog").open) $("device-edit-dialog").showModal();
        $("edit-device-name").focus();
      } else if (action === "test-device" && id) {
        await api("POST", "/api/devices/" + encodeURIComponent(id) + "/test");
        toast("Test page sent", "ok");
        await refresh(false);
      } else if (action === "delete-device" && id) {
        if (!confirm("Delete this device from the on-call backend?")) return;
        await api("DELETE", "/api/devices/" + encodeURIComponent(id));
        toast("Device deleted", "ok");
        await refresh(true);
      } else if (action === "edit-target" && id) {
        editTarget(id);
      } else if (action === "delete-target" && id) {
        if (!confirm("Delete this notification target?")) return;
        await api("DELETE", "/api/targets/" + encodeURIComponent(id));
        if (state.editingTargetId === id) resetTargetForm();
        toast("Target deleted", "ok");
        await refresh(true);
      } else if (action === "roster-up") {
        const idx = parseInt(btn.getAttribute("data-idx"), 10);
        if (idx > 0) {
          const tmp = state.rosterDraft[idx - 1];
          state.rosterDraft[idx - 1] = state.rosterDraft[idx];
          state.rosterDraft[idx] = tmp;
          renderRosterDraft();
        }
      } else if (action === "roster-down") {
        const idx = parseInt(btn.getAttribute("data-idx"), 10);
        if (idx < state.rosterDraft.length - 1) {
          const tmp = state.rosterDraft[idx + 1];
          state.rosterDraft[idx + 1] = state.rosterDraft[idx];
          state.rosterDraft[idx] = tmp;
          renderRosterDraft();
        }
      } else if (action === "roster-remove") {
        const idx = parseInt(btn.getAttribute("data-idx"), 10);
        state.rosterDraft.splice(idx, 1);
        renderRosterDraft();
      }
    } catch (err) {
      toast(err.message, "error");
    }
  });

  document.addEventListener("change", async (e) => {
    const chk = e.target.closest('input[data-action="toggle-enabled"]');
    if (!chk) return;
    const id = chk.getAttribute("data-id");
    try {
      await api("PUT", "/api/devices/" + encodeURIComponent(id), { enabled: chk.checked });
      toast(chk.checked ? "Device enabled" : "Device disabled", "ok");
      await refresh(false);
    } catch (err) {
      chk.checked = !chk.checked;
      toast(err.message, "error");
    }
  });

  initTheme();
  showView(currentInitialView(), false);
  loadMe();
  refresh(true);
})();
