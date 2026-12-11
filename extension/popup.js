// Labelled toolbar popup: quick start, mode, language, theme and server settings.
const I = window.LabelledI18n;
const DEF = { lang: 'en', theme: 'light', mode: 'shopper', activation: true, voice: false, expiry: 30, server: 'http://localhost:3000' };
const $ = (s) => document.querySelector(s);

chrome.storage.sync.get(DEF, (S) => {
  const t = (k) => I.t(S.lang, k);
  const save = (patch) => { Object.assign(S, patch); chrome.storage.sync.set(patch); draw(); };

  function draw() {
    document.documentElement.setAttribute('data-theme', S.theme);
    $('#tagline').textContent = t('tagline');
    document.querySelectorAll('#modeSeg button').forEach(b => {
      b.textContent = t(b.dataset.mode === 'shopper' ? 'mode_shopper' : 'mode_advertiser');
      b.classList.toggle('on', b.dataset.mode === S.mode);
    });
    $('#startBtn').textContent = t('check_claim');
    $('#how').innerHTML = ['how1', 'how2', 'how3'].map(k => `<li>${t(k)}</li>`).join('');
    $('#lLang').textContent = t('set_language');
    $('#lTheme').textContent = t('set_theme');
    $('#lAct').textContent = t('set_activation');
    $('#lVoice').textContent = t('set_voice');
    $('#lServer').textContent = t('set_server');
    $('#lang').innerHTML = I.LANGS.map(l => `<option value="${l.code}" ${l.code === S.lang ? 'selected' : ''}>${l.name}</option>`).join('');
    $('#theme').innerHTML = ['light', 'dark'].map(v => `<option value="${v}" ${v === S.theme ? 'selected' : ''}>${t('theme_' + v)}</option>`).join('');
    $('#activation').checked = !!S.activation;
    $('#voice').checked = !!S.voice;
    $('#server').value = S.server;
    $('#aLocker').textContent = t('nav_locker');
    $('#aSaved').textContent = t('nav_saved');
    $('#aGuide').textContent = t('nav_guide');
  }
  draw();

  document.querySelectorAll('#modeSeg button').forEach(b => b.onclick = () => save({ mode: b.dataset.mode }));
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
  document.querySelectorAll('[data-go]').forEach(a => a.onclick = () => chrome.tabs.create({ url: S.server + a.dataset.go }));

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
