// Labelled API and website. Used by server.js (local, Windows app) and netlify/functions/api.js (Netlify).
const path = require('path');
const fs = require('fs');

// Load .env without extra packages
(function loadEnv() {
  // LABELLED_ENV_FILE is set by the Windows app (its settings file); otherwise server/.env
  for (const f of [process.env.LABELLED_ENV_FILE, path.join(__dirname, '.env')]) {
    if (!f || !fs.existsSync(f)) continue;
    for (const line of fs.readFileSync(f, 'utf8').split(/\r?\n/)) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
      if (m && m[2].trim() && !process.env[m[1]]) process.env[m[1]] = m[2].trim().replace(/^["']|["']$/g, '');
    }
  }
})();

if (process.argv.includes('--demo')) process.env.DEMO = '1';

const express = require('express');
const { callClaude, parseJson, hasKey, normUrl, modelName } = require('./lib/claude');
const P = require('./lib/prompts');
const demo = require('./lib/demo');
const store = require('./lib/store');

const app = express();
// On Netlify, long AI calls run as background jobs (normal function requests are cut off after about 10 seconds).
const JOBS = process.env.LABELLED_JOBS === '1';

// Netlify may pass the function path; route it like /api/...
app.use((req, res, next) => {
  if (req.url.startsWith('/.netlify/functions/api')) req.url = '/api' + req.url.slice('/.netlify/functions/api'.length);
  next();
});

app.use(express.json({ limit: '20mb' }));
app.use((req, res, next) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Headers', 'content-type, authorization, x-profile');
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,DELETE,OPTIONS');
  if (req.method === 'OPTIONS') return res.sendStatus(204);
  next();
});

const WEB = path.join(__dirname, '..', 'web');
app.use(express.static(WEB, { setHeaders: (res) => res.setHeader('Cache-Control', 'no-cache') }));

const wrap = (fn) => (req, res) => fn(req, res).catch(err => {
  console.error('[error]', err.message);
  res.status(500).json({ error: err.message });
});

// ---------- accounts ----------
const PROFILES = ['shopper', 'advertiser'];
app.use((req, res, next) => {
  const h = req.headers.authorization || '';
  const token = h.startsWith('Bearer ') ? h.slice(7) : (req.query.token || '');
  req.token = token;
  req.user = store.userForToken(token);
  const p = String(req.headers['x-profile'] || req.query.profile || '');
  req.profile = PROFILES.includes(p) ? p : (req.user?.profile || 'shopper');
  next();
});
const auth = (req, res, next) => req.user ? next() : res.status(401).json({ error: 'login' });
const own = (req) => ({ owner: req.user.id, profile: req.profile });

app.post('/api/auth/signup', (req, res) => {
  const { name = '', email = '', password = '', company = '', profile = 'shopper' } = req.body || {};
  if (!name.trim() || !/^\S+@\S+\.\S+$/.test(email) || String(password).length < 6) return res.status(400).json({ error: 'fields' });
  if (store.findUserByEmail(email)) return res.status(409).json({ error: 'exists' });
  const u = store.createUser({ name, email, password, company, profile: PROFILES.includes(profile) ? profile : 'shopper' });
  res.json({ token: store.createSession(u.id), user: store.publicUser(u) });
});
app.post('/api/auth/login', (req, res) => {
  const { email = '', password = '' } = req.body || {};
  const u = store.findUserByEmail(email);
  if (!u || !store.checkPassword(u, password)) return res.status(401).json({ error: 'wrong' });
  res.json({ token: store.createSession(u.id), user: store.publicUser(u) });
});
app.get('/api/auth/me', auth, (req, res) => res.json({ user: store.publicUser(req.user) }));
app.put('/api/auth/me', auth, (req, res) => {
  const { name, company, profile } = req.body || {};
  const patch = { name, company };
  if (PROFILES.includes(profile)) patch.profile = profile;
  res.json({ user: store.publicUser(store.updateUser(req.user.id, patch)) });
});
app.post('/api/auth/logout', (req, res) => { if (req.token) store.endSession(req.token); res.json({ ok: true }); });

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
  r.food = normaliseFood(r.food);
  r.issues = r.issues || [];
  r.checked_against = r.checked_against || [];
  return r;
}

