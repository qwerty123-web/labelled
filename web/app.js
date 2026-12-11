/* Labelled website app (no build step). */
(function () {
  const I = window.LabelledI18n;
  const R = window.LabelledRender;
  const $ = (s, el = document) => el.querySelector(s);
  const esc = R.esc;

  // ---------- settings ----------
  const DEF = { lang: 'en', theme: 'light', voice: false, expiry: 30, mode: 'shopper', onboarded: false };
  const S = Object.assign({}, DEF, JSON.parse(localStorage.getItem('labelled.settings') || '{}'));
  const saveSettings = () => localStorage.setItem('labelled.settings', JSON.stringify(S));
  const t = (k, v) => I.t(S.lang, k, v);

  // ---------- api ----------
  async function api(path, method = 'GET', body) {
    let res;
    try {
      res = await fetch(path, { method, headers: body ? { 'content-type': 'application/json' } : {}, body: body ? JSON.stringify(body) : undefined });
    } catch (e) { throw new Error(t('error_server')); }
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || t('error_generic'));
    return data;
  }

  // ---------- ui helpers ----------
  function toast(msg) {
    const el = $('#toast'); el.textContent = msg; el.hidden = false;
    clearTimeout(toast._t); toast._t = setTimeout(() => (el.hidden = true), 2600);
  }
  function modal(html) { $('#modalBody').innerHTML = html; $('#modal').hidden = false; }
  function closeModal() { $('#modal').hidden = true; $('#modalBody').innerHTML = ''; stopSpeak(); }
  $('#modalX').onclick = closeModal;
  $('#modal').addEventListener('click', e => { if (e.target.id === 'modal') closeModal(); });

  function speak(text, onEnd) {
    if (!('speechSynthesis' in window)) return toast('Voice not supported in this browser');
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = I.speechLang(S.lang);
    const v = speechSynthesis.getVoices().find(x => x.lang === u.lang) || speechSynthesis.getVoices().find(x => x.lang.startsWith(S.lang));
    if (v) u.voice = v;
    u.rate = 0.95;
    if (onEnd) u.onend = onEnd;
    speechSynthesis.speak(u);
    return u;
  }
  function stopSpeak() { if ('speechSynthesis' in window) speechSynthesis.cancel(); }

  const isUrl = (s) => /^https?:\/\/\S+$/i.test((s || '').trim());
  const fmtTime = (ms) => new Date(ms).toLocaleString(S.lang === 'en' ? 'en-IN' : S.lang + '-IN', { dateStyle: 'medium', timeStyle: 'short' });
  const bandColor = (b) => R.BAND_COLOR[b] || '#64748b';

  // ---------- shell ----------
  const ROUTES = [
    ['#/', 'nav_home'], ['#/check', 'nav_check'], ['#/scan', 'nav_scan'], ['#/advertiser', 'nav_advertiser'],
    ['#/locker', 'nav_locker'], ['#/saved', 'nav_saved'], ['#/chat', 'nav_chat'], ['#/guide', 'nav_guide'], ['#/settings', 'nav_settings']
  ];

  function applyTheme() {
    document.documentElement.setAttribute('data-theme', S.theme);
    $('#themeBtn').innerHTML = S.theme === 'dark'
      ? '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>'
      : '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>';
  }
  function renderShell() {
    document.documentElement.lang = S.lang;
    const cur = location.hash.split('?')[0] || '#/';
    $('#nav').innerHTML = ROUTES.map(([h, k]) => `<a href="${h}" class="${cur === h ? 'on' : ''}">${esc(t(k))}</a>`).join('');
    $('#langSel').innerHTML = I.LANGS.map(l => `<option value="${l.code}" ${l.code === S.lang ? 'selected' : ''}>${l.name}</option>`).join('');
    $('#dlBtn').textContent = t('download_ext');
    applyTheme();
  }
  $('#langSel').onchange = (e) => { S.lang = e.target.value; saveSettings(); route(); };
  $('#themeBtn').onclick = () => { S.theme = S.theme === 'dark' ? 'light' : 'dark'; saveSettings(); applyTheme(); };

  let DEMO = false;
  api('/api/health').then(h => { DEMO = h.demo; const b = $('#demoBar'); b.hidden = !h.demo; b.textContent = t('demo_note'); }).catch(() => {});

  // ---------- result host (shared by check, scan, advertiser, history) ----------
  function showResult(container, data, ctx) {
    ctx = ctx || {};
    const html = data.mode === 'advertiser' ? R.advertiser(data, t) : R.analysis(data, t);
    container.innerHTML = `<div class="lb-root">${html}</div>`;
    R.bindTabs(container);
    let snapshotId = null;
    container.querySelectorAll('[data-action]').forEach(btn => {
      btn.onclick = async () => {
        const a = btn.dataset.action;
        try {
          if (a === 'save') {
            await api('/api/saved', 'POST', { url: ctx.url || '', title: ctx.title || '', subject: data.subject || (data.mode === 'advertiser' ? t('adv_title') : ''), score: data.mode === 'advertiser' ? data.credibility_score : data.green_score, band: data.band, summary: data.summary, mode: data.mode, days: S.expiry });
            toast(t('saved_ok'));
          } else if (a === 'snapshot' || a === 'complain') {
            if (!snapshotId) {
              const snap = await api('/api/snapshots', 'POST', { url: ctx.url || '', title: ctx.title || data.subject || '', text: ctx.text || '', analysis: data, image: ctx.image || null, source: 'web' });
              snapshotId = snap.id;
              if (a === 'snapshot') toast(t('snapshot_ok'));
            } else if (a === 'snapshot') toast(t('snapshot_ok'));
            if (a === 'complain') {
              btn.disabled = true;
              const draft = await api('/api/complaint', 'POST', { snapshotId, lang: S.lang, authority: 'CCPA' });
              closeModal();
              location.hash = '#/locker?draft=' + draft.id;
            }
          } else if (a === 'email' || a === 'whatsapp') {
            const score = data.mode === 'advertiser' ? data.credibility_score : data.green_score;
            const msg = `Labelled: ${data.subject || ''}\n${t(data.mode === 'advertiser' ? 'credibility_score' : 'green_score')}: ${score ?? '-'}/100 (${t('band_' + data.band)})\n${data.summary || ''}\n${ctx.url || ''}`;
            const url = a === 'email' ? `mailto:?subject=${encodeURIComponent('Labelled: ' + (data.subject || ''))}&body=${encodeURIComponent(msg)}` : `https://wa.me/?text=${encodeURIComponent(msg)}`;
            window.open(url, '_blank');
          } else if (a === 'speak') {
            speak(R.speechText(data, t));
          } else if (a === 'copyRewrite') {
            await navigator.clipboard.writeText(data.rewritten || '');
            toast(t('copied'));
          }
        } catch (e) { toast(e.message); btn.disabled = false; }
      };
    });
    if (S.voice) speak(R.speechText(data, t));
  }

  async function runAnalysis(out, payload, ctx) {
    out.innerHTML = `<div class="lb-root">${R.loading(t, 0)}</div>`;
    let step = 0;
    const timer = setInterval(() => { step = Math.min(2, step + 1); out.innerHTML = `<div class="lb-root">${R.loading(t, step)}</div>`; }, DEMO ? 500 : 3500);
    try {
      if (DEMO) await new Promise(r => setTimeout(r, 1400));
      const data = await api('/api/analyze', 'POST', { lang: S.lang, ...payload });
      clearInterval(timer);
      showResult(out, data, ctx);
      out.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } catch (e) {
      clearInterval(timer);
      out.innerHTML = `<div class="lb-root">${R.errorBox(t, e.message)}</div>`;
    }
  }

  // ---------- pages ----------
  const ICON = {
    shop: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"/><path d="M3 6h18M16 10a4 4 0 0 1-8 0"/></svg>',
    mega: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m3 11 18-5v12L3 14v-3z"/><path d="M11.6 16.8a3 3 0 1 1-5.8-1.6"/></svg>'
  };

  function pageHome(el) {
    el.innerHTML = `
      <section class="hero">
        <div>
          <div class="eyebrow">${R.ICON.leaf} ${esc(t('tagline'))}</div>
          <h1>${esc(t('hero_title'))}</h1>
          <p>${esc(t('hero_sub'))}</p>
          <div class="row">
            <a class="btn btn-primary btn-lg" href="downloads/labelled-extension.zip" download>${esc(t('download_ext'))}</a>
            <a class="btn btn-lg" href="#/check">${esc(t('cta_check'))}</a>
            <a class="btn btn-lg" href="#/scan">${esc(t('cta_scan'))}</a>
          </div>
        </div>
        <img class="hero-img" src="assets/preview-extension.jpg" alt="Labelled extension showing a Green Score on a shopping page">
      </section>
      <div class="cards2">
        <div class="feature"><div class="ic">${ICON.shop}</div><h3>${esc(t('for_shoppers'))}</h3><p>${esc(t('for_shoppers_sub'))}</p><a class="btn" href="#/check">${esc(t('cta_check'))}</a></div>
        <div class="feature"><div class="ic">${ICON.mega}</div><h3>${esc(t('for_advertisers'))}</h3><p>${esc(t('for_advertisers_sub'))}</p><a class="btn" href="#/advertiser">${esc(t('adv_btn'))}</a></div>
      </div>
      <div class="section-title">${esc(t('how_title'))}</div>
      <div class="steps3">${['how1', 'how2', 'how3'].map((k, i) => `<div class="step"><div class="n">${i + 1}</div>${esc(t(k))}</div>`).join('')}</div>
      <div class="grid2" style="margin-top:28px">
        <div><div class="section-title" style="margin-top:0">${esc(t('legend_title'))}</div>${R.legend(t)}</div>
        <img class="hero-img" src="assets/preview-scan.jpg" alt="Labelled scanning a real label">
      </div>
      <div class="section-title">${esc(t('install_title'))}</div>
      <div class="install">
        <ol>${['install1', 'install2', 'install3', 'install4'].map(k => `<li>${esc(t(k)).replace('chrome://extensions', '<code>chrome://extensions</code>')}</li>`).join('')}</ol>
        <a class="btn btn-primary btn-lg" href="downloads/labelled-extension.zip" download>${esc(t('download_ext'))}</a>
      </div>`;
  }

  const SAMPLES = [
    ['Jacket', 'Vireo Active Recycled Running Jacket. Eco-friendly, planet-positive fabric. Made with recycled polyester. Carbon neutral delivery. Water-repellent finish.'],
    ['Water bottle', 'Packaged drinking water, 500 ml PET bottle. 100% recyclable bottle. Crush the bottle after use. PWM Reg. No. printed on label.'],
    ['T-shirt', 'Terra & Co. Organic Crew Tee. 100% Organic Cotton. GOTS certified, licence DEMO-1042. Eco-friendly dyes.']
  ];

  function pageCheck(el, params) {
    el.innerHTML = `
      <h1 class="page-title">${esc(t('check_title'))}</h1>
      <p class="page-sub">${esc(t('check_sub'))}</p>
      <div class="grid2">
        <div class="panel">
          <textarea id="ckText" class="textarea" placeholder="${esc(t('check_placeholder'))}"></textarea>
          <div class="row mt"><button id="ckGo" class="btn btn-primary">${esc(t('check_btn'))}</button>
          <div class="chips">${SAMPLES.map((s, i) => `<button class="chip-btn" data-s="${i}">${esc(s[0])}</button>`).join('')}</div></div>
        </div>
        <div id="ckOut" class="panel"><div class="lb-root">${R.legend(t)}</div></div>
      </div>`;
    const ta = $('#ckText');
    if (params.get('text')) ta.value = params.get('text');
    el.querySelectorAll('[data-s]').forEach(b => b.onclick = () => { ta.value = SAMPLES[b.dataset.s][1]; });
    $('#ckGo').onclick = async () => {
      const v = ta.value.trim();
      if (!v) return ta.focus();
      const out = $('#ckOut');
      if (isUrl(v)) {
        out.innerHTML = `<div class="lb-root">${R.loading(t, 0)}</div>`;
        try {
          const page = await api('/api/fetch-url', 'POST', { url: v });
          await runAnalysis(out, { text: page.text, url: page.url, title: page.title, mode: 'shopper' }, { url: page.url, title: page.title, text: page.text.slice(0, 3000) });
        } catch (e) { out.innerHTML = `<div class="lb-root">${R.errorBox(t, e.message)}</div>`; }
      } else {
        await runAnalysis(out, { text: v, mode: 'shopper' }, { text: v, title: v.slice(0, 80) });
      }
    };
  }

  // ----- scan -----
  let stream = null, qrTimer = null;
  function stopCamera() {
    if (stream) stream.getTracks().forEach(tr => tr.stop());
    stream = null; clearInterval(qrTimer);
  }
  function downscale(source, w, h, max = 1600) {
    const s = Math.min(1, max / Math.max(w, h));
    const c = document.createElement('canvas'); c.width = Math.round(w * s); c.height = Math.round(h * s);
    c.getContext('2d').drawImage(source, 0, 0, c.width, c.height);
    return c;
  }
  function findQr(canvas) {
    if (!window.jsQR) return null;
    const ctx = canvas.getContext('2d');
    const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const code = window.jsQR(img.data, img.width, img.height, { inversionAttempts: 'attemptBoth' });
    return code ? code.data : null;
  }

  function pageScan(el) {
    el.innerHTML = `
      <h1 class="page-title">${esc(t('scan_title'))}</h1>
      <p class="page-sub">${esc(t('scan_sub'))}</p>
      <div class="grid2">
        <div class="panel">
          <div class="cam-box" id="camBox"><span>${R.ICON.camera}</span></div>
          <div id="qrBox" class="mt" hidden></div>
          <div class="row mt">
            <button id="camBtn" class="btn btn-primary">${esc(t('scan_camera'))}</button>
            <button id="capBtn" class="btn" disabled>${esc(t('scan_capture'))}</button>
            <label class="btn">${esc(t('scan_upload'))}<input id="upl" type="file" accept="image/*" capture="environment" hidden></label>
          </div>
          <p class="muted" style="font-size:13px">${esc(t('scan_tip'))}</p>
        </div>
        <div id="scOut" class="panel"><div class="lb-root">${R.legend(t)}</div></div>
      </div>`;
    const box = $('#camBox'), out = $('#scOut');

    function showQr(data) {
      const q = $('#qrBox'); q.hidden = false;
      q.innerHTML = `<div class="qr-chip">${R.ICON.ok}<div style="flex:1"><b>${esc(t('qr_found'))}</b><div>${esc(data)}</div></div>${isUrl(data) ? `<button class="btn" id="qrGo">${esc(t('check_link'))}</button>` : ''}</div>`;
      const go = $('#qrGo');
      if (go) go.onclick = async () => {
        out.innerHTML = `<div class="lb-root">${R.loading(t, 0)}</div>`;
        try {
          const page = await api('/api/fetch-url', 'POST', { url: data });
          await runAnalysis(out, { text: page.text, url: page.url, title: page.title, mode: 'shopper' }, { url: page.url, title: page.title, text: page.text.slice(0, 3000) });
        } catch (e) { out.innerHTML = `<div class="lb-root">${R.errorBox(t, e.message)}</div>`; }
      };
    }

    async function analyseCanvas(canvas) {
      const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
      box.innerHTML = `<img src="${dataUrl}" alt="">`;
      const qr = findQr(canvas); if (qr) showQr(qr);
      await runAnalysis(out, { image: { data: dataUrl, mediaType: 'image/jpeg' }, text: qr ? `QR code on label: ${qr}` : '', mode: S.mode }, { image: dataUrl, title: t('scan_title'), text: qr || '' });
    }

    $('#camBtn').onclick = async () => {
      if (stream) { stopCamera(); box.innerHTML = `<span>${R.ICON.camera}</span>`; $('#camBtn').textContent = t('scan_camera'); $('#capBtn').disabled = true; return; }
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1920 } }, audio: false });
      } catch (e) { return toast(e.message); }
      box.innerHTML = `<video id="vid" playsinline autoplay muted></video><div class="cam-frame"></div><div class="cam-live"><i></i>LIVE</div>`;
      const v = $('#vid'); v.srcObject = stream;
      $('#camBtn').textContent = t('scan_stop'); $('#capBtn').disabled = false;
      let lastQr = '';
      qrTimer = setInterval(() => {
        if (!v.videoWidth) return;
        const c = downscale(v, v.videoWidth, v.videoHeight, 640);
        const qr = findQr(c);
        if (qr && qr !== lastQr) { lastQr = qr; showQr(qr); }
      }, 400);
      $('#capBtn').onclick = async () => {
        const c = downscale(v, v.videoWidth, v.videoHeight, 1600);
        stopCamera(); $('#camBtn').textContent = t('scan_camera'); $('#capBtn').disabled = true;
        await analyseCanvas(c);
      };
    };
    $('#upl').onchange = (e) => {
      const f = e.target.files[0]; if (!f) return;
      const img = new Image();
      img.onload = () => analyseCanvas(downscale(img, img.naturalWidth, img.naturalHeight, 1600));
      img.src = URL.createObjectURL(f);
    };
  }

  // ----- advertiser -----
  function pageAdvertiser(el) {
    el.innerHTML = `
      <h1 class="page-title">${esc(t('adv_title'))}</h1>
      <p class="page-sub">${esc(t('adv_sub'))}</p>
      <div class="grid2">
        <div class="panel">
          <textarea id="adText" class="textarea" placeholder="${esc(t('adv_placeholder'))}"></textarea>
          <div class="row mt"><button id="adGo" class="btn btn-primary">${esc(t('adv_btn'))}</button>
            <label class="btn">${esc(t('scan_upload'))}<input id="adImg" type="file" accept="image/*" hidden></label>
            <button class="chip-btn" id="adSample">Sample ad</button></div>
          <div id="adPrev" class="mt"></div>
        </div>
        <div id="adOut" class="panel"><div class="lb-root">${R.legend(t)}</div></div>
      </div>`;
    let image = null;
    $('#adSample').onclick = () => { $('#adText').value = 'Introducing our 100% sustainable, eco-friendly sneakers. Natural, chemical-free and carbon neutral, so you can run green.'; };
    $('#adImg').onchange = (e) => {
      const f = e.target.files[0]; if (!f) return;
      const img = new Image();
      img.onload = () => { const c = downscale(img, img.naturalWidth, img.naturalHeight, 1600); image = c.toDataURL('image/jpeg', 0.85); $('#adPrev').innerHTML = `<img src="${image}" style="max-width:100%;border-radius:12px">`; };
      img.src = URL.createObjectURL(f);
    };
    $('#adGo').onclick = () => {
      const v = $('#adText').value.trim();
      if (!v && !image) return $('#adText').focus();
      runAnalysis($('#adOut'), { text: v, image: image ? { data: image, mediaType: 'image/jpeg' } : null, mode: 'advertiser' }, { text: v, title: t('adv_title') });
    };
  }

  // ----- proof locker -----
  function wordDiff(a, b) {
    const A = (a || '').split(/\s+/).slice(0, 400), B = (b || '').split(/\s+/).slice(0, 400);
    const m = A.length, n = B.length;
    const dp = Array.from({ length: m + 1 }, () => new Uint16Array(n + 1));
    for (let i = m - 1; i >= 0; i--) for (let j = n - 1; j >= 0; j--) dp[i][j] = A[i] === B[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    let i = 0, j = 0; const out = [];
    while (i < m && j < n) {
      if (A[i] === B[j]) { out.push(esc(A[i])); i++; j++; }
      else if (dp[i + 1][j] >= dp[i][j + 1]) out.push(`<del>${esc(A[i++])}</del>`);
      else out.push(`<ins>${esc(B[j++])}</ins>`);
    }
    while (i < m) out.push(`<del>${esc(A[i++])}</del>`);
    while (j < n) out.push(`<ins>${esc(B[j++])}</ins>`);
    return out.join(' ');
  }

  async function pageLocker(el, params) {
    const tab = params.get('draft') ? 'drafts' : (params.get('tab') || 'snapshots');
    el.innerHTML = `
      <h1 class="page-title">${esc(t('locker_title'))}</h1>
      <p class="page-sub">${esc(t('locker_sub'))}</p>
      <div class="tabs-top">${[['snapshots', 'tab_snapshots'], ['drafts', 'tab_drafts'], ['history', 'tab_history']].map(([k, l]) => `<button data-t="${k}" class="${k === tab ? 'on' : ''}">${esc(t(l))}</button>`).join('')}</div>
      <div id="lkBody"></div>`;
    el.querySelectorAll('[data-t]').forEach(b => b.onclick = () => { location.hash = '#/locker?tab=' + b.dataset.t; });
    const body = $('#lkBody');
    try {
      if (tab === 'snapshots') await renderSnapshots(body);
      else if (tab === 'drafts') await renderDrafts(body, params.get('draft'));
      else await renderHistory(body);
    } catch (e) { body.innerHTML = `<div class="lb-root">${R.errorBox(t, e.message)}</div>`; }
  }

  async function renderSnapshots(body) {
    const snaps = await api('/api/snapshots');
    if (!snaps.length) { body.innerHTML = `<div class="empty">${esc(t('empty_snapshots'))}</div>`; return; }
    const groups = {};
    for (const s of snaps) { const k = s.url || s.title || s.id; (groups[k] = groups[k] || []).push(s); }
    body.innerHTML = `<div class="list">${Object.entries(groups).map(([k, list]) => {
      const first = list[0];
      return `<div class="item">
        <div class="item-head"><div class="grow"><div class="item-title">${esc(first.title || first.analysis?.subject || k)}</div>
          <div class="item-meta">${first.url ? `<a href="${esc(first.url)}" target="_blank" rel="noopener">${esc(first.url)}</a> · ` : ''}${list.length} ${esc(t('versions'))}</div></div>
          ${list.length > 1 ? `<button class="btn" data-cmp="${esc(k)}">${esc(t('compare'))}</button>` : ''}</div>
        ${list.map(s => {
          const sc = s.analysis ? (s.analysis.mode === 'advertiser' ? s.analysis.credibility_score : s.analysis.green_score) : null;
          return `<div class="ver">
            ${s.hasImage ? `<a href="/api/snapshots/${s.id}/image" target="_blank"><img src="/api/snapshots/${s.id}/image" alt=""></a>` : ''}
            <div style="flex:1;min-width:200px"><b>${esc(fmtTime(s.createdAt))}</b><br><code>${esc(t('fingerprint'))}: ${esc(s.hash.slice(0, 16))}…</code>
              <div class="lb-small">${esc((s.text || '').slice(0, 140))}</div></div>
            ${sc != null ? `<span class="score-pill" style="background:${bandColor(s.analysis.band)}">${sc}</span>` : ''}
            <button class="btn" data-draft="${s.id}">${esc(t('draft_make'))}</button>
            <button class="btn" data-del="${s.id}">${esc(t('act_delete'))}</button>
          </div>`;
        }).join('')}
        <div class="diff" data-diffbox="${esc(k)}" hidden></div>
      </div>`;
    }).join('')}</div>`;
    body.querySelectorAll('[data-del]').forEach(b => b.onclick = async () => { await api('/api/snapshots/' + b.dataset.del, 'DELETE'); renderSnapshots(body); });
    body.querySelectorAll('[data-draft]').forEach(b => b.onclick = async () => {
      b.disabled = true;
      try { const d = await api('/api/complaint', 'POST', { snapshotId: b.dataset.draft, lang: S.lang }); location.hash = '#/locker?draft=' + d.id; }
      catch (e) { toast(e.message); b.disabled = false; }
    });
    body.querySelectorAll('[data-cmp]').forEach(b => b.onclick = () => {
      const list = groups[b.dataset.cmp];
      const oldest = list[list.length - 1], newest = list[0];
      const box = [...body.querySelectorAll('[data-diffbox]')].find(x => x.dataset.diffbox === b.dataset.cmp);
      box.hidden = !box.hidden;
      box.innerHTML = `<div class="lb-small muted">${esc(fmtTime(oldest.createdAt))} → ${esc(fmtTime(newest.createdAt))}</div>${wordDiff(oldest.text, newest.text)}`;
    });
  }

  async function renderDrafts(body, openId) {
    const drafts = await api('/api/drafts');
    if (!drafts.length) { body.innerHTML = `<div class="empty">${esc(t('empty_drafts'))}</div>`; return; }
    const cur = drafts.find(d => d.id === openId) || drafts[0];
    body.innerHTML = `<div class="grid2" style="grid-template-columns:minmax(0,.8fr) minmax(0,1.4fr)">
      <div class="list">${drafts.map(d => `<div class="item" style="cursor:pointer;${d.id === cur.id ? 'border-color:var(--lb-accent)' : ''}" data-open="${d.id}">
        <div class="item-title">${esc(d.subject || '')}</div><div class="item-meta">${esc(fmtTime(d.updatedAt || d.createdAt))} · ${esc(d.authority || '')}</div></div>`).join('')}</div>
      <div class="panel editor">
        <label>${esc(t('draft_to'))}</label><input class="input" id="dTo" value="${esc(cur.to || '')}">
        <label>${esc(t('draft_subject'))}</label><input class="input" id="dSub" value="${esc(cur.subject || '')}">
        <label>${esc(t('draft_body'))}</label><textarea class="textarea" id="dBody">${esc(cur.body || '')}</textarea>
        <div class="row mt">
          <button class="btn btn-primary" id="dSave">${esc(t('draft_save'))}</button>
          <button class="btn" id="dCopy">${esc(t('act_copy'))}</button>
          <button class="btn" id="dMail">${esc(t('draft_email'))}</button>
          <button class="btn" id="dDl">${esc(t('draft_download'))}</button>
          <button class="btn" id="dDel">${esc(t('act_delete'))}</button>
        </div>
        <div class="row mt"><b class="lb-small">${esc(t('file_online'))}:</b>
          <a class="btn" href="https://consumerhelpline.gov.in" target="_blank" rel="noopener">National Consumer Helpline (CCPA)</a>
          <a class="btn" href="https://www.ascionline.in" target="_blank" rel="noopener">ASCI</a></div>
      </div></div>`;
    body.querySelectorAll('[data-open]').forEach(x => x.onclick = () => renderDrafts(body, x.dataset.open));
    const val = () => ({ to: $('#dTo').value, subject: $('#dSub').value, body: $('#dBody').value });
    $('#dSave').onclick = async () => { await api('/api/drafts/' + cur.id, 'PUT', val()); toast(t('draft_saved')); };
    $('#dCopy').onclick = async () => { const v = val(); await navigator.clipboard.writeText(`${v.subject}\n\n${v.body}`); toast(t('copied')); };
    $('#dMail').onclick = () => { const v = val(); window.open(`mailto:?subject=${encodeURIComponent(v.subject)}&body=${encodeURIComponent(v.body)}`); };
    $('#dDl').onclick = () => {
      const v = val(); const blob = new Blob([`To: ${v.to}\nSubject: ${v.subject}\n\n${v.body}`], { type: 'text/plain' });
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'labelled-complaint.txt'; a.click();
    };
    $('#dDel').onclick = async () => { await api('/api/drafts/' + cur.id, 'DELETE'); renderDrafts(body); };
  }

  async function renderHistory(body) {
    const h = await api('/api/history');
    if (!h.length) { body.innerHTML = `<div class="empty">${esc(t('empty_history'))}</div>`; return; }
    body.innerHTML = `<div class="list">${h.map(x => `<div class="item" style="cursor:pointer" data-h="${x.id}"><div class="item-head">
      ${x.score != null ? `<span class="score-pill" style="background:${bandColor(x.band)}">${x.score}</span>` : ''}
      <div class="grow"><div class="item-title">${esc(x.subject || x.title || '')}</div><div class="item-meta">${esc(fmtTime(x.createdAt))} · ${esc(x.mode === 'advertiser' ? t('mode_advertiser') : t('mode_shopper'))}${x.url ? ' · ' + esc(x.url) : ''}</div></div></div></div>`).join('')}</div>`;
    body.querySelectorAll('[data-h]').forEach(x => x.onclick = async () => {
      const rec = await api('/api/history/' + x.dataset.h);
      modal('<div id="hOut"></div>');
      showResult($('#hOut'), rec.result, { url: rec.url, title: rec.title, text: rec.text });
    });
  }

  // ----- saved -----
  async function pageSaved(el) {
    el.innerHTML = `<h1 class="page-title">${esc(t('saved_title'))}</h1><p class="page-sub">${esc(t('saved_sub'))}</p><div id="svList"></div>`;
    const draw = async () => {
      const items = await api('/api/saved');
      const box = $('#svList');
      if (!items.length) { box.innerHTML = `<div class="empty">${esc(t('empty_saved'))}</div>`; return; }
      box.innerHTML = `<div class="list">${items.map(s => {
        const days = Math.max(0, Math.ceil((s.expiresAt - Date.now()) / 86400000));
        const msg = `Labelled: ${s.subject}\n${s.score ?? '-'}/100 (${t('band_' + s.band)})\n${s.summary || ''}\n${s.url || ''}`;
        return `<div class="item"><div class="item-head">
          <div class="lb-root">${R.ring(s.score, s.band)}</div>
          <div class="grow"><div class="item-title">${esc(s.subject || s.title)}</div>
            <div class="item-meta">${R.chip(t('band_' + s.band), s.band)} · ${esc(t('expires_in', { n: days }))}</div>
            <p class="lb-small" style="margin:6px 0 0">${esc(s.summary || '')}</p>
            ${s.url ? `<a class="lb-small" href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.url)}</a>` : ''}</div></div>
          <div class="row">
            <a class="btn" href="mailto:?subject=${encodeURIComponent('Labelled: ' + s.subject)}&body=${encodeURIComponent(msg)}">${R.ICON.mail} ${esc(t('act_share_email'))}</a>
            <a class="btn" target="_blank" href="https://wa.me/?text=${encodeURIComponent(msg)}">${R.ICON.chat} ${esc(t('act_share_wa'))}</a>
            <button class="btn" data-rm="${s.id}">${esc(t('act_delete'))}</button></div></div>`;
      }).join('')}</div>`;
      box.querySelectorAll('[data-rm]').forEach(b => b.onclick = async () => { await api('/api/saved/' + b.dataset.rm, 'DELETE'); draw(); });
    };
    draw().catch(e => { $('#svList').innerHTML = `<div class="lb-root">${R.errorBox(t, e.message)}</div>`; });
  }

  // ----- chat -----
  const chatLog = [];
  function md(text) {
    let h = esc(text).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/(https?:\/\/[^\s)]+)/g, '<a href="$1" target="_blank" rel="noopener">$1</a>');
    return h.split(/\n{2,}/).map(p => `<p>${p.replace(/\n/g, '<br>')}</p>`).join('');
  }
  function pageChat(el) {
    el.innerHTML = `<h1 class="page-title">${esc(t('chat_title'))}</h1><p class="page-sub">${esc(t('chat_sub'))}</p>
      <div class="panel chat"><div class="msgs" id="msgs"></div>
      <form class="chat-in" id="chatForm"><input class="input" id="chatIn" placeholder="${esc(t('chat_placeholder'))}" autocomplete="off"><button class="btn btn-primary">${esc(t('chat_send'))}</button></form></div>`;
    const box = $('#msgs');
    const draw = () => {
      box.innerHTML = `<div class="msg bot">${md(t('chat_hello'))}</div>` + chatLog.map(m => `<div class="msg ${m.role === 'user' ? 'user' : 'bot'}">${m.role === 'user' ? esc(m.content) : md(m.content)}${m.sources?.length ? `<div class="lb-root lb-sources" style="margin-top:8px">${m.sources.map(s => `<a href="${esc(s.url)}" target="_blank" rel="noopener">${R.ICON.link} ${esc(s.title)}</a>`).join('')}</div>` : ''}</div>`).join('');
      box.scrollTop = box.scrollHeight;
    };
    draw();
    $('#chatForm').onsubmit = async (e) => {
      e.preventDefault();
      const q = $('#chatIn').value.trim(); if (!q) return;
      $('#chatIn').value = '';
      chatLog.push({ role: 'user', content: q }); draw();
      box.insertAdjacentHTML('beforeend', `<div class="msg bot" id="typing">…</div>`); box.scrollTop = box.scrollHeight;
      try {
        const r = await api('/api/chat', 'POST', { lang: S.lang, messages: chatLog.map(m => ({ role: m.role, content: m.content })) });
        chatLog.push({ role: 'assistant', content: r.text, sources: r.sources });
      } catch (err) { chatLog.push({ role: 'assistant', content: err.message }); }
      draw();
    };
  }

  // ----- guide (manual with voice) -----
  function pageGuide(el) {
    const keys = ['g1', 'g2', 'g3', 'g4', 'g5', 'g6', 'g7'];
    el.innerHTML = `<h1 class="page-title">${esc(t('guide_title'))}</h1><p class="page-sub">${esc(t('guide_sub'))}</p>
      <div class="row" style="margin-bottom:16px"><button class="btn btn-primary" id="gListen">${R.ICON.speak} ${esc(t('act_listen'))}</button><button class="btn" id="gStop">${esc(t('act_stop'))}</button></div>
      <div class="guide-steps">${keys.map((k, i) => `<div class="gstep" data-g="${i}"><div class="n">${i + 1}</div><p>${esc(t(k))}</p><button class="icon-btn" data-say="${i}" aria-label="${esc(t('act_listen'))}">${R.ICON.speak}</button></div>`).join('')}</div>
      <div class="section-title">${esc(t('legend_title'))}</div><div class="lb-root">${R.legend(t)}</div>`;
    const mark = (i) => el.querySelectorAll('.gstep').forEach((g, j) => g.classList.toggle('speaking', j === i));
    const playFrom = (i) => { if (i >= keys.length) return mark(-1); mark(i); speak(t(keys[i]), () => playFrom(i + 1)); };
    $('#gListen').onclick = () => playFrom(0);
    $('#gStop').onclick = () => { stopSpeak(); mark(-1); };
    el.querySelectorAll('[data-say]').forEach(b => b.onclick = () => { const i = +b.dataset.say; mark(i); speak(t(keys[i]), () => mark(-1)); });
  }

  // ----- settings -----
  function pageSettings(el) {
    el.innerHTML = `<h1 class="page-title">${esc(t('settings_title'))}</h1>
      <div class="panel" style="max-width:720px">
        <div class="set-row"><b>${esc(t('set_language'))}</b><select class="select" id="sLang">${I.LANGS.map(l => `<option value="${l.code}" ${l.code === S.lang ? 'selected' : ''}>${l.name}</option>`).join('')}</select></div>
        <div class="set-row"><b>${esc(t('set_theme'))}</b><select class="select" id="sTheme"><option value="light" ${S.theme === 'light' ? 'selected' : ''}>${esc(t('theme_light'))}</option><option value="dark" ${S.theme === 'dark' ? 'selected' : ''}>${esc(t('theme_dark'))}</option></select></div>
        <div class="set-row"><b>${esc(t('set_mode'))}</b><select class="select" id="sMode"><option value="shopper" ${S.mode === 'shopper' ? 'selected' : ''}>${esc(t('mode_shopper'))}</option><option value="advertiser" ${S.mode === 'advertiser' ? 'selected' : ''}>${esc(t('mode_advertiser'))}</option></select></div>
        <div class="set-row"><b>${esc(t('set_voice'))}</b><label class="switch"><input type="checkbox" id="sVoice" ${S.voice ? 'checked' : ''}><span></span></label></div>
        <div class="set-row"><b>${esc(t('set_expiry'))}</b><select class="select" id="sExp">${[7, 15, 30, 60, 90].map(d => `<option value="${d}" ${+S.expiry === d ? 'selected' : ''}>${d} ${esc(t('days'))}</option>`).join('')}</select></div>
        <div class="set-row"><b>${esc(t('nav_guide'))}</b><button class="btn" id="sOnb">${esc(t('welcome_title'))}</button></div>
        <div class="set-row" style="border:0"><b>${esc(t('set_clear'))}</b><button class="btn" id="sClear" style="color:var(--lb-unconfirmed)">${esc(t('act_delete'))}</button></div>
      </div>`;
    $('#sLang').onchange = (e) => { S.lang = e.target.value; saveSettings(); route(); };
    $('#sTheme').onchange = (e) => { S.theme = e.target.value; saveSettings(); applyTheme(); };
    $('#sMode').onchange = (e) => { S.mode = e.target.value; saveSettings(); };
    $('#sVoice').onchange = (e) => { S.voice = e.target.checked; saveSettings(); };
    $('#sExp').onchange = (e) => { S.expiry = +e.target.value; saveSettings(); };
    $('#sOnb').onclick = () => onboarding(true);
    $('#sClear').onclick = async () => {
      if (!confirm(t('set_clear') + '?')) return;
      await api('/api/all', 'DELETE'); toast(t('cleared'));
    };
  }

  // ----- onboarding (first visit) -----
  function onboarding(force) {
    if (S.onboarded && !force) return;
    const slides = ['g2', 'g3', 'g4', 'g5', 'g6'];
    let i = 0;
    const draw = () => {
      modal(`<div class="onb">
        <div class="row" style="gap:12px;margin-bottom:10px"><img src="assets/logo.svg" width="40" height="40" alt=""><h2 style="margin:0">${esc(t('welcome_title'))}</h2></div>
        <div class="onb-slide gstep"><div class="n">${i + 1}</div><p>${esc(t(slides[i]))}</p></div>
        ${i === 3 ? '' : ''}
        <div class="onb-dots">${slides.map((_, j) => `<i class="${j === i ? 'on' : ''}"></i>`).join('')}</div>
        <div class="row" style="justify-content:space-between">
          <button class="btn" id="oSay">${R.ICON.speak} ${esc(t('act_listen'))}</button>
          <div class="row"><button class="btn" id="oSkip">${esc(t('skip'))}</button><button class="btn btn-primary" id="oNext">${esc(i === slides.length - 1 ? t('done') : t('next'))}</button></div>
        </div></div>`);
      $('#oSay').onclick = () => speak(t(slides[i]));
      $('#oSkip').onclick = finish;
      $('#oNext').onclick = () => { stopSpeak(); if (i === slides.length - 1) finish(); else { i++; draw(); } };
    };
    const finish = () => { S.onboarded = true; saveSettings(); closeModal(); };
    draw();
  }

  // ---------- router ----------
  function route() {
    stopCamera(); stopSpeak();
    const [path, q] = (location.hash || '#/').split('?');
    const params = new URLSearchParams(q || '');
    renderShell();
    const el = $('#app');
    const page = {
      '#/': pageHome, '': pageHome, '#/check': pageCheck, '#/scan': pageScan, '#/advertiser': pageAdvertiser,
      '#/locker': pageLocker, '#/saved': pageSaved, '#/chat': pageChat, '#/guide': pageGuide, '#/settings': pageSettings
    }[path] || pageHome;
    page(el, params);
    const bar = $('#demoBar'); if (!bar.hidden) bar.textContent = t('demo_note');
    window.scrollTo(0, 0);
  }
  window.addEventListener('hashchange', route);
  route();
  if (!S.onboarded && (location.hash === '' || location.hash === '#/')) setTimeout(() => onboarding(false), 600);
})();
