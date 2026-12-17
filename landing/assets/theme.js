/* Apply the saved theme before first paint. No dependencies.
 *
 * `strata.theme` is the canonical key shared with the Doctor, Guardian, Agent,
 * and LB-Edge product UIs. `strata-theme` is the legacy landing/demo key and is
 * migrated on read so a theme chosen in one surface survives the others.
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

  let lightQuery = null;
  try {
    lightQuery = window.matchMedia('(prefers-color-scheme: light)');
  } catch {
    lightQuery = null;
  }

  const resolve = (preference) => {
    if (preference && preference !== 'system' && isTheme(preference)) return preference;
    try {
      return lightQuery && lightQuery.matches ? 'daylight' : 'midnight';
    } catch {
      return 'midnight';
    }
  };

  const syncMeta = (resolved) => {
    const color = THEME_COLORS[resolved] || THEME_COLORS.midnight;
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
    return 'system';
  };

  const apply = (preference, persist) => {
    const next = isTheme(preference) ? preference : 'system';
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