function normaliseFood(f) {
  if (!f || typeof f !== 'object' || Array.isArray(f)) return null;
  const num = (v) => (v === '' || v == null || isNaN(Number(v)) ? null : Number(v));
  f.nutrition = (Array.isArray(f.nutrition) ? f.nutrition : []).filter(n => n && n.name).slice(0, 14).map(n => ({ key: String(n.key || 'other').toLowerCase(), name: String(n.name), value: num(n.value), unit: n.unit || '' }));
  f.ingredients = (Array.isArray(f.ingredients) ? f.ingredients : []).map(String).slice(0, 40);
  f.additives = (Array.isArray(f.additives) ? f.additives : []).slice(0, 20);
  f.standards = (Array.isArray(f.standards) ? f.standards : []).slice(0, 12);
  if (f.key_ingredient && typeof f.key_ingredient === 'object') {
    f.key_ingredient.percent = num(f.key_ingredient.percent);
    f.key_ingredient.min_required = num(f.key_ingredient.min_required);
    if (!f.key_ingredient.name) f.key_ingredient = null;
  } else f.key_ingredient = null;
  f.sugar_g_per_pack = num(f.sugar_g_per_pack);
  f.sugar_tsp_per_pack = num(f.sugar_tsp_per_pack);
  if (f.sugar_g_per_pack != null && f.sugar_tsp_per_pack == null) f.sugar_tsp_per_pack = Math.round(f.sugar_g_per_pack / 4);
  if (f.sugar_tsp_per_pack != null) f.sugar_tsp_per_pack = Math.round(f.sugar_tsp_per_pack);
  f.is_drink = f.is_drink === true || /ml|drink|juice|beverage/i.test(String(f.basis || '') + ' ' + String(f.type || ''));
  return f;
}

function normaliseAdvertiser(r, searchUrls) {
  r.credibility_score = clamp(r.credibility_score, 0, 100);
  r.band = r.credibility_score >= 70 ? 'credible' : r.credibility_score >= 45 ? 'needs_work' : 'risky';
  r.issues = (r.issues || []).map(i => ({ ...i, status: ['confirmed', 'clear', 'vague', 'unconfirmed'].includes(i.status) ? i.status : 'vague' }));
  r.certifications = (r.certifications || []).map(c => ({ ...c, url: c.url && (!searchUrls || searchUrls.has(normUrl(c.url))) ? c.url : '' }));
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

function historyRecord(owner, profile, { mode, url, title, text, image }, result) {
  return {
    owner, profile, mode, url, title, text: String(text || '').slice(0, 500), fromImage: !!image,
    score: mode === 'advertiser' ? result.credibility_score : result.green_score,
    band: result.band, subject: result.subject || (mode === 'advertiser' ? (String(text || '').replace(/\s+/g, ' ').slice(0, 70) || (image ? 'Ad image' : 'Ad check')) : title || 'Check'),
    summary: result.summary || '', claimCount: (mode === 'advertiser' ? result.issues : result.claims)?.length || 0,
    warning: !!result.brand_history?.warning, result
  };
}

// ---------- API ----------
app.get('/api/health', (req, res) => {
  res.json({ ok: true, version: 5, demo: !hasKey(), model: hasKey() ? modelName() : 'demo', storage: store.BLOBS ? 'netlify' : 'file', jobs: JOBS });
});

// ---------- background jobs ----------
const jobId = () => require('crypto').randomBytes(12).toString('hex');
/** Queue a long AI task and start the Netlify background function; the client polls /api/jobs/:id. */
async function enqueue(req, res, kind, input) {
  const id = jobId();
  await store.putJob(id, { status: 'pending', kind, input, userId: req.user ? req.user.id : null, profile: req.profile, createdAt: Date.now() });
  const base = process.env.URL || ('https://' + req.get('host'));
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 5000);
  try {
    const r = await fetch(base + '/.netlify/functions/job-background', { method: 'POST', signal: ctrl.signal, headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id }) });
    if (!r.ok && r.status !== 202) throw new Error('trigger ' + r.status);
  } catch (e) {
    console.error('[jobs] could not start background job:', e.message);
    await store.putJob(id, { status: 'error', kind, error: 'Could not start the check. Please try again.' });
  } finally { clearTimeout(timer); }
  res.json({ job: id });
}
const CORES = {};
/** Run a queued job (called by the background function). */
async function runJob(id) {
  const job = await store.getJob(id);
  if (!job || job.status !== 'pending') return;
  await store.putJob(id, { ...job, status: 'running' });
  try {
    const user = job.userId ? store.findUserById(job.userId) : null;
    const result = await CORES[job.kind](job.input, user, job.profile);
    await store.putJob(id, { status: 'done', kind: job.kind, userId: job.userId, result });
  } catch (e) {
    await store.putJob(id, { status: 'error', kind: job.kind, userId: job.userId, error: e.message || 'error' });
  }
}
app.get('/api/jobs/:id', wrap(async (req, res) => {
  const job = await store.getJob(req.params.id);
  if (!job) return res.status(404).json({ error: 'job_not_found' });
  if (job.status === 'pending' && Date.now() - (job.createdAt || 0) > 45000) {
    return res.json({ status: 'error', error: 'The check did not start. Please try again.' });
  }
  if (job.userId && (!req.user || req.user.id !== job.userId)) return res.status(403).json({ error: 'forbidden' });
  res.json({ status: job.status, result: job.result, error: job.error });
}));
const live = () => JOBS && hasKey();

