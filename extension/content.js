/* Labelled content script: double-click to start, select text or an area, get a Green Score panel. */
(() => {
  if (window.__labelledLoaded) return;
  window.__labelledLoaded = true;

  const I = window.LabelledI18n;
  const R = window.LabelledRender;
  const esc = R.esc;

  let S = { lang: 'en', theme: 'light', mode: 'shopper', activation: true, voice: false, expiry: 30, server: 'http://localhost:3000' };
  let AUTH = null; // { token, user, profile } shared with the Labelled website after login
  chrome.storage.sync.get(S, (v) => { S = { ...S, ...v }; linkWebsite(); });
  chrome.storage.local.get({ auth: null }, (v) => { AUTH = v.auth; if (AUTH && AUTH.profile) S.mode = AUTH.profile; });
  chrome.storage.onChanged.addListener((ch, area) => {
    if (area === 'local' && ch.auth) { AUTH = ch.auth.newValue || null; if (AUTH && AUTH.profile) S.mode = AUTH.profile; drawMode(); return; }
    for (const k in ch) S[k] = ch[k].newValue;
    if (AUTH && AUTH.profile) S.mode = AUTH.profile;
    if (panelEl) panelEl.setAttribute('data-theme', S.theme);
    drawMode();
  });
  function setMode(mode) {
    S.mode = mode;
    if (AUTH) { AUTH = { ...AUTH, profile: mode }; chrome.storage.local.set({ auth: AUTH }); }
    chrome.storage.sync.set({ mode });
    drawMode();
  }

  // ---------- link with the Labelled website (same account, same profile) ----------
  function linkWebsite() {
    let origin = '';
    try { origin = new URL(S.server).origin; } catch (e) { return; }
    if (location.origin !== origin) return;
    document.documentElement.dataset.labelledExt = '1';
    window.addEventListener('message', (e) => {
      if (e.source !== window || e.origin !== origin || !e.data || !e.data.__labelled) return;
      const m = e.data;
      if (m.__labelled === 'auth' && m.token) chrome.storage.local.set({ auth: { token: m.token, user: m.user || null, profile: m.profile || 'shopper' } });
      else if (m.__labelled === 'logout') chrome.storage.local.remove('auth');
      else if (m.__labelled === 'profile' && AUTH) chrome.storage.local.set({ auth: { ...AUTH, profile: m.profile } });
    });
    window.postMessage({ __labelledExt: 'ready' }, origin);
  }
  const t = (k, v) => I.t(S.lang, k, v);

  // Words and phrases that get a "simple words" tooltip on double-click
  const TERMS = ['global organic textile standard', 'global recycled standard', 'life cycle assessment', 'carbon footprint', 'carbon neutral', 'carbon negative', 'climate positive', 'net zero', 'net-zero', 'zero waste', 'plastic-free', 'plastic neutral', 'eco-friendly', 'eco friendly', 'oeko-tex', 'fair trade', 'b corp', 'eu ecolabel', 'energy star', 'iso 14001', 'scope 1', 'scope 2', 'scope 3', 'vegan leather', 'plant-based', 'gold standard', 'biodegradable', 'compostable', 'recyclable', 'recycled', 'upcycled', 'organic', 'offset', 'offsets', 'greenwashing', 'fairtrade', 'bluesign', 'ecomark', 'sustainable', 'gots', 'grs', 'rcs', 'fsc', 'pefc', 'epr', 'rpet', 'pet', 'brsr', 'esg', 'fssai', 'bee', 'lca', 'sbti', 'cdp', 'verra'];

  // ---------- shadow DOM host ----------
  let host, shadow, panelEl, tipEl, bannerEl, overlayEl;
  let lastRange = null;

  async function ensureHost() {
    if (host && document.documentElement.contains(host)) return;
    host = document.createElement('labelled-root');
    host.style.cssText = 'all: initial; position: fixed; top: 0; left: 0; width: 0; height: 0; z-index: 2147483647;';
    shadow = host.attachShadow({ mode: 'open' });
    try {
      const [ui, panel] = await Promise.all([
        fetch(chrome.runtime.getURL('ui.css')).then(r => r.text()),
        fetch(chrome.runtime.getURL('panel.css')).then(r => r.text())
      ]);
      const sheet = new CSSStyleSheet();
      sheet.replaceSync(ui + '\n' + panel);
      shadow.adoptedStyleSheets = [sheet];
    } catch (e) { console.warn('[Labelled] styles failed', e); }
    document.documentElement.appendChild(host);
  }
  const inHost = (e) => host && e.composedPath && e.composedPath().includes(host);

  function api(path, method = 'GET', body) {
    return new Promise((resolve, reject) => {
      chrome.runtime.sendMessage({ type: 'api', path, method, body }, (res) => {
        if (chrome.runtime.lastError) return reject(new Error(t('error_server')));
        if (!res || !res.ok) return reject(new Error(res && res.error === 'server' ? t('error_server') : res && res.error === 'login' ? t('login_needed') : (res && res.error) || t('error_generic')));
        resolve(res.data);
      });
    });
  }
  function bg(msg) {
    return new Promise((resolve) => chrome.runtime.sendMessage(msg, (res) => resolve(res || { ok: false })));
  }

  // ---------- panel ----------
  async function openPanel() {
    await ensureHost();
    if (panelEl && shadow.contains(panelEl)) return panelEl;
    panelEl = document.createElement('div');
    panelEl.className = 'lb-root lbx-panel';
    panelEl.setAttribute('data-theme', S.theme);
    panelEl.innerHTML = `
      <div class="lbx-head">
        <div class="lbx-logo">${R.LOGO}</div><div class="lbx-title">Labelled</div>
        <span class="lbx-live"><i></i>Live</span>
        <span class="lbx-who" hidden></span>
        <button class="lbx-mode"></button>
        <button class="lbx-x" aria-label="${esc(t('act_close'))}">×</button>
      </div>
      <div class="lbx-body"></div>
      <div class="lbx-foot"><span>${esc(t('tagline_main'))}</span><a data-open="${S.mode === 'advertiser' ? '/#/past' : '/#/locker'}">${esc(t(S.mode === 'advertiser' ? 'nav_past' : 'nav_locker'))}</a></div>`;
    shadow.appendChild(panelEl);
    const modeBtn = panelEl.querySelector('.lbx-mode');
    drawMode();
    modeBtn.onclick = () => setMode(S.mode === 'advertiser' ? 'shopper' : 'advertiser');
    panelEl.querySelector('.lbx-x').onclick = closePanel;
    panelEl.querySelector('[data-open]').onclick = (e) => bg({ type: 'openTab', url: e.target.dataset.open });
    R.bindTabs(panelEl);
    makeDraggable(panelEl, panelEl.querySelector('.lbx-head'));
    return panelEl;
  }
  function drawMode() {
    const b = panelEl && panelEl.querySelector('.lbx-mode');
    if (b) { b.textContent = S.mode === 'advertiser' ? t('mode_advertiser') : t('mode_shopper'); b.title = t('profile_label'); }
    const who = panelEl && panelEl.querySelector('.lbx-who');
    if (who) { who.textContent = AUTH && AUTH.user ? AUTH.user.name.split(/\s+/).map(x => x[0]).join('').slice(0, 2).toUpperCase() : ''; who.hidden = !(AUTH && AUTH.user); who.title = AUTH && AUTH.user ? AUTH.user.name : ''; }
  }
  function closePanel() {
    if (panelEl) panelEl.remove();
    panelEl = null;
    clearHighlights();
    if ('speechSynthesis' in window) speechSynthesis.cancel();
  }
  function panelBody() { return panelEl.querySelector('.lbx-body'); }
  function panelToast(msg) {
    if (!panelEl) return;
    const el = document.createElement('div'); el.className = 'lbx-toast'; el.textContent = msg;
    panelEl.appendChild(el); setTimeout(() => el.remove(), 2400);
  }
  function makeDraggable(el, handle) {
    handle.addEventListener('mousedown', (e) => {
      if (e.target.closest('button')) return;
      const r = el.getBoundingClientRect(); const dx = e.clientX - r.left, dy = e.clientY - r.top;
      const move = (ev) => { el.style.left = Math.max(0, ev.clientX - dx) + 'px'; el.style.top = Math.max(0, ev.clientY - dy) + 'px'; el.style.right = 'auto'; };
      const up = () => { document.removeEventListener('mousemove', move, true); document.removeEventListener('mouseup', up, true); };
      document.addEventListener('mousemove', move, true); document.addEventListener('mouseup', up, true);
      e.preventDefault();
    });
  }

  // ---------- highlights on the page ----------
  function clearHighlights() {
    if (window.CSS && CSS.highlights) ['labelled-good', 'labelled-mid', 'labelled-bad'].forEach(n => CSS.highlights.delete(n));
  }
  function highlightRange(range, band) {
    if (!range || !window.CSS || !CSS.highlights || typeof Highlight === 'undefined') return;
    clearHighlights();
    const name = band === 'proven' || band === 'credible' ? 'labelled-good' : band === 'partly' || band === 'needs_work' ? 'labelled-mid' : 'labelled-bad';
    CSS.highlights.set(name, new Highlight(range));
  }

  // ---------- analysis ----------
  async function analyze(payload, ctx) {
    stopSelect();
    const p = await openPanel();
    const body = panelBody();
    let step = 0;
    body.innerHTML = R.loading(t, 0);
    const timer = setInterval(() => { step = Math.min(2, step + 1); body.innerHTML = R.loading(t, step); }, 3000);
    try {
      const data = await api('/api/analyze', 'POST', { lang: S.lang, mode: S.mode, url: location.href, title: document.title, ...payload });
      clearInterval(timer);
      if (!panelEl) return;
      renderResult(data, ctx);
      if (ctx.range) highlightRange(ctx.range, data.band);
    } catch (e) {
      clearInterval(timer);
      if (panelEl) body.innerHTML = R.errorBox(t, e.message);
    }
  }

  function renderResult(data, ctx) {
    const body = panelBody();
    body.innerHTML = data.mode === 'advertiser' ? R.advertiser(data, t) : R.analysis(data, t);
    body.scrollTop = 0;
    const live = panelEl.querySelector('.lbx-live');
    if (live) { live.innerHTML = `<i${data.demo ? ' style="background:rgba(255,255,255,.55)"' : ''}></i>${data.demo ? 'Demo' : 'Live'}`; }
    let snapshotId = null, snapshotHash = null;
    const takeSnapshot = async () => {
      if (snapshotId) return snapshotId;
      host.style.visibility = 'hidden';
      await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
      const cap = await bg({ type: 'capture' });
      host.style.visibility = 'visible';
      const snap = await api('/api/snapshots', 'POST', { url: location.href, title: document.title, text: ctx.text || '', analysis: data, image: ctx.image || (cap.ok ? cap.dataUrl : null), source: 'extension' });
      snapshotId = snap.id;
      snapshotHash = { hash: snap.hash, at: snap.createdAt };
      return snapshotId;
    };
    body.querySelectorAll('[data-action]').forEach(btn => {
      btn.onclick = async () => {
        const a = btn.dataset.action;
        try {
          if (a === 'save') {
            await api('/api/saved', 'POST', { url: location.href, title: document.title, subject: data.subject || document.title, score: data.mode === 'advertiser' ? data.credibility_score : data.green_score, band: data.band, summary: data.summary, mode: data.mode, days: S.expiry, checkId: data.checkId || null });
            panelToast(t('saved_ok'));
          } else if (a === 'snapshot') {
            await takeSnapshot(); panelToast(t('snapshot_ok'));
          } else if (a === 'complain') {
            btn.disabled = true;
            const id = await takeSnapshot();
            const draft = await api('/api/complaint', 'POST', { snapshotId: id, lang: S.lang });
            bg({ type: 'openTab', url: '/#/locker?draft=' + draft.id });
            btn.disabled = false;
          } else if (a === 'whatsapp' || a === 'gmail' || a === 'pdf') {
            btn.disabled = true;
            const meta = { url: location.href, title: document.title, text: ctx.text || '', fromImage: !!ctx.image, when: Date.now(), user: AUTH && AUTH.user ? AUTH.user.name : '', snapshot: snapshotHash };
            const r = await api('/api/reports', 'POST', { data, meta });
            bg({ type: 'openTab', url: '/#/report?r=' + r.id + '&via=' + a });
            btn.disabled = false;
          } else if (a === 'speak') {
            speak(R.speechText(data, t));
          } else if (a === 'copyRewrite') {
            await navigator.clipboard.writeText(data.rewritten || ''); panelToast(t('copied'));
          }
        } catch (e) { panelToast(e.message); btn.disabled = false; }
      };
    });
    if (S.voice) speak(R.speechText(data, t));
  }

  function speak(text) {
    if (!('speechSynthesis' in window)) return;
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = I.speechLang(S.lang); u.rate = 0.95;
    speechSynthesis.speak(u);
  }

  // ---------- term tooltip ----------
  function findTerm(sel) {
    if (!sel || !sel.rangeCount) return null;
    const word = sel.toString().trim().toLowerCase();
    if (!word || word.length > 40) return null;
    const node = sel.anchorNode;
    const text = (node && node.textContent ? node.textContent : '').toLowerCase();
    const off = sel.anchorOffset;
    for (const term of TERMS) {
      let idx = text.indexOf(term);
      while (idx !== -1) {
        const before = text[idx - 1], after = text[idx + term.length];
        const bounded = (!before || !/[a-z0-9]/.test(before)) && (!after || !/[a-z0-9]/.test(after));
        if (bounded && off >= idx && off <= idx + term.length) return node.textContent.substr(idx, term.length);
        idx = text.indexOf(term, idx + 1);
      }
    }
    if (/^[A-Z][A-Z0-9-]{1,7}$/.test(sel.toString().trim())) return sel.toString().trim(); // acronyms like GOTS, FSC, EPR
    return null;
  }

  async function showTip(term, rect, context) {
    await ensureHost();
    hideTip();
    tipEl = document.createElement('div');
    tipEl.className = 'lb-root lbx-tip';
    tipEl.setAttribute('data-theme', S.theme);
    const top = Math.min(window.innerHeight - 240, rect.bottom + 10);
    const left = Math.max(8, Math.min(window.innerWidth - 336, rect.left));
    tipEl.style.top = top + 'px'; tipEl.style.left = left + 'px';
    tipEl.innerHTML = `<div class="lb-tip-head"><span class="lb-logo-mini">${R.LOGO}</span><b>${esc(term)}</b></div><div class="lb-spinner" style="width:22px;height:22px;border-width:3px;margin:12px 0 4px"></div>`;
    shadow.appendChild(tipEl);
    try {
      const d = await api('/api/simplify', 'POST', { term, context, lang: S.lang });
      if (!tipEl) return;
      tipEl.innerHTML = R.term(d, t) + `<div class="lbx-tip-actions"><button class="lb-btn lb-btn-primary" data-a="check">${esc(t('check_claim'))}</button><button class="lb-btn" data-a="speak">${R.ICON.speak}</button><button class="lb-btn" data-a="close">${esc(t('act_close'))}</button></div>`;
      tipEl.querySelector('[data-a="check"]').onclick = () => { hideTip(); startSelect(); };
      tipEl.querySelector('[data-a="speak"]').onclick = () => speak(`${d.term}. ${d.simple} ${d.watch_out || ''}`);
      tipEl.querySelector('[data-a="close"]').onclick = hideTip;
    } catch (e) {
      if (tipEl) tipEl.innerHTML = R.errorBox(t, e.message);
    }
  }
  function hideTip() { if (tipEl) tipEl.remove(); tipEl = null; }

  // ---------- select mode ----------
  let selecting = false, areaMode = false;
  async function startSelect() {
    await ensureHost();
    selecting = true; areaMode = false;
    document.documentElement.classList.add('labelled-selecting');
    if (bannerEl) bannerEl.remove();
    bannerEl = document.createElement('div');
    bannerEl.className = 'lbx-banner';
    bannerEl.innerHTML = `<span class="lbx-logo">${R.LOGO}</span>
      <b>${esc(t('select_hint'))}</b>
      <button data-m="text" class="on">${esc(t('select_text'))}</button>
      <button data-m="area">${esc(t('select_area'))}</button>
      <button data-m="cancel">${esc(t('cancel'))}</button>`;
    shadow.appendChild(bannerEl);
    bannerEl.querySelector('[data-m="text"]').onclick = () => setArea(false);
    bannerEl.querySelector('[data-m="area"]').onclick = () => setArea(true);
    bannerEl.querySelector('[data-m="cancel"]').onclick = stopSelect;
  }
  function setArea(on) {
    areaMode = on;
    bannerEl.querySelector('[data-m="text"]').classList.toggle('on', !on);
    bannerEl.querySelector('[data-m="area"]').classList.toggle('on', on);
    if (on) showOverlay(); else if (overlayEl) { overlayEl.remove(); overlayEl = null; }
  }
  function stopSelect() {
    selecting = false; areaMode = false;
    document.documentElement.classList.remove('labelled-selecting');
    if (bannerEl) bannerEl.remove(); bannerEl = null;
    if (overlayEl) overlayEl.remove(); overlayEl = null;
  }

  function showOverlay() {
    overlayEl = document.createElement('div');
    overlayEl.className = 'lbx-overlay';
    shadow.insertBefore(overlayEl, bannerEl);
    let start = null, rectEl = null;
    overlayEl.addEventListener('mousedown', (e) => {
      start = { x: e.clientX, y: e.clientY };
      rectEl = document.createElement('div'); rectEl.className = 'lbx-rect'; overlayEl.appendChild(rectEl);
      e.preventDefault();
    });
    overlayEl.addEventListener('mousemove', (e) => {
      if (!start) return;
      const x = Math.min(start.x, e.clientX), y = Math.min(start.y, e.clientY);
      Object.assign(rectEl.style, { left: x + 'px', top: y + 'px', width: Math.abs(e.clientX - start.x) + 'px', height: Math.abs(e.clientY - start.y) + 'px' });
    });
    overlayEl.addEventListener('mouseup', async (e) => {
      if (!start) return;
      const r = { x: Math.min(start.x, e.clientX), y: Math.min(start.y, e.clientY), w: Math.abs(e.clientX - start.x), h: Math.abs(e.clientY - start.y) };
      start = null;
      if (r.w < 20 || r.h < 20) { rectEl.remove(); return; }
      stopSelect();
      const prevPanel = panelEl ? panelEl.style.display : null;
      if (panelEl) panelEl.style.display = 'none';
      await new Promise(res => requestAnimationFrame(() => requestAnimationFrame(res)));
      const cap = await bg({ type: 'capture' });
      if (panelEl) panelEl.style.display = prevPanel || '';
      if (!cap.ok) { const p = await openPanel(); panelBody().innerHTML = R.errorBox(t, cap.error || t('error_generic')); return; }
      const dataUrl = await crop(cap.dataUrl, r);
      analyze({ image: { data: dataUrl, mediaType: 'image/jpeg' }, text: '' }, { image: dataUrl, text: '' });
    });
  }

  function crop(dataUrl, r) {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        const scale = img.naturalWidth / window.innerWidth;
        const c = document.createElement('canvas');
        const maxSide = 1600;
        const k = Math.min(1, maxSide / Math.max(r.w * scale, r.h * scale));
        c.width = Math.round(r.w * scale * k); c.height = Math.round(r.h * scale * k);
        c.getContext('2d').drawImage(img, r.x * scale, r.y * scale, r.w * scale, r.h * scale, 0, 0, c.width, c.height);
        resolve(c.toDataURL('image/jpeg', 0.88));
      };
      img.src = dataUrl;
    });
  }

  function toJpeg(dataUrl) {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        const k = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight));
        const c = document.createElement('canvas'); c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
        const ctx = c.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height); ctx.drawImage(img, 0, 0, c.width, c.height);
        resolve(c.toDataURL('image/jpeg', 0.88));
      };
      img.onerror = () => resolve(dataUrl);
      img.src = dataUrl;
    });
  }

  // ---------- events ----------
  const isEditable = (el) => el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName));

  document.addEventListener('dblclick', (e) => {
    if (!S.activation || inHost(e) || isEditable(e.target) || selecting) return;
    const sel = window.getSelection();
    const term = findTerm(sel);
    if (term) {
      const rect = sel.getRangeAt(0).getBoundingClientRect();
      const context = (sel.anchorNode && sel.anchorNode.parentElement ? sel.anchorNode.parentElement.innerText : '').slice(0, 600);
      showTip(term, rect, context);
      return;
    }
    if (sel) sel.removeAllRanges();
    startSelect();
  }, true);

  document.addEventListener('mouseup', (e) => {
    if (!selecting || areaMode || inHost(e)) return;
    setTimeout(() => {
      const sel = window.getSelection();
      const text = sel ? sel.toString().trim() : '';
      if (text.length < 12) return;
      const range = sel.getRangeAt(0).cloneRange();
      lastRange = range;
      sel.removeAllRanges();
      analyze({ text }, { text, range });
    }, 10);
  }, true);

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { if (selecting) stopSelect(); else if (tipEl) hideTip(); }
  }, true);

  document.addEventListener('mousedown', (e) => {
    if (tipEl && !inHost(e)) hideTip();
  }, true);

  chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
    if (msg.type === 'startSelect') startSelect();
    else if (msg.type === 'analyzeText') analyze({ text: msg.text }, { text: msg.text });
    else if (msg.type === 'analyzeImageUrl') {
      bg({ type: 'fetchImage', url: msg.srcUrl }).then(async r => {
        if (!r.ok) return;
        const jpg = await toJpeg(r.dataUrl);
        analyze({ image: { data: jpg, mediaType: 'image/jpeg' }, text: '' }, { image: jpg, text: '' });
      });
    }
    sendResponse && sendResponse({ ok: true });
  });
})();
