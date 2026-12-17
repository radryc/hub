/* FCB (fcm-bridge) demo mock API — all data is local, no network requests leave the page. */
(() => {
  "use strict";

  const realFetch = window.fetch.bind(window);
  const VERSION = "2026-12-17b";
  const baseNow = Date.now();
  const iso = (minutesAgo) => new Date(baseNow - minutesAgo * 60_000).toISOString();
  const future = (minutesFromNow) => new Date(baseNow + minutesFromNow * 60_000).toISOString();
  const nowIso = () => new Date().toISOString();

  const devices = [
    {
      id: "dev-alice", name: "Alice Chen", owner: "alice",
      token: "fcm_demo_alice_8f2c1b7a9d4e6f03", enabled: true,
      createdAt: iso(20160), lastPagedAt: iso(96), lastPageStatus: "acked",
    },
    {
      id: "dev-bob", name: "Bob Nowak", owner: "bob",
      token: "fcm_demo_bob_31d9a7c4e2b8f650", enabled: true,
      createdAt: iso(17280), lastPagedAt: iso(24), lastPageStatus: "escalated",
    },
    {
      id: "dev-carol", name: "Carol Rivera", owner: "carol",
      token: "fcm_demo_carol_5e7b0d29a6c4f813", enabled: true,
      createdAt: iso(14400), lastPagedAt: iso(180), lastPageStatus: "ok",
    },
    {
      id: "dev-dan", name: "Dan Okafor", owner: "dan",
      token: "fcm_demo_dan_c4a8e1f7b2d69035", enabled: true,
      createdAt: iso(10080), lastPagedAt: iso(3), lastPageStatus: "nacked",
    },
  ];

  let globalOverride = null;

  let schedule = {
    enabled: true,
    name: "Primary On-Call",
    timezone: "UTC",
    intervalType: "weekly",
    intervalCount: 1,
    shiftHours: 8,
    handoffHour: 9,
    handoffWeekday: 1,
    anchorTime: "2026-11-16T09:00:00Z",
    roster: ["dev-alice", "dev-bob", "dev-carol"],
    strategy: "fair",
    pagingMode: "primary_secondary",
  };

  const checkoutSchedule = {
    enabled: true,
    name: "Checkout rotation",
    timezone: "UTC",
    intervalType: "weekly",
    intervalCount: 1,
    shiftHours: 8,
    handoffHour: 9,
    handoffWeekday: 1,
    anchorTime: "2026-11-16T09:00:00Z",
    roster: ["dev-alice", "dev-bob"],
    strategy: "fair",
    pagingMode: "primary_secondary",
  };

  let targets = [
    {
      id: "checkout",
      name: "Checkout",
      description: "Checkout API, cart, and payment services",
      partitionPath: "~/strata/checkout",
      deviceIds: ["dev-alice", "dev-bob"],
      primaryDeviceIds: ["dev-alice"],
      secondaryDeviceIds: ["dev-bob"],
      pagingMode: "primary_secondary",
      schedule: checkoutSchedule,
      createdAt: iso(12000),
      updatedAt: iso(42),
    },
    {
      id: "edge",
      name: "Edge",
      description: "L4 edge routers and ingress",
      partitionPath: "~/strata/edge",
      deviceIds: ["dev-bob", "dev-carol"],
      primaryDeviceIds: ["dev-bob", "dev-carol"],
      secondaryDeviceIds: [],
      pagingMode: "broadcast",
      override: {
        deviceIds: ["dev-dan"],
        until: future(240),
        note: "Dan covering edge maintenance",
        createdAt: iso(60),
      },
      createdAt: iso(11000),
      updatedAt: iso(60),
    },
    {
      id: "payments",
      name: "Payments",
      description: "Ledger settlement and payment workers",
      partitionPath: "~/strata/payments",
      deviceIds: ["dev-carol"],
      primaryDeviceIds: ["dev-carol"],
      secondaryDeviceIds: ["dev-alice"],
      pagingMode: "primary_secondary",
      createdAt: iso(10000),
      updatedAt: iso(300),
    },
  ];

  let oooEvents = [
    {
      id: "ooo-ics-001",
      start: iso(20),
      end: future(300),
      summary: "Dan Okafor — PTO",
      provider: "ics",
      source: "ics",
      createdAt: iso(600),
    },
    {
      id: "ooo-ics-002",
      start: future(2880),
      end: future(5760),
      summary: "Carol Rivera — vacation",
      provider: "ics",
      source: "ics",
      createdAt: iso(600),
    },
  ];

  let calendar = {
    enabled: true,
    provider: "ics",
    icsUrl: "https://calendar.google.com/calendar/ical/strata.example/oncall/basic.ics",
    keywords: ["OOO", "PTO", "vacation", "sabbatical"],
    lastSyncAt: iso(42),
    lastError: "",
    events: oooEvents,
    updatedAt: iso(720),
  };

  let shiftOverrides = [];

  let pages = [
    {
      id: "page-7a1c94e2", alertId: "INC-142", title: "Checkout API fast-burn SLO (14.4×)",
      body: "Doctor Sentinel fired the fast-burn alert for checkout p95 latency. The 1h burn rate is 14.4× and the error budget is nearly exhausted.",
      severity: "critical", url: "http://doctor.strata.local/incidents/INC-142",
      source: "rotation", targetId: "checkout",
      pagedDeviceIds: ["dev-alice"], secondaryDeviceIds: ["dev-bob"],
      status: "pending", responses: [], createdAt: iso(8), updatedAt: iso(8),
    },
    {
      id: "page-6b2d51c8", alertId: "ALT-8821", title: "Edge partition has no healthy upstream",
      body: "Guardian health checks failed for the edge partition route. Automatic failover is holding traffic while on-call investigates.",
      severity: "error", url: "http://doctor.strata.local/alerts/ALT-8821",
      source: "override", targetId: "edge",
      pagedDeviceIds: ["dev-dan", "dev-carol"], secondaryDeviceIds: ["dev-bob"],
      status: "escalated",
      responses: [
        {
          deviceId: "dev-dan", deviceName: "Dan Okafor", owner: "dan", action: "nack",
          note: "Offline in maintenance", respondedAt: iso(20),
          escalatedToId: "dev-carol", escalatedToName: "Carol Rivera", escalatedToOwner: "carol",
        },
      ],
      createdAt: iso(24), updatedAt: iso(20),
    },
    {
      id: "page-5c3e7f10", alertId: "CERT-91", title: "TLS certificate expires in 6 days",
      body: "The checkout.strata.local certificate has 6 days remaining before expiry.",
      severity: "warning", url: "http://doctor.strata.local/alerts/CERT-91",
      source: "rotation", targetId: "checkout",
      pagedDeviceIds: ["dev-alice"], secondaryDeviceIds: ["dev-bob"],
      status: "acked",
      responses: [
        {
          deviceId: "dev-alice", deviceName: "Alice Chen", owner: "alice", action: "ack",
          note: "Renewing via cert-manager", respondedAt: iso(92),
        },
      ],
      createdAt: iso(95), updatedAt: iso(92),
    },
    {
      id: "page-4d4f2a63", alertId: "DB-207", title: "PostgreSQL replication lag above 30s",
      body: "Replication lag on the payments replica crossed the 30s warning threshold.",
      severity: "high", url: "http://doctor.strata.local/alerts/DB-207",
      source: "target", targetId: "payments",
      pagedDeviceIds: ["dev-carol"],
      status: "nacked",
      responses: [
        {
          deviceId: "dev-carol", deviceName: "Carol Rivera", owner: "carol", action: "nack",
          note: "No signal in the data centre — escalating", respondedAt: iso(168),
        },
      ],
      createdAt: iso(170), updatedAt: iso(168),
    },
  ];

  const clone = (value) => JSON.parse(JSON.stringify(value));
  const slug = (value) => {
    const out = String(value || "").trim().toLowerCase()
      .replace(/[^a-z0-9_.-]+/g, "-").replace(/^-+|-+$/g, "");
    return out || "item";
  };
  const deviceById = (id) => devices.find((d) => d.id === id);
  const publicDevice = (device) => clone(device);

  function overrideActive(override) {
    if (!override) return false;
    if (!override.until) return true;
    const until = Date.parse(override.until);
    return !Number.isFinite(until) || until > Date.now();
  }

  function intervalMs(cfg) {
    switch (cfg.intervalType) {
      case "daily_hours":
      case "custom_hours":
        return Math.max(1, Number(cfg.shiftHours) || 8) * 3600_000;
      case "weekly":
        return Math.max(1, Number(cfg.intervalCount) || 1) * 7 * 86400_000;
      case "daily":
      default:
        return Math.max(1, Number(cfg.intervalCount) || 1) * 86400_000;
    }
  }

  function buildShifts(cfg, rosterIds, nowMs, upcomingCount) {
    if (!cfg || !cfg.enabled) return null;
    const active = (rosterIds || []).map(deviceById).filter((d) => d && d.enabled);
    if (!active.length) return null;
    const duration = intervalMs(cfg);
    const anchor = Date.parse(cfg.anchorTime);
    const anchorMs = Number.isFinite(anchor) ? anchor : nowMs - duration * 2;
    const slot = Math.floor((nowMs - anchorMs) / duration);
    const n = active.length;

    const shiftAt = (index) => {
      const startMs = anchorMs + index * duration;
      const endMs = startMs + duration;
      const start = new Date(startMs).toISOString();
      const end = new Date(endMs).toISOString();
      let device = active[((index % n) + n) % n];
      let secondary = null;
      const mode = cfg.pagingMode || "primary_secondary";
      if (n > 1 && mode === "primary_secondary") {
        secondary = active[(((index + 1) % n) + n) % n];
      }
      let overridden = false;
      let overrideNote = "";
      const ov = shiftOverrides.find((item) => {
        const ovStart = Date.parse(item.start);
        return Number.isFinite(ovStart) && Math.abs(ovStart - startMs) < 1000;
      });
      if (ov) {
        const ovDevice = deviceById(ov.deviceId);
        if (ovDevice && ovDevice.enabled) {
          device = ovDevice;
          overridden = true;
          overrideNote = ov.note || "";
        }
      }
      return {
        start,
        end,
        device: publicDevice(device),
        ...(secondary ? { secondary: publicDevice(secondary) } : {}),
        ...(overridden ? { overridden: true, overrideNote } : {}),
      };
    };

    const currentShift = shiftAt(slot);
    const upcomingShifts = [];
    for (let i = 1; i <= upcomingCount; i++) upcomingShifts.push(shiftAt(slot + i));
    return { currentShift, upcomingShifts };
  }

  function oooNow() {
    const t = Date.now();
    return devices.filter((d) => {
      const first = String(d.name || "").split(/\s+/)[0].toLowerCase();
      return oooEvents.some((event) => {
        const start = Date.parse(event.start);
        const end = Date.parse(event.end);
        if (!(start <= t && end > t)) return false;
        const summary = String(event.summary || "").toLowerCase();
        return summary.includes(first) || summary.includes(String(d.owner || "").toLowerCase());
      });
    });
  }

  function resolveStatus() {
    const nowMs = Date.now();
    let active = [];
    let secondary = [];
    let source = "none";
    let pagingMode = schedule.pagingMode || "primary_secondary";
    let override = null;

    if (overrideActive(globalOverride)) {
      active = (globalOverride.deviceIds || []).map(deviceById).filter((d) => d && d.enabled);
      if (active.length) {
        override = clone(globalOverride);
        source = "override";
        pagingMode = "primary_only";
      }
    }

    const shifts = buildShifts(schedule, schedule.roster, nowMs, 7);
    const currentShift = shifts ? shifts.currentShift : null;
    const upcomingShifts = shifts ? shifts.upcomingShifts : [];

    if (!active.length && currentShift) {
      const mode = schedule.pagingMode || "primary_secondary";
      const roster = (schedule.roster || []).map(deviceById).filter((d) => d && d.enabled);
      source = currentShift.overridden ? "shift_override" : "rotation";
      if (mode === "broadcast") {
        active = roster;
      } else {
        const current = deviceById(currentShift.device.id);
        active = current ? [current] : [];
        if (mode === "primary_secondary" && currentShift.secondary) {
          const sec = deviceById(currentShift.secondary.id);
          secondary = sec ? [sec] : [];
        }
      }
      pagingMode = mode;
    }

    if (!active.length) {
      active = devices.filter((d) => d.enabled);
      source = active.length ? "fallback_all" : "none";
      pagingMode = "broadcast";
    }

    return {
      activeDevices: active.map(publicDevice),
      secondaryDevices: secondary.map(publicDevice),
      oooDevices: oooNow().map(publicDevice),
      pagingMode,
      source,
      ...(override ? { override } : {}),
      ...(currentShift ? { currentShift } : {}),
      ...(upcomingShifts.length ? { upcomingShifts } : {}),
    };
  }

  function resolveRoute(target, upcomingCount) {
    const cfg = target.schedule && target.schedule.enabled ? target.schedule : schedule;
    const roster = target.schedule && Array.isArray(target.schedule.roster) && target.schedule.roster.length
      ? target.schedule.roster
      : (target.primaryDeviceIds || target.deviceIds || []).concat(target.secondaryDeviceIds || []);
    const shifts = buildShifts(cfg, roster, Date.now(), upcomingCount);
    const mode = target.pagingMode || cfg.pagingMode || "primary_secondary";
    let devicesList = [];
    let secondaryList = [];
    let source = "target";
    let override = null;

    if (overrideActive(target.override)) {
      override = clone(target.override);
      devicesList = (target.override.deviceIds || []).map(deviceById).filter((d) => d && d.enabled);
      if (devicesList.length) source = "override";
    }

    if (!devicesList.length && shifts && shifts.currentShift) {
      source = shifts.currentShift.overridden ? "shift_override" : "rotation";
      if (mode === "broadcast") {
        devicesList = roster.map(deviceById).filter((d) => d && d.enabled);
      } else {
        const current = deviceById(shifts.currentShift.device.id);
        devicesList = current ? [current] : [];
        if (mode === "primary_secondary" && shifts.currentShift.secondary) {
          const sec = deviceById(shifts.currentShift.secondary.id);
          secondaryList = sec ? [sec] : [];
        }
      }
    }

    if (!devicesList.length) {
      source = "target";
      devicesList = (target.primaryDeviceIds || target.deviceIds || []).map(deviceById).filter((d) => d && d.enabled);
      secondaryList = (target.secondaryDeviceIds || []).map(deviceById).filter((d) => d && d.enabled);
    }

    return {
      target: clone(target),
      devices: devicesList.map(publicDevice),
      secondaryDevices: secondaryList.map(publicDevice),
      source,
      pagingMode: mode,
      ...(override ? { override } : {}),
      ...(shifts && shifts.currentShift ? { currentShift: shifts.currentShift } : {}),
      ...(shifts && shifts.upcomingShifts.length ? { upcomingShifts: shifts.upcomingShifts } : {}),
    };
  }

  function statusPayload() {
    return {
      now: nowIso(),
      me: mePayload(),
      status: resolveStatus(),
      devices: devices.map(publicDevice),
      targets: clone(targets),
      shiftOverrides: clone(shiftOverrides),
      schedule: clone(schedule),
      calendar: { ...clone(calendar), events: clone(oooEvents) },
      oooEvents: clone(oooEvents),
      pages: clone(pages),
    };
  }

  function mePayload() {
    return {
      authenticated: true,
      admin: true,
      id: "operator",
      email: "operator@strata.example",
      name: "Radek Ryckowski",
      mode: "dev",
      ssoEnabled: false,
      loginUrl: "/auth/login",
      logoutUrl: "/auth/logout",
    };
  }

  function makePage(fields) {
    const ts = nowIso();
    const page = {
      id: "page-" + Math.random().toString(16).slice(2, 10),
      alertId: fields.alertId || "",
      title: fields.title || "Doctor On-Call Test Page",
      body: fields.body || "",
      severity: fields.severity || "warning",
      url: fields.url || "",
      source: fields.source || "direct_test",
      targetId: fields.targetId || "",
      pagedDeviceIds: fields.pagedDeviceIds || [],
      secondaryDeviceIds: fields.secondaryDeviceIds || [],
      status: "pending",
      responses: [],
      createdAt: ts,
      updatedAt: ts,
    };
    pages.unshift(page);
    if (pages.length > 50) pages = pages.slice(0, 50);
    return page;
  }

  function json(data, status = 200) {
    return new Response(JSON.stringify(data), {
      status,
      headers: { "Content-Type": "application/json" },
    });
  }

  window.fetch = async (input, init = {}) => {
    const requestUrl = typeof input === "string" ? input : (input && input.url) || "";
    let url;
    try {
      url = new URL(requestUrl, location.origin);
    } catch (_) {
      return realFetch(input, init);
    }
    if (!url.pathname.startsWith("/api/")) return realFetch(input, init);

    const method = String(init.method || (input && input.method) || "GET").toUpperCase();
    let body = {};
    if (init.body) {
      try { body = JSON.parse(init.body); } catch (_) { body = {}; }
    }
    const path = url.pathname;
    const segments = path.split("/").filter(Boolean).slice(1).map(decodeURIComponent);

    try {
      if (path === "/api/me" && method === "GET") {
        return json(mePayload());
      }
      if ((path === "/api/status" || path === "/api/oncall") && method === "GET") {
        return json(statusPayload());
      }
      if (path === "/api/oncall/test" && method === "POST") {
        const status = resolveStatus();
        const pagedIds = status.activeDevices.map((d) => d.id);
        const page = makePage({
          alertId: "test-" + Date.now(),
          title: "Doctor On-Call Test Page",
          body: "Direct test page sent from the FCB console.",
          severity: "warning",
          source: "direct_test",
          pagedDeviceIds: pagedIds,
          secondaryDeviceIds: status.secondaryDevices.map((d) => d.id),
        });
        const ts = nowIso();
        for (const id of pagedIds) {
          const dev = deviceById(id);
          if (dev) { dev.lastPagedAt = ts; dev.lastPageStatus = "ok"; }
        }
        return json({ page, pagedDevices: status.activeDevices, status });
      }
      if (path === "/api/pages" && method === "GET") {
        return json({ pages: clone(pages) });
      }
      if (segments[0] === "pages" && segments[1] && method === "GET") {
        const page = pages.find((p) => p.id === segments[1]);
        if (!page) return json({ error: "page not found" }, 404);
        return json({ page: clone(page) });
      }

      if (path === "/api/devices" && method === "GET") {
        return json({ devices: devices.map(publicDevice) });
      }
      if (path === "/api/devices" && method === "POST") {
        const name = String(body.name || "").trim();
        const token = String(body.token || "").trim();
        if (!name) return json({ error: "device name is required" }, 400);
        if (!token) return json({ error: "device token is required" }, 400);
        let id = String(body.id || "").trim();
        if (!id) {
          let base = "dev-" + slug(name);
          id = base;
          let suffix = 2;
          while (deviceById(id)) id = base + "-" + suffix++;
        }
        if (deviceById(id)) return json({ error: "device id already exists" }, 409);
        const device = {
          id,
          name,
          owner: String(body.owner || "").trim(),
          token,
          enabled: body.enabled === undefined ? true : Boolean(body.enabled),
          createdAt: nowIso(),
        };
        devices.push(device);
        if (body.addToRoster !== false) {
          if (!schedule.roster.includes(id)) schedule.roster.push(id);
        }
        return json({ device: publicDevice(device) }, 201);
      }
      if (segments[0] === "devices" && segments[1]) {
        const id = segments[1];
        const dev = deviceById(id);
        if (!dev) return json({ error: "device not found" }, 404);

        if (segments[2] === "test" && method === "POST") {
          const page = makePage({
            alertId: "test-device-" + Date.now(),
            title: "Doctor On-Call Test Page",
            body: "Direct test page sent to " + dev.name + ".",
            source: "direct_test",
            pagedDeviceIds: [dev.id],
          });
          const ts = nowIso();
          dev.lastPagedAt = ts;
          dev.lastPageStatus = "ok";
          return json({ device: publicDevice(dev), page: clone(page) });
        }
        if (method === "PUT" || method === "PATCH") {
          if (body.name !== undefined) {
            const name = String(body.name).trim();
            if (!name) return json({ error: "device name is required" }, 400);
            dev.name = name;
          }
          if (body.owner !== undefined) dev.owner = String(body.owner).trim();
          if (body.token !== undefined && String(body.token).trim()) dev.token = String(body.token).trim();
          if (body.enabled !== undefined) dev.enabled = Boolean(body.enabled);
          return json({ device: publicDevice(dev) });
        }
        if (method === "DELETE") {
          const idx = devices.findIndex((d) => d.id === id);
          if (idx >= 0) devices.splice(idx, 1);
          for (const target of targets) {
            target.deviceIds = (target.deviceIds || []).filter((v) => v !== id);
            target.primaryDeviceIds = (target.primaryDeviceIds || []).filter((v) => v !== id);
            target.secondaryDeviceIds = (target.secondaryDeviceIds || []).filter((v) => v !== id);
            if (target.schedule && Array.isArray(target.schedule.roster)) {
              target.schedule.roster = target.schedule.roster.filter((v) => v !== id);
            }
            if (target.override && Array.isArray(target.override.deviceIds)) {
              target.override.deviceIds = target.override.deviceIds.filter((v) => v !== id);
            }
          }
          schedule.roster = (schedule.roster || []).filter((v) => v !== id);
          if (globalOverride && Array.isArray(globalOverride.deviceIds)) {
            globalOverride.deviceIds = globalOverride.deviceIds.filter((v) => v !== id);
          }
          return json({ ok: true });
        }
      }

      if (path === "/api/targets" && method === "GET") {
        return json({ targets: clone(targets) });
      }
      if (path === "/api/targets" && method === "POST") {
        const name = String(body.name || "").trim();
        if (!name) return json({ error: "target name is required" }, 400);
        let id = String(body.id || "").trim() || slug(name);
        if (targets.some((t) => t.id === id)) return json({ error: "target id already exists" }, 409);
        const primary = Array.isArray(body.primaryDeviceIds) ? body.primaryDeviceIds : (Array.isArray(body.deviceIds) ? body.deviceIds : []);
        const secondary = Array.isArray(body.secondaryDeviceIds) ? body.secondaryDeviceIds : [];
        const target = {
          id,
          name,
          description: String(body.description || "").trim(),
          partitionPath: String(body.partitionPath || "").trim() || ("~/strata/" + id),
          deviceIds: primary.concat(secondary),
          primaryDeviceIds: primary,
          secondaryDeviceIds: secondary,
          pagingMode: body.pagingMode || "broadcast",
          createdAt: nowIso(),
          updatedAt: nowIso(),
        };
        targets.push(target);
        return json({ target: clone(target) }, 201);
      }
      if (segments[0] === "targets" && segments[1]) {
        const id = segments[1];
        const target = targets.find((t) => t.id === id);
        if (!target) return json({ error: "target not found" }, 404);

        if (segments[2] === "route" && method === "GET") {
          const rawUpcoming = parseInt(url.searchParams.get("upcoming") || "5", 10);
          const upcoming = Number.isFinite(rawUpcoming) ? Math.max(0, Math.min(rawUpcoming, 20)) : 5;
          return json({ route: resolveRoute(target, upcoming) });
        }
        if (method === "PUT" || method === "PATCH") {
          if (body.name !== undefined) {
            const name = String(body.name).trim();
            if (!name) return json({ error: "target name is required" }, 400);
            target.name = name;
          }
          if (body.description !== undefined) target.description = String(body.description).trim();
          if (body.partitionPath !== undefined) target.partitionPath = String(body.partitionPath).trim();
          if (body.pagingMode !== undefined) target.pagingMode = body.pagingMode;
          if (body.primaryDeviceIds !== undefined) target.primaryDeviceIds = Array.isArray(body.primaryDeviceIds) ? body.primaryDeviceIds : [];
          if (body.secondaryDeviceIds !== undefined) target.secondaryDeviceIds = Array.isArray(body.secondaryDeviceIds) ? body.secondaryDeviceIds : [];
          if (body.deviceIds !== undefined) target.deviceIds = Array.isArray(body.deviceIds) ? body.deviceIds : [];
          else if (body.primaryDeviceIds !== undefined || body.secondaryDeviceIds !== undefined) {
            target.deviceIds = (target.primaryDeviceIds || []).concat(target.secondaryDeviceIds || []);
          }
          if (body.schedule !== undefined) {
            const incoming = body.schedule || {};
            target.schedule = {
              enabled: incoming.enabled !== undefined ? Boolean(incoming.enabled) : true,
              name: incoming.name || (target.name + " rotation"),
              strategy: incoming.strategy || "fair",
              pagingMode: incoming.pagingMode || target.pagingMode || "primary_secondary",
              timezone: incoming.timezone || "UTC",
              intervalType: incoming.intervalType || "weekly",
              intervalCount: Number(incoming.intervalCount) || 1,
              shiftHours: Number(incoming.shiftHours) || 8,
              handoffHour: Number.isFinite(Number(incoming.handoffHour)) ? Number(incoming.handoffHour) : 9,
              handoffWeekday: Number.isFinite(Number(incoming.handoffWeekday)) ? Number(incoming.handoffWeekday) : 1,
              anchorTime: incoming.anchorTime || new Date().toISOString().replace(/\.\d{3}Z$/, "Z"),
              roster: Array.isArray(incoming.roster) ? incoming.roster.slice() : [],
            };
          }
          if (body.override !== undefined) {
            target.override = body.override;
          }
          target.updatedAt = nowIso();
          return json({ target: clone(target) });
        }
        if (method === "DELETE") {
          targets = targets.filter((t) => t.id !== id);
          return json({ ok: true });
        }
      }

      if (path === "/api/schedule" && method === "GET") {
        return json({ schedule: clone(schedule) });
      }
      if (path === "/api/schedule" && method === "PUT") {
        schedule = {
          enabled: body.enabled !== undefined ? Boolean(body.enabled) : schedule.enabled,
          name: body.name || schedule.name,
          timezone: body.timezone || schedule.timezone,
          intervalType: body.intervalType || schedule.intervalType,
          intervalCount: Number(body.intervalCount) || schedule.intervalCount || 1,
          shiftHours: Number(body.shiftHours) || schedule.shiftHours || 8,
          handoffHour: Number.isFinite(Number(body.handoffHour)) ? Number(body.handoffHour) : schedule.handoffHour,
          handoffWeekday: Number.isFinite(Number(body.handoffWeekday)) ? Number(body.handoffWeekday) : schedule.handoffWeekday,
          anchorTime: body.anchorTime || schedule.anchorTime,
          roster: Array.isArray(body.roster) ? body.roster.slice() : schedule.roster,
          strategy: body.strategy || schedule.strategy,
          pagingMode: body.pagingMode || schedule.pagingMode,
        };
        return json({ schedule: clone(schedule) });
      }

      if (path === "/api/shifts/override" && method === "PUT") {
        if (!body.start || !body.end || !body.deviceId) {
          return json({ error: "start, end, and deviceId are required" }, 400);
        }
        const existing = shiftOverrides.find((o) => Date.parse(o.start) === Date.parse(body.start));
        const record = {
          start: body.start,
          end: body.end,
          deviceId: body.deviceId,
          note: body.note || "",
          createdAt: nowIso(),
        };
        if (existing) Object.assign(existing, record);
        else shiftOverrides.push(record);
        return json({ shiftOverride: clone(record) });
      }
      if (path === "/api/shifts/override" && method === "DELETE") {
        const start = body.start || url.searchParams.get("start");
        if (start) {
          const startMs = Date.parse(start);
          shiftOverrides = shiftOverrides.filter((o) => {
            const oStart = Date.parse(o.start);
            return !(Number.isFinite(startMs) && Number.isFinite(oStart) && Math.abs(oStart - startMs) < 1000);
          });
        }
        return json({ ok: true });
      }

      if (path === "/api/override" && method === "PUT") {
        const until = body.until || (body.durationMinutes ? new Date(Date.now() + Number(body.durationMinutes) * 60000).toISOString() : "");
        const record = {
          deviceIds: Array.isArray(body.deviceIds) ? body.deviceIds.slice() : [],
          until,
          note: body.note || "",
          createdAt: nowIso(),
        };
        if (body.targetId) {
          const target = targets.find((t) => t.id === body.targetId);
          if (!target) return json({ error: "target not found" }, 404);
          target.override = record;
          target.updatedAt = nowIso();
        } else {
          globalOverride = record;
        }
        return json({ override: clone(record) });
      }
      if (path === "/api/override" && method === "DELETE") {
        const targetId = url.searchParams.get("targetId") || body.targetId;
        if (targetId) {
          const target = targets.find((t) => t.id === targetId);
          if (!target) return json({ error: "target not found" }, 404);
          delete target.override;
          target.updatedAt = nowIso();
        } else {
          globalOverride = null;
        }
        return json({ ok: true });
      }

      if (path === "/api/calendar" && method === "GET") {
        return json({ calendar: { ...clone(calendar), events: clone(oooEvents) } });
      }
      if (path === "/api/calendar" && method === "PUT") {
        calendar = {
          ...calendar,
          enabled: body.enabled !== undefined ? Boolean(body.enabled) : calendar.enabled,
          provider: body.provider || calendar.provider,
          icsUrl: body.icsUrl !== undefined ? String(body.icsUrl).trim() : calendar.icsUrl,
          keywords: Array.isArray(body.keywords) ? body.keywords : calendar.keywords,
          updatedAt: nowIso(),
          events: clone(oooEvents),
        };
        return json({ calendar: clone(calendar) });
      }
      if (path === "/api/calendar/sync" && method === "POST") {
        calendar.lastSyncAt = nowIso();
        calendar.lastError = "";
        calendar.events = clone(oooEvents);
        return json({ calendar: clone(calendar), oooEvents: clone(oooEvents) });
      }
      if (path === "/api/calendar/ooo" && method === "GET") {
        return json({ oooEvents: clone(oooEvents) });
      }
      if (path === "/api/calendar/ooo" && method === "POST") {
        const start = Date.parse(body.start);
        const end = Date.parse(body.end);
        if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) {
          return json({ error: "choose valid OOO start and end times" }, 400);
        }
        const event = {
          id: "ooo-manual-" + Date.now().toString(16),
          start: new Date(start).toISOString(),
          end: new Date(end).toISOString(),
          summary: String(body.summary || "").trim() || "Out of office",
          provider: "manual",
          source: "manual",
          createdAt: nowIso(),
        };
        oooEvents.push(event);
        calendar.events = clone(oooEvents);
        return json({ event: clone(event) }, 201);
      }
      if (segments[0] === "calendar" && segments[1] === "ooo" && segments[2] && method === "DELETE") {
        const id = segments[2];
        oooEvents = oooEvents.filter((event) => event.id !== id);
        calendar.events = clone(oooEvents);
        return json({ ok: true });
      }

      return json({ error: "demo endpoint not implemented: " + method + " " + path }, 404);
    } catch (error) {
      return json({ error: error && error.message ? error.message : "mock error" }, 500);
    }
  };

  try {
    localStorage.setItem("strata.demo.fcb", VERSION);
  } catch (_) { /* storage unavailable */ }
})();