// ---------- saving API credits ----------
const sha = (x) => require('crypto').createHash('sha256').update(x).digest('hex');
/** Same content, mode and language => same cache key, so it is only sent to the AI once. */
function analyzeKey(b) {
  const img = b.image && b.image.data ? sha(String(b.image.data)) : '';
  return 'a_' + sha(JSON.stringify([b.mode || 'shopper', b.lang || 'en', !!b.fast, String(b.text || '').trim(), b.url || '', img]));
}
function recordHistory(user, body, result) {
  if (!user) return result;
  const { mode = 'shopper', url = '', title = '', text = '', image = null } = body || {};
  const h = store.add('history', historyRecord(user.id, mode === 'advertiser' ? 'advertiser' : 'shopper', { mode, url, title, text, image }, result));
  result.checkId = h.id;
  return result;
}
const LIMIT_MSG = 'Daily limit for live AI checks reached. Try again tomorrow, or ask the site owner to raise LIVE_LIMIT_PER_USER.';
const who = (req) => (req.user ? req.user.id : 'ip:' + (req.headers['x-nf-client-connection-ip'] || req.ip || ''));

app.post('/api/analyze', wrap(async (req, res) => {
  const { text = '', image = null } = req.body || {};
  if (!String(text).trim() && !image) return res.status(400).json({ error: 'Nothing to check' });
  if (hasKey()) {
    const hit = await store.cacheGet(analyzeKey(req.body));
    if (hit) return res.json(recordHistory(req.user, req.body, { ...hit, cached: true }));
    if (!store.allowLive(who(req))) return res.status(429).json({ error: LIMIT_MSG });
  }
  if (live()) return enqueue(req, res, 'analyze', req.body);
  res.json(await CORES.analyze(req.body, req.user));
}));
CORES.analyze = async (body, user) => {
  const { text = '', url = '', title = '', image = null, mode = 'shopper', lang = 'en', fast = false } = body || {};
  let result;
  let isDemo = !hasKey();

  if (mode === 'advertiser') {
    if (!isDemo) {
      try {
        const out = await callClaude({ system: P.ANALYZE_ADVERTISER(lang), content: userContent({ text, url, title, image }), webSearch: !fast, maxSearches: 3 });
        result = normaliseAdvertiser(parseJson(out.text), fast ? new Set() : out.searchUrls);
      } catch (e) { console.error('[advertiser] falling back to demo:', e.message); isDemo = true; }
    }
    if (isDemo) result = normaliseAdvertiser(demo.demoAdvertiser({ text }), null);
  } else {
    if (!isDemo) {
      try {
        const out = await callClaude({ system: P.ANALYZE_SHOPPER(lang), content: userContent({ text, url, title, image }), webSearch: !fast, maxSearches: 6, maxTokens: 8000 });
        result = normaliseAnalysis(parseJson(out.text), fast ? new Set() : out.searchUrls);
      } catch (e) { console.error('[analyze] falling back to demo:', e.message); isDemo = true; }
    }
    if (isDemo) result = normaliseAnalysis(demo.demoAnalyze({ text, title, image }), null);
  }

  result.demo = isDemo;
  result.mode = mode;
  if (!isDemo) await store.cacheSet(analyzeKey(body), result);
  return recordHistory(user, body, result);
};

