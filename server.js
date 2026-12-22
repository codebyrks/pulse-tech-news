const express = require('express');
const path = require('path');
const Parser = require('rss-parser');

const app = express();
const parser = new Parser({
  timeout: 10000,
  headers: {
    'User-Agent': 'PulseTechNews/1.0 (+https://localhost)'
  },
  customFields: {
    item: [
      ['media:content', 'mediaContent', { keepArray: true }],
      ['media:thumbnail', 'mediaThumbnail', { keepArray: true }],
      ['media:group', 'mediaGroup'],
      ['content:encoded', 'contentEncoded']
    ]
  }
});

const PORT = process.env.PORT || 3000;

// Curated, reputable sources. RSS feeds are public and legit.
const SOURCES = [
  {
    id: 'techcrunch',
    name: 'TechCrunch',
    url: 'https://techcrunch.com/feed/',
    category: 'startups',
    homepage: 'https://techcrunch.com'
  },
  {
    id: 'verge',
    name: 'The Verge',
    url: 'https://www.theverge.com/rss/index.xml',
    category: 'tech',
    homepage: 'https://www.theverge.com'
  },
  {
    id: 'ars',
    name: 'Ars Technica',
    url: 'https://feeds.arstechnica.com/arstechnica/technology-lab',
    category: 'tech',
    homepage: 'https://arstechnica.com'
  },
  {
    id: 'mittr',
    name: 'MIT Tech Review',
    url: 'https://www.technologyreview.com/feed/',
    category: 'ai',
    homepage: 'https://www.technologyreview.com'
  },
  {
    id: 'venturebeat-ai',
    name: 'VentureBeat AI',
    url: 'https://venturebeat.com/category/ai/feed/',
    category: 'ai',
    homepage: 'https://venturebeat.com/category/ai/'
  },
  {
    id: 'wired',
    name: 'Wired',
    url: 'https://www.wired.com/feed/rss',
    category: 'tech',
    homepage: 'https://www.wired.com'
  },
  {
    id: 'hn',
    name: 'Hacker News',
    url: 'https://hnrss.org/frontpage?points=100',
    category: 'dev',
    homepage: 'https://news.ycombinator.com'
  },
  {
    id: 'techcrunch-ai',
    name: 'TechCrunch AI',
    url: 'https://techcrunch.com/category/artificial-intelligence/feed/',
    category: 'ai',
    homepage: 'https://techcrunch.com/category/artificial-intelligence/'
  },
  {
    id: 'sifted',
    name: 'Sifted (EU Startups)',
    url: 'https://sifted.eu/feed',
    category: 'startups',
    homepage: 'https://sifted.eu'
  },
  {
    id: 'google-news-tech',
    name: 'Google News (Tech)',
    url: 'https://news.google.com/rss/search?q=technology+OR+AI+OR+startup+when:1d&hl=en-US&gl=US&ceid=US:en',
    category: 'tech',
    homepage: 'https://news.google.com'
  }
];

const CATEGORY_LABELS = {
  all: 'All',
  ai: 'AI & Agents',
  startups: 'Startups',
  tech: 'Big Tech',
  dev: 'Dev & HN',
  security: 'Security'
};

// Simple in-memory cache
let cache = {
  items: [],
  fetchedAt: 0,
  perSource: {}
};
const CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes

// Small cache for article OG images so we don't refetch pages often
const ogImageCache = new Map(); // url -> { value: string|null, ts: number }
const OG_CACHE_TTL_MS = 6 * 60 * 60 * 1000;
const OG_FETCH_TIMEOUT_MS = 4500;
const OG_ENRICH_LIMIT = 35;
const OG_CONCURRENCY = 6;

function stripHtml(html) {
  if (!html) return '';
  return html
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\s+/g, ' ')
    .trim();
}

function pickUrl(value) {
  if (!value) return null;
  if (typeof value === 'string') {
    const v = value.trim();
    return v ? v : null;
  }
  if (Array.isArray(value)) {
    for (const v of value) {
      const picked = pickUrl(v);
      if (picked) return picked;
    }
    return null;
  }
  if (typeof value === 'object') {
    // common shapes: { url }, { $: { url } }, { href }
    return pickUrl(value.url) || pickUrl(value.href) || pickUrl(value.$ && (value.$.url || value.$.href)) || null;
  }
  return null;
}

