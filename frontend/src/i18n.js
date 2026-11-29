// Languages, UI strings and spoken reply templates.
// UI copy ships in Hinglish ('hi') and English ('en'). All 11 languages set the speech-recognition locale;
// languages without their own UI copy yet fall back to English text (add more dictionaries below).
import { qtyLabel, qtyLabelHi, rupee, num } from './lib/format.js';

export const LANGS = [
  { code: 'hi', native: 'हिन्दी', en: 'Hindi', stt: 'hi-IN', script: 'deva' },
  { code: 'en', native: 'English', en: 'Angrezi', stt: 'en-IN', script: 'latn' },
  { code: 'mr', native: 'मराठी', en: 'Marathi', stt: 'mr-IN', script: 'deva' },
  { code: 'gu', native: 'ગુજરાતી', en: 'Gujarati', stt: 'gu-IN', script: 'gujr' },
  { code: 'bn', native: 'বাংলা', en: 'Bengali', stt: 'bn-IN', script: 'beng' },
  { code: 'ta', native: 'தமிழ்', en: 'Tamil', stt: 'ta-IN', script: 'taml' },
  { code: 'te', native: 'తెలుగు', en: 'Telugu', stt: 'te-IN', script: 'telu' },
  { code: 'kn', native: 'ಕನ್ನಡ', en: 'Kannada', stt: 'kn-IN', script: 'knda' },
  { code: 'ml', native: 'മലയാളം', en: 'Malayalam', stt: 'ml-IN', script: 'mlym' },
  { code: 'pa', native: 'ਪੰਜਾਬੀ', en: 'Punjabi', stt: 'pa-IN', script: 'guru' },
  { code: 'or', native: 'ଓଡ଼ିଆ', en: 'Odia', stt: 'or-IN', script: 'orya' },
];

export const uiLang = (code) => (['hi', 'mr', 'pa'].includes(code) ? 'hi' : code === 'en' ? 'en' : 'en');
export const sttLocale = (code) => LANGS.find((l) => l.code === code)?.stt || 'hi-IN';

