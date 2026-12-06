(function () {
  var THEME_KEY = "strata.theme";
  var LEGACY_THEME_KEY = "lb.theme";
  var LANDING_THEME_KEY = "strata-theme";
  var THEMES = ["system", "midnight", "daylight", "graphite", "ocean", "forest"];

  function isTheme(value) {
    return THEMES.indexOf(value) !== -1;
  }

  function resolveTheme(theme) {
    if (theme !== "system") return isTheme(theme) ? theme : "midnight";
    try {
      return window.matchMedia("(prefers-color-scheme: light)").matches ? "daylight" : "midnight";
    } catch (e) {
      return "midnight";
    }
  }

  function readStoredTheme() {
    try {
      var stored = localStorage.getItem(THEME_KEY);
      if (isTheme(stored)) return stored;
      var legacy = localStorage.getItem(LEGACY_THEME_KEY);
      if (isTheme(legacy) && legacy !== "system") return legacy;
      var landing = localStorage.getItem(LANDING_THEME_KEY);
      if (isTheme(landing) && landing !== "system") return landing;
    } catch (e) { /* localStorage unavailable */ }
    return "system";
  }

  function applyTheme(theme, persist) {
    var next = isTheme(theme) ? theme : "system";
    var resolved = resolveTheme(next);
    document.documentElement.setAttribute("data-theme", resolved);
    document.documentElement.dataset.themePreference = next;
    if (persist) {
      try { localStorage.setItem(THEME_KEY, next); } catch (e) { /* ignore */ }
    }
  }

  var select = document.getElementById("themeSelect");
  var saved = readStoredTheme();
  applyTheme(saved, false);
  if (select) {
    select.value = saved;
    select.addEventListener("change", function () {
      applyTheme(select.value, true);
    });
  }

  try {
    var media = window.matchMedia("(prefers-color-scheme: light)");
    if (media.addEventListener) {
      media.addEventListener("change", function () {
        if (readStoredTheme() === "system") applyTheme("system", false);
      });
    }
  } catch (e) { /* matchMedia unavailable */ }
})();