app.post('/api/simplify', wrap(async (req, res) => {
  const { term = '', context = '', lang = 'en' } = req.body || {};
  if (!term.trim()) return res.status(400).json({ error: 'No term' });
  // Common labels (GOTS, FSC, carbon neutral...) come from the built-in glossary: no AI call needed.
  const local = demo.demoSimplify({ term });
  if (local.type !== 'other' && (lang === 'en' || !hasKey())) return res.json({ ...local, demo: !hasKey(), source: 'glossary' });
  if (hasKey()) {
    const key = 's_' + sha(JSON.stringify([lang, term.trim().toLowerCase()]));
    const hit = await store.cacheGet(key);
    if (hit) return res.json({ ...hit, cached: true });
    if (!store.allowLive(who(req))) return res.status(429).json({ error: LIMIT_MSG });
    try {
      const out = await callClaude({ system: P.SIMPLIFY(lang), content: `Term: ${term}\nWhere it appeared: ${String(context).slice(0, 600)}`, fast: true, maxTokens: 500 });
      const r = { ...parseJson(out.text), demo: false };
      await store.cacheSet(key, r);
      return res.json(r);
    } catch (e) { console.error('[simplify] demo fallback:', e.message); }
  }
  res.json({ ...demo.demoSimplify({ term }), demo: true });
}));

const cleanChat = (messages) => (Array.isArray(messages) ? messages : []).filter(m => m && m.content && (m.role === 'user' || m.role === 'assistant')).slice(-12)
  .map(m => ({ role: m.role, content: String(m.content).slice(0, 4000) }));
app.post('/api/chat', wrap(async (req, res) => {
  const clean = cleanChat((req.body || {}).messages);
  if (!clean.length || clean[clean.length - 1].role !== 'user') return res.status(400).json({ error: 'Send a user message' });
  if (hasKey()) {
    const hit = await store.cacheGet(chatKey(req.body));
    if (hit) return res.json({ ...hit, cached: true });
    if (!store.allowLive(who(req))) return res.status(429).json({ error: LIMIT_MSG });
  }
  if (live()) return enqueue(req, res, 'chat', req.body);
  res.json(await CORES.chat(req.body));
}));
const chatKey = (b) => 'c_' + sha(JSON.stringify([(b || {}).lang || 'en', cleanChat((b || {}).messages).slice(-4)]));
CORES.chat = async (body) => {
  const { lang = 'en' } = body || {};
  const clean = cleanChat((body || {}).messages);
  if (hasKey()) {
    try {
      // web search in chat only when CHAT_SEARCH=1 (each search uses extra API credit)
      const out = await callClaude({ system: P.CHAT(lang), messages: clean, webSearch: process.env.CHAT_SEARCH === '1', maxSearches: 2, maxTokens: 1200 });
      const seen = new Set();
      const sources = out.citations.filter(c => !seen.has(c.url) && seen.add(c.url)).slice(0, 6);
      const r = { text: out.text, sources, demo: false };
      await store.cacheSet(chatKey(body), r);
      return r;
    } catch (e) { console.error('[chat] demo fallback:', e.message); }
  }
  return { ...demo.demoChat({ messages: clean }), demo: true };
};

app.post('/api/complaint', auth, wrap(async (req, res) => {
  const { snapshotId } = req.body || {};
  if (!store.get('snapshots', snapshotId, req.user.id)) return res.status(404).json({ error: 'Snapshot not found' });
  if (hasKey() && !store.allowLive(who(req))) return res.status(429).json({ error: LIMIT_MSG });
  if (live()) return enqueue(req, res, 'complaint', req.body);
  res.json(await CORES.complaint(req.body, req.user, req.profile));
}));
CORES.complaint = async (body, user, profile) => {
  const { snapshotId, lang = 'en', authority = 'CCPA' } = body || {};
  const snapshot = store.get('snapshots', snapshotId, user.id);
  if (!snapshot) throw new Error('Snapshot not found');
  let draft;
  if (hasKey()) {
    try {
      const payload = { url: snapshot.url, title: snapshot.title, seenAt: new Date(snapshot.createdAt).toISOString(), snapshotId: snapshot.id, sha256: snapshot.hash, text: (snapshot.text || '').slice(0, 2000), analysis: snapshot.analysis ? { subject: snapshot.analysis.subject, brand: snapshot.analysis.brand, claims: snapshot.analysis.claims, issues: snapshot.analysis.issues } : null, authority };
      const out = await callClaude({ system: P.COMPLAINT(lang), content: JSON.stringify(payload, null, 2), fast: true, maxTokens: 1500 });
      draft = parseJson(out.text);
    } catch (e) { console.error('[complaint] demo fallback:', e.message); }
  }
  if (!draft) draft = demo.demoComplaint({ snapshot, authority });
  return store.add('drafts', { ...draft, owner: user.id, profile, authority, snapshotId: snapshot.id || null, url: snapshot.url, status: 'draft' });
};

