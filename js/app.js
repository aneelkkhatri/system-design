(() => {
  'use strict';

  const STORAGE_KEY = 'sys-shorts-progress-v1';
  const THEME_KEY = 'sys-shorts-color-scheme';

  const MODULES = window.SYS_SHORTS_MODULES || [];
  const SHORTS = window.SYS_SHORTS_DATA || [];
  const DIAGRAMS = window.SYS_SHORTS_DIAGRAMS || {};
  const LABS = window.SYS_SHORTS_LABS || {};

  // ---------- Persistent State ----------
  function loadProgress() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        return {
          mastered: Array.isArray(parsed.mastered) ? parsed.mastered : [],
          bookmarked: Array.isArray(parsed.bookmarked) ? parsed.bookmarked : [],
          answered: parsed.answered && typeof parsed.answered === 'object' ? parsed.answered : {},
          lastId: parsed.lastId || (SHORTS[0] && SHORTS[0].id) || null
        };
      }
    } catch (_) {}
    return { mastered: [], bookmarked: [], answered: {}, lastId: (SHORTS[0] && SHORTS[0].id) || null };
  }

  let progress = loadProgress();
  function saveProgress() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
    } catch (_) {}
  }

  const state = {
    view: 'shorts', // 'story' | 'shorts' | 'roadmap' | 'blitz'
    storyFrame: (function () {
      try { return localStorage.getItem('sys-shorts-story-frame') === 'portrait' ? 'portrait' : 'wide'; }
      catch (_) { return 'wide'; }
    })(),
    railFilter: 'all', // 'all' | 'labs' | 'bookmarked' | 'unmastered'
    roadmapFilter: 'all',
    roadmapQuery: '',
    currentId: progress.lastId || (SHORTS[0] && SHORTS[0].id),
    activeLabCleanup: null,
    storyScrollCleanup: null,
    blitz: {
      deck: [],
      index: 0,
      score: 0,
      answeredThisCard: false,
      pickedOption: null
    }
  };

  // ---------- DOM Elements ----------
  const els = {
    mainEl: document.getElementById('main-content'),
    announcer: document.getElementById('sr-announcer'),
    headerProgress: document.getElementById('header-progress-text'),
    topProgressFill: document.getElementById('top-progress-fill'),
    modeTabs: document.querySelectorAll('.mode-tab'),
    brandHome: document.getElementById('brand-home-btn'),
    views: {
      story: document.getElementById('view-story'),
      shorts: document.getElementById('view-shorts'),
      roadmap: document.getElementById('view-roadmap'),
      blitz: document.getElementById('view-blitz')
    },
    storyIndexBtn: document.getElementById('story-index-btn'),
    storyCounter: document.getElementById('story-counter'),
    storySubbarTitle: document.getElementById('story-subbar-title'),
    storyDots: document.getElementById('story-dots'),
    storyFrameBtn: document.getElementById('story-frame-btn'),
    storyCompactBtn: document.getElementById('story-compact-btn'),
    storyPrevBtn: document.getElementById('story-prev-btn'),
    storyNextBtn: document.getElementById('story-next-btn'),
    storyScrollFill: document.getElementById('story-scroll-fill'),
    storyBackdrop: document.getElementById('story-stage-backdrop'),
    storyBeatsHost: document.getElementById('story-beats-host'),
    openStoryFromShortsBtn: document.getElementById('open-story-from-shorts-btn'),
    railNav: document.getElementById('rail-nav'),
    railFilters: document.querySelectorAll('[data-filter]'),
    shortCounter: document.getElementById('short-counter'),
    shortModulePill: document.getElementById('short-module-pill'),
    shortFilterBadge: document.getElementById('short-filter-badge'),
    prevBtn: document.getElementById('prev-short-btn'),
    nextBtn: document.getElementById('next-short-btn'),
    shortHost: document.getElementById('short-card-host'),
    bookmarkBtn: document.getElementById('bookmark-short-btn'),
    masterBtn: document.getElementById('master-short-btn'),
    roadmapStats: document.getElementById('roadmap-stats'),
    roadmapSearch: document.getElementById('roadmap-search'),
    roadmapFilters: document.querySelectorAll('[data-rm-filter]'),
    roadmapGrid: document.getElementById('roadmap-modules-grid'),
    blitzScope: document.getElementById('blitz-scope'),
    blitzRestart: document.getElementById('blitz-restart-btn'),
    blitzStage: document.getElementById('blitz-stage'),
    searchDialog: document.getElementById('search-dialog'),
    helpDialog: document.getElementById('help-dialog'),
    openSearchBtn: document.getElementById('open-search-btn'),
    openHelpBtn: document.getElementById('open-help-btn'),
    quickJumpInput: document.getElementById('quick-jump-input'),
    quickJumpResults: document.getElementById('quick-jump-results'),
    resetProgressBtn: document.getElementById('reset-progress-btn'),
    themeToggleBtn: document.getElementById('theme-toggle-btn')
  };

  // ---------- Helpers ----------
  function announce(msg) {
    if (!els.announcer) return;
    els.announcer.textContent = '';
    requestAnimationFrame(() => { els.announcer.textContent = msg; });
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function isMastered(id) { return progress.mastered.includes(id); }
  function isBookmarked(id) { return progress.bookmarked.includes(id); }
  function getModule(modId) { return MODULES.find((m) => m.id === modId) || { id: modId, num: 1, title: modId }; }
  function getShortById(id) { return SHORTS.find((s) => s.id === id) || SHORTS[0]; }

  function getFilteredShorts(filterKey) {
    if (filterKey === 'labs') return SHORTS.filter((s) => Boolean(s.labId));
    if (filterKey === 'bookmarked') return SHORTS.filter((s) => isBookmarked(s.id));
    if (filterKey === 'unmastered') return SHORTS.filter((s) => !isMastered(s.id));
    return SHORTS;
  }

  function cleanupActiveLab() {
    if (typeof state.activeLabCleanup === 'function') {
      try { state.activeLabCleanup(); } catch (_) {}
      state.activeLabCleanup = null;
    }
  }

  function cleanupStoryScroll() {
    if (typeof state.storyScrollCleanup === 'function') {
      try { state.storyScrollCleanup(); } catch (_) {}
      state.storyScrollCleanup = null;
    }
  }

  // ---------- Theme Toggle (Modern Web Guidance two-state override) ----------
  const colorMeta = document.querySelector('meta[name="color-scheme"]');
  function getSystemScheme() {
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  function getRenderedScheme() {
    const content = colorMeta ? colorMeta.content : 'light dark';
    if (content === 'dark' || content === 'light') return content;
    return getSystemScheme();
  }
  function applyTheme(stored) {
    if (!colorMeta) return;
    colorMeta.content = stored === 'light' || stored === 'dark' ? stored : 'light dark';
  }
  if (els.themeToggleBtn) {
    els.themeToggleBtn.addEventListener('click', () => {
      const current = getRenderedScheme();
      const target = current === 'dark' ? 'light' : 'dark';
      const system = getSystemScheme();
      try {
        if (target === system) {
          localStorage.removeItem(THEME_KEY);
          applyTheme(null);
        } else {
          localStorage.setItem(THEME_KEY, target);
          applyTheme(target);
        }
      } catch (_) {
        applyTheme(target);
      }
      announce(`Switched to ${target} theme`);
    });
  }
  window.addEventListener('storage', (e) => {
    if (e.key === THEME_KEY) applyTheme(e.newValue);
  });

  // ---------- Native Dialog Light-Dismiss Fallback (for Safari) ----------
  function setupDialog(dialog) {
    if (!dialog) return;
    dialog.querySelectorAll('[data-close-dialog]').forEach((btn) => {
      btn.addEventListener('click', () => dialog.close());
    });
    if (!('closedBy' in HTMLDialogElement.prototype)) {
      dialog.addEventListener('click', (event) => {
        if (event.target !== dialog) return;
        const rect = dialog.getBoundingClientRect();
        const inside =
          rect.top <= event.clientY &&
          event.clientY <= rect.top + rect.height &&
          rect.left <= event.clientX &&
          event.clientX <= rect.left + rect.width;
        if (!inside) dialog.close();
      });
    }
  }
  setupDialog(els.searchDialog);
  setupDialog(els.helpDialog);

  // ---------- Header Progress ----------
  function updateHeaderProgress() {
    const total = SHORTS.length;
    const done = progress.mastered.length;
    if (els.headerProgress) els.headerProgress.textContent = `${done}/${total}`;
    if (els.topProgressFill) {
      const pct = total ? Math.round((done / total) * 100) : 0;
      els.topProgressFill.style.width = `${pct}%`;
    }
  }

  // ---------- View Switching ----------
  function setView(nextView) {
    state.view = nextView;
    if (els.mainEl) els.mainEl.classList.toggle('is-story-mode', nextView === 'story');
    Object.entries(els.views).forEach(([k, el]) => {
      if (el) el.hidden = k !== nextView;
    });
    els.modeTabs.forEach((tab) => {
      tab.setAttribute('aria-pressed', String(tab.dataset.view === nextView));
    });

    if (nextView === 'story') {
      document.title = `${getShortById(state.currentId)?.title || 'Story'} | SysShorts`;
      renderStory();
    } else if (nextView === 'shorts') {
      cleanupStoryScroll();
      document.title = `${getShortById(state.currentId)?.title || 'Shorts'} | SysShorts`;
      renderRail();
      renderCurrentShort();
    } else if (nextView === 'roadmap') {
      cleanupActiveLab();
      cleanupStoryScroll();
      document.title = 'Index | SysShorts';
      renderRoadmap();
    } else if (nextView === 'blitz') {
      cleanupActiveLab();
      cleanupStoryScroll();
      document.title = 'Trade-Off Drill | SysShorts';
      if (!state.blitz.deck.length) startBlitz();
      else renderBlitz();
    }
    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  els.modeTabs.forEach((tab) => {
    tab.addEventListener('click', () => setView(tab.dataset.view));
  });
  if (els.brandHome) {
    els.brandHome.addEventListener('click', () => setView('roadmap'));
  }

  // ---------- Shorts Rail ----------
  function renderRail() {
    if (!els.railNav) return;
    const filtered = getFilteredShorts(state.railFilter);
    const allowedIds = new Set(filtered.map((s) => s.id));

    let html = '';
    MODULES.forEach((mod) => {
      const modShorts = SHORTS.filter((s) => s.module === mod.id && allowedIds.has(s.id));
      if (!modShorts.length) return;
      const doneInMod = modShorts.filter((s) => isMastered(s.id)).length;
      html += `
        <div class="rail-module-group">
          <div class="rail-module-heading">
            <span>${mod.num}. ${escapeHtml(mod.shortTitle || mod.title)}</span>
            <span>${doneInMod}/${modShorts.length}</span>
          </div>
          <ul class="rail-list" role="list">
            ${modShorts.map((s) => {
              const active = s.id === state.currentId;
              return `
                <li>
                  <button type="button" class="rail-item-btn" data-jump-id="${s.id}" ${active ? 'aria-current="true"' : ''}>
                    <span class="rail-num">${String(s.num).padStart(2, '0')}</span>
                    <span class="rail-item-title">${escapeHtml(s.title)}</span>
                    <span class="rail-badges">
                      ${s.labId ? '<span class="dot-lab" title="Interactive Lab"></span>' : ''}
                      ${isBookmarked(s.id) ? '<span class="dot-saved" title="Saved">★</span>' : ''}
                      ${isMastered(s.id) ? '<span class="dot-master" title="Mastered">✓</span>' : ''}
                    </span>
                  </button>
                </li>
              `;
            }).join('')}
          </ul>
        </div>
      `;
    });

    if (!html) {
      html = `<div class="empty-state" style="padding:20px;font-size:13px;">No shorts match this filter yet.</div>`;
    }

    els.railNav.innerHTML = html;
    els.railNav.querySelectorAll('[data-jump-id]').forEach((btn) => {
      btn.addEventListener('click', () => openShort(btn.dataset.jumpId));
    });

    const activeEl = els.railNav.querySelector('[aria-current="true"]');
    if (activeEl) {
      activeEl.scrollIntoView({ block: 'nearest', behavior: 'auto' });
    }
  }

  els.railFilters.forEach((btn) => {
    btn.addEventListener('click', () => {
      state.railFilter = btn.dataset.filter;
      els.railFilters.forEach((b) => b.classList.toggle('is-active', b === btn));
      const list = getFilteredShorts(state.railFilter);
      if (list.length && !list.some((s) => s.id === state.currentId)) {
        state.currentId = list[0].id;
      }
      renderRail();
      renderCurrentShort();
    });
  });

  // ---------- Render Active Short ----------
  function openShort(id, switchToView = null) {
    state.currentId = id;
    progress.lastId = id;
    saveProgress();
    try { history.replaceState(null, '', `#${id}`); } catch (_) {}
    if (switchToView === true) switchToView = state.view === 'story' ? 'story' : 'shorts';
    if (switchToView && state.view !== switchToView) {
      setView(switchToView);
      window.scrollTo({ top: 0, behavior: 'auto' });
      return;
    }
    if (state.view === 'story') {
      renderStory();
    } else {
      renderRail();
      renderCurrentShort();
    }
    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  function stepShort(delta) {
    const list = state.view === 'story' ? SHORTS : getFilteredShorts(state.railFilter);
    if (!list.length) return;
    let idx = list.findIndex((s) => s.id === state.currentId);
    if (idx === -1) idx = 0;
    const nextIdx = Math.max(0, Math.min(list.length - 1, idx + delta));
    if (nextIdx !== idx) {
      openShort(list[nextIdx].id);
      announce(`Short ${nextIdx + 1} of ${list.length}: ${list[nextIdx].title}`);
    }
  }

  // ---------- Story View (Scroll-Expanding 6 Beats) ----------
  function applyStoryFrame() {
    const isPortrait = state.storyFrame === 'portrait';
    if (els.storyBackdrop) els.storyBackdrop.classList.toggle('is-portrait', isPortrait);
    if (els.storyFrameBtn) {
      els.storyFrameBtn.setAttribute('aria-pressed', String(isPortrait));
      els.storyFrameBtn.textContent = isPortrait ? 'Wide' : '9:16';
    }
  }

  function renderStory() {
    cleanupActiveLab();
    cleanupStoryScroll();
    if (!els.storyBeatsHost || !SHORTS.length) return;

    let idx = SHORTS.findIndex((s) => s.id === state.currentId);
    if (idx === -1) {
      idx = 0;
      state.currentId = SHORTS[0].id;
    }
    const short = SHORTS[idx];
    const nextShort = idx + 1 < SHORTS.length ? SHORTS[idx + 1] : null;
    const mod = getModule(short.module);
    const mastered = isMastered(short.id);
    const bookmarked = isBookmarked(short.id);
    const prevAnswer = progress.answered[short.id];
    const hasLab = Boolean(short.labId && LABS[short.labId]);
    const letters = ['A', 'B', 'C'];

    document.title = `${short.title} — Story | SysShorts`;
    if (els.storyCounter) els.storyCounter.textContent = `${String(idx + 1).padStart(2, '0')} / ${String(SHORTS.length).padStart(2, '0')}`;
    if (els.storySubbarTitle) els.storySubbarTitle.textContent = short.title;
    if (els.storyPrevBtn) els.storyPrevBtn.disabled = idx <= 0;
    if (els.storyNextBtn) els.storyNextBtn.disabled = idx >= SHORTS.length - 1;
    applyStoryFrame();

    const beatMeta = [
      { id: 'story-beat-1', label: 'Hook & Thesis' },
      { id: 'story-beat-2', label: 'Core Mental Model' },
      { id: 'story-beat-3', label: hasLab ? 'Interactive Lab' : 'Architecture Diagram' },
      { id: 'story-beat-4', label: 'Trade-Offs' },
      { id: 'story-beat-5', label: 'Production Playbook' },
      { id: 'story-beat-6', label: 'Active Recall' }
    ];

    if (els.storyDots) {
      els.storyDots.innerHTML = beatMeta.map((bm, bi) => `
        <button type="button" class="story-dot-btn" data-beat-target="${bm.id}" aria-label="Jump to beat ${bi + 1}: ${bm.label}" ${bi === 0 ? 'aria-current="step"' : ''}></button>
      `).join('');
      els.storyDots.querySelectorAll('[data-beat-target]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const target = document.getElementById(btn.dataset.beatTarget);
          if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        });
      });
    }

    els.storyBeatsHost.innerHTML = `
      <!-- BEAT 1: HERO / HOOK (DARK) -->
      <section id="story-beat-1" class="story-band story-band-dark" data-story-beat="0">
        <div class="story-band-inner">
          <div class="story-kicker">SHORT ${String(short.num).padStart(2, '0')} · 0${mod.num} ${escapeHtml(mod.shortTitle)} · ${escapeHtml(short.level)} · ${escapeHtml(short.readTime || '90s')}</div>
          <h1 class="story-hero-title">${escapeHtml(short.title)}</h1>
          <p class="story-lead"><span class="story-lead-accent">${escapeHtml(short.tldr)}</span></p>
          <div class="story-hook-card">
            <span class="hook-lead">Failure Mode</span>${escapeHtml(short.hook)}
          </div>
        </div>
        <div class="story-band-foot">
          <span>Scroll to expand ↓</span>
          <span>01 / 06</span>
        </div>
      </section>

      <!-- BEAT 2: CORE MECHANICS (CREAM) -->
      <section id="story-beat-2" class="story-band story-band-light" data-story-beat="1">
        <div class="story-band-inner">
          <div class="story-kicker">01 · CORE MENTAL MODEL</div>
          <h2 class="story-band-title">How It Works</h2>
          <ol class="beats-list">
            ${short.beats.map((b, i) => `
              <li class="beat-item">
                <span class="beat-num" aria-hidden="true">0${i + 1}</span>
                <div><strong>${escapeHtml(b.head)}.</strong> ${escapeHtml(b.body)}</div>
              </li>
            `).join('')}
          </ol>
        </div>
        <div class="story-band-foot">
          <span>Core Mental Model</span>
          <span>02 / 06</span>
        </div>
      </section>

      <!-- BEAT 3: LIVE LAB OR ARCHITECTURE DIAGRAM (DARK) -->
      <section id="story-beat-3" class="story-band story-band-dark" data-story-beat="2">
        <div class="story-band-inner">
          <div class="story-kicker">02 · ${hasLab ? 'INTERACTIVE LAB' : 'ARCHITECTURE DIAGRAM'}</div>
          <h2 class="story-band-title">${hasLab ? 'Try It Live' : escapeHtml(short.visualLabel || 'System Topology')}</h2>
          <p class="story-lead" style="font-size:15px;">
            ${hasLab ? 'Manipulate the controls below to build intuition faster than reading theory.' : 'Trace how requests, state, and failure domains move through the system.'}
          </p>
          <div class="story-lab-panel">
            <div class="story-lab-panel-head">
              <span>${hasLab ? 'Interactive Simulator' : 'Figure ' + String(short.num).padStart(2, '0')}</span>
              <span>${escapeHtml(short.visualLabel || mod.shortTitle)}</span>
            </div>
            <div id="story-visual-mount"></div>
          </div>
        </div>
        <div class="story-band-foot">
          <span>${escapeHtml(short.visualLabel || mod.shortTitle)}</span>
          <span>03 / 06</span>
        </div>
      </section>

      <!-- BEAT 4: TRADE-OFFS USE VS AVOID (CREAM) -->
      <section id="story-beat-4" class="story-band story-band-light" data-story-beat="3">
        <div class="story-band-inner">
          <div class="story-kicker">03 · ARCHITECTURAL TRADE-OFFS</div>
          <h2 class="story-band-title">When to Reach for It</h2>
          <div class="story-contrast-grid">
            <div class="story-contrast-card is-use">
              <h3>✓ Use When</h3>
              <p>${escapeHtml(short.tradeoffs.use)}</p>
            </div>
            <div class="story-contrast-card is-avoid">
              <h3>✕ Avoid When</h3>
              <p>${escapeHtml(short.tradeoffs.avoid)}</p>
            </div>
          </div>
        </div>
        <div class="story-band-foot">
          <span>Trade-Off Specification</span>
          <span>04 / 06</span>
        </div>
      </section>

      <!-- BEAT 5: FAILURE MODE & STAFF-LEVEL NUANCE (DARK) -->
      <section id="story-beat-5" class="story-band story-band-dark" data-story-beat="4">
        <div class="story-band-inner">
          <div class="story-kicker">04 · PRODUCTION PLAYBOOK</div>
          <h2 class="story-band-title">How It Breaks &amp; Staff Nuance</h2>
          <div class="story-playbook-stack">
            <div class="story-playbook-card is-trap">
              <h3>✕ Primary Failure Mode</h3>
              <p>${escapeHtml(short.tradeoffs.breaks)}</p>
            </div>
            <div class="story-playbook-card is-nuance">
              <h3>✓ Staff-Level Nuance</h3>
              <div class="deep-dive-content">${short.deepDive}</div>
            </div>
          </div>
          ${short.tools && short.tools.length ? `
            <div class="tools-line">
              <span class="tools-line-label">In Production:</span>
              ${short.tools.map((t) => `<span class="tool-item">${escapeHtml(t)}</span>`).join('')}
            </div>
          ` : ''}
        </div>
        <div class="story-band-foot">
          <span>Production Playbook</span>
          <span>05 / 06</span>
        </div>
      </section>

      <!-- BEAT 6: ACTIVE RECALL & NEXT CTA (DARK) -->
      <section id="story-beat-6" class="story-band story-band-dark" data-story-beat="5" style="background:#14161a;">
        <div class="story-band-inner">
          <div class="story-kicker">05 · ACTIVE RECALL CHECK</div>
          <h2 class="story-band-title">Verify Your Intuition</h2>
          <div class="story-quiz-card">
            <div class="quiz-header">
              <span class="story-quiz-badge ${mastered ? 'is-done' : ''}" id="story-quiz-badge">${mastered ? 'Mastered ✓' : '1-Tap Verify'}</span>
              <div style="display:inline-flex;gap:8px;align-items:center;">
                ${prevAnswer !== undefined ? `<button type="button" class="filter-link" id="story-retry-quiz-btn">Reset</button>` : ''}
                <button type="button" class="story-tool-btn" id="story-save-btn" aria-pressed="${bookmarked}">${bookmarked ? 'Saved ★' : 'Save'}</button>
              </div>
            </div>
            <p class="quiz-prompt">${escapeHtml(short.quiz.q)}</p>
            <div class="quiz-options">
              ${short.quiz.options.map((opt, oi) => {
                let cls = 'quiz-opt-btn';
                if (prevAnswer !== undefined) {
                  if (oi === short.quiz.answer) cls += ' is-correct';
                  else if (oi === prevAnswer) cls += ' is-wrong';
                }
                return `
                  <button type="button" class="${cls}" data-story-opt="${oi}" ${prevAnswer !== undefined ? 'disabled' : ''}>
                    <span class="quiz-opt-key">${letters[oi] || oi + 1}.</span>
                    <span>${escapeHtml(opt)}</span>
                  </button>
                `;
              }).join('')}
            </div>
            <div id="story-quiz-feedback-slot">
              ${prevAnswer !== undefined ? renderQuizFeedbackHtml(short.quiz, prevAnswer) : ''}
            </div>
          </div>

          <button type="button" class="story-next-cta" id="story-next-cta">
            <span>${nextShort ? `Next: ${String(nextShort.num).padStart(2, '0')} · ${escapeHtml(nextShort.title)}` : 'Course Complete · Open Full Index'}</span>
            <span class="mono">→</span>
          </button>
        </div>
        <div class="story-band-foot">
          <span>Active Recall</span>
          <span>06 / 06</span>
        </div>
      </section>
    `;

    // Mount Lab or Diagram into Beat 3
    const mount = document.getElementById('story-visual-mount');
    if (mount) {
      if (hasLab) {
        const cleanup = LABS[short.labId](mount);
        if (typeof cleanup === 'function') state.activeLabCleanup = cleanup;
      } else if (DIAGRAMS[short.id]) {
        mount.innerHTML = DIAGRAMS[short.id]();
      } else if (DIAGRAMS._default) {
        mount.innerHTML = DIAGRAMS._default(short);
      }
    }

    // Quiz bindings in Beat 6
    els.storyBeatsHost.querySelectorAll('[data-story-opt]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const picked = Number(btn.dataset.storyOpt);
        progress.answered[short.id] = picked;
        const ok = picked === short.quiz.answer;
        if (ok && !isMastered(short.id)) {
          progress.mastered.push(short.id);
          updateHeaderProgress();
        }
        saveProgress();

        els.storyBeatsHost.querySelectorAll('[data-story-opt]').forEach((ob) => {
          const oi = Number(ob.dataset.storyOpt);
          ob.disabled = true;
          if (oi === short.quiz.answer) ob.classList.add('is-correct');
          else if (oi === picked) ob.classList.add('is-wrong');
        });
        const slot = document.getElementById('story-quiz-feedback-slot');
        if (slot) slot.innerHTML = renderQuizFeedbackHtml(short.quiz, picked);
        const badge = document.getElementById('story-quiz-badge');
        if (badge && ok) {
          badge.classList.add('is-done');
          badge.textContent = 'Mastered ✓';
        }
        announce(ok ? 'Correct! Short marked as mastered.' : 'Review the explanation below.');
      });
    });

    const retryStoryBtn = document.getElementById('story-retry-quiz-btn');
    if (retryStoryBtn) {
      retryStoryBtn.addEventListener('click', () => {
        delete progress.answered[short.id];
        saveProgress();
        renderStory();
        const b6 = document.getElementById('story-beat-6');
        if (b6) b6.scrollIntoView({ behavior: 'auto', block: 'start' });
      });
    }

    const storySaveBtn = document.getElementById('story-save-btn');
    if (storySaveBtn) {
      storySaveBtn.addEventListener('click', () => {
        toggleBookmark(short.id);
        const b = isBookmarked(short.id);
        storySaveBtn.setAttribute('aria-pressed', String(b));
        storySaveBtn.textContent = b ? 'Saved ★' : 'Save';
      });
    }

    const nextCta = document.getElementById('story-next-cta');
    if (nextCta) {
      nextCta.addEventListener('click', () => {
        if (nextShort) openShort(nextShort.id, 'story');
        else setView('roadmap');
      });
    }

    // Sync scroll progress bar & 6-dot active beat indicator
    const bands = Array.from(els.storyBeatsHost.querySelectorAll('[data-story-beat]'));
    const dotBtns = els.storyDots ? Array.from(els.storyDots.querySelectorAll('.story-dot-btn')) : [];

    function onStoryScroll() {
      const docH = document.documentElement.scrollHeight - window.innerHeight;
      const pct = docH > 0 ? Math.max(0, Math.min(100, (window.scrollY / docH) * 100)) : 0;
      if (els.storyScrollFill) els.storyScrollFill.style.width = `${pct.toFixed(1)}%`;

      const anchor = window.innerHeight * 0.38;
      let activeBeat = 0;
      for (let i = 0; i < bands.length; i++) {
        if (bands[i].getBoundingClientRect().top <= anchor) activeBeat = i;
      }
      dotBtns.forEach((d, di) => {
        if (di === activeBeat) d.setAttribute('aria-current', 'step');
        else d.removeAttribute('aria-current');
      });
    }
    window.addEventListener('scroll', onStoryScroll, { passive: true });
    onStoryScroll();
    state.storyScrollCleanup = () => window.removeEventListener('scroll', onStoryScroll);
  }

  function renderCurrentShort() {
    cleanupActiveLab();
    const list = getFilteredShorts(state.railFilter);
    if (!list.length) {
      els.shortCounter.textContent = '0 / 0';
      els.shortFilterBadge.hidden = false;
      els.shortFilterBadge.textContent = `Filter: ${state.railFilter}`;
      els.prevBtn.disabled = true;
      els.nextBtn.disabled = true;
      els.shortHost.innerHTML = `
        <div class="empty-state">
          <h3>No shorts in "${escapeHtml(state.railFilter)}"</h3>
          <p>Switch back to <strong>All</strong> to keep learning.</p>
          <button type="button" class="nav-text-btn nav-text-primary" id="clear-rail-filter-btn">Show All Shorts</button>
        </div>
      `;
      const clearBtn = document.getElementById('clear-rail-filter-btn');
      if (clearBtn) {
        clearBtn.addEventListener('click', () => {
          state.railFilter = 'all';
          els.railFilters.forEach((b) => b.classList.toggle('is-active', b.dataset.filter === 'all'));
          renderRail();
          renderCurrentShort();
        });
      }
      return;
    }

    let idx = list.findIndex((s) => s.id === state.currentId);
    if (idx === -1) {
      idx = 0;
      state.currentId = list[0].id;
    }
    const short = list[idx];
    const mod = getModule(short.module);
    const mastered = isMastered(short.id);
    const bookmarked = isBookmarked(short.id);
    const prevAnswer = progress.answered[short.id];

    document.title = `${short.title} | SysShorts`;
    els.shortCounter.textContent = `${String(idx + 1).padStart(2, '0')} / ${String(list.length).padStart(2, '0')}`;
    els.shortModulePill.textContent = `0${mod.num} · ${mod.shortTitle || mod.title}`;
    if (state.railFilter !== 'all') {
      els.shortFilterBadge.hidden = false;
      els.shortFilterBadge.textContent = `[${state.railFilter}]`;
    } else {
      els.shortFilterBadge.hidden = true;
    }

    els.prevBtn.disabled = idx <= 0;
    els.nextBtn.disabled = idx >= list.length - 1;

    // Update bottom action buttons
    els.bookmarkBtn.setAttribute('aria-pressed', String(bookmarked));
    els.bookmarkBtn.querySelector('span').textContent = bookmarked ? 'Saved ★' : 'Save';
    els.masterBtn.setAttribute('aria-pressed', String(mastered));
    els.masterBtn.querySelector('span').textContent = mastered ? 'Mastered ✓' : 'Mark Mastered';

    const hasLab = Boolean(short.labId && LABS[short.labId]);
    const letters = ['A', 'B', 'C'];

    els.shortHost.innerHTML = `
      <article class="short-article" aria-labelledby="short-heading">
        <header class="article-head">
          <div class="article-kicker">
            <span>NO. ${String(short.num).padStart(2, '0')}</span>
            <span>·</span>
            <span>${escapeHtml(short.level)}</span>
            <span>·</span>
            <span>${escapeHtml(short.readTime || '90s')}</span>
            ${hasLab ? '<span>·</span><span class="kicker-accent">Interactive Lab</span>' : ''}
            ${mastered ? '<span>·</span><span class="kicker-ok">Mastered ✓</span>' : ''}
          </div>
          <h1 id="short-heading" class="short-title" tabindex="-1">${escapeHtml(short.title)}</h1>
          <p class="short-tldr">${escapeHtml(short.tldr)}</p>
        </header>

        <blockquote class="hook-callout">
          <span class="hook-lead">Failure Mode</span>${escapeHtml(short.hook)}
        </blockquote>

        <section class="visual-stage" aria-label="${hasLab ? 'Interactive simulator' : 'Architecture figure'}">
          <div class="visual-stage-header">
            <span class="visual-fig-tag">FIG. ${String(short.num).padStart(2, '0')} — ${escapeHtml(short.visualLabel || mod.shortTitle)}</span>
            <span>${hasLab ? 'Interactive Simulator' : 'Diagram'}</span>
          </div>
          <div id="visual-stage-mount"></div>
        </section>

        <section>
          <h2 class="section-kicker">Mechanics</h2>
          <ol class="beats-list">
            ${short.beats.map((b, i) => `
              <li class="beat-item">
                <span class="beat-num" aria-hidden="true">0${i + 1}</span>
                <div><strong>${escapeHtml(b.head)}.</strong> ${escapeHtml(b.body)}</div>
              </li>
            `).join('')}
          </ol>
        </section>

        <section>
          <h2 class="section-kicker">Trade-Off Specification</h2>
          <div class="tradeoff-grid">
            <div class="tradeoff-col tradeoff-use">
              <h4><span class="tf-dot" aria-hidden="true"></span>Use When</h4>
              <p>${escapeHtml(short.tradeoffs.use)}</p>
            </div>
            <div class="tradeoff-col tradeoff-avoid">
              <h4><span class="tf-dot" aria-hidden="true"></span>Avoid When</h4>
              <p>${escapeHtml(short.tradeoffs.avoid)}</p>
            </div>
            <div class="tradeoff-col tradeoff-break">
              <h4><span class="tf-dot" aria-hidden="true"></span>How It Breaks</h4>
              <p>${escapeHtml(short.tradeoffs.breaks)}</p>
            </div>
          </div>
        </section>

        ${short.tools && short.tools.length ? `
          <div class="tools-line">
            <span class="tools-line-label">In Production:</span>
            ${short.tools.map((t) => `<span class="tool-item">${escapeHtml(t)}</span>`).join('')}
          </div>
        ` : ''}

        <details class="deep-dive">
          <summary>Staff-Level Nuance &amp; Numbers</summary>
          <div class="deep-dive-content">${short.deepDive}</div>
        </details>

        <section class="quiz-section" aria-label="Active recall sanity check">
          <div class="quiz-header">
            <h2 class="section-kicker" style="margin:0;">Check Your Intuition</h2>
            ${prevAnswer !== undefined ? `<button type="button" class="filter-link" id="retry-quiz-btn">Reset</button>` : ''}
          </div>
          <p class="quiz-prompt">${escapeHtml(short.quiz.q)}</p>
          <div class="quiz-options" id="quiz-options">
            ${short.quiz.options.map((opt, oi) => {
              let cls = 'quiz-opt-btn';
              if (prevAnswer !== undefined) {
                if (oi === short.quiz.answer) cls += ' is-correct';
                else if (oi === prevAnswer) cls += ' is-wrong';
              }
              return `
                <button type="button" class="${cls}" data-opt-index="${oi}" ${prevAnswer !== undefined ? 'disabled' : ''}>
                  <span class="quiz-opt-key">${letters[oi] || oi + 1}.</span>
                  <span>${escapeHtml(opt)}</span>
                </button>
              `;
            }).join('')}
          </div>
          <div id="quiz-feedback-slot">
            ${prevAnswer !== undefined ? renderQuizFeedbackHtml(short.quiz, prevAnswer) : ''}
          </div>
        </section>
      </article>
    `;

    // Mount Interactive Lab OR SVG Diagram
    const mount = document.getElementById('visual-stage-mount');
    if (mount) {
      if (hasLab) {
        const cleanup = LABS[short.labId](mount);
        if (typeof cleanup === 'function') state.activeLabCleanup = cleanup;
      } else if (DIAGRAMS[short.id]) {
        mount.innerHTML = DIAGRAMS[short.id]();
      } else if (DIAGRAMS._default) {
        mount.innerHTML = DIAGRAMS._default(short);
      }
    }

    // Bind Quiz Buttons
    const quizBtns = els.shortHost.querySelectorAll('[data-opt-index]');
    quizBtns.forEach((btn) => {
      btn.addEventListener('click', () => handleShortQuizPick(short, Number(btn.dataset.optIndex)));
    });
    const retryBtn = document.getElementById('retry-quiz-btn');
    if (retryBtn) {
      retryBtn.addEventListener('click', () => {
        delete progress.answered[short.id];
        saveProgress();
        renderCurrentShort();
      });
    }
  }

  function renderQuizFeedbackHtml(quiz, picked) {
    const ok = picked === quiz.answer;
    return `
      <div class="quiz-feedback ${ok ? 'is-ok' : 'is-err'}">
        <strong>${ok ? 'Correct —' : 'Not quite —'}</strong>
        <span>${escapeHtml(quiz.explain)}</span>
      </div>
    `;
  }

  function handleShortQuizPick(short, pickedIdx) {
    progress.answered[short.id] = pickedIdx;
    const ok = pickedIdx === short.quiz.answer;
    if (ok && !isMastered(short.id)) {
      progress.mastered.push(short.id);
      updateHeaderProgress();
      renderRail();
    }
    saveProgress();

    const opts = els.shortHost.querySelectorAll('[data-opt-index]');
    opts.forEach((btn) => {
      const i = Number(btn.dataset.optIndex);
      btn.disabled = true;
      if (i === short.quiz.answer) btn.classList.add('is-correct');
      else if (i === pickedIdx) btn.classList.add('is-wrong');
    });

    const slot = document.getElementById('quiz-feedback-slot');
    if (slot) slot.innerHTML = renderQuizFeedbackHtml(short.quiz, pickedIdx);

    if (ok) {
      els.masterBtn.setAttribute('aria-pressed', 'true');
      els.masterBtn.querySelector('span').textContent = 'Mastered';
      announce('Correct! Short marked as mastered.');
    } else {
      announce('Incorrect. Review the explanation below.');
    }
  }

  // ---------- Bookmark & Master Toggles ----------
  function toggleBookmark(id) {
    const idx = progress.bookmarked.indexOf(id);
    if (idx >= 0) {
      progress.bookmarked.splice(idx, 1);
      announce('Removed from saved shorts');
    } else {
      progress.bookmarked.push(id);
      announce('Saved short for review');
    }
    saveProgress();
    renderRail();
    if (state.view === 'shorts') {
      const b = isBookmarked(id);
      els.bookmarkBtn.setAttribute('aria-pressed', String(b));
      els.bookmarkBtn.querySelector('span').textContent = b ? 'Saved' : 'Save';
    }
  }

  function toggleMastered(id) {
    const idx = progress.mastered.indexOf(id);
    if (idx >= 0) {
      progress.mastered.splice(idx, 1);
      announce('Unmarked mastered');
    } else {
      progress.mastered.push(id);
      announce('Marked mastered');
    }
    saveProgress();
    updateHeaderProgress();
    renderRail();
    if (state.view === 'shorts') {
      const m = isMastered(id);
      els.masterBtn.setAttribute('aria-pressed', String(m));
      els.masterBtn.querySelector('span').textContent = m ? 'Mastered' : 'Mark Mastered';
    }
  }

  els.prevBtn.addEventListener('click', () => stepShort(-1));
  els.nextBtn.addEventListener('click', () => stepShort(1));
  els.bookmarkBtn.addEventListener('click', () => toggleBookmark(state.currentId));
  els.masterBtn.addEventListener('click', () => toggleMastered(state.currentId));

  // Story toolbar bindings
  if (els.openStoryFromShortsBtn) {
    els.openStoryFromShortsBtn.addEventListener('click', () => setView('story'));
  }
  if (els.storyCompactBtn) {
    els.storyCompactBtn.addEventListener('click', () => setView('shorts'));
  }
  if (els.storyIndexBtn) {
    els.storyIndexBtn.addEventListener('click', openSearchModal);
  }
  if (els.storyPrevBtn) els.storyPrevBtn.addEventListener('click', () => stepShort(-1));
  if (els.storyNextBtn) els.storyNextBtn.addEventListener('click', () => stepShort(1));
  if (els.storyFrameBtn) {
    els.storyFrameBtn.addEventListener('click', () => {
      state.storyFrame = state.storyFrame === 'portrait' ? 'wide' : 'portrait';
      try { localStorage.setItem('sys-shorts-story-frame', state.storyFrame); } catch (_) {}
      applyStoryFrame();
      announce(`Story layout set to ${state.storyFrame === 'portrait' ? '9:16 portrait' : 'wide'}`);
    });
  }

  // ---------- Roadmap View ----------
  function renderRoadmap() {
    if (!els.roadmapGrid) return;
    const total = SHORTS.length;
    const masteredCount = progress.mastered.length;
    const quizCorrect = SHORTS.filter((s) => progress.answered[s.id] === s.quiz.answer).length;
    const pct = total ? Math.round((masteredCount / total) * 100) : 0;

    if (els.roadmapStats) {
      els.roadmapStats.innerHTML = `
        <div class="stat-card"><span class="stat-val">${pct}%</span><span class="stat-lbl">Mastered</span></div>
        <div class="stat-card"><span class="stat-val">${quizCorrect}/${total}</span><span class="stat-lbl">Quizzes Passed</span></div>
        <div class="stat-card"><span class="stat-val">${progress.bookmarked.length}</span><span class="stat-lbl">Saved</span></div>
      `;
    }

    const q = state.roadmapQuery.trim().toLowerCase();
    const baseList = getFilteredShorts(state.roadmapFilter);
    const matching = q
      ? baseList.filter((s) =>
          `${s.title} ${s.tldr} ${s.hook} ${(s.tools || []).join(' ')} ${s.beats.map((b) => b.head + ' ' + b.body).join(' ')}`
            .toLowerCase()
            .includes(q)
        )
      : baseList;
    const matchSet = new Set(matching.map((s) => s.id));

    let html = '';
    MODULES.forEach((mod) => {
      const allInMod = SHORTS.filter((s) => s.module === mod.id);
      const visInMod = allInMod.filter((s) => matchSet.has(s.id));
      if (!visInMod.length) return;
      const doneInMod = allInMod.filter((s) => isMastered(s.id)).length;

      html += `
        <section class="module-section">
          <div class="module-sec-head">
            <h2 class="module-sec-title">
              <span class="module-index">0${mod.num}</span>
              <span>${escapeHtml(mod.title)}</span>
            </h2>
            <span class="module-progress-label">${doneInMod} / ${allInMod.length} mastered</span>
          </div>
          <div class="module-cards-grid">
            ${visInMod.map((s) => {
              const m = isMastered(s.id);
              const b = isBookmarked(s.id);
              return `
                <button type="button" class="rm-card ${m ? 'is-mastered' : ''}" data-open-short="${s.id}">
                  <span class="rm-num">${String(s.num).padStart(2, '0')}</span>
                  <span class="rm-card-body">
                    <span class="rm-card-title">${escapeHtml(s.title)}</span>
                    <span class="rm-card-tldr">${escapeHtml(s.tldr)}</span>
                  </span>
                  <span class="rm-card-meta">
                    ${s.labId ? '<span class="rm-lab-tag">LAB</span>' : ''}
                    ${b ? '<span class="dot-saved" aria-label="Saved">★</span>' : ''}
                    ${m ? '<span class="dot-master" aria-label="Mastered">✓</span>' : ''}
                  </span>
                </button>
              `;
            }).join('')}
          </div>
        </section>
      `;
    });

    els.roadmapGrid.innerHTML = html || `<div class="empty-state">No topics match "${escapeHtml(state.roadmapQuery)}".</div>`;
    els.roadmapGrid.querySelectorAll('[data-open-short]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.railFilter = 'all';
        els.railFilters.forEach((b) => b.classList.toggle('is-active', b.dataset.filter === 'all'));
        openShort(btn.dataset.openShort, true);
      });
    });
  }

  if (els.roadmapSearch) {
    els.roadmapSearch.addEventListener('input', (e) => {
      state.roadmapQuery = e.target.value;
      renderRoadmap();
    });
  }
  els.roadmapFilters.forEach((btn) => {
    btn.addEventListener('click', () => {
      state.roadmapFilter = btn.dataset.rmFilter;
      els.roadmapFilters.forEach((b) => b.classList.toggle('is-active', b === btn));
      renderRoadmap();
    });
  });

  // ---------- Blitz Quiz View ----------
  function shuffle(arr) {
    const copy = arr.slice();
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  function startBlitz() {
    const scope = els.blitzScope ? els.blitzScope.value : 'all';
    let pool = SHORTS;
    if (scope === 'unmastered') pool = SHORTS.filter((s) => !isMastered(s.id));
    else if (scope === 'bookmarked') pool = SHORTS.filter((s) => isBookmarked(s.id));
    else if (scope.startsWith('m')) pool = SHORTS.filter((s) => s.module === scope);

    state.blitz = {
      deck: shuffle(pool).slice(0, Math.min(12, pool.length)),
      index: 0,
      score: 0,
      answeredThisCard: false,
      pickedOption: null
    };
    renderBlitz();
  }

  function renderBlitz() {
    if (!els.blitzStage) return;
    const { deck, index, score, answeredThisCard, pickedOption } = state.blitz;

    if (!deck.length) {
      els.blitzStage.innerHTML = `
        <div class="empty-state">
          <h3>No questions in this scope</h3>
          <p>Try selecting <strong>All 43 Topics</strong> to start a Blitz round.</p>
        </div>
      `;
      return;
    }

    if (index >= deck.length) {
      const pct = Math.round((score / deck.length) * 100);
      els.blitzStage.innerHTML = `
        <div class="blitz-card" style="text-align:center;padding:28px 0;">
          <p class="eyebrow">SET COMPLETE</p>
          <h3 style="margin:0;font-family:var(--font-serif);font-size:32px;">${score} / ${deck.length} (${pct}%)</h3>
          <p style="margin:0;color:var(--text-secondary);">
            ${pct >= 85 ? 'Sharp systems intuition. Ready for architecture reviews.' : pct >= 60 ? 'Solid baseline — revisit the missed topics to lock in the trade-offs.' : 'Good warm-up — work through the interactive simulators and retry.'}
          </p>
          <div style="display:flex;justify-content:center;gap:10px;margin-top:8px;">
            <button type="button" class="nav-text-btn nav-text-primary" id="blitz-again-btn">Another Set</button>
            <button type="button" class="nav-text-btn" id="blitz-to-roadmap-btn">Open Index</button>
          </div>
        </div>
      `;
      document.getElementById('blitz-again-btn').addEventListener('click', startBlitz);
      document.getElementById('blitz-to-roadmap-btn').addEventListener('click', () => setView('roadmap'));
      return;
    }

    const short = deck[index];
    const mod = getModule(short.module);

    const letters = ['A', 'B', 'C'];
    els.blitzStage.innerHTML = `
      <div class="blitz-card">
        <div class="blitz-meta">
          <span>Question ${index + 1} of ${deck.length} · Module 0${mod.num}</span>
          <span>Score: ${score} / ${answeredThisCard ? index + 1 : index}</span>
        </div>
        <p class="quiz-prompt" style="font-size:17px;margin:0;">${escapeHtml(short.quiz.q)}</p>
        <div class="quiz-options">
          ${short.quiz.options.map((opt, oi) => {
            let cls = 'quiz-opt-btn';
            if (answeredThisCard) {
              if (oi === short.quiz.answer) cls += ' is-correct';
              else if (oi === pickedOption) cls += ' is-wrong';
            }
            return `
              <button type="button" class="${cls}" data-blitz-opt="${oi}" ${answeredThisCard ? 'disabled' : ''}>
                <span class="quiz-opt-key">${letters[oi] || oi + 1}.</span>
                <span>${escapeHtml(opt)}</span>
              </button>
            `;
          }).join('')}
        </div>
        ${answeredThisCard ? `
          ${renderQuizFeedbackHtml(short.quiz, pickedOption)}
          <div class="blitz-actions-row">
            <button type="button" class="action-btn" id="blitz-open-short-btn">Read Short: ${escapeHtml(short.title)}</button>
            <button type="button" class="nav-text-btn nav-text-primary" id="blitz-next-btn">
              ${index + 1 < deck.length ? 'Next →' : 'View Score'}
            </button>
          </div>
        ` : ''}
      </div>
    `;

    els.blitzStage.querySelectorAll('[data-blitz-opt]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const picked = Number(btn.dataset.blitzOpt);
        state.blitz.answeredThisCard = true;
        state.blitz.pickedOption = picked;
        if (picked === short.quiz.answer) {
          state.blitz.score += 1;
          progress.answered[short.id] = picked;
          if (!isMastered(short.id)) progress.mastered.push(short.id);
          saveProgress();
          updateHeaderProgress();
        }
        renderBlitz();
      });
    });

    const nextBtn = document.getElementById('blitz-next-btn');
    if (nextBtn) {
      nextBtn.addEventListener('click', () => {
        state.blitz.index += 1;
        state.blitz.answeredThisCard = false;
        state.blitz.pickedOption = null;
        renderBlitz();
      });
    }
    const openBtn = document.getElementById('blitz-open-short-btn');
    if (openBtn) {
      openBtn.addEventListener('click', () => openShort(short.id, true));
    }
  }

  if (els.blitzScope) els.blitzScope.addEventListener('change', startBlitz);
  if (els.blitzRestart) els.blitzRestart.addEventListener('click', startBlitz);

  // ---------- Quick Jump Search Dialog ----------
  function renderQuickJump(query) {
    if (!els.quickJumpResults) return;
    const q = (query || '').trim().toLowerCase();
    const matches = SHORTS.filter((s) =>
      !q || `${s.num} ${s.title} ${s.tldr} ${(s.tools || []).join(' ')}`.toLowerCase().includes(q)
    ).slice(0, 14);

    els.quickJumpResults.innerHTML = matches.length
      ? matches.map((s) => `
          <button type="button" class="jump-result-btn" data-jump-pick="${s.id}" role="option">
            <span class="jump-res-main">
              <span class="jump-res-title"><span class="mono" style="color:var(--text-muted);margin-right:6px;">${String(s.num).padStart(2, '0')}</span>${escapeHtml(s.title)}</span>
              <span class="jump-res-sub">${escapeHtml(s.tldr)}</span>
            </span>
            <span class="rm-card-meta">
              ${s.labId ? '<span class="rm-lab-tag">LAB</span>' : ''}
              ${isMastered(s.id) ? '<span class="dot-master">✓</span>' : ''}
            </span>
          </button>
        `).join('')
      : `<div class="empty-state" style="padding:20px;">No matching topics.</div>`;

    els.quickJumpResults.querySelectorAll('[data-jump-pick]').forEach((btn) => {
      btn.addEventListener('click', () => {
        els.searchDialog.close();
        state.railFilter = 'all';
        els.railFilters.forEach((b) => b.classList.toggle('is-active', b.dataset.filter === 'all'));
        openShort(btn.dataset.jumpPick, true);
      });
    });
  }

  function openSearchModal() {
    if (!els.searchDialog) return;
    els.quickJumpInput.value = '';
    renderQuickJump('');
    els.searchDialog.showModal();
    els.quickJumpInput.focus();
  }

  if (els.openSearchBtn) els.openSearchBtn.addEventListener('click', openSearchModal);
  if (els.openHelpBtn) els.openHelpBtn.addEventListener('click', () => els.helpDialog.showModal());
  if (els.quickJumpInput) {
    els.quickJumpInput.addEventListener('input', (e) => renderQuickJump(e.target.value));
    els.quickJumpInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.isComposing) {
        const first = els.quickJumpResults.querySelector('[data-jump-pick]');
        if (first) first.click();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        els.searchDialog.close();
      }
    });
  }

  if (els.resetProgressBtn) {
    els.resetProgressBtn.addEventListener('click', () => {
      if (!confirm('Reset all mastered topics, quiz scores, and bookmarks?')) return;
      progress = { mastered: [], bookmarked: [], answered: {}, lastId: SHORTS[0] && SHORTS[0].id };
      saveProgress();
      updateHeaderProgress();
      els.helpDialog.close();
      setView(state.view);
      announce('All progress has been reset');
    });
  }

  // ---------- Keyboard Shortcuts ----------
  document.addEventListener('keydown', (e) => {
    if (e.isComposing || e.metaKey || e.ctrlKey || e.altKey) return;
    const tag = (e.target && e.target.tagName) || '';
    const typing = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (e.target && e.target.isContentEditable);

    if (e.key === '/' && !typing) {
      e.preventDefault();
      openSearchModal();
      return;
    }
    if (typing) return;
    if ((els.searchDialog && els.searchDialog.open) || (els.helpDialog && els.helpDialog.open)) return;

    if (e.key === 'r' || e.key === 'R') {
      e.preventDefault();
      setView(state.view === 'roadmap' ? 'shorts' : 'roadmap');
      return;
    }
    if (e.key === 's' || e.key === 'S') {
      e.preventDefault();
      setView(state.view === 'story' ? 'shorts' : 'story');
      return;
    }
    if ((e.key === 'w' || e.key === 'W') && state.view === 'story') {
      e.preventDefault();
      if (els.storyFrameBtn) els.storyFrameBtn.click();
      return;
    }

    if (state.view === 'story') {
      if (e.key === 'j' || e.key === 'J' || e.key === 'ArrowRight') {
        e.preventDefault();
        stepShort(1);
      } else if (e.key === 'k' || e.key === 'K' || e.key === 'ArrowLeft') {
        e.preventDefault();
        stepShort(-1);
      } else if (e.key === 'm' || e.key === 'M') {
        e.preventDefault();
        toggleMastered(state.currentId);
        renderStory();
      } else if (e.key === 'b' || e.key === 'B') {
        e.preventDefault();
        toggleBookmark(state.currentId);
        const sb = document.getElementById('story-save-btn');
        if (sb) {
          const b = isBookmarked(state.currentId);
          sb.setAttribute('aria-pressed', String(b));
          sb.textContent = b ? 'Saved ★' : 'Save';
        }
      } else if (['1', '2', '3'].includes(e.key)) {
        const btn = els.storyBeatsHost && els.storyBeatsHost.querySelector(`[data-story-opt="${Number(e.key) - 1}"]:not(:disabled)`);
        if (btn) btn.click();
      }
    } else if (state.view === 'shorts') {
      if (e.key === 'j' || e.key === 'J' || e.key === 'ArrowDown' || e.key === 'ArrowRight') {
        e.preventDefault();
        stepShort(1);
      } else if (e.key === 'k' || e.key === 'K' || e.key === 'ArrowUp' || e.key === 'ArrowLeft') {
        e.preventDefault();
        stepShort(-1);
      } else if (e.key === 'm' || e.key === 'M') {
        e.preventDefault();
        toggleMastered(state.currentId);
      } else if (e.key === 'b' || e.key === 'B') {
        e.preventDefault();
        toggleBookmark(state.currentId);
      } else if (['1', '2', '3'].includes(e.key)) {
        const btn = els.shortHost.querySelector(`[data-opt-index="${Number(e.key) - 1}"]:not(:disabled)`);
        if (btn) btn.click();
      }
    } else if (state.view === 'blitz') {
      if (['1', '2', '3'].includes(e.key)) {
        const btn = els.blitzStage.querySelector(`[data-blitz-opt="${Number(e.key) - 1}"]:not(:disabled)`);
        if (btn) btn.click();
      } else if (e.key === 'Enter' || e.key === 'ArrowRight') {
        const nextBtn = document.getElementById('blitz-next-btn');
        if (nextBtn) nextBtn.click();
      }
    }
  });

  // ---------- Touch Swipe (Horizontal swipe on Short Card) ----------
  let touchStartX = 0;
  let touchStartY = 0;
  if (els.shortHost) {
    els.shortHost.addEventListener('touchstart', (e) => {
      if (e.touches.length !== 1) return;
      touchStartX = e.touches[0].clientX;
      touchStartY = e.touches[0].clientY;
    }, { passive: true });
    els.shortHost.addEventListener('touchend', (e) => {
      if (!e.changedTouches.length) return;
      const dx = e.changedTouches[0].clientX - touchStartX;
      const dy = e.changedTouches[0].clientY - touchStartY;
      if (Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy) * 1.6) {
        if (dx < 0) stepShort(1);
        else stepShort(-1);
      }
    }, { passive: true });
  }

  // ---------- Hash Navigation ----------
  window.addEventListener('hashchange', () => {
    const id = location.hash ? location.hash.slice(1) : '';
    if (id && id !== state.currentId && SHORTS.some((s) => s.id === id)) {
      openShort(id, true);
    }
  });

  // ---------- Boot ----------
  const hashId = location.hash ? location.hash.slice(1) : '';
  if (hashId && SHORTS.some((s) => s.id === hashId)) {
    state.currentId = hashId;
  } else if (!SHORTS.some((s) => s.id === state.currentId) && SHORTS[0]) {
    state.currentId = SHORTS[0].id;
  }

  updateHeaderProgress();
  setView('shorts');
})();
