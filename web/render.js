/* Labelled shared renderer: builds the result panel HTML for both the website and the extension. */
(function (root) {
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const safeUrl = (u) => /^https?:\/\//i.test(u || '') ? u : '';

  const BAND_COLOR = {
    proven: '#16a34a', partly: '#d97706', unproven: '#ea580c', misleading: '#dc2626', none: '#64748b',
    credible: '#16a34a', needs_work: '#d97706', risky: '#dc2626'
  };
  const STATUS = ['confirmed', 'clear', 'vague', 'unconfirmed'];

  const ICON = {
    leaf: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z"/><path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12"/></svg>',
    warn: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><path d="M12 9v4M12 17h.01"/></svg>',
    ok: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>',
    link: '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M7 17 17 7M8 7h9v9"/></svg>',
    save: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 2h12v20l-6-4-6 4z"/></svg>',
    camera: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3z"/><circle cx="12" cy="13" r="3"/></svg>',
    doc: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h5"/></svg>',
    mail: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-10 6L2 7"/></svg>',
    chat: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 11.5a8.4 8.4 0 0 1-12.3 7.4L3 21l2.1-5.7A8.4 8.4 0 1 1 21 11.5z"/></svg>',
    copy: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>',
    speak: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5 6 9H2v6h4l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14"/></svg>'
  };

  const LOGO = '<svg viewBox="0 0 24 24" width="18" height="18"><path d="M2.5 12.2 10.8 3.9c.3-.3.7-.4 1.1-.4H19a1.5 1.5 0 0 1 1.5 1.5v7.1c0 .4-.2.8-.4 1.1l-8.3 8.3a1.5 1.5 0 0 1-2.1 0l-7.2-7.2a1.5 1.5 0 0 1 0-2.1z" fill="#fff"/><circle cx="16.3" cy="7.7" r="1.6" fill="#17663D"/><path d="M7.4 12.9l2.4 2.4 4.4-4.6" stroke="#17663D" stroke-width="2.3" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>';

  function ring(score, band, label) {
    const c = BAND_COLOR[band] || '#64748b';
    const pct = score == null ? 0 : Math.max(0, Math.min(100, score));
    return `<div class="lb-ring" style="--p:${pct};--c:${c}"><div class="lb-ring-in"><b style="color:${c}">${score == null ? '–' : score}</b><span>/ 100</span></div></div>`;
  }

  function chip(text, band) {
    const c = BAND_COLOR[band] || '#64748b';
    return `<span class="lb-chip" style="background:${c}">${esc(text)}</span>`;
  }

  function statusChip(t, status) {
    return `<span class="lb-st lb-st-${status}">${esc(t('st_' + status))}</span>`;
  }

  function legend(t) {
    return `<div class="lb-legend">${STATUS.map(s => `<div class="lb-legend-row"><span class="lb-dot lb-bg-${s}"></span><b>${esc(t('st_' + s))}</b><span>${esc(t('legend_d_' + s))}</span></div>`).join('')}</div>`;
  }

  function sourcesList(t, sources) {
    const list = (sources || []).filter(s => s && (s.title || s.url));
    if (!list.length) return `<div class="lb-muted lb-small">${esc(t('no_sources'))}</div>`;
    return `<div class="lb-sources">${list.map(s => safeUrl(s.url)
      ? `<a href="${esc(s.url)}" target="_blank" rel="noopener">${ICON.link} ${esc(s.title || s.url)}</a>`
      : `<span>${esc(s.title)}</span>`).join('')}</div>`;
  }

  function loading(t, step) {
    const steps = [t('loading1'), t('loading2'), t('loading3')];
    return `<div class="lb-loading">
      <div class="lb-spinner"></div>
      ${steps.map((s, i) => `<div class="lb-load-step ${i < step ? 'done' : i === step ? 'active' : ''}">${i < step ? ICON.ok : '<span class="lb-load-dot"></span>'} ${esc(s)}</div>`).join('')}
    </div>`;
  }

  function errorBox(t, msg) {
    return `<div class="lb-error">${ICON.warn} <span>${esc(msg || t('error_generic'))}</span></div>`;
  }

  function header(t, d, scoreLabel, score, band, bandText) {
    const warn = d.brand_history && d.brand_history.warning;
    return `
    <div class="lb-head">
      <div class="lb-head-txt">
        <div class="lb-subject">${esc(d.subject || '')}</div>
        <div class="lb-meta">${esc([d.category, d.brand].filter(Boolean).join(' · '))}</div>
      </div>
      ${warn ? `<button class="lb-warn-badge" data-lb-tab="brand" title="${esc(t('brand_warn'))}">${ICON.warn}</button>` : ''}
    </div>
    ${d.demo ? `<div class="lb-demo">${esc(t('demo_note'))}</div>` : ''}
    <div class="lb-scorecard">
      ${ring(score, band)}
      <div class="lb-scoretxt">
        <div class="lb-score-label">${esc(scoreLabel)}</div>
        ${chip(bandText, band)}
        <p>${esc(d.summary || '')}</p>
      </div>
    </div>`;
  }

  function bars(t, b) {
    const parts = [['clarity', 20], ['proof', 35], ['threshold', 25], ['record', 20]];
    return `<div class="lb-bars">${parts.map(([k, max]) => {
      const v = (b && b[k]) || 0; const pct = Math.round(v / max * 100);
      const col = pct >= 70 ? '#16a34a' : pct >= 45 ? '#d97706' : '#dc2626';
      return `<div class="lb-bar"><div class="lb-bar-top"><span>${esc(t('part_' + k))}</span><b>${v}/${max}</b></div><div class="lb-track"><div style="width:${pct}%;background:${col}"></div></div></div>`;
    }).join('')}</div>`;
  }

  function statusMix(t, claims) {
    const n = claims.length || 1;
    const counts = STATUS.map(s => [s, claims.filter(c => c.status === s).length]);
    return `<div class="lb-mix">${counts.filter(([, c]) => c).map(([s, c]) => `<div class="lb-bg-${s}" style="flex:${c / n}" title="${esc(t('st_' + s))}: ${c}"></div>`).join('')}</div>
      <div class="lb-mix-legend">${counts.map(([s, c]) => `<span><i class="lb-dot lb-bg-${s}"></i>${esc(t('st_' + s))} ${c}</span>`).join('')}</div>`;
  }

  function actions(t, list) {
    const map = {
      save: [ICON.save, t('act_save')], snapshot: [ICON.camera, t('act_snapshot')], complain: [ICON.doc, t('act_complain')],
      email: [ICON.mail, t('act_share_email')], whatsapp: [ICON.chat, t('act_share_wa')], speak: [ICON.speak, t('act_listen')], copyRewrite: [ICON.copy, t('act_copy')]
    };
    return `<div class="lb-actions">${list.map(a => `<button class="lb-btn ${a === 'save' ? 'lb-btn-primary' : ''}" data-action="${a}">${map[a][0]}<span>${esc(map[a][1])}</span></button>`).join('')}</div>`;
  }

  function tabs(list, t) {
    return `<div class="lb-tabs" role="tablist">${list.map((k, i) => `<button class="lb-tab ${i === 0 ? 'on' : ''}" data-lb-tab="${k[0]}">${esc(t(k[1]))}</button>`).join('')}</div>`;
  }

  /** Shopper result */
  function analysis(d, t, opts = {}) {
    if (!d) return '';
    const claims = d.claims || [];
    const bandText = t('band_' + (d.band || 'none'));
    if (!d.has_claims) {
      return `<div class="lb-result">${header(t, d, t('green_score'), null, 'none', t('band_none'))}<div class="lb-pane-pad lb-muted">${esc(t('no_claims'))}</div></div>`;
    }
    const scoreTab = `
      <div class="lb-sec">${esc(t('what_checked'))}</div>
      <div class="lb-card"><b>${esc(d.subject || '')}</b><div class="lb-muted lb-small">${esc(d.category || '')}</div></div>
      <div class="lb-sec">${esc(t('why_score'))}</div>
      ${bars(t, d.breakdown)}
      <div class="lb-sec">${esc(t('claims_found'))} (${claims.length})</div>
      ${statusMix(t, claims)}
      ${(d.issues || []).length ? `<div class="lb-sec">${esc(t('main_issues'))}</div><ul class="lb-list">${d.issues.map(i => `<li>${esc(i)}</li>`).join('')}</ul>` : ''}`;

    const evidenceTab = `
      <div class="lb-sec">${esc(t('why_score'))}</div>
      <div class="lb-chart">${chartSvg(t, d.breakdown)}</div>
      ${claims.map(c => `
        <div class="lb-claim lb-bd-${c.status}">
          <div class="lb-claim-top">${statusChip(t, c.status)}</div>
          <div class="lb-claim-text">"${esc(c.text)}"</div>
          <div class="lb-small">${esc(c.verdict || '')}</div>
          ${c.rule ? `<div class="lb-small lb-rule"><b>${esc(t('rule'))}:</b> ${esc(c.rule)}</div>` : ''}
          ${sourcesList(t, c.sources)}
        </div>`).join('')}
      ${(d.checked_against || []).length ? `<div class="lb-sec">${esc(t('checked_against'))}</div><div class="lb-tags">${d.checked_against.map(x => `<span>${esc(x)}</span>`).join('')}</div>` : ''}`;

    const simplifyTab = `
      ${claims.map(c => `
        <div class="lb-claim lb-bd-${c.status}">
          <div class="lb-claim-text">"${esc(c.text)}"</div>
          <div class="lb-kv"><span class="lb-k lb-k-yes">${esc(t('means'))}</span><span>${esc(c.simple || '')}</span></div>
          ${c.not_mean ? `<div class="lb-kv"><span class="lb-k lb-k-no">${esc(t('not_means'))}</span><span>${esc(c.not_mean)}</span></div>` : ''}
        </div>`).join('')}
      <div class="lb-sec">${esc(t('terms_title'))}</div>
      ${(d.terms || []).length ? d.terms.map(x => `<div class="lb-term"><b>${esc(x.term)}</b><span>${esc(x.simple)}</span></div>`).join('') : `<div class="lb-muted lb-small">${esc(t('no_terms'))}</div>`}`;

    const verifyTab = `
      ${legend(t)}
      ${claims.map(c => `
        <div class="lb-vrow">
          <span class="lb-dot lb-bg-${c.status}"></span>
          <div><div class="lb-claim-text lb-hl-${c.status}">${esc(c.text)}</div>
          <div class="lb-small">${statusChip(t, c.status)} ${esc(c.verdict || '')}</div></div>
        </div>`).join('')}`;

    const bh = d.brand_history || {};
    const brandTab = bh.warning
      ? `<div class="lb-alert lb-alert-warn">${ICON.warn}<div><b>${esc(d.brand || '')}</b><p>${esc(t('brand_warn'))}</p>${bh.summary ? `<p>${esc(bh.summary)}</p>` : ''}</div></div>
         ${(bh.items || []).map(i => `<div class="lb-card"><b>${esc(i.what)}</b><div class="lb-small lb-muted">${esc([i.who, i.year].filter(Boolean).join(' · '))}</div>${safeUrl(i.url) ? `<a class="lb-small" href="${esc(i.url)}" target="_blank" rel="noopener">${ICON.link} ${esc(t('sources'))}</a>` : ''}</div>`).join('')}`
      : `<div class="lb-alert lb-alert-ok">${ICON.ok}<div><b>${esc(d.brand || t('brand_unknown'))}</b><p>${esc(d.brand ? t('brand_ok') : t('brand_unknown'))}</p>${bh.summary ? `<p class="lb-small">${esc(bh.summary)}</p>` : ''}</div></div>`;

    const alts = d.alternatives || [];
    const betterTab = `<div class="lb-sec">${esc(t('better_title'))}</div>` + (alts.length ? alts.map(a => `
      <div class="lb-alt">
        <div class="lb-alt-ic">${ICON.leaf}</div>
        <div class="lb-alt-txt"><b>${safeUrl(a.url) ? `<a href="${esc(a.url)}" target="_blank" rel="noopener">${esc(a.name)}</a>` : esc(a.name)}</b>
          <div class="lb-small">${esc(a.why || '')}</div>
          ${a.certification ? `<div class="lb-tags"><span>${esc(a.certification)}</span></div>` : ''}</div>
        ${a.score_estimate != null ? `<div class="lb-alt-score" title="${esc(t('est_score'))}">${a.score_estimate}</div>` : ''}
      </div>`).join('') : `<div class="lb-muted lb-small">${esc(t('better_none'))}</div>`);

    const tabList = [['score', 'tab_score'], ['evidence', 'tab_evidence'], ['simplify', 'tab_simplify'], ['verify', 'tab_verify'], ['brand', 'tab_brand'], ['better', 'tab_better']];
    const acts = opts.actions || ['save', 'snapshot', 'complain', 'email', 'whatsapp', 'speak'];
    return `<div class="lb-result">
      ${header(t, d, t('green_score'), d.green_score, d.band, bandText)}
      ${tabs(tabList, t)}
      <div class="lb-panes">
        <div class="lb-pane on" data-pane="score">${scoreTab}</div>
        <div class="lb-pane" data-pane="evidence">${evidenceTab}</div>
        <div class="lb-pane" data-pane="simplify">${simplifyTab}</div>
        <div class="lb-pane" data-pane="verify">${verifyTab}</div>
        <div class="lb-pane" data-pane="brand">${brandTab}</div>
        <div class="lb-pane" data-pane="better">${betterTab}</div>
      </div>
      ${actions(t, acts)}
    </div>`;
  }

  /** Horizontal bar chart (SVG) explaining the score */
  function chartSvg(t, b) {
    const parts = [['clarity', 20], ['proof', 35], ['threshold', 25], ['record', 20]];
    const W = 360, rowH = 34, H = parts.length * rowH + 8, labelW = 130, barW = W - labelW - 50;
    let y = 4;
    const rows = parts.map(([k, max]) => {
      const v = (b && b[k]) || 0; const w = Math.max(2, v / max * barW); const pct = v / max;
      const col = pct >= 0.7 ? '#16a34a' : pct >= 0.45 ? '#d97706' : '#dc2626';
      const r = `<text x="0" y="${y + 18}" class="lb-svg-l">${esc(t('part_' + k))}</text>
        <rect x="${labelW}" y="${y + 6}" width="${barW}" height="16" rx="8" class="lb-svg-track"/>
        <rect x="${labelW}" y="${y + 6}" width="${w}" height="16" rx="8" fill="${col}"/>
        <text x="${labelW + barW + 8}" y="${y + 18}" class="lb-svg-v">${v}/${max}</text>`;
      y += rowH; return r;
    }).join('');
    return `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="${esc(t('why_score'))}">${rows}</svg>`;
  }

  /** Advertiser result */
  function advertiser(d, t, opts = {}) {
    if (!d) return '';
    const bandText = t('band_' + (d.band || 'needs_work'));
    const issues = (d.issues || []).map(i => `
      <div class="lb-claim lb-bd-${i.status}">
        <div class="lb-claim-top">${statusChip(t, i.status)}</div>
        <div class="lb-claim-text lb-hl-${i.status}">"${esc(i.phrase)}"</div>
        <div class="lb-kv"><span class="lb-k lb-k-no">${esc(t('problem_label'))}</span><span>${esc(i.problem)}</span></div>
        <div class="lb-kv"><span class="lb-k lb-k-yes">${esc(t('fix_label'))}</span><span>${esc(i.fix)}</span></div>
        ${i.rule ? `<div class="lb-small lb-rule"><b>${esc(t('rule'))}:</b> ${esc(i.rule)}</div>` : ''}
      </div>`).join('') || `<div class="lb-muted lb-small">${esc(t('no_claims'))}</div>`;
    const tabList = [['issues', 'issues_title'], ['rewrite', 'rewrite_title'], ['certs', 'certs_title'], ['steps', 'steps_title']];
    return `<div class="lb-result">
      ${header(t, { ...d, subject: t('adv_title'), category: '' }, t('credibility_score'), d.credibility_score, d.band, bandText)}
      ${tabs(tabList, t)}
      <div class="lb-panes">
        <div class="lb-pane on" data-pane="issues">${legend(t)}${issues}</div>
        <div class="lb-pane" data-pane="rewrite"><div class="lb-rewrite">${esc(d.rewritten || '')}</div></div>
        <div class="lb-pane" data-pane="certs">${(d.certifications || []).map(c => `<div class="lb-term"><b>${esc(c.name)}</b><span>${esc(c.what)}</span><span class="lb-small lb-muted">${esc(c.when || '')}</span></div>`).join('')}</div>
        <div class="lb-pane" data-pane="steps"><ol class="lb-list">${(d.steps || []).map(s => `<li>${esc(s)}</li>`).join('')}</ol>
          ${(d.checked_against || []).length ? `<div class="lb-sec">${esc(t('checked_against'))}</div><div class="lb-tags">${d.checked_against.map(x => `<span>${esc(x)}</span>`).join('')}</div>` : ''}</div>
      </div>
      ${actions(t, opts.actions || ['copyRewrite', 'save', 'speak'])}
    </div>`;
  }

  /** Small tooltip for a double-clicked term */
  function term(d, t) {
    return `<div class="lb-term-tip">
      <div class="lb-tip-head"><span class="lb-logo-mini">${LOGO}</span><b>${esc(d.term)}</b>${d.type ? `<span class="lb-tag-sm">${esc(d.type)}</span>` : ''}</div>
      <div class="lb-tip-label">${esc(t('simple_words'))}</div>
      <p>${esc(d.simple || '')}</p>
      ${d.example ? `<p class="lb-small"><b>${esc(t('example'))}:</b> ${esc(d.example)}</p>` : ''}
      ${d.watch_out ? `<p class="lb-small"><b>${esc(t('watch_out'))}:</b> ${esc(d.watch_out)}</p>` : ''}
    </div>`;
  }

  /** Text to read aloud for a result */
  function speechText(d, t) {
    if (!d) return '';
    if (d.mode === 'advertiser') {
      return `${t('credibility_score')}: ${d.credibility_score}. ${t('band_' + d.band)}. ${d.summary || ''} ` + (d.issues || []).map(i => `${i.phrase}. ${i.problem}. ${t('fix_label')}: ${i.fix}.`).join(' ');
    }
    if (!d.has_claims) return t('no_claims');
    return `${t('green_score')}: ${d.green_score}. ${t('band_' + d.band)}. ${d.summary || ''} ` + (d.claims || []).map(c => `${c.text}. ${t('st_' + c.status)}. ${c.simple || ''}`).join(' ');
  }

  /** Wire up tab switching inside a rendered result. */
  function bindTabs(rootEl) {
    rootEl.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-lb-tab]');
      if (!btn) return;
      const key = btn.getAttribute('data-lb-tab');
      const res = btn.closest('.lb-result') || rootEl;
      res.querySelectorAll('.lb-tab').forEach(b => b.classList.toggle('on', b.getAttribute('data-lb-tab') === key));
      res.querySelectorAll('.lb-pane').forEach(p => p.classList.toggle('on', p.getAttribute('data-pane') === key));
    });
  }

  root.LabelledRender = { analysis, advertiser, term, loading, errorBox, legend, bindTabs, speechText, esc, ring, chip, ICON, LOGO, BAND_COLOR };
})(typeof window !== 'undefined' ? window : globalThis);
