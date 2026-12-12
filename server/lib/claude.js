// Thin wrapper around the AI model (no SDK needed, Node 18+ has fetch).
// Uses Claude when ANTHROPIC_API_KEY is set, otherwise Gemini when GEMINI_API_KEY is set.
// Force one with AI_PROVIDER=claude or AI_PROVIDER=gemini.

const API_URL = 'https://api.anthropic.com/v1/messages';
const MODEL = process.env.CLAUDE_MODEL || 'claude-sonnet-5-5';
const FAST_MODEL = process.env.CLAUDE_FAST_MODEL || 'claude-haiku-5-5';
const GEMINI_URL = 'https://generativelanguage.googleapis.com/v1beta/models/';

function provider() {
  const p = String(process.env.AI_PROVIDER || '').toLowerCase();
  if (p === 'gemini' && process.env.GEMINI_API_KEY) return 'gemini';
  if (p === 'claude' && process.env.ANTHROPIC_API_KEY) return 'claude';
  if (process.env.ANTHROPIC_API_KEY) return 'claude';
  if (process.env.GEMINI_API_KEY) return 'gemini';
  return null;
}
function geminiModel(fast) {
  return fast ? (process.env.GEMINI_FAST_MODEL || process.env.GEMINI_MODEL || 'gemini-flash-lite-latest') : (process.env.GEMINI_MODEL || 'gemini-flash-latest');
}
function modelName() { return provider() === 'gemini' ? geminiModel(false) : MODEL; }

function hasKey() {
  return !!provider() && process.env.DEMO !== '1';
}

/**
 * Call Claude.
 * @returns {Promise<{text: string, searchUrls: Set<string>, citations: Array<{url,title}>}>}
 */
async function callClaude(opts) {
  if (provider() === 'gemini') return callGemini(opts);
  return callAnthropic(opts);
}

async function callAnthropic({ system, content, messages, fast = false, webSearch = false, maxTokens = 4000, maxSearches = 5 }) {
  const msgs = messages ? [...messages] : [{ role: 'user', content }];
  const body = {
    model: fast ? FAST_MODEL : MODEL,
    max_tokens: maxTokens,
    system,
    messages: msgs
  };
  if (webSearch) {
    body.tools = [{ type: 'web_search_20250305', name: 'web_search', max_uses: maxSearches }];
  }

  const searchUrls = new Set();
  const citations = [];
  let text = '';

  // Server tools can pause a long turn; continue up to 3 times.
  for (let round = 0; round < 4; round++) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 120000);
    let res;
    try {
      res = await fetch(API_URL, {
        method: 'POST',
        signal: ctrl.signal,
        headers: {
          'content-type': 'application/json',
          'x-api-key': process.env.ANTHROPIC_API_KEY,
          'anthropic-version': '2023-06-01'
        },
        body: JSON.stringify(body)
      });
    } finally {
      clearTimeout(timer);
    }
    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`Claude API ${res.status}: ${errText.slice(0, 400)}`);
    }
    const data = await res.json();

    for (const block of data.content || []) {
      if (block.type === 'web_search_tool_result' && Array.isArray(block.content)) {
        for (const r of block.content) if (r.url) searchUrls.add(normUrl(r.url));
      }
      if (block.type === 'text') {
        text += block.text;
        for (const c of block.citations || []) {
          if (c.url) {
            searchUrls.add(normUrl(c.url));
            citations.push({ url: c.url, title: c.title || c.url });
          }
        }
      }
    }

    if (data.stop_reason === 'pause_turn') {
      body.messages = [...body.messages, { role: 'assistant', content: data.content }];
      continue;
    }
    break;
  }
  return { text, searchUrls, citations };
}

// ---------- Gemini ----------
function toGeminiParts(content) {
  if (typeof content === 'string') return [{ text: content }];
  return (content || []).map(b => {
    if (b.type === 'image' && b.source) return { inline_data: { mime_type: b.source.media_type || 'image/jpeg', data: b.source.data } };
    if (b.type === 'text') return { text: b.text || '' };
    return { text: typeof b === 'string' ? b : JSON.stringify(b) };
  });
}

/** Grounding links are Google redirect URLs; resolve them so evidence links point at the real pages. */
async function resolveRedirect(u) {
  if (!/grounding-api-redirect|vertexaisearch\.cloud\.google\.com/.test(u)) return u;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 6000);
  try {
    const r = await fetch(u, { method: 'GET', redirect: 'manual', signal: ctrl.signal });
    return r.headers.get('location') || u;
  } catch { return u; } finally { clearTimeout(timer); }
}

async function geminiRequest(model, body) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 120000);
  try {
    return await fetch(GEMINI_URL + encodeURIComponent(model) + ':generateContent', {
      method: 'POST',
      signal: ctrl.signal,
      headers: { 'content-type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY },
      body: JSON.stringify(body)
    });
  } finally { clearTimeout(timer); }
}

async function callGemini({ system, content, messages, fast = false, webSearch = false, maxTokens = 4000 }) {
  const contents = messages
    ? messages.map(m => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: toGeminiParts(m.content) }))
    : [{ role: 'user', parts: toGeminiParts(content) }];
  const body = {
    system_instruction: { parts: [{ text: system || '' }] },
    contents,
    // thinking models spend output tokens on thinking, so leave room
    generationConfig: { maxOutputTokens: Math.max(8192, maxTokens * 2), temperature: 0.3 }
  };
  const model = geminiModel(fast);
  if (webSearch) body.tools = [{ google_search: {} }];
  let res = await geminiRequest(model, body);
  if (!res.ok && webSearch && res.status === 400) {
    // e.g. search grounding not available on this key's tier: answer without search rather than fail
    const first = await res.text();
    console.warn('[gemini] search grounding failed, retrying without it:', res.status, first.slice(0, 200));
    delete body.tools;
    res = await geminiRequest(model, body);
  }
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Gemini API ${res.status}: ${errText.slice(0, 400)}`);
  }
  const data = await res.json();
  const cand = (data.candidates || [])[0] || {};
  const text = ((cand.content && cand.content.parts) || []).filter(p => p.text && !p.thought).map(p => p.text).join('');
  if (!text) throw new Error('Gemini returned no text' + (cand.finishReason ? ` (${cand.finishReason})` : ''));
  const chunks = ((cand.groundingMetadata && cand.groundingMetadata.groundingChunks) || []).map(c => c.web).filter(w => w && w.uri).slice(0, 15);
  const real = await Promise.all(chunks.map(w => resolveRedirect(w.uri)));
  const searchUrls = new Set();
  const citations = [];
  real.forEach((u, i) => { searchUrls.add(normUrl(u)); citations.push({ url: u, title: chunks[i].title || u }); });
  return { text, searchUrls, citations };
}

function normUrl(u) {
  try {
    const x = new URL(u);
    return (x.hostname.replace(/^www\./, '') + x.pathname.replace(/\/$/, '')).toLowerCase();
  } catch { return String(u).toLowerCase(); }
}

/** Pull the first JSON object out of a model reply. */
function parseJson(text) {
  if (!text) throw new Error('Empty reply');
  let t = text.trim().replace(/^```(?:json)?/i, '').replace(/```$/, '').trim();
  const start = t.indexOf('{');
  const end = t.lastIndexOf('}');
  if (start === -1 || end === -1) throw new Error('No JSON in reply');
  return JSON.parse(t.slice(start, end + 1));
}

module.exports = { callClaude, parseJson, hasKey, normUrl, provider, modelName, MODEL, FAST_MODEL };
