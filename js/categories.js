/* Bachat — categories and merchant rules (India) */
(function (root) {
  'use strict';

  // kind: spend (counts as expense) | save (money you kept) | transfer (ignored)
  // group: need | want | save | other | none   (used for the 50/30/20 split)
  // fixed: usually a once-a-month payment (rent, EMI…) — kept out of the daily pace
  const CATEGORIES = [
    { id: 'food',      name: 'Food delivery',        icon: '🛵', kind: 'spend', group: 'want' },
    { id: 'eatout',    name: 'Eating out & cafés',   icon: '☕', kind: 'spend', group: 'want' },
    { id: 'groceries', name: 'Groceries',            icon: '🛒', kind: 'spend', group: 'need' },
    { id: 'shopping',  name: 'Shopping',             icon: '🛍️', kind: 'spend', group: 'want' },
    { id: 'transport', name: 'Transport & fuel',     icon: '🚕', kind: 'spend', group: 'need' },
    { id: 'travel',    name: 'Travel & stays',       icon: '✈️', kind: 'spend', group: 'want' },
    { id: 'bills',     name: 'Bills & recharges',    icon: '💡', kind: 'spend', group: 'need', fixed: true },
    { id: 'subs',      name: 'Subscriptions',        icon: '🔁', kind: 'spend', group: 'want', fixed: true },
    { id: 'rent',      name: 'Rent & home',          icon: '🏠', kind: 'spend', group: 'need', fixed: true },
    { id: 'emi',       name: 'EMI & loans',          icon: '🏦', kind: 'spend', group: 'need', fixed: true },
    { id: 'insurance', name: 'Insurance',            icon: '🛡️', kind: 'spend', group: 'need', fixed: true },
    { id: 'health',    name: 'Health & fitness',     icon: '💊', kind: 'spend', group: 'need' },
    { id: 'education', name: 'Education & books',    icon: '📚', kind: 'spend', group: 'need' },
    { id: 'fun',       name: 'Movies & entertainment', icon: '🎬', kind: 'spend', group: 'want' },
    { id: 'personal',  name: 'Personal care',        icon: '💇', kind: 'spend', group: 'want' },
    { id: 'betting',   name: 'Betting & fantasy apps', icon: '🎲', kind: 'spend', group: 'want' },
    { id: 'gifts',     name: 'Gifts & donations',    icon: '🎁', kind: 'spend', group: 'want' },
    { id: 'people',    name: 'Sent to people',       icon: '👥', kind: 'spend', group: 'other' },
    { id: 'cash',      name: 'Cash withdrawal',      icon: '🏧', kind: 'spend', group: 'other' },
    { id: 'other',     name: 'Other',                icon: '📦', kind: 'spend', group: 'other' },
    { id: 'invest',    name: 'Savings & investments', icon: '📈', kind: 'save', group: 'save' },
    { id: 'transfer',  name: 'Card bill / own transfer', icon: '🔄', kind: 'transfer', group: 'none' },
  ];

  const INCOME_CATEGORIES = [
    { id: 'salary',       name: 'Salary',               icon: '💼', kind: 'income' },
    { id: 'refund',       name: 'Refund & cashback',    icon: '↩️', kind: 'income' },
    { id: 'interest',     name: 'Interest',             icon: '🏦', kind: 'income' },
    { id: 'received',     name: 'Received from people', icon: '📥', kind: 'income' },
    { id: 'income_other', name: 'Other income',         icon: '➕', kind: 'income' },
    { id: 'transfer',     name: 'Card bill / own transfer', icon: '🔄', kind: 'transfer' },
  ];

  const BY_ID = {};
  CATEGORIES.concat(INCOME_CATEGORIES).forEach(c => { if (!BY_ID[c.id]) BY_ID[c.id] = c; });

  // Matched against the cleaned merchant name. Order matters: specific before generic.
  const MERCHANT_RULES = [
    ['invest', /zerodha|groww|upstox|kuvera|paytm ?money|angel ?(one|broking)|indmoney|et ?money|smallcase|\biccl\b|indian clearing|bse ?star|mutual ?fund|\bmf\b|\bsip\b|\bnps\b|\bppf\b|recurring deposit|fixed deposit|\bfd\b|\brd\b|coin by zerodha|\bcams\b|kfin|\bdhan\b|sovereign gold|digital gold|safegold|jar app|\bjar\b/],
    ['transfer', /credit ?card|card ?bill|cc ?(bill|payment|pay)|\bcred\b|cred ?club|self ?transfer|own account|to self|^self$/],
    ['betting', /dream ?11|my ?11 ?circle|\bmpl\b|winzo|rummy|poker|\bstake\b|1xbet|betway|parimatch|fantasy|junglee|\ba23\b|gamezy|howzat|probo|zupee|pokerbaazi|adda52|spartan ?poker|lottery|satta|casino|\bbet\b/],
    ['groceries', /instamart|blinkit|grofers|zepto|big ?basket|bbnow|\bbb ?now|dmart|d ?mart|avenue supermarts|jiomart|reliance (fresh|smart|retail)|smart ?bazaar|more retail|more supermarket|spencer|nature'?s basket|milkbasket|country ?delight|grocer|kirana|supermarket|hypermarket|vegetable|sabzi|fruits|dairy|fresh ?to ?home|licious|amul|mother ?dairy|ratnadeep|star ?bazaar|vishal mega/],
    ['food', /swiggy|zomato|eatsure|domino|pizza ?hut|\bkfc\b|mcdonald|burger ?king|faasos|box ?8|behrouz|oven ?story|eat ?club|magicpin|wow ?momo|subway|taco ?bell|la ?pino|rebel ?foods|freshmenu|biryani by kilo|lunchbox/],
    ['eatout', /starbucks|chaayos|third ?wave|blue ?tokai|cafe|caf[eé]|coffee|\bccd\b|haldiram|barbeque|restaurant|resto\b|dhaba|bakery|bakers|\bchai\b|tea ?(stall|point|post|house)|juice|sweets|mithai|biryani|food ?court|canteen|\bmess\b|\bbrew|\bpub\b|\bbar\b|bistro|eatery|kitchen|udupi|darshini|tiffin|chaat|ice ?cream|naturals ice/],
    ['subs', /netflix|spotify|hotstar|jio ?cinema|prime ?video|amazon ?prime|youtube|google ?one|google ?play|apple\.com|apple ?services|apple ?media|icloud|itunes|sony ?liv|zee ?5|openai|chatgpt|anthropic|claude|microsoft|office ?365|linkedin|swiggy ?one|zomato ?gold|audible|kindle unlimited|gaana|wynk|jio ?saavn|canva|notion|adobe|aha ?video|sun ?nxt|mx ?player|discovery|lionsgate|crunchyroll|tinder|bumble|hinge/],
    ['travel', /irctc|makemytrip|make my trip|\bmmt\b|goibibo|cleartrip|ixigo|redbus|abhibus|indigo|interglobe|air ?india|akasa|spicejet|vistara|\boyo\b|airbnb|booking\.com|agoda|treebo|fab ?hotel|hotel|resort|zostel|yatra|easemytrip|thomas cook|railway|rail ?yatri/],
    ['transport', /uber|\bola\b|olacabs|ola cabs|rapido|namma ?yatri|blu ?smart|\bmetro\b|dmrc|bmrcl|mmrcl|mmopl|fastag|\btoll\b|petrol|diesel|fuel|indian ?oil|\biocl\b|\bhpcl\b|\bbpcl\b|bharat ?petroleum|hindustan ?petroleum|\bshell\b|nayara|parking|auto ?rickshaw|yulu|bounce|\bbus\b|bmtc|best ?undertaking|ksrtc|msrtc|tsrtc|apsrtc|\bcab\b|taxi|car ?wash|service ?cent|tyre|motors/],
    ['bills', /electricity|bescom|tata ?power|adani ?(electricity|energy)|msedcl|mahadiscom|torrent ?power|\bbses\b|tneb|tangedco|\bkseb\b|\bcesc\b|uppcl|jvvnl|\bbill ?desk|billdesk|water ?(bill|board|supply)|piped ?gas|indane|hp ?gas|bharat ?gas|mahanagar ?gas|\bigl\b|gas ?bill|airtel|\bjio\b|reliance ?jio|vodafone|\bvi\b|bsnl|act ?fibernet|hathway|excitel|broadband|fiber|fibre|recharge|postpaid|prepaid|\bdth\b|tata ?play|tata ?sky|dish ?tv|d2h|sun ?direct|\bbbps\b|bill ?pay|electric/],
    ['rent', /\brent\b|rental|nobroker|no ?broker|housing\.com|nestaway|stanza|zolo|colive|maintenance|society|apartment|landlord|\bpg\b|paying guest|hostel|mygate|adda\b|furlenco|rentomojo/],
    ['emi', /\bemi\b|\bloan\b|bajaj ?fin|home ?credit|hdb ?fin|tata ?capital|lazypay|\bsimpl\b|slice|kreditbee|\bnavi\b|money ?view|zestmoney|\bfibe\b|early ?salary|cashe|mpokket|paysense|dhani|muthoot|manappuram|lending|finance ltd|fincorp/],
    ['insurance', /insurance|\blic\b|lic ?of ?india|policy ?bazaar|hdfc ?life|icici ?pru|sbi ?life|max ?life|star ?health|care ?health|niva ?bupa|acko|go ?digit|tata ?aig|bajaj ?allianz|premium|assurance/],
    ['health', /pharma|chemist|medical|medicos|apollo|medplus|\b1 ?mg\b|pharmeasy|netmeds|hospital|clinic|practo|diagnostic|path ?lab|lal ?path|thyrocare|dental|doctor|\bdr\b|cult\.?fit|cultfit|\bgym\b|fitness|healthify|yoga|physio|wellness|optical/],
    ['fun', /bookmyshow|\bpvr\b|inox|cinepolis|district|paytm ?insider|insider\.in|steam|playstation|xbox|nintendo|epic ?games|cinema|movie|concert|bowling|smaaash|timezone|wonderla|imagica|gaming|games/],
    ['personal', /urban ?company|urbanclap|salon|\bspa\b|barber|parlou?r|naturals|lakme|toni ?& ?guy|grooming|enrich|jawed habib|laundry|dry ?clean/],
    ['education', /udemy|coursera|unacademy|byju|vedantu|physics ?wallah|\bpw\b|upgrad|simplilearn|great ?learning|scaler|school|college|university|tuition|coaching|academy|institute|course|\bbooks?\b|kindle|\bexam\b|\bfees?\b|crossword|sapna book/],
    ['gifts', /donat|temple|church|mosque|masjid|gurudwara|charity|give ?india|ketto|milaap|\bgift|ferns ?n ?petals|\bigp\b|archies|trust\b/],
    ['shopping', /amazon|amzn|flipkart|myntra|ajio|meesho|nykaa|tata ?cliq|croma|reliance ?digital|vijay ?sales|decathlon|ikea|lenskart|firstcry|snapdeal|\bh ?& ?m\b|\bzara\b|uniqlo|westside|\btrends\b|max ?fashion|pantaloons|lifestyle|shoppers ?stop|bewakoof|souled ?store|\bboat\b|purplle|mamaearth|apple ?store|\bmall\b|fashion|footwear|electronics|mobiles|bata|puma|nike|adidas|\bzudio\b|tanishq|jewel|textile|garment|saree|boutique|stationery|gift ?shop/],
    ['cash', /\batm\b|cash ?withdraw|cash ?wdl|\bnfs\b/],
  ];

  // Matched against the full SMS text when the merchant name told us nothing.
  const BODY_RULES = [
    ['transfer', /(payment|paid|amount).{0,40}(towards|to|for) (your )?(\w+ )?(bank )?credit ?card|credit ?card (bill|payment|dues)|\bcc ?bill\b|own a\/?c|self ?transfer|to self\b/],
    ['cash', /\batm\b|cash withdrawal|withdrawn at|cash wdl|\bnfs\b/],
    ['invest', /\biccl\b|mutual fund|\bsip\b|indian clearing|bse ?star|\bnps\b|ppf a\/?c|recurring deposit|\brd (a\/?c|instal)|fixed deposit|\bfd (a\/?c|booked|created)/],
    ['emi', /\bemi\b|loan (a\/?c|account|repayment|instal)/],
    ['insurance', /insurance premium|policy (no|premium)/],
    ['subs', /\bsubscription\b|\bmembership\b|\bauto-?renew/],
  ];

  const BUSINESS_WORDS = /\b(store|stores|mart|enterprises?|traders?|trading|services?|pvt|private|ltd|limited|llp|foods?|retail|solutions?|technolog\w*|india|shop|shoppe|general|medical|cent(er|re)|hotel|restaurant|agency|agencies|kirana|super|bazaa?r|motors?|automobiles?|petroleum|fuels?|station|hospital|clinic|pharmacy|bakery|bakers|sweets|corporation|corp|company|industries|international|global|digital|online|payments?|bank|ventures|associates|brothers|bros|sons|collection|fashion|textiles?|garments?|jewell?ers?|electronics|mobiles?|telecom|communications?|cafe|kitchen|dhaba|bhandar|udyog|works|merchant|qr|paytm|phonepe|gpay|bharatpe|razorpay|payu|cashfree|billdesk|ccavenue|infotech|systems|studio|house|point|world|hub|express|depot|emporium|plaza|mall|market|farm|dairy|traders|wala|wale)\b/i;

  function looksLikePerson(name) {
    if (!name) return false;
    const n = name.trim();
    if (BUSINESS_WORDS.test(n)) return false;
    const words = n.split(/\s+/).filter(Boolean);
    if (words.length < 2 || words.length > 4) return false;
    return words.every(w => /^[a-z][a-z.']*$/i.test(w) && w.replace(/[.']/g, '').length >= 1);
  }

  function matchRules(rules, s) {
    for (const [cat, re] of rules) if (re.test(s)) return cat;
    return null;
  }

  function incomeCategory(info) {
    const low = (info.text || '').toLowerCase();
    const m = (info.merchant || '').toLowerCase();
    if (/refund|reversal|reversed|cash ?back|credited back|chargeback/.test(low)) return 'refund';
    if (/\bsalary\b|\bsal\b|payroll|sal ?cr|salary credit|\bsalaries\b/.test(low + ' ' + m)) return 'salary';
    if (/\binterest\b|int\.? ?pd|int\.? ?cr|\bint ?credit|sb ?int/.test(low)) return 'interest';
    if (matchRules([BODY_RULES[0]], low)) return 'transfer';
    if (info.income && info.amount >= info.income * 0.6 && /neft|imps|rtgs|ach|nach/.test(low)) return 'salary';
    if (info.isPhone || info.isPerson || looksLikePerson(info.merchant)) return 'received';
    return /neft|imps|rtgs/.test(low) ? 'income_other' : 'received';
  }

  /**
   * Pick a category for a parsed transaction.
   * info: { merchant, merchantKey, text, dir, mode, isPhone, isQR, isPerson, amount, income }
   * userRules: { [merchantKey]: categoryId } — choices the user made before win.
   */
  function categorize(info, userRules) {
    const key = info.merchantKey;
    if (userRules && key && userRules[key + '|' + info.dir]) return userRules[key + '|' + info.dir];
    if (info.dir === 'in') return incomeCategory(info);

    const m = (info.merchant || '').toLowerCase();
    const low = (info.text || '').toLowerCase();
    if (info.mode === 'ATM') return 'cash';
    const byBody0 = matchRules(BODY_RULES.slice(0, 2), low); // card bill / cash beat merchant names
    if (byBody0) return byBody0;
    const byName = matchRules(MERCHANT_RULES, m);
    if (byName) return byName;
    const byBody = matchRules(BODY_RULES, low);
    if (byBody) return byBody;
    if (info.isPhone || info.isPerson || looksLikePerson(info.merchant)) return 'people';
    return 'other';
  }

  function merchantKeyOf(name) {
    return String(name || '').toLowerCase().replace(/[^a-z0-9]+/g, '').slice(0, 24);
  }

  const api = { CATEGORIES, INCOME_CATEGORIES, BY_ID, categorize, merchantKeyOf, looksLikePerson };
  root.BachatCategories = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
