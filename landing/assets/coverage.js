/* Strata — coverage page
   Reads /coverage/data.json (published by the nightly coverage workflow).
   No dependencies, no inline script, no third-party requests. */

(() => {
  'use strict';

  const $ = (sel, root = document) => root.querySelector(sel);
  const DATA_URL = '/coverage/data.json';

  const fmtPct = (value) => `${Number(value || 0).toFixed(1)}%`;
  const fmtInt = (value) => Number(value || 0).toLocaleString('en-GB');

  const isBelowTarget = (status) => status === 'below-target' || status === 'fail';

  const statusClass = (status) => {
    if (status === 'pass') return 'badge badge-gain';
    if (isBelowTarget(status)) return 'badge badge-warn';
    return 'badge badge-neutral';
  };

  const statusLabel = (status) => {
    if (status === 'pass') return 'target met';
    if (isBelowTarget(status)) return 'below target';
    if (status === 'no-data') return 'no data';
    return status || 'unknown';
  };

  const barCell = (pct) => {
    const cell = document.createElement('td');
    const wrap = document.createElement('div');
    wrap.className = 'cov-bar-wrap';
    const bar = document.createElement('div');
    bar.className = 'cov-bar';
    const fill = document.createElement('span');
    const value = Math.max(0, Math.min(100, Number(pct || 0)));
    fill.style.width = `${value}%`;
    fill.dataset.tone = value >= 90 ? 'pass' : value >= 75 ? 'warn' : 'fail';
    bar.appendChild(fill);
    const label = document.createElement('span');
    label.className = 'cov-pct';
    label.textContent = fmtPct(value);
    wrap.append(bar, label);
    cell.appendChild(wrap);
    return cell;
  };

  const cell = (text, className) => {
    const td = document.createElement('td');
    if (className) td.className = className;
    td.textContent = text;
    return td;
  };

  const state = {
    data: null,
    modules: [],
    packages: [],
    moduleStatus: 'all',
    moduleSearch: '',
    packageModule: 'all',
    packageStatus: 'all',
    packageSearch: '',
  };

  const renderModules = () => {
    const body = $('#covModules');
    if (!body) return;
    body.replaceChildren();

    const needle = state.moduleSearch.trim().toLowerCase();
    const rows = state.modules.filter((module) => {
      if (state.moduleStatus !== 'all' && module.status !== state.moduleStatus) return false;
      if (!needle) return true;
      return `${module.title} ${module.name} ${module.language}`.toLowerCase().includes(needle);
    });

    if (!rows.length) {
      const tr = document.createElement('tr');
      tr.appendChild(cell('No modules match this filter.', 'cov-empty'));
      tr.firstChild.colSpan = 5;
      body.appendChild(tr);
      return;
    }

    for (const module of rows) {
      const tr = document.createElement('tr');
      if (isBelowTarget(module.status)) tr.classList.add('is-highlight');

      const name = document.createElement('td');
      const link = document.createElement(module.repo ? 'a' : 'span');
      link.textContent = module.title || module.name;
      if (module.repo) {
        link.href = module.repo;
        link.target = '_blank';
        link.rel = 'noopener';
      }
      const sub = document.createElement('span');
      sub.className = 'cov-sub';
      sub.textContent = module.name;
      name.append(link, sub);

      tr.append(
        name,
        cell(module.language || '', 'cov-lang'),
        cell(module.tests == null ? '—' : fmtInt(module.tests), 'num'),
        barCell(module.tier_a?.pct),
      );

      const status = document.createElement('td');
      const badge = document.createElement('span');
      badge.className = statusClass(module.status);
      badge.textContent = statusLabel(module.status);
      status.appendChild(badge);
      tr.appendChild(status);

      body.appendChild(tr);
    }
  };

  const renderPackages = () => {
    const body = $('#covPackages');
    if (!body) return;
    body.replaceChildren();

    const needle = state.packageSearch.trim().toLowerCase();
    const rows = state.packages.filter((pkg) => {
      if (state.packageModule !== 'all' && pkg.module !== state.packageModule) return false;
      if (state.packageStatus !== 'all' && pkg.status !== state.packageStatus) return false;
      if (!needle) return true;
      return pkg.package.toLowerCase().includes(needle);
    });

    if (!rows.length) {
      const tr = document.createElement('tr');
      const td = cell('No Tier A packages match this filter.', 'cov-empty');
      td.colSpan = 6;
      tr.appendChild(td);
      body.appendChild(tr);
      return;
    }

    for (const pkg of rows) {
      const tr = document.createElement('tr');
      const name = document.createElement('td');
      const code = document.createElement('code');
      code.textContent = pkg.package;
      name.appendChild(code);

      tr.append(
        name,
        cell(pkg.module, 'cov-sub-cell'),
        cell(fmtInt(pkg.statements), 'num'),
        cell(fmtInt(pkg.covered), 'num'),
        barCell(pkg.pct),
      );

      const status = document.createElement('td');
      const badge = document.createElement('span');
      badge.className = statusClass(pkg.status);
      badge.textContent = pkg.status === 'pass' ? 'passing' : `${fmtInt(pkg.missed)} missing`;
      status.appendChild(badge);
      tr.appendChild(status);

      body.appendChild(tr);
    }
  };

  const renderSummary = () => {
    const summary = $('#covSummary');
    if (!summary) return;
    const failing = state.modules.filter((m) => isBelowTarget(m.status)).length;
    const noData = state.modules.filter((m) => m.status === 'no-data').length;
    const passing = state.modules.filter((m) => m.status === 'pass').length;
    const tests = state.modules.reduce((sum, m) => sum + (Number(m.tests) || 0), 0);
    const parts = [`${state.modules.length} modules`, `${fmtInt(tests)} tests`, `${passing}/${state.modules.length} at or above 90%`];
    if (failing) parts.push(`${failing} below target`);
    if (noData) parts.push(`${noData} without data`);
    summary.textContent = parts.join(' · ');
  };

  const renderHeadline = () => {
    const data = state.data;
    if (!data) return;
    const totals = data.totals || {};
    const setText = (id, text) => {
      const el = $(id);
      if (el) el.textContent = text;
    };
    setText('#covTierA', fmtPct(totals.tier_a?.pct));
    setText('#covLogic', fmtPct(totals.logic?.pct));
    setText('#covTests', fmtInt(totals.tests?.count));
    const passCount = state.modules.filter((m) => m.status === 'pass').length;
    setText('#covPassCount', `${passCount} / ${state.modules.length}`);

    if (data.generated_at) {
      const when = new Date(data.generated_at);
      const label = Number.isNaN(when.getTime())
        ? data.generated_at
        : when.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
      setText('#covUpdated', label);
      setText('#covGeneratedAt', when.toISOString().replace('T', ' ').replace('.000Z', ' UTC'));
    }
    setText('#covCommit', data.commit || '—');
    setText('#covSource', data.source || '—');
  };

  const fillModuleFilter = () => {
    const select = $('#covPackageModule');
    if (!select) return;
    for (const module of state.modules) {
      const option = document.createElement('option');
      option.value = module.name;
      option.textContent = module.title || module.name;
      select.appendChild(option);
    }
  };

  const bind = () => {
    const moduleStatus = $('#covModuleStatus');
    if (moduleStatus) {
      moduleStatus.addEventListener('change', () => {
        state.moduleStatus = moduleStatus.value;
        renderModules();
        renderSummary();
      });
    }

    const moduleSearch = $('#covModuleSearch');
    if (moduleSearch) {
      moduleSearch.addEventListener('input', () => {
        state.moduleSearch = moduleSearch.value;
        renderModules();
      });
    }

    const packageModule = $('#covPackageModule');
    if (packageModule) {
      packageModule.addEventListener('change', () => {
        state.packageModule = packageModule.value;
        renderPackages();
      });
    }

    const packageStatus = $('#covPackageStatus');
    if (packageStatus) {
      packageStatus.addEventListener('change', () => {
        state.packageStatus = packageStatus.value;
        renderPackages();
      });
    }

    const packageSearch = $('#covPackageSearch');
    if (packageSearch) {
      packageSearch.addEventListener('input', () => {
        state.packageSearch = packageSearch.value;
        renderPackages();
      });
    }
  };

  const load = async () => {
    try {
      const response = await fetch(DATA_URL, { cache: 'no-store' });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = await response.json();
      state.data = data;
      state.modules = Array.isArray(data.modules) ? data.modules.slice() : [];
      state.modules.sort((a, b) => {
        const rank = { 'below-target': 0, fail: 0, 'no-data': 1, pass: 2 };
        const byStatus = (rank[a.status] ?? 3) - (rank[b.status] ?? 3);
        if (byStatus) return byStatus;
        return (a.tier_a?.pct ?? 0) - (b.tier_a?.pct ?? 0);
      });
      state.packages = state.modules.flatMap((module) =>
        (module.packages || [])
          .filter((pkg) => pkg.tier === 'A')
          .map((pkg) => ({ ...pkg, module: module.name })),
      );
      state.packages.sort((a, b) => (b.missed || 0) - (a.missed || 0));
      fillModuleFilter();
      renderHeadline();
      renderSummary();
      renderModules();
      renderPackages();
    } catch (error) {
      const message = `Coverage snapshot unavailable (${error.message}). The page still renders; the data file is published by the nightly workflow.`;
      for (const id of ['#covModules', '#covPackages']) {
        const body = $(id);
        if (!body) continue;
        body.replaceChildren();
        const tr = document.createElement('tr');
        const td = cell(message, 'cov-empty');
        td.colSpan = 6;
        tr.appendChild(td);
        body.appendChild(tr);
      }
      const summary = $('#covSummary');
      if (summary) summary.textContent = message;
    }
  };

  bind();
  load();
})();