const UI = {
  hi: {
    tagline: 'Bolo aur dukaan\nchal padi.',
    welcomeSub: 'Aapki dukaan ka smart assistant. Billing, stock aur udhaar — sab kuch sirf aapki awaaz se.',
    start: 'Shuru Karein', haveAccount: 'Already have an account?', login: 'Login',
    langTitle: 'Aap kis bhasha mein baat karna pasand karenge?', langSub: 'Kaho Kirana aapki bhasha samajhne ki koshish karega.',
    primaryLang: 'Mukhya bhasha', secondaryLang: 'Doosri bhasha (optional)', langNote: 'Baad mein Settings se kabhi bhi badal sakte hain.',
    next: 'Aage Badhein', skip: 'Skip', back: 'Peeche',
    intro1: 'Bas boliye, bill ban jayega.', intro1Sub: 'Grahak ko saaman dete-dete boliye. Kaho Kirana bill banata hai, total jodta hai aur bolkar sunata bhi hai.',
    intro2: 'Ab udhaar ka hisaab hamesha clear.', intro2Sub: 'Har udhaar turant khate mein. Grahak ko WhatsApp par pyaar se yaad dilayein — sirf aapki marzi se.',
    intro3: 'Stock khatam hone se pehle pata chalega.', intro3Sub: 'Kam stock aur expiry ki chetavani pehle hi. Aap “Haan” kahein, tabhi order jayega.',
    shopTitle: 'Aapki dukaan ke baare mein batayein.', shopSub: 'Bas 3 cheezein. Boliye ya type karein.',
    shopName: 'Dukaan ka naam', shopNamePh: 'jaise: Sharma General Store', ownerName: 'Aapka naam', ownerPh: 'jaise: Rakesh Sharma',
    mobile: 'Mobile number', mobileHelp: 'Grahakon ko WhatsApp bill isi number se jayega.', address: 'Pata', optional: '(optional)', addressPh: 'Gali, mohalla, shehar',
    voiceTip: 'Tip: mic dabakar naam bol bhi sakte hain.', setupShop: 'Dukaan Set Karein', phoneInvalid: '10 ank ka mobile number daalein',
    micTitle: 'Ab Kaho Kirana se baat karein!', micSub: 'Billing aur dukaan ka hisaab awaaz se karne ke liye microphone permission zaroori hai.',
    micTrust1: 'Sirf tab sunega jab aap mic dabayenge.', micTrust2: 'Awaaz sirf hisaab ke liye use hogi.',
    micAllow: 'Microphone Allow Karein', micLater: 'Abhi nahi, type karke chalayein',
    micOkTitle: 'Microphone chalu ho gaya!', micOkSub: 'Ab aap bolkar bill, stock aur udhaar sambhal sakte hain.', micOkHear: 'Aapki awaaz aa rahi hai', micNoiseTip: 'Shor ho to phone ko muh ke thoda paas rakhein.',
    micNoTitle: 'Microphone band hai', micNoSub: 'Koi baat nahi! Aap type karke bhi chala sakte hain, ya in steps se mic chalu karein:',
    micStep1: 'Upar lock icon 🔒 par tap karein', micStep2: 'Permissions → Microphone kholein', micStep3: '“Allow” chunein, phir neeche button dabayein',
    retry: 'Phir se koshish karein', typeInstead: 'Type karke aage badhein',
    tryTitle: 'Chaliye, pehli baar baat karte hain!', tryLabel: 'TRY BOLIYE', tryPrompt: '“Do kilo atta aur ek Parle-G.”', listening: 'Sun raha hoon…', tapToStop: 'Bolna ho jaye to dobara tap karein', tapToSpeak: 'Mic dabakar boliye',
    tryGreat: 'Bahut badhiya!', tryUnderstood: 'Kaho Kirana aapki baat samajh gaya.', practiceBill: 'PRACTICE BILL', notSaved: 'Save nahi hoga', tryAgain: 'Phir se try karein', typeTry: 'Type karke try karein', correctionTip: 'Galti ho to bas boliye — “teen nahi, do packet”.',
    doneTitle: 'Aapki dukaan taiyaar hai!', doneSub: 'Ab aap apni dukaan ka hisaab sirf bolkar sambhal sakte hain.', shop: 'Dukaan', language: 'Bhasha', assistant: 'Voice assistant', ready: 'Taiyaar hai', openShop: 'Meri Dukaan Kholein',
    namaste: 'Namaste', todaySales: 'Aaj ki bikri', bills: 'bills', cash: 'Cash', upi: 'UPI', udhaar: 'Udhaar', attention: 'Dhyan dein', allGood: 'Sab theek hai. Koi chetavani nahi.',
    onlyLeft: (n) => `Sirf ${n} bache`, orderQ: (q) => `${q} order karein?`, order: 'Order', willExpire: (n) => `${n} cheezein expire hongi`, inDays: '7 din mein', duesLabel: (t) => `${t} udhaar baaki`, duesSub: (n) => `${n} grahak`,
    tryAsking: 'Poochh kar dekhiye', askSales: 'Aaj kitni bikri hui?', askLow: 'Kya khatam ho raha hai?', askBal: 'Sharma ji ka kitna baaki hai?', askExp: 'Kya expire hone wala hai?', typeHere: 'Type karein',
    navHome: 'Home', navBills: 'Bills', navSpeak: 'Boliye', navUdhaar: 'Udhaar', navStock: 'Stock',
    newBill: 'Naya Bill', heard: 'SUNA GAYA', billEmpty: 'Boliye, jaise: “Do kilo atta, ek Parle-G”', total: 'Total', items: (n) => `${n} ${n === 1 ? 'cheez' : 'cheezein'}`, changed: 'Badla gaya', checkQty: 'Matra check karein', lowStockFlag: 'Stock kam',
    payHow: 'Payment kaise hua?', sayCredit: 'Ya boliye: “Sharma ji ke khate mein likh do”', typePh: 'Ya yahan type karein…', send: 'Bhejein',
    billSaved: 'Bill save ho gaya', clearBill: 'Saaf karein', sendBillWa: 'WhatsApp par bill bhejein', startNew: 'Naya bill',
    confirmCredit: 'Udhaar confirm karein', checkOnce: 'Save karne se pehle ek baar dekh lein', change: 'Badlein', prevDue: 'Pehle baaki', thisBill: 'Is bill ka udhaar', newDue: 'Ab kul baaki', sayYesNo: 'Boliye “Haan” ya “Nahi”', no: 'Nahi', yesWrite: 'Haan, likh do',
    confirmPayment: 'Jama confirm karein', thisPayment: 'Yeh jama', yesPayment: 'Haan, jama karo', whoPayment: 'Kis grahak ne paise diye?', unclear: 'Yeh hissa samajh nahi aaya',
    orderTitle: 'Order bhejein?', orderTo: 'Distributor', yesSend: 'Haan, bhej do', remindTitle: 'Yaad dilayein?', yesRemind: 'Haan, bhejo', undoTitle: 'Cancel karein?', yesUndo: 'Haan, cancel karo',
    newCustTitle: 'Naya grahak jodein?', yesAdd: 'Haan, jodo', priceTitle: 'Price batayein', priceSub: 'Yeh product list mein nahi hai. Price bolein ya likhein.', add: 'Jodein',
    whoTitle: 'Kis ke khate mein?', whichTitle: 'Kaunsa?', close: 'Band karein', openWa: 'WhatsApp kholein',
    udhaarTitle: 'Udhaar', totalDue: 'Kul baaki', remindAll: 'Yaad dilayein (₹500+)', remind: 'Yaad dilayein', noDue: 'Koi baaki nahi', udhaarHint: 'Boliye: “Sharma ji ka kitna baaki hai?” ya “Sharma ji ne 200 diye”', jama: 'Jama', paymentAmountTitle: 'Jama kitna?', paymentAmountSub: 'Grahak ne kitne paise diye? Bolein ya likhein.',
    stockTitle: 'Stock', lowStock: 'Kam stock', expiring: 'Expire hone wala', allItems: 'Saara saaman', stockHint: 'Boliye: “Distributor se 2 peti Maggi aayi, 1300 rupaye”', left: 'bache',
    billsTitle: 'Aaj ke bills', noBills: 'Aaj abhi tak koi bill nahi.', undoLast: 'Pichla cancel karein',
    settings: 'Settings', voiceReplies: 'Bolkar jawab', shopId: 'Shop ID (doosre phone par login ke liye)', resetDemo: 'Demo data reset karein', redoOnboarding: 'Onboarding phir se', resetDone: 'Demo data reset ho gaya',
    loginTitle: 'Login', loginSub: 'Apna Shop ID daalein (Settings mein milega).', loginBtn: 'Login karein', loginFail: 'Shop nahi mila', micUnsupported: 'Is browser mein mic nahi chalega — type karein. (Chrome best hai)', sttFallback: 'Server sun nahi paya — ab browser se sunenge. Phir se mic dabayein.',
    offline: 'Network mein dikkat', answer: 'Jawab',
  },
  en: {
    tagline: 'Just speak.\nYour shop runs.',
    welcomeSub: 'Your shop’s smart assistant. Billing, stock and credit — all with your voice.',
    start: 'Get Started', haveAccount: 'Already have an account?', login: 'Login',
    langTitle: 'Which language would you like to speak?', langSub: 'Kaho Kirana will try to understand your language.',
    primaryLang: 'Main language', secondaryLang: 'Second language (optional)', langNote: 'You can change this anytime in Settings.',
    next: 'Continue', skip: 'Skip', back: 'Back',
    intro1: 'Just speak, the bill is ready.', intro1Sub: 'Speak while you serve. Kaho Kirana writes the bill, adds the total and reads it back.',
    intro2: 'Credit, always clear.', intro2Sub: 'Every credit goes straight to the customer’s account. Send polite WhatsApp reminders — only when you choose.',
    intro3: 'Know before stock runs out.', intro3Sub: 'Early warnings for low stock and expiry. Orders go only after you say “Yes”.',
    shopTitle: 'Tell us about your shop.', shopSub: 'Just 3 things. Speak or type.',
    shopName: 'Shop name', shopNamePh: 'e.g. Sharma General Store', ownerName: 'Your name', ownerPh: 'e.g. Rakesh Sharma',
    mobile: 'Mobile number', mobileHelp: 'WhatsApp bills go to customers from this number.', address: 'Address', optional: '(optional)', addressPh: 'Street, area, city',
    voiceTip: 'Tip: tap the mic to say a name instead.', setupShop: 'Set Up Shop', phoneInvalid: 'Enter a 10-digit mobile number',
    micTitle: 'Now talk to Kaho Kirana!', micSub: 'Microphone permission is needed to run billing and accounts by voice.',
    micTrust1: 'Listens only when you tap the mic.', micTrust2: 'Your voice is used only for your accounts.',
    micAllow: 'Allow Microphone', micLater: 'Not now, I’ll type',
    micOkTitle: 'Microphone is on!', micOkSub: 'You can now run bills, stock and credit by voice.', micOkHear: 'We can hear you', micNoiseTip: 'In a noisy shop, hold the phone a little closer.',
    micNoTitle: 'Microphone is off', micNoSub: 'No problem! You can type instead, or turn the mic on with these steps:',
    micStep1: 'Tap the lock icon 🔒 in the address bar', micStep2: 'Open Permissions → Microphone', micStep3: 'Choose “Allow”, then tap the button below',
    retry: 'Try again', typeInstead: 'Continue by typing',
    tryTitle: 'Let’s talk for the first time!', tryLabel: 'TRY SAYING', tryPrompt: '“Two kilo atta and one Parle-G.”', listening: 'Listening…', tapToStop: 'Tap again when you finish', tapToSpeak: 'Tap the mic and speak',
    tryGreat: 'Great!', tryUnderstood: 'Kaho Kirana understood you.', practiceBill: 'PRACTICE BILL', notSaved: 'Not saved', tryAgain: 'Try again', typeTry: 'Type to try', correctionTip: 'Made a mistake? Just say “not three, two packets”.',
    doneTitle: 'Your shop is ready!', doneSub: 'Now you can manage your shop just by speaking.', shop: 'Shop', language: 'Language', assistant: 'Voice assistant', ready: 'Ready', openShop: 'Open My Shop',
    namaste: 'Namaste', todaySales: 'Today’s sales', bills: 'bills', cash: 'Cash', upi: 'UPI', udhaar: 'Credit', attention: 'Needs attention', allGood: 'All good. No warnings.',
    onlyLeft: (n) => `Only ${n} left`, orderQ: (q) => `Order ${q}?`, order: 'Order', willExpire: (n) => `${n} items expiring`, inDays: 'in 7 days', duesLabel: (t) => `${t} credit due`, duesSub: (n) => `${n} customers`,
    tryAsking: 'Try asking', askSales: 'How much did I sell today?', askLow: 'What is running out?', askBal: 'How much does Sharma ji owe?', askExp: 'What is expiring?', typeHere: 'Type',
    navHome: 'Home', navBills: 'Bills', navSpeak: 'Speak', navUdhaar: 'Credit', navStock: 'Stock',
    newBill: 'New Bill', heard: 'HEARD', billEmpty: 'Say, e.g. “Two kilo atta, one Parle-G”', total: 'Total', items: (n) => `${n} ${n === 1 ? 'item' : 'items'}`, changed: 'Changed', checkQty: 'Check quantity', lowStockFlag: 'Low stock',
    payHow: 'How was it paid?', sayCredit: 'Or say: “Put it on Sharma ji’s account”', typePh: 'Or type here…', send: 'Send',
    billSaved: 'Bill saved', clearBill: 'Clear', sendBillWa: 'Send bill on WhatsApp', startNew: 'New bill',
    confirmCredit: 'Confirm credit', checkOnce: 'Check once before saving', change: 'Change', prevDue: 'Previous due', thisBill: 'This bill on credit', newDue: 'New total due', sayYesNo: 'Say “Yes” or “No”', no: 'No', yesWrite: 'Yes, add it',
    confirmPayment: 'Confirm payment', thisPayment: 'Payment received', yesPayment: 'Yes, record it', whoPayment: 'Which customer paid?', unclear: 'Could not understand this part',
    orderTitle: 'Send order?', orderTo: 'Distributor', yesSend: 'Yes, send', remindTitle: 'Send reminders?', yesRemind: 'Yes, send', undoTitle: 'Cancel this?', yesUndo: 'Yes, cancel',
    newCustTitle: 'Add new customer?', yesAdd: 'Yes, add', priceTitle: 'Tell the price', priceSub: 'This product is not in the list. Say or type the price.', add: 'Add',
    whoTitle: 'Whose account?', whichTitle: 'Which one?', close: 'Close', openWa: 'Open WhatsApp',
    udhaarTitle: 'Credit', totalDue: 'Total due', remindAll: 'Remind (₹500+)', remind: 'Remind', noDue: 'Nothing due', udhaarHint: 'Say: “How much does Sharma ji owe?” or “Sharma ji paid 200”', jama: 'Record payment', paymentAmountTitle: 'Payment amount', paymentAmountSub: 'How much did the customer pay? Say or type it.',
    stockTitle: 'Stock', lowStock: 'Low stock', expiring: 'Expiring soon', allItems: 'All items', stockHint: 'Say: “2 boxes of Maggi arrived, 1300 rupees”', left: 'left',
    billsTitle: 'Today’s bills', noBills: 'No bills yet today.', undoLast: 'Cancel last action',
    settings: 'Settings', voiceReplies: 'Spoken replies', shopId: 'Shop ID (to log in on another phone)', resetDemo: 'Reset demo data', redoOnboarding: 'Redo onboarding', resetDone: 'Demo data reset',
    loginTitle: 'Login', loginSub: 'Enter your Shop ID (find it in Settings).', loginBtn: 'Log in', loginFail: 'Shop not found', micUnsupported: 'Mic is not available in this browser — please type. (Chrome works best)', sttFallback: 'Server could not hear that — using browser speech now. Tap the mic again.',
    offline: 'Network problem', answer: 'Answer',
  },
};

