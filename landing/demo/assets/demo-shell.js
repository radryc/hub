/* Shared demo-mode glue for the embedded Doctor and Guardian apps. */
(() => {
  "use strict";

  window.STRATA_AGENT_URL = "/demo/agent-embed";

  const resolveTheme = (preference) => {
    if (preference && preference !== "system") return preference;
    try {
      return window.matchMedia("(prefers-color-scheme: light)").matches ? "daylight" : "midnight";
    } catch {
      return "midnight";
    }
  };

  let preference = "system";
  try {
    preference =
      localStorage.getItem("strata.theme") ||
      localStorage.getItem("strata-theme") ||
      "system";
  } catch {
    /* storage can be unavailable */
  }
  document.documentElement.setAttribute("data-theme", resolveTheme(preference));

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

  if (window.top === window) {
    const badge = document.createElement("a");
    badge.href = "/demo/";
    badge.textContent = "STRATA DEMO · simulated data · back to demo";
    badge.setAttribute("aria-label", "Strata interactive demo. Simulated data. Return to the demo page.");
    badge.style.cssText = [
      "position:fixed",
      "right:14px",
      "bottom:14px",
      "z-index:2147483646",
      "padding:7px 10px",
      "border:1px solid rgba(148,163,184,.3)",
      "border-radius:999px",
      "background:rgba(9,15,28,.88)",
      "color:#9bb0cf",
      "font:600 9px/1.2 'JetBrains Mono',ui-monospace,monospace",
      "letter-spacing:.06em",
      "text-decoration:none",
      "backdrop-filter:blur(8px)",
      "box-shadow:0 12px 30px -18px rgba(0,0,0,.7)",
    ].join(";");
    badge.addEventListener("mouseenter", () => { badge.style.color = "#e5ecf4"; });
    badge.addEventListener("mouseleave", () => { badge.style.color = "#9bb0cf"; });
    document.addEventListener("DOMContentLoaded", () => document.body.appendChild(badge), { once: true });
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
    if (event.source !== window.parent) return;
    const data = event.data;
    if (!data || data.type !== "strata-demo-theme") return;
    document.documentElement.setAttribute("data-theme", resolveTheme(data.theme));
  });
})();
