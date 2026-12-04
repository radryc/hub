/* Demo-only glue: wired here instead of inline handlers so the site CSP can
   stay strict. */
(() => {
  "use strict";
  const reload = document.getElementById("lbReloadPage");
  if (reload) reload.addEventListener("click", () => window.location.reload());
})();