export const strings = (ul) => UI[ul] || UI.en;

// Spoken replies: { text (shown, Latin), say (Devanagari for Hindi voices) }
const pn = (p, ul) => (ul === 'hi' ? p.name_en : p.name_en);
const ph = (p) => p.name_hi || p.name_en;
const list = (arr) => arr.slice(0, 3).join(', ');

export function replies(ul) {
  if (ul === 'hi') {
    return {
      itemsTotal: (n, total) => ({ text: `${n} ${n === 1 ? 'cheez' : 'cheezein'}, total ${rupee(total)}. Theek hai?`, say: `${n} ${n === 1 ? 'चीज़' : 'चीज़ें'}, टोटल ${num(total)} रुपये। ठीक है?` }),
      lowStockWarn: (p, stock) => ({ text: `${pn(p)} ka stock sirf ${num(stock)} hai.`, say: `${ph(p)} का स्टॉक सिर्फ ${num(stock)} है।` }),
      lineChanged: (l, total) => ({ text: `${l.name} ${qtyLabel(l, l.qty, 'hi')}. Naya total ${rupee(total)}.`, say: `${l.name_hi || l.name} ${qtyLabelHi(l, l.qty)}। नया टोटल ${num(total)} रुपये।` }),
      removed: (l, total) => ({ text: `${l.name} hata diya. Naya total ${rupee(total)}.`, say: `${l.name_hi || l.name} हटा दिया। नया टोटल ${num(total)} रुपये।` }),
      emptyBill: () => ({ text: 'Bill khaali hai. Pehle saaman boliye.', say: 'बिल खाली है। पहले सामान बोलिए।' }),
      paid: (method, total) => ({ text: `Bill save. ${rupee(total)} ${method === 'cash' ? 'cash' : 'UPI'} mein.`, say: `बिल सेव। ${num(total)} रुपये ${method === 'cash' ? 'कैश' : 'यूपीआई'} में।` }),
      confirmCredit: (c, total, after) => ({ text: `${c.name} ke khate mein ${rupee(total)} jodun? Ab kul baaki ${rupee(after)} hoga.`, say: `${c.name_hi || c.name} के खाते में ${num(total)} रुपये जोड़ूं? अब कुल बाकी ${num(after)} रुपये होगा। हाँ या नहीं बोलें।` }),
      creditAdded: (c, total) => ({ text: `${c.name} ke khate mein ${num(total)} jud gaye. Ab kul baaki ${num(c.balance)} rupaye.`, say: `${c.name_hi || c.name} के खाते में ${num(total)} जुड़ गए। अब कुल बाकी ${num(c.balance)} रुपये।` }),
      confirmPayment: (c, amount, after) => ({ text: `${c.name} ne ${rupee(amount)} diye? Ab kul baaki ${rupee(after)} hoga.`, say: `${c.name_hi || c.name} ने ${num(amount)} रुपये दिए? अब कुल बाकी ${num(after)} रुपये होगा। हाँ या नहीं बोलें।` }),
      paymentReceived: (c, amount, balance) => ({ text: `${c.name} ka ${num(amount)} jama. Ab kul baaki ${num(balance)} rupaye.`, say: `${c.name_hi || c.name} का ${num(amount)} जमा। अब कुल बाकी ${num(balance)} रुपये।` }),
      whoPayment: () => ({ text: 'Kis grahak ne paise diye?', say: 'किस ग्राहक ने पैसे दिए?' }),
      askPaymentAmount: (c) => ({ text: `${c.name} ne kitne paise diye?`, say: `${c.name_hi || c.name} ने कितने पैसे दिए?` }),
      askReorder: (p, qty) => ({ text: `${pn(p)} sirf ${num(p.stock)} bache hain. Distributor ko ${qtyLabel(p, qty, 'hi', { peti: true })} ka order bhejun?`, say: `${ph(p)} सिर्फ ${num(p.stock)} बचे हैं। डिस्ट्रीब्यूटर को ${qtyLabelHi(p, qty, { peti: true })} का ऑर्डर भेजूं?` }),
      allStockOk: () => ({ text: 'Sab stock theek hai.', say: 'सब स्टॉक ठीक है।' }),
      orderOpened: () => ({ text: 'Order WhatsApp par taiyaar hai.', say: 'ऑर्डर व्हाट्सऐप पर तैयार है।' }),
      askRemind: (n, min) => ({ text: `${n} grahakon ka ${rupee(min)} se zyada baaki hai. Sabko yaad dilaun?`, say: `${n} ग्राहकों का ${num(min)} रुपये से ज़्यादा बाकी है। सबको याद दिलाऊं?` }),
      noDues: (min) => ({ text: `Kisi ka ${rupee(min)} se zyada baaki nahi hai.`, say: `किसी का ${num(min)} रुपये से ज़्यादा बाकी नहीं है।` }),
      remindersReady: (n) => ({ text: `${n} reminder taiyaar. Har naam par WhatsApp dabayein.`, say: `${n} रिमाइंडर तैयार। हर नाम पर व्हाट्सऐप दबाएं।` }),
      stockAdded: (p, qty, stock) => ({ text: `${pn(p)} ke ${num(qty)} packet jud gaye. Ab stock ${num(stock)}.`, say: `${ph(p)} के ${num(qty)} पैकेट जुड़ गए। अब स्टॉक ${num(stock)}।` }),
      sales: (d) => ({ text: `Aaj ${rupee(d.total)} ki bikri, ${d.count} bill.`, say: `आज ${num(d.total)} रुपये की बिक्री, ${d.count} बिल।` }),
      lowList: (items) => (items.length ? { text: `${items.length} cheezein kam hain: ${list(items.map((p) => p.name_en))}.`, say: `${items.length} चीज़ें कम हैं: ${list(items.map(ph))}।` } : { text: 'Sab stock theek hai.', say: 'सब स्टॉक ठीक है।' }),
      expList: (items) => (items.length ? { text: `${items.length} cheezein 7 din mein expire hongi: ${list(items.map((p) => p.name))}. Pehle inhe bechein.`, say: `${items.length} चीज़ें सात दिन में एक्सपायर होंगी: ${list(items.map((p) => p.name_hi || p.name))}। पहले इन्हें बेचें।` } : { text: 'Agle 7 din mein kuch expire nahi hoga.', say: 'अगले सात दिन में कुछ एक्सपायर नहीं होगा।' }),
      balance: (c) => ({ text: `${c.name} ka ${rupee(c.balance)} baaki hai.`, say: `${c.name_hi || c.name} का ${num(c.balance)} रुपये बाकी है।` }),
      dues: (items) => ({ text: `${items.length} grahakon par kul ${rupee(items.reduce((s, c) => s + c.balance, 0))} baaki.`, say: `${items.length} ग्राहकों पर कुल ${num(items.reduce((s, c) => s + c.balance, 0))} रुपये बाकी।` }),
      top: (items) => (items.length ? { text: `Is hafte sabse zyada: ${list(items.map((i) => i.name))}.`, say: `इस हफ्ते सबसे ज़्यादा: ${list(items.map((i) => i.name_hi || i.name))}।` } : { text: 'Is hafte abhi koi bikri nahi.', say: 'इस हफ्ते अभी कोई बिक्री नहीं।' }),
      whichProduct: (ps) => ({ text: `${ps.map((p) => p.name_en).join(' ya ')}?`, say: `${ps.map(ph).join(' या ')}?` }),
      whichCustomer: (heard, cs) => ({ text: `${heard} naam ke ${cs.length} customer hain: ${cs.map((c) => c.name).join(' aur ')}. Kaun?`, say: `${heard} नाम के ${cs.length} ग्राहक हैं: ${cs.map((c) => c.name_hi || c.name).join(' और ')}। कौन?` }),
      whoCredit: () => ({ text: 'Kis ke khate mein likhun?', say: 'किसके खाते में लिखूं?' }),
      unknownProduct: () => ({ text: 'Yeh product list mein nahi hai. Price bolein to jod doon?', say: 'यह प्रोडक्ट लिस्ट में नहीं है। प्राइस बोलें तो जोड़ दूं?' }),
      unknownCustomer: (name) => ({ text: `${name} list mein nahi hain. Naya customer jodun?`, say: `${name} लिस्ट में नहीं हैं। नया ग्राहक जोड़ूं?` }),
      customerAdded: (name) => ({ text: `${name} jud gaye.`, say: `${name} जुड़ गए।` }),
      clarify: () => ({ text: 'Samajh nahi aaya, phir se bolein?', say: 'समझ नहीं आया, फिर से बोलें?' }),
      partialClarify: () => ({ text: 'Doosri cheez samajh nahi aayi, phir se bolein?', say: 'दूसरी चीज़ समझ नहीं आई, फिर से बोलें?' }),
      undoneDraft: (total) => ({ text: `Pichla badlav hata diya. Total ${rupee(total)}.`, say: `पिछला बदलाव हटा दिया। टोटल ${num(total)} रुपये।` }),
      confirmUndo: (desc) => ({ text: `${desc} cancel karun?`, say: `${desc} कैंसल करूं?` }),
      undone: (desc) => ({ text: `${desc} cancel ho gaya.`, say: `${desc} कैंसल हो गया।` }),
      nothingToUndo: () => ({ text: 'Cancel karne ko kuch nahi hai.', say: 'कैंसल करने को कुछ नहीं है।' }),
      cancelled: () => ({ text: 'Theek hai, rehne diya.', say: 'ठीक है, रहने दिया।' }),
      error: () => ({ text: 'Network mein dikkat. Phir se koshish karein.', say: 'नेटवर्क में दिक्कत। फिर से कोशिश करें।' }),
    };
  }
  return {
    itemsTotal: (n, total) => ({ text: `${n} ${n === 1 ? 'item' : 'items'}, total ${rupee(total)}. Okay?` }),
    lowStockWarn: (p, stock) => ({ text: `Only ${num(stock)} ${p.name_en} in stock.` }),
    lineChanged: (l, total) => ({ text: `${l.name}: ${qtyLabel(l, l.qty, 'en')}. New total ${rupee(total)}.` }),
    removed: (l, total) => ({ text: `Removed ${l.name}. New total ${rupee(total)}.` }),
    emptyBill: () => ({ text: 'The bill is empty. Say the items first.' }),
    paid: (method, total) => ({ text: `Bill saved. ${rupee(total)} by ${method === 'cash' ? 'cash' : 'UPI'}.` }),
    confirmCredit: (c, total, after) => ({ text: `Add ${rupee(total)} to ${c.name}'s account? New total due ${rupee(after)}. Say yes or no.` }),
    creditAdded: (c, total) => ({ text: `Added ${num(total)} to ${c.name}'s account. Total due now ${num(c.balance)} rupees.` }),
    confirmPayment: (c, amount, after) => ({ text: `${c.name} paid ${rupee(amount)}? New total due ${rupee(after)}. Say yes or no.` }),
    paymentReceived: (c, amount, balance) => ({ text: `Recorded ${num(amount)} payment from ${c.name}. Total due now ${num(balance)} rupees.` }),
    whoPayment: () => ({ text: 'Which customer paid?' }),
    askPaymentAmount: (c) => ({ text: `How much did ${c.name} pay?` }),
    askReorder: (p, qty) => ({ text: `Only ${num(p.stock)} ${p.name_en} left. Send an order for ${qtyLabel(p, qty, 'en', { peti: true })} to the distributor?` }),
    allStockOk: () => ({ text: 'All stock is fine.' }),
    orderOpened: () => ({ text: 'Order is ready on WhatsApp.' }),
    askRemind: (n, min) => ({ text: `${n} customers owe more than ${rupee(min)}. Send reminders to all?` }),
    noDues: (min) => ({ text: `Nobody owes more than ${rupee(min)}.` }),
    remindersReady: (n) => ({ text: `${n} reminders ready. Tap WhatsApp next to each name.` }),
    stockAdded: (p, qty, stock) => ({ text: `Added ${num(qty)} ${p.name_en}. Stock is now ${num(stock)}.` }),
    sales: (d) => ({ text: `Sales today: ${rupee(d.total)} from ${d.count} bills.` }),
    lowList: (items) => ({ text: items.length ? `${items.length} items are low: ${list(items.map((p) => p.name_en))}.` : 'All stock is fine.' }),
    expList: (items) => ({ text: items.length ? `${items.length} items expire within 7 days: ${list(items.map((p) => p.name))}. Sell these first.` : 'Nothing expires in the next 7 days.' }),
    balance: (c) => ({ text: `${c.name} owes ${rupee(c.balance)}.` }),
    dues: (items) => ({ text: `${items.length} customers owe ${rupee(items.reduce((s, c) => s + c.balance, 0))} in total.` }),
    top: (items) => ({ text: items.length ? `Top sellers this week: ${list(items.map((i) => i.name))}.` : 'No sales this week yet.' }),
    whichProduct: (ps) => ({ text: `${ps.map((p) => p.name_en).join(' or ')}?` }),
    whichCustomer: (heard, cs) => ({ text: `There are ${cs.length} customers called ${heard}: ${cs.map((c) => c.name).join(' and ')}. Which one?` }),
    whoCredit: () => ({ text: 'Whose account should I add it to?' }),
    unknownProduct: () => ({ text: 'This product is not in the list. Tell me the price and I’ll add it.' }),
    unknownCustomer: (name) => ({ text: `${name} is not in the list. Add as a new customer?` }),
    customerAdded: (name) => ({ text: `Added ${name}.` }),
    clarify: () => ({ text: 'Sorry, I didn’t catch that. Please say it again?' }),
    partialClarify: () => ({ text: 'I didn’t catch one item. Please say it again?' }),
    undoneDraft: (total) => ({ text: `Undid the last change. Total ${rupee(total)}.` }),
    confirmUndo: (desc) => ({ text: `Cancel ${desc}?` }),
    undone: (desc) => ({ text: `Cancelled ${desc}.` }),
    nothingToUndo: () => ({ text: 'Nothing to cancel.' }),
    cancelled: () => ({ text: 'Okay, cancelled.' }),
    error: () => ({ text: 'Network problem. Please try again.' }),
  };
}

