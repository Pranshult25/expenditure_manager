/* Bachat — money methods, saving tips and earn-more guide (India, salaried) */
(function (root) {
  'use strict';

  const METHODS = [
    { icon: '🥇', title: 'Pay yourself first', summary: 'Save on salary day, then spend what is left. Not the other way round.',
      steps: [
        'Decide a fixed savings amount. Start with 10–20% of take-home and raise it 1% every few months.',
        'Set an auto-debit (SIP, RD or a standing transfer) for 1–2 days after salary credits.',
        'Treat it like rent: it is not optional and it is not "if anything is left".',
        'When you get a hike, send at least half of the increase straight to savings before you get used to it.',
      ] },
    { icon: '🧮', title: 'The 50/30/20 rule', summary: 'A simple split of take-home pay: 50% needs, 30% wants, 20% savings.',
      steps: [
        'Needs: rent, groceries, bills, commute, EMIs, insurance, medicines.',
        'Wants: delivery, cafés, shopping, OTT, trips, gadgets.',
        'Savings: SIPs, RD/FD, PPF/EPF top-ups, emergency fund.',
        'In an expensive city, 60/20/20 is fine. What matters is that savings never drops to zero.',
        'The Home tab shows your live split against this rule.',
      ] },
    { icon: '🏦', title: 'Two-account system', summary: 'Keep savings where your UPI cannot reach it.',
      steps: [
        'Account 1 (salary): bills, rent, SIPs and fixed payments go out from here automatically.',
        'Account 2 (spending): on salary day, move only your monthly spending money here and link this one to UPI.',
        'When Account 2 runs low, you know to slow down, and you cannot dip into savings by accident.',
        'Keep your emergency fund in a third place (an FD or sweep account) with no UPI or card attached.',
      ] },
    { icon: '📆', title: 'Safe-to-spend per day', summary: 'Turn a big monthly number into a small daily one you can actually follow.',
      steps: [
        'Money left for spending ÷ days until salary = what you can spend today.',
        'Bachat does this for you on the Home tab, and it updates as you add payments.',
        'Spent less today? Tomorrow\'s limit goes up. Overspent? It goes down, so you see the problem early, not on the 25th.',
      ] },
    { icon: '⏳', title: 'The 72-hour rule', summary: 'For any want above ₹2,000, wait three days before buying.',
      steps: [
        'Add it to the cart or a wishlist, and do not buy yet.',
        'After 72 hours, ask: do I still want it? Where will it go? What will I use less?',
        'Most impulse urges fade within a day or two. The ones that survive are usually worth it.',
      ] },
    { icon: '🚫', title: 'No-spend days', summary: 'Two days a week with zero everyday spending.',
      steps: [
        'Pick two fixed days, for example Tuesday and Thursday.',
        'Carry lunch, skip cafés and delivery, and use what is at home.',
        'Bills and rent do not count. Bachat tracks this as a challenge automatically.',
      ] },
    { icon: '🗓️', title: '10-minute Sunday money check', summary: 'A weekly habit that does more than any app.',
      steps: [
        'Paste the week\'s bank SMS into Bachat.',
        'Fix any wrong categories (Bachat remembers them).',
        'Look at the forecast: are you on track for payday?',
        'Pick ONE thing to change next week. Just one.',
      ] },
    { icon: '🛟', title: 'Emergency fund first', summary: '3–6 months of expenses kept safe and easy to reach.',
      steps: [
        'Without it, every surprise (medical, job change, phone breaks) turns into credit card debt or a loan.',
        'Build it in a savings account with auto-sweep FD, or plain FDs you can break.',
        'Start with one month of expenses, then grow it. Health insurance protects it from medical bills.',
      ] },
    { icon: '🔥', title: 'Kill expensive debt', summary: 'Credit card dues and personal loans cost more than almost any investment earns.',
      steps: [
        'List every loan with its interest rate.',
        'Pay the minimum on all, and put every extra rupee on the highest-rate one (avalanche method).',
        'Never pay only the "minimum due" on a credit card: the rest keeps charging roughly 3–3.75% a month.',
        'Do not take new "no-cost EMI" or pay-later offers while clearing debt.',
      ] },
  ];

  const SAVE = [
    { cat: 'food', icon: '🛵', title: 'Food delivery', tips: [
      'Set a weekly order limit (for example 2) and check it on the Activity tab.',
      'Turn off delivery-app notifications. Offers and "you might like" pushes start most orders.',
      'Cook in batches on Sunday (dal, rice, sabzi, parathas) so a home meal is always faster than ordering.',
      'Carry lunch to work 3 days a week. At ₹200 a meal saved, that is around ₹2,400 a month.',
      'Paid memberships (Swiggy One, Zomato Gold) only pay off if you order a lot, which is the habit you are trying to cut.',
      'Ordering anyway? Pick up yourself, skip add-ons, and order one shared dish instead of individual meals.',
    ] },
    { cat: 'groceries', icon: '🛒', title: 'Groceries', tips: [
      'One planned weekly shop with a list beats ten small 10-minute orders.',
      'Buy staples (atta, rice, dal, oil) monthly in bulk from DMart, a wholesale store or a local market.',
      'Compare the price per kg or litre, not the pack price.',
      'Never shop hungry, and never "just browse" quick-commerce apps.',
    ] },
    { cat: 'shopping', icon: '🛍️', title: 'Shopping', tips: [
      'Use the 72-hour rule for anything above ₹2,000.',
      'Delete saved cards from shopping apps. That one extra step stops many impulse buys.',
      'Unsubscribe from sale emails and mute app notifications, especially during big sale festivals.',
      'Think in "cost per use": a ₹3,000 pair of shoes worn 300 times beats a ₹1,000 pair worn 10 times.',
      'One in, one out: buy a new shirt, give away an old one.',
    ] },
    { cat: 'subs', icon: '🔁', title: 'Subscriptions', tips: [
      'Check every month: UPI app → Autopay/Mandates, and iPhone Settings → your name → Subscriptions.',
      'Keep one streaming service at a time. Watch what you want, cancel, and switch next month.',
      'Share family or duo plans with people you live with.',
      'Annual plans are cheaper only for things you use every week. Otherwise go monthly.',
      'Cancel free trials on day one. You still get the trial period.',
    ] },
    { cat: 'transport', icon: '🚕', title: 'Transport', tips: [
      'For daily commutes, a metro/bus pass or carpool costs far less than cabs.',
      'Compare Uber, Ola, Rapido and Namma Yatri before booking. Prices vary a lot.',
      'Leave 15 minutes earlier to avoid surge pricing.',
      'If you drive: correct tyre pressure and regular servicing improve mileage, and a FASTag avoids double toll.',
    ] },
    { cat: 'bills', icon: '💡', title: 'Bills and recharges', tips: [
      'Check your real mobile data use and move to a cheaper plan if you use less than you pay for.',
      'Long-validity or annual recharges usually cost less per month.',
      'Run the AC at 24–26°C with a fan. Each degree lower adds noticeably to the bill.',
      'Switch off geysers, chargers and set-top boxes at the wall when not in use.',
    ] },
    { cat: 'eatout', icon: '☕', title: 'Cafés and eating out', tips: [
      'A ₹250 coffee five days a week is about ₹5,000 a month. Make it a treat, not a routine.',
      'Plan outings instead of drifting into them. Fix a weekly "fun money" amount.',
      'Eat before you go out shopping or to the movies.',
    ] },
    { cat: 'rent', icon: '🏠', title: 'Rent and housing', tips: [
      'Housing is usually the biggest cost, so one change here beats a hundred skipped coffees.',
      'A common guide: keep rent under 30% of take-home pay.',
      'Sharing a flat with one or two people can cut rent by a third or more.',
      'At renewal, ask for a smaller increase than offered. Landlords often prefer a reliable tenant to an empty flat.',
      'Living near a metro line can make a slightly farther area cheaper overall, once you count commute costs.',
    ] },
    { cat: 'small', icon: '🪙', title: 'Small daily spends', tips: [
      'Small UPI payments are the hardest to notice. Give them a daily cap, for example ₹150.',
      'Carry a water bottle and a snack. That covers most small spends.',
      'Paste SMS daily for a week. Just seeing the list changes behaviour.',
    ] },
    { cat: 'betting', icon: '🎲', title: 'Betting, fantasy and trading tips', tips: [
      'Fantasy, rummy and betting apps are designed so that most players lose over time.',
      'SEBI\'s own studies found that about 9 in 10 individual F&O traders lost money. It is not a side income.',
      'Ignore "sure-shot" tips on Telegram, WhatsApp or Instagram. Guaranteed high returns are a classic scam sign.',
      'Uninstall, use self-exclusion, and move that money to a SIP or RD instead.',
    ] },
  ];

  const EARN = [
    { icon: '📈', title: 'Get paid what you are worth', summary: 'A salary increase is the biggest money lever a salaried person has.', steps: [
      'Keep a running "wins" note: projects shipped, money saved, problems solved, praise received.',
      'Check your market rate on AmbitionBox, Glassdoor, Levels.fyi or LinkedIn salary data for your role, city and experience.',
      'Ask before appraisal decisions are made, not after. Give a specific number and the reasons for it.',
      'If the answer is "not now", ask what exactly you would need to show, and by when.',
    ] },
    { icon: '🔄', title: 'Know your value by interviewing', summary: 'Job switches often bring a bigger jump than an annual hike.', steps: [
      'Keep your resume and LinkedIn updated every 6 months, even when you are happy.',
      'Take a few interviews a year. Even without switching, an offer letter gives you facts for salary talks.',
      'Compare full CTC: fixed pay, variable, joining bonus, ESOPs, insurance, notice period.',
      'Negotiate every offer. The first number is rarely the best one.',
    ] },
    { icon: '🎓', title: 'Upskill in what your field pays for', summary: 'Learn the skill one level above your current role.', steps: [
      'Look at job posts one level above yours: which skills and certificates come up again and again?',
      'Ask your company about a learning budget or course reimbursement. Many have one.',
      'Spend 3–5 hours a week on it and share what you build. Visible skills get raises.',
    ] },
    { icon: '🧾', title: 'Keep more of your salary (tax)', summary: 'Every rupee of tax saved is a rupee earned.', steps: [
      'Each year, compare the old and new tax regimes on the Income Tax e-filing portal\'s calculator and pick the cheaper one.',
      'Ask HR which salary parts can reduce tax: employer NPS contribution, meal cards, phone/internet reimbursements, HRA (if you pay rent under the old regime).',
      'Submit investment and rent proofs on time so extra TDS is not cut from your salary.',
      'File your ITR on time, and claim any refund you are owed.',
    ] },
    { icon: '💼', title: 'Side income from your skills', summary: 'Start small: aim for ₹5,000 a month and grow from there.', steps: [
      'Freelance what you already do at work (design, code, writing, Excel, marketing, video editing) on weekends.',
      'Teach or tutor online: school subjects, coding, languages, exam prep.',
      'Read your employment contract first. Many companies have rules on moonlighting.',
      'Put side income straight into savings. Do not let it raise your spending.',
    ] },
    { icon: '🌱', title: 'Let your money grow', summary: 'Money sitting idle in a savings account loses value to inflation.', steps: [
      'Order matters: emergency fund → clear expensive debt → health and term insurance → long-term investing.',
      'For long-term goals, many people use a monthly SIP in a low-cost diversified index fund. PPF and EPF/VPF are lower-risk options.',
      'Keep short-term money (under 3 years) in FDs, RDs or other low-risk options, not in stocks.',
      'Avoid anything promising "guaranteed" high returns, and products you do not understand.',
      'This is general education, not personal investment advice. For a personal plan, talk to a SEBI-registered investment adviser.',
    ] },
    { icon: '🎁', title: 'Use benefits you already have', summary: 'Free money that salaried people often leave unclaimed.', steps: [
      'Claim every reimbursement your company allows (internet, phone, travel, books).',
      'Use the company health insurance and wellness benefits instead of paying yourself.',
      'If you use a credit card, pick one with cashback on what you already buy, and pay in full every month.',
      'Refer friends for jobs: many companies pay referral bonuses.',
    ] },
  ];

  const api = { METHODS, SAVE, EARN };
  root.BachatContent = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
