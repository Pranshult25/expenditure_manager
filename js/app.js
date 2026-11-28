/* Bachat — app UI */
(function () {
  'use strict';
  const P = window.BachatParser, E = window.BachatEngine, C = window.BachatCategories, K = window.BachatContent, Ch = window.BachatCharts;
  const KEY = 'bachat.v1';
  const $ = (s, el) => (el || document).querySelector(s);
  const $$ = (s, el) => Array.from((el || document).querySelectorAll(s));
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const inr = E.inr;
  const cat = id => C.BY_ID[id] || C.BY_ID.other;
  const today = () => E.startOfDay(new Date());

  // ---------- state ----------
  function defaults() {
    return { v: 1, settings: { income: 0, payday: 1, savingsPct: 20, budgets: {}, setupDone: false }, txns: [], rules: {}, aliases: {}, meta: { created: Date.now(), lastBackup: null } };
  }
  function load() {
    try {
      const s = JSON.parse(localStorage.getItem(KEY));
      if (s && s.v === 1) {
        const d = defaults();
        return Object.assign(d, s, { settings: Object.assign(d.settings, s.settings || {}), meta: Object.assign(d.meta, s.meta || {}) });
      }
    } catch (e) { /* fall through */ }
    return defaults();
  }
  let state = load();
  function save() {
    state.txns.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : (b.createdAt || 0) - (a.createdAt || 0)));
    try { localStorage.setItem(KEY, JSON.stringify(state)); }
    catch (e) { toast('Could not save. Is your phone storage full?'); }
  }
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});

  const ui = { view: sessionStorage.getItem('bachat.view') || 'home', filterCat: '', search: '', period: 'cycle', preview: null, previewSample: false, learnTab: 'methods', addDir: 'out' };
  const TITLES = { home: 'Bachat', add: 'Add', activity: 'Activity', insights: 'Save more', learn: 'Learn' };

  // ---------- helpers ----------
  function toast(msg) {
    const t = $('#toast');
    t.textContent = msg;
    t.hidden = false;
    clearTimeout(toast._t);
    toast._t = setTimeout(() => { t.hidden = true; }, 2600);
  }
  function fmtDay(isoStr, long) {
    const d = E.parseISO(isoStr), t = today();
    const diff = E.daysBetween(d, t);
    if (diff === 0) return 'Today';
    if (diff === 1) return 'Yesterday';
    return d.toLocaleDateString('en-IN', long ? { weekday: 'short', day: 'numeric', month: 'short' } : { day: 'numeric', month: 'short' });
  }
  const statusIcon = { good: '✓', warning: '!', critical: '!', info: 'i' };
  function statusBox(sev, html) {
    return `<div class="status status-${sev}"><span class="status-icon" aria-hidden="true">${statusIcon[sev] || 'i'}</span><p>${html}</p></div>`;
  }
  function catOptions(dir, selected) {
    const list = dir === 'in' ? C.INCOME_CATEGORIES : C.CATEGORIES;
    return list.map(c => `<option value="${c.id}"${c.id === selected ? ' selected' : ''}>${c.icon} ${esc(c.name)}</option>`).join('');
  }
  function txnRow(t) {
    const c = cat(t.category);
    const meta = [c.name, t.mode, t.bank ? t.bank + (t.acct ? ' ••' + t.acct : '') : ''].filter(Boolean).join(' · ');
    const sign = t.dir === 'in' ? '+' : '−';
    const kind = E.kindOf(t);
    return `<li><button class="txn" data-act="edit-txn" data-id="${esc(t.id)}">
      <span class="txn-icon" aria-hidden="true">${c.icon}</span>
      <span class="txn-main"><span class="txn-name">${esc(t.merchant)}</span><span class="txn-meta">${esc(meta)}</span></span>
      <span class="txn-amt ${t.dir === 'in' ? 'amt-in' : ''} ${kind === 'transfer' ? 'amt-muted' : ''}">${sign}${inr(t.amount)}</span>
    </button></li>`;
  }
  function periodRange(period) {
    const t = today();
    const cyc = E.cycleFor(t, state.settings.payday);
    if (period === 'cycle') return { from: E.iso(cyc.start), to: E.iso(t), label: 'This cycle' };
    if (period === 'last') { const p = E.cycleFor(E.addDays(cyc.start, -1), state.settings.payday); return { from: E.iso(p.start), to: E.iso(p.end), label: 'Last cycle' }; }
    if (period === '90') return { from: E.iso(E.addDays(t, -89)), to: E.iso(t), label: 'Last 90 days' };
    return { from: '0000-00-00', to: '9999-99-99', label: 'All time' };
  }

  // ---------- views ----------
  function viewHome() {
    if (!state.txns.length) return homeEmpty();
    const d = E.dashboard(state, today());
    const ins = E.insights(state, today(), d);
    const cur = d.cur;
    const cycLabel = `${E.fmtDate(d.cycle.start)} – ${E.fmtDate(d.cycle.end)}`;
    let h = '';
    if (state.txns.some(t => t.sample)) h += `<div class="banner">You are looking at sample data. <button class="link" data-act="remove-sample">Remove sample data</button></div>`;
    h += importCard();

    if (d.income) {
      const ratio = d.spendBudget ? cur.spend / d.spendBudget : 0;
      const sev = ratio >= 1 ? 'critical' : ratio > d.elapsed / d.cycle.days + 0.1 ? 'warning' : 'ok';
      const over = d.left < 0;
      h += `<section class="card hero">
        <div class="eyebrow">${over ? 'Over your spending budget by' : 'Left to spend until salary'}</div>
        <div class="hero-num">${inr(Math.abs(d.left))}</div>
        <div class="sub">${d.daysLeft} day${d.daysLeft === 1 ? '' : 's'} to salary · ${inr(d.goal)} kept aside for savings</div>
        ${Ch.meter(ratio, sev, 'Spending budget used')}
        <div class="meter-legend"><span>Spent ${inr(cur.spend)}</span><span>Budget ${inr(d.spendBudget + d.extraIncome)}</span></div>
      </section>`;
      const deltaHtml = d.paceDelta === null ? `<div class="tile-sub">${cycLabel}</div>` :
        `<div class="delta ${d.paceDelta > 0 ? 'delta-bad' : 'delta-good'}">${d.paceDelta > 0 ? '▲' : '▼'} ${Math.abs(Math.round(d.paceDelta * 100))}% vs last cycle</div>`;
      h += `<div class="tiles">
        <div class="tile"><div class="tile-label">Safe to spend today</div><div class="tile-value">${inr(Math.max(0, d.safeToday))}</div><div class="tile-sub">${d.spentToday ? inr(d.spentToday) + ' spent today' : 'Nothing spent today'}</div></div>
        <div class="tile"><div class="tile-label">Spent this cycle</div><div class="tile-value">${inr(cur.spend)}</div>${deltaHtml}</div>
      </div>`;
    } else {
      h += `<section class="card hero">
        <div class="eyebrow">Spent this month</div>
        <div class="hero-num">${inr(cur.spend)}</div>
        <div class="sub">${cycLabel} · about ${inr(d.varAvg)} a day on everyday things</div>
        <button class="btn primary small" data-act="settings">Add your salary to see what is left</button>
      </section>`;
    }
    h += statusBox(d.status.sev, esc(d.status.text) + (d.upcomingFixed > 0 ? ` <span class="muted">Includes ${inr(d.upcomingFixed)} of bills like last cycle's still to come.</span>` : ''));

    // where it went
    const rows = Object.keys(cur.byCat).map(id => ({ id, icon: cat(id).icon, label: cat(id).name, value: cur.byCat[id].total, kind: cat(id).kind, n: cur.byCat[id].count }))
      .filter(r => r.kind === 'spend').sort((a, b) => b.value - a.value)
      .map(r => Object.assign(r, { note: `${r.n} payment${r.n === 1 ? '' : 's'} · ${cur.spend ? Math.round((r.value / cur.spend) * 100) : 0}% of spending` }));
    if (rows.length) {
      h += `<section class="card"><div class="card-head"><h2>Where it went</h2><span class="muted">${cycLabel}</span></div>
        ${Ch.barList(rows.slice(0, 6))}
        ${rows.length > 6 ? `<details class="more"><summary>Show ${rows.length - 6} more</summary>${Ch.barList(rows.slice(6))}</details>` : ''}
        ${cur.save ? `<p class="foot">📈 Also moved to savings & investments: <b>${inr(cur.save)}</b></p>` : ''}
      </section>`;
    }

    h += `<section class="card"><div class="card-head"><h2>Everyday spending</h2><span class="muted">Per day, this cycle</span></div>
      <div id="daily-chart"></div>
      <p class="foot">${cur.fixed ? `Rent, EMIs, bills and subscriptions (${inr(cur.fixed)}) are left out so your daily habits show. ` : ''}${d.income ? 'The line is what you can spend per day on everyday things and still hit your savings goal. ' : ''}Tap a day for details.</p></section>`;

    if (d.income) {
      const g = d.groups;
      const used = g.need + g.want + g.other + cur.save;
      const unspent = Math.max(0, d.income + d.extraIncome - used);
      h += `<section class="card"><div class="card-head"><h2>How your salary is split</h2><span class="muted">Goal 50 / 30 / 20</span></div>
        ${Ch.segmented([
          { label: 'Needs', value: g.need, cls: 's1', target: 50 },
          { label: 'Wants', value: g.want, cls: 's2', target: 30 },
          { label: 'Saved', value: cur.save, cls: 's3', target: 20 },
          { label: 'Not sorted yet', value: g.other, cls: 's-other' },
          { label: 'Not spent yet', value: unspent, cls: 's-free' },
        ], Math.max(d.income + d.extraIncome, used), { label: 'Salary split' })}
        ${g.other > 0 ? `<p class="foot">"Not sorted" is money sent to people, cash and "Other". Tap those payments in Activity to sort them.</p>` : ''}
      </section>`;
    }

    if (ins.length) {
      h += `<section class="card"><div class="card-head"><h2>Tips for you</h2><button class="link" data-act="go" data-view="insights">See all</button></div>
        ${ins.slice(0, 2).map(insightCard).join('')}</section>`;
    }

    h += `<section class="card"><div class="card-head"><h2>Recent</h2><button class="link" data-act="go" data-view="activity">See all</button></div>
      <ul class="txns">${state.txns.slice(0, 5).map(txnRow).join('')}</ul></section>`;
    return h;
  }

  function homeEmpty() {
    const s = state.settings;
    return `<section class="card welcome">
      <h2>Know where your money goes 👋</h2>
      <p>Bachat reads your bank SMS alerts, sorts every payment, shows how much you can safely spend each day until salary, and tells you exactly what to cut.</p>
      <ol class="steps">
        <li><span class="step-n">1</span><div><b>Set your salary and payday</b><br><span class="muted">${s.income ? 'Done: ' + inr(s.income) + ' on day ' + s.payday : 'So Bachat can warn you before money runs out.'}</span></div>${s.income ? '' : '<button class="btn small" data-act="settings">Set up</button>'}</li>
        <li><span class="step-n">2</span><div><b>Paste your bank SMS</b><br><span class="muted">Copy debit alerts from Messages. OTPs and offers are skipped automatically.</span></div></li>
        <li><span class="step-n">3</span><div><b>Follow your plan</b><br><span class="muted">Safe-to-spend, forecast, and tips based on your own spending.</span></div></li>
      </ol>
      <button class="btn primary block" data-act="import-file">📥 Import Bank SMS.txt</button>
      <button class="btn block" data-act="go" data-view="add">Paste SMS or set up auto-collect</button>
      <button class="btn block" data-act="sample">Try it with sample messages</button>
      <p class="privacy">🔒 Everything stays on this phone. No bank login, no account, no server.</p>
    </section>`;
  }

  // One-tap weekly import from the file the iPhone Shortcut keeps filling.
  function importCard() {
    const last = state.meta.lastImport;
    const days = last ? E.daysBetween(E.startOfDay(new Date(last)), today()) : null;
    if (days !== null && days < 7) {
      return `<button class="import-mini" data-act="import-file">📥 Import new bank SMS <span class="muted">· last ${days === 0 ? 'today' : days === 1 ? 'yesterday' : days + ' days ago'}</span></button>`;
    }
    return `<section class="card import-due"><div class="import-row"><span class="import-icon" aria-hidden="true">📥</span>
      <div><b>${days === null ? 'Import your bank SMS' : `It's been ${days} days since your last import`}</b>
      <span class="muted block">${days === null ? 'Pick the Bank SMS.txt file your Shortcut fills.' : 'One tap to bring in this week\'s payments.'}</span></div></div>
      <button class="btn primary block" data-act="import-file">Import Bank SMS.txt</button></section>`;
  }

  function insightCard(i) {
    const sevLabel = { critical: 'Act now', warning: 'Worth fixing', info: 'Idea', good: 'Nice' }[i.sev];
    return `<article class="insight sev-${i.sev}">
      <div class="insight-head"><span class="insight-icon" aria-hidden="true">${i.icon}</span>
        <div><span class="chip chip-${i.sev}"><span aria-hidden="true">${statusIcon[i.sev]}</span> ${sevLabel}</span><h3>${esc(i.title)}</h3></div></div>
      <p>${esc(i.body)}</p>
      <div class="insight-foot">${i.save > 0 ? `<span class="save-chip">Save about ${inr(i.save)}/month</span>` : '<span></span>'}
      ${i.action ? `<button class="link" data-act="${i.action.cat ? 'filter-cat' : 'go'}" data-cat="${esc(i.action.cat || '')}" data-view="${esc(i.action.view || '')}">${esc(i.action.label)} →</button>` : ''}</div>
    </article>`;
  }

  function viewAdd() {
    let h = `<section class="card">
      <h2>Paste bank SMS</h2>
      <p class="sub">Copy one or many debit and credit alerts from Messages and paste them below. OTPs, offers, reminders and payment requests are skipped automatically, and duplicates are ignored.</p>
      <button class="btn primary block" data-act="paste-clip">📋 Paste from clipboard</button>
      <textarea id="paste" rows="6" placeholder="Sent Rs.450.00 From HDFC Bank A/C *1234 To SWIGGY On 27/11/26 Ref 433212345678" autocomplete="off" autocorrect="off" spellcheck="false">${esc(ui.pasteText || '')}</textarea>
      <div class="btn-row">
        <button class="btn" data-act="read">Read messages</button>
        <label class="btn ghost">Import .txt file<input type="file" id="txtfile" accept=".txt,text/plain" hidden></label>
      </div>
    </section>`;
    if (ui.preview) h += previewHtml();
    const t = E.iso(today());
    h += `<section class="card"><h2>Add by hand</h2><p class="sub">For cash, or anything that did not come by SMS.</p>
      <form id="manual" class="form" autocomplete="off">
        <div class="seg-ctl" role="tablist">
          <button type="button" class="${ui.addDir === 'out' ? 'on' : ''}" data-act="add-dir" data-dir="out">Spent</button>
          <button type="button" class="${ui.addDir === 'in' ? 'on' : ''}" data-act="add-dir" data-dir="in">Received</button>
        </div>
        <label>Amount (₹)<input name="amount" inputmode="decimal" placeholder="250" required></label>
        <label>What was it?<input name="merchant" placeholder="${ui.addDir === 'in' ? 'Freelance payment' : 'Chai and samosa'}" maxlength="40"></label>
        <label>Category<select name="category">${catOptions(ui.addDir, ui.addDir === 'in' ? 'income_other' : 'other')}</select></label>
        <label>Date<input name="date" type="date" value="${t}" max="${t}"></label>
        <button class="btn primary block" type="submit">Add</button>
      </form></section>`;
    h += `<section class="card help">
      <details><summary>How to copy bank SMS on iPhone</summary>
        <ol><li>Open <b>Messages</b> and find your bank's chat (for example AD-HDFCBK or JM-SBIUPI).</li>
        <li>Long-press a debit alert and tap <b>Copy</b>.</li>
        <li>Come back here and tap <b>Paste from clipboard</b>. Repeat for more, or collect them in a note first (below).</li></ol></details>
      <details${state.meta.lastImport ? '' : ' open'}><summary>Collect bank SMS automatically (one-time setup)</summary>
        <p>Your iPhone saves every bank alert into one file by itself. Once a week you tap <b>Import</b> on the Home screen. That's it.</p>
        <ol><li>Open <b>Shortcuts</b> → <b>Automation</b> → <b>+</b> → <b>Message</b>.</li>
        <li><b>Message Contains:</b> <code>debited</code> → choose <b>Run Immediately</b> → <b>Next</b>.</li>
        <li><b>New Blank Automation</b> → add <b>Append to Text File</b>. Tap <i>Text</i> → <b>Shortcut Input</b>, then tap it again → <b>Content</b>. File path: <code>Bank SMS.txt</code>. Tap <b>Done</b>.</li>
        <li>Long-press the automation → <b>Duplicate</b>, and change the word to <code>credited</code>. Duplicate again for <code>Sent Rs</code>. (Use a credit card? One more for <code>spent</code>.)</li></ol>
        <p class="muted">Never clear the file. Bachat skips OTPs, offers and anything you already imported, so re-importing the same file is safe.</p></details>
      <details><summary>Is my data safe?</summary>
        <p>Yes. Bachat has no server. Your messages are read on this phone and stored only in this app's storage. Nothing is uploaded anywhere. Use Settings → Export backup now and then, so you can restore if you change phones.</p></details>
    </section>`;
    return h;
  }

  function previewHtml() {
    const p = ui.preview;
    const fresh = p.txns.filter(t => !t.dup);
    const inc = p.txns.filter(t => t.include);
    const out = inc.filter(t => t.dir === 'out').reduce((s, t) => s + t.amount, 0);
    const got = inc.filter(t => t.dir === 'in').reduce((s, t) => s + t.amount, 0);
    let h = `<section class="card" id="preview"><div class="card-head"><h2>Found ${fresh.length} new transaction${fresh.length === 1 ? '' : 's'}</h2></div>
      <p class="sub">${[out ? inr(out) + ' spent' : '', got ? inr(got) + ' received' : '', p.txns.length - fresh.length ? (p.txns.length - fresh.length) + ' already added' : '', p.skipped.length ? p.skipped.length + ' skipped' : ''].filter(Boolean).join(' · ') || 'Nothing new found.'}</p>`;
    if (p.txns.length) {
      h += `<ul class="pv-list">${p.txns.map((t, i) => `<li class="pv ${t.dup ? 'pv-dup' : ''}">
        <label class="pv-check"><input type="checkbox" data-pv="${i}" ${t.include ? 'checked' : ''} aria-label="Include ${esc(t.merchant)}"></label>
        <div class="pv-main"><div class="pv-top"><span class="pv-name">${esc(t.merchant)}</span><span class="txn-amt ${t.dir === 'in' ? 'amt-in' : ''}">${t.dir === 'in' ? '+' : '−'}${inr(t.amount)}</span></div>
          <div class="pv-meta">${esc(fmtDay(t.date, true))}${t.dateGuessed ? ' (no date in SMS)' : ''}${t.mode ? ' · ' + esc(t.mode) : ''}${t.dup ? ' · already added' : ''}</div>
          <select data-pvcat="${i}" aria-label="Category for ${esc(t.merchant)}">${catOptions(t.dir, t.category)}</select></div></li>`).join('')}</ul>
        <button class="btn primary block" data-act="commit" ${inc.length ? '' : 'disabled'}>Add ${inc.length} transaction${inc.length === 1 ? '' : 's'}</button>`;
    }
    if (p.skipped.length) {
      h += `<details class="more"><summary>${p.skipped.length} message${p.skipped.length === 1 ? '' : 's'} skipped</summary><ul class="skipped">${p.skipped.map(s => `<li><b>${esc(s.reason)}</b><span>${esc(s.raw.slice(0, 120))}${s.raw.length > 120 ? '…' : ''}</span></li>`).join('')}</ul></details>`;
    }
    h += `<button class="btn ghost block" data-act="cancel-preview">Cancel</button></section>`;
    return h;
  }

  function viewActivity() {
    const r = periodRange(ui.period);
    const q = ui.search.trim().toLowerCase();
    const list = state.txns.filter(t => t.date >= r.from && t.date <= r.to &&
      (!ui.filterCat || t.category === ui.filterCat) &&
      (!q || (t.merchant + ' ' + cat(t.category).name + ' ' + (t.note || '')).toLowerCase().includes(q)));
    const spent = list.filter(t => E.kindOf(t) === 'spend').reduce((s, t) => s + t.amount, 0);
    const got = list.filter(t => E.kindOf(t) === 'income').reduce((s, t) => s + t.amount, 0);
    const used = Array.from(new Set(state.txns.map(t => t.category)));
    let h = `<div class="filters">
      <input type="search" id="search" placeholder="Search merchant or note" value="${esc(ui.search)}" aria-label="Search">
      <div class="filter-row">
        <select id="period" aria-label="Period">${[['cycle', 'This cycle'], ['last', 'Last cycle'], ['90', 'Last 90 days'], ['all', 'All time']].map(([v, l]) => `<option value="${v}"${ui.period === v ? ' selected' : ''}>${l}</option>`).join('')}</select>
        <select id="catfilter" aria-label="Category"><option value="">All categories</option>${used.map(id => `<option value="${id}"${ui.filterCat === id ? ' selected' : ''}>${cat(id).icon} ${esc(cat(id).name)}</option>`).join('')}</select>
      </div></div>
      <p class="summary-line">${list.length} transaction${list.length === 1 ? '' : 's'} · spent <b>${inr(spent)}</b>${got ? ` · received <b>${inr(got)}</b>` : ''}</p>`;
    if (!list.length) return h + `<div class="card empty"><p>No transactions here yet.</p><button class="btn primary" data-act="go" data-view="add">Add some</button></div>`;
    const byDay = {};
    for (const t of list) (byDay[t.date] = byDay[t.date] || []).push(t);
    h += Object.keys(byDay).sort().reverse().map(day => {
      const ts = byDay[day];
      const tot = ts.filter(t => E.kindOf(t) === 'spend').reduce((s, t) => s + t.amount, 0);
      return `<section class="day"><h3><span>${esc(fmtDay(day, true))}</span><span class="muted">${tot ? inr(tot) : ''}</span></h3><ul class="txns card">${ts.map(txnRow).join('')}</ul></section>`;
    }).join('');
    return h;
  }

  function viewInsights() {
    if (!state.txns.length) return `<div class="card empty"><p>Add a few days of bank SMS and Bachat will show you exactly where you can save.</p><button class="btn primary" data-act="go" data-view="add">Paste bank SMS</button></div>`;
    const d = E.dashboard(state, today());
    const ins = E.insights(state, today(), d);
    const total = ins.reduce((s, i) => s + (i.save || 0), 0);
    let h = `<section class="card hero"><div class="eyebrow">You could save about</div>
      <div class="hero-num">${inr(total)}<span class="hero-unit">/month</span></div>
      <div class="sub">${total ? `That is ${inr(total * 12)} a year from the ideas below. Pick one or two and start this week.` : 'No big leaks found yet. Add more of your SMS for a sharper picture.'}</div></section>`;
    h += ins.length ? ins.map(insightCard).join('') : statusBox('good', 'Nothing worrying found in your recent spending. Keep it up.');

    const ch = E.challenges(state, today(), d);
    if (ch.length) h += `<section class="card"><h2>Challenges</h2><p class="sub">Tracked automatically from your payments.</p><ul class="challenges">${ch.map(c => `
      <li><span class="ch-icon" aria-hidden="true">${c.icon}</span><div class="ch-main"><div class="ch-top"><b>${esc(c.title)}</b><span class="muted">${c.progress}/${c.target}</span></div>
      ${Ch.meter(c.progress / c.target, c.progress >= c.target ? 'good' : 'ok', c.title)}<span class="muted small">${esc(c.note)}</span></div></li>`).join('')}</ul></section>`;

    h += `<section class="card"><div class="card-head"><h2>Monthly limits</h2><button class="link" data-act="limits">${d.limits.length ? 'Edit' : 'Set limits'}</button></div>`;
    if (d.limits.length) {
      h += `<ul class="limits">${d.limits.map(l => {
        const sev = l.ratio >= 1 ? 'critical' : l.ratio >= 0.8 ? 'warning' : 'ok';
        return `<li><div class="ch-top"><span>${cat(l.id).icon} ${esc(cat(l.id).name)}</span><span class="${sev !== 'ok' ? 'strong' : 'muted'}">${inr(l.spent)} of ${inr(l.limit)}</span></div>${Ch.meter(l.ratio, sev, cat(l.id).name)}
        ${sev === 'critical' ? `<span class="small limit-note"><span aria-hidden="true">!</span> Over by ${inr(l.spent - l.limit)}</span>` : sev === 'warning' ? `<span class="small limit-note">${inr(l.limit - l.spent)} left, ${d.daysLeft} days to go</span>` : ''}</li>`;
      }).join('')}</ul>`;
    } else h += `<p class="sub">Give your problem categories (delivery, shopping, cafés) a monthly cap. Bachat suggests numbers from your own spending.</p>`;
    h += `</section>`;

    const rec = E.recurring(state.txns, today());
    if (rec.length) {
      const subsTotal = rec.filter(r => r.type === 'subscription').reduce((s, r) => s + r.amount, 0);
      h += `<section class="card"><h2>Repeating payments</h2><p class="sub">${subsTotal ? `Subscriptions cost you ${inr(subsTotal * 12)} a year. ` : ''}Cancel anything you do not use every week.</p>
        <ul class="txns">${rec.map(r => `<li><div class="txn static"><span class="txn-icon" aria-hidden="true">${cat(r.category).icon}</span>
        <span class="txn-main"><span class="txn-name">${esc(r.merchant)}</span><span class="txn-meta">${r.type === 'subscription' ? 'Subscription' : r.type === 'fixed' ? 'Fixed monthly' : 'Repeats monthly'} · last ${esc(fmtDay(r.lastDate))}</span></span>
        <span class="txn-amt">${inr(r.amount)}<span class="muted small block">${inr(r.amount * 12)}/yr</span></span></div></li>`).join('')}</ul></section>`;
    }
    return h;
  }

  function viewLearn() {
    const tabs = [['methods', 'Methods'], ['save', 'Cut costs'], ['earn', 'Earn more']];
    let h = `<div class="seg-ctl wide" role="tablist">${tabs.map(([id, l]) => `<button role="tab" aria-selected="${ui.learnTab === id}" class="${ui.learnTab === id ? 'on' : ''}" data-act="learn-tab" data-tab="${id}">${l}</button>`).join('')}</div>`;
    if (ui.learnTab === 'methods') {
      h += `<p class="sub pad">Simple systems that make saving automatic. Start with "Pay yourself first".</p>`;
      h += K.METHODS.map(m => guideCard(m.icon, m.title, m.summary, m.steps)).join('');
    } else if (ui.learnTab === 'save') {
      const top = topCats();
      const order = K.SAVE.slice().sort((a, b) => (top[b.cat] || 0) - (top[a.cat] || 0));
      h += `<p class="sub pad">Sorted by where you spend the most.</p>`;
      h += order.map(s => guideCard(s.icon, s.title, top[s.cat] ? `You spent ${inr(top[s.cat])} on this in the last 30 days.` : '', s.tips, !!top[s.cat] && s === order[0])).join('');
    } else {
      h += `<p class="sub pad">Saving has a limit. Earning more does not. Ideas for salaried people in India.</p>`;
      h += K.EARN.map(m => guideCard(m.icon, m.title, m.summary, m.steps)).join('');
      h += `<p class="disclaimer">General information to help you learn. Not personal financial or investment advice.</p>`;
    }
    return h;
  }
  function topCats() {
    const t = today();
    const s = E.summarize(state.txns, E.iso(E.addDays(t, -29)), E.iso(t));
    const o = {};
    for (const id in s.byCat) o[id] = s.byCat[id].total;
    const skip = ['people', 'transport', 'groceries', 'food', 'bills', 'subs', 'rent', 'emi', 'cash'];
    o.small = s.list.filter(x => x.dir === 'out' && x.amount < 200 && E.kindOf(x) === 'spend' && !skip.includes(x.category)).reduce((a, x) => a + x.amount, 0);
    return o;
  }
  function guideCard(icon, title, summary, steps, open) {
    return `<details class="card guide"${open ? ' open' : ''}><summary><span class="guide-icon" aria-hidden="true">${icon}</span><span><b>${esc(title)}</b>${summary ? `<span class="muted block">${esc(summary)}</span>` : ''}</span></summary>
      <ul class="guide-steps">${steps.map(s => `<li>${esc(s)}</li>`).join('')}</ul></details>`;
  }

  const VIEWS = { home: viewHome, add: viewAdd, activity: viewActivity, insights: viewInsights, learn: viewLearn };

  function render(scrollTop) {
    if (!VIEWS[ui.view]) ui.view = 'home';
    sessionStorage.setItem('bachat.view', ui.view);
    $('#title').textContent = TITLES[ui.view];
    $$('.tab').forEach(b => b.setAttribute('aria-current', b.dataset.view === ui.view ? 'page' : 'false'));
    $('#main').innerHTML = VIEWS[ui.view]();
    if (scrollTop) window.scrollTo(0, 0);
    after();
  }

  function after() {
    if (ui.view === 'home' && $('#daily-chart')) {
      const d = E.dashboard(state, today());
      const days = [];
      for (let x = d.cycle.start; x <= d.cycle.end; x = E.addDays(x, 1)) {
        const k = E.iso(x);
        days.push({ iso: k, value: d.cur.varByDay[k] || 0, count: d.cur.varCntByDay[k] || 0, future: k > d.todayISO });
      }
      Ch.dailyColumns($('#daily-chart'), days, { ref: d.everydayPerDay, todayISO: d.todayISO, label: 'Everyday spending per day this cycle' });
      Ch.fitSegLabels($('#main'));
    }
    if (ui.view === 'add') {
      const file = $('#txtfile');
      if (file) file.addEventListener('change', async () => {
        const f = file.files[0];
        if (!f) return;
        const text = await f.text();
        $('#paste').value = text;
        readMessages(text, false);
      });
      const ta = $('#paste');
      if (ta) ta.addEventListener('input', () => { ui.pasteText = ta.value; });
      const form = $('#manual');
      if (form) form.addEventListener('submit', e => { e.preventDefault(); addManual(new FormData(form)); });
      $$('[data-pv]').forEach(cb => cb.addEventListener('change', () => { ui.preview.txns[+cb.dataset.pv].include = cb.checked; render(); keepPreviewInView(); }));
      $$('[data-pvcat]').forEach(sel => sel.addEventListener('change', () => { ui.preview.txns[+sel.dataset.pvcat].category = sel.value; ui.preview.txns[+sel.dataset.pvcat].changed = true; }));
    }
    if (ui.view === 'activity') {
      const s = $('#search');
      s.addEventListener('input', () => { ui.search = s.value; const pos = s.selectionStart; render(); const n = $('#search'); n.focus(); n.setSelectionRange(pos, pos); });
      $('#period').addEventListener('change', e => { ui.period = e.target.value; render(); });
      $('#catfilter').addEventListener('change', e => { ui.filterCat = e.target.value; render(); });
    }
  }
  function keepPreviewInView() { const p = $('#preview'); if (p) p.scrollIntoView({ block: 'start' }); }

  // ---------- actions ----------
  function readMessages(text, isSample) {
    if (!text || !text.trim()) { toast('Paste some bank SMS first'); return; }
    const res = P.parseText(text, { today: today(), rules: state.rules, income: +state.settings.income || 0 });
    const have = new Set(state.txns.map(t => t.id));
    const looseKey = t => t.date + '|' + t.amount + '|' + t.dir + '|' + t.merchantKey;
    const haveLoose = new Set(state.txns.map(looseKey));
    res.txns.forEach(t => { if (state.aliases[t.merchantKey]) t.merchant = state.aliases[t.merchantKey]; });
    res.txns.forEach(t => { t.dup = have.has(t.id) || (!t.ref && haveLoose.has(looseKey(t))); t.include = !t.dup; });
    ui.preview = res;
    ui.previewSample = !!isSample;
    ui.view = 'add';
    render();
    setTimeout(keepPreviewInView, 30);
    if (!res.txns.length) toast(res.count ? 'No payments found in that text' : 'Nothing to read');
  }

  function commitPreview() {
    const p = ui.preview;
    if (!p) return;
    let n = 0;
    const have = new Set(state.txns.map(t => t.id));
    for (const t of p.txns) {
      if (!t.include || have.has(t.id)) continue;
      if (t.changed) state.rules[t.merchantKey + '|' + t.dir] = t.category;
      const clean = Object.assign({}, t, { createdAt: Date.now() + n });
      delete clean.include; delete clean.dup; delete clean.changed;
      if (ui.previewSample) clean.sample = true;
      state.txns.push(clean);
      have.add(t.id);
      n++;
    }
    save();
    state.meta.lastImport = Date.now();
    save();
    ui.preview = null; ui.pasteText = ''; ui.view = 'home';
    render(true);
    toast(`Added ${n} transaction${n === 1 ? '' : 's'}`);
  }

  function addManual(fd) {
    const amount = parseFloat(String(fd.get('amount')).replace(/[,₹\s]/g, ''));
    if (!(amount > 0)) { toast('Enter an amount'); return; }
    const dir = ui.addDir;
    const merchant = String(fd.get('merchant') || '').trim() || (dir === 'in' ? 'Money received' : 'Cash spend');
    const t = { id: 'm:' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), date: fd.get('date') || E.iso(today()), amount: Math.round(amount * 100) / 100, dir,
      merchant, merchantKey: C.merchantKeyOf(merchant), category: fd.get('category'), mode: 'Manual', createdAt: Date.now() };
    state.txns.push(t);
    save();
    render();
    toast(`Added ${inr(amount)} ${dir === 'in' ? 'received' : 'spent'}`);
  }

  function editTxn(id) {
    const t = state.txns.find(x => x.id === id);
    if (!t) return;
    const list = t.dir === 'in' ? C.INCOME_CATEGORIES : C.CATEGORIES;
    const same = state.txns.filter(x => x.merchantKey === t.merchantKey && x.dir === t.dir && x.id !== t.id).length;
    openSheet(`<div class="sheet-head"><h2>${t.dir === 'in' ? 'Money received' : 'Payment'}</h2><button class="icon-btn" data-act="close-sheet" aria-label="Close">✕</button></div>
      <form id="edit" class="form" autocomplete="off">
        <div class="edit-amt ${t.dir === 'in' ? 'amt-in' : ''}">${t.dir === 'in' ? '+' : '−'}${inr(t.amount)}</div>
        <label>Name<input name="merchant" value="${esc(t.merchant)}" maxlength="40"></label>
        <div class="two"><label>Amount (₹)<input name="amount" inputmode="decimal" value="${t.amount}"></label><label>Date<input name="date" type="date" value="${t.date}"></label></div>
        <fieldset class="catgrid"><legend>Category</legend>${list.map(c => `<label class="catopt"><input type="radio" name="category" value="${c.id}" ${c.id === t.category ? 'checked' : ''}><span>${c.icon}<small>${esc(c.name)}</small></span></label>`).join('')}</fieldset>
        ${t.merchantKey ? `<label class="check"><input type="checkbox" name="all" checked> Remember this name and category for "${esc(t.merchant)}"${same ? ` (and update ${same} other${same === 1 ? '' : 's'})` : ''}</label>` : ''}
        <label>Note<input name="note" value="${esc(t.note || '')}" maxlength="80" placeholder="Optional"></label>
        ${t.raw ? `<details class="raw"><summary>Original SMS</summary><p>${esc(t.raw)}</p></details>` : ''}
        <button class="btn primary block" type="submit">Save</button>
        <button class="btn danger block" type="button" data-act="delete-txn" data-id="${esc(t.id)}">Delete</button>
      </form>`, sheet => {
      $('#edit', sheet).addEventListener('submit', e => {
        e.preventDefault();
        const fd = new FormData(e.target);
        const newCat = fd.get('category') || t.category;
        const amt = parseFloat(String(fd.get('amount')).replace(/[,₹\s]/g, ''));
        const newName = String(fd.get('merchant') || '').trim() || t.merchant;
        if (newName !== t.merchant && fd.get('all') && t.merchantKey) {
          state.aliases[t.merchantKey] = newName;
          for (const x of state.txns) if (x.merchantKey === t.merchantKey) x.merchant = newName;
        }
        t.merchant = newName;
        if (amt > 0) t.amount = Math.round(amt * 100) / 100;
        if (fd.get('date')) t.date = fd.get('date');
        t.note = String(fd.get('note') || '').trim();
        let updated = 0;
        if (newCat !== t.category || fd.get('all')) {
          if (fd.get('all') && t.merchantKey) {
            state.rules[t.merchantKey + '|' + t.dir] = newCat;
            for (const x of state.txns) if (x.merchantKey === t.merchantKey && x.dir === t.dir && x.category !== newCat) { x.category = newCat; updated++; }
          }
        }
        if (t.category !== newCat) { t.category = newCat; updated = Math.max(updated, 1); }
        save(); closeSheet(); render();
        toast(updated > 1 ? `Updated ${updated} payments from ${t.merchant}` : 'Saved');
      });
    });
  }

  function deleteTxn(id) {
    if (!confirm('Delete this transaction? This cannot be undone.')) return;
    state.txns = state.txns.filter(t => t.id !== id);
    save(); closeSheet(); render(); toast('Deleted');
  }

  function openSettings(first) {
    const s = state.settings;
    const days = Array.from({ length: 31 }, (_, i) => i + 1);
    openSheet(`<div class="sheet-head"><h2>${first ? 'Set up Bachat' : 'Settings'}</h2><button class="icon-btn" data-act="close-sheet" aria-label="Close">✕</button></div>
      ${first ? '<p class="sub">Three quick numbers so Bachat can tell you what is safe to spend. You can change them any time.</p>' : ''}
      <form id="settings" class="form" autocomplete="off">
        <label>Monthly take-home salary (₹)<input name="income" inputmode="numeric" value="${s.income || ''}" placeholder="e.g. 55000"><span class="hint">What actually lands in your account, after tax and PF.</span></label>
        <label>Salary comes on<select name="payday">${days.map(d => `<option value="${d}"${+s.payday === d ? ' selected' : ''}>${d === 31 ? 'Last day of the month' : 'Day ' + d}</option>`).join('')}</select><span class="hint">Your budget runs from one payday to the next.</span></label>
        <label>Savings goal<select name="savingsPct">${[0, 5, 10, 15, 20, 25, 30, 35, 40, 50].map(p => `<option value="${p}"${+s.savingsPct === p ? ' selected' : ''}>${p}% of salary</option>`).join('')}</select><span class="hint" id="goal-hint"></span></label>
        <button class="btn primary block" type="submit">Save</button>
        ${first ? '<button class="btn ghost block" type="button" data-act="skip-setup">Skip for now</button>' : ''}
      </form>
      ${first ? '' : `<div class="settings-list">
        <button class="row-btn" data-act="limits">🎯 Monthly category limits <span>›</span></button>
        <button class="row-btn" data-act="export">⬇️ Export backup <span class="muted">${state.meta.lastBackup ? 'last ' + new Date(state.meta.lastBackup).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) : 'never'}</span></button>
        <label class="row-btn">⬆️ Restore from backup<input type="file" id="restore" accept=".json,application/json" hidden><span>›</span></label>
        ${state.txns.some(t => t.sample) ? '<button class="row-btn" data-act="remove-sample">🧹 Remove sample data <span>›</span></button>' : ''}
        <button class="row-btn danger" data-act="wipe">🗑️ Delete all data <span>›</span></button>
      </div>
      <p class="privacy">🔒 ${state.txns.length} transactions stored only on this device. Bachat has no server and never uploads your data.</p>`}
    `, sheet => {
      const form = $('#settings', sheet);
      const hint = () => {
        const inc = parseFloat(String(form.income.value).replace(/[,₹\s]/g, '')) || 0;
        $('#goal-hint', sheet).textContent = inc ? `${inr(inc * form.savingsPct.value / 100)} a month. Spending budget: ${inr(inc * (1 - form.savingsPct.value / 100))}.` : 'Start with 10–20%. Even 5% is better than nothing.';
      };
      form.addEventListener('input', hint); hint();
      form.addEventListener('submit', e => {
        e.preventDefault();
        s.income = Math.max(0, parseFloat(String(form.income.value).replace(/[,₹\s]/g, '')) || 0);
        s.payday = +form.payday.value;
        s.savingsPct = +form.savingsPct.value;
        s.setupDone = true;
        save(); closeSheet(); render(); toast('Saved');
      });
      const r = $('#restore', sheet);
      if (r) r.addEventListener('change', () => restore(r.files[0]));
    });
  }

  function openLimits() {
    const sug = E.suggestLimits(state, today());
    const b = state.settings.budgets || {};
    const cats = C.CATEGORIES.filter(c => c.kind === 'spend' && c.id !== 'other').sort((x, y) => (sug[y.id] || 0) - (sug[x.id] || 0));
    openSheet(`<div class="sheet-head"><h2>Monthly limits</h2><button class="icon-btn" data-act="close-sheet" aria-label="Close">✕</button></div>
      <p class="sub">Set a cap for categories you want to cut. Grey numbers are suggestions: 20% below what you spend now on wants, and your usual amount on needs.</p>
      <button class="btn block" type="button" data-act="use-suggestions">Use suggestions for wants</button>
      <form id="limits" class="form limits-form">${cats.map(c => `<label class="limit-row"><span>${c.icon} ${esc(c.name)}</span><input name="${c.id}" inputmode="numeric" value="${b[c.id] || ''}" placeholder="${sug[c.id] ? sug[c.id] : '—'}" data-sug="${sug[c.id] || ''}" data-want="${c.group === 'want'}"></label>`).join('')}
      <button class="btn primary block" type="submit">Save limits</button></form>`, sheet => {
      $('#limits', sheet).addEventListener('submit', e => {
        e.preventDefault();
        const nb = {};
        $$('input', e.target).forEach(i => { const v = parseFloat(i.value.replace(/[,₹\s]/g, '')); if (v > 0) nb[i.name] = Math.round(v); });
        state.settings.budgets = nb;
        save(); closeSheet(); render(); toast('Limits saved');
      });
    });
  }

  async function exportBackup() {
    const data = JSON.stringify(state, null, 1);
    const name = `bachat-backup-${E.iso(today())}.json`;
    const file = typeof File !== 'undefined' ? new File([data], name, { type: 'application/json' }) : null;
    try {
      if (file && navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title: 'Bachat backup' });
      } else {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(new Blob([data], { type: 'application/json' }));
        a.download = name;
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      }
      state.meta.lastBackup = Date.now(); save();
      toast('Backup ready. Save it to Files or iCloud Drive.');
    } catch (e) { if (e && e.name !== 'AbortError') toast('Could not export backup'); }
  }

  async function restore(f) {
    if (!f) return;
    try {
      const s = JSON.parse(await f.text());
      if (!s || s.v !== 1 || !Array.isArray(s.txns)) throw new Error('bad');
      if (!confirm(`Replace what is on this phone with the backup (${s.txns.length} transactions)?`)) return;
      const d = defaults();
      state = Object.assign(d, s, { settings: Object.assign(d.settings, s.settings || {}), meta: Object.assign(d.meta, s.meta || {}) });
      save(); closeSheet(); render(true); toast('Backup restored');
    } catch (e) { toast('That file is not a Bachat backup'); }
  }

  // ---------- sample data (dates spread over recent days) ----------
  function buildSample() {
    const t = today();
    const cyc = E.cycleFor(t, +state.settings.payday || 1);
    const salary = +state.settings.income || 60000;
    let seed = 11;
    const rnd = (a, b) => { seed = (seed * 9301 + 49297) % 233280; return Math.round(a + (seed / 233280) * (b - a)); };
    const ref = () => '4' + rnd(10000, 99999) + '' + rnd(100000, 999999);
    const p2 = n => String(n).padStart(2, '0');
    const dmy = d => `${p2(d.getDate())}/${p2(d.getMonth() + 1)}/${String(d.getFullYear()).slice(2)}`;
    const dMy = d => `${p2(d.getDate())}-${d.toLocaleString('en', { month: 'short' })}-${String(d.getFullYear()).slice(2)}`;
    const dsh = d => `${p2(d.getDate())}-${p2(d.getMonth() + 1)}-${String(d.getFullYear()).slice(2)}`;
    const hdfc = (amt, to, d) => `Sent Rs.${amt}.00\nFrom HDFC Bank A/C *4821\nTo ${to}\nOn ${dmy(d)}\nRef ${ref()}\nNot You?\nCall 18002586161/SMS BLOCK UPI to 7308080808`;
    const icic = (amt, at, d) => `INR ${amt.toLocaleString('en-IN')}.00 spent using ICICI Bank Card XX9034 on ${dMy(d)} on ${at}. Avl Limit: INR 61,200.00. If not you, call 1800 2662/SMS BLOCK 9034 to 9215676766`;
    const axis = (amt, to, d) => `INR ${amt}.00 debited A/c no. XX4821 ${dsh(d)}, 13:${rnd(10, 59)}:${rnd(10, 59)} UPI/P2M/${ref()}/${to} Not you? SMS BLOCKUPI Cust ID to 919951860002 Axis Bank`;
    const sbi = (amt, to, d) => `Dear UPI user A/C X4821 debited by ${amt}.0 on date ${p2(d.getDate())}${d.toLocaleString('en', { month: 'short' })}${String(d.getFullYear()).slice(2)} trf to ${to} Refno ${ref()}. If not u? call 1800111109. -SBI`;
    const sinceSalary = E.daysBetween(cyc.start, t);
    const span = Math.max(14, Math.min(30, sinceSalary));
    const msgs = [];
    const day = n => E.addDays(t, -n);
    const sal = sinceSalary <= span ? cyc.start : E.addDays(t, -span);
    const sd = E.daysBetween(sal, t);
    msgs.push(`Your A/c XX4821 is credited with INR ${salary.toLocaleString('en-IN')}.00 on ${dsh(sal)} by NEFT-CITI0000002-ACME TECHNOLOGIES PVT LTD-SALARY. Avl Bal INR ${(salary + 3120).toLocaleString('en-IN')}.00`);
    msgs.push(hdfc(Math.round(salary * 0.25 / 500) * 500, 'NOBROKER RENT PAY', day(Math.max(0, sd - 1))));
    msgs.push(`Rs 5000.00 debited from a/c **4821 on ${dsh(day(Math.max(0, sd - 3)))} towards NACH ICCL MUTUAL FUND SIP. Avl bal Rs 31,880.00`);
    msgs.push(icic(649, 'NETFLIX COM', day(Math.max(0, sd - 2))));
    msgs.push(sbi(119, 'SPOTIFY INDIA', day(Math.max(0, sd - 5))));
    msgs.push(hdfc(399, 'AIRTEL PREPAID', day(Math.max(0, sd - 6))));
    msgs.push(hdfc(1340, 'BESCOM ELECTRICITY', day(Math.max(0, sd - 7))));
    msgs.push(icic(2499, 'MYNTRA DESIGNS', day(Math.max(0, sd - 2))));
    msgs.push(icic(1299, 'AMAZON PAY INDIA', day(Math.max(0, sd - 9))));
    msgs.push(`Rs.2000 withdrawn from HDFC Bank A/c XX4821 at ATM NEAR MG ROAD on ${dsh(day(Math.max(0, sd - 4)))}. Avl bal: Rs.30,000`);
    msgs.push(`Debit INR 500.00 A/c no. XX4821 ${dsh(day(3))} 10:02:11 UPI/P2A/${ref()}/PRIYA SINGH SMS BLOCKUPI Cust ID to 919951860002 Axis Bank`);
    msgs.push(`Dear Customer, Acct XX821 is credited with Rs 899.00 on ${dMy(day(2))} from AMAZON REFUNDS. Refund for order. UPI:${ref()}-ICICI Bank.`);
    msgs.push(`123456 is the OTP for txn of INR 450.00 at SWIGGY on card XX9034. Valid for 3 mins. Do not share.`);
    msgs.push(`Get a pre-approved personal loan up to Rs 5,00,000 credited instantly! Apply now. T&C`);
    for (let n = 0; n <= Math.min(sd, span); n++) {
      const d = day(n);
      const wk = d.getDay() === 0 || d.getDay() === 6;
      if (rnd(0, 10) < (wk ? 7 : 4)) msgs.push((rnd(0, 1) ? hdfc : axis)(rnd(260, 560), rnd(0, 1) ? 'SWIGGY' : 'ZOMATO LTD', d));
      if (!wk && rnd(0, 10) < 6) msgs.push((rnd(0, 1) ? hdfc : sbi)(rnd(90, 280), rnd(0, 2) ? 'UBER INDIA SYSTEMS' : 'RAPIDO', d));
      if (rnd(0, 10) < 6) msgs.push(hdfc(rnd(15, 40), 'paytmqr2810050' + [101, 233, 457][rnd(0, 2)] + '@paytm', d));
      if (rnd(0, 10) < 3) msgs.push(hdfc(rnd(140, 420), rnd(0, 1) ? 'BLINKIT' : 'ZEPTO MARKETPLACE', d));
      if (rnd(0, 10) < 2) msgs.push(icic(rnd(220, 480), rnd(0, 1) ? 'STARBUCKS' : 'CHAAYOS', d));
      if (wk && rnd(0, 10) < 3) msgs.push(icic(rnd(450, 900), 'PVR INOX', d));
    }
    return msgs.join('\n\n');
  }

  // ---------- sheets ----------
  function openSheet(html, mount) {
    const root = $('#sheet-root');
    root.innerHTML = `<div class="sheet-backdrop" data-act="close-sheet"></div><div class="sheet" role="dialog" aria-modal="true">${html}</div>`;
    root.hidden = false;
    document.body.classList.add('sheet-open');
    if (mount) mount($('.sheet', root));
  }
  function closeSheet() {
    const root = $('#sheet-root');
    root.hidden = true; root.innerHTML = '';
    document.body.classList.remove('sheet-open');
  }

  // ---------- events ----------
  const ACTIONS = {
    go: el => { ui.view = el.dataset.view; if (ui.view !== 'activity') ui.filterCat = ''; render(true); },
    settings: () => openSettings(false),
    'close-sheet': closeSheet,
    'skip-setup': () => { state.settings.setupDone = true; save(); closeSheet(); render(); },
    'filter-cat': el => { ui.filterCat = el.dataset.cat || ''; ui.period = 'cycle'; ui.search = ''; ui.view = 'activity'; closeSheet(); render(true); },
    'paste-clip': async () => {
      try {
        const text = await navigator.clipboard.readText();
        if (!text.trim()) { toast('Clipboard is empty. Copy an SMS first.'); return; }
        const ta = $('#paste');
        ta.value = (ta.value.trim() ? ta.value.trim() + '\n\n' : '') + text.trim();
        ui.pasteText = ta.value;
        readMessages(ta.value, false);
      } catch (e) {
        const ta = $('#paste'); ta.focus();
        toast('Long-press the box and tap Paste');
      }
    },
    read: () => readMessages($('#paste').value, false),
    sample: () => { const s = buildSample(); ui.pasteText = s; ui.view = 'add'; readMessages(s, true); },
    commit: commitPreview,
    'cancel-preview': () => { ui.preview = null; render(); },
    'add-dir': el => { ui.addDir = el.dataset.dir; render(); },
    'edit-txn': el => editTxn(el.dataset.id),
    'delete-txn': el => deleteTxn(el.dataset.id),
    'learn-tab': el => { ui.learnTab = el.dataset.tab; render(true); },
    limits: () => { closeSheet(); openLimits(); },
    'use-suggestions': () => { $$('#limits input').forEach(i => { if (i.dataset.sug && i.dataset.want === 'true' && !i.value) i.value = i.dataset.sug; }); toast('Suggestions filled in. Adjust and save.'); },
    export: exportBackup,
    'remove-sample': () => {
      const n = state.txns.filter(t => t.sample).length;
      if (!confirm(`Remove ${n} sample transactions?`)) return;
      state.txns = state.txns.filter(t => !t.sample);
      save(); closeSheet(); render(true); toast('Sample data removed');
    },
    wipe: () => {
      if (!confirm('Delete ALL your transactions and settings from this phone? This cannot be undone. Export a backup first if you might need it.')) return;
      state = defaults(); state.settings.setupDone = true; save(); closeSheet(); ui.preview = null; ui.view = 'home'; render(true); toast('All data deleted');
    },
  };
  document.addEventListener('click', e => {
    const el = e.target.closest('[data-act]');
    if (!el) return;
    const fn = ACTIONS[el.dataset.act];
    if (fn) { e.preventDefault(); fn(el); }
  });
  $$('.tab').forEach(b => b.addEventListener('click', () => { ui.view = b.dataset.view; if (ui.view !== 'activity') ui.filterCat = ''; render(true); }));
  $('#gear').addEventListener('click', () => openSettings(false));
  const gi = $('#global-import');
  ACTIONS['import-file'] = () => { gi.value = ''; gi.click(); };
  gi.addEventListener('change', async () => {
    const f = gi.files[0];
    if (!f) return;
    const text = await f.text();
    ui.pasteText = '';
    readMessages(text, false);
    const fresh = ui.preview ? ui.preview.txns.filter(t => !t.dup).length : 0;
    if (ui.preview && ui.preview.txns.length && !fresh) toast('No new payments since your last import');
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closeSheet(); });

  // re-render charts on rotate / resize
  let rt;
  window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { if (ui.view === 'home') after(); }, 200); });
  // refresh "today" when the app comes back after midnight
  let lastDay = E.iso(today());
  document.addEventListener('visibilitychange', () => { if (!document.hidden && E.iso(today()) !== lastDay) { lastDay = E.iso(today()); render(); } });

  render();
  if (!state.settings.setupDone && !state.txns.length) setTimeout(() => openSettings(true), 300);

  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
  window.__bachat = { get state() { return state; }, render };
})();
