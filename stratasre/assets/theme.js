/* Apply the saved theme before first paint. No dependencies.
 *
 * `stratasre.com` defaults to the executive Daylight theme when no visitor
 * preference is saved, while supporting all five Strata themes via the shared
 * header theme switcher.
 */
(() => {
  'use strict';

  const KEY = 'strata.theme';
  const LEGACY_KEY = 'strata-theme';
  const THEMES = ['system', 'midnight', 'daylight', 'graphite', 'ocean', 'forest'];
  const THEME_COLORS = {
    midnight: '#060a14',
    graphite: '#0a0b0d',
    ocean: '#031019',
    forest: '#07120c',
    daylight: '#edf1f7',
  };
  const isTheme = (value) => THEMES.indexOf(value) !== -1;

  const siteDefault = (() => {
    const attr = document.documentElement.dataset.defaultTheme;
    return isTheme(attr) && attr !== 'system' ? attr : 'daylight';
  })();

  let lightQuery = null;
  try {
    lightQuery = window.matchMedia('(prefers-color-scheme: light)');
  } catch {
    lightQuery = null;
  }

  const resolve = (preference) => {
    if (preference && preference !== 'system' && isTheme(preference)) return preference;
    if (preference === 'system') {
      try {
        return lightQuery && lightQuery.matches ? 'daylight' : 'midnight';
      } catch {
        return siteDefault;
      }
    }
    return siteDefault;
  };

  const syncMeta = (resolved) => {
    const color = THEME_COLORS[resolved] || THEME_COLORS.daylight;
    document.querySelectorAll('meta[name="theme-color"]').forEach((meta) => {
      meta.setAttribute('content', color);
    });
  };

  const read = () => {
    try {
      const stored = localStorage.getItem(KEY);
      if (isTheme(stored)) return stored;
      const legacy = localStorage.getItem(LEGACY_KEY);
      if (legacy === 'midnight' || legacy === 'daylight') {
        try { localStorage.setItem(KEY, legacy); } catch { /* storage unavailable */ }
        return legacy;
      }
    } catch {
      /* storage unavailable */
    }
    return siteDefault;
  };

  const apply = (preference, persist) => {
    const next = isTheme(preference) ? preference : siteDefault;
    const resolved = resolve(next);
    document.documentElement.setAttribute('data-theme', resolved);
    document.documentElement.dataset.themePreference = next;
    syncMeta(resolved);
    if (persist) {
      try { localStorage.setItem(KEY, next); } catch { /* storage unavailable */ }
    }
    window.dispatchEvent(
      new CustomEvent('strata:themechange', {
        detail: { preference: next, resolved },
      })
    );
    return resolved;
  };

  const preference = read();
  const initialResolved = resolve(preference);
  document.documentElement.setAttribute('data-theme', initialResolved);
  document.documentElement.dataset.themePreference = preference;
  syncMeta(initialResolved);

  if (lightQuery) {
    const onSchemeChange = () => {
      if (read() === 'system') apply('system', false);
    };
    if (lightQuery.addEventListener) lightQuery.addEventListener('change', onSchemeChange);
    else if (lightQuery.addListener) lightQuery.addListener(onSchemeChange);
  }

  window.StrataTheme = { KEY, LEGACY_KEY, THEMES, THEME_COLORS, isTheme, resolve, read, apply };
})();
