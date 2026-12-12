// Labelled background service worker: talks to the Labelled server, takes screenshots, handles menus and shortcuts.
const DEFAULT_SERVER = 'http://localhost:3000';

async function getServer() {
  const { server } = await chrome.storage.sync.get({ server: DEFAULT_SERVER });
  return (server || DEFAULT_SERVER).replace(/\/+$/, '');
}

function sendToTab(tabId, msg) {
  if (tabId == null) return;
  chrome.tabs.sendMessage(tabId, msg).catch(() => {});
}

chrome.runtime.onInstalled.addListener(async (details) => {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({ id: 'lb-check', title: 'Check with Labelled', contexts: ['selection', 'image', 'page'] });
  });
  if (details.reason === 'install') {
    const server = await getServer();
    chrome.tabs.create({ url: server + '/#/' });
  }
});

chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (!tab) return;
  if (info.selectionText) sendToTab(tab.id, { type: 'analyzeText', text: info.selectionText });
  else if (info.srcUrl && info.mediaType === 'image') sendToTab(tab.id, { type: 'analyzeImageUrl', srcUrl: info.srcUrl });
  else sendToTab(tab.id, { type: 'startSelect' });
});

chrome.commands.onCommand.addListener(async (cmd) => {
  if (cmd !== 'start-selection') return;
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (tab) sendToTab(tab.id, { type: 'startSelect' });
});

function bufToBase64(buf) {
  const bytes = new Uint8Array(buf);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  (async () => {
    try {
      if (msg.type === 'api') {
        const server = await getServer();
        const { auth } = await chrome.storage.local.get({ auth: null });
        const { mode } = await chrome.storage.sync.get({ mode: 'shopper' });
        const headers = { 'x-profile': (auth && auth.profile) || mode || 'shopper' };
        if (msg.body) headers['content-type'] = 'application/json';
        if (auth && auth.token) headers.authorization = 'Bearer ' + auth.token;
        let res;
        try {
          res = await fetch(server + msg.path, {
            method: msg.method || 'GET',
            headers,
            body: msg.body ? JSON.stringify(msg.body) : undefined
          });
        } catch (e) {
          return sendResponse({ ok: false, error: 'server' });
        }
        let data = await res.json().catch(() => ({}));
        if (res.status === 401 && data.error === 'login') await chrome.storage.local.remove('auth');
        // Hosted (Netlify): long AI checks run in the background; poll until the result is ready.
        if (res.ok && data && data.job && Object.keys(data).length === 1) {
          const started = Date.now();
          const jobUrl = server + '/api/jobs/' + encodeURIComponent(data.job);
          for (;;) {
            if (Date.now() - started > 5 * 60000) return sendResponse({ ok: false, error: 'timeout' });
            await new Promise(r => setTimeout(r, 2000));
            let j;
            try { j = await (await fetch(jobUrl, { headers })).json(); } catch (e) { continue; }
            if (j.status === 'done') { data = j.result; break; }
            if (j.status === 'error' || j.error) return sendResponse({ ok: false, error: j.error || 'error' });
          }
        }
        return sendResponse(res.ok ? { ok: true, data } : { ok: false, error: data.error || 'HTTP ' + res.status });
      }
      if (msg.type === 'capture') {
        const dataUrl = await chrome.tabs.captureVisibleTab(sender.tab.windowId, { format: 'jpeg', quality: 85 });
        return sendResponse({ ok: true, dataUrl });
      }
      if (msg.type === 'fetchImage') {
        const r = await fetch(msg.url);
        const type = r.headers.get('content-type') || 'image/jpeg';
        const b64 = bufToBase64(await r.arrayBuffer());
        return sendResponse({ ok: true, dataUrl: `data:${type};base64,${b64}` });
      }
      if (msg.type === 'openTab') {
        const server = await getServer();
        chrome.tabs.create({ url: msg.url.startsWith('/') ? server + msg.url : msg.url });
        return sendResponse({ ok: true });
      }
      if (msg.type === 'getServer') return sendResponse({ ok: true, server: await getServer() });
      sendResponse({ ok: false, error: 'unknown message' });
    } catch (e) {
      sendResponse({ ok: false, error: e.message });
    }
  })();
  return true; // keep the channel open for the async reply
});
