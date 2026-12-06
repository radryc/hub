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
  const isTheme = (value) => THEMES.indexOf(value) !== -1;

  const resolve = (preference) => {
    if (preference && preference !== 'system' && isTheme(preference)) return preference;
    try {
      return window.matchMedia('(prefers-color-scheme: light)').matches ? 'daylight' : 'midnight';
    } catch {
      return 'midnight';
    }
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
    if (persist) {
      try { localStorage.setItem(KEY, next); } catch { /* storage unavailable */ }
    }
    window.dispatchEvent(
      new CustomEvent('strata:themechange', {
        detail: { preference: next, resolved },
      })
    );
  };

  const preference = read();
  document.documentElement.setAttribute('data-theme', resolve(preference));
  document.documentElement.dataset.themePreference = preference;

  window.StrataTheme = { KEY, LEGACY_KEY, THEMES, isTheme, resolve, read, apply };
})();
