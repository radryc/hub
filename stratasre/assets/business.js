/* Strata — stratasre.com executive interactions
 * Zero dependencies, CSP-safe (no eval / no inline handlers).
 */

(() => {
  'use strict';

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  /* ---------------------------------------------------------------
   * 1. Executive Role Perspective Tabs (CEO / TPM / CTO / CFO)
   * --------------------------------------------------------------- */
  const roleTabs = $$('[data-role-tab]');
  const rolePanels = $$('[data-role-panel]');

  if (roleTabs.length && rolePanels.length) {
    const activateRole = (role, focus = false) => {
      const targetTab = roleTabs.find((t) => t.dataset.roleTab === role);
      const targetPanel = rolePanels.find((p) => p.dataset.rolePanel === role);
      if (!targetTab || !targetPanel) return;

      roleTabs.forEach((tab) => {
        const active = tab === targetTab;
        tab.classList.toggle('is-active', active);
        tab.setAttribute('aria-selected', String(active));
        tab.setAttribute('tabindex', active ? '0' : '-1');
      });

      rolePanels.forEach((panel) => {
        const active = panel === targetPanel;
        panel.classList.toggle('is-active', active);
        panel.hidden = !active;
      });

      if (focus) targetTab.focus();
    };

    roleTabs.forEach((tab) => {
      tab.addEventListener('click', () => activateRole(tab.dataset.roleTab));
      tab.addEventListener('keydown', (event) => {
        if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
        event.preventDefault();
        const idx = roleTabs.indexOf(tab);
        const next =
          event.key === 'ArrowRight'
            ? (idx + 1) % roleTabs.length
            : (idx - 1 + roleTabs.length) % roleTabs.length;
        activateRole(roleTabs[next].dataset.roleTab, true);
      });
    });
  }

  /* ---------------------------------------------------------------
   * 2. Stack Consolidation & Complexity Estimator (/benefits/)
   * --------------------------------------------------------------- */
  const estimator = $('#consolidationEstimator');
  if (estimator) {
    const checkboxes = $$('[data-tool-cat]', estimator);
    const sizePills = $$('[data-team-size]', estimator);
    const toolsCountEl = $('#estToolsCount');
    const consolesEl = $('#estConsolesReduced');
    const egressEl = $('#estEgressRemoved');
    const overheadEl = $('#estCoordinationNote');
    const highlightsEl = $('#estHighlights');
    const btnTypical = $('#estSelectTypical');
    const btnClear = $('#estClearAll');

    const TEAM_PROFILES = {
      small: { label: 'Under 25 engineers', extraConsoles: 0, note: 'Less tool maintenance' },
      growth: { label: '25–150 engineers', extraConsoles: 1, note: 'Fewer handoff delays' },
      scale: { label: '150+ engineers', extraConsoles: 2, note: 'Centralized governance' },
    };

    const CATEGORY_HIGHLIGHTS = {
      observability: 'Eliminates per-GB telemetry billing surprises and unifies logs, metrics, and traces.',
      rum: 'Captures real customer page speed and browser errors without third-party tracking.',
      deploy: 'Replaces fragmented release scripts and external state databases with audited rollouts.',
      oncall: 'Brings mobile paging, rotations, overrides, and escalation timelines into your own cloud.',
      decisions: 'Attaches live release and incident evidence directly to team reviews and approvals.',
      capacity: 'Enforces cloud and AI API budget caps with automatic failover and rightsizing proposals.',
      backup: 'Adds scheduled integrity checks and rehearsed restore drills instead of blind backups.',
      ai: 'Provides read-only shadow incident triage with strict human approval before any change.',
    };

    let activeSize = 'growth';

    const updateEstimator = () => {
      const selected = checkboxes.filter((cb) => cb.checked);
      const count = selected.length;
      const profile = TEAM_PROFILES[activeSize] || TEAM_PROFILES.growth;

      const consolesBefore = count === 0 ? 0 : Math.min(10, count + (count >= 4 ? profile.extraConsoles : 0));
      const consolesAfter = count === 0 ? 0 : 1;
      const egressRemoved = selected.filter((cb) => cb.dataset.external === 'true').length;

      if (toolsCountEl) toolsCountEl.textContent = count > 0 ? `${count} → 1` : '0';
      if (consolesEl) consolesEl.textContent = count > 0 ? `${consolesBefore} → ${consolesAfter}` : '0';
      if (egressEl) egressEl.textContent = String(egressRemoved);
      if (overheadEl) overheadEl.textContent = count > 0 ? profile.note : 'Select tools';

      if (highlightsEl) {
        highlightsEl.innerHTML = '';
        if (count === 0) {
          const li = document.createElement('li');
          li.textContent = 'Select one or more tool categories on the left to see consolidation impact.';
          highlightsEl.appendChild(li);
          return;
        }
        selected.forEach((cb) => {
          const key = cb.dataset.toolCat || '';
          const msg = CATEGORY_HIGHLIGHTS[key];
          if (!msg) return;
          const li = document.createElement('li');
          li.textContent = msg;
          highlightsEl.appendChild(li);
        });
      }
    };

    checkboxes.forEach((cb) => cb.addEventListener('change', updateEstimator));

    sizePills.forEach((pill) => {
      pill.addEventListener('click', () => {
        activeSize = pill.dataset.teamSize || 'growth';
        sizePills.forEach((p) => {
          const active = p === pill;
          p.classList.toggle('is-active', active);
          p.setAttribute('aria-pressed', String(active));
        });
        updateEstimator();
      });
    });

    if (btnTypical) {
      btnTypical.addEventListener('click', () => {
        const typical = new Set(['observability', 'deploy', 'oncall', 'decisions', 'capacity', 'backup']);
        checkboxes.forEach((cb) => {
          cb.checked = typical.has(cb.dataset.toolCat || '');
        });
        updateEstimator();
      });
    }

    if (btnClear) {
      btnClear.addEventListener('click', () => {
        checkboxes.forEach((cb) => {
          cb.checked = false;
        });
        updateEstimator();
      });
    }

    updateEstimator();
  }
})();
