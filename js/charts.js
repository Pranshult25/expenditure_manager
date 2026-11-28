/* Bachat — small, dependency-free charts (SVG + HTML) */
(function (root) {
  'use strict';
  const E = root.BachatEngine;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function niceMax(v) {
    if (v <= 0) return 100;
    const p = Math.pow(10, Math.floor(Math.log10(v)));
    for (const m of [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10]) if (m * p >= v) return m * p;
    return 10 * p;
  }

  // Column path: 4px rounded data-end, square at the baseline.
  function colPath(x, y, w, h, r) {
    r = Math.min(r, w / 2, h);
    if (h <= 0) return '';
    return `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}Z`;
  }

  /**
   * Daily spending columns with a "safe per day" reference line.
   * days: [{ iso, value, count, future }]
   */
  function dailyColumns(el, days, opts) {
    opts = opts || {};
    const W = Math.max(280, el.clientWidth || 340), H = 170;
    const padL = 40, padR = 8, padT = 18, padB = 22;
    const pw = W - padL - padR, ph = H - padT - padB;
    const maxV = Math.max(...days.map(d => d.value), opts.ref ? opts.ref * 1.15 : 0, 1);
    const top = niceMax(maxV);
    const n = days.length;
    const band = pw / n;
    const cw = Math.max(2, Math.min(24, band - 2));
    const y = v => padT + ph - (v / top) * ph;
    const ticks = [0, top / 2, top];
    let s = `<svg class="chart-svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${esc(opts.label || 'Daily spending')}">`;
    for (const t of ticks) {
      const yy = Math.round(y(t)) + 0.5;
      s += `<line class="${t === 0 ? 'axis' : 'grid'}" x1="${padL}" x2="${W - padR}" y1="${yy}" y2="${yy}"/>`;
      s += `<text class="tick" x="${padL - 6}" y="${yy + 4}" text-anchor="end">${E.inrCompact(t)}</text>`;
    }
    days.forEach((d, i) => {
      const x = padL + i * band + (band - cw) / 2;
      if (!d.future && d.value > 0) {
        const h = (d.value / top) * ph;
        s += `<path class="col${d.iso === opts.todayISO ? ' col-today' : ''}" data-i="${i}" d="${colPath(x, y(d.value), cw, h, cw >= 8 ? 4 : 2)}"/>`;
      }
      const day = +d.iso.slice(8);
      const show = i === 0 || i === n - 1 || d.iso === opts.todayISO || (n > 12 ? i % 7 === 0 && i < n - 3 : true);
      if (show) s += `<text class="tick${d.iso === opts.todayISO ? ' tick-strong' : ''}" x="${x + cw / 2}" y="${H - 6}" text-anchor="middle">${day}</text>`;
    });
    if (opts.ref > 0) {
      const ry = Math.round(y(opts.ref)) + 0.5;
      s += `<line class="ref" x1="${padL}" x2="${W - padR}" y1="${ry}" y2="${ry}"/>`;
      s += `<text class="ref-label" x="${W - padR}" y="${ry - 5}" text-anchor="end">Safe ${E.inr(opts.ref)}/day</text>`;
    }
    s += `<line class="hover-line" x1="0" x2="0" y1="${padT}" y2="${padT + ph}" visibility="hidden"/>`;
    s += `<rect class="hit" x="${padL}" y="0" width="${pw}" height="${H}" fill="transparent"/></svg><div class="tooltip" hidden></div>`;
    el.innerHTML = s;
    el.classList.add('chart');

    const svg = el.querySelector('svg'), tip = el.querySelector('.tooltip'), line = el.querySelector('.hover-line');
    const cols = el.querySelectorAll('.col');
    function show(evt) {
      const r = svg.getBoundingClientRect();
      const px = (evt.clientX - r.left) * (W / r.width);
      const i = Math.max(0, Math.min(n - 1, Math.floor((px - padL) / band)));
      const d = days[i];
      const cx = padL + i * band + band / 2;
      line.setAttribute('x1', cx); line.setAttribute('x2', cx); line.setAttribute('visibility', 'visible');
      cols.forEach(c => c.classList.toggle('dim', +c.dataset.i !== i));
      const date = E.parseISO(d.iso).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
      tip.innerHTML = d.future ? `<b>${esc(date)}</b><span>Coming up</span>` :
        `<b>${esc(date)}</b><span>${E.inr(d.value)} spent${d.count ? ' · ' + d.count + ' payment' + (d.count === 1 ? '' : 's') : ''}</span>` +
        (opts.ref && d.value > opts.ref ? `<span class="tip-note">${E.inr(d.value - opts.ref)} over the safe amount</span>` : '');
      tip.hidden = false;
      const tx = (cx / W) * r.width;
      const tw = tip.offsetWidth;
      tip.style.left = Math.max(0, Math.min(r.width - tw, tx - tw / 2)) + 'px';
    }
    function hide() { tip.hidden = true; line.setAttribute('visibility', 'hidden'); cols.forEach(c => c.classList.remove('dim')); }
    svg.addEventListener('pointermove', show);
    svg.addEventListener('pointerdown', show);
    svg.addEventListener('pointerleave', hide);
    el.addEventListener('touchend', () => setTimeout(hide, 1800), { passive: true });
  }

  /** Horizontal bars, one hue, ranked. rows: [{ id, icon, label, value, note }] */
  function barList(rows, opts) {
    opts = opts || {};
    const max = Math.max(...rows.map(r => r.value), 1);
    return `<ul class="barlist">${rows.map(r => `
      <li><button class="barrow" data-act="${opts.act || 'filter-cat'}" data-cat="${esc(r.id)}">
        <span class="bl-icon" aria-hidden="true">${r.icon}</span>
        <span class="bl-main">
          <span class="bl-top"><span class="bl-label">${esc(r.label)}</span><span class="bl-value">${E.inr(r.value)}</span></span>
          <span class="bl-track"><span class="bl-bar" style="width:${Math.max(1.5, (r.value / max) * 100).toFixed(1)}%"></span></span>
          ${r.note ? `<span class="bl-note">${esc(r.note)}</span>` : ''}
        </span></button></li>`).join('')}</ul>`;
  }

  /** Tall segmented bar: one whole split into parts. parts: [{ label, value, cls, target }] */
  function segmented(parts, total, opts) {
    opts = opts || {};
    const sum = total || parts.reduce((s, p) => s + p.value, 0) || 1;
    const vis = parts.filter(p => p.value > 0);
    const blocks = vis.map(p => {
      const share = p.value / sum;
      return `<div class="seg ${p.cls}" style="flex-grow:${share.toFixed(4)}" title="${esc(p.label)}: ${E.inr(p.value)} (${Math.round(share * 100)}%)" tabindex="0" aria-label="${esc(p.label)}: ${E.inr(p.value)}, ${Math.round(share * 100)} percent">
        <span class="seg-label">${Math.round(share * 100)}%</span></div>`;
    }).join('');
    const legend = parts.map(p => `<li><span class="sw ${p.cls}"></span><span class="lg-name">${esc(p.label)}</span><span class="lg-val">${E.inr(p.value)}${p.target != null ? ` <span class="lg-target">· target ${p.target}%</span>` : ''}</span></li>`).join('');
    return `<div class="segbar" role="img" aria-label="${esc(opts.label || 'Split')}">${blocks}</div><ul class="seglegend">${legend}</ul>`;
  }

  // Hide labels that do not fit inside their block (never clip text).
  function fitSegLabels(scope) {
    (scope || document).querySelectorAll('.seg').forEach(seg => {
      const lab = seg.querySelector('.seg-label');
      if (!lab) return;
      lab.style.visibility = 'hidden';
      lab.style.visibility = lab.scrollWidth + 12 <= seg.clientWidth ? 'visible' : 'hidden';
    });
  }

  /** Thin meter. sev: ok | warning | critical */
  function meter(ratio, sev, label) {
    const w = Math.max(0, Math.min(1, ratio)) * 100;
    return `<div class="meter meter-${sev || 'ok'}" role="meter" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(Math.min(1, ratio) * 100)}" aria-label="${esc(label || '')}"><span style="width:${w.toFixed(1)}%"></span></div>`;
  }

  root.BachatCharts = { dailyColumns, barList, segmented, fitSegLabels, meter };
})(typeof window !== 'undefined' ? window : globalThis);
