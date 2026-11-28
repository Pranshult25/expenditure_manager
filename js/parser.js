/* Bachat — reads Indian bank / UPI / card SMS alerts and turns them into transactions */
(function (root) {
  'use strict';
  const Cat = root.BachatCategories || (typeof require !== 'undefined' ? require('./categories.js') : null);

  const MONTHS = { jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11 };
  const MON = '(jan|feb|mar|apr|may|jun|jul|aug|sept?|oct|nov|dec)[a-z]*';
  const CUR_AMT = /(?:rs\.?|inr|₹)\s*[:.]?\s*([\d,]+(?:\.\d{1,2})?)/gi;
  const VERB_AMT = /\b(?:debited|credited|deducted|withdrawn|spent|paid)\s+(?:by|with|for|of)?\s*([\d,]*\d(?:\.\d{1,2})?)\b(?![-/:]\d)(?!\s*(?:%|days?|hrs?|mins?))/gi;
  const DEBIT_RE = /\b(debited|debit(?!\s*card)|dr\.?(?=\s|$|,)|spent|sent|paid|withdrawn|withdrawal|purchased?|txn of|transaction of|transferred|used (?:at|for|on)|deducted|charged)\b/i;
  const CREDIT_RE = /\b(credited|credit(?!\s*card)|cr\.?(?=\s|$|,)|received|deposited|refund(?:ed)?|reversed|reversal|added to)\b/i;
  const BANKS = [
    ['HDFC', /hdfc/], ['SBI', /\bsbi\b|state bank/], ['ICICI', /icici/], ['Axis', /\baxis\b/], ['Kotak', /kotak/],
    ['Yes Bank', /yes ?bank/], ['IDFC First', /idfc/], ['IndusInd', /indusind/], ['PNB', /\bpnb\b|punjab national/],
    ['Bank of Baroda', /bank of baroda|\bbob\b/], ['Canara', /canara/], ['Union Bank', /union bank/], ['Federal', /federal bank|\bfedbnk/],
    ['AU Bank', /\bau (small finance )?bank/], ['RBL', /\brbl\b/], ['IDBI', /\bidbi\b/], ['Paytm Bank', /paytm payments? bank/],
    ['Airtel Bank', /airtel payments? bank/], ['Indian Bank', /indian bank/], ['Bank of India', /bank of india/], ['Jupiter', /jupiter/],
  ];

  // Lines that begin a new message: an amount plus a money verb.
  function isStartLine(line) {
    const l = line.toLowerCase();
    const hasAmt = /(?:rs\.?|inr|₹)\s*[:.]?\s*\d/.test(l) || /\b(?:debited|credited)\s+(?:by|with|for)?\s*\d/.test(l);
    return hasAmt && (DEBIT_RE.test(l) || CREDIT_RE.test(l));
  }

  function splitMessages(text) {
    const norm = String(text || '').replace(/\r\n?/g, '\n').replace(/[   ]/g, ' ');
    const out = [];
    for (const chunk of norm.split(/\n\s*\n+/)) {
      const lines = chunk.split('\n').map(l => l.trim()).filter(Boolean);
      let cur = [], curHasStart = false;
      for (const line of lines) {
        const start = isStartLine(line);
        if (start && curHasStart) { out.push(cur.join(' ')); cur = []; curHasStart = false; }
        cur.push(line);
        if (start) curHasStart = true;
      }
      if (cur.length) out.push(cur.join(' '));
    }
    return out.map(s => s.replace(/\s+/g, ' ').trim()).filter(s => s.length > 12);
  }

  function skipReason(low) {
    if (/\b(otp|one[- ]time password|verification code|passcode)\b[^.]{0,50}?\b\d{4,8}\b|\b\d{4,8}\b (is|as) (your|the) (otp|one[- ]time)/.test(low)) return 'OTP / verification code';
    if (/\b(has|have) requested\b|\brequested (money|payment|rs|inr|₹)|\bcollect request\b|\brequesting (rs|inr|₹|money|payment)|\bpay(ment)? request\b/.test(low)) return 'Payment request (not paid yet)';
    if (/\bwill be (auto-?)?(debited|deducted|charged|presented)\b|\bto be debited\b|\bis due\b|\bdue (on|by|date)\b|\bminimum (amount )?due\b|\btotal (amount )?due\b|\bstatement (for|is|has)\b|\bbill (is|has been) generated\b|\breminder\b|\bupcoming\b|\bscheduled (for|on)\b|\bmandate\b.{0,30}\b(created|registered|set up|successful)\b|\bpre-?debit notification\b/.test(low)) return 'Reminder / upcoming payment';
    if (/\b(failed|declined|unsuccessful|rejected|could not be (processed|completed)|was not (successful|completed)|insufficient (funds|balance))\b/.test(low) && !/\b(refund|reversed|reversal|credited back)\b/.test(low)) return 'Failed transaction';
    if (/\bpre-?approved\b|\bapply now\b|\bget (an? )?(instant )?(personal )?loan\b|\bloan (of|up ?to)\b|\bup ?to (rs|inr|₹)|\blimited period\b|\boffer (valid|ends)\b|\bt ?& ?c\b|\btnc\b|\bcongratulations\b|\byou('ve| have) won\b|\bwin (rs|inr|₹|up)|\bshop now\b|\bdownload (the )?app\b|\b\d+% off\b|\bflat (rs\.?|inr|₹)?\s?\d+ off\b|\bcash ?back of up/.test(low)) return 'Offer / promotion';
    return null;
  }

  function findAmount(text) {
    const cands = [];
    let m;
    CUR_AMT.lastIndex = 0;
    while ((m = CUR_AMT.exec(text))) cands.push({ v: m[1], i: m.index });
    VERB_AMT.lastIndex = 0;
    while ((m = VERB_AMT.exec(text))) cands.push({ v: m[1], i: m.index + m[0].length - m[1].length });
    cands.sort((a, b) => a.i - b.i);
    for (const c of cands) {
      const before = text.slice(Math.max(0, c.i - 34), c.i).toLowerCase();
      if (/\b(bal(ance)?|avl|avbl|avail(able)?|limit|lmt|outstanding|due|o\/s|closing|opening)\b[^\d]{0,30}$/.test(before)) continue;
      const v = parseFloat(c.v.replace(/,/g, ''));
      if (v > 0 && v < 1e8) return v;
    }
    return null;
  }

  function direction(text) {
    const d = text.search(DEBIT_RE), c = text.search(CREDIT_RE);
    if (d === -1 && c === -1) return null;
    if (c === -1) return 'out';
    if (d === -1) return 'in';
    return d < c ? 'out' : 'in';
  }

  function validDate(y, mo, d) {
    if (!(mo >= 0 && mo <= 11 && d >= 1 && d <= 31 && y > 2000 && y < 2100)) return null;
    const dt = new Date(y, mo, d);
    return dt.getMonth() === mo ? dt : null;
  }

  function extractDate(text, today) {
    const t = text;
    const ty = today.getFullYear();
    const fy = s => (s ? (s.length === 2 ? 2000 + +s : +s) : null);
    const found = [];
    let m;
    const reISO = /\b(20\d{2})-(\d{1,2})-(\d{1,2})\b/g;
    while ((m = reISO.exec(t))) found.push({ i: m.index, y: +m[1], mo: +m[2] - 1, d: +m[3], noYear: false });
    const reDMonY = new RegExp('\\b(\\d{1,2})(?:st|nd|rd|th)?[-/ .]?' + MON + "(?:[-/ ,.']*(\\d{4}|\\d{2}))?\\b", 'gi');
    while ((m = reDMonY.exec(t))) found.push({ i: m.index, y: fy(m[3]), mo: MONTHS[m[2].slice(0, 3).toLowerCase()], d: +m[1], noYear: !m[3] });
    const reMonDY = new RegExp('\\b' + MON + '\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?,?\\s+(\\d{4})\\b', 'gi');
    while ((m = reMonDY.exec(t))) found.push({ i: m.index, y: +m[3], mo: MONTHS[m[1].slice(0, 3).toLowerCase()], d: +m[2], noYear: false });
    const reNum = /\b(\d{1,2})[-/.](\d{1,2})[-/.](\d{4}|\d{2})\b/g;
    while ((m = reNum.exec(t))) found.push({ i: m.index, y: fy(m[3]), mo: +m[2] - 1, d: +m[1], swap: true });
    found.sort((a, b) => a.i - b.i);
    const limit = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1);
    for (const f of found) {
      let y = f.y || ty;
      let dt = validDate(y, f.mo, f.d);
      if (dt && f.noYear && dt > limit) dt = validDate(y - 1, f.mo, f.d);
      if ((!dt || dt > limit) && f.swap) dt = validDate(y, f.d - 1, f.mo + 1); // mm/dd fallback
      if (dt && dt <= limit) return dt;
    }
    return null;
  }

  function extractRef(text) {
    const m = text.match(/UPI\/P2[AM]\/(\d{6,})/i) ||
      text.match(/(?:\bref(?:erence)?\.?\s*(?:no|num(?:ber)?|id)?\.?|\brefno|\brrn|\butr(?:\s*no)?|\btxn\.?\s*(?:id|no)|\bupi\s*(?:ref)?\s*(?:no)?)\s*[:.#-]?\s*([a-z0-9]*\d{6,}[a-z0-9]*)/i) ||
      text.match(/\b(\d{12})\b/);
    return m ? m[1].toUpperCase() : null;
  }

  function detectMode(low) {
    if (/\batm\b|withdrawn|cash wdl|cash withdrawal/.test(low)) return 'ATM';
    if (/\bupi\b|\bvpa\b|@[a-z]{2,}\b/.test(low)) return 'UPI';
    if (/\b(nach|ach|e-?mandate|auto-?pay|auto ?debit|standing instruction|si)\b/.test(low)) return 'Autopay';
    if (/\bcard\b|\bpos\b/.test(low)) return 'Card';
    if (/\b(neft|imps|rtgs|net ?banking)\b/.test(low)) return 'Bank transfer';
    return '';
  }

  function extractAccount(text) {
    const m = text.match(/(?:a\/?c|acct|account|card)\s*(?:no\.?|number|ending(?:\s*(?:with|in))?)?\s*[:.]?\s*[x*•.]+\s*(\d{3,6})\b/i) ||
      text.match(/\b[x*]{2,}(\d{3,6})\b/i);
    return m ? m[1].slice(-4) : null;
  }

  function detectBank(low) {
    for (const [name, re] of BANKS) if (re.test(low)) return name;
    return null;
  }

  const STOP = '(?=\\s+(?:on|ref|refno|upi|via|avl|avbl|bal|not\\s+you|if\\s+not|call|sms|info|txn|using|from|dated|thru|through|at\\s+\\d|is\\s+(?:debited|credited)|has\\s+been)\\b|\\s*[(;,]|\\.\\s|\\.?$|\\s-\\s|\\s+\\d{1,2}[-/]\\d)';
  const MERCHANT_PATTERNS = {
    out: [
      /UPI\/P2[AM]\/\d+\/([^/]+?)(?=\/|\s+(?:not you|sms|bal|avl|call|if)\b|$)/i,
      /;\s*([A-Za-z][^;]*?)\s+credited\b/i,
      new RegExp('\\btrf\\s+to\\s+(.+?)' + STOP, 'i'),
      new RegExp('\\b(?:at|@)\\s+(?!\\d)(.+?)' + STOP, 'gi'),
      new RegExp('\\b(?:spent|used|txn|transaction|purchase)\\b.*?\\bon\\s+(?!\\d)(?!(?:your|hdfc|icici|sbi|axis|kotak|the|a\\/c|ac|acct|account|card|date|bank)\\b)(.+?)' + STOP, 'i'),
      new RegExp('\\bto\\s+(?:vpa\\s+|beneficiary\\s+|benef\\s+)?(.+?)' + STOP, 'gi'),
      new RegExp('\\btowards\\s+(.+?)' + STOP, 'i'),
      new RegExp('\\b(?:debited|paid|spent)\\s+(?:for|towards)\\s+(?!rs|inr|₹|\\d)(.+?)' + STOP, 'i'),
      new RegExp('\\binfo[:\\s-]+(.+?)' + STOP, 'i'),
    ],
    in: [
      /UPI\/P2[AM]\/\d+\/([^/]+?)(?=\/|\s+(?:not you|sms|bal|avl|call|if)\b|$)/i,
      new RegExp('\\bfrom\\s+(?:vpa\\s+)?(.+?)' + STOP, 'gi'),
      new RegExp('\\bby\\s+(?:a\\/c\\s+linked\\s+to\\s+(?:vpa|mobile(?:\\s+no)?)\\s+)?(?!rs|inr|₹|\\d|cash\\b)(.+?)' + STOP, 'gi'),
      new RegExp('\\binfo[:\\s-]+(.+?)' + STOP, 'i'),
    ],
  };

  const GATEWAY = /^(payu|esbz|rzp|razorpay|cashfree|cf|pg|upi|axb|merchant|mer|mrch|pay|online|ecom|juspay|ptm|paytm|ybl|ibl|axl|bdsk|billdesk|ccav|phonepe|gpay|in|com|biz|mid|ref|bil|nb|ezetap|pinelabs|easebuzz)$/i;
  const MASKED = /^[\dx*•]{6,}$/i;
  const CODE_SEG = /^(neft|imps|rtgs|upi|p2m|p2a|ach|nach|pos|ecom|mmt|ib|cr|dr|inb|bil|onl|ecs|ft|trf|mob|net|vps|dc|cc|tpt|ica|ach d|ach c)$/i;

  function acceptable(s) {
    const t = s.trim();
    if (t.length < 2) return false;
    if (/^(your|you|ur|my|our|a\/?c|ac|acct|account|the bank|bank|card|self\b|beneficiary)\b/i.test(t)) return false;
    if (/\b(bank\s+a\/?c|a\/?c\s*(no|x|\*|\d)|acct\s*(x|\*|\d)|card\s*(no|x|\*|ending|\d))/i.test(t)) return false;
    if (/^[\d\s+()-]+$/.test(t) && !/^\d{10}$/.test(t.replace(/\D/g, ''))) return false;
    if (/^[x*]+\d+/i.test(t)) return false;
    if (/^[(\[]/.test(t) || /^(ref|upi|neft|imps|rrn|utr)\b\s*(no)?\s*[:.]?\s*\d/i.test(t)) return false;
    if (/^(dispute|block|report|fraud|customer care|cust ?care|helpline|reverse)/i.test(t)) return false;
    return true;
  }

  const ACRONYMS = new Set(['kfc', 'pvr', 'atm', 'irctc', 'upi', 'sbi', 'hdfc', 'icici', 'lic', 'bsnl', 'dmrc', 'iocl', 'hpcl', 'bpcl', 'mmt', 'ccd', 'igp', 'oyo', 'act', 'bses', 'kseb', 'nps', 'ppf', 'emi', 'mpl', 'h&m', 'dth', 'pg', 'qr', 'ola', 'bmtc', 'neft', 'imps']);
  function titleCase(s) {
    return s.toLowerCase().split(/\s+/).map(w => (ACRONYMS.has(w) ? w.toUpperCase() : w.charAt(0).toUpperCase() + w.slice(1))).join(' ');
  }

  function cleanMerchant(raw) {
    let s = String(raw || '').trim();
    const out = { name: '', isPhone: false, isQR: false, vpa: null };
    s = s.replace(/\b(m\/s|mr|mrs|ms|shri|smt|miss|kumari)\.?\s+/gi, '').replace(/^vpa\s+/i, '');
    const vm = s.match(/([a-z0-9][a-z0-9._-]*)@([a-z][a-z0-9.]*)/i);
    if (vm) {
      out.vpa = vm[0].toLowerCase();
      const local = vm[1];
      const digits = local.replace(/\D/g, '');
      if (/^\+?\d/.test(local) && digits.length >= 10 && digits.length <= 12 && digits.length >= local.length - 2) {
        out.isPhone = true;
        out.name = 'UPI ••' + digits.slice(-4);
        return out;
      }
      if (/^(q\d|paytmqr|bharatpe|bpe|gpay-?\d|mab\.|ombk|msbpqr|qr)/i.test(local) || /^[a-z]{0,3}\d{7,}$/i.test(local)) {
        out.isQR = true;
        const tail = (digits || local.replace(/[^a-z]/gi, '')).slice(-4).toUpperCase();
        out.name = 'Shop QR ••' + tail;
        return out;
      }
      const parts = local.split(/[._-]+/).filter(Boolean);
      s = parts.filter((x, i) => i === 0 || !GATEWAY.test(x)).join(' ').replace(/\d+/g, ' ');
    }
    // NEFT-XXXX0001-ACME CORP-SALARY  /  UPI/SWIGGY/4332…  → pick the useful piece
    const segs = s.split(/\/|\b-\b/).map(x => x.trim()).filter(Boolean);
    if (segs.length > 1 && segs.some(x => CODE_SEG.test(x) || MASKED.test(x) || /^\d+$/.test(x) || /^[a-z]{4}0[a-z0-9]{6}$/i.test(x))) {
      const good = segs.find(x => !CODE_SEG.test(x) && !MASKED.test(x) && !/^\d+$/.test(x) && !/^[a-z]{4}0[a-z0-9]{6}$/i.test(x) && /[a-z]{2}/i.test(x) && !/^[a-z]{1,3}\d+/i.test(x));
      if (good) s = good;
    }
    s = s.replace(/\b(pvt|private|ltd|limited|llp|inc)\b\.?/gi, ' ')
      .replace(/[*_]+/g, ' ')
      .replace(/\s(com|in|co\.?\s?in)\s*$/i, '')
      .replace(/^[\s:.\-–,]+|[\s:.\-–,]+$/g, '')
      .replace(/\s+/g, ' ')
      .trim();
    if (s.length > 40) s = s.slice(0, 40).replace(/\s\S*$/, '');
    out.name = s ? titleCase(s) : '';
    return out;
  }

  function extractMerchant(text, dir) {
    const pats = MERCHANT_PATTERNS[dir === 'in' ? 'in' : 'out'];
    for (const re of pats) {
      if (re.global) {
        re.lastIndex = 0;
        let m;
        while ((m = re.exec(text))) {
          if (acceptable(m[1])) return m[1];
          if (re.lastIndex === m.index) re.lastIndex++;
        }
      } else {
        const m = text.match(re);
        if (m && acceptable(m[1])) return m[1];
      }
    }
    return null;
  }

  function hash(s) {
    let h = 5381;
    for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
    return (h >>> 0).toString(36);
  }

  function iso(d) {
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }

  /** Parse one SMS. Returns { ok:true, txn } or { ok:false, reason, raw }. */
  function parseMessage(raw, ctx) {
    ctx = ctx || {};
    const today = ctx.today || new Date();
    const text = String(raw).replace(/\s+/g, ' ').trim();
    const low = text.toLowerCase();
    const skip = skipReason(low);
    if (skip) return { ok: false, reason: skip, raw: text };
    const amount = findAmount(text);
    if (!amount) return { ok: false, reason: 'No amount found', raw: text };
    const dir = direction(text);
    if (!dir) return { ok: false, reason: 'Not a debit or credit alert', raw: text };

    const mode = detectMode(low);
    // drop the 'Not you? call…' tail so helpline numbers never look like a payee
    const core = text.replace(/\b(not you|not u\b|if not (done by )?(you|u)\b|not done by you|sms block|to block|call \d|call us|for dispute|report (it|fraud)|never share|do not share).*$/i, '').replace(/\b(m\/s|mr|mrs|ms|shri|smt)\.\s*/gi, '');
    let merchantRaw = extractMerchant(core, dir);
    let m = cleanMerchant(merchantRaw || '');
    const isP2A = /UPI\/P2A\//i.test(text);
    if (!m.name) {
      if (mode === 'ATM') m.name = 'ATM withdrawal';
      else if (/\b(nach|ach)\b/i.test(text)) m.name = 'Auto-debit (NACH)';
      else m.name = dir === 'in' ? 'Money received' : 'Payment';
    }
    const date = extractDate(text, today);
    const txn = {
      date: iso(date || today),
      dateGuessed: !date,
      amount: Math.round(amount * 100) / 100,
      dir,
      merchant: m.name,
      merchantKey: Cat.merchantKeyOf(m.name),
      mode,
      ref: extractRef(text),
      acct: extractAccount(text),
      bank: detectBank(low),
      raw: text.slice(0, 500),
    };
    txn.category = Cat.categorize({
      merchant: m.name, merchantKey: txn.merchantKey, text, dir, mode,
      isPhone: m.isPhone, isQR: m.isQR, isPerson: isP2A, amount: txn.amount, income: ctx.income,
    }, ctx.rules);
    txn.id = txn.ref ? 'r:' + txn.ref + ':' + dir : 'h:' + hash(txn.date + '|' + txn.amount + '|' + dir + '|' + low);
    return { ok: true, txn };
  }

  function parseText(text, ctx) {
    const msgs = splitMessages(text);
    const txns = [], skipped = [];
    const seen = new Set();
    for (const msg of msgs) {
      const r = parseMessage(msg, ctx);
      if (!r.ok) { skipped.push(r); continue; }
      if (seen.has(r.txn.id)) { skipped.push({ ok: false, reason: 'Duplicate in what you pasted', raw: r.txn.raw }); continue; }
      seen.add(r.txn.id);
      txns.push(r.txn);
    }
    return { txns, skipped, count: msgs.length };
  }

  const api = { splitMessages, parseMessage, parseText, cleanMerchant, extractDate, findAmount, direction, iso };
  root.BachatParser = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
