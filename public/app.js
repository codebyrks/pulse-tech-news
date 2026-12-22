(() => {
  'use strict';

  // ---------- State ----------
  const state = {
    category: 'all',
    query: '',
    allItems: [],
    visibleCount: 12,
    loading: false,
    fetchedAt: null,
    error: null
  };

  const PAGE_SIZE = 12;

  // ---------- Elements ----------
  const feedEl = document.getElementById('feed');
  const briefingEl = document.getElementById('briefingSection');
  const metaCountEl = document.getElementById('metaCount');
  const metaUpdatedEl = document.getElementById('metaUpdated');
  const searchInput = document.getElementById('searchInput');
  const searchWrap = searchInput ? searchInput.closest('.search') : null;
  const refreshBtn = document.getElementById('refreshBtn');
  const themeToggleBtn = document.getElementById('themeToggleBtn');
  const loadMoreBtn = document.getElementById('loadMoreBtn');
  const backToTopBtn = document.getElementById('backToTop');
  const liveDot = document.getElementById('liveDot');
  const liveText = document.getElementById('liveText');
  const dateLabel = document.getElementById('dateLabel');
  const brandHome = document.getElementById('brandHome');
  const categoryRow = document.getElementById('categoryRow');
  const sourceListEl = document.getElementById('sourceList');

  const THEME_KEY = 'pulse-theme';

  // ---------- Utilities ----------
  function escapeText(str) {
    return String(str || '');
  }

  function timeAgo(isoString) {
    if (!isoString) return 'Recently';
    const date = new Date(isoString);
    if (Number.isNaN(date.getTime())) return 'Recently';
    const now = Date.now();
    const diffMs = now - date.getTime();
    const diffSec = Math.floor(diffMs / 1000);
    if (diffSec < 60) return 'Just now';
    const diffMin = Math.floor(diffSec / 60);
    if (diffMin < 60) return diffMin + 'm ago';
    const diffHr = Math.floor(diffMin / 60);
    if (diffHr < 24) return diffHr + 'h ago';
    const diffDay = Math.floor(diffHr / 24);
    if (diffDay < 7) return diffDay + 'd ago';
    return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  }

  function formatUpdated(isoString) {
    if (!isoString) return '';
    const d = new Date(isoString);
    if (Number.isNaN(d.getTime())) return '';
    return 'Updated ' + d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
  }

  function formatDateLabel() {
    const d = new Date();
    const opts = { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' };
    return d.toLocaleDateString(undefined, opts);
  }

  function categoryLabel(cat) {
    const map = {
      ai: 'AI & Agents',
      startups: 'Startups',
      tech: 'Big Tech',
      dev: 'Dev & HN',
      security: 'Security',
      all: 'All'
    };
    return map[cat] || 'Tech';
  }

  function categoryClass(cat) {
    const allowed = ['ai', 'startups', 'tech', 'dev', 'security'];
    return allowed.includes(cat) ? cat : 'default';
  }

  function hostname(url) {
    try {
      return new URL(url).hostname.replace(/^www\./, '');
    } catch (e) {
      return '';
    }
  }

  function debounce(fn, delay) {
    let t = null;
    return function (...args) {
      clearTimeout(t);
      t = setTimeout(() => fn.apply(this, args), delay);
    };
  }

  function setLiveStatus(mode, text) {
    liveDot.classList.remove('is-loading', 'is-error');
    if (mode === 'loading') liveDot.classList.add('is-loading');
    if (mode === 'error') liveDot.classList.add('is-error');
    liveText.textContent = text;
  }

  function setLoading(isLoading) {
    state.loading = isLoading;
    refreshBtn.classList.toggle('is-loading', isLoading);
    refreshBtn.disabled = isLoading;
    refreshBtn.setAttribute('aria-busy', isLoading ? 'true' : 'false');
    if (isLoading) {
      setLiveStatus('loading', 'Updating');
    }
  }

  // ---------- Theme ----------
  function getPreferredTheme() {
    try {
      const saved = localStorage.getItem(THEME_KEY);
      if (saved === 'dark' || saved === 'light') return saved;
    } catch (e) {}
    const prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    return prefersDark ? 'dark' : 'light';
  }

  function updateThemeToggleUI(theme) {
    if (!themeToggleBtn) return;
    const isDark = theme === 'dark';
    themeToggleBtn.setAttribute('aria-pressed', isDark ? 'true' : 'false');
    themeToggleBtn.setAttribute('aria-label', isDark ? 'Switch to light mode' : 'Switch to dark mode');
    themeToggleBtn.title = isDark ? 'Switch to light mode' : 'Switch to dark mode';
  }

  function applyTheme(theme, persist) {
    const next = theme === 'dark' ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', next);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', next === 'dark' ? '#0F1623' : '#F6F7FB');
    if (persist) {
      try { localStorage.setItem(THEME_KEY, next); } catch (e) {}
    }
    updateThemeToggleUI(next);
  }

  function initTheme() {
    const initial = document.documentElement.getAttribute('data-theme') || getPreferredTheme();
    applyTheme(initial, false);

    if (themeToggleBtn) {
      themeToggleBtn.addEventListener('click', () => {
        const current = document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
        applyTheme(current === 'dark' ? 'light' : 'dark', true);
      });
    }
  }

  // ---------- SVGs ----------
  function arrowUpRightSvg() {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('width', '14');
    svg.setAttribute('height', '14');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '1.8');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
    const p1 = document.createElementNS('http://www.w3.org/2000/svg', 'line');
    p1.setAttribute('x1', '7'); p1.setAttribute('y1', '17');
    p1.setAttribute('x2', '17'); p1.setAttribute('y2', '7');
    const p2 = document.createElementNS('http://www.w3.org/2000/svg', 'polyline');
    p2.setAttribute('points', '7 7 17 7 17 17');
    svg.appendChild(p1);
    svg.appendChild(p2);
    return svg;
  }

  function arrowRightSvg() {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('width', '16');
    svg.setAttribute('height', '16');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '1.8');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
    const l = document.createElementNS('http://www.w3.org/2000/svg', 'line');
    l.setAttribute('x1', '5'); l.setAttribute('y1', '12');
    l.setAttribute('x2', '19'); l.setAttribute('y2', '12');
    const p = document.createElementNS('http://www.w3.org/2000/svg', 'polyline');
    p.setAttribute('points', '12 5 19 12 12 19');
    svg.appendChild(l);
    svg.appendChild(p);
    return svg;
  }

  function fallbackIconSvg() {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('width', '24');
    svg.setAttribute('height', '24');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '1.6');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d', 'M4 12H7L9 5L13 19L15 12H20');
    svg.appendChild(path);
    return svg;
  }

  function emptyIconSvg() {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('width', '26');
    svg.setAttribute('height', '26');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '1.6');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
    const c = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    c.setAttribute('cx', '11'); c.setAttribute('cy', '11'); c.setAttribute('r', '7');
    const l = document.createElementNS('http://www.w3.org/2000/svg', 'line');
    l.setAttribute('x1', '20'); l.setAttribute('y1', '20'); l.setAttribute('x2', '16.65'); l.setAttribute('y2', '16.65');
    svg.appendChild(c);
    svg.appendChild(l);
    return svg;
  }

  // ---------- Rendering ----------
  function clearEl(el) {
    while (el.firstChild) el.removeChild(el.firstChild);
  }

  function buildCategoryPill(cat) {
    const pill = document.createElement('span');
    pill.className = 'cat-pill';
    const dot = document.createElement('span');
    dot.className = 'cat-pill-dot';
    dot.style.background = getCategoryColor(cat);
    pill.appendChild(dot);
    pill.appendChild(document.createTextNode(categoryLabel(cat)));
    return pill;
  }

  function getCategoryColor(cat) {
    const map = {
      ai: '#6D5BD0',
      startups: '#D97745',
      tech: '#2E7FA8',
      dev: '#5A7A6A',
      security: '#C75B6F'
    };
    return map[cat] || '#5A6A7D';
  }

  function buildMediaFallback(cat) {
    const fallback = document.createElement('div');
    fallback.className = 'card-media-fallback fallback-' + categoryClass(cat);
    const iconWrap = document.createElement('div');
    iconWrap.className = 'fallback-icon';
    iconWrap.appendChild(fallbackIconSvg());
    fallback.appendChild(iconWrap);
    return fallback;
  }

  function buildBriefingFallback() {
    const fallback = document.createElement('div');
    fallback.className = 'briefing-media-fallback';
    const motif = document.createElement('span');
    motif.className = 'fallback-motif';
    motif.textContent = 'P';
    fallback.appendChild(motif);
    return fallback;
  }

  function createImage(src, alt, container, fallbackBuilder) {
    if (!src) {
      container.appendChild(fallbackBuilder());
      return;
    }
    const img = document.createElement('img');
    img.loading = 'lazy';
    img.decoding = 'async';
    img.alt = alt || '';
    img.src = src;
    img.addEventListener('error', () => {
      // Replace broken image with fallback
      clearEl(container);
      // Re-add badge if it was there (caller handles badge separately for briefing)
      container.appendChild(fallbackBuilder());
      container._imgFailed = true;
    }, { once: true });
    container.appendChild(img);
  }

  function renderSkeletons() {
    clearEl(briefingEl);
    clearEl(feedEl);

    // briefing skeleton
    const bSkel = document.createElement('div');
    bSkel.className = 'briefing-skeleton';
    bSkel.setAttribute('aria-hidden', 'true');
    const bMedia = document.createElement('div');
    bMedia.className = 'skel skel-media';
    const bBody = document.createElement('div');
    bBody.className = 'skel-body';
    const l1 = document.createElement('div'); l1.className = 'skel skel-line skel-line-sm';
    const l2 = document.createElement('div'); l2.className = 'skel skel-line skel-line-lg';
    const l3 = document.createElement('div'); l3.className = 'skel skel-line skel-line-xl';
    const l4 = document.createElement('div'); l4.className = 'skel skel-line';
    const l5 = document.createElement('div'); l5.className = 'skel skel-line skel-line-mid';
    bBody.append(l1, l2, l3, l4, l5);
    bSkel.append(bMedia, bBody);
    briefingEl.appendChild(bSkel);

    const count = 6;
    for (let i = 0; i < count; i++) {
      const card = document.createElement('article');
      card.className = 'card skeleton-card';
      card.setAttribute('aria-hidden', 'true');
      const img = document.createElement('div');
      img.className = 'skel skel-img';
      const body = document.createElement('div');
      body.className = 'card-body';
      const a = document.createElement('div'); a.className = 'skel skel-line skel-line-sm';
      const b = document.createElement('div'); b.className = 'skel skel-line';
      const c = document.createElement('div'); c.className = 'skel skel-line skel-line-mid';
      const d = document.createElement('div'); d.className = 'skel skel-line skel-line-sm';
      body.append(a, b, c, d);
      card.append(img, body);
      feedEl.appendChild(card);
    }

    loadMoreBtn.style.display = 'none';
  }

  function renderBriefing(item) {
    clearEl(briefingEl);
    if (!item) return;

    const card = document.createElement('a');
    card.className = 'briefing-card';
    card.href = item.link;
    card.target = '_blank';
    card.rel = 'noopener noreferrer';
    card.setAttribute('aria-label', 'Top story: ' + (item.title || 'Untitled'));

    // Media
    const media = document.createElement('div');
    media.className = 'briefing-media';

    if (item.image) {
      const img = document.createElement('img');
      img.loading = 'eager'; // hero image loads eagerly
      img.decoding = 'async';
      img.alt = item.title || '';
      img.src = item.image;
      img.addEventListener('error', () => {
        // replace with fallback but keep badge
        if (img.parentNode) img.parentNode.removeChild(img);
        if (!media.querySelector('.briefing-media-fallback')) {
          media.appendChild(buildBriefingFallback());
        }
      }, { once: true });
      media.appendChild(img);
    } else {
      media.appendChild(buildBriefingFallback());
    }

    const badge = buildCategoryPill(item.category);
    badge.classList.add('img-badge');
    media.appendChild(badge);

    // Body
    const body = document.createElement('div');
    body.className = 'briefing-body';

    const label = document.createElement('p');
    label.className = 'briefing-label';
    label.textContent = 'Top story';

    const title = document.createElement('h2');
    title.className = 'briefing-title';
    title.textContent = item.title || 'Untitled';

    const summary = document.createElement('p');
    summary.className = 'briefing-summary';
    summary.textContent = item.summary || 'Read the full story at the source.';

    const meta = document.createElement('div');
    meta.className = 'briefing-meta';

    const source = document.createElement('span');
    source.className = 'meta-source';
    source.textContent = (item.source && item.source.name) ? item.source.name : 'Source';

    const dot1 = document.createElement('span');
    dot1.className = 'meta-dot';
    dot1.setAttribute('aria-hidden', 'true');

    const time = document.createElement('span');
    time.textContent = timeAgo(item.publishedAt);

    const dot2 = document.createElement('span');
    dot2.className = 'meta-dot';
    dot2.setAttribute('aria-hidden', 'true');

    const host = document.createElement('span');
    host.textContent = hostname(item.link);

    meta.append(source, dot1, time, dot2, host);

    const cta = document.createElement('span');
    cta.className = 'briefing-cta';
    cta.appendChild(document.createTextNode('Read story'));
    cta.appendChild(arrowRightSvg());

    body.append(label, title, summary, meta, cta);
    card.append(media, body);
    briefingEl.appendChild(card);
  }

  function renderCard(item) {
    const card = document.createElement('a');
    card.className = 'card';
    card.href = item.link;
    card.target = '_blank';
    card.rel = 'noopener noreferrer';
    card.setAttribute('aria-label', (item.title || 'Story') + ' — ' + ((item.source && item.source.name) || ''));

    // Media
    const media = document.createElement('div');
    media.className = 'card-media';

    if (item.image) {
      const img = document.createElement('img');
      img.loading = 'lazy';
      img.decoding = 'async';
      img.alt = ''; // decorative in context of card link
      img.src = item.image;
      img.addEventListener('error', () => {
        if (img.parentNode) img.parentNode.removeChild(img);
        if (!media.querySelector('.card-media-fallback')) {
          const pill = media.querySelector('.cat-pill');
          const fallback = buildMediaFallback(item.category);
          if (pill) {
            media.insertBefore(fallback, pill);
          } else {
            media.appendChild(fallback);
          }
        }
      }, { once: true });
      media.appendChild(img);
    } else {
      media.appendChild(buildMediaFallback(item.category));
    }

    media.appendChild(buildCategoryPill(item.category));

    // Body (title + summary only, for a compact card)
    const body = document.createElement('div');
    body.className = 'card-body';

    const title = document.createElement('h3');
    title.className = 'card-title';
    title.textContent = item.title || 'Untitled';

    const summary = document.createElement('p');
    summary.className = 'card-summary';
    const summaryText = (item.summary || '').trim();
    summary.textContent = summaryText || 'Open the source to read the full story and context.';

    body.append(title, summary);
    card.append(media, body);
    return card;
  }

  function renderEmptyState() {
    clearEl(briefingEl);
    clearEl(feedEl);

    const box = document.createElement('div');
    box.className = 'state-block';

    const icon = document.createElement('div');
    icon.className = 'state-icon';
    icon.appendChild(emptyIconSvg());

    const title = document.createElement('p');
    title.className = 'state-title';
    title.textContent = state.query ? 'No stories match your search' : 'No stories in this category';

    const msg = document.createElement('p');
    msg.className = 'state-msg';
    msg.textContent = state.query
      ? 'Try a different keyword, or clear your search to see all the latest headlines.'
      : 'Try another category or refresh to pull the latest news.';

    box.append(icon, title, msg);

    if (state.query) {
      const actions = document.createElement('div');
      actions.className = 'state-actions';
      const btn = document.createElement('button');
      btn.className = 'btn-secondary';
      btn.type = 'button';
      btn.textContent = 'Clear search';
      btn.addEventListener('click', () => {
        searchInput.value = '';
        state.query = '';
        syncSearchUI();
        applyFiltersAndRender();
        searchInput.focus();
      });
      actions.appendChild(btn);
      box.appendChild(actions);
    }

    feedEl.appendChild(box);
    loadMoreBtn.style.display = 'none';
  }

  function renderErrorState(message) {
    clearEl(briefingEl);
    clearEl(feedEl);

    const box = document.createElement('div');
    box.className = 'state-block';

    const icon = document.createElement('div');
    icon.className = 'state-icon';
    icon.appendChild(emptyIconSvg());

    const title = document.createElement('p');
    title.className = 'state-title';
    title.textContent = 'Could not load news';

    const msg = document.createElement('p');
    msg.className = 'state-msg';
    msg.textContent = message || 'Check your connection and try again. The server fetches live headlines from public RSS feeds.';

    const actions = document.createElement('div');
    actions.className = 'state-actions';
    const btn = document.createElement('button');
    btn.className = 'btn-secondary';
    btn.type = 'button';
    btn.textContent = 'Try again';
    btn.addEventListener('click', () => loadNews(true));
    actions.appendChild(btn);

    box.append(icon, title, msg, actions);
    feedEl.appendChild(box);
    loadMoreBtn.style.display = 'none';
  }

  function getFilteredItems() {
    let items = state.allItems.slice();
    if (state.category && state.category !== 'all') {
      items = items.filter((i) => i.category === state.category);
    }
    if (state.query) {
      const q = state.query.toLowerCase();
      items = items.filter((i) => {
        const hay = ((i.title || '') + ' ' + (i.summary || '') + ' ' + ((i.source && i.source.name) || '')).toLowerCase();
        return hay.indexOf(q) !== -1;
      });
    }
    return items;
  }

  function applyFiltersAndRender() {
    const items = getFilteredItems();

    // Meta
    const total = items.length;
    const label = total === 1 ? 'story' : 'stories';
    const catText = state.category === 'all' ? '' : ' in ' + categoryLabel(state.category);
    const qText = state.query ? ' for "' + state.query + '"' : '';
    metaCountEl.textContent = total + ' ' + label + catText + qText;

    if (total === 0) {
      renderEmptyState();
      return;
    }

    // First item as hero, rest in grid
    const hero = items[0];
    const rest = items.slice(1);
    const visibleRest = rest.slice(0, state.visibleCount);

    renderBriefing(hero);

    clearEl(feedEl);
    visibleRest.forEach((item) => {
      feedEl.appendChild(renderCard(item));
    });

    // Load more
    const remaining = rest.length - visibleRest.length;
    if (remaining > 0) {
      loadMoreBtn.style.display = 'inline-flex';
      loadMoreBtn.textContent = 'Show more stories (' + remaining + ')';
    } else {
      loadMoreBtn.style.display = 'none';
    }
  }

  // ---------- Data ----------
  async function loadNews(forceRefresh) {
    if (state.loading) return;
    setLoading(true);
    state.error = null;

    // Show skeletons only on initial load or explicit refresh with no data
    const showSkeleton = state.allItems.length === 0;
    if (showSkeleton) {
      renderSkeletons();
      metaCountEl.textContent = 'Loading stories...';
      metaUpdatedEl.textContent = '';
    }

    try {
      const params = new URLSearchParams();
      params.set('limit', '120');
      if (forceRefresh) params.set('refresh', '1');

      const res = await fetch('/api/news?' + params.toString(), {
        headers: { 'Accept': 'application/json' }
      });

      if (!res.ok) {
        throw new Error('Server responded with ' + res.status);
      }

      const data = await res.json();
      if (!data || data.ok === false) {
        throw new Error((data && data.error) || 'Unknown error');
      }

      state.allItems = Array.isArray(data.items) ? data.items : [];
      state.fetchedAt = data.fetchedAt || new Date().toISOString();
      state.visibleCount = PAGE_SIZE;

      metaUpdatedEl.textContent = formatUpdated(state.fetchedAt);
      setLiveStatus('ok', data.fromCache ? 'Cached' : 'Live');

      applyFiltersAndRender();

      // If we refreshed but got nothing
      if (state.allItems.length === 0) {
        setLiveStatus('error', 'No feed');
      }
    } catch (err) {
      console.error('Failed to load news:', err);
      state.error = err.message || 'Failed to load';
      setLiveStatus('error', 'Offline');
      if (state.allItems.length === 0) {
        metaCountEl.textContent = 'Could not load stories';
        metaUpdatedEl.textContent = '';
        renderErrorState('Could not reach the news feed. Make sure the server is running and you have an internet connection.');
      } else {
        // Keep showing existing items but indicate error
        metaUpdatedEl.textContent = 'Refresh failed — showing previous stories';
      }
    } finally {
      setLoading(false);
    }
  }

  // ---------- Events ----------
  function syncSearchUI() {
    if (!searchWrap) return;
    const hasValue = searchInput.value.trim().length > 0;
    searchWrap.classList.toggle('has-value', hasValue);
  }

  function bindEvents() {
    // Category chips
    categoryRow.addEventListener('click', (e) => {
      const btn = e.target.closest('.chip[data-category]');
      if (!btn) return;
      const cat = btn.getAttribute('data-category') || 'all';
      if (cat === state.category) return;
      state.category = cat;
      state.visibleCount = PAGE_SIZE;

      categoryRow.querySelectorAll('.chip').forEach((chip) => {
        const isActive = chip.getAttribute('data-category') === cat;
        chip.classList.toggle('active', isActive);
        chip.setAttribute('aria-pressed', isActive ? 'true' : 'false');
      });

      applyFiltersAndRender();

      // On mobile, scroll the feed into view a bit if user is far down
      const filtersTop = document.querySelector('.filters');
      if (filtersTop) {
        const rect = filtersTop.getBoundingClientRect();
        if (rect.top < 60 || rect.top > window.innerHeight) {
          filtersTop.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      }
    });

    // Set initial aria-pressed
    categoryRow.querySelectorAll('.chip').forEach((chip) => {
      chip.setAttribute('aria-pressed', chip.classList.contains('active') ? 'true' : 'false');
    });

    // Search
    const handleSearch = debounce((value) => {
      state.query = value.trim();
      state.visibleCount = PAGE_SIZE;
      applyFiltersAndRender();
    }, 250);

    searchInput.addEventListener('input', (e) => {
      syncSearchUI();
      handleSearch(e.target.value);
    });

    searchInput.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        searchInput.value = '';
        state.query = '';
        syncSearchUI();
        applyFiltersAndRender();
        searchInput.blur();
      }
    });

    // Keyboard shortcut "/" to focus search
    document.addEventListener('keydown', (e) => {
      if (e.key === '/' && !e.ctrlKey && !e.metaKey && !e.altKey) {
        const tag = (document.activeElement && document.activeElement.tagName) || '';
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (document.activeElement && document.activeElement.isContentEditable)) {
          return;
        }
        e.preventDefault();
        searchInput.focus();
      }
    });

    // Refresh
    refreshBtn.addEventListener('click', () => {
      loadNews(true);
    });

    // Load more
    loadMoreBtn.addEventListener('click', () => {
      state.visibleCount += PAGE_SIZE;
      applyFiltersAndRender();
    });

    // Back to top
    function handleScroll() {
      const show = window.scrollY > 500;
      backToTopBtn.classList.toggle('visible', show);
    }
    window.addEventListener('scroll', handleScroll, { passive: true });
    backToTopBtn.addEventListener('click', () => {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });

    // Brand click
    function goTop() {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
    brandHome.addEventListener('click', goTop);
    brandHome.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        goTop();
      }
    });
  }

  // ---------- Sources list (from API) ----------
  async function loadSources() {
    try {
      const res = await fetch('/api/sources', { headers: { 'Accept': 'application/json' } });
      if (!res.ok) return;
      const data = await res.json();
      if (data && Array.isArray(data.sources) && sourceListEl) {
        clearEl(sourceListEl);
        // Deduplicate by name
        const seen = new Set();
        data.sources.forEach((s) => {
          if (seen.has(s.name)) return;
          seen.add(s.name);
          const li = document.createElement('li');
          const a = document.createElement('a');
          a.href = s.homepage;
          a.target = '_blank';
          a.rel = 'noopener noreferrer';
          a.textContent = s.name;
          a.style.color = 'inherit';
          a.style.textDecoration = 'none';
          a.addEventListener('mouseenter', () => { a.style.textDecoration = 'underline'; });
          a.addEventListener('mouseleave', () => { a.style.textDecoration = 'none'; });
          li.appendChild(a);
          sourceListEl.appendChild(li);
        });
      }
    } catch (e) {
      // keep static fallback
    }
  }

  // ---------- Init ----------
  function init() {
    dateLabel.textContent = formatDateLabel();
    initTheme();
    bindEvents();
    syncSearchUI();
    renderSkeletons();
    loadNews(false);
    loadSources();

    // Refresh time-ago labels every minute
    setInterval(() => {
      if (state.allItems.length > 0 && !state.loading) {
        // Only update the meta timestamps cheaply; full re-render not needed
        // but easiest to just re-render with current state to keep times fresh
        applyFiltersAndRender();
        if (state.fetchedAt) {
          metaUpdatedEl.textContent = formatUpdated(state.fetchedAt);
        }
      }
    }, 60000);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
