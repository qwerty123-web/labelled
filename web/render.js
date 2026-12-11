/* Labelled shared renderer: builds the result panel HTML for both the website and the extension. */
(function (root) {
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const safeUrl = (u) => /^https?:\/\//i.test(u || '') ? u : '';
  const host = (u) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch (e) { return ''; } };

  const BAND_COLOR = {
    proven: '#1e7b45', partly: '#c99a14', unproven: '#d4731f', misleading: '#b8322a', none: '#6b7a89',
    credible: '#1e7b45', needs_work: '#c99a14', risky: '#b8322a'
  };
  const STATUS = ['confirmed', 'clear', 'vague', 'unconfirmed'];

  // Star rating out of 5 (half stars), worked out from the 0-100 score
  const GREEN = '#17663d';
  const GRADES = [];
  function starsOf(score) {
    if (score == null) return null;
    return Math.round(Math.max(0, Math.min(100, Number(score))) / 10) / 2;
  }
  /** Rating band for a score. letter (A-E) is only used to pick the label text, e.g. "Weak proof". */
  function gradeOf(score) {
    const v = starsOf(score);
    if (v == null) return { letter: '–', color: GREEN, stars: null };
    const letter = v >= 4.5 ? 'A' : v >= 3.5 ? 'B' : v >= 2.5 ? 'C' : v >= 1.5 ? 'D' : 'E';
    return { letter, color: GREEN, stars: v };
  }
  /** Five stars, filled to the rating (supports half stars). */
  function starsHtml(score, size) {
    const v = starsOf(score) || 0;
    return `<span class="lb-stars ${size || ''}" role="img" aria-label="${v} / 5"><span class="lb-stars-bg">★★★★★</span><span class="lb-stars-fg" style="width:${v / 5 * 100}%">★★★★★</span></span>`;
  }
  /** Small badge with the star value, used on cards and lists. */
  function gradeTile(score, size) {
    const v = starsOf(score);
    return `<span class="lb-starbadge ${size === 'sm' ? 'sm' : ''}">★ ${v == null ? '–' : v.toFixed(1)}</span>`;
  }

  // Official pages for the rules and standards we check against
  const RULES = [
    [/CCPA|Greenwashing Guidelines|Greenwashing or Misleading/i, 'CCPA Guidelines on Greenwashing, 2024', 'https://leap.unep.org/en/countries/in/national-legislation/guidelines-prevention-and-regulation-greenwashing-or-misleading'],
    [/ASCI/i, 'ASCI Guidelines for Environmental/Green Claims', 'https://www.ascionline.in/wp-content/uploads/2024/01/Guidelines-for-Advertisements-Making-Environmental-Green-Claims.pdf'],
    [/Global Recycled Standard|\bGRS\b/i, 'Textile Exchange: Global Recycled Standard', 'https://textileexchange.org/recycled-claim-global-recycled-standard/'],
    [/GOTS|Global Organic Textile/i, 'GOTS label grades', 'https://global-standard.org/certification-and-labelling/labelling/label-grades'],
    [/Plastic Waste Management|\bEPR\b|\bPWM\b/i, 'CPCB Centralised EPR Portal for Plastic Packaging', 'https://eprplastic.cpcb.gov.in/'],
    [/FTC|Green Guides/i, 'US FTC Green Guides summary', 'https://www.ftc.gov/business-guidance/resources/environmental-claims-summary-green-guides'],
    [/\bEU\b|ECGT|European/i, 'European Commission: Green claims', 'https://environment.ec.europa.eu/topics/circular-economy-topics/green-claims_en'],
    [/OEKO-TEX/i, 'OEKO-TEX', 'https://www.oeko-tex.com/'],
    [/\bFSC\b|Forest Stewardship/i, 'Forest Stewardship Council (FSC)', 'https://fsc.org/']
  ];
  function ruleLink(text) {
    if (!text) return null;
    const r = RULES.find(([re]) => re.test(text));
    return r ? { title: r[1], url: r[2] } : null;
  }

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
    speak: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5 6 9H2v6h4l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14"/></svg>',
    up: '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V5M5 12l7-7 7 7"/></svg>',
    down: '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5v14M19 12l-7 7-7-7"/></svg>',
    dash: '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M5 12h14"/></svg>',
    pdf: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12M7 10l5 5 5-5M5 21h14"/></svg>'
  };

  // The Labelled logo: a price tag with a leaf, on a green circle
  const LOGO = '<svg viewBox="0 0 512 512" width="22" height="22" aria-hidden="true"><circle cx="256" cy="256" r="250" fill="#4b9a2e"/><path d="M205 50h89l84 96v292a26 26 0 0 1-26 26H160a26 26 0 0 1-26-26V146z" fill="#f4f6f5" stroke="#1d3446" stroke-width="20" stroke-linejoin="round"/><circle cx="249" cy="118" r="26" fill="#4b9a2e" stroke="#1d3446" stroke-width="16"/><path d="M249 186c22 30 66 72 66 116a66 66 0 0 1-132 0c0-44 44-86 66-116z" fill="#4b9a2e" stroke="#1d3446" stroke-width="16" stroke-linejoin="round"/><path d="M249 222v196M222 262l27 24 27-24M218 304l31 28 31-28" fill="none" stroke="#1d3446" stroke-width="14" stroke-linecap="round" stroke-linejoin="round"/></svg>';

  const PARTS = [['clarity', 20], ['proof', 35], ['threshold', 25], ['record', 20]];

  function statusTag(t, status) {
    return `<span class="lb-st"><i class="lb-dot lb-bg-${status}"></i>${esc(t('st_' + status))}</span>`;
  }

  function legend(t) {
    return `<div class="lb-legend">${STATUS.map(s => `<div class="lb-legend-row"><span class="lb-dot lb-bg-${s}"></span><b>${esc(t('st_' + s))}</b><span>${esc(t('legend_d_' + s))}</span></div>`).join('')}</div>`;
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

  /** Rating card: stars out of 5, the label, the 0-100 score and a short summary. */
  function ratingCard(t, d, kind, score) {
    const g = gradeOf(score);
    const labelKey = (kind === 'advertiser' ? 'gradeadv_' : 'grade_') + g.letter;
    return `<div class="lb-rating">
      <div class="lb-score-label">${esc(t(kind === 'advertiser' ? 'rating_cred' : 'rating_green'))}</div>
      <div class="lb-rating-main">
        ${score == null ? '' : `<div class="lb-rating-stars">${starsHtml(score, 'lg')}<span class="lb-rating-num"><b>${g.stars.toFixed(1)}</b>/5</span></div>`}
      </div>
      <div class="lb-rating-name">${esc(score == null ? t('band_none') : t(labelKey))}${score == null ? '' : `<span class="lb-rating-score"> · <b>${score}</b>/100 ${esc(t(kind === 'advertiser' ? 'credibility_score' : 'green_score'))}</span>`}</div>
      ${d.summary ? `<p class="lb-rating-sum">${esc(d.summary)}</p>` : ''}
    </div>`;
  }

  function header(t, d, kind, score) {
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
    ${ratingCard(t, d, kind, score)}`;
  }

  function bars(t, b) {
    return `<div class="lb-bars">${PARTS.map(([k, max]) => {
      const v = (b && b[k]) || 0; const pct = Math.round(v / max * 100);
      return `<div class="lb-bar"><div class="lb-bar-top"><span>${esc(t('part_' + k))}</span><b>${v}/${max}</b></div><div class="lb-track"><div style="width:${pct}%"></div></div></div>`;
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
      email: [ICON.mail, t('act_share_email')], whatsapp: [ICON.chat, t('act_wa_pdf')], gmail: [ICON.mail, t('act_gmail_pdf')], pdf: [ICON.pdf, t('act_pdf')], speak: [ICON.speak, t('act_listen')], copyRewrite: [ICON.copy, t('act_copy')]
    };
    return `<div class="lb-actions">${list.map(a => `<button class="lb-btn ${a === 'save' ? 'lb-btn-primary' : ''}" data-action="${a}">${map[a][0]}<span>${esc(map[a][1])}</span></button>`).join('')}</div>`;
  }

  function tabs(list, t) {
    return `<div class="lb-tabs" role="tablist">${list.map((k, i) => `<button class="lb-tab ${i === 0 ? 'on' : ''}" data-lb-tab="${k[0]}">${esc(t(k[1]))}</button>`).join('')}</div>`;
  }

  /** Number every piece of evidence (E1, E2...) and remember which claims it backs. */
  function buildEvidence(t, d) {
    const claims = d.claims || [];
    const list = [];
    const keyOf = (s) => (safeUrl(s.url) ? s.url.toLowerCase().replace(/\/+$/, '') : '') || String(s.title || '').toLowerCase();
    const add = (src, ci, kind) => {
      const k = keyOf(src);
      let e = list.find(x => x.key === k);
      if (!e) { e = { id: 'E' + (list.length + 1), key: k, title: src.title || host(src.url) || src.url, url: safeUrl(src.url), kind, claims: [], note: src.note || '' }; list.push(e); }
      if (ci != null && !e.claims.includes(ci)) e.claims.push(ci);
      return e;
    };
    const perClaim = claims.map((c, i) => {
      const ev = [];
      (c.sources || []).forEach(s => { if (s && (s.title || s.url)) ev.push(add(s, i, 'source')); });
      const r = ruleLink(c.rule);
      if (r && !ev.some(e => e.url === r.url)) ev.push(add(r, i, 'rule'));
      if (!ev.length) ev.push(add({ title: t('ev_label'), url: '' }, i, 'label'));
      return ev;
    });
    ((d.brand_history || {}).items || []).forEach(it => {
      if (safeUrl(it.url)) add({ title: it.what + (it.who ? ' (' + it.who + ')' : ''), url: it.url }, null, 'record');
    });
    return { list, perClaim };
  }

  function evLink(e) {
    return e.url
      ? `<a class="lb-ev" href="${esc(e.url)}" target="_blank" rel="noopener" title="${esc(e.title)}"><b>${e.id}</b> ${esc(e.title)} ${ICON.link}</a>`
      : `<span class="lb-ev lb-ev-nolink" title="${esc(e.title)}"><b>${e.id}</b> ${esc(e.title)}</span>`;
  }

  /** Which part of the rating each claim pushes up or down. +1 raises, -1 lowers, 0 not proven yet. */
  function effects(c) {
    const measurable = /\d+\s?%|certif|licen[cs]e|GOTS|GRS|FSC|OEKO|Fairtrade|Ecolabel|Ecomark|\bBEE\b|Reg\.? No/i.test((c.text || '') + ' ' + (c.rule || ''));
    if (c.status === 'confirmed') return [['proof', 1], ['clarity', 1]].concat(measurable ? [['threshold', 1]] : []);
    if (c.status === 'clear') return [['clarity', 1], ['proof', 0]].concat(measurable ? [['threshold', 0]] : []);
    if (c.status === 'vague') return [['clarity', -1], ['proof', -1]];
    return [['proof', -1]].concat(measurable ? [['threshold', -1]] : []);
  }
  function effectChips(t, list) {
    return list.map(([k, dir]) => `<span class="lb-eff lb-eff-${dir > 0 ? 'up' : dir < 0 ? 'down' : 'flat'}">${dir > 0 ? ICON.up : dir < 0 ? ICON.down : ICON.dash}${esc(t('part_' + k))}</span>`).join('');
  }

  /** SVG relationship map: claims -> parts of the rating -> grade. */
  function mapSvg(t, d) {
    const claims = d.claims || [];
    const bh = d.brand_history || {};
    const nodes = claims.map((c, i) => ({ label: `${i + 1}. ${c.text}`, status: c.status, eff: effects(c) }));
    const recDir = bh.warning ? -1 : (d.brand ? 1 : 0);
    nodes.push({ label: t('map_brand'), status: null, eff: [['record', recDir]] });
    const W = 560, rowH = 40, top = 22;
    const rows = Math.max(nodes.length, 4);
    const H = top + rows * rowH + 6;
    const cx0 = 0, cw = 196, fx = 238, fw = 184, gx = 470, gw = 90;
    const ny = (i) => top + i * rowH + (rows - nodes.length) * rowH / 2;
    const fy = (j) => top + j * (rows * rowH / 4) + (rows * rowH / 4 - 30) / 2;
    const gy = top + rows * rowH / 2 - 36;
    const g = gradeOf(d.green_score);
    const trunc = (s, n) => s.length > n ? s.slice(0, n - 1) + '…' : s;
    let edges = '', boxes = '';
    nodes.forEach((n, i) => {
      const y = ny(i) + 15;
      n.eff.forEach(([k, dir]) => {
        const j = PARTS.findIndex(p => p[0] === k);
        const y2 = fy(j) + 15;
        edges += `<path d="M${cx0 + cw} ${y} C ${cx0 + cw + 34} ${y}, ${fx - 34} ${y2}, ${fx} ${y2}" class="lb-edge ${dir > 0 ? 'up' : dir < 0 ? 'down' : 'flat'}"/>`;
      });
      boxes += `<g><title>${esc(n.label)}</title><rect x="${cx0}" y="${ny(i)}" width="${cw}" height="30" rx="7" class="lb-node"/>
        ${n.status ? `<circle cx="${cx0 + 13}" cy="${ny(i) + 15}" r="4.5" class="lb-fill-${n.status}"/>` : `<path d="M${cx0 + 9} ${ny(i) + 10}h8v10h-8z" class="lb-node-ic"/>`}
        <text x="${cx0 + 24}" y="${ny(i) + 19.5}" class="lb-svg-t">${esc(trunc(n.label, 26))}</text></g>`;
    });
    PARTS.forEach(([k, max], j) => {
      const v = (d.breakdown || {})[k] || 0;
      const y = fy(j);
      edges += `<path d="M${fx + fw} ${y + 15} C ${fx + fw + 26} ${y + 15}, ${gx - 26} ${gy + 36}, ${gx} ${gy + 36}" class="lb-edge total" style="stroke-width:${(max / 10).toFixed(1)}"/>`;
      boxes += `<rect x="${fx}" y="${y}" width="${fw}" height="30" rx="7" class="lb-node"/>
        <text x="${fx + 10}" y="${y + 19.5}" class="lb-svg-t">${esc(trunc(t('part_' + k), 19))}</text>
        <text x="${fx + fw - 10}" y="${y + 19.5}" text-anchor="end" class="lb-svg-v">${v}/${max}</text>`;
    });
    boxes += `<rect x="${gx}" y="${gy}" width="${gw}" height="72" rx="10" fill="${GREEN}"/>
      <text x="${gx + gw / 2}" y="${gy + 38}" text-anchor="middle" class="lb-svg-grade">★ ${g.stars == null ? '–' : g.stars.toFixed(1)}</text>
      <text x="${gx + gw / 2}" y="${gy + 58}" text-anchor="middle" class="lb-svg-gs">${d.green_score == null ? '' : d.green_score + '/100'}</text>`;
    const heads = `<text x="${cx0}" y="12" class="lb-svg-h">${esc(t('map_claim'))}</text><text x="${fx}" y="12" class="lb-svg-h">${esc(t('map_parts'))}</text><text x="${gx}" y="12" class="lb-svg-h">${esc(t('map_grade'))}</text>`;
    return `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="${esc(t('map_title'))}">${heads}${edges}${boxes}</svg>
      <div class="lb-map-key"><span><i class="k up"></i>${esc(t('map_raises'))}</span><span><i class="k down"></i>${esc(t('map_lowers'))}</span><span><i class="k flat"></i>${esc(t('map_pending'))}</span></div>`;
  }

  /** Shopper result */
  function analysis(d, t, opts = {}) {
    if (!d) return '';
    const claims = d.claims || [];
    if (!d.has_claims) {
      return `<div class="lb-result">${header(t, d, 'shopper', null)}<div class="lb-pane-pad lb-muted">${esc(t('no_claims'))}</div></div>`;
    }
    const ev = buildEvidence(t, d);

    const scoreTab = `
      <div class="lb-sec">${esc(t('what_checked'))}</div>
      <div class="lb-card"><b>${esc(d.subject || '')}</b><div class="lb-muted lb-small">${esc(d.category || '')}</div></div>
      <div class="lb-sec">${esc(t('why_score'))}</div>
      ${bars(t, d.breakdown)}
      <div class="lb-sec">${esc(t('claims_found'))} (${claims.length})</div>
      ${statusMix(t, claims)}
      ${(d.issues || []).length ? `<div class="lb-sec">${esc(t('main_issues'))}</div><ul class="lb-list">${d.issues.map(i => `<li>${esc(i)}</li>`).join('')}</ul>` : ''}`;

    const kindKey = { source: 'ev_kind_source', rule: 'ev_kind_rule', record: 'ev_kind_record', label: 'ev_kind_label' };
    const evidenceTab = `
      <div class="lb-sec">${esc(t('why_score'))}</div>
      <div class="lb-chart">${chartSvg(t, d.breakdown)}</div>
      <div class="lb-sec">${esc(t('ev_title'))} (${ev.list.length})</div>
      ${ev.list.map(e => `
        <div class="lb-evcard">
          <div class="lb-evcard-top"><span class="lb-evid">${e.id}</span><div class="lb-evcard-t">
            ${e.url ? `<a href="${esc(e.url)}" target="_blank" rel="noopener">${esc(e.title)} ${ICON.link}</a>` : `<b>${esc(e.title)}</b>`}
            <div class="lb-small lb-muted">${esc(t(kindKey[e.kind]))}${e.url ? ' · ' + esc(host(e.url)) : ''}</div></div></div>
          ${e.claims.length ? `<div class="lb-small"><span class="lb-k">${esc(t('ev_used_for'))}</span> ${e.claims.map(ci => `<span class="lb-ref">${ci + 1}. ${esc((claims[ci].text || '').slice(0, 60))}</span>`).join(' ')}</div>` : ''}
        </div>`).join('')}
      ${(d.checked_against || []).length ? `<div class="lb-sec">${esc(t('checked_against'))}</div><div class="lb-tags">${d.checked_against.map(x => { const r = ruleLink(x); return r ? `<a href="${esc(r.url)}" target="_blank" rel="noopener">${esc(x)} ${ICON.link}</a>` : `<span>${esc(x)}</span>`; }).join('')}</div>` : ''}`;

    const simplifyTab = `
      ${claims.map(c => `
        <div class="lb-claim">
          <div class="lb-claim-text">"${esc(c.text)}"</div>
          <div class="lb-kv"><span class="lb-k">${esc(t('means'))}</span><span>${esc(c.simple || '')}</span></div>
          ${c.not_mean ? `<div class="lb-kv"><span class="lb-k">${esc(t('not_means'))}</span><span>${esc(c.not_mean)}</span></div>` : ''}
        </div>`).join('')}
      <div class="lb-sec">${esc(t('terms_title'))}</div>
      ${(d.terms || []).length ? d.terms.map(x => `<div class="lb-term"><b>${esc(x.term)}</b><span>${esc(x.simple)}</span></div>`).join('') : `<div class="lb-muted lb-small">${esc(t('no_terms'))}</div>`}`;

    const verifyTab = `
      <div class="lb-sec">${esc(t('map_title'))}</div>
      <div class="lb-small lb-muted">${esc(t('map_sub'))}</div>
      <div class="lb-map">${mapSvg(t, d)}</div>
      <div class="lb-sec">${esc(t('map_how'))}</div>
      ${claims.map((c, i) => {
        const r = ruleLink(c.rule);
        return `<div class="lb-vcard">
          <div class="lb-vcard-head"><span class="lb-vnum">${i + 1}</span><div class="lb-claim-text">${esc(c.text)}</div>${statusTag(t, c.status)}</div>
          <div class="lb-vgrid">
            <span class="lb-k">${esc(t('map_evidence'))}</span><div class="lb-evs">${ev.perClaim[i].map(evLink).join('')}</div>
            ${c.rule ? `<span class="lb-k">${esc(t('map_rule'))}</span><div>${r ? `<a href="${esc(r.url)}" target="_blank" rel="noopener">${esc(c.rule)} ${ICON.link}</a>` : esc(c.rule)}</div>` : ''}
            <span class="lb-k">${esc(t('map_result'))}</span><div>${esc(c.verdict || '')}</div>
            <span class="lb-k">${esc(t('map_effect'))}</span><div class="lb-effs">${effectChips(t, effects(c))}</div>
          </div>
        </div>`;
      }).join('')}
      ${legend(t)}`;

    const bh = d.brand_history || {};
    const brandTab = bh.warning
      ? `<div class="lb-alert lb-alert-warn">${ICON.warn}<div><b>${esc(d.brand || '')}</b><p>${esc(t('brand_warn'))}</p>${bh.summary ? `<p>${esc(bh.summary)}</p>` : ''}</div></div>
         ${(bh.items || []).map(i => `<div class="lb-card"><b>${esc(i.what)}</b><div class="lb-small lb-muted">${esc([i.who, i.year].filter(Boolean).join(' · '))}</div>${safeUrl(i.url) ? `<a class="lb-small" href="${esc(i.url)}" target="_blank" rel="noopener">${esc(host(i.url))} ${ICON.link}</a>` : `<div class="lb-small lb-muted">${esc(t('no_sources'))}</div>`}</div>`).join('')}`
      : `<div class="lb-alert lb-alert-ok">${ICON.ok}<div><b>${esc(d.brand || t('brand_unknown'))}</b><p>${esc(d.brand ? t('brand_ok') : t('brand_unknown'))}</p>${bh.summary ? `<p class="lb-small">${esc(bh.summary)}</p>` : ''}</div></div>`;

    const alts = d.alternatives || [];
    const betterTab = `<div class="lb-sec">${esc(t('better_title'))}</div>` + (alts.length ? alts.map(a => `
      <div class="lb-alt">
        ${a.score_estimate != null ? gradeTile(a.score_estimate, 'sm') : `<div class="lb-alt-ic">${ICON.leaf}</div>`}
        <div class="lb-alt-txt"><b>${safeUrl(a.url) ? `<a href="${esc(a.url)}" target="_blank" rel="noopener">${esc(a.name)} ${ICON.link}</a>` : esc(a.name)}</b>
          <div class="lb-small">${esc(a.why || '')}</div>
          ${a.certification ? `<div class="lb-tags">${String(a.certification).split(/\s*\+\s*/).map(c => { const r = ruleLink(c); return r ? `<a href="${esc(r.url)}" target="_blank" rel="noopener">${esc(c)} ${ICON.link}</a>` : `<span>${esc(c)}</span>`; }).join('')}</div>` : ''}</div>
        ${a.score_estimate != null ? `<div class="lb-alt-score" title="${esc(t('est_score'))}">${a.score_estimate}</div>` : ''}
      </div>`).join('') : `<div class="lb-muted lb-small">${esc(t('better_none'))}</div>`);

    const tabList = [['score', 'tab_rating'], ['evidence', 'tab_evidence'], ['simplify', 'tab_simplify'], ['verify', 'tab_verify'], ['brand', 'tab_brand'], ['better', 'tab_better']];
    const acts = opts.actions || ['save', 'snapshot', 'complain', 'whatsapp', 'gmail', 'pdf', 'speak'];
    return `<div class="lb-result">
      ${header(t, d, 'shopper', d.green_score)}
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
    const W = 560, rowH = 30, H = PARTS.length * rowH + 8, labelW = 150, barW = W - labelW - 56;
    let y = 4;
    const rows = PARTS.map(([k, max]) => {
      const v = (b && b[k]) || 0; const w = Math.max(2, v / max * barW);
      const r = `<text x="0" y="${y + 18}" class="lb-svg-l">${esc(t('part_' + k))}</text>
        <rect x="${labelW}" y="${y + 6}" width="${barW}" height="14" rx="7" class="lb-svg-track"/>
        <rect x="${labelW}" y="${y + 6}" width="${w}" height="14" rx="7" class="lb-svg-bar"/>
        <text x="${labelW + barW + 8}" y="${y + 18}" class="lb-svg-v">${v}/${max}</text>`;
      y += rowH; return r;
    }).join('');
    return `<svg viewBox="0 0 ${W} ${H}" width="100%" style="max-width:${W}px;display:block" role="img" aria-label="${esc(t('why_score'))}">${rows}</svg>`;
  }

  /** Advertiser result */
  function advertiser(d, t, opts = {}) {
    if (!d) return '';
    const issues = (d.issues || []).map((i, n) => {
      const r = ruleLink(i.rule);
      return `<div class="lb-vcard">
        <div class="lb-vcard-head"><span class="lb-vnum">${n + 1}</span><div class="lb-claim-text">"${esc(i.phrase)}"</div>${statusTag(t, i.status)}</div>
        <div class="lb-vgrid">
          <span class="lb-k">${esc(t('problem_label'))}</span><div>${esc(i.problem)}</div>
          <span class="lb-k">${esc(t('fix_label'))}</span><div><b>${esc(i.fix)}</b></div>
          ${i.rule ? `<span class="lb-k">${esc(t('rule'))}</span><div>${r ? `<a href="${esc(r.url)}" target="_blank" rel="noopener">${esc(i.rule)} ${ICON.link}</a>` : esc(i.rule)}</div>` : ''}
        </div></div>`;
    }).join('') || `<div class="lb-muted lb-small">${esc(t('no_claims'))}</div>`;
    const tabList = [['issues', 'issues_title'], ['rewrite', 'rewrite_title'], ['certs', 'certs_title'], ['steps', 'steps_title']];
    return `<div class="lb-result">
      ${header(t, { ...d, subject: t('nav_ad_check'), category: '' }, 'advertiser', d.credibility_score)}
      ${tabs(tabList, t)}
      <div class="lb-panes">
        <div class="lb-pane on" data-pane="issues">${issues}</div>
        <div class="lb-pane" data-pane="rewrite"><div class="lb-rewrite">${esc(d.rewritten || '')}</div></div>
        <div class="lb-pane" data-pane="certs">${(d.certifications || []).map(c => { const u = safeUrl(c.url) || (ruleLink(c.name) || {}).url; return `<div class="lb-term"><b>${u ? `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(c.name)} ${ICON.link}</a>` : esc(c.name)}</b><span>${esc(c.what)}</span><span class="lb-small lb-muted">${esc(c.when || '')}</span></div>`; }).join('')}</div>
        <div class="lb-pane" data-pane="steps"><ol class="lb-list">${(d.steps || []).map(s => `<li>${esc(s)}</li>`).join('')}</ol>
          ${(d.checked_against || []).length ? `<div class="lb-sec">${esc(t('checked_against'))}</div><div class="lb-tags">${d.checked_against.map(x => { const r = ruleLink(x); return r ? `<a href="${esc(r.url)}" target="_blank" rel="noopener">${esc(x)} ${ICON.link}</a>` : `<span>${esc(x)}</span>`; }).join('')}</div>` : ''}</div>
      </div>
      ${actions(t, opts.actions || ['copyRewrite', 'save', 'whatsapp', 'gmail', 'pdf', 'speak'])}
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
      const g = gradeOf(d.credibility_score);
      return `${t('rating_cred')}: ${t('star_speech', { n: g.stars })}. ${t('gradeadv_' + g.letter)}. ${d.credibility_score} / 100. ${d.summary || ''} ` + (d.issues || []).map(i => `${i.phrase}. ${i.problem}. ${t('fix_label')}: ${i.fix}.`).join(' ');
    }
    if (!d.has_claims) return t('no_claims');
    const g = gradeOf(d.green_score);
    return `${t('rating_green')}: ${t('star_speech', { n: g.stars })}. ${t('grade_' + g.letter)}. ${d.green_score} / 100. ${d.summary || ''} ` + (d.claims || []).map(c => `${c.text}. ${t('st_' + c.status)}. ${c.simple || ''}`).join(' ');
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

  root.LabelledRender = { analysis, advertiser, term, loading, errorBox, legend, bindTabs, speechText, esc, gradeOf, gradeTile, starsOf, starsHtml, GREEN, ruleLink, buildEvidence, effects, mapSvg, chartSvg, statusTag, host, safeUrl, ICON, LOGO, BAND_COLOR, GRADES, PARTS };
})(typeof window !== 'undefined' ? window : globalThis);
