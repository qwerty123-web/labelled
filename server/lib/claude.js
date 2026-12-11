// Thin wrapper around the Claude Messages API (no SDK needed, Node 18+ has fetch).

const API_URL = 'https://api.anthropic.com/v1/messages';
const MODEL = process.env.CLAUDE_MODEL || 'claude-sonnet-5-5';
const FAST_MODEL = process.env.CLAUDE_FAST_MODEL || 'claude-haiku-5-5';

function hasKey() {
  return !!process.env.ANTHROPIC_API_KEY && process.env.DEMO !== '1';
}

/**
 * Call Claude.
 * @returns {Promise<{text: string, searchUrls: Set<string>, citations: Array<{url,title}>}>}
 */
async function callClaude({ system, content, messages, fast = false, webSearch = false, maxTokens = 4000, maxSearches = 5 }) {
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

module.exports = { callClaude, parseJson, hasKey, normUrl, MODEL, FAST_MODEL };
