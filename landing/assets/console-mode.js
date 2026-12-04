/* Standalone demo-console mode. Loaded in <head> so the chrome is hidden
   before the first paint when /demo/?console=1 is opened. */
(() => {
  "use strict";
  try {
    if (new URLSearchParams(window.location.search).get("console") === "1") {
      document.documentElement.classList.add("demo-console-only");
    }
  } catch {
    /* ignore */
  }
})();
