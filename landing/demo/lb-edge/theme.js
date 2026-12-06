(function () {
  try {
    var THEME_KEY = "strata.theme";
    var LEGACY_THEME_KEY = "lb.theme";
    var LANDING_THEME_KEY = "strata-theme";
    var theme = localStorage.getItem(THEME_KEY) ||
      localStorage.getItem(LEGACY_THEME_KEY) ||
      localStorage.getItem(LANDING_THEME_KEY);
    if (!theme) theme = "system";
    var resolved = theme;
    if (theme === "system") {
      resolved = window.matchMedia && window.matchMedia("(prefers-color-scheme: light)").matches
        ? "daylight"
        : "midnight";
    }
    document.documentElement.setAttribute("data-theme", resolved);
    document.documentElement.dataset.themePreference = theme;
  } catch (e) { /* localStorage unavailable */ }
})();
