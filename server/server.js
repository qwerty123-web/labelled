// Labelled server: serves the website and the API used by both the website and the Chrome extension.
const path = require('path');
const fs = require('fs');

// Load .env without extra packages
(function loadEnv() {
  const f = path.join(__dirname, '.env');
  if (!fs.existsSync(f)) return;
  for (const line of fs.readFileSync(f, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
})();

if (process.argv.includes('--demo')) process.env.DEMO = '1';

const express = require('express');
const { callClaude, parseJson, hasKey, normUrl, MODEL } = require('./lib/claude');
const P = require('./lib/prompts');
const demo = require('./lib/demo');
const store = require('./lib/store');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json({ limit: '20mb' }));
app.use((req, res, next) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Headers', 'content-type');
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,DELETE,OPTIONS');
  if (req.method === 'OPTIONS') return res.sendStatus(204);
  next();
});

const WEB = path.join(__dirname, '..', 'web');
app.use(express.static(WEB));

const wrap = (fn) => (req, res) => fn(req, res).catch(err => {
  console.error('[error]', err.message);
  res.status(500).json({ error: err.message });
});

// ---------- helpers ----------
const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, Math.round(Number(n) || 0)));

function bandFor(score) {
  if (score == null) return 'none';
  if (score >= 70) return 'proven';
  if (score >= 50) return 'partly';
  return 'unproven';
}

/** Make the model output safe and consistent: recompute score, fix band, drop URLs we did not see in search results. */
function normaliseAnalysis(r, searchUrls) {
  const keepUrl = (u) => {
    if (!u) return '';
    if (!searchUrls) return u; // demo data uses known, real reference URLs
    return searchUrls.has(normUrl(u)) ? u : '';
  };
  const statuses = ['confirmed', 'clear', 'vague', 'unconfirmed'];
  r.claims = (r.claims || []).map(c => ({
    ...c,
    status: statuses.includes(c.status) ? c.status : 'unconfirmed',
    sources: (c.sources || []).map(s => ({ title: s.title || s.url, url: keepUrl(s.url) })).filter(s => s.title || s.url)
  }));
  if (r.has_claims === false || !r.claims.length) {
    r.has_claims = false; r.green_score = null; r.band = 'none';
  } else {
    const b = r.breakdown || {};
    r.breakdown = { clarity: clamp(b.clarity, 0, 20), proof: clamp(b.proof, 0, 35), threshold: clamp(b.threshold, 0, 25), record: clamp(b.record, 0, 20) };
    r.green_score = r.breakdown.clarity + r.breakdown.proof + r.breakdown.threshold + r.breakdown.record;
    const regulatorRuled = r.band === 'misleading' && r.brand_history?.items?.some(i => i.url && keepUrl(i.url));
    r.band = regulatorRuled ? 'misleading' : bandFor(r.green_score);
  }
  r.brand_history = r.brand_history || { warning: false, summary: '', items: [] };
  r.brand_history.items = (r.brand_history.items || []).map(i => ({ ...i, url: keepUrl(i.url) }));
  if (searchUrls && r.brand_history.warning && !r.brand_history.items.some(i => i.url)) {
    // A warning must be backed by a real source.
    r.brand_history.warning = false;
  }
  r.alternatives = (r.alternatives || []).slice(0, 3).map(a => ({ ...a, url: keepUrl(a.url), score_estimate: a.score_estimate == null ? null : clamp(a.score_estimate, 0, 100) }));
  if (r.green_score != null && r.green_score >= 70) r.alternatives = r.alternatives.filter(a => (a.score_estimate || 0) > r.green_score);
  r.terms = r.terms || [];
  r.issues = r.issues || [];
  r.checked_against = r.checked_against || [];
  return r;
}

function normaliseAdvertiser(r) {
  r.credibility_score = clamp(r.credibility_score, 0, 100);
  r.band = r.credibility_score >= 70 ? 'credible' : r.credibility_score >= 45 ? 'needs_work' : 'risky';
  r.issues = (r.issues || []).map(i => ({ ...i, status: ['confirmed', 'clear', 'vague', 'unconfirmed'].includes(i.status) ? i.status : 'vague' }));
  r.certifications = r.certifications || [];
  r.steps = r.steps || [];
  return r;
}

