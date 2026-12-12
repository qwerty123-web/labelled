// Labelled toolbar popup: account, User/Advertiser profile, quick start and settings.
const I = window.LabelledI18n;
const R = window.LabelledRender;
const NAV_IC = {
  nav_home: '<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
  nav_locker: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
  nav_past: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  nav_saved: '<path d="M6 3h12v18l-6-4-6 4z"/>',
  nav_guide: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6V14M12 17.5v.01"/>'
};
const navIc = (k) => `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${NAV_IC[k] || ''}</svg>`;
const DEF = { lang: 'en', theme: 'light', mode: 'shopper', activation: true, voice: false, expiry: 30, server: 'http://localhost:3000' };
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

chrome.storage.sync.get(DEF, (S) => {
  chrome.storage.local.get({ auth: null }, ({ auth }) => {
    let AUTH = auth;
    const t = (k) => I.t(S.lang, k);
    const mode = () => (AUTH && AUTH.profile) || S.mode;
    const save = (patch) => { Object.assign(S, patch); chrome.storage.sync.set(patch); draw(); };
    const open = (path) => chrome.tabs.create({ url: S.server + path });

    function draw() {
      document.documentElement.setAttribute('data-theme', S.theme);
      $('#tagline').textContent = t('tagline_main');
      $('#acct').innerHTML = AUTH && AUTH.user
        ? `<span class="av">${esc(AUTH.user.name.split(/\s+/).map(x => x[0]).join('').slice(0, 2).toUpperCase())}</span><div class="grow"><b>${esc(AUTH.user.name)}</b><small>${esc(AUTH.user.email || '')}</small></div>`
        : `<div class="grow"><small>${esc(t('login_needed'))}</small></div><button class="mini" id="loginBtn">${esc(t('auth_login'))}</button>`;
      const lb = $('#loginBtn'); if (lb) lb.onclick = () => open('/#/');
      $('#lProfile').textContent = t('profile_label');
      const tog = $('#modeTog .lb-ptoggle');
      if (!tog || tog.dataset.p !== mode()) {
        $('#modeTog').innerHTML = R.profileToggle(t, mode(), 'sm');
        R.bindToggle($('#modeTog .lb-ptoggle'), t, (m) => {
          if (AUTH) { AUTH = { ...AUTH, profile: m }; chrome.storage.local.set({ auth: AUTH }); }
          save({ mode: m });
        });
      }
      $('#startBtn').textContent = t('check_claim');
      $('#how').innerHTML = ['how1', 'how2', 'how3'].map(k => `<li>${esc(t(k))}</li>`).join('');
      $('#lLang').textContent = t('set_language');
      $('#lTheme').textContent = t('set_theme');
      $('#lAct').textContent = t('set_activation');
      $('#lVoice').textContent = t('set_voice');
      $('#lServer').textContent = t('set_server');
      $('#lang').innerHTML = I.LANGS.map(l => `<option value="${l.code}" ${l.code === S.lang ? 'selected' : ''}>${l.name}</option>`).join('');
      $('#theme').innerHTML = ['light', 'dark'].map(v => `<option value="${v}" ${v === S.theme ? 'selected' : ''}>${esc(t('theme_' + v))}</option>`).join('');
      $('#activation').checked = !!S.activation;
      $('#voice').checked = !!S.voice;
      $('#server').value = S.server;
      const links = mode() === 'advertiser'
        ? [['/#/', 'nav_home'], ['/#/past', 'nav_past'], ['/#/saved', 'nav_saved'], ['/#/guide', 'nav_guide']]
        : [['/#/', 'nav_home'], ['/#/locker', 'nav_locker'], ['/#/saved', 'nav_saved'], ['/#/guide', 'nav_guide']];
      $('#links').innerHTML = links.map(([p, k]) => `<a data-go="${p}">${navIc(k)}<span>${esc(t(k))}</span></a>`).join('');
      document.querySelectorAll('[data-go]').forEach(a => a.onclick = () => open(a.dataset.go));
      $('#links').setAttribute('aria-label', 'Labelled');
    }
    draw();

    $('#lang').onchange = (e) => save({ lang: e.target.value });
    $('#theme').onchange = (e) => save({ theme: e.target.value });
    $('#activation').onchange = (e) => save({ activation: e.target.checked });
    $('#voice').onchange = (e) => save({ voice: e.target.checked });
    $('#server').onchange = (e) => { save({ server: e.target.value.trim().replace(/\/+$/, '') || DEF.server }); checkServer(); };

    $('#startBtn').onclick = async () => {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (tab) chrome.tabs.sendMessage(tab.id, { type: 'startSelect' }).catch(() => {});
      window.close();
    };

    async function checkServer() {
      const el = $('#status');
      try {
        const r = await fetch(S.server + '/api/health');
        const h = await r.json();
        el.className = 'status ' + (h.demo ? 'demo' : 'on');
        el.textContent = h.demo ? 'DEMO' : 'LIVE';
      } catch {
        el.className = 'status off'; el.textContent = 'OFFLINE';
      }
    }
    checkServer();
  });
});