// Fetch a web page's text (used when a QR code or pasted link points to a page)
app.post('/api/fetch-url', wrap(async (req, res) => {
  const { url } = req.body || {};
  let u;
  try { u = new URL(url); } catch { return res.status(400).json({ error: 'Invalid URL' }); }
  if (!/^https?:$/.test(u.protocol) || /^(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|0\.)/.test(u.hostname)) {
    return res.status(400).json({ error: 'URL not allowed' });
  }
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), JOBS ? 7000 : 15000);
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

// ---------- storage (always scoped to the signed-in account and its current profile) ----------
app.get('/api/snapshots', auth, (req, res) => res.json(store.list('snapshots', req.user.id, req.profile)));
app.post('/api/snapshots', auth, (req, res) => {
  const { url, title, text, analysis, image, source } = req.body || {};
  res.json(store.addSnapshot({ ...own(req), url, title, text, analysis, image, source }));
});
app.get('/api/snapshots/:id/image', auth, wrap(async (req, res) => {
  if (!store.get('snapshots', req.params.id, req.user.id)) return res.sendStatus(404);
  const buf = await store.snapshotImage(req.params.id);
  if (!buf) return res.sendStatus(404);
  res.type('image/jpeg').send(buf);
}));
app.delete('/api/snapshots/:id', auth, (req, res) => res.json({ ok: store.remove('snapshots', req.params.id, req.user.id) }));

app.get('/api/saved', auth, (req, res) => res.json(store.list('saved', req.user.id, req.profile)));
app.post('/api/saved', auth, (req, res) => {
  const { url = '', title = '', subject = '', score = null, band = 'none', summary = '', mode = 'shopper', days = 30, checkId = null } = req.body || {};
  const expiresAt = Date.now() + clamp(days, 1, 365) * 86400000;
  res.json(store.add('saved', { ...own(req), url, title, subject, score, band, summary, mode, checkId, expiresAt }));
});
app.delete('/api/saved/:id', auth, (req, res) => res.json({ ok: store.remove('saved', req.params.id, req.user.id) }));

app.get('/api/drafts', auth, (req, res) => res.json(store.list('drafts', req.user.id, req.profile)));
app.put('/api/drafts/:id', auth, (req, res) => {
  const { to, subject, body, status } = req.body || {};
  const rec = store.update('drafts', req.params.id, req.user.id, { to, subject, body, status });
  rec ? res.json(rec) : res.sendStatus(404);
});
app.delete('/api/drafts/:id', auth, (req, res) => res.json({ ok: store.remove('drafts', req.params.id, req.user.id) }));

app.get('/api/history', auth, (req, res) => res.json(store.list('history', req.user.id, req.profile).map(({ result, ...h }) => h)));
app.get('/api/history/:id', auth, (req, res) => {
  const h = store.get('history', req.params.id, req.user.id);
  h ? res.json(h) : res.sendStatus(404);
});
app.delete('/api/all', auth, (req, res) => { store.clearOwner(req.user.id); res.json({ ok: true }); });

// ---------- shareable reports (used by the extension's WhatsApp / Gmail / PDF buttons) ----------
app.post('/api/reports', (req, res) => {
  const { data, meta = {} } = req.body || {};
  if (!data || typeof data !== 'object') return res.status(400).json({ error: 'No report data' });
  const clean = JSON.parse(JSON.stringify(data));
  const m = { url: String(meta.url || '').slice(0, 2000), title: String(meta.title || '').slice(0, 300), text: String(meta.text || '').slice(0, 3000), fromImage: !!meta.fromImage, when: Number(meta.when) || Date.now(), snapshot: meta.snapshot || null, user: req.user ? req.user.name : String(meta.user || '').slice(0, 60) };
  const rec = store.addReport({ owner: req.user ? req.user.id : null, data: clean, meta: m });
  res.json({ id: rec.id });
});
app.get('/api/reports/:id', (req, res) => {
  const r = store.getReport(req.params.id);
  r ? res.json({ id: r.id, data: r.data, meta: r.meta, createdAt: r.createdAt }) : res.status(404).json({ error: 'not_found' });
});

// ---------- demo accounts so judges can try it in one click ----------
const DEMO_ACCOUNTS = [
  { name: 'Priya Sharma', email: 'priya@demo.labelled', password: 'demo1234', profile: 'shopper', company: '' },
  { name: 'Arjun Mehta', email: 'arjun@demo.labelled', password: 'demo1234', profile: 'advertiser', company: 'Terra & Co. (sample brand)' }
];
function seedDemoAccounts() {
  const H = 3600000, now = Date.now();
  for (const a of DEMO_ACCOUNTS) {
    if (store.findUserByEmail(a.email)) continue;
    const u = store.createUser(a);
    if (a.profile === 'shopper') {
      const items = [
        ['Packaged drinking water, 500 ml PET bottle. 100% recyclable bottle. Crush the bottle after use. PWM Reg. No. printed on label.', '', 'Label photo', true, 30],
        ['Terra & Co. Organic Crew Tee. 100% Organic Cotton. GOTS certified, licence DEMO-1042. Eco-friendly dyes.', 'https://shop.example.com/terra-organic-tee', 'Terra & Co. Organic Crew Tee', false, 20],
        ['Vireo Active Recycled Running Jacket. Eco-friendly, planet-positive fabric. Made with recycled polyester. Carbon neutral delivery.', 'https://shop.example.com/vireo-running-jacket', 'Vireo Active Recycled Running Jacket', false, 2]
      ];
      for (const [text, url, title, fromImage, hoursAgo] of items) {
        const r = normaliseAnalysis(demo.demoAnalyze({ text: fromImage ? 'bottle' : text }), null);
        r.demo = true; r.mode = 'shopper';
        const h = store.add('history', { ...historyRecord(u.id, 'shopper', { mode: 'shopper', url, title, text, image: fromImage }, r), createdAt: now - hoursAgo * H });
        if (!fromImage) store.add('saved', { owner: u.id, profile: 'shopper', url, title, subject: r.subject, score: r.green_score, band: r.band, summary: r.summary, mode: 'shopper', checkId: h.id, createdAt: now - hoursAgo * H, expiresAt: now + (hoursAgo > 10 ? 4 : 12) * 86400000 });
      }
    } else {
      const ads = [
        ['Introducing our 100% sustainable, eco-friendly sneakers. Natural, chemical-free and carbon neutral, so you can run green.', 26],
        ['Our crew tee is made with 100% GOTS-certified organic cotton (licence DEMO-1042), dyed with OEKO-TEX Standard 100 tested dyes. Details and certificates: scan the QR code.', 3]
      ];
      for (const [text, hoursAgo] of ads) {
        const r = normaliseAdvertiser(demo.demoAdvertiser({ text }), null);
        r.demo = true; r.mode = 'advertiser';
        const h = store.add('history', { ...historyRecord(u.id, 'advertiser', { mode: 'advertiser', url: '', title: 'Ad check', text }, r), createdAt: now - hoursAgo * H });
        if (hoursAgo > 10) store.add('saved', { owner: u.id, profile: 'advertiser', url: '', title: 'Ad check', subject: text.slice(0, 60) + '…', score: r.credibility_score, band: r.band, summary: r.summary, mode: 'advertiser', checkId: h.id, createdAt: now - hoursAgo * H, expiresAt: now + 6 * 86400000 });
      }
    }
  }
}
store.onLoad(seedDemoAccounts);
app.get('/api/demo-accounts', (req, res) => res.json(DEMO_ACCOUNTS.map(({ password, ...a }) => ({ ...a, password }))));

// Unknown API paths and unexpected errors always answer in JSON, so the website can show a clear message
app.use('/api', (req, res) => res.status(404).json({ error: 'not_found' }));
app.use((err, req, res, next) => { console.error('[error]', err.message); res.status(500).json({ error: err.message || 'server_error' }); });

module.exports = { app, runJob, store };