function userContent({ text, url, title, image }) {
  const parts = [];
  if (image?.data) {
    parts.push({ type: 'image', source: { type: 'base64', media_type: image.mediaType || 'image/jpeg', data: image.data.replace(/^data:image\/\w+;base64,/, '') } });
  }
  let t = '';
  if (url) t += `Source URL: ${url}\n`;
  if (title) t += `Page title: ${title}\n`;
  if (text) t += `Content to check:\n"""\n${String(text).slice(0, 12000)}\n"""\n`;
  if (image?.data) t += 'Read every word, number, symbol, logo and QR code text visible in the image, then check the claims.\n';
  parts.push({ type: 'text', text: t || 'No content given.' });
  return parts;
}

// ---------- API ----------
app.get('/api/health', (req, res) => {
  res.json({ ok: true, demo: !hasKey(), model: hasKey() ? MODEL : 'demo' });
});

app.post('/api/analyze', wrap(async (req, res) => {
  const { text = '', url = '', title = '', image = null, mode = 'shopper', lang = 'en', fast = false } = req.body || {};
  if (!text.trim() && !image) return res.status(400).json({ error: 'Nothing to check' });
  let result;
  let isDemo = !hasKey();

  if (mode === 'advertiser') {
    if (!isDemo) {
      try {
        const out = await callClaude({ system: P.ANALYZE_ADVERTISER(lang), content: userContent({ text, url, title, image }), webSearch: !fast, maxSearches: 3 });
        result = normaliseAdvertiser(parseJson(out.text));
      } catch (e) { console.error('[advertiser] falling back to demo:', e.message); isDemo = true; }
    }
    if (isDemo) result = normaliseAdvertiser(demo.demoAdvertiser({ text }));
  } else {
    if (!isDemo) {
      try {
        const out = await callClaude({ system: P.ANALYZE_SHOPPER(lang), content: userContent({ text, url, title, image }), webSearch: !fast, maxSearches: 6, maxTokens: 6000 });
        result = normaliseAnalysis(parseJson(out.text), fast ? new Set() : out.searchUrls);
      } catch (e) { console.error('[analyze] falling back to demo:', e.message); isDemo = true; }
    }
    if (isDemo) result = normaliseAnalysis(demo.demoAnalyze({ text, image }), null);
  }

  result.demo = isDemo;
  result.mode = mode;
  const h = store.add('history', { mode, url, title, text: String(text).slice(0, 500), fromImage: !!image, score: mode === 'advertiser' ? result.credibility_score : result.green_score, band: result.band, subject: result.subject || title || 'Check', result });
  result.checkId = h.id;
  res.json(result);
}));

app.post('/api/simplify', wrap(async (req, res) => {
  const { term = '', context = '', lang = 'en' } = req.body || {};
  if (!term.trim()) return res.status(400).json({ error: 'No term' });
  if (hasKey()) {
    try {
      const out = await callClaude({ system: P.SIMPLIFY(lang), content: `Term: ${term}\nWhere it appeared: ${String(context).slice(0, 600)}`, fast: true, maxTokens: 500 });
      return res.json({ ...parseJson(out.text), demo: false });
    } catch (e) { console.error('[simplify] demo fallback:', e.message); }
  }
  res.json({ ...demo.demoSimplify({ term }), demo: true });
}));

app.post('/api/chat', wrap(async (req, res) => {
  const { messages = [], lang = 'en' } = req.body || {};
  const clean = messages.filter(m => m && m.content && (m.role === 'user' || m.role === 'assistant')).slice(-12)
    .map(m => ({ role: m.role, content: String(m.content).slice(0, 4000) }));
  if (!clean.length || clean[clean.length - 1].role !== 'user') return res.status(400).json({ error: 'Send a user message' });
  if (hasKey()) {
    try {
      const out = await callClaude({ system: P.CHAT(lang), messages: clean, webSearch: true, maxSearches: 3, maxTokens: 1500 });
      const seen = new Set();
      const sources = out.citations.filter(c => !seen.has(c.url) && seen.add(c.url)).slice(0, 6);
      return res.json({ text: out.text, sources, demo: false });
    } catch (e) { console.error('[chat] demo fallback:', e.message); }
  }
  res.json({ ...demo.demoChat({ messages: clean }), demo: true });
}));

