/* Strata — interactions
   No dependencies. Everything degrades gracefully. */

(() => {
  'use strict';

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  /* Year */
  const year = $('#year');
  if (year) year.textContent = String(new Date().getFullYear());

  /* 5-Theme Picker (Midnight, Graphite, Ocean, Forest, Daylight) */
  const themeToggle = $('#themeToggle');
  const themeStore = window.StrataTheme;
  const THEME_META = [
    { id: 'midnight', label: 'Midnight', bg: '#060a14', fg: '#00ade4' },
    { id: 'graphite', label: 'Graphite', bg: '#0a0b0d', fg: '#f59e0b' },
    { id: 'ocean', label: 'Ocean', bg: '#031019', fg: '#22d3ee' },
    { id: 'forest', label: 'Forest', bg: '#07120c', fg: '#34d399' },
    { id: 'daylight', label: 'Daylight', bg: '#edf1f7', fg: '#0369a1' },
  ];

  if (themeToggle) {
    const applyTheme = (next) => {
      if (themeStore) {
        themeStore.apply(next, true);
        return;
      }
      document.documentElement.dataset.theme = next;
      document.documentElement.dataset.themePreference = next;
      try { localStorage.setItem('strata.theme', next); } catch { /* storage unavailable */ }
    };

    const picker = document.createElement('div');
    picker.className = 'theme-picker';
    themeToggle.parentNode.insertBefore(picker, themeToggle);
    picker.appendChild(themeToggle);

    const labelSpan = document.createElement('span');
    labelSpan.className = 'theme-current-label';
    const dotSpan = document.createElement('span');
    dotSpan.className = 'theme-swatch-dot';
    dotSpan.setAttribute('aria-hidden', 'true');
    const caretSpan = document.createElement('span');
    caretSpan.className = 'theme-caret';
    caretSpan.setAttribute('aria-hidden', 'true');
    caretSpan.textContent = '▾';

    themeToggle.innerHTML = '';
    themeToggle.append(dotSpan, labelSpan, caretSpan);
    themeToggle.setAttribute('aria-haspopup', 'menu');
    themeToggle.setAttribute('aria-expanded', 'false');
    themeToggle.removeAttribute('aria-pressed');

    const menu = document.createElement('div');
    menu.className = 'theme-menu';
    menu.setAttribute('role', 'menu');
    menu.setAttribute('aria-label', 'Color theme');
    menu.hidden = true;

    THEME_META.forEach((t) => {
      const opt = document.createElement('button');
      opt.type = 'button';
      opt.className = 'theme-opt';
      opt.setAttribute('role', 'menuitemradio');
      opt.dataset.themeChoice = t.id;
      opt.style.setProperty('--sw-bg', t.bg);
      opt.style.setProperty('--sw-fg', t.fg);

      const chip = document.createElement('span');
      chip.className = 'theme-opt-chip';
      chip.setAttribute('aria-hidden', 'true');
      chip.appendChild(document.createElement('i'));

      const name = document.createElement('span');
      name.textContent = t.label;

      const check = document.createElement('span');
      check.className = 'theme-opt-check';
      check.setAttribute('aria-hidden', 'true');
      check.textContent = '✓';

      opt.append(chip, name, check);
      opt.addEventListener('click', () => {
        applyTheme(t.id);
        syncThemeUI();
        closeThemeMenu();
      });
      menu.appendChild(opt);
    });

    picker.appendChild(menu);

    const syncThemeUI = () => {
      const resolved = document.documentElement.dataset.theme || 'midnight';
      const meta = THEME_META.find((t) => t.id === resolved) || THEME_META[0];
      labelSpan.textContent = meta.label;
      themeToggle.setAttribute('aria-label', `Theme: ${meta.label}. Choose color theme`);
      $$('.theme-opt', menu).forEach((btn) => {
        const active = btn.dataset.themeChoice === meta.id;
        btn.classList.toggle('is-active', active);
        btn.setAttribute('aria-checked', String(active));
      });
    };

    const closeThemeMenu = () => {
      menu.hidden = true;
      themeToggle.setAttribute('aria-expanded', 'false');
    };

    themeToggle.addEventListener('click', (e) => {
      e.stopPropagation();
      const willOpen = menu.hidden;
      menu.hidden = !willOpen;
      themeToggle.setAttribute('aria-expanded', String(willOpen));
    });

    document.addEventListener('click', (e) => {
      if (!menu.hidden && !picker.contains(e.target)) closeThemeMenu();
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !menu.hidden) {
        closeThemeMenu();
        themeToggle.focus();
      }
    });

    syncThemeUI();
    window.addEventListener('strata:themechange', syncThemeUI);
    window.addEventListener('storage', (event) => {
      if (!event.key || event.key === 'strata.theme' || event.key === 'strata-theme') {
        if (themeStore) themeStore.apply(themeStore.read(), false);
        syncThemeUI();
      }
    });
  }

  /* Scroll progress + sticky nav */
  const progress = $('#progress');
  const nav = $('#nav');
  let ticking = false;

  const toTop = document.createElement('button');
  toTop.type = 'button';
  toTop.className = 'to-top';
  toTop.setAttribute('aria-label', 'Back to top');
  toTop.innerHTML = '<span aria-hidden="true">↑</span>';
  document.body.appendChild(toTop);
  toTop.addEventListener('click', () => {
    window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
  });

  const onScroll = () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      const doc = document.documentElement;
      const max = doc.scrollHeight - window.innerHeight;
      const ratio = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
      if (progress) progress.style.transform = `scaleX(${ratio})`;
      if (nav) nav.classList.toggle('is-scrolled', window.scrollY > 12);
      toTop.classList.toggle('is-visible', window.scrollY > 700);
      ticking = false;
    });
  };

  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  /* Mobile menu */
  const menuBtn = $('#menuBtn');
  const navLinks = $('#navLinks');

  const closeMenu = () => {
    if (!menuBtn || !navLinks) return;
    navLinks.classList.remove('is-open');
    menuBtn.setAttribute('aria-expanded', 'false');
    menuBtn.setAttribute('aria-label', 'Open menu');
  };

  if (menuBtn && navLinks) {
    menuBtn.addEventListener('click', () => {
      const open = navLinks.classList.toggle('is-open');
      menuBtn.setAttribute('aria-expanded', String(open));
      menuBtn.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    });

    $$('a', navLinks).forEach((link) => link.addEventListener('click', closeMenu));

    document.addEventListener('click', (event) => {
      if (!navLinks.classList.contains('is-open')) return;
      if (!navLinks.contains(event.target) && !menuBtn.contains(event.target)) closeMenu();
    });

    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') closeMenu();
    });
  }

  /* Reveal on scroll */
  const reveals = $$('.reveal');
  if (reduceMotion || !('IntersectionObserver' in window)) {
    reveals.forEach((el) => el.classList.add('is-in'));
  } else {
    const revealObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-in');
            revealObserver.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.02, rootMargin: '0px 0px -10px 0px' }
    );
    reveals.forEach((el) => revealObserver.observe(el));
  }

  /* Active section in nav & subnav */
  const sections = $$('main section[id]');
  const navAnchors = $$('.nav-links a[href^="#"], .subnav a[href^="#"]');

  if ('IntersectionObserver' in window && sections.length && navAnchors.length) {
    const activeObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          const id = entry.target.id;
          navAnchors.forEach((a) => {
            a.classList.toggle('is-active', a.getAttribute('href') === `#${id}`);
          });
        });
      },
      { rootMargin: '-28% 0px -60% 0px' }
    );
    sections.forEach((section) => activeObserver.observe(section));
  }

  /* Console screenshot showcase tabs */
  const screenTabs = $$('[data-screen]');
  const screenPanes = $$('[data-screen-pane]');
  const showcaseLaunch = $('#showcaseLaunch');
  const DEMO_HASH = {
    doctor: '/demo/#doctor',
    guardian: '/demo/#guardian',
    lbedge: '/demo/#lb-edge',
    grafana: '/demo/#grafana',
    kestrel: 'https://github.com/radryc/kestrel',
  };

  if (screenTabs.length && screenPanes.length) {
    const activateScreen = (name, focus = false) => {
      const tab = screenTabs.find((t) => t.dataset.screen === name);
      const pane = screenPanes.find((p) => p.dataset.screenPane === name);
      if (!tab || !pane) return;

      screenTabs.forEach((t) => {
        const selected = t === tab;
        t.classList.toggle('is-active', selected);
        t.setAttribute('aria-selected', String(selected));
      });
      screenPanes.forEach((p) => {
        const selected = p === pane;
        p.classList.toggle('is-active', selected);
        p.hidden = !selected;
      });
      if (showcaseLaunch && DEMO_HASH[name]) {
        showcaseLaunch.setAttribute('href', DEMO_HASH[name]);
        if (name === 'kestrel') {
          showcaseLaunch.innerHTML = 'View Kestrel repo <span aria-hidden="true">↗</span>';
          showcaseLaunch.setAttribute('target', '_blank');
          showcaseLaunch.setAttribute('rel', 'noopener');
        } else {
          showcaseLaunch.innerHTML = 'Open interactive demo <span aria-hidden="true">→</span>';
          showcaseLaunch.removeAttribute('target');
          showcaseLaunch.removeAttribute('rel');
        }
      }
      if (focus) tab.focus();
    };

    screenTabs.forEach((tab) => {
      tab.addEventListener('click', () => activateScreen(tab.dataset.screen));
      tab.addEventListener('keydown', (e) => {
        if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
        e.preventDefault();
        const idx = screenTabs.indexOf(tab);
        const next = e.key === 'ArrowRight'
          ? (idx + 1) % screenTabs.length
          : (idx - 1 + screenTabs.length) % screenTabs.length;
        activateScreen(screenTabs[next].dataset.screen, true);
      });
    });
  }

  /* Flow tabs */
  const flowTabs = $$('.flow-step');
  const flowPanels = $$('.flow-panel');
  const flowProgress = $('#flowProgress');

  const activateFlow = (name, focus = false) => {
    const tab = flowTabs.find((t) => t.dataset.flow === name);
    const panel = flowPanels.find((p) => p.id === `flow-panel-${name}`);
    if (!tab || !panel) return;

    flowTabs.forEach((t) => {
      const selected = t === tab;
      t.classList.toggle('is-active', selected);
      t.setAttribute('aria-selected', String(selected));
      t.setAttribute('tabindex', selected ? '0' : '-1');
    });

    flowPanels.forEach((p) => {
      const selected = p === panel;
      p.classList.toggle('is-active', selected);
      p.hidden = !selected;
    });

    if (flowProgress) {
      const index = flowTabs.indexOf(tab);
      flowProgress.style.width = `${((index + 1) / flowTabs.length) * 100}%`;
    }
    if (focus) tab.focus();
  };

  flowTabs.forEach((tab) => {
    tab.addEventListener('click', () => activateFlow(tab.dataset.flow));
    tab.addEventListener('keydown', (event) => {
      if (event.key !== 'ArrowRight' && event.key !== 'ArrowDown' && event.key !== 'ArrowLeft' && event.key !== 'ArrowUp') return;
      event.preventDefault();
      const current = flowTabs.indexOf(tab);
      const forward = event.key === 'ArrowRight' || event.key === 'ArrowDown';
      const next = forward
        ? (current + 1) % flowTabs.length
        : (current - 1 + flowTabs.length) % flowTabs.length;
      activateFlow(flowTabs[next].dataset.flow, true);
    });
  });

  /* Code tabs */
  const tabs = $$('.code-tab');
  const panels = $$('.code-panel-inner');
  const copyBtn = $('#copyBtn');
  const codeSection = $('#code');

  const activateTab = (name, focus = false) => {
    const tab = tabs.find((t) => t.dataset.tab === name);
    const panel = panels.find((p) => p.id === `panel-${name}`);
    if (!tab || !panel) return;

    tabs.forEach((t) => {
      const selected = t === tab;
      t.classList.toggle('is-active', selected);
      t.setAttribute('aria-selected', String(selected));
      t.setAttribute('tabindex', selected ? '0' : '-1');
    });

    panels.forEach((p) => {
      const selected = p === panel;
      p.classList.toggle('is-active', selected);
      p.hidden = !selected;
    });

    if (copyBtn) {
      copyBtn.classList.remove('is-copied');
      copyBtn.textContent = 'Copy';
    }
    if (focus) tab.focus();
  };

  tabs.forEach((tab) => {
    tab.addEventListener('click', () => activateTab(tab.dataset.tab));
    tab.addEventListener('keydown', (event) => {
      if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
      event.preventDefault();
      const current = tabs.indexOf(tab);
      const next = event.key === 'ArrowRight'
        ? (current + 1) % tabs.length
        : (current - 1 + tabs.length) % tabs.length;
      activateTab(tabs[next].dataset.tab, true);
    });
  });

  /* Product cards jump to the relevant primitive */
  $$('[data-tab-target]').forEach((button) => {
    button.addEventListener('click', () => {
      activateTab(button.dataset.tabTarget);
      if (codeSection) codeSection.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
    });
  });

  /* Copy active snippet */
  const copyText = async (text) => {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      const area = document.createElement('textarea');
      area.value = text;
      area.setAttribute('readonly', '');
      area.style.position = 'fixed';
      area.style.opacity = '0';
      document.body.appendChild(area);
      area.select();
      const ok = document.execCommand('copy');
      area.remove();
      return ok;
    }
  };

  if (copyBtn) {
    copyBtn.addEventListener('click', async () => {
      const panel = panels.find((p) => p.classList.contains('is-active'));
      const code = panel ? $('pre code', panel) : null;
      if (!code) return;

      await copyText(code.innerText);
      copyBtn.textContent = 'Copied';
      copyBtn.classList.add('is-copied');
      window.setTimeout(() => {
        copyBtn.textContent = 'Copy';
        copyBtn.classList.remove('is-copied');
      }, 1800);
    });
  }

  /* Copy quickstart */
  const copyQuickstart = $('#copyQuickstart');
  if (copyQuickstart) {
    copyQuickstart.addEventListener('click', async () => {
      const panel = copyQuickstart.closest('.quickstart-panel');
      const code = panel ? $('pre code', panel) : null;
      if (!code) return;

      await copyText(code.innerText);
      copyQuickstart.textContent = 'Copied';
      copyQuickstart.classList.add('is-copied');
      window.setTimeout(() => {
        copyQuickstart.textContent = 'Copy';
        copyQuickstart.classList.remove('is-copied');
      }, 1800);
    });
  }

  /* Generic [data-copy] and [data-copy-raw] buttons on standalone snippets */
  $$('[data-copy-raw]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const raw = btn.dataset.copyRaw || '';
      if (!raw) return;
      const orig = btn.textContent;
      await copyText(raw);
      btn.textContent = 'Copied';
      btn.classList.add('is-copied');
      window.setTimeout(() => {
        btn.textContent = orig;
        btn.classList.remove('is-copied');
      }, 1800);
    });
  });

  $$('[data-copy]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const card = btn.closest('.snippet-card, .quickstart-panel, .code-panel') || btn.parentElement;
      const code = card ? $('pre code', card) : null;
      if (!code) return;

      await copyText(code.innerText);
      btn.textContent = 'Copied';
      btn.classList.add('is-copied');
      window.setTimeout(() => {
        btn.textContent = 'Copy';
        btn.classList.remove('is-copied');
      }, 1800);
    });
  });

  /* Filterable grids (e.g., 17-repository directory on /systems/) */
  $$('[data-filter-group]').forEach((group) => {
    const scope = group.closest('section') || document;
    const buttons = $$('[data-filter]', group);
    const items = $$('[data-filter-item]', scope);
    const counter = $('[data-filter-count]', scope);

    const applyFilter = (cat) => {
      let visible = 0;
      items.forEach((item) => {
        const cats = (item.dataset.filterItem || '').split(/\s+/);
        const match = cat === 'all' || cats.includes(cat);
        item.hidden = !match;
        if (match) visible += 1;
      });
      buttons.forEach((b) => {
        const active = b.dataset.filter === cat;
        b.classList.toggle('is-active', active);
        b.setAttribute('aria-pressed', String(active));
      });
      if (counter) {
        counter.textContent = `Showing ${visible} of ${items.length} repositories`;
      }
    };

    buttons.forEach((btn) => {
      btn.addEventListener('click', () => applyFilter(btn.dataset.filter || 'all'));
    });
  });

  /* Deliberately omit pointer spotlights, 3D card tilt, and magnetic button shifts
     so controls stay crisp and predictable. */

  /* Contact form: POST /api/contact (Pages Function -> stratasre-contact Worker),
     fall back to the visitor's mail client when the endpoint is unavailable
     (static exports, GitHub Pages, outages). */
  const contactForm = $('#contactForm');
  const contactStatus = $('#contactStatus');
  if (contactForm && contactStatus) {
    const submitButton = contactForm.querySelector('button[type="submit"]');
    const mountedAt = performance.now();

    const mailtoHref = (to, subject, body) =>
      `mailto:${to}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;

    const setStatus = (text) => { contactStatus.textContent = text; };

    const renderFallback = (to, subject, body, leadText) => {
      contactStatus.textContent = '';

      const lead = document.createElement('span');
      lead.textContent = leadText;

      const link = document.createElement('a');
      link.href = mailtoHref(to, subject, body);
      link.textContent = 'open the email manually';

      const sep = document.createTextNode(' or ');

      const copy = document.createElement('button');
      copy.type = 'button';
      copy.className = 'contact-copy';
      copy.textContent = 'copy the message';
      copy.addEventListener('click', async () => {
        const text = `To: ${to}\nSubject: ${subject}\n\n${body}`;
        try {
          await navigator.clipboard.writeText(text);
          copy.textContent = 'copied to clipboard';
          setTimeout(() => { copy.textContent = 'copy the message'; }, 2400);
        } catch {
          // Clipboard unavailable (insecure context, permissions): show selectable text.
          const box = document.createElement('textarea');
          box.className = 'contact-fallback-text';
          box.readOnly = true;
          box.value = text;
          contactStatus.append(box);
          box.focus();
          box.select();
        }
      });

      contactStatus.append(lead, link, sep, copy);
    };

    const openMailClient = (href) => {
      try {
        const anchor = document.createElement('a');
        anchor.href = href;
        anchor.rel = 'noopener';
        anchor.click();
        return true;
      } catch {
        return false;
      }
    };

    const friendlyErrors = {
      name_required: 'Add your name.',
      email_invalid: 'That email address does not look valid.',
      subject_required: 'Add a subject.',
      message_too_short: 'Add a little more detail (at least 10 characters).',
      rejected: 'That message looked automated. Email radryc@sretoolhub.com instead.',
      too_fast: 'That message looked automated. Email radryc@sretoolhub.com instead.',
    };

    contactForm.addEventListener('submit', async (event) => {
      event.preventDefault();
      if (!contactForm.reportValidity()) return;

      const fd = new FormData(contactForm);
      const to = contactForm.dataset.contactEmail || 'radryc@sretoolhub.com';
      const name = String(fd.get('name') || '').trim();
      const email = String(fd.get('email') || '').trim();
      const subject = String(fd.get('subject') || 'Strata inquiry').trim();
      const message = String(fd.get('message') || '').trim();
      const website = String(fd.get('website') || '');
      const body = `From: ${name} <${email}>\n\n${message}`;

      if (submitButton) submitButton.disabled = true;
      setStatus('Sending your message…');

      try {
        const response = await fetch('/api/contact', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            name,
            email,
            subject,
            message,
            website,
            elapsedMs: Math.round(performance.now() - mountedAt),
          }),
        });
        const result = await response.json().catch(() => ({}));

        if (response.ok && result.ok) {
          contactForm.reset();
          setStatus(`Message sent. I will reply to ${email}.`);
          return;
        }
        if (response.status === 400 && friendlyErrors[result.error]) {
          setStatus(friendlyErrors[result.error]);
          return;
        }
        if (response.status === 429) {
          renderFallback(to, subject, body, 'Too many messages right now. ');
          return;
        }
        throw new Error(result.error || `HTTP ${response.status}`);
      } catch {
        // Static host without Functions, or a transient failure: hand off to mail.
        openMailClient(mailtoHref(to, subject, body));
        renderFallback(to, subject, body, 'Direct sending is unavailable. If your mail client did not open, ');
      } finally {
        if (submitButton) submitButton.disabled = false;
      }
    });
  }

  $$('[data-copy-email]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const addr = btn.dataset.copyEmail || '';
      if (!addr) return;
      const orig = btn.textContent;
      try {
        await navigator.clipboard.writeText(addr);
        btn.textContent = 'Copied!';
      } catch {
        btn.textContent = addr;
      }
      setTimeout(() => { btn.textContent = orig; }, 1600);
    });
  });
})();

// Keep horizontally scrollable tables keyboard-focusable for accessibility.
(function () {
  function markScrollableTables() {
    document.querySelectorAll(".table-wrap").forEach(function (el) {
      if (!el.hasAttribute("tabindex")) {
        el.setAttribute("tabindex", "0");
        el.setAttribute("role", "region");
        if (!el.getAttribute("aria-label")) el.setAttribute("aria-label", "Scrollable table");
      }
    });
  }
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", markScrollableTables, { once: true });
  } else {
    markScrollableTables();
  }
})();
