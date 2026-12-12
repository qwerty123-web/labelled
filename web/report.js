/* Labelled report: builds the full check report as HTML and turns it into an A4 PDF (with clickable links).
   The PDF is drawn from the rendered page, so Hindi, Kannada, Marathi, Telugu and Tamil all come out right. */
(function (root) {
  const R = root.LabelledRender;
  const esc = R.esc;
  const GREEN = '#17663d';
  const ST_COLOR = { confirmed: '#2e7d4f', clear: '#2f5fa8', vague: '#b8860b', unconfirmed: '#b4232c' };

  const link = (url, text) => R.safeUrl(url) ? `<a href="${esc(url)}">${esc(text || url)}</a>` : esc(text || '');
  const fmt = (ms, lang) => new Date(ms || Date.now()).toLocaleString((lang === 'en' ? 'en' : lang) + '-IN', { dateStyle: 'medium', timeStyle: 'short' });
  const arrow = (dir) => dir > 0 ? '↑' : dir < 0 ? '↓' : '–';

  function scale() { return ''; }

  function facts(t, d, meta) {
    const rows = [];
    rows.push([t('rp_source'), meta.url ? link(meta.url, meta.title || meta.url) : esc(meta.fromImage ? t('from_label') : t(d.mode === 'advertiser' ? 'from_ad' : 'from_text'))]);
    if (meta.user) rows.push([t('rp_checked_by'), esc(meta.user)]);
    rows.push([t('rp_checked_on'), esc(fmt(meta.when, meta.lang))]);
    rows.push([t('profile_label'), esc(t(d.mode === 'advertiser' ? 'mode_advertiser' : 'mode_shopper')) + ' · ' + esc(t(d.demo ? 'rp_mode_demo' : 'rp_mode_live'))]);
    if (meta.snapshot && meta.snapshot.hash) rows.push([t('fingerprint'), `<code>${esc(meta.snapshot.hash)}</code>`]);
    return `<table class="rp-b rp-facts">${rows.map(([k, v]) => `<tr><th>${esc(k)}</th><td>${v}</td></tr>`).join('')}</table>`;
  }

  function checkedText(t, meta) {
    const txt = String(meta.text || '').trim();
    if (!txt) return '';
    return `<h2 class="rp-b">${esc(t('what_checked'))}</h2><div class="rp-b rp-quote">${esc(txt.slice(0, 900))}${txt.length > 900 ? '…' : ''}</div>`;
  }

  function head(t, meta) {
    return `<div class="rp-b rp-head"><div class="rp-brand"><img src="${esc(meta.logo || 'assets/logo-tile.svg?v=5')}" alt="">Labelled</div>
      <div class="rp-head-r"><b>${esc(t('report_title'))}</b><span>${esc(meta.id || '')} · ${esc(fmt(meta.when, meta.lang))}</span></div></div>`;
  }

  function hero(t, d, kind, score) {
    const g = R.gradeOf(score);
    const label = score == null ? t('band_none') : t((kind === 'advertiser' ? 'gradeadv_' : 'grade_') + g.letter);
    return `<div class="rp-b rp-hero">
      <div class="rp-grade" style="background:${g.color};color:${g.ink}">${score == null ? '–' : g.stars.toFixed(1)}<small>/5</small></div>
      <div class="rp-hero-t">
        <div class="rp-k">${esc(t(kind === 'advertiser' ? 'rating_cred' : d.food ? 'rating_food' : 'rating_green'))}</div>
        <h1>${esc(kind === 'advertiser' ? t('nav_ad_check') : (d.subject || ''))}</h1>
        ${kind === 'advertiser' ? '' : `<div class="rp-meta">${esc([d.category, d.brand].filter(Boolean).join(' · '))}</div>`}
        ${score == null ? '' : `<div class="rp-starsrow">${R.starsHtml(score, 'lg')}</div>`}
        <div class="rp-rate"><b class="rp-label" style="color:${g.color}">${esc(label)}</b>${score == null ? '' : ` · ${score}/100${d.food ? '' : ' ' + esc(t(kind === 'advertiser' ? 'credibility_score' : 'green_score'))}`}</div>
      </div></div>`;
  }

  function chip(text, color) { return `<span class="rp-chip" style="color:${color};border-color:${color}">${esc(text)}</span>`; }
  function foodBlock(t, f) {
    let h = `<h2 class="rp-b">${esc(t('tab_food'))}</h2>`;
    h += `<div class="rp-b rp-small">${esc([f.type, f.pack, f.basis].filter(Boolean).join(' · '))}</div>`;
    const k = f.key_ingredient;
    if (k && k.name) {
      const ok = k.percent != null && k.min_required != null ? k.percent >= k.min_required : null;
      const r = R.ruleLink(k.rule || 'FSSAI fruit drink');
      h += `<div class="rp-b rp-box"><b>${esc(t('food_key'))}: ${esc(k.name)} ${k.percent != null ? k.percent + '%' : esc(t('food_res_unknown'))}</b>
        ${ok == null ? '' : ' ' + chip(t(ok ? 'food_res_meets' : 'food_res_fails'), ok ? R.RES_COLOR.meets : R.RES_COLOR.fails)}
        ${k.min_required != null ? `<div class="rp-small">${esc(t('food_min'))}: ${k.min_required}%${r ? ' · ' + link(r.url, k.rule || r.title) : ''}</div>` : ''}
        ${k.note ? `<div class="rp-small">${esc(k.note)}</div>` : ''}</div>`;
    }
    if (f.sugar_tsp_per_pack) h += `<div class="rp-b rp-box warn"><b>${esc(t('food_sugar_pack', { g: f.sugar_g_per_pack != null ? f.sugar_g_per_pack : '', p: f.pack || '', tsp: f.sugar_tsp_per_pack }))}</b></div>`;
    if ((f.nutrition || []).length) {
      h += `<div class="rp-b"><b>${esc(t('food_nutrition'))}</b>${f.basis ? ' · ' + esc(f.basis) : ''}<table class="rp-kv rp-nut">${f.nutrition.map(n => {
        const lv = R.nutrientLevel(n, f.is_drink);
        return `<tr><th>${esc(n.name)}</th><td>${esc(n.value == null ? '–' : n.value)} ${esc(n.unit || '')}</td><td>${lv ? chip(t('food_level_' + lv), R.LEVEL_COLOR[lv]) : ''}</td></tr>`;
      }).join('')}</table><div class="rp-small">${esc(t('food_level_note'))} ${link(R.ruleLink('traffic light').url, 'UK FSA')}</div></div>`;
    }
    if ((f.ingredients || []).length) h += `<div class="rp-b"><b>${esc(t('food_ingredients'))}</b><div class="rp-small">${f.ingredients.map(esc).join(', ')}</div></div>`;
    if ((f.additives || []).length) h += `<div class="rp-b"><b>${esc(t('food_additives'))}</b><table class="rp-kv">${f.additives.map(a => `<tr><th>${esc([a.code, a.name].filter(Boolean).join(' · '))}</th><td>${esc([a.role, a.note].filter(Boolean).join('. '))}</td></tr>`).join('')}</table></div>`;
    if ((f.standards || []).length) {
      h += `<div class="rp-b"><b>${esc(t('food_rules'))}</b><table class="rp-kv">${f.standards.map(r => {
        const l = R.ruleLink(r.rule); const res = R.RES_COLOR[r.result] ? r.result : 'unknown';
        return `<tr><th>${l ? link(l.url, r.rule) : esc(r.rule)}</th><td>${chip(t(['high', 'medium', 'low'].includes(res) ? 'food_level_' + res : 'food_res_' + res), R.RES_COLOR[res])} ${esc(r.detail || '')}</td></tr>`;
      }).join('')}</table></div>`;
    }
    return h;
  }

  function shopper(t, d, meta) {
    const claims = d.claims || [];
    const ev = R.buildEvidence(t, d);
    const kindKey = { source: 'ev_kind_source', rule: 'ev_kind_rule', record: 'ev_kind_record', label: 'ev_kind_label' };
    let h = head(t, meta) + hero(t, d, 'shopper', d.green_score) + (d.has_claims ? scale(d.green_score) : '');
    if (d.summary) h += `<p class="rp-b rp-sum">${esc(d.summary)}</p>`;
    h += facts(t, d, meta) + checkedText(t, meta);
    if (!d.has_claims) return h + `<p class="rp-b">${esc(t('no_claims'))}</p>` + note(t, d);

    h += `<h2 class="rp-b">${esc(t('why_score'))}</h2><div class="rp-b rp-parts">${R.PARTS.map(([k, max]) => {
      const v = (d.breakdown || {})[k] || 0;
      return `<div class="rp-part"><span>${esc(t('part_' + k))}</span><div class="rp-track"><i style="width:${Math.round(v / max * 100)}%"></i></div><b>${v}/${max}</b></div>`;
    }).join('')}</div>`;
    if ((d.issues || []).length) h += `<div class="rp-b rp-issues"><b>${esc(t('main_issues'))}:</b> ${d.issues.map(esc).join(' · ')}</div>`;

    h += `<h2 class="rp-b">${esc(t('rp_claims'))} (${claims.length})</h2>`;
    claims.forEach((c, i) => {
      const r = R.ruleLink(c.rule);
      h += `<div class="rp-b rp-claim">
        <div class="rp-claim-h"><span class="rp-n">${i + 1}</span><b>${esc(c.text)}</b><span class="rp-st"><i style="background:${ST_COLOR[c.status] || '#777'}"></i>${esc(t('st_' + c.status))}</span></div>
        <table class="rp-kv">
          ${c.simple ? `<tr><th>${esc(t('means'))}</th><td>${esc(c.simple)}</td></tr>` : ''}
          ${c.not_mean ? `<tr><th>${esc(t('not_means'))}</th><td>${esc(c.not_mean)}</td></tr>` : ''}
          <tr><th>${esc(t('map_result'))}</th><td>${esc(c.verdict || '')}</td></tr>
          ${c.rule ? `<tr><th>${esc(t('map_rule'))}</th><td>${r ? link(r.url, c.rule) : esc(c.rule)}</td></tr>` : ''}
          <tr><th>${esc(t('map_evidence'))}</th><td>${ev.perClaim[i].map(e => `<span class="rp-ev"><b>${e.id}</b> ${e.url ? link(e.url, e.title) : esc(e.title)}</span>`).join(' ')}</td></tr>
          <tr><th>${esc(t('map_effect'))}</th><td>${R.effects(c).map(([k, dir]) => `<span class="rp-eff ${dir > 0 ? 'up' : dir < 0 ? 'down' : ''}">${arrow(dir)} ${esc(t('part_' + k))}</span>`).join(' ')}</td></tr>
        </table></div>`;
    });

    h += `<h2 class="rp-b">${esc(t('map_title'))}</h2><div class="rp-b lb-root rp-map">${R.mapSvg(t, d)}</div>`;

    h += `<h2 class="rp-b">${esc(t('ev_title'))} (${ev.list.length})</h2>`;
    ev.list.forEach(e => {
      h += `<div class="rp-b rp-evrow"><span class="rp-evid">${e.id}</span><div><div class="rp-evt">${e.url ? link(e.url, e.title) : esc(e.title)}</div>
        <div class="rp-small">${esc(t(kindKey[e.kind]))}${e.url ? ' · ' + esc(e.url) : ''}</div>
        ${e.claims.length ? `<div class="rp-small">${esc(t('ev_used_for'))}: ${e.claims.map(ci => `${ci + 1}. ${esc((claims[ci].text || '').slice(0, 70))}`).join('; ')}</div>` : ''}</div></div>`;
    });

    const bh = d.brand_history || {};
    h += `<h2 class="rp-b">${esc(t('tab_brand'))}</h2><div class="rp-b rp-box ${bh.warning ? 'warn' : ''}"><b>${esc(d.brand || t('brand_unknown'))}</b><div>${esc(bh.warning ? t('brand_warn') : d.brand ? t('brand_ok') : t('brand_unknown'))}</div>${bh.summary ? `<div class="rp-small">${esc(bh.summary)}</div>` : ''}
      ${(bh.items || []).map(it => `<div class="rp-small">• ${esc(it.what)}${it.who || it.year ? ` (${esc([it.who, it.year].filter(Boolean).join(', '))})` : ''} ${R.safeUrl(it.url) ? link(it.url, R.host(it.url)) : ''}</div>`).join('')}</div>`;

    if (d.food) h += foodBlock(t, d.food);

    const alts = d.alternatives || [];
    if (alts.length) {
      h += `<h2 class="rp-b">${esc(t('better_title'))}</h2>`;
      alts.forEach(a => {
        const g = R.gradeOf(a.score_estimate);
        h += `<div class="rp-b rp-alt">${a.score_estimate != null ? `<span class="rp-gt" style="background:${g.color};color:${g.ink}">★ ${g.stars.toFixed(1)}</span>` : ''}<div><b>${R.safeUrl(a.url) ? link(a.url, a.name) : esc(a.name)}</b><div class="rp-small">${esc(a.why || '')}${a.certification ? ' · ' + esc(a.certification) : ''}${a.score_estimate != null ? ' · ' + esc(t('est_score')) + ' ' + a.score_estimate : ''}</div></div></div>`;
      });
    }
    if ((d.terms || []).length) {
      h += `<h2 class="rp-b">${esc(t('terms_title'))}</h2>`;
      d.terms.forEach(x => { h += `<div class="rp-b rp-term"><b>${esc(x.term)}</b>: ${esc(x.simple)}</div>`; });
    }
    if ((d.checked_against || []).length) {
      h += `<div class="rp-b rp-small" style="margin-top:14px"><b>${esc(t('checked_against'))}:</b> ${d.checked_against.map(x => { const r = R.ruleLink(x); return r ? link(r.url, x) : esc(x); }).join(' · ')}</div>`;
    }
    return h + note(t, d);
  }

  function advertiser(t, d, meta) {
    let h = head(t, meta) + hero(t, d, 'advertiser', d.credibility_score) + scale(d.credibility_score);
    if (d.summary) h += `<p class="rp-b rp-sum">${esc(d.summary)}</p>`;
    h += facts(t, d, meta) + checkedText(t, meta);
    const issues = d.issues || [];
    h += `<h2 class="rp-b">${esc(t('issues_title'))} (${issues.length})</h2>`;
    if (!issues.length) h += `<p class="rp-b">${esc(t('no_claims'))}</p>`;
    issues.forEach((i, n) => {
      const r = R.ruleLink(i.rule);
      h += `<div class="rp-b rp-claim"><div class="rp-claim-h"><span class="rp-n">${n + 1}</span><b>"${esc(i.phrase)}"</b><span class="rp-st"><i style="background:${ST_COLOR[i.status] || '#777'}"></i>${esc(t('st_' + i.status))}</span></div>
        <table class="rp-kv"><tr><th>${esc(t('problem_label'))}</th><td>${esc(i.problem)}</td></tr><tr><th>${esc(t('fix_label'))}</th><td><b>${esc(i.fix)}</b></td></tr>
        ${i.rule ? `<tr><th>${esc(t('rule'))}</th><td>${r ? link(r.url, i.rule) : esc(i.rule)}</td></tr>` : ''}</table></div>`;
    });
    if (d.rewritten) h += `<h2 class="rp-b">${esc(t('rewrite_title'))}</h2><div class="rp-b rp-quote">${esc(d.rewritten)}</div>`;
    if ((d.certifications || []).length) {
      h += `<h2 class="rp-b">${esc(t('certs_title'))}</h2>`;
      d.certifications.forEach(c => { const u = R.safeUrl(c.url) || (R.ruleLink(c.name) || {}).url; h += `<div class="rp-b rp-term"><b>${u ? link(u, c.name) : esc(c.name)}</b>: ${esc(c.what)}${c.when ? ` <span class="rp-small">(${esc(c.when)})</span>` : ''}</div>`; });
    }
    if ((d.steps || []).length) h += `<h2 class="rp-b">${esc(t('steps_title'))}</h2><ol class="rp-b rp-steps">${d.steps.map(s => `<li>${esc(s)}</li>`).join('')}</ol>`;
    if ((d.checked_against || []).length) h += `<div class="rp-b rp-small" style="margin-top:14px"><b>${esc(t('checked_against'))}:</b> ${d.checked_against.map(x => { const r = R.ruleLink(x); return r ? link(r.url, x) : esc(x); }).join(' · ')}</div>`;
    return h + note(t, d);
  }

  function note(t, d) {
    return `<div class="rp-b rp-note">${esc(t('rp_note'))}${d.demo ? '<br>' + esc(t('demo_note')) : ''}</div>`;
  }

  /** Full report as HTML (used for the PDF and the report page preview). */
  function html(data, meta, t) {
    return `<div class="rp" lang="${esc(meta.lang || 'en')}">${data.mode === 'advertiser' ? advertiser(t, data, meta) : shopper(t, data, meta)}</div>`;
  }

  // ---------- PDF ----------
  function loadScript(src) {
    return new Promise((resolve, reject) => {
      if (document.querySelector(`script[data-src="${src}"]`)) return resolve();
      const s = document.createElement('script'); s.src = src; s.dataset.src = src;
      s.onload = resolve; s.onerror = () => reject(new Error('Could not load ' + src));
      document.head.appendChild(s);
    });
  }
  async function ensureLibs(base) {
    if (!root.jspdf) await loadScript(base + 'vendor/jspdf.umd.min.js');
    if (!root.html2canvas) await loadScript(base + 'vendor/html2canvas.min.js');
  }

  /** Copy computed SVG styles onto the elements, so the map keeps its colours when drawn into the PDF. */
  function inlineSvg(svg) {
    svg.querySelectorAll('*').forEach(el => {
      const cs = getComputedStyle(el);
      ['fill', 'stroke', 'stroke-width', 'stroke-dasharray', 'stroke-linecap', 'opacity', 'font-size', 'font-weight', 'font-family', 'letter-spacing', 'text-transform'].forEach(p => {
        const v = cs.getPropertyValue(p);
        if (v && v !== 'normal' && v !== 'none' || (p === 'fill' || p === 'stroke')) el.setAttribute(p, v || 'none');
      });
    });
  }

  const slug = (s) => String(s || 'check').normalize('NFKD').replace(/[^\w\s-]/g, '').trim().replace(/\s+/g, '-').slice(0, 50) || 'check';

  /** Build the PDF. Returns { blob, file, name }. */
  async function pdf(data, meta, t, opts = {}) {
    await ensureLibs(opts.base || '');
    const host = document.createElement('div');
    host.className = 'lb-root rp-host';
    host.setAttribute('data-theme', 'light');
    host.innerHTML = html(data, meta, t);
    document.body.appendChild(host);
    try {
      const rootEl = host.firstElementChild;
      await Promise.all([...rootEl.querySelectorAll('img')].map(im => im.complete ? null : new Promise(r => { im.onload = im.onerror = r; })));
      if (document.fonts && document.fonts.ready) await document.fonts.ready;
      rootEl.querySelectorAll('svg').forEach(inlineSvg);
      const base = rootEl.getBoundingClientRect();
      const W = rootEl.offsetWidth, H = rootEl.offsetHeight;
      const cuts = [...rootEl.querySelectorAll('.rp-b')].map(el => el.getBoundingClientRect().bottom - base.top + 6).sort((a, b) => a - b);
      const links = [...rootEl.querySelectorAll('a[href]')].filter(a => /^https?:/i.test(a.getAttribute('href'))).flatMap(a =>
        [...a.getClientRects()].map(r => ({ url: a.getAttribute('href'), x: r.left - base.left, y: r.top - base.top, w: r.width, h: r.height })));
      const canvas = await root.html2canvas(rootEl, { scale: 2, backgroundColor: '#ffffff', logging: false, useCORS: true, windowWidth: Math.max(W, 1000) });
      const { jsPDF } = root.jspdf;
      const doc = new jsPDF({ unit: 'pt', format: 'a4', compress: true });
      const PW = doc.internal.pageSize.getWidth(), PH = doc.internal.pageSize.getHeight();
      const k = PW / W, TOP = 0, BOTTOM = 34;
      const pagePx = (PH - TOP - BOTTOM) / k;
      const pages = [];
      let start = 0;
      while (start < H - 2) {
        const limit = start + pagePx;
        if (limit >= H) { pages.push([start, H]); break; }
        const fit = cuts.filter(c => c > start + 60 && c <= limit);
        const end = fit.length ? fit[fit.length - 1] : limit;
        pages.push([start, end]);
        start = end;
      }
      const sc = canvas.width / W;
      pages.forEach(([a, b], i) => {
        if (i) doc.addPage();
        const top = i ? 26 : TOP;
        const c = document.createElement('canvas');
        c.width = canvas.width; c.height = Math.max(1, Math.round((b - a) * sc));
        const ctx = c.getContext('2d');
        ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, c.width, c.height);
        ctx.drawImage(canvas, 0, Math.round(a * sc), canvas.width, c.height, 0, 0, c.width, c.height);
        doc.addImage(c.toDataURL('image/jpeg', 0.9), 'JPEG', 0, top, PW, (b - a) * k);
        links.filter(l => l.y >= a && l.y < b).forEach(l => doc.link(l.x * k, top + (l.y - a) * k, l.w * k, l.h * k, { url: l.url }));
        if (i) { doc.setFillColor(23, 102, 61); doc.rect(0, 0, PW, 4, 'F'); }
        doc.setFontSize(8); doc.setTextColor(110, 120, 114);
        doc.text(`Labelled report ${meta.id || ''}`, 30, PH - 14);
        doc.text(`${i + 1} / ${pages.length}`, PW - 30, PH - 14, { align: 'right' });
      });
      const blob = doc.output('blob');
      const name = `Labelled-report-${slug(data.mode === 'advertiser' ? 'ad-check' : data.subject)}.pdf`;
      const file = new File([blob], name, { type: 'application/pdf' });
      return { blob, file, name };
    } finally {
      host.remove();
    }
  }

  root.LabelledReport = { html, pdf, GREEN };
})(typeof window !== 'undefined' ? window : globalThis);