app.post('/api/complaint', wrap(async (req, res) => {
  const { snapshotId, lang = 'en', authority = 'CCPA' } = req.body || {};
  const snapshot = snapshotId ? store.get('snapshots', snapshotId) : req.body.snapshot;
  if (!snapshot) return res.status(404).json({ error: 'Snapshot not found' });
  let draft;
  if (hasKey()) {
    try {
      const payload = { url: snapshot.url, title: snapshot.title, seenAt: new Date(snapshot.createdAt).toISOString(), snapshotId: snapshot.id, sha256: snapshot.hash, text: (snapshot.text || '').slice(0, 2000), analysis: snapshot.analysis ? { subject: snapshot.analysis.subject, brand: snapshot.analysis.brand, claims: snapshot.analysis.claims, issues: snapshot.analysis.issues } : null, authority };
      const out = await callClaude({ system: P.COMPLAINT(lang), content: JSON.stringify(payload, null, 2), fast: true, maxTokens: 1500 });
      draft = parseJson(out.text);
    } catch (e) { console.error('[complaint] demo fallback:', e.message); }
  }
  if (!draft) draft = demo.demoComplaint({ snapshot, authority });
  const rec = store.add('drafts', { ...draft, authority, snapshotId: snapshot.id || null, url: snapshot.url, status: 'draft' });
  res.json(rec);
}));

// Fetch a web page's text (used when a QR code or pasted link points to a page)
app.post('/api/fetch-url', wrap(async (req, res) => {
  const { url } = req.body || {};
  let u;
  try { u = new URL(url); } catch { return res.status(400).json({ error: 'Invalid URL' }); }
  if (!/^https?:$/.test(u.protocol) || /^(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|0\.)/.test(u.hostname)) {
    return res.status(400).json({ error: 'URL not allowed' });
  }
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 15000);
  try {
    const r = await fetch(u.href, { signal: ctrl.signal, headers: { 'user-agent': 'Mozilla/5.0 (Labelled claim checker)' } });
    const html = (await r.text()).slice(0, 2_000_000);
    const title = (html.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1]?.trim() || u.hostname;
    const desc = (html.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']+)/i) || [])[1] || '';
    const text = html
      .replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<noscript[\s\S]*?<\/noscript>/gi, ' ').replace(/<[^>]+>/g, ' ')
      .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>')
      .replace(/\s+/g, ' ').trim();
    res.json({ url: u.href, title, text: (desc ? desc + '\n' : '') + text.slice(0, 12000) });
  } finally { clearTimeout(timer); }
}));

// ---------- storage ----------
app.get('/api/snapshots', (req, res) => res.json(store.list('snapshots')));
app.post('/api/snapshots', (req, res) => {
  const { url, title, text, analysis, image, source } = req.body || {};
  res.json(store.addSnapshot({ url, title, text, analysis, image, source }));
});
app.get('/api/snapshots/:id/image', (req, res) => {
  const f = store.snapshotImagePath(req.params.id);
  if (!f) return res.sendStatus(404);
  res.sendFile(f);
});
app.delete('/api/snapshots/:id', (req, res) => res.json({ ok: store.remove('snapshots', req.params.id) }));

app.get('/api/saved', (req, res) => res.json(store.list('saved')));
app.post('/api/saved', (req, res) => {
  const { url = '', title = '', subject = '', score = null, band = 'none', summary = '', mode = 'shopper', days = 30 } = req.body || {};
  const expiresAt = Date.now() + clamp(days, 1, 365) * 86400000;
  res.json(store.add('saved', { url, title, subject, score, band, summary, mode, expiresAt }));
});
app.delete('/api/saved/:id', (req, res) => res.json({ ok: store.remove('saved', req.params.id) }));

app.get('/api/drafts', (req, res) => res.json(store.list('drafts')));
app.put('/api/drafts/:id', (req, res) => {
  const { to, subject, body, status } = req.body || {};
  const rec = store.update('drafts', req.params.id, { to, subject, body, status });
  rec ? res.json(rec) : res.sendStatus(404);
});
app.delete('/api/drafts/:id', (req, res) => res.json({ ok: store.remove('drafts', req.params.id) }));

app.get('/api/history', (req, res) => res.json(store.list('history').map(({ result, ...h }) => h)));
app.get('/api/history/:id', (req, res) => {
  const h = store.get('history', req.params.id);
  h ? res.json(h) : res.sendStatus(404);
});
app.delete('/api/all', (req, res) => { store.clearAll(); res.json({ ok: true }); });

app.listen(PORT, () => {
  console.log(`\n  Labelled is running: http://localhost:${PORT}`);
  console.log(hasKey() ? `  Live mode with ${MODEL} + web search\n` : '  DEMO mode (no ANTHROPIC_API_KEY): sample results\n');
});