function sanitizeImageUrl(url) {
  if (!url || typeof url !== 'string') return null;
  let u = url.trim();
  if (!u) return null;
  // ignore data placeholders
  if (u.startsWith('data:')) return null;
  // protocol-relative
  if (u.startsWith('//')) u = 'https:' + u;
  // fix common HTML-entity encoded ampersands
  u = u.replace(/&#038;/g, '&').replace(/&amp;/g, '&');
  if (!/^https?:\/\//i.test(u)) return null;
  // skip obvious tracking pixels/tiny assets
  if (/pixel|spacer|tracking|1x1/i.test(u)) return null;
  return u;
}

function extractFromHtml(html) {
  if (!html || typeof html !== 'string') return null;
  // Prefer <img ... src="...">
  const patterns = [
    /<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i,
    /<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image["']/i,
    /<meta[^>]+name=["']twitter:image["'][^>]+content=["']([^"']+)["']/i,
    /<meta[^>]+content=["']([^"']+)["'][^>]+name=["']twitter:image["']/i,
    /<img[^>]+src=["']([^"']+)["']/i,
    /<img[^>]+data-src=["']([^"']+)["']/i,
    /<img[^>]+data-original=["']([^"']+)["']/i,
    /<source[^>]+srcset=["']([^"'\s,]+)[^"']*["']/i
  ];
  for (const p of patterns) {
    const m = html.match(p);
    if (m && m[1]) {
      const clean = sanitizeImageUrl(m[1]);
      if (clean) return clean;
    }
  }
  return null;
}

function extractImage(item) {
  // 1) Enclosure
  const enclosureUrl = pickUrl(item.enclosure && item.enclosure.url) || pickUrl(item.enclosure);
  const enc = sanitizeImageUrl(enclosureUrl);
  if (enc && /\.(jpg|jpeg|png|webp|gif|avif)(\?|#|$)/i.test(enc)) return enc;

  // 2) media:content / media:thumbnail (customFields + raw)
  const mediaCandidates = [
    item.mediaContent,
    item['media:content'],
    item.mediaThumbnail,
    item['media:thumbnail'],
    item.mediaGroup,
    item['media:group'],
    item['media:picture'],
    item.image,
    item['itunes:image']
  ];
  for (const candidate of mediaCandidates) {
    const u = sanitizeImageUrl(pickUrl(candidate));
    if (u) return u;
  }

  // 3) HTML content (content:encoded, content, summary)
  const html = item.contentEncoded || item['content:encoded'] || item.content || item.summary || item.description || '';
  const fromHtml = extractFromHtml(html);
  if (fromHtml) return fromHtml;

  // 4) enclosure even if extension not obvious
  if (enc) return enc;

  return null;
}

async function fetchOgImage(articleUrl) {
  if (!articleUrl || typeof articleUrl !== 'string') return null;
  if (!/^https?:\/\//i.test(articleUrl)) return null;

  const cached = ogImageCache.get(articleUrl);
  const now = Date.now();
  if (cached && (now - cached.ts) < OG_CACHE_TTL_MS) {
    return cached.value;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), OG_FETCH_TIMEOUT_MS);
  try {
    const res = await fetch(articleUrl, {
      signal: controller.signal,
      redirect: 'follow',
      headers: {
        'User-Agent': 'PulseTechNews/1.0 (+https://localhost)',
        'Accept': 'text/html,application/xhtml+xml'
      }
    });
    if (!res.ok) {
      ogImageCache.set(articleUrl, { value: null, ts: now });
      return null;
    }
    const contentType = (res.headers.get('content-type') || '').toLowerCase();
    if (contentType && !contentType.includes('text/html') && !contentType.includes('application/xhtml')) {
      ogImageCache.set(articleUrl, { value: null, ts: now });
      return null;
    }
    const html = await res.text();
    const img = extractFromHtml(html);
    ogImageCache.set(articleUrl, { value: img || null, ts: now });
    return img || null;
  } catch (_err) {
    // Cache null briefly to avoid hammering failing sites
    ogImageCache.set(articleUrl, { value: null, ts: now });
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function enrichImages(items) {
  const targets = items.filter((it) => !it.image && it.link).slice(0, OG_ENRICH_LIMIT);
  let index = 0;

  async function worker() {
    while (index < targets.length) {
      const current = targets[index++];
      const img = await fetchOgImage(current.link);
      if (img) current.image = img;
    }
  }

  const workers = Array.from({ length: Math.min(OG_CONCURRENCY, targets.length) }, () => worker());
  await Promise.all(workers);
  return items;
}

function normalizeItem(item, source) {
  const title = stripHtml(item.title || '').trim();
  const link = item.link || item.guid || '';
  const rawDate = item.isoDate || item.pubDate || item.published || item.date;
  const publishedAt = rawDate ? new Date(rawDate).toISOString() : null;
  const summary = stripHtml(item.contentSnippet || item.content || item.summary || '').slice(0, 220);
  const image = extractImage(item);

  // Keyword-based category refinement
  let category = source.category;
  const text = (title + ' ' + summary).toLowerCase();
  if (/\b(security|breach|vulnerability|hack|malware|ransomware|cve|phishing)\b/.test(text)) {
    category = 'security';
  } else if (/\b(ai|artificial intelligence|llm|gpt|agent|model|openai|anthropic|gemini|machine learning|copilot)\b/.test(text)) {
    category = 'ai';
  } else if (/\b(startup|funding|raises|raised|series [a-d]|seed round|acquisition|acquires|ipo|venture)\b/.test(text)) {
    category = 'startups';
  } else if (source.category === 'dev') {
    category = 'dev';
  }

  return {
    id: Buffer.from((source.id + '|' + (link || title)).slice(0, 300)).toString('base64url').slice(0, 64),
    title,
    link,
    summary,
    image,
    publishedAt,
    source: { id: source.id, name: source.name, homepage: source.homepage },
    category
  };
}

async function fetchSource(source) {
  try {
    const feed = await parser.parseURL(source.url);
    const items = (feed.items || []).slice(0, 15).map((item) => normalizeItem(item, source))
      .filter((i) => i.title && i.link);
    return { source: source.id, items, ok: true };
  } catch (err) {
    console.error(`Feed error [${source.name}]:`, err.message);
    return { source: source.id, items: [], ok: false, error: err.message };
  }
}

function dedupe(items) {
  const seen = new Set();
  const out = [];
  for (const item of items) {
    const key = (item.link || '').replace(/[#?].*$/, '').toLowerCase() || item.title.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(item);
  }
  return out;
}

async function getNews(force = false) {
  const now = Date.now();
  if (!force && cache.items.length > 0 && (now - cache.fetchedAt) < CACHE_TTL_MS) {
    return { ...cache, fromCache: true };
  }

  const results = await Promise.allSettled(SOURCES.map((s) => fetchSource(s)));
  const perSource = {};
  let all = [];
  for (const r of results) {
    if (r.status === 'fulfilled') {
      perSource[r.value.source] = { ok: r.value.ok, count: r.value.items.length, error: r.value.error || null };
      all = all.concat(r.value.items);
    }
  }

  // Sort by date desc, unknown dates last
  all.sort((a, b) => {
    const ta = a.publishedAt ? new Date(a.publishedAt).getTime() : 0;
    const tb = b.publishedAt ? new Date(b.publishedAt).getTime() : 0;
    return tb - ta;
  });

  let items = dedupe(all).slice(0, 120);

  // Fill in missing images by looking up article OG/meta images (best-effort).
  await enrichImages(items);

  cache = { items, fetchedAt: now, perSource };
  return { ...cache, fromCache: false };
}

app.use(express.static(path.join(__dirname, 'public'), {
  extensions: ['html']
}));

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, time: new Date().toISOString() });
});

app.get('/api/sources', (_req, res) => {
  res.json({
    sources: SOURCES.map(({ id, name, category, homepage }) => ({ id, name, category, homepage })),
    categories: CATEGORY_LABELS
  });
});

app.get('/api/news', async (req, res) => {
  try {
    const force = req.query.refresh === '1' || req.query.refresh === 'true';
    const category = (req.query.category || 'all').toLowerCase();
    const q = (req.query.q || '').toLowerCase().trim();
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 60, 1), 120);

    const data = await getNews(force);
    let items = data.items;

    if (category && category !== 'all') {
      items = items.filter((i) => i.category === category);
    }
    if (q) {
      items = items.filter((i) =>
        i.title.toLowerCase().includes(q) ||
        (i.summary && i.summary.toLowerCase().includes(q)) ||
        (i.source.name && i.source.name.toLowerCase().includes(q))
      );
    }

    res.json({
      ok: true,
      fetchedAt: new Date(data.fetchedAt).toISOString(),
      fromCache: data.fromCache,
      total: items.length,
      categories: CATEGORY_LABELS,
      items: items.slice(0, limit)
    });
  } catch (err) {
    console.error('API error:', err);
    res.status(500).json({ ok: false, error: 'Failed to fetch news' });
  }
});

// Fallback to SPA
app.get('*', (_req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(PORT, () => {
  console.log(`Pulse Tech News running at http://localhost:${PORT}`);
});
