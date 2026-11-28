// Run: node test/parser.test.js
const P = require('../js/parser.js');
const today = new Date(2026, 10, 28); // 28 Nov 2026

const cases = [
  // [sms, expected {amount, dir, merchant?, category?, date?} | {skip:true}]
  ['Sent Rs.450.00\nFrom HDFC Bank A/C *1234\nTo SWIGGY\nOn 27/11/26\nRef 433212345678\nNot You?\nCall 18002586161/SMS BLOCK UPI to 7308080808',
    { amount: 450, dir: 'out', merchant: 'Swiggy', category: 'food', date: '2026-11-27' }],
  ['Money Sent! Rs 249.00 debited from HDFC Bank A/c **1234 on 26-11-26 to VPA zeptonow.esbz@hdfcbank (UPI Ref No 433298765432).',
    { amount: 249, dir: 'out', category: 'groceries', date: '2026-11-26' }],
  ['Spent Rs.1299 On HDFC Bank Card 1234 At AMAZON PAY INDIA On 2026-11-25:14:22:10 Bal Rs.45000 Not You? Call 18002586161',
    { amount: 1299, dir: 'out', merchant: 'Amazon Pay India', category: 'shopping', date: '2026-11-25' }],
  ['Dear UPI user A/C X1234 debited by 180.0 on date 24Nov26 trf to UBER INDIA SYSTEMS Refno 433211112222. If not u? call 1800111109. -SBI',
    { amount: 180, dir: 'out', category: 'transport', date: '2026-11-24' }],
  ['Your A/C XXXXX1234 Debited INR 12,000.00 on 01/11/26 -Transferred to Mr. RAMESH SHARMA. Avl Balance INR 48,345.67-SBI',
    { amount: 12000, dir: 'out', category: 'people', date: '2026-11-01' }],
  ['ICICI Bank Acct XX234 debited for Rs 649.00 on 23-Nov-26; NETFLIX COM credited. UPI:433212300001. Call 18002662 for dispute. SMS BLOCK 234 to 9215676766.',
    { amount: 649, dir: 'out', category: 'subs', date: '2026-11-23' }],
  ['INR 2,450.00 spent using ICICI Bank Card XX1234 on 22-Nov-26 on MYNTRA DESIGNS. Avl Limit: INR 45,000.00. If not you, call 1800 2662/SMS BLOCK 1234 to 9215676766',
    { amount: 2450, dir: 'out', category: 'shopping', date: '2026-11-22' }],
  ['INR 385.00 debited A/c no. XX1234 21-11-26, 20:14:10 UPI/P2M/433212345111/ZOMATO LTD Not you? SMS BLOCKUPI Cust ID to 919951860002 Axis Bank',
    { amount: 385, dir: 'out', merchant: 'Zomato', category: 'food', date: '2026-11-21' }],
  ['Debit INR 500.00 A/c no. XX1234 20-11-26 10:02:11 UPI/P2A/433212345222/PRIYA SINGH SMS BLOCKUPI Cust ID to 919951860002 Axis Bank',
    { amount: 500, dir: 'out', category: 'people' }],
  ['Sent Rs.120.00 from Kotak Bank AC X1234 to paytmqr2810050501011abcd@paytm on 19-11-26.UPI Ref 433212345333. Not you, https://kotak.com/KBANKT/Fraud',
    { amount: 120, dir: 'out', merchant: 'Shop QR ••1011', category: 'other' }],
  ['Rs.60,000.00 credited to HDFC Bank A/c XX1234 on 01-11-26 by a/c linked to VPA payroll@icici (UPI Ref No 433212345444).',
    { amount: 60000, dir: 'in', category: 'salary', date: '2026-11-01' }],
  ['Your A/c XX1234 is credited with INR 60,000.00 on 01-11-26 by NEFT-CITI0000001-ACME TECHNOLOGIES PVT LTD-SALARY NOV. Avl Bal INR 72,000.00',
    { amount: 60000, dir: 'in', category: 'salary' }],
  ['Rs.2000 withdrawn from HDFC Bank A/c XX1234 at ATM NEAR MG ROAD on 18-11-26. Avl bal: Rs.30,000',
    { amount: 2000, dir: 'out', category: 'cash' }],
  ['Dear Customer, Acct XX234 is credited with Rs 350.00 on 17-Nov-26 from RAHUL KUMAR. UPI:433212345555-ICICI Bank.',
    { amount: 350, dir: 'in', category: 'received' }],
  ['Rs 5000.00 debited from a/c **1234 on 05-11-26 towards NACH ICCL MUTUAL FUND SIP. Avl bal Rs 40,000',
    { amount: 5000, dir: 'out', category: 'invest' }],
  ['Payment of Rs 15,000.00 received towards your HDFC Bank Credit Card XX5678 on 10-11-26. Thank you.',
    { amount: 15000, category: 'transfer' }],
  ['Sent Rs.599.00 From HDFC Bank A/C *1234 To DREAM11 On 15/11/26 Ref 433212345666',
    { amount: 599, dir: 'out', category: 'betting' }],
  ['Sent Rs.40.00 From HDFC Bank A/C *1234 To 9876543210@ybl On 14/11/26 Ref 433212345777',
    { amount: 40, dir: 'out', category: 'people', merchant: 'UPI ••3210' }],
  // must be skipped
  ['123456 is the OTP for txn of INR 450.00 at SWIGGY on card XX1234. Valid for 3 mins. Do not share.', { skip: true }],
  ['RAHUL KUMAR has requested Rs.500 from you via UPI. Approve on your UPI app.', { skip: true }],
  ['Your Netflix payment of Rs 649 will be debited on 05-12-26 via UPI autopay.', { skip: true }],
  ['Get a pre-approved personal loan up to Rs 5,00,000 credited instantly! Apply now. T&C', { skip: true }],
  ['Txn of Rs 900.00 on HDFC Card XX1234 at FLIPKART has been declined due to insufficient balance.', { skip: true }],
];

let pass = 0, fail = 0;
for (const [sms, exp] of cases) {
  const r = P.parseMessage(sms, { today });
  const problems = [];
  if (exp.skip) {
    if (r.ok) problems.push('should skip, got ' + JSON.stringify(r.txn));
  } else if (!r.ok) {
    problems.push('skipped: ' + r.reason);
  } else {
    for (const k of ['amount', 'dir', 'merchant', 'category', 'date']) {
      if (exp[k] !== undefined && r.txn[k] !== exp[k]) problems.push(`${k}: got ${JSON.stringify(r.txn[k])} want ${JSON.stringify(exp[k])}`);
    }
  }
  if (problems.length) { fail++; console.log('FAIL', sms.slice(0, 70).replace(/\n/g, ' '), '\n   ', problems.join('; '), r.ok ? `[merchant=${r.txn.merchant}]` : ''); }
  else { pass++; if (process.argv.includes('-v')) console.log('ok  ', r.ok ? `${r.txn.date} ${r.txn.dir} ${r.txn.amount} ${r.txn.merchant} → ${r.txn.category}` : 'skip: ' + r.reason); }
}

// splitting several pasted messages
const multi = cases.slice(0, 6).map(c => c[0]).join('\n');
const split = P.splitMessages(multi);
if (split.length !== 6) { fail++; console.log('FAIL split: got', split.length, 'messages'); } else pass++;
const res = P.parseText(cases.map(c => c[0]).join('\n\n') + '\n\n' + cases[0][0], { today });
const dup = res.skipped.filter(s => /Duplicate/.test(s.reason)).length;
if (dup !== 1) { fail++; console.log('FAIL dedupe: got', dup); } else pass++;

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
