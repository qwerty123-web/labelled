/* Labelled website app (no build step). */
(function () {
  const I = window.LabelledI18n;
  const R = window.LabelledRender;
  const $ = (s, el = document) => el.querySelector(s);
  const esc = R.esc;

  // ---------- device settings ----------
  const DEF = { lang: 'en', theme: 'light', voice: false, expiry: 30 };
  const S = Object.assign({}, DEF, JSON.parse(localStorage.getItem('labelled.settings') || '{}'));
  const saveSettings = () => localStorage.setItem('labelled.settings', JSON.stringify(S));
  const t = (k, v) => I.t(S.lang, k, v);
  const locale = () => (S.lang === 'en' ? 'en' : S.lang) + '-IN';

  // ---------- account ----------
  let TOKEN = localStorage.getItem('labelled.token') || '';
  let ME = null;
  let PROFILE = 'shopper';
  let DEMO = false;
  let EXT = document.documentElement.dataset.labelledExt === '1';

  /** Tell the Chrome extension (if installed) who is logged in, so its saves go to the same account. */
  function tellExtension(type, extra) {
    window.postMessage(Object.assign({ __labelled: type }, extra || {}), location.origin);
  }
  window.addEventListener('message', (e) => {
    if (e.source !== window || !e.data || e.data.__labelledExt !== 'ready') return;
    EXT = true;
    if (TOKEN && ME) tellExtension('auth', { token: TOKEN, user: ME, profile: PROFILE, server: location.origin });
    const c = $('#extConn'); if (c) c.outerHTML = connChip();
  });

  async function api(path, method = 'GET', body) {
    const headers = {};
    if (body) headers['content-type'] = 'application/json';
    if (TOKEN) headers.authorization = 'Bearer ' + TOKEN;
    headers['x-profile'] = PROFILE;
    let res;
    try {
      res = await fetch(path, { method, headers, body: body ? JSON.stringify(body) : undefined });
    } catch (e) { throw new Error(t('error_server')); }
    const data = await res.json().catch(() => ({}));
    if (res.status === 401 && data.error === 'login' && !path.startsWith('/api/auth/')) { logout(true); throw new Error(t('login_needed')); }
    if (!res.ok) {
      if (res.status === 404 && !data.error && path.startsWith('/api/')) { SERVER_OLD = true; const e = new Error(t('server_old')); e.code = 'server_old'; throw e; }
      const err = new Error(data.error || t('error_generic')); err.code = data.error; throw err;
    }
    // Hosted (Netlify): long AI checks run in the background; wait for the result.
    if (data && data.job && Object.keys(data).length === 1) return waitForJob(data.job);
    return data;
  }
  async function waitForJob(id) {
    const started = Date.now();
    while (Date.now() - started < 5 * 60000) {
      await new Promise(r => setTimeout(r, Date.now() - started < 20000 ? 1500 : 3000));
      let j;
      try { j = await api('/api/jobs/' + encodeURIComponent(id)); } catch (e) { if (e.code === 'job_not_found') throw e; continue; }
      if (j.status === 'done') return j.result;
      if (j.status === 'error') throw new Error(j.error || t('error_generic'));
    }
    throw new Error(t('error_generic'));
  }

  // ---------- icons ----------
  const P = {
    home: '<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
    scan: '<path d="M3 7V5a2 2 0 0 1 2-2h2M17 3h2a2 2 0 0 1 2 2v2M21 17v2a2 2 0 0 1-2 2h-2M7 21H5a2 2 0 0 1-2-2v-2M7 12h10"/>',
    lock: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
    bookmark: '<path d="M6 3h12v18l-6-4-6 4z"/>',
    help: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 .9-1 1.7M12 17h.01"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M4.9 4.9 7 7M17 17l2.1 2.1M2 12h3M19 12h3M4.9 19.1 7 17M17 7l2.1-2.1"/>',
    puzzle: '<path d="M14 4a2 2 0 1 0-4 0v2H5v5h2a2 2 0 1 1 0 4H5v5h5v-2a2 2 0 1 1 4 0v2h5v-5h2a2 2 0 1 0 0-4h-2V6h-5z"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    mega: '<path d="m3 11 18-5v12L3 14v-3z"/><path d="M11.6 16.8a3 3 0 1 1-5.8-1.6"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    bag: '<path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"/><path d="M3 6h18M16 10a4 4 0 0 1-8 0"/>',
    logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>',
    cursor: '<path d="m4 4 7 16 2.5-6.5L20 11z"/>',
    grade: '<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/>',
    link: '<path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7"/><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/>',
    tool: '<path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.5 2.5-2.4-.6-.6-2.4z"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    moon: '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>',
    warn: '<path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><path d="M12 9v4M12 17h.01"/>',
    download: '<path d="M12 3v12M7 10l5 5 5-5M5 21h14"/>',
    upload: '<path d="M12 16V4M7 9l5-5 5 5M5 20h14"/>',
    doc: '<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6M8 13h8M8 17h6"/>',
    pdf: '<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6"/><path d="M8 16h1.5a1.5 1.5 0 0 0 0-3H8v5"/>',
    x: '<path d="M18 6 6 18M6 6l12 12"/>'
  };
  const ic = (name, size = 18) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[name] || ''}</svg>`;

  // ---------- ui helpers ----------
  function toast(msg) {
    const el = $('#toast'); el.textContent = msg; el.hidden = false;
    clearTimeout(toast._t); toast._t = setTimeout(() => (el.hidden = true), 2600);
  }
  function modal(html) { $('#modalBody').innerHTML = html; $('#modal').hidden = false; }
  function closeModal() { $('#modal').hidden = true; $('#modalBody').innerHTML = ''; stopSpeak(); }
  $('#modalX').onclick = closeModal;
  $('#modal').addEventListener('click', e => { if (e.target.id === 'modal') closeModal(); });

  let speakEnd = null;
  // Android app: native bridge for saving/sharing files and read-aloud (WebView has no Web Share or speech).
  const AND = window.LabelledAndroid || null;
  window.__labelledSpeakDone = () => { const f = speakEnd; speakEnd = null; if (f) f(); };
  function blobB64(blob) {
    return new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1]); r.onerror = no; r.readAsDataURL(blob); });
  }
  function speak(text, onEnd) {
    if (AND) { stopSpeak(); speakEnd = onEnd || null; AND.speak(String(text), I.speechLang(S.lang)); return; }
    if (!('speechSynthesis' in window)) { toast('Voice not supported in this browser'); return; }
    stopSpeak();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = I.speechLang(S.lang);
    const voices = speechSynthesis.getVoices();
    const v = voices.find(x => x.lang === u.lang) || voices.find(x => x.lang.startsWith(S.lang));
    if (v) u.voice = v;
    u.rate = 0.95;
    speakEnd = onEnd || null;
    u.onend = () => { const f = speakEnd; speakEnd = null; if (f) f(); };
    speechSynthesis.speak(u);
  }
  function stopSpeak() {
    if (AND) { AND.stopSpeak(); const g = speakEnd; speakEnd = null; if (g) g(); return; }
    if (!('speechSynthesis' in window)) return;
    const f = speakEnd; speakEnd = null;
    speechSynthesis.cancel();
    if (f) f();
  }

  const isUrl = (s) => /^https?:\/\/\S+$/i.test((s || '').trim());
  const host = (u) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch (e) { return ''; } };
  const fmtTime = (ms) => new Date(ms).toLocaleString(locale(), { dateStyle: 'medium', timeStyle: 'short' });
  const fmtShort = (ms) => new Date(ms).toLocaleString(locale(), { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  const initials = (name) => String(name || '?').trim().split(/\s+/).map(x => x[0]).join('').slice(0, 2).toUpperCase();
  const gradeLabel = (score, mode) => score == null ? t('band_none') : t((mode === 'advertiser' ? 'gradeadv_' : 'grade_') + R.gradeOf(score).letter);

  function applyTheme() {
    document.documentElement.setAttribute('data-theme', S.theme);
    const b = $('#themeBtn'); if (b) b.innerHTML = ic(S.theme === 'dark' ? 'sun' : 'moon');
  }
  const langOptions = () => I.LANGS.map(l => `<option value="${l.code}" ${l.code === S.lang ? 'selected' : ''}>${l.name}</option>`).join('');
  function setLang(code) { S.lang = code; saveSettings(); document.documentElement.lang = code; ME ? route() : renderAuth(); }

  // If an older Labelled server is still running, the new pages load but its API is missing. Say so clearly.
  let SERVER_OLD = false;
  api('/api/health').then(h => { DEMO = h.demo; SERVER_OLD = !h.version || h.version < 4; showDemoBar(); if (SERVER_OLD && !ME) renderAuth(); }).catch(() => {});
  function showDemoBar() { const b = $('#demoBar'); if (!b) return; b.hidden = !DEMO && !SERVER_OLD; b.textContent = SERVER_OLD ? t('server_old') : t('demo_note'); b.classList.toggle('bar-error', SERVER_OLD); }

  // =====================================================================
  // Login / sign up
  // =====================================================================
  const A = { mode: localStorage.getItem('labelled.hasAccount') ? 'login' : 'signup', role: 'shopper', name: '', email: '', password: '', company: '', err: '', busy: false };

  function renderAuth() {
    stopSpeak();
    $('#shell').hidden = true; $('#chatFab').hidden = true; $('#chatBox').hidden = true; $('#tut').hidden = true;
    const box = $('#authView'); box.hidden = false;
    document.documentElement.lang = S.lang;
    const signup = A.mode === 'signup';
    const field = (k, label, type, extra = '') => `<label class="field">${esc(t(label))}<input class="input" data-a="${k}" type="${type}" value="${esc(A[k])}" ${extra}></label>`;
    box.innerHTML = `
      <section class="auth-band">
        <div class="auth-brand"><img src="assets/logo-tile.svg?v=5" alt="">Labelled</div>
        <h1>${esc(t('tagline_main'))}</h1>
        <ul class="auth-points">${[['cursor', 'auth_p1'], ['grade', 'auth_p2'], ['mega', 'auth_p3']].map(([i, k]) => `<li><span>${ic(i, 20)}</span>${esc(t(k))}</li>`).join('')}</ul>
        <div class="auth-foot">${esc(t('tagline'))}</div>
      </section>
      <section class="auth-main">
        <select class="select auth-lang" id="aLang" aria-label="Language">${langOptions()}</select>
        <div class="auth-card">
          <div><h2>${esc(t(signup ? 'auth_create_title' : 'auth_welcome_back'))}</h2><p class="sub" style="margin-top:6px">${esc(t(signup ? 'auth_create_sub' : 'auth_welcome_sub'))}</p></div>
          <div class="seg" role="group">${['signup', 'login'].map(m => `<button type="button" aria-pressed="${A.mode === m}" data-mode="${m}">${esc(t(m === 'signup' ? 'auth_signup' : 'auth_login'))}</button>`).join('')}</div>
          <form id="aForm" class="auth-card" style="gap:14px" novalidate>
            ${signup ? `<div><span class="lbl">${esc(t('auth_i_am'))}</span><div class="roles" role="radiogroup">
              ${[['shopper', 'role_user', 'role_user_sub', 'bag'], ['advertiser', 'role_adv', 'role_adv_sub', 'mega']].map(([k, l, sub, i]) => `<button type="button" class="role ${A.role === k ? 'on' : ''}" role="radio" aria-checked="${A.role === k}" data-role="${k}"><span class="role-ico">${ic(i, 20)}</span><b>${esc(t(l))}</b><span class="tiny">${esc(t(sub))}</span></button>`).join('')}
            </div></div>
            ${field('name', 'f_name', 'text', 'autocomplete="name" maxlength="60"')}` : ''}
            ${field('email', 'f_email', 'email', 'autocomplete="email" maxlength="254" placeholder="you@example.com"')}
            ${field('password', 'f_password', 'password', `autocomplete="${signup ? 'new-password' : 'current-password'}" minlength="6"`)}
            ${signup && A.role === 'advertiser' ? field('company', 'f_company', 'text', 'autocomplete="organization" maxlength="80"') : ''}
            ${A.err || SERVER_OLD ? `<div class="form-err" role="alert">${esc(SERVER_OLD ? t('server_old') : A.err)}</div>` : ''}
            <button class="btn btn-navy btn-lg btn-full" type="submit" ${A.busy ? 'disabled' : ''}>${esc(t(signup ? 'auth_create_btn' : 'auth_login_btn'))}</button>
            <p class="auth-switch">${esc(t(signup ? 'auth_have' : 'auth_new'))} <button type="button" class="link" data-mode="${signup ? 'login' : 'signup'}">${esc(t(signup ? 'auth_login' : 'auth_signup'))}</button></p>
          </form>
          <div class="divider">${esc(t('auth_demo'))}</div>
          <div class="demo-accts">
            <button class="acct-btn" data-demo="priya@demo.labelled"><span class="avatar">PS</span><span><b>${esc(t('demo_user'))}</b><small>Priya Sharma</small></span></button>
            <button class="acct-btn" data-demo="arjun@demo.labelled"><span class="avatar">AM</span><span><b>${esc(t('demo_adv'))}</b><small>Arjun Mehta</small></span></button>
          </div>
          <p class="auth-note">${esc(t('auth_note'))}</p>
        </div>
      </section>`;
    $('#aLang').onchange = (e) => setLang(e.target.value);
    box.querySelectorAll('[data-mode]').forEach(b => b.onclick = () => { A.mode = b.dataset.mode; A.err = ''; renderAuth(); });
    box.querySelectorAll('[data-role]').forEach(b => b.onclick = () => { A.role = b.dataset.role; renderAuth(); });
    box.querySelectorAll('[data-a]').forEach(inp => inp.oninput = () => { A[inp.dataset.a] = inp.value; });
    box.querySelectorAll('[data-demo]').forEach(b => b.onclick = () => doLogin(b.dataset.demo, 'demo1234'));
    $('#aForm').onsubmit = async (e) => {
      e.preventDefault();
      A.err = '';
      if (A.mode === 'signup') {
        if (!A.name.trim() || !/^\S+@\S+\.\S+$/.test(A.email) || A.password.length < 6) { A.err = t('err_fields'); return renderAuth(); }
        A.busy = true; renderAuth();
        try {
          const r = await api('/api/auth/signup', 'POST', { name: A.name, email: A.email, password: A.password, company: A.company, profile: A.role });
          A.busy = false; A.password = '';
          startSession(r.token, r.user, true);
        } catch (err) { A.busy = false; A.err = err.code === 'exists' ? t('err_exists') : err.code === 'fields' ? t('err_fields') : err.message; renderAuth(); }
      } else {
        doLogin(A.email, A.password);
      }
    };
  }

  async function doLogin(email, password) {
    A.err = ''; A.busy = true; renderAuth();
    try {
      const r = await api('/api/auth/login', 'POST', { email, password });
      A.busy = false; A.password = '';
      startSession(r.token, r.user, false);
    } catch (err) { A.busy = false; A.err = err.code === 'wrong' ? t('err_wrong') : err.message; renderAuth(); }
  }

  function startSession(token, user, isNew) {
    TOKEN = token; ME = user; PROFILE = user.profile || 'shopper';
    localStorage.setItem('labelled.token', token);
    localStorage.setItem('labelled.hasAccount', '1');
    tellExtension('auth', { token, user, profile: PROFILE, server: location.origin });
    if (isNew) location.hash = '#/';
    startApp();
  }

  async function logout(silent) {
    if (!silent && TOKEN) { try { await fetch('/api/auth/logout', { method: 'POST', headers: { authorization: 'Bearer ' + TOKEN } }); } catch (e) { /* offline is fine */ } }
    TOKEN = ''; ME = null; chatLog.length = 0;
    localStorage.removeItem('labelled.token');
    tellExtension('logout');
    A.mode = 'login'; A.err = '';
    history.replaceState(null, '', '#/');
    renderAuth();
  }

  // =====================================================================
  // App shell
  // =====================================================================
  const NAV = {
    shopper: [['#/', 'nav_home', 'home'], ['#/check', 'nav_check', 'search'], ['#/scan', 'nav_scan', 'scan'], ['#/locker', 'nav_locker', 'lock'], ['#/saved', 'nav_saved', 'bookmark']],
    advertiser: [['#/', 'nav_home', 'home'], ['#/ad', 'nav_ad_check', 'mega'], ['#/past', 'nav_past', 'clock'], ['#/saved', 'nav_saved', 'bookmark']]
  };

  function startApp() {
    $('#authView').hidden = true;
    $('#shell').hidden = false;
    $('#chatFab').hidden = false;
    route();
    if (!localStorage.getItem(tutKey())) setTimeout(() => openTut(), 450);
  }

  function renderShell(cur) {
    document.documentElement.lang = S.lang;
    const newHref = PROFILE === 'advertiser' ? '#/ad' : '#/check';
    $('#side').innerHTML = `
      <a class="side-brand" href="#/"><img src="assets/logo.svg?v=5" alt="">Labelled</a>
      <a class="side-new" href="${newHref}">${ic('plus', 16)} ${esc(t('side_new_check'))}</a>
      <nav class="side-nav">${NAV[PROFILE].map(([h, k, i]) => `<a class="nv ${cur === h ? 'on' : ''}" href="${h}">${ic(i)}<span>${esc(t(k))}</span></a>`).join('')}</nav>
      <div class="side-foot">
        <button class="nv" id="sideTut">${ic('help')}<span>${esc(t('nav_guide'))}</span></button>
        <a class="nv ${cur === '#/extension' ? 'on' : ''}" href="#/extension">${ic('puzzle')}<span>${esc(t('nav_extension'))}</span></a>
        <a class="nv ${cur === '#/settings' ? 'on' : ''}" href="#/settings">${ic('gear')}<span>${esc(t('nav_settings'))}</span></a>
        <div class="side-me"><span class="avatar">${esc(initials(ME.name))}</span><div class="grow"><b>${esc(ME.name)}</b><small>${esc(t(PROFILE === 'advertiser' ? 'mode_advertiser' : 'mode_shopper'))}${PROFILE === 'advertiser' && ME.company ? ' · ' + esc(ME.company) : ''}</small></div>
          <button class="icon-btn" style="width:32px;height:32px" id="sideOut" title="${esc(t('log_out'))}" aria-label="${esc(t('log_out'))}">${ic('logout', 16)}</button></div>
      </div>`;
    $('#sideTut').onclick = () => { closeSide(); openTut(); };
    $('#sideOut').onclick = () => logout();
    $('#side').querySelectorAll('a').forEach(a => a.addEventListener('click', closeSide));
    $('#profileSeg').className = 'ptog-wrap';
    $('#profileSeg').innerHTML = R.profileToggle(t, PROFILE, 'on-dark');
    R.bindToggle($('#profileSeg .lb-ptoggle'), t, switchProfile);
    $('#langSel').innerHTML = langOptions();
    $('#chatTitle').textContent = t('chat_title');
    $('#chatSub').textContent = t('chat_sub');
    $('#chatIn').placeholder = t('chat_placeholder');
    $('#chatSend').textContent = t('chat_send');
    $('#chatFab').setAttribute('aria-label', t('chat_title'));
    $('.chat-logo').innerHTML = '<img src="assets/logo-tile.svg?v=5" alt="">';
    applyTheme();
    showDemoBar();
  }
  $('#langSel').onchange = (e) => setLang(e.target.value);
  $('#themeBtn').onclick = () => { S.theme = S.theme === 'dark' ? 'light' : 'dark'; saveSettings(); applyTheme(); };
  $('#menuBtn').onclick = () => $('#side').classList.toggle('open');
  function closeSide() { $('#side').classList.remove('open'); }

  function switchProfile(p) {
    if (p === PROFILE) return;
    PROFILE = p; ME.profile = p;
    api('/api/auth/me', 'PUT', { profile: p }).catch(() => {});
    tellExtension('profile', { profile: p });
    toast(t('switched_to', { p: t(p === 'advertiser' ? 'mode_advertiser' : 'mode_shopper') }));
    const app = $('#app'); app.classList.add('fade-out');
    setTimeout(() => { app.classList.remove('fade-out'); if ((location.hash || '#/') === '#/') route(); else location.hash = '#/'; }, 160);
    if (!localStorage.getItem(tutKey())) setTimeout(() => openTut(), 350);
  }

  function setBand({ hello = '', title = '', sub = '' }) {
    $('#bandTxt').innerHTML = `${hello ? `<div class="hello">${esc(hello)}</div>` : ''}<h1>${esc(title)}</h1>${sub ? `<p>${esc(sub)}</p>` : ''}`;
  }

  // =====================================================================
  // Results (shared by check, scan, ad check, history)
  // =====================================================================
  function showResult(container, data, ctx) {
    ctx = ctx || {};
    const html = data.mode === 'advertiser' ? R.advertiser(data, t) : R.analysis(data, t);
    container.innerHTML = `<div class="lb-root">${html}</div>`;
    R.bindTabs(container);
    let snapshotId = null;
    const score = data.mode === 'advertiser' ? data.credibility_score : data.green_score;
    container.querySelectorAll('[data-action]').forEach(btn => {
      btn.onclick = async () => {
        const a = btn.dataset.action;
        try {
          if (a === 'save') {
            await api('/api/saved', 'POST', { url: ctx.url || '', title: ctx.title || '', subject: data.subject || (ctx.text || '').slice(0, 70) || t('adv_title'), score, band: data.band, summary: data.summary, mode: data.mode, days: S.expiry, checkId: data.checkId || ctx.checkId || null });
            toast(t('saved_ok'));
          } else if (a === 'snapshot' || a === 'complain') {
            if (!snapshotId) {
              const snap = await api('/api/snapshots', 'POST', { url: ctx.url || '', title: ctx.title || data.subject || '', text: ctx.text || '', analysis: data, image: ctx.image || null, source: 'web' });
              snapshotId = snap.id;
              ctx.snapshot = { hash: snap.hash, at: snap.createdAt };
            }
            if (a === 'snapshot') toast(t('snapshot_ok'));
            else {
              btn.disabled = true;
              const draft = await api('/api/complaint', 'POST', { snapshotId, lang: S.lang, authority: 'CCPA' });
              closeModal();
              location.hash = '#/locker?draft=' + draft.id;
            }
          } else if (a === 'whatsapp' || a === 'gmail' || a === 'pdf') {
            await sharePdf(a, data, reportMeta(data, ctx), btn);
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

  // ---------- PDF report sharing (WhatsApp, Gmail, download) ----------
  const pdfCache = new WeakMap();
  const isMobile = () => /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
  const isLocal = () => /^(localhost|127\.|0\.0\.0\.0|\[::1\])/.test(location.hostname);
  function reportMeta(data, ctx, extra) {
    const raw = String(data.checkId || ctx.checkId || Math.random().toString(16).slice(2));
    return Object.assign({ id: 'LB-' + raw.slice(0, 8).toUpperCase(), user: ME ? ME.name : '', when: ctx.when || Date.now(), url: ctx.url || '', title: ctx.title || '', text: ctx.text || '', fromImage: !!(ctx.image || ctx.fromImage), lang: S.lang, snapshot: ctx.snapshot || null }, extra || {});
  }
  function downloadBlob(blob, name) {
    if (AND) { blobB64(blob).then(b => { AND.saveFile(b, name, blob.type || 'application/octet-stream'); }); return; }
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 30000);
  }
  async function makePdf(data, meta) {
    const key = S.lang;
    const hit = pdfCache.get(data);
    if (hit && hit.key === key) return hit.entry;
    const entry = await window.LabelledReport.pdf(data, meta, t);
    pdfCache.set(data, { key, entry });
    return entry;
  }
  async function sharePdf(kind, data, meta, btn) {
    let entry;
    const old = btn ? btn.innerHTML : '';
    try {
      if (btn) { btn.disabled = true; btn.innerHTML = `<span class="spin"></span><span>${esc(t('pdf_making'))}</span>`; }
      entry = await makePdf(data, meta);
    } finally { if (btn) { btn.disabled = false; btn.innerHTML = old; } }
    if (kind === 'pdf') { downloadBlob(entry.blob, entry.name); return; }
    const score = data.mode === 'advertiser' ? data.credibility_score : data.green_score;
    const subject = data.mode === 'advertiser' ? t('nav_ad_check') : (data.subject || '');
    let msg = t('rp_wa_msg', { s: subject, g: score == null ? '-' : R.starsOf(score).toFixed(1) + '/5 ★', n: score == null ? '-' : score });
    if (meta.reportId) msg += '\n' + location.origin + '/#/report?r=' + meta.reportId;
    else if (!isLocal()) { try { const r = await api('/api/reports', 'POST', { data, meta }); msg += '\n' + location.origin + '/#/report?r=' + r.id; } catch (e) { /* link is optional */ } }
    if (AND) { AND.shareFile(await blobB64(entry.blob), entry.name, 'application/pdf', msg, kind); return; }
    if (isMobile() && navigator.canShare && navigator.canShare({ files: [entry.file] })) {
      try { await navigator.share({ files: [entry.file], title: entry.name, text: msg }); return; }
      catch (e) { if (e.name === 'AbortError') return; if (e.name === 'NotAllowedError') { toast(t('pdf_ready')); return; } }
    }
    downloadBlob(entry.blob, entry.name);
    if (kind === 'whatsapp') { window.open('https://wa.me/?text=' + encodeURIComponent(msg), '_blank'); toast(t('pdf_attach_wa')); }
    else { window.open('https://mail.google.com/mail/?view=cm&fs=1&su=' + encodeURIComponent(t('report_title') + ': ' + subject) + '&body=' + encodeURIComponent(msg), '_blank'); toast(t('pdf_attach_gmail')); }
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
      if (window.innerWidth < 900) out.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } catch (e) {
      clearInterval(timer);
      out.innerHTML = `<div class="lb-root">${R.errorBox(t, e.message)}</div>`;
    }
  }

  async function openHistory(id) {
    try {
      const rec = await api('/api/history/' + id);
      modal('<div id="hOut"></div>');
      showResult($('#hOut'), rec.result, { url: rec.url, title: rec.title, text: rec.text, checkId: rec.id, when: rec.createdAt, fromImage: rec.fromImage });
    } catch (e) { toast(e.message); }
  }

  const emptyResult = () => `<div class="lb-root"><div style="margin-bottom:12px">${R.starsHtml(0, 'lg')}</div><div class="lb-muted lb-small" style="margin-bottom:10px">${esc(t('legend_title'))}</div>${R.legend(t)}</div>`;

  // =====================================================================
  // Pages
  // =====================================================================
  function sourceLabel(h) {
    if (h.url) return host(h.url);
    if (h.fromImage) return t('from_label');
    return t(h.mode === 'advertiser' ? 'from_ad' : 'from_text');
  }
  function checkCard(h) {
    const g = R.gradeOf(h.score);
    return `<button class="ccard" data-h="${esc(h.id)}">
      <div class="ccard-top"><div class="ccard-title">${esc(h.subject || h.title || '')}</div>${R.gradeTile(h.score)}</div>
      <div class="ccard-meta">${esc(sourceLabel(h))} · ${esc(fmtShort(h.createdAt))}</div>
      <div class="ccard-stars">${R.starsHtml(h.score)}</div>
      <div class="row" style="gap:6px">
        <span class="soft" style="--c:${g.color}">${esc(gradeLabel(h.score, h.mode))}</span>
        ${h.claimCount ? `<span class="soft soft-n">${esc(t(h.mode === 'advertiser' ? 'issues_n' : 'claims_n', { n: h.claimCount }))}</span>` : ''}
        ${h.warning ? `<span class="soft" style="--c:#b8860b">${ic('warn', 12)} ${esc(t('tab_brand'))}</span>` : ''}
      </div>
    </button>`;
  }
  function quickTiles() {
    const items = PROFILE === 'advertiser'
      ? [['#/ad', 'q_ad', 'mega'], ['#/extension', 'q_ext', 'puzzle'], ['#/saved', 'nav_saved', 'bookmark']]
      : [['#/check', 'q_check', 'search'], ['#/scan', 'q_scan', 'scan'], ['#/extension', 'q_ext', 'puzzle']];
    return `<div class="quick">${items.map(([h, k, i]) => `<a class="qtile" href="${h}"><span>${ic(i, 20)}</span>${esc(t(k))}</a>`).join('')}</div>`;
  }

  async function pageHome(el) {
    const first = (ME.name || '').split(/\s+/)[0];
    setBand({ hello: t('hello', { name: first }), title: ' ', sub: t(PROFILE === 'advertiser' ? 'home_sub_adv' : 'home_sub_user') });
    el.innerHTML = `<div class="lb-root">${R.loading(t, 0).replace(/<div class="lb-load-step[\s\S]*$/, '</div>')}</div>`;
    let hist = [];
    try { hist = await api('/api/history'); } catch (e) { el.innerHTML = `<div class="lb-root">${R.errorBox(t, e.message)}</div>`; return; }
    const need = hist.filter(h => h.score != null && h.score < 50).length;
    setBand({
      hello: t('hello', { name: first }),
      title: !hist.length ? t('home_start') : need ? (need === 1 ? t('home_need_look1') : t('home_need_look', { n: need })) : t('home_all_good'),
      sub: t(PROFILE === 'advertiser' ? 'home_sub_adv' : 'home_sub_user')
    });
    el.innerHTML = `
      <div class="home-grid">
        <section>
          <div class="sec-head"><h2>${esc(t(PROFILE === 'advertiser' ? 'home_your_ads' : 'home_your_checks'))}</h2>
            <a class="btn" href="${PROFILE === 'advertiser' ? '#/ad' : '#/check'}">${ic('plus', 16)} ${esc(t('new_check'))}</a></div>
          ${hist.length ? `<div class="checks">${hist.slice(0, 8).map(checkCard).join('')}</div>` : quickTiles()}
        </section>
        <aside class="stack">
          <section class="panel ext-card">
            <div class="sec-head" style="margin-bottom:8px"><h2>${esc(t('home_get_ext'))}</h2></div>${connChip()}
            <img src="assets/shot-extension.jpg" alt="${esc(t('ext_shot1'))}">
            <p>${esc(t('home_get_ext_sub'))}</p>
            <a class="btn btn-navy btn-full" href="#/extension">${ic('puzzle', 16)} ${esc(t('home_get_ext'))}</a>
          </section>
        </aside>
      </div>`;
    el.querySelectorAll('[data-h]').forEach(b => b.onclick = () => openHistory(b.dataset.h));
  }

  const SAMPLES = [
    ['Jacket', 'Vireo Active Recycled Running Jacket. Eco-friendly, planet-positive fabric. Made with recycled polyester. Carbon neutral delivery. Water-repellent finish.'],
    ['Water bottle', 'Packaged drinking water, 500 ml PET bottle. 100% recyclable bottle. Crush the bottle after use. PWM Reg. No. printed on label.'],
    ['T-shirt', 'Terra & Co. Organic Crew Tee. 100% Organic Cotton. GOTS certified, licence DEMO-1042. Eco-friendly dyes.'],
    ['Food label', 'Sunny Mango Fruit Drink, 200 ml. Made with real mango pulp. 100% natural. No added preservatives. Energy for your whole day. Ingredients: Water, Sugar, Mango pulp (12%), Acidity regulator (INS 330), Antioxidant (INS 300), Preservative (INS 211), Colour (INS 110), Added flavour (nature-identical, mango). Nutrition per 100 ml: Energy 62 kcal, Carbohydrate 15.3 g, of which sugars 14.6 g, Protein 0.1 g, Fat 0 g, Salt 0.03 g.']
  ];

  // ----- file upload (photo, PDF or text) for a claim check -----
  const FILE_ACCEPT = 'image/*,application/pdf,.pdf,.txt,.md,.csv,text/plain';
  function loadScript(src) {
    return new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => no(new Error('load ' + src)); document.head.appendChild(s); });
  }
  function imageFromBlob(blob) {
    return new Promise((ok, no) => {
      const img = new Image();
      img.onload = () => { const c = downscale(img, img.naturalWidth, img.naturalHeight, 1600); URL.revokeObjectURL(img.src); ok(c.toDataURL('image/jpeg', 0.85)); };
      img.onerror = () => no(new Error(t('file_bad')));
      img.src = URL.createObjectURL(blob);
    });
  }
  async function readClaimFile(f) {
    const name = f.name || 'file';
    if (f.size > 15 * 1024 * 1024) throw new Error(t('file_big'));
    if (/^image\//.test(f.type) || /\.(jpe?g|png|webp|gif|heic)$/i.test(name)) return { name, kind: 'image', image: await imageFromBlob(f) };
    if (f.type === 'application/pdf' || /\.pdf$/i.test(name)) {
      if (!window.pdfjsLib) { await loadScript('vendor/pdf.min.js'); window.pdfjsLib.GlobalWorkerOptions.workerSrc = 'vendor/pdf.worker.min.js'; }
      const pdf = await window.pdfjsLib.getDocument({ data: new Uint8Array(await f.arrayBuffer()) }).promise;
      let text = '';
      for (let i = 1; i <= Math.min(pdf.numPages, 12) && text.length < 20000; i++) {
        const tc = await (await pdf.getPage(i)).getTextContent();
        text += tc.items.map(x => x.str).join(' ') + '\n';
      }
      text = text.replace(/[ \t]+/g, ' ').trim();
      if (text.length >= 40) return { name, kind: 'pdf', text: text.slice(0, 20000), pages: pdf.numPages };
      // scanned PDF: send page 1 as a picture
      const page = await pdf.getPage(1); const vp = page.getViewport({ scale: 1.6 });
      const c = document.createElement('canvas'); c.width = vp.width; c.height = vp.height;
      await page.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise;
      const small = downscale(c, c.width, c.height, 1600);
      return { name, kind: 'pdf', image: small.toDataURL('image/jpeg', 0.85), pages: pdf.numPages };
    }
    if (/^text\//.test(f.type) || /\.(txt|md|csv)$/i.test(name)) return { name, kind: 'text', text: (await f.text()).slice(0, 20000) };
    throw new Error(t('file_bad'));
  }
  /** Adds an "Upload a file" button; returns a getter for the chosen file. */
  function fileField(btnWrap, prevEl) {
    let file = null;
    btnWrap.innerHTML = `<label class="btn">${ic('upload', 16)} ${esc(t('file_btn'))}<input type="file" accept="${FILE_ACCEPT}" hidden></label>`;
    const input = btnWrap.querySelector('input');
    const show = () => {
      if (!file) { prevEl.innerHTML = ''; return; }
      prevEl.innerHTML = `<div class="file-chip">${file.image ? `<img src="${file.image}" alt="">` : `<span class="file-ic">${ic(file.kind === 'pdf' ? 'pdf' : 'doc', 20)}</span>`}
        <div class="grow"><b>${esc(file.name)}</b><small>${esc(file.kind === 'image' ? t('file_photo') : file.kind === 'pdf' ? t('file_pdf', { n: file.pages || 1 }) : t('file_text'))}${file.text ? ' · ' + esc(t('file_chars', { n: file.text.length })) : ''}</small></div>
        <button class="icon-btn" type="button" aria-label="${esc(t('file_remove'))}" title="${esc(t('file_remove'))}">${ic('x', 16)}</button></div>`;
      prevEl.querySelector('button').onclick = () => { file = null; input.value = ''; show(); };
    };
    input.onchange = async () => {
      const f = input.files[0]; if (!f) return;
      prevEl.innerHTML = `<div class="file-chip"><span class="spin"></span><div class="grow"><b>${esc(f.name)}</b><small>${esc(t('file_reading'))}</small></div></div>`;
      try { file = await readClaimFile(f); } catch (e) { file = null; toast(e.message || t('file_bad')); }
      show();
    };
    return () => file;
  }
  /** Build the analyse payload from typed text plus an optional file. */
  function withFile(v, file) {
    const text = [v, file && file.text ? `[${file.name}]\n${file.text}` : ''].filter(Boolean).join('\n\n');
    return { text, image: file && file.image ? { data: file.image, mediaType: 'image/jpeg' } : null, title: file ? file.name : '' };
  }

  function pageCheck(el, params) {
    setBand({ title: t('check_title'), sub: t('check_sub') });
    el.innerHTML = `
      <div class="grid2">
        <div class="panel">
          <textarea id="ckText" class="textarea" placeholder="${esc(t('check_placeholder'))}"></textarea>
          <div id="ckPrev"></div>
          <div class="row mt"><button id="ckGo" class="btn btn-primary">${esc(t('check_btn'))}</button><span id="ckFile"></span></div>
          <div class="file-hint">${esc(t('file_hint'))}</div>
          <div class="chips mt">${SAMPLES.map((s, i) => `<button class="chip-btn" data-s="${i}">${esc(s[0] === 'Food label' ? t('sample_food') : s[0])}</button>`).join('')}</div>
        </div>
        <div id="ckOut" class="panel">${emptyResult()}</div>
      </div>`;
    const ta = $('#ckText');
    if (params.get('text')) ta.value = params.get('text');
    el.querySelectorAll('[data-s]').forEach(b => b.onclick = () => { ta.value = SAMPLES[b.dataset.s][1]; });
    const getFile = fileField($('#ckFile'), $('#ckPrev'));
    $('#ckGo').onclick = async () => {
      const v = ta.value.trim();
      const file = getFile();
      if (!v && !file) return ta.focus();
      const out = $('#ckOut');
      if (file) {
        const p = withFile(v, file);
        await runAnalysis(out, { ...p, mode: 'shopper' }, { text: p.text.slice(0, 3000), title: file.name, fromImage: !!p.image });
      } else if (isUrl(v)) {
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
  function findQr(canvas, fast) {
    if (!window.jsQR) return null;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const code = window.jsQR(img.data, img.width, img.height, { inversionAttempts: fast ? 'dontInvert' : 'attemptBoth' });
    return code ? code.data : null;
  }
  // Native detector (Chrome on Android, Edge, Chrome OS) is faster and reads small or angled codes better.
  let barcodeDetector = null;
  async function nativeQr(source) {
    try {
      if (barcodeDetector === null) {
        barcodeDetector = ('BarcodeDetector' in window && (await window.BarcodeDetector.getSupportedFormats()).includes('qr_code'))
          ? new window.BarcodeDetector({ formats: ['qr_code'] }) : false;
      }
      if (!barcodeDetector) return null;
      const r = await barcodeDetector.detect(source);
      return r && r[0] ? r[0].rawValue : null;
    } catch (e) { barcodeDetector = false; return null; }
  }
  /** Centre crop at higher resolution, for QR codes that are small in the frame. */
  function centreCrop(v, frac, max) {
    const w = v.videoWidth * frac, h = v.videoHeight * frac;
    const s = Math.min(1, max / Math.max(w, h));
    const c = document.createElement('canvas'); c.width = Math.round(w * s); c.height = Math.round(h * s);
    c.getContext('2d').drawImage(v, (v.videoWidth - w) / 2, (v.videoHeight - h) / 2, w, h, 0, 0, c.width, c.height);
    return c;
  }

  function pageScan(el) {
    setBand({ title: t('scan_title'), sub: t('scan_sub') });
    el.innerHTML = `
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
        <div id="scOut" class="panel">${emptyResult()}</div>
      </div>`;
    const box = $('#camBox'), out = $('#scOut');

    function showQr(data) {
      const q = $('#qrBox'); q.hidden = false;
      const link = isUrl(data);
      q.innerHTML = `<div class="qr-chip">${R.ICON.ok}<div style="flex:1;min-width:0"><b>${esc(t('qr_found'))}</b><div style="word-break:break-all">${esc(data)}</div></div><button class="btn btn-primary" id="qrGo">${esc(t(link ? 'check_link' : 'qr_check_text'))}</button></div>`;
      try { if (navigator.vibrate) navigator.vibrate(60); } catch (e) { /* optional */ }
      const fr = box.querySelector('.cam-frame'); if (fr) { fr.classList.add('hit'); setTimeout(() => fr.classList.remove('hit'), 900); }
      $('#qrGo').onclick = async () => {
        if (stream) { stopCamera(); box.innerHTML = `<span>${R.ICON.camera}</span>`; $('#camBtn').textContent = t('scan_camera'); $('#capBtn').disabled = true; }
        if (!link) { await runAnalysis(out, { text: `QR code text: ${data}`, mode: 'shopper' }, { text: data, title: t('qr_found') }); return; }
        out.innerHTML = `<div class="lb-root">${R.loading(t, 0)}</div>`;
        try {
          const page = await api('/api/fetch-url', 'POST', { url: data });
          await runAnalysis(out, { text: page.text, url: page.url, title: page.title, mode: 'shopper' }, { url: page.url, title: page.title, text: page.text.slice(0, 3000) });
        } catch (e) {
          // page could not be opened (offline, blocked or not a web page): check the link itself instead
          await runAnalysis(out, { text: `QR code link: ${data}`, url: data, mode: 'shopper' }, { url: data, title: t('qr_found'), text: data });
        }
      };
    }

    async function analyseCanvas(canvas) {
      const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
      box.innerHTML = `<img src="${dataUrl}" alt="">`;
      const qr = findQr(canvas); if (qr) showQr(qr);
      await runAnalysis(out, { image: { data: dataUrl, mediaType: 'image/jpeg' }, text: qr ? `QR code on label: ${qr}` : '', mode: 'shopper' }, { image: dataUrl, title: t('scan_title'), text: qr || '' });
    }

    $('#camBtn').onclick = async () => {
      if (stream) { stopCamera(); box.innerHTML = `<span>${R.ICON.camera}</span>`; $('#camBtn').textContent = t('scan_camera'); $('#capBtn').disabled = true; return; }
      if (!window.isSecureContext || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return toast(t('cam_insecure'));
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false });
      } catch (e) {
        stream = null;
        return toast(e && (e.name === 'NotAllowedError' || e.name === 'SecurityError') ? t('cam_denied') : e && e.name === 'NotFoundError' ? t('cam_none') : (e.message || t('cam_denied')));
      }
      box.innerHTML = `<video id="vid" playsinline autoplay muted></video><div class="cam-frame"></div><div class="cam-live"><i></i>LIVE</div>`;
      const v = $('#vid'); v.srcObject = stream;
      $('#camBtn').textContent = t('scan_stop'); $('#capBtn').disabled = false;
      let lastQr = '', busy = false, tick = 0;
      qrTimer = setInterval(async () => {
        if (busy || !v.videoWidth || !stream) return;
        busy = true; tick++;
        try {
          let qr = await nativeQr(v);
          if (!qr) {
            // alternate: whole frame (fast), centre crop at higher detail, then a thorough pass
            const c = tick % 3 === 1 ? centreCrop(v, 0.6, 720) : downscale(v, v.videoWidth, v.videoHeight, 720);
            qr = findQr(c, tick % 3 !== 0);
          }
          if (qr && qr !== lastQr) { lastQr = qr; showQr(qr); }
        } finally { busy = false; }
      }, 250);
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

  // ----- advertiser: check an ad -----
  function pageAd(el) {
    setBand({ title: t('nav_ad_check'), sub: t('adv_sub') });
    el.innerHTML = `
      <div class="grid2">
        <div class="panel">
          <textarea id="adText" class="textarea" placeholder="${esc(t('adv_placeholder'))}"></textarea>
          <div class="row mt"><button id="adGo" class="btn btn-primary">${esc(t('adv_btn'))}</button>
            <span id="adFile"></span>
            <button class="chip-btn" id="adSample">Sample ad</button></div>
          <div class="file-hint">${esc(t('file_hint'))}</div>
          <div id="adPrev" class="mt"></div>
        </div>
        <div id="adOut" class="panel">${emptyResult()}</div>
      </div>`;
    $('#adSample').onclick = () => { $('#adText').value = 'Introducing our 100% sustainable, eco-friendly sneakers. Natural, chemical-free and carbon neutral, so you can run green.'; };
    const getFile = fileField($('#adFile'), $('#adPrev'));
    $('#adGo').onclick = () => {
      const v = $('#adText').value.trim();
      const file = getFile();
      if (!v && !file) return $('#adText').focus();
      const p = withFile(v, file);
      runAnalysis($('#adOut'), { ...p, mode: 'advertiser' }, { text: p.text.slice(0, 3000), title: file ? file.name : t('adv_title') });
    };
  }

  // ----- proof locker -----
  function wordDiff(a, b) {
    const X = (a || '').split(/\s+/).slice(0, 400), Y = (b || '').split(/\s+/).slice(0, 400);
    const m = X.length, n = Y.length;
    const dp = Array.from({ length: m + 1 }, () => new Uint16Array(n + 1));
    for (let i = m - 1; i >= 0; i--) for (let j = n - 1; j >= 0; j--) dp[i][j] = X[i] === Y[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    let i = 0, j = 0; const out = [];
    while (i < m && j < n) {
      if (X[i] === Y[j]) { out.push(esc(X[i])); i++; j++; }
      else if (dp[i + 1][j] >= dp[i][j + 1]) out.push(`<del>${esc(X[i++])}</del>`);
      else out.push(`<ins>${esc(Y[j++])}</ins>`);
    }
    while (i < m) out.push(`<del>${esc(X[i++])}</del>`);
    while (j < n) out.push(`<ins>${esc(Y[j++])}</ins>`);
    return out.join(' ');
  }

  async function pageLocker(el, params) {
    setBand({ title: t('locker_title'), sub: t('locker_sub') });
    const tab = params.get('draft') ? 'drafts' : (params.get('tab') || 'snapshots');
    el.innerHTML = `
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
    const imgUrl = (id) => `/api/snapshots/${encodeURIComponent(id)}/image?token=${encodeURIComponent(TOKEN)}`;
    body.innerHTML = `<div class="list">${Object.entries(groups).map(([k, list]) => {
      const first = list[0];
      return `<div class="item">
        <div class="item-head"><div class="grow"><div class="item-title">${esc(first.title || (first.analysis && first.analysis.subject) || k)}</div>
          <div class="item-meta">${first.url ? `<a href="${esc(first.url)}" target="_blank" rel="noopener">${esc(first.url)}</a> · ` : ''}${list.length} ${esc(t('versions'))}</div></div>
          ${list.length > 1 ? `<button class="btn" data-cmp="${esc(k)}">${esc(t('compare'))}</button>` : ''}</div>
        ${list.map(s => {
          const sc = s.analysis ? (s.analysis.mode === 'advertiser' ? s.analysis.credibility_score : s.analysis.green_score) : null;
          return `<div class="ver">
            ${s.hasImage ? `<a href="${imgUrl(s.id)}" target="_blank" rel="noopener"><img src="${imgUrl(s.id)}" alt=""></a>` : ''}
            <div style="flex:1;min-width:200px"><b>${esc(fmtTime(s.createdAt))}</b><br><code>${esc(t('fingerprint'))}: ${esc(s.hash.slice(0, 16))}…</code>
              <div class="lb-small">${esc((s.text || '').slice(0, 140))}</div></div>
            ${sc != null ? R.gradeTile(sc, 'sm') : ''}
            <button class="btn" data-draft="${esc(s.id)}">${esc(t('draft_make'))}</button>
            <button class="btn" data-del="${esc(s.id)}">${esc(t('act_delete'))}</button>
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
      <div class="list">${drafts.map(d => `<div class="item" style="cursor:pointer;${d.id === cur.id ? 'border-color:var(--lb-navy)' : ''}" data-open="${esc(d.id)}">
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
    body.innerHTML = `<div class="checks">${h.map(checkCard).join('')}</div>`;
    body.querySelectorAll('[data-h]').forEach(x => x.onclick = () => openHistory(x.dataset.h));
  }

  async function pagePast(el) {
    setBand({ title: t('nav_past'), sub: t('home_sub_adv') });
    el.innerHTML = '<div id="pastBody"></div>';
    try { await renderHistory($('#pastBody')); } catch (e) { $('#pastBody').innerHTML = `<div class="lb-root">${R.errorBox(t, e.message)}</div>`; }
  }

  // ----- saved -----
  async function pageSaved(el) {
    setBand({ title: t('saved_title'), sub: t('saved_sub') });
    el.innerHTML = '<div id="svList"></div>';
    const draw = async () => {
      const items = await api('/api/saved');
      const box = $('#svList');
      if (!items.length) { box.innerHTML = `<div class="empty">${esc(t('empty_saved'))}</div>`; return; }
      box.innerHTML = `<div class="list">${items.map(s => {
        const days = Math.max(0, Math.ceil((s.expiresAt - Date.now()) / 86400000));
        const g = R.gradeOf(s.score);
        const msg = `Labelled: ${s.subject}\n${g.stars == null ? '-' : g.stars.toFixed(1)}/5 (${s.score ?? '-'}/100, ${gradeLabel(s.score, s.mode)})\n${s.summary || ''}\n${s.url || ''}`;
        return `<div class="item"><div class="item-head">
          ${R.gradeTile(s.score)}
          <div class="grow"><div class="item-title">${esc(s.subject || s.title)}</div>
            <div class="item-meta"><span class="soft" style="--c:${g.color}">${esc(gradeLabel(s.score, s.mode))}</span> · ${esc(t('expires_in', { n: days }))}</div>
            <p class="lb-small" style="margin:6px 0 0">${esc(s.summary || '')}</p>
            ${s.url ? `<a class="lb-small" href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.url)}</a>` : ''}</div></div>
          <div class="row">
            ${s.checkId ? `<button class="btn" data-h="${esc(s.checkId)}">${esc(t('act_open'))}</button>` : ''}
            ${s.checkId ? `<button class="btn" data-share="whatsapp" data-c="${esc(s.checkId)}">${R.ICON.chat} ${esc(t('act_wa_pdf'))}</button>
            <button class="btn" data-share="gmail" data-c="${esc(s.checkId)}">${R.ICON.mail} ${esc(t('act_gmail_pdf'))}</button>` : `<a class="btn" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(msg)}">${R.ICON.chat} ${esc(t('act_share_wa'))}</a>`}
            <button class="btn" data-rm="${esc(s.id)}">${esc(t('act_delete'))}</button></div></div>`;
      }).join('')}</div>`;
      box.querySelectorAll('[data-rm]').forEach(b => b.onclick = async () => { await api('/api/saved/' + b.dataset.rm, 'DELETE'); draw(); });
      box.querySelectorAll('[data-h]').forEach(b => b.onclick = () => openHistory(b.dataset.h));
      box.querySelectorAll('[data-share]').forEach(b => b.onclick = async () => {
        try {
          const rec = await api('/api/history/' + b.dataset.c);
          await sharePdf(b.dataset.share, rec.result, reportMeta(rec.result, { url: rec.url, title: rec.title, text: rec.text, checkId: rec.id, when: rec.createdAt, fromImage: rec.fromImage }), b);
        } catch (e) { toast(e.message); }
      });
    };
    draw().catch(e => { $('#svList').innerHTML = `<div class="lb-root">${R.errorBox(t, e.message)}</div>`; });
  }

  // ----- extension -----
  function connChip() {
    return `<span class="conn ${EXT ? 'on' : ''}" id="extConn"><i></i>${esc(t(EXT ? 'ext_connected' : 'ext_not_connected'))}</span>`;
  }
  function pageExtension(el) {
    setBand({ title: t('ext_title'), sub: t('ext_sub') });
    el.innerHTML = `
      <div class="grid2" style="grid-template-columns:minmax(0,1fr) minmax(0,1.5fr)">
        <section class="panel install">
          <div class="sec-head"><h2>${esc(t('install_title'))}</h2>${connChip()}</div>
          <ol>${['install1', 'install2', 'install3', 'install4'].map(k => `<li>${esc(t(k)).replace('chrome://extensions', '<code>chrome://extensions</code>')}</li>`).join('')}</ol>
          <a class="btn btn-navy btn-lg btn-full mt" href="downloads/labelled-extension.zip" download>${ic('download', 18)} ${esc(t('download_ext'))}</a>
          <div class="sec-head mt"><h2>${esc(t('how_title'))}</h2></div>
          <ol>${['how1', 'how2', 'how3'].map(k => `<li>${esc(t(k))}</li>`).join('')}</ol>
        </section>
        <section class="shots" style="grid-template-columns:1fr">
          <figure class="shot"><img src="assets/shot-extension.jpg" alt="${esc(t('ext_shot1'))}"><figcaption>${esc(t('ext_shot1'))}</figcaption></figure>
        </section>
      </div>`;
  }

  // ----- settings -----
  function pageSettings(el) {
    setBand({ title: t('settings_title'), sub: ME.email });
    el.innerHTML = `
      <div class="panel" style="max-width:760px">
        <div class="sec-head"><h2>${esc(t('set_account'))}</h2></div>
        <div class="set-row"><b>${esc(t('f_name'))}</b><input class="input" id="sName" value="${esc(ME.name)}" maxlength="60"></div>
        <div class="set-row"><b>${esc(t('f_company'))}</b><input class="input" id="sCompany" value="${esc(ME.company || '')}" maxlength="80"></div>
        <div class="set-row"><b>${esc(t('f_email'))}</b><span class="muted">${esc(ME.email)}</span></div>
        <div class="set-row"><b>${esc(t('set_profile'))}</b><span id="sProf">${R.profileToggle(t, PROFILE)}</span></div>
        <div class="sec-head" style="margin-top:22px"><h2>${esc(t('settings_title'))}</h2></div>
        <div class="set-row"><b>${esc(t('set_language'))}</b><select class="select" id="sLang">${langOptions()}</select></div>
        <div class="set-row"><b>${esc(t('set_theme'))}</b><select class="select" id="sTheme"><option value="light" ${S.theme === 'light' ? 'selected' : ''}>${esc(t('theme_light'))}</option><option value="dark" ${S.theme === 'dark' ? 'selected' : ''}>${esc(t('theme_dark'))}</option></select></div>
        <div class="set-row"><b>${esc(t('set_voice'))}</b><label class="switch"><input type="checkbox" id="sVoice" ${S.voice ? 'checked' : ''}><span></span></label></div>
        <div class="set-row"><b>${esc(t('set_expiry'))}</b><select class="select" id="sExp">${[7, 15, 30, 60, 90].map(d => `<option value="${d}" ${+S.expiry === d ? 'selected' : ''}>${d} ${esc(t('days'))}</option>`).join('')}</select></div>
        <div class="set-row"><b>${esc(t('nav_guide'))}</b><button class="btn" id="sTut">${ic('help', 16)} ${esc(t('set_tutorial'))}</button></div>
        ${AND ? `<div class="set-row"><b>${esc(t('app_server'))}</b><button class="btn" id="sServer">${esc(AND.serverAddress())}</button></div>` : ''}
        <div class="set-row"><b>${esc(t('log_out'))}</b><button class="btn" id="sOut">${ic('logout', 16)} ${esc(t('log_out'))}</button></div>
        <div class="set-row" style="border:0"><b>${esc(t('set_clear'))}</b><button class="btn" id="sClear" style="color:var(--lb-unconfirmed)">${esc(t('act_delete'))}</button></div>
      </div>`;
    const saveAcct = async () => {
      try { const r = await api('/api/auth/me', 'PUT', { name: $('#sName').value.trim() || ME.name, company: $('#sCompany').value.trim() }); ME = r.user; renderShell('#/settings'); toast(t('saved_ok')); } catch (e) { toast(e.message); }
    };
    $('#sName').onchange = saveAcct; $('#sCompany').onchange = saveAcct;
    R.bindToggle($('#sProf .lb-ptoggle'), t, switchProfile);
    $('#sLang').onchange = (e) => setLang(e.target.value);
    if (AND && $('#sServer')) $('#sServer').onclick = () => AND.changeServer();
    $('#sTheme').onchange = (e) => { S.theme = e.target.value; saveSettings(); applyTheme(); };
    $('#sVoice').onchange = (e) => { S.voice = e.target.checked; saveSettings(); };
    $('#sExp').onchange = (e) => { S.expiry = +e.target.value; saveSettings(); };
    $('#sTut').onclick = () => openTut();
    $('#sOut').onclick = () => logout();
    $('#sClear').onclick = async () => {
      if (!confirm(t('set_clear') + '?')) return;
      await api('/api/all', 'DELETE'); toast(t('cleared'));
    };
  }

  // =====================================================================
  // How to use: DraftIt-style walkthrough with Listen
  // =====================================================================
  const TUT = {
    shopper: [['u1', 'puzzle'], ['u2', 'cursor'], ['u3', 'grade'], ['u4', 'link'], ['u5', 'bookmark']],
    advertiser: [['a1', 'mega'], ['a2', 'grade'], ['a3', 'tool'], ['a4', 'check']]
  };
  const tutKey = () => `labelled.tut.${ME ? ME.id : 'anon'}.${PROFILE}`;
  let tutStep = 0, tutSpeaking = false;

  function openTut() {
    tutStep = 0; tutSpeaking = false;
    drawTut();
    document.addEventListener('keydown', tutKeys);
  }
  function drawTut() {
    const steps = TUT[PROFILE];
    const [k, icon] = steps[tutStep];
    const last = tutStep === steps.length - 1;
    const box = $('#tut'); box.hidden = false;
    box.innerHTML = `<div class="tut-wrap" role="dialog" aria-modal="true" aria-label="${esc(t('tut_title'))}"><div class="tut-card">
      <div class="tut-top"><span>${esc(t('tut_title'))} · ${tutStep + 1}/${steps.length}</span><button class="link" id="tSkip">${esc(t('skip'))}</button></div>
      <div class="tut-ico">${ic(icon, 28)}</div>
      <h2>${esc(t('tut_' + k + 't'))}</h2>
      <p>${esc(t('tut_' + k + 'b'))}</p>
      <button class="tut-listen ${tutSpeaking ? 'on' : ''}" id="tListen">${R.ICON.speak} ${esc(t(tutSpeaking ? 'act_stop' : 'act_listen'))}</button>
      <div class="tut-dots">${steps.map((_, i) => `<i class="${i === tutStep ? 'on' : ''}"></i>`).join('')}</div>
      <div class="tut-foot"><button class="tut-back" id="tBack" ${tutStep === 0 ? 'disabled' : ''}>${esc(t('tut_back'))}</button><button class="btn btn-navy btn-lg" id="tNext">${esc(t(last ? 'done' : 'tut_next'))}</button></div>
    </div></div>`;
    $('#tSkip').onclick = closeTut;
    $('#tBack').onclick = () => tutGo(-1);
    $('#tNext').onclick = () => tutGo(1);
    $('#tListen').onclick = () => {
      if (tutSpeaking) { stopSpeak(); return; }
      tutSpeaking = true; drawTut();
      speak(`${t('tut_' + k + 't')}. ${t('tut_' + k + 'b')}`, () => { tutSpeaking = false; if (!$('#tut').hidden) drawTut(); });
    };
    $('#tut').querySelector('.tut-wrap').onclick = (e) => { if (e.target.classList.contains('tut-wrap')) closeTut(); };
  }
  function tutGo(d) {
    stopSpeak(); tutSpeaking = false;
    const n = tutStep + d;
    if (n >= TUT[PROFILE].length) return closeTut();
    tutStep = Math.max(0, n); drawTut();
  }
  function tutKeys(e) {
    if ($('#tut').hidden) return;
    if (e.key === 'Escape') closeTut();
    else if (e.key === 'ArrowRight') tutGo(1);
    else if (e.key === 'ArrowLeft') tutGo(-1);
  }
  function closeTut() {
    stopSpeak(); tutSpeaking = false;
    $('#tut').hidden = true; $('#tut').innerHTML = '';
    localStorage.setItem(tutKey(), '1');
    document.removeEventListener('keydown', tutKeys);
  }

  // =====================================================================
  // Chatbot (floating, bottom right)
  // =====================================================================
  const chatLog = [];
  function md(text) {
    const h = esc(text).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/(https?:\/\/[^\s)<]+)/g, '<a href="$1" target="_blank" rel="noopener">$1</a>');
    return h.split(/\n{2,}/).map(p => `<p>${p.replace(/\n/g, '<br>')}</p>`).join('');
  }
  function drawChat() {
    const box = $('#msgs');
    box.innerHTML = `<div class="msg bot">${md(t('chat_hello'))}</div>` + chatLog.map(m => `<div class="msg ${m.role === 'user' ? 'user' : 'bot'}">${m.role === 'user' ? esc(m.content) : md(m.content)}${m.sources && m.sources.length ? `<div class="lb-root lb-tags">${m.sources.map(s => `<a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.title || host(s.url))} ${R.ICON.link}</a>`).join('')}</div>` : ''}</div>`).join('');
    box.scrollTop = box.scrollHeight;
  }
  $('#chatFab').onclick = () => {
    const box = $('#chatBox');
    box.hidden = !box.hidden;
    if (!box.hidden) { drawChat(); $('#chatIn').focus(); }
  };
  $('#chatX').onclick = () => { $('#chatBox').hidden = true; };
  $('#chatForm').onsubmit = async (e) => {
    e.preventDefault();
    const q = $('#chatIn').value.trim(); if (!q) return;
    $('#chatIn').value = '';
    chatLog.push({ role: 'user', content: q }); drawChat();
    $('#msgs').insertAdjacentHTML('beforeend', '<div class="msg bot">…</div>'); $('#msgs').scrollTop = $('#msgs').scrollHeight;
    try {
      const r = await api('/api/chat', 'POST', { lang: S.lang, messages: chatLog.map(m => ({ role: m.role, content: m.content })) });
      chatLog.push({ role: 'assistant', content: r.text, sources: r.sources });
    } catch (err) { chatLog.push({ role: 'assistant', content: err.message }); }
    drawChat();
  };

  // =====================================================================
  // Report page: opened from the extension's WhatsApp / Gmail / PDF buttons
  // =====================================================================
  async function renderReportPage(params) {
    stopSpeak();
    $('#authView').hidden = true; $('#shell').hidden = true; $('#chatFab').hidden = true; $('#chatBox').hidden = true;
    const v = $('#reportView'); v.hidden = false;
    document.documentElement.lang = S.lang;
    v.innerHTML = `<header class="rpv-top"><a class="rpv-brand" href="#/"><img src="assets/logo-tile.svg?v=5" alt="">Labelled</a><div class="grow"></div><select class="band-select" id="rLang">${langOptions()}</select></header><main class="rpv-main" id="rpvMain"><div class="lb-root">${R.loading(t, 0).replace(/<div class="lb-load-step[\s\S]*$/, '</div>')}</div></main>`;
    $('#rLang').onchange = (e) => { S.lang = e.target.value; saveSettings(); renderReportPage(params); };
    const main = $('#rpvMain');
    let rec;
    try { rec = await api('/api/reports/' + encodeURIComponent(params.get('r') || '')); }
    catch (e) { main.innerHTML = `<div class="empty">${esc(t('rp_not_found'))}</div><a class="btn btn-primary" href="#/">${esc(t('rp_back'))}</a>`; return; }
    const meta = Object.assign({}, rec.meta, { id: 'LB-' + rec.id.slice(0, 8).toUpperCase(), lang: S.lang, reportId: rec.id });
    const via = params.get('via') || '';
    const btn = (k, icon, label) => `<button class="btn ${via === k ? 'btn-primary' : ''}" data-k="${k}">${icon}<span>${esc(t(label))}</span></button>`;
    main.innerHTML = `
      <section class="panel rpv-card"><h1>${esc(t('rp_share_title'))}</h1><p>${esc(t('rp_share_sub'))}</p>
        <div class="row">${btn('whatsapp', R.ICON.chat, 'act_wa_pdf')}${btn('gmail', R.ICON.mail, 'act_gmail_pdf')}${btn('pdf', R.ICON.pdf, 'act_pdf')}<a class="btn" href="#/">${esc(t('rp_back'))}</a></div></section>
      <div class="rpv-paper lb-root" data-theme="light">${window.LabelledReport.html(rec.data, meta, t)}</div>`;
    main.querySelectorAll('[data-k]').forEach(b => b.onclick = () => sharePdf(b.dataset.k, rec.data, meta, b).catch(e => toast(e.message)));
    makePdf(rec.data, meta).catch(() => {}); // get the PDF ready so the share opens instantly
  }

  // =====================================================================
  // Router
  // =====================================================================
  const PAGES = {
    shopper: { '#/': pageHome, '#/check': pageCheck, '#/scan': pageScan, '#/locker': pageLocker, '#/saved': pageSaved, '#/extension': pageExtension, '#/settings': pageSettings },
    advertiser: { '#/': pageHome, '#/ad': pageAd, '#/past': pagePast, '#/saved': pageSaved, '#/extension': pageExtension, '#/settings': pageSettings }
  };
  function route() {
    let [path, q] = (location.hash || '#/').split('?');
    if (path === '' || path === '#') path = '#/';
    if (path === '#/report') { stopCamera(); return renderReportPage(new URLSearchParams(q || '')); }
    $('#reportView').hidden = true;
    if (!ME) { renderAuth(); return; }
    $('#authView').hidden = true; $('#shell').hidden = false; $('#chatFab').hidden = false;
    stopCamera(); stopSpeak();
    if (path === '#/guide') { history.replaceState(null, '', '#/'); path = '#/'; setTimeout(openTut, 50); }
    const params = new URLSearchParams(q || '');
    const page = PAGES[PROFILE][path];
    if (!page) { location.hash = '#/'; return; }
    renderShell(path);
    page($('#app'), params);
    window.scrollTo(0, 0);
  }
  window.addEventListener('hashchange', route);

  // ---------- boot ----------
  applyTheme();
  (async function boot() {
    if ((location.hash || '').startsWith('#/report')) {
      if (TOKEN) { try { const r = await api('/api/auth/me'); ME = r.user; PROFILE = ME.profile || 'shopper'; } catch (e) { /* the report page works without login */ } }
      return route();
    }
    if (!TOKEN) return renderAuth();
    try {
      const r = await api('/api/auth/me');
      ME = r.user; PROFILE = ME.profile || 'shopper';
      tellExtension('auth', { token: TOKEN, user: ME, profile: PROFILE, server: location.origin });
      startApp();
    } catch (e) {
      TOKEN = ''; localStorage.removeItem('labelled.token');
      renderAuth();
    }
  })();
})();