export function reminderText(c, shopName, ul) {
  return ul === 'hi'
    ? `Namaste ${c.name}, ${shopName} mein aapke ${rupee(c.balance)} baaki hain. Suvidha ho to chuka dein. Dhanyavaad!`
    : `Hello ${c.name}, you have ${rupee(c.balance)} due at ${shopName}. Please pay when convenient. Thank you!`;
}

export function orderText(p, qty, shopName, ul) {
  const q = qtyLabel(p, qty, ul, { peti: true });
  return ul === 'hi' ? `Namaste, ${shopName} ke liye ${p.name_en} — ${q} bhej dijiye. Dhanyavaad.` : `Hello, please send ${q} of ${p.name_en} for ${shopName}. Thank you.`;
}

export function billText(bill, shopName, ul) {
  const lines = bill.items.map((l) => `• ${l.name} × ${num(l.qty)} = ${rupee(l.amount)}`).join('\n');
  const head = ul === 'hi' ? `${shopName} — Bill` : `${shopName} — Bill`;
  const due = bill.customer ? (ul === 'hi' ? `\nKul baaki: ${rupee(bill.customer.balance)}` : `\nTotal due: ${rupee(bill.customer.balance)}`) : '';
  return `${head}\n${lines}\nTotal: ${rupee(bill.total)}${due}\n— Kaho Kirana`;
}
