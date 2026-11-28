/* Bachat — salary-cycle maths, forecast, insights, subscriptions and challenges */
(function (root) {
  'use strict';
  const Cat = root.BachatCategories || (typeof require !== 'undefined' ? require('./categories.js') : null);

  // ---------- dates & money ----------
  const pad = n => String(n).padStart(2, '0');
  const iso = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const parseISO = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
  const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
  const dayNum = d => Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000);
  const daysBetween = (a, b) => dayNum(b) - dayNum(a);
  const startOfDay = d => new Date(d.getFullYear(), d.getMonth(), d.getDate());

  const nf = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 });
  function inr(n) { const r = Math.round(n || 0); return (r < 0 ? '−' : '') + '₹' + nf.format(Math.abs(r)); }
  function inrCompact(n) {
    const a = Math.abs(n || 0), sign = n < 0 ? '−' : '';
    const trim = x => x.replace(/\.0$/, '');
    if (a < 1000) return sign + '₹' + Math.round(a);
    if (a < 100000) return sign + '₹' + trim((a / 1000).toFixed(a < 10000 ? 1 : 0)) + 'K';
    if (a < 10000000) return sign + '₹' + trim((a / 100000).toFixed(a < 1000000 ? 1 : 0)) + 'L';
    return sign + '₹' + trim((a / 10000000).toFixed(1)) + 'Cr';
  }
  const pct = x => Math.round(x * 100) + '%';

  // ---------- salary cycle ----------
  function paydayIn(y, m, payday) {
    const dim = new Date(y, m + 1, 0).getDate();
    return new Date(y, m, Math.min(payday, dim));
  }
  function cycleFor(date, payday) {
    payday = Math.min(31, Math.max(1, +payday || 1));
    const d = startOfDay(date);
    let start = paydayIn(d.getFullYear(), d.getMonth(), payday);
    if (d < start) start = paydayIn(d.getFullYear(), d.getMonth() - 1, payday);
    const next = paydayIn(start.getFullYear(), start.getMonth() + 1, payday);
    return { start, end: addDays(next, -1), next, days: daysBetween(start, next) };
  }

  // ---------- classification ----------
  function kindOf(t) {
    const c = Cat.BY_ID[t.category];
    if (t.dir === 'in') return c && c.kind === 'transfer' ? 'transfer' : 'income';
    if (!c || c.kind === 'income') return 'spend';
    return c.kind; // spend | save | transfer
  }
  const isFixed = t => !!(Cat.BY_ID[t.category] || {}).fixed;

  function summarize(txns, fromISO, toISO) {
    const s = { spend: 0, save: 0, transfer: 0, income: 0, incomeSalary: 0, variable: 0, fixed: 0, count: 0, byCat: {}, byDay: {}, varByDay: {}, cntByDay: {}, varCntByDay: {}, list: [] };
    for (const t of txns) {
      if (t.date < fromISO || t.date > toISO) continue;
      const k = kindOf(t);
      s.list.push(t);
      if (k === 'income') { s.income += t.amount; if (t.category === 'salary') s.incomeSalary += t.amount; continue; }
      if (k === 'transfer') { s.transfer += t.amount; continue; }
      const b = s.byCat[t.category] || (s.byCat[t.category] = { total: 0, count: 0 });
      b.total += t.amount; b.count++;
      if (k === 'save') { s.save += t.amount; continue; }
      s.spend += t.amount; s.count++;
      s.byDay[t.date] = (s.byDay[t.date] || 0) + t.amount;
      s.cntByDay[t.date] = (s.cntByDay[t.date] || 0) + 1;
      if (isFixed(t)) s.fixed += t.amount;
      else { s.variable += t.amount; s.varByDay[t.date] = (s.varByDay[t.date] || 0) + t.amount; s.varCntByDay[t.date] = (s.varCntByDay[t.date] || 0) + 1; }
    }
    return s;
  }

  // ---------- dashboard numbers ----------
  function dashboard(state, today) {
    today = startOfDay(today || new Date());
    const st = state.settings || {};
    const txns = state.txns || [];
    const income = Math.max(0, +st.income || 0);
    const cyc = cycleFor(today, st.payday);
    const todayISO = iso(today), startISO = iso(cyc.start), endISO = iso(cyc.end);
    const cur = summarize(txns, startISO, todayISO);
    const prevCyc = cycleFor(addDays(cyc.start, -1), st.payday);
    const elapsed = daysBetween(cyc.start, today) + 1;
    const daysLeft = daysBetween(today, cyc.end) + 1; // including today
    const earliest = txns.reduce((m, t) => (t.date < m ? t.date : m), '9999');
    const hasFullPrev = earliest <= iso(addDays(prevCyc.start, 2));
    const prevSameDay = iso(addDays(prevCyc.start, Math.min(elapsed, prevCyc.days) - 1));
    const prevToDate = summarize(txns, iso(prevCyc.start), prevSameDay);
    const prevFull = summarize(txns, iso(prevCyc.start), iso(prevCyc.end));

    const goal = income * (Math.max(0, +st.savingsPct || 0) / 100);
    const spendBudget = Math.max(0, income - goal);
    const extraIncome = Math.max(0, cur.income - cur.incomeSalary);
    const spentToday = cur.byDay[todayISO] || 0;
    const left = spendBudget + extraIncome - cur.spend;
    const allowanceToday = Math.max(0, (spendBudget + extraIncome - (cur.spend - spentToday)) / daysLeft);
    const safeToday = allowanceToday - spentToday;

    // fixed payments that came last cycle but haven't come yet this cycle (rent, EMI, bills…)
    let upcomingFixed = 0;
    const upcomingList = [];
    if (hasFullPrev) {
      for (const c of Cat.CATEGORIES) {
        if (!c.fixed) continue;
        const was = (prevFull.byCat[c.id] || {}).total || 0;
        const now = (cur.byCat[c.id] || {}).total || 0;
        if (was - now > 50) { upcomingFixed += was - now; upcomingList.push({ id: c.id, amount: was - now }); }
      }
    }
    const varAvg = cur.variable / elapsed;
    const projectedSpend = cur.spend + varAvg * (daysLeft - 1) + upcomingFixed;
    const moneyIn = income + extraIncome;
    const projectedLeft = moneyIn - projectedSpend - cur.save;
    let runOut = null;
    if (income > 0 && varAvg > 0) {
      const moneyNow = moneyIn - cur.spend - cur.save - upcomingFixed;
      const days = Math.floor(moneyNow / varAvg);
      const date = addDays(today, Math.max(0, days));
      if (date < cyc.end) runOut = { date, daysEarly: daysBetween(date, cyc.next) };
    }

    let status;
    if (!income) status = { sev: 'info', text: 'Add your monthly salary in Settings to see what is left and when money runs out.' };
    else if (cur.count === 0) status = { sev: 'info', text: 'No spending recorded this cycle yet. Paste your bank SMS to see your forecast.' };
    else if (runOut) status = { sev: 'critical', text: `At this pace your money runs out around ${fmtDate(runOut.date)}, ${runOut.daysEarly} day${runOut.daysEarly === 1 ? '' : 's'} before salary.` };
    else if (cur.save + Math.max(0, projectedLeft) < goal) status = { sev: 'warning', text: `On pace to finish with about ${inr(Math.max(0, projectedLeft))} left. That is ${inr(goal - cur.save - Math.max(0, projectedLeft))} short of your ${inr(goal)} savings goal.` };
    else status = { sev: 'good', text: `On track: about ${inr(projectedLeft)} left at payday, savings goal covered.` };

    const paceDelta = hasFullPrev && prevToDate.spend > 0 ? (cur.spend - prevToDate.spend) / prevToDate.spend : null;

    // 50/30/20 split of salary
    const groups = { need: 0, want: 0, other: 0 };
    for (const id in cur.byCat) {
      const c = Cat.BY_ID[id];
      if (!c || c.kind !== 'spend') continue;
      groups[c.group in groups ? c.group : 'other'] += cur.byCat[id].total;
    }

    // category limits
    const limits = [];
    const budgets = st.budgets || {};
    for (const id in budgets) {
      const lim = +budgets[id];
      if (!lim) continue;
      const spent = (cur.byCat[id] || {}).total || 0;
      limits.push({ id, limit: lim, spent, ratio: spent / lim });
    }
    limits.sort((a, b) => b.ratio - a.ratio);

    // everyday (non-fixed) budget per day, for the daily chart and streaks
    const fixedExpected = Math.max(cur.fixed + upcomingFixed, hasFullPrev ? prevFull.fixed : 0);
    const everydayPerDay = income ? Math.max(0, (spendBudget + extraIncome - fixedExpected) / cyc.days) : 0;

    return {
      fixedExpected, everydayPerDay,
      today, todayISO, cycle: cyc, startISO, endISO, elapsed, daysLeft, income, goal, spendBudget, extraIncome,
      cur, prevToDate, prevFull, hasFullPrev, spentToday, left, allowanceToday, safeToday,
      upcomingFixed, upcomingList, varAvg, projectedSpend, projectedLeft, runOut, status, paceDelta, groups, limits,
    };
  }

  function fmtDate(d, opts) {
    return d.toLocaleDateString('en-IN', opts || { day: 'numeric', month: 'short' });
  }

  // ---------- recurring payments / subscriptions ----------
  function recurring(txns, today) {
    const since = iso(addDays(today, -120));
    const groups = {};
    for (const t of txns) {
      if (t.dir !== 'out' || t.date < since) continue;
      const k = kindOf(t);
      if (k !== 'spend') continue;
      (groups[t.merchantKey || t.merchant] = groups[t.merchantKey || t.merchant] || []).push(t);
    }
    const out = [];
    for (const key in groups) {
      const list = groups[key].sort((a, b) => (a.date < b.date ? -1 : 1));
      const last = list[list.length - 1];
      const isSub = last.category === 'subs';
      let monthly = false;
      if (list.length >= 2) {
        const amts = list.map(t => t.amount);
        const similar = Math.max(...amts) <= Math.min(...amts) * 1.15;
        let gapOk = false;
        for (let i = 1; i < list.length; i++) {
          const g = daysBetween(parseISO(list[i - 1].date), parseISO(list[i].date));
          if (g >= 25 && g <= 35) gapOk = true;
        }
        monthly = similar && gapOk;
      }
      if (!isSub && !monthly) continue;
      if (['rent', 'emi', 'insurance', 'people'].includes(last.category) && !isSub) {
        out.push({ merchant: last.merchant, category: last.category, amount: last.amount, lastDate: last.date, count: list.length, type: 'fixed' });
        continue;
      }
      out.push({ merchant: last.merchant, category: last.category, amount: last.amount, lastDate: last.date, count: list.length, type: isSub ? 'subscription' : 'recurring' });
    }
    return out.sort((a, b) => b.amount - a.amount);
  }

  // ---------- insights ----------
  const SEV_ORDER = { critical: 0, warning: 1, info: 2, good: 3 };
  const RIDE = /uber|\bola\b|rapido|blu ?smart|namma ?yatri|\bcab\b|taxi|auto/i;
  const QUICK = /blinkit|zepto|instamart|bb ?now|swiggy ?mart|big ?basket/i;
  const BNPL = /lazypay|\bsimpl\b|slice|zestmoney|\bpostpe\b|amazon pay later|flipkart pay ?later|paylater/i;

  function insights(state, today, dash) {
    today = startOfDay(today || new Date());
    dash = dash || dashboard(state, today);
    const txns = state.txns || [];
    const out = [];
    if (!txns.length) return out;
    const from = addDays(today, -29);
    const earliest = txns.reduce((m, t) => (t.date < m ? t.date : m), '9999');
    const span = Math.max(7, Math.min(30, daysBetween(parseISO(earliest), today) + 1));
    const f = 30 / span;
    const w = summarize(txns, iso(from), iso(today));
    const income = dash.income || (w.incomeSalary * f) || 0;
    const share = x => (income ? x / income : 0);
    const mTot = id => ((w.byCat[id] || {}).total || 0) * f;
    const mCnt = id => ((w.byCat[id] || {}).count || 0) * f;
    const spendList = w.list.filter(t => kindOf(t) === 'spend');
    const add = o => out.push(Object.assign({ save: 0 }, o));
    const basis = span < 30 ? ` (projected from your last ${span} days)` : '';
    const round100 = x => Math.round(x / 100) * 100;

    const bet = mTot('betting');
    if (bet > 0) add({ id: 'betting', sev: 'critical', icon: '🎲', title: `${inr(bet)} a month on betting and fantasy apps`, save: bet,
      body: 'These apps are built so that most players lose money over time. Uninstall them, turn on the app\'s self-exclusion or deposit limit, and treat this as money you can save in full.' });

    const food = mTot('food'), foodN = Math.round(mCnt('food'));
    if (food >= 1500 || share(food) >= 0.06) {
      const avg = food / Math.max(1, foodN);
      const save = round100((foodN / 2) * Math.max(0, avg - 100));
      add({ id: 'food', sev: share(food) >= 0.1 ? 'warning' : 'info', icon: '🛵', title: `Food delivery: ${inr(food)} a month`, save, action: { label: 'See orders', cat: 'food' },
        body: `About ${foodN} orders at roughly ${inr(avg)} each${basis}. Cooking or carrying lunch for half of them saves around ${inr(save)} a month. Set a limit of 2 orders a week and turn off the apps' notifications, since most orders start with a push alert.` });
    }

    const eat = mTot('eatout');
    if (eat >= 2000 || share(eat) >= 0.06) add({ id: 'eatout', sev: 'info', icon: '☕', title: `Cafés and eating out: ${inr(eat)} a month`, save: round100(eat * 0.25), action: { label: 'See visits', cat: 'eatout' },
      body: `Around ${Math.round(mCnt('eatout'))} visits${basis}. Swap the many small café runs for one or two planned outings a week, carry a bottle and a snack, and keep a fixed weekly "fun money" amount.` });

    const quick = spendList.filter(t => QUICK.test(t.merchant));
    const quickN = quick.length * f;
    if (quickN >= 8) {
      const total = quick.reduce((s, t) => s + t.amount, 0) * f;
      add({ id: 'quick', sev: 'info', icon: '🛒', title: `${Math.round(quickN)} quick-delivery grocery orders a month`, save: round100(total * 0.15),
        body: `That is ${inr(total)} a month. Small top-up orders add delivery and handling fees and invite impulse buys. Do one planned weekly shop from a list, and keep 10-minute apps for emergencies.` });
    }

    const shop = mTot('shopping');
    if (shop >= 3000 || share(shop) >= 0.08) add({ id: 'shopping', sev: share(shop) >= 0.15 ? 'warning' : 'info', icon: '🛍️', title: `Shopping: ${inr(shop)} a month`, save: round100(shop * 0.3), action: { label: 'See purchases', cat: 'shopping' },
      body: 'Use the 72-hour rule: add it to the cart, wait three days, and buy only if you still want it. Remove saved cards from shopping apps, mute their notifications and unsubscribe from sale emails.' });

    const subs = recurring(txns, today).filter(r => r.type === 'subscription');
    const subsTotal = subs.reduce((s, r) => s + r.amount, 0);
    if (subsTotal >= 300) add({ id: 'subs', sev: 'info', icon: '🔁', title: `Subscriptions: ${inr(subsTotal)} a month (${inr(subsTotal * 12)} a year)`, save: round100(subsTotal * 0.35),
      body: `${subs.slice(0, 4).map(r => r.merchant + ' ' + inr(r.amount)).join(', ')}${subs.length > 4 ? '…' : ''}. Cancel anything you did not use in the last two weeks, keep one streaming app at a time and rotate, and check UPI app → Autopay and iPhone Settings → Subscriptions for ones you forgot.` });

    // tips above already cover rides, groceries and delivery, so leave them out here
    const small = spendList.filter(t => t.amount < 200 && !['people', 'transport', 'groceries', 'food', 'bills', 'subs', 'rent', 'emi'].includes(t.category));
    const smallN = small.length * f;
    if (smallN >= 20) {
      const total = small.reduce((s, t) => s + t.amount, 0) * f;
      add({ id: 'small', sev: 'info', icon: '🪙', title: `${inr(total)} a month in payments under ₹200`, save: round100(total * 0.3),
        body: `About ${Math.round(smallN)} small UPI payments: tea, snacks and little top-ups. Each one feels like nothing, but together they come to ${inr(total * 12)} a year. Give small stuff a daily cap, for example ₹150.` });
    }

    const rides = spendList.filter(t => RIDE.test(t.merchant));
    const ridesN = rides.length * f;
    if (ridesN >= 12) {
      const total = rides.reduce((s, t) => s + t.amount, 0) * f;
      add({ id: 'rides', sev: 'info', icon: '🚕', title: `${Math.round(ridesN)} cab and auto rides a month (${inr(total)})`, save: round100(total * 0.3),
        body: 'For routes you take every day, metro, bus or a monthly pass usually costs far less. Share rides with colleagues, and leave 15 minutes earlier to avoid peak-hour surge pricing.' });
    }

    const rent = mTot('rent');
    if (share(rent) >= 0.35) add({ id: 'rent', sev: 'info', icon: '🏠', title: `Rent takes ${pct(share(rent))} of your salary`,
      body: 'A common guide is to keep rent under 30%. Housing is your biggest lever: when the lease is up, look at a flatmate or an area a little farther out near a metro line.' });

    const emi = mTot('emi');
    if (share(emi) >= 0.3) add({ id: 'emi', sev: 'warning', icon: '🏦', title: `EMIs take ${pct(share(emi))} of your salary`,
      body: 'Above about 30% leaves little room to save. Avoid new EMIs, including "no-cost EMI" offers, until this drops, and put any extra money toward the loan with the highest interest rate first.' });
    if (spendList.some(t => BNPL.test(t.merchant))) add({ id: 'bnpl', sev: 'warning', icon: '⏳', title: 'You are using pay-later apps',
      body: 'Buy-now-pay-later makes spending feel painless, so people spend more. Clear the dues and switch it off. If you need credit, one credit card paid in full each month is easier to control.' });

    const cash = mTot('cash');
    if (cash > 0) add({ id: 'cash', sev: 'info', icon: '🏧', title: `${inr(cash)} a month taken out as cash`, action: { label: 'Add cash spend', view: 'add' },
      body: 'Bachat cannot see what cash was spent on. Use UPI where you can, or add big cash spends by hand so the picture stays complete.' });

    // salary-day splurge: first 5 days of the latest full cycle (or this one, if far enough in)
    const cyc = dash.cycle;
    let base = null;
    if (dash.hasFullPrev) base = cycleFor(addDays(cyc.start, -1), state.settings.payday);
    else if (dash.elapsed >= 12 && earliest <= iso(cyc.start)) base = cyc;
    if (base) {
      const endISO = iso(base === cyc ? today : base.end);
      const all = summarize(txns, iso(base.start), endISO);
      const first5 = summarize(txns, iso(base.start), iso(addDays(base.start, 4)));
      if (all.variable > 0 && first5.variable / all.variable >= 0.35) add({ id: 'splurge', sev: 'warning', icon: '💸', title: `You spend ${pct(first5.variable / all.variable)} of the month's money in the 5 days after salary`,
        body: 'Move savings out on salary day, with an auto SIP or RD or a transfer to a separate account, so what is left in your main account is money you can actually spend.' });
    }

    // weekends vs weekdays (variable spending only)
    if (span >= 14) {
      let we = 0, wd = 0, weN = 0, wdN = 0;
      for (let i = 0; i < span; i++) {
        const d = addDays(today, -i);
        const v = w.varByDay[iso(d)] || 0;
        if (d.getDay() === 0 || d.getDay() === 6) { we += v; weN++; } else { wd += v; wdN++; }
      }
      const ratio = wdN && weN && wd > 0 ? (we / weN) / (wd / wdN) : 0;
      if (ratio >= 1.6) add({ id: 'weekend', sev: 'info', icon: '📅', title: `A weekend day costs you ${ratio.toFixed(1)}× a weekday`, save: round100(((we / weN) - (wd / wdN)) * 8 * 0.3),
        body: 'Set a weekend budget on Friday, plan one free or cheap outing (park, home movie night, potluck), and eat before you head out.' });
    }

    if (dash.income && dash.goal > 0 && dash.elapsed >= 5 && dash.cur.save < dash.goal * 0.5) add({ id: 'payfirst', sev: dash.cur.save === 0 ? 'warning' : 'info', icon: '📈',
      title: dash.cur.save === 0 ? 'Nothing moved to savings yet this cycle' : `Saved ${inr(dash.cur.save)} of your ${inr(dash.goal)} goal so far`,
      body: 'Pay yourself first: set an auto-debit (SIP, RD or a transfer to a separate savings account) for the day after salary. Money you never see is money you do not spend.' });

    const people = mTot('people');
    if (share(people) >= 0.15 || (!income && people > 5000)) add({ id: 'people', sev: 'info', icon: '👥', title: `${inr(people)} a month sent to people`, action: { label: 'Sort them', cat: 'people' },
      body: 'If some of this is rent, bills or shared food, tap those payments and set the right category so the advice gets sharper. Settle shared costs with friends weekly so you do not quietly overpay.' });

    const other = (w.byCat.other || {}).total || 0;
    if (w.spend > 0 && other / w.spend >= 0.2) add({ id: 'other', sev: 'info', icon: '📦', title: `${(w.byCat.other || {}).count} payments are in "Other"`, action: { label: 'Sort them', cat: 'other' },
      body: 'Open them, pick a category, and Bachat will remember that merchant next time. Better categories mean better tips.' });

    const cardBill = w.list.filter(t => t.category === 'transfer' && /credit ?card|\bcred\b|card bill/i.test(t.merchant + ' ' + (t.raw || ''))).reduce((s, t) => s + t.amount, 0);
    if (cardBill > 0) add({ id: 'card', sev: 'info', icon: '💳', title: `${inr(cardBill)} went to credit card bills`,
      body: 'Card spends are not listed in bank SMS. Paste your card\'s spend alerts too to see where that money went. Always pay the full amount due, never just the minimum: card interest is roughly 36–45% a year.' });

    if (dash.paceDelta !== null && dash.paceDelta <= -0.1) add({ id: 'pace', sev: 'good', icon: '🎉', title: `You are spending ${pct(-dash.paceDelta)} less than last cycle`,
      body: 'Compared with the same point last cycle. Whatever you changed is working, so keep going and move the difference to savings today.' });

    out.sort((a, b) => (SEV_ORDER[a.sev] - SEV_ORDER[b.sev]) || (b.save - a.save));
    return out;
  }

  // ---------- auto-tracked challenges ----------
  function challenges(state, today, dash) {
    today = startOfDay(today || new Date());
    const txns = state.txns || [];
    if (!txns.length) return [];
    dash = dash || dashboard(state, today);
    const latest = txns.reduce((m, t) => (t.date > m ? t.date : m), '0000');
    const lastDay = parseISO(latest) < today ? parseISO(latest) : today;
    const earliest = parseISO(txns.reduce((m, t) => (t.date < m ? t.date : m), '9999'));
    const list = [];

    const foods = txns.filter(t => t.category === 'food' && t.dir === 'out').map(t => t.date).sort();
    const sinceFood = foods.length ? daysBetween(parseISO(foods[foods.length - 1]), today) : daysBetween(earliest, today);
    list.push({ id: 'nodelivery', icon: '🛵', title: 'No food delivery for 7 days', progress: Math.min(7, sinceFood), target: 7, unit: 'days',
      note: sinceFood >= 7 ? 'Done! Try for 14.' : foods.length ? `Last order ${sinceFood === 0 ? 'today' : sinceFood + ' day' + (sinceFood === 1 ? '' : 's') + ' ago'}` : 'No delivery orders recorded yet' });

    const monday = addDays(today, -((today.getDay() + 6) % 7));
    const all = summarize(txns, iso(monday), iso(today));
    let noSpend = 0;
    for (let d = monday; d <= lastDay; d = addDays(d, 1)) if (!(all.varByDay[iso(d)] > 0)) noSpend++;
    list.push({ id: 'nospend', icon: '🚫', title: '2 no-spend days this week', progress: Math.min(2, noSpend), target: 2, unit: 'days',
      note: 'Days with no everyday spending (rent and bills do not count).' });

    if (dash.income) {
      const daily = dash.everydayPerDay;
      const vs = summarize(txns, iso(addDays(today, -60)), iso(today));
      let streak = 0;
      for (let d = addDays(today, -1); d >= earliest && streak < 30; d = addDays(d, -1)) {
        if ((vs.varByDay[iso(d)] || 0) <= daily) streak++; else break;
      }
      list.push({ id: 'underlimit', icon: '🎯', title: `Stay under ${inr(daily)} a day for 5 days`, progress: Math.min(5, streak), target: 5, unit: 'days',
        note: 'Everyday spending only. Counts days in a row up to yesterday.' });
    }
    return list;
  }

  // ---------- suggested category limits ----------
  function suggestLimits(state, today) {
    today = startOfDay(today || new Date());
    const txns = state.txns || [];
    const earliest = txns.reduce((m, t) => (t.date < m ? t.date : m), '9999');
    if (earliest === '9999') return {};
    const span = Math.max(7, Math.min(60, daysBetween(parseISO(earliest), today) + 1));
    const w = summarize(txns, iso(addDays(today, -(span - 1))), iso(today));
    const out = {};
    for (const c of Cat.CATEGORIES) {
      if (c.kind !== 'spend') continue;
      const m = ((w.byCat[c.id] || {}).total || 0) * (c.fixed ? Math.min(1, 30 / span) : 30 / span);
      if (m < 300) continue;
      out[c.id] = Math.max(100, Math.round((m * (c.group === 'want' ? 0.8 : 1)) / 100) * 100);
    }
    return out;
  }

  const api = { iso, parseISO, addDays, daysBetween, startOfDay, inr, inrCompact, pct, fmtDate, cycleFor, kindOf, summarize, dashboard, insights, recurring, challenges, suggestLimits };
  root.BachatEngine = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
