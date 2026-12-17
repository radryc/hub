/* Shared demo-mode glue for the embedded Doctor and Guardian apps. */
(() => {
  "use strict";

  window.STRATA_AGENT_URL = "/demo/agent-embed";

  const THEME_KEY = "strata.theme";
  const LEGACY_THEME_KEY = "strata-theme";
  const THEMES = ["system", "midnight", "daylight", "graphite", "ocean", "forest"];
  const isTheme = (value) => THEMES.indexOf(value) !== -1;

  const resolveTheme = (preference) => {
    if (preference && preference !== "system") return isTheme(preference) ? preference : "midnight";
    try {
      return window.matchMedia("(prefers-color-scheme: light)").matches ? "daylight" : "midnight";
    } catch {
      return "midnight";
    }
  };

  const readTheme = () => {
    try {
      const stored = localStorage.getItem(THEME_KEY);
      if (isTheme(stored)) return stored;
      const legacy = localStorage.getItem(LEGACY_THEME_KEY);
      if (legacy === "midnight" || legacy === "daylight") {
        try { localStorage.setItem(THEME_KEY, legacy); } catch { /* storage unavailable */ }
        return legacy;
      }
    } catch {
      /* storage can be unavailable */
    }
    return "system";
  };

  const applyTheme = (preference, options) => {
    const next = isTheme(preference) ? preference : "system";
    document.documentElement.setAttribute("data-theme", resolveTheme(next));
    document.documentElement.dataset.themePreference = next;
    if (options && options.persist) {
      try { localStorage.setItem(THEME_KEY, next); } catch { /* storage unavailable */ }
    }
    // Non-React product surfaces (Guardian, LB-Edge, FCB) keep their picker as
    // a plain select. Keep it aligned when the demo shell drives the theme.
    const select = document.getElementById("themeSelect") || document.getElementById("theme-select");
    if (select && select.value !== next) select.value = next;
    return next;
  };

  let currentPreference = applyTheme(readTheme(), { persist: false });

  const notifyParent = (preference) => {
    if (window.parent === window) return;
    try {
      window.parent.postMessage(
        { type: "strata-theme-change", theme: preference },
        location.origin
      );
    } catch {
      /* parent unavailable */
    }
  };

  // The embedded product UI's own picker persists and emits this event. Adopt
  // the preference and forward it so the demo shell (and its other iframes)
  // follow instead of resetting on the next load.
  window.addEventListener("strata:themechange", (event) => {
    const detail = event && event.detail;
    if (detail && detail.source === "demo-shell") return;
    const next = detail && isTheme(detail.preference) ? detail.preference : readTheme();
    currentPreference = applyTheme(next, { persist: false });
    notifyParent(currentPreference);
  });

  const toast = (message) => {
    const node = document.createElement("div");
    node.textContent = message;
    node.setAttribute("role", "status");
    node.style.cssText = [
      "position:fixed",
      "left:50%",
      "bottom:22px",
      "transform:translateX(-50%)",
      "z-index:2147483647",
      "padding:10px 14px",
      "border:1px solid rgba(148,163,184,.32)",
      "border-radius:10px",
      "background:rgba(9,15,28,.94)",
      "color:#e5ecf4",
      "font:600 12px/1.4 Manrope,system-ui,sans-serif",
      "box-shadow:0 18px 40px -18px rgba(0,0,0,.7)",
      "pointer-events:none",
      "max-width:min(420px,calc(100vw - 32px))",
      "text-align:center",
    ].join(";");
    document.body.appendChild(node);
    window.setTimeout(() => node.remove(), 2200);
  };


  const isGuardianDemo = location.pathname.startsWith("/demo/guardian");
  const isLbDemo = location.pathname.startsWith("/demo/lb-edge");
  const isAgentDemo = location.pathname.startsWith("/demo/agent");
  const demoSurface = location.pathname.startsWith("/demo/doctor")
    ? "doctor"
    : isGuardianDemo
      ? "guardian"
      : isLbDemo
        ? "lb-edge"
        : isAgentDemo
          ? "agent"
          : location.pathname.startsWith("/demo/kestrel")
            ? "kestrel"
            : location.pathname.startsWith("/demo/fcb")
              ? "fcb"
              : location.pathname.startsWith("/demo/grafana")
                ? "grafana"
                : "";
  if (demoSurface) document.documentElement.dataset.strataDemo = demoSurface;

  if (isGuardianDemo) {
    // The Guardian builder is a full authoring workbench and is intentionally
    // omitted from the static demo. Keep the rest of the UI exact.
    try {
      const next = new URL(location.href);
      if (next.searchParams.get("panel") === "builderPanel") {
        next.searchParams.set("panel", "overviewPanel");
        history.replaceState(null, "", next);
      }
    } catch { /* ignore */ }

    const hideBuilderTriggers = () => {
      document
        .querySelectorAll('[data-tab-target="builderPanel"], [data-adopt-tab="builderPanel"]')
        .forEach((node) => { node.style.display = "none"; });
    };
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", hideBuilderTriggers, { once: true });
    } else {
      hideBuilderTriggers();
    }
    new MutationObserver(hideBuilderTriggers).observe(document.documentElement, {
      childList: true,
      subtree: true,
    });
  }

  // Inject sandbox pill styles once. Both dark and light themes are supported
  // through data-theme on <html> (set above) and prefers-color-scheme fallback.
  if (!document.getElementById("strata-demo-sandbox-style")) {
    const style = document.createElement("style");
    style.id = "strata-demo-sandbox-style";
    style.textContent = `
      /* A slim, non-overlapping bottom status strip. Each demo surface reserves
         the 30px strip height below so the badge never covers console content. */
      .strata-sandbox-pill {
        position: fixed;
        left: 0;
        right: 0;
        bottom: 0;
        z-index: 2147483646;
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 6px;
        height: 30px;
        padding: 0 12px;
        border: 0;
        border-top: 1px solid rgba(148, 163, 184, .26);
        border-radius: 0;
        background: rgba(9, 15, 28, .97);
        color: #9bb0cf;
        font: 700 10.5px/1 "JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, monospace;
        letter-spacing: .06em;
        text-transform: uppercase;
        text-decoration: none;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
        box-shadow: 0 -10px 24px -20px rgba(0, 0, 0, .75);
        pointer-events: auto;
        transition: color 120ms ease, border-color 120ms ease, background 120ms ease;
      }
      .strata-sandbox-pill::before {
        content: "";
        flex: 0 0 auto;
        width: 6px;
        height: 6px;
        border-radius: 50%;
        background: #fcb519;
        box-shadow: 0 0 0 2px rgba(252, 181, 25, .18);
      }
      .strata-sandbox-pill:hover {
        color: #e5ecf4;
        border-top-color: rgba(0, 173, 228, .55);
      }
      html[data-theme="daylight"] .strata-sandbox-pill {
        border-top-color: rgba(15, 23, 42, .14);
        background: rgba(255, 255, 255, .97);
        color: #4b5563;
      }
      html[data-theme="daylight"] .strata-sandbox-pill:hover {
        color: #111827;
        border-top-color: rgba(2, 132, 199, .55);
      }
      @media (prefers-color-scheme: light) {
        html[data-theme-preference="system"] .strata-sandbox-pill {
          border-top-color: rgba(15, 23, 42, .14);
          background: rgba(255, 255, 255, .97);
          color: #4b5563;
        }
      }
      @media (max-width: 520px) {
        .strata-sandbox-pill { height: 26px; padding: 0 8px; font-size: 9.5px; letter-spacing: .03em; }
      }
      /* Reserve the strip so it never covers controls or table rows. */
      html[data-strata-demo="doctor"] .app,
      html[data-strata-demo="kestrel"] .app {
        height: calc(100vh - 30px) !important;
      }
      html[data-strata-demo="doctor"] .sidebar,
      html[data-strata-demo="kestrel"] .sidebar,
      html[data-strata-demo="fcb"] .sidebar {
        height: calc(100vh - 30px) !important;
      }
      html[data-strata-demo="agent"] .h-screen {
        height: calc(100vh - 30px) !important;
      }
      html[data-strata-demo="fcb"] .app-shell,
      html[data-strata-demo="guardian"] .app-shell,
      html[data-strata-demo="lb-edge"] .s-app {
        min-height: calc(100vh - 30px) !important;
      }
      html[data-strata-demo="guardian"] #sidebar {
        bottom: 30px !important;
      }
      html[data-strata-demo="lb-edge"] .s-sidebar {
        min-height: calc(100vh - 30px) !important;
      }
      html[data-strata-demo="guardian"] body,
      html[data-strata-demo="lb-edge"] body,
      html[data-strata-demo="fcb"] body,
      html[data-strata-demo="grafana"] body {
        padding-bottom: 30px !important;
        box-sizing: border-box;
      }
      @media (max-width: 520px) {
        html[data-strata-demo="doctor"] .app,
        html[data-strata-demo="kestrel"] .app,
        html[data-strata-demo="agent"] .h-screen { height: calc(100vh - 26px) !important; }
        html[data-strata-demo="doctor"] .sidebar,
        html[data-strata-demo="kestrel"] .sidebar,
        html[data-strata-demo="fcb"] .sidebar { height: calc(100vh - 26px) !important; }
        html[data-strata-demo="fcb"] .app-shell,
        html[data-strata-demo="guardian"] .app-shell,
        html[data-strata-demo="lb-edge"] .s-app { min-height: calc(100vh - 26px) !important; }
        html[data-strata-demo="guardian"] #sidebar { bottom: 26px !important; }
        html[data-strata-demo="guardian"] body,
        html[data-strata-demo="lb-edge"] body,
        html[data-strata-demo="fcb"] body,
        html[data-strata-demo="grafana"] body { padding-bottom: 26px !important; }
      }
    `;
    (document.head || document.documentElement).appendChild(style);
  }

  const isTopWindow = window.top === window;
  const badge = document.createElement(isTopWindow ? "a" : "div");
  badge.className = "strata-sandbox-pill";
  const fullLabel = "SANDBOX / MOCK DATA · simulated local data";
  badge.textContent = isTopWindow ? `${fullLabel} · back to demo` : fullLabel;
  badge.setAttribute(
    "aria-label",
    isTopWindow
      ? "Strata sandbox demo. Mock data only. Return to the demo page."
      : "Strata sandbox demo. Mock data only."
  );
  if (isTopWindow) badge.href = "/demo/";
  const mountBadge = () => document.body.appendChild(badge);
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", mountBadge, { once: true });
  } else {
    mountBadge();
  }

  document.addEventListener(
    "click",
    (event) => {
      if (isGuardianDemo && event.target instanceof Element) {
        const trigger = event.target.closest(
          '#overviewCreatePartitionButton, [data-tab-target="builderPanel"], [data-adopt-tab="builderPanel"]'
        );
        if (trigger) {
          event.preventDefault();
          event.stopPropagation();
          toast("Builder is omitted from the demo. The rest of Guardian is interactive.");
          return;
        }
      }
      if ((isGuardianDemo || isLbDemo || isAgentDemo) && event.target instanceof Element) {
        const home = event.target.closest('a[href="/"]');
        if (home && !home.closest('.s-skip-link')) {
          event.preventDefault();
          window.top.location.href = "/demo/";
          return;
        }
      }
      const link = event.target instanceof Element ? event.target.closest('a[href="/auth/logout"]') : null;
      if (!link) return;
      event.preventDefault();
      event.stopPropagation();
      toast("Demo mode · sign-out and auth changes are disabled.");
    },
    true
  );

  document.addEventListener(
    "submit",
    (event) => {
      const form = event.target;
      if (!(form instanceof HTMLFormElement)) return;
      if (!form.action || !form.action.includes("/auth/")) return;
      event.preventDefault();
      toast("Demo mode · authentication is simulated.");
    },
    true
  );

  window.addEventListener("message", (event) => {
    if (event.source !== window.parent || event.origin !== location.origin) return;
    const data = event.data;
    if (!data || data.type !== "strata-demo-theme" || !isTheme(data.theme)) return;
    if (data.theme === currentPreference) return;

    currentPreference = applyTheme(data.theme, { persist: true });
    // Let a mounted product theme picker update its selected option. The
    // `source` marker prevents this synthetic event from being sent back to
    // the parent as a user-driven change.
    window.dispatchEvent(
      new CustomEvent("strata:themechange", {
        detail: {
          preference: currentPreference,
          resolved: resolveTheme(currentPreference),
          source: "demo-shell",
        },
      })
    );
  });
})();
