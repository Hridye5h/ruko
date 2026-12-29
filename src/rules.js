// Every warning sign Ruko knows. To add one, add an entry here and a message in
// data/messages.js that needs it.
//
//   weight  how strongly this sign alone suggests a scam. 5 is enough on its own
//           for a red result, 2 is enough for a yellow one (see engine.js).
//   any     patterns, tested on lowercased, cleaned-up text. Each looks inside
//           one sentence, so `near` never joins two unrelated sentences.
//   warns   true if a genuine safety notice uses the same words ("never share
//           your OTP"). Sentences that forbid the action are then skipped.
//   needs   the sentence must also match this.
//   unless  the sentence must not match this.

const near = (a, b, gap = 60) => `(?:${a}).{0,${gap}}(?:${b})`;
const either = (a, b, gap = 60) => `(?:${near(a, b, gap)}|${near(b, a, gap)})`;

const MONEY = String.raw`(?:rs\.?|inr|₹|\$|£|€)\s?\d|\d[\d,.]*\s?(?:rs\b|rupees?|rupaye|lakhs?|crores?|k\b|रुपये|रुपए|रु|लाख|करोड़|हज़ार|हजार)|\b\d{4,6}\b`;
const SECRET = String.raw`\bo\.?t\.?p\b|\bcvv\b|\bm?pin\b|passwords?\b|card (?:ka )?(?:number|details)|one[- ]time (?:password|code)|\d[- ]digit code|ओटीपी|पासवर्ड|सीवीवी|पिन`;
const GIVE = String.raw`\b(?:share|send|tell|give|provide|reply|forward|enter|submit|confirm|bata(?:o|iye|ye|na|do)?|bhej(?:o|iye|na|do)?)\b|बताएं|बताएँ|बताओ|बताइए|भेजें|भेजो|साझा करें|दें`;
const POLICE = String.raw`\bcbi\b|\bpolice\b|customs|narcotics|\bncb\b|enforcement directorate|\btrai\b|cyber ?(?:crime|cell)|supreme court|\bjudge\b|पुलिस|सीबीआई|कस्टम|साइबर`;
const THREAT = String.raw`arrest|warrant|illegal|drugs?\b|money launder|\bfir\b|legal action|court case|case (?:is |has been )?registered|गिरफ्तार|ड्रग्स|मनी लॉन्ड्रिंग|केस दर्ज|अवैध|वारंट`;
const ACCOUNT = String.raw`accounts?\b|\bcard\b|\bkyc\b|\bsim\b|\be-?sim\b|wallet|net ?banking|\bupi\b|\bpan\b|aadhaa?r|mobile numbers?|\bkhata\b|खाता|खाते|केवाईसी|सिम|कार्ड|आधार`;
const BLOCK = String.raw`\bblock(?:ed|ing)?\b|suspend|deactivat|disabled?\b|expired\b|will expire|disconnected|stop working|\bfrozen\b|\bband\b|बंद|ब्लॉक|निलंबित`;
const YOU = String.raw`\b(?:you|your|ur|aap|aapk[aei]|aapke|tumhar[aei])\b|आप`;
const PAY = String.raw`\bpay\b|\btransfer\b|\bdeposit\b|\bsend\b|\bg ?pay\b|\bjama kar|\bbhej\b|जमा कर|भेज|ट्रांसफर`;

export const rules = [
  {
    id: 'digital-arrest', weight: 5, warns: true, needs: YOU,
    any: [
      String.raw`(?:under|in|on|placed under) digital arrest|डिजिटल अरेस्ट में`,
      either(POLICE, THREAT, 120),
      near('arrest|warrant|गिरफ्तार', 'video call|skype|whatsapp call|वीडियो कॉल', 120),
      near('money launder|मनी लॉन्ड्रिंग', 'case|account|केस', 60),
    ],
    en: ['Threatens you with police or arrest', 'There is no such thing as a "digital arrest" in Indian law. Police and courts do not arrest or question people over a video call.'],
    hi: ['पुलिस या गिरफ्तारी का डर दिखाता है', 'भारतीय कानून में "डिजिटल अरेस्ट" जैसा कुछ नहीं है। पुलिस या अदालत वीडियो कॉल पर गिरफ्तार नहीं करती।'],
  },
  {
    id: 'safe-account', weight: 5, warns: true,
    any: [near('transfer|move|deposit|ट्रांसफर', 'safe account|secure account|rbi account|account for verification|सुरक्षित खाते', 80)],
    en: ['Asks you to move money to a "safe" account', 'No bank, police force or the RBI ever asks you to move your money to keep it safe or to verify it.'],
    hi: ['पैसे "सुरक्षित खाते" में भेजने को कहता है', 'कोई बैंक, पुलिस या RBI कभी जांच के लिए पैसे ट्रांसफर करने को नहीं कहता।'],
  },
  {
    id: 'secret', weight: 5, warns: true,
    any: [near(GIVE, SECRET, 50), near(SECRET, String.raw`\bbata(?:o|iye|ye|do)\b|\bbhej(?:o|do)?\b|बताएं|बताएँ|बताओ|बताइए|भेजें|भेजो|साझा करें`, 30)],
    en: ['Asks for a secret code, PIN or card details', 'Your OTP, PIN, CVV and passwords are only for you. No real bank or company employee asks for them.'],
    hi: ['गुप्त कोड, पिन या कार्ड की जानकारी मांगता है', 'OTP, PIN, CVV और पासवर्ड सिर्फ आपके लिए हैं। असली बैंक कर्मचारी इन्हें कभी नहीं मांगते।'],
  },
  {
    id: 'pin-to-receive', weight: 5, warns: true,
    any: [
      either(String.raw`\bupi pin\b|यूपीआई पिन`, 'receive|get (?:it|the|your)|cashback|refund|credited|पाने|प्राप्त', 100),
      either(String.raw`\bqr\b|क्यूआर`, 'receive|credited|get (?:the|your) (?:money|payment)|sending|पाने|प्राप्त', 100),
    ],
    en: ['Says you must scan or enter a PIN to receive money', 'You never need a UPI PIN or a QR scan to receive money. Doing either sends money out of your account.'],
    hi: ['पैसे पाने के लिए स्कैन या पिन मांगता है', 'पैसे पाने के लिए UPI पिन या QR स्कैन की ज़रूरत नहीं होती। ऐसा करने से पैसे आपके खाते से कटते हैं।'],
  },
  {
    id: 'remote-app', weight: 5, warns: true,
    any: [String.raw`any ?desk|team ?viewer|quick ?support|rust ?desk|screen ?shar(?:e|ing) app|एनीडेस्क|टीमव्यूअर`],
    en: ['Wants an app that lets others control your device', 'Apps like AnyDesk and TeamViewer let the caller see your screen, your OTPs and your bank app.'],
    hi: ['आपका फ़ोन कंट्रोल करने वाला ऐप चाहता है', 'AnyDesk या TeamViewer जैसे ऐप से सामने वाला आपकी स्क्रीन, OTP और बैंक ऐप देख सकता है।'],
  },
  {
    id: 'apk', weight: 5, warns: true,
    any: [String.raw`\.apk\b|\bapk (?:file|download|link)|एपीके`],
    en: ['Sends an app file (APK)', 'An APK installs an app from outside the Play Store. Fake invitations, challans and bank apps use this to read your messages.'],
    hi: ['ऐप फ़ाइल (APK) भेजता है', 'APK से Play Store के बाहर का ऐप इंस्टॉल होता है। नकली निमंत्रण, चालान और बैंक ऐप इसी तरह आपके मैसेज पढ़ लेते हैं।'],
  },
  {
    id: 'call-forward', weight: 5, warns: true,
    any: [String.raw`\*(?:401|21|61|62|67)\*`],
    en: ['Asks you to dial a call-forwarding code', 'Codes like *401* send your calls, including bank OTP calls, to the scammer.'],
    hi: ['कॉल फ़ॉरवर्ड करने वाला कोड डायल करवाता है', '*401* जैसे कोड से आपकी कॉल, बैंक की OTP कॉल भी, ठग के पास चली जाती हैं।'],
  },
  {
    id: 'blackmail', weight: 5,
    any: [
      either('video|photos?|pictures?|images?|वीडियो|फोटो', String.raw`(?:all|every|your)\b.{0,25}\bcontacts?\b|contact list|\bviral\b|वायरल`, 80),
    ],
    en: ['Threatens to share photos or videos of you', 'This is blackmail. Paying usually leads to more demands. Save the evidence, block the sender and report it.'],
    hi: ['फोटो या वीडियो फैलाने की धमकी देता है', 'यह ब्लैकमेल है। पैसे देने पर मांग और बढ़ती है। सबूत रखें, ब्लॉक करें और शिकायत करें।'],
  },
  {
    id: 'prize', weight: 4, warns: true,
    any: [
      String.raw`lottery|lucky draw|\bkbc\b|लॉटरी|लकी ड्रॉ`,
      near(String.raw`\bwon\b|\bwinner\b|been selected|जीत`, `${MONEY}|prize|iphone|\\bcar\\b|gift|reward|इनाम`, 60),
      either(String.raw`\bclaim\b`, String.raw`prize|reward|gift|award|cash|voucher|bonus`, 80),
      near(String.raw`\bawarded\b|\bto win\b|\bwin a\b|chances? to win|\bwon\b`, String.raw`prize|cash|bonus|voucher|holiday|[£$€₹]\s?\d|\brs\.? ?\d`, 60),
      near(String.raw`\bwin\b`, String.raw`[£$€₹]\s?\d|\brs\.? ?\d|cash prize`, 25),
    ],
    en: ['Says you won something', 'You cannot win a lottery you never entered. Real prizes do not ask for a fee.'],
    hi: ['कहता है कि आपने इनाम जीता है', 'जिस लॉटरी में हिस्सा नहीं लिया, उसे जीत नहीं सकते। असली इनाम के लिए फीस नहीं लगती।'],
  },
  {
    id: 'easy-job', weight: 4, warns: true,
    any: [
      either(String.raw`part[- ]time|work from home|from home|online (?:tasks?|jobs?|work)|simple tasks?|ghar baithe|घर बैठे`, String.raw`\bearn|daily (?:income|pay)|per day|a day\b|kamao|kamaye|कमाएं|कमाएँ|कमाओ|रोज`, 100),
      near('lik(?:e|ing)|rat(?:e|ing)|review(?:ing)?|subscrib(?:e|ing)', String.raw`youtube|videos?|hotels?|google maps`, 25) + String.raw`.{0,80}(?:earn|income|paid|₹|rs)`,
      String.raw`daily income|वीडियो लाइक`,
    ],
    en: ['Offers easy money for simple tasks', 'Task jobs often pay a little at first, then ask you to deposit more and more. Real employers interview you.'],
    hi: ['आसान काम के बदले पैसे का लालच देता है', 'ऐसे काम में पहले थोड़े पैसे मिलते हैं, फिर बड़ी रकम जमा करवाई जाती है।'],
  },
  {
    id: 'sure-profit', weight: 5, warns: true,
    any: [
      either('guarantee[d]?|assured|risk[- ]free|sure[- ]shot|गारंटी', String.raw`profits?|returns?|double|\d+\s?%|मुनाफ|रिटर्न`, 50),
      either(String.raw`doubles?\b|दोगुना|डबल`, String.raw`money|paisa|\bdays\b|\bdin\b|investment|पैसा|पैसे`, 40),
      near(String.raw`\bsend\b.{0,20}(?:btc|bitcoin|eth|usdt|crypto)`, 'get|receive|back', 50),
      either('stock tips|vip (?:stock|trading)|trading group|ipo allotment', 'join|group|members', 100),
    ],
    en: ['Promises certain or very high profit', 'No real investment can guarantee returns. Fake trading apps show made-up profits and then block withdrawals.'],
    hi: ['पक्के या बहुत बड़े मुनाफे का वादा करता है', 'कोई असली निवेश मुनाफे की गारंटी नहीं देता। नकली ट्रेडिंग ऐप झूठा मुनाफा दिखाकर पैसे रोक लेते हैं।'],
  },
  {
    id: 'advance-fee', weight: 3, warns: true,
    any: [
      either(PAY, String.raw`(?:processing|registration|clearance|customs?|release|file|redelivery|delivery|activation|verification|joining|insurance)\s?(?:clearance )?(?:fee|charge)s?|refundable|security deposit|\bgst\b|फीस|शुल्क`, 60),
    ],
    en: ['Asks for a fee before you get something', 'Paying first to receive a job, loan, parcel or prize is one of the oldest scam patterns.'],
    hi: ['कुछ देने से पहले फीस मांगता है', 'नौकरी, लोन, पार्सल या इनाम के लिए पहले पैसे मांगना ठगी का पुराना तरीका है।'],
  },
  {
    id: 'account-threat', weight: 2, warns: true,
    any: [either(ACCOUNT, BLOCK, 80)],
    en: ['Says your account, card or SIM will stop working', 'Scammers use this fear so you act before you think. Check in the official app or call the number on your card.'],
    hi: ['कहता है खाता, कार्ड या सिम बंद हो जाएगा', 'डराकर जल्दबाज़ी करवाई जाती है। आधिकारिक ऐप में देखें या कार्ड पर लिखे नंबर पर कॉल करें।'],
  },
  {
    id: 'power-cut', weight: 3, warns: true, needs: String.raw`\b(?:your|aapk[ai]) (?:electricity|power|meter|gas|bijli|house|home|connection)|\bbill\b|officer|contact|आपकी|संपर्क`,
    any: [either('electricity|power|bijli|meter connection|gas connection|बिजली', String.raw`disconnect|\bcut\b|kat (?:di|jay)|काट`, 100)],
    en: ['Threatens to cut your electricity or gas', 'Check your bill in the official app or at the local office. Do not call a mobile number from a message.'],
    hi: ['बिजली या गैस काटने की धमकी देता है', 'बिल आधिकारिक ऐप या दफ़्तर में देखें। मैसेज में दिए मोबाइल नंबर पर कॉल न करें।'],
  },
  {
    id: 'new-number', weight: 3,
    any: [
      String.raw`(?:this is|using) my new number|(?:ye|yeh) (?:mera )?naya number|यह मेरा नया नंबर`,
      near('phone|mobile', String.raw`\blost\b|broken|dropped|kho ga|kharab|खो गया`, 30),
      String.raw`using (?:a|my) friend'?s? (?:number|phone)`,
    ],
    en: ['Claims to be someone you know on a new number', 'Call the person on their old number, or ask something only they would know, before you do anything.'],
    hi: ['नए नंबर से अपना परिचित बताता है', 'कुछ भी करने से पहले उनके पुराने नंबर पर कॉल करें या ऐसी बात पूछें जो सिर्फ वे जानते हों।'],
  },
  {
    id: 'money-rush', weight: 2, needs: `${MONEY}|money|\\bcash\\b|paisa|paise|rupees|(?:to|in|into) (?:this|my|the) account|पैसे|रुपये`,
    any: [
      either(`(?:${PAY})`, String.raw`urgent|emergency|immediately|\bfast\b|\bjaldi\b|\bnow\b|right away|accident|hospital|तुरंत|जल्दी`, 80),
    ],
    en: ['Pushes you to send money quickly', 'Hurry is a tool. A real emergency can wait for one phone call to confirm it.'],
    hi: ['जल्दी पैसे भेजने का दबाव डालता है', 'जल्दबाज़ी ठगों का हथियार है। असली मुश्किल में भी एक कॉल करके पक्का किया जा सकता है।'],
  },
  {
    id: 'wrong-transfer', weight: 4,
    any: [either(String.raw`by mistake|mistakenly|accidentally|galti se|गलती से`, String.raw`(?:sent|transfer|bhej|return|wapas|भेज|वापस)`, 60)],
    en: ['Says money was sent to you by mistake', 'Check your real bank balance, not the message. If money did arrive, let your bank reverse it.'],
    hi: ['कहता है गलती से आपको पैसे भेज दिए', 'मैसेज नहीं, अपना असली बैंक बैलेंस देखें। पैसे आए हों तो बैंक से वापस करवाएं।'],
  },
  {
    id: 'gift-card', weight: 5, warns: true,
    any: [either('gift cards?|gift vouchers?', String.raw`\bbuy\b|purchase|send (?:me )?(?:the )?codes?`, 60)],
    en: ['Asks for gift cards', 'Gift card codes are like cash and cannot be traced. No boss, relative or office needs them urgently.'],
    hi: ['गिफ्ट कार्ड मांगता है', 'गिफ्ट कार्ड का कोड नकद जैसा है और वापस नहीं मिलता। किसी बॉस या दफ़्तर को इसकी जल्दी नहीं होती।'],
  },
  {
    id: 'easy-loan', weight: 3, warns: true,
    any: [near(String.raw`\bloan\b|लोन`, String.raw`without (?:any )?documents?|no documents?|instant|0% interest|बिना कागज`, 60), near('instant|pre-?approved', String.raw`\bloan\b`, 30)],
    en: ['Offers a loan with no checks', 'Many of these apps copy your contacts and photos, then use them to threaten you.'],
    hi: ['बिना जांच के लोन का लालच देता है', 'ऐसे कई ऐप आपके कॉन्टैक्ट और फोटो चुराकर बाद में धमकाते हैं।'],
  },
  {
    id: 'secrecy', weight: 3,
    any: [String.raw`(?:do not|don'?t|never) (?:tell|inform|call) (?:anyone|anybody|your family|papa|mum|mom|dad|police)|keep (?:this|it) (?:a )?secret|kisi ko (?:mat|na) bata|किसी को (?:मत|न) बता`],
    unless: SECRET + String.raw`|this code|the code`,
    en: ['Asks you to keep it secret', 'Scammers want you alone. Tell someone you trust about this message now.'],
    hi: ['बात छुपाने को कहता है', 'ठग चाहते हैं कि आप अकेले रहें। यह मैसेज अभी किसी भरोसेमंद को दिखाएं।'],
  },
  {
    id: 'bank-details', weight: 3, warns: true,
    any: [near('submit|update|provide|share|send|confirm|verify', 'bank details|account details|bank account number|pan card|aadhaa?r (?:number|card)', 40)],
    en: ['Asks for your bank or identity details', 'Do not send these in a message or type them on a page that came from a message.'],
    hi: ['बैंक या पहचान की जानकारी मांगता है', 'ये जानकारी मैसेज में या मैसेज से खुले पेज पर कभी न दें।'],
  },
  {
    id: 'private-chat', weight: 1, warns: true,
    any: [near(String.raw`message|contact|join|reply|\bdm\b|chat|संपर्क`, 'telegram|whatsapp|व्हाट्सएप|टेलीग्राम', 40), String.raw`telegram par|व्हाट्सएप पर|\bt\.me\/|\bwa\.me\/`],
    en: ['Moves you to a private chat', 'Private chats on WhatsApp or Telegram are hard to trace. Companies rarely start this way.'],
    hi: ['आपको निजी चैट पर ले जाता है', 'WhatsApp या Telegram की निजी चैट का पता लगाना मुश्किल होता है।'],
  },
  {
    id: 'call-number', weight: 1, warns: true,
    any: [near(String.raw`\bcall\b|contact|संपर्क|कॉल`, String.raw`(?:\+?91[- ]?)?\b[6-9][\dx]{9}\b`, 50), String.raw`press \d\b`],
    en: ['Gives a personal number to call', 'Find the official number yourself: on your card, your bill or the official app.'],
    hi: ['कॉल करने के लिए निजी नंबर देता है', 'आधिकारिक नंबर खुद ढूंढें: कार्ड, बिल या आधिकारिक ऐप पर।'],
  },
  {
    id: 'hurry', weight: 1, warns: true,
    any: [String.raw`immediately|urgent(?:ly)?|within \d+ ?(?:hours?|hrs?|minutes?)|in \d+ (?:hours|minutes)|(?:expires?|blocked|disconnected|deactivated|cut)\b.{0,20}\b(?:today|tonight)|last chance|limited seats|ends in|turant|तुरंत|आज रात|आज बंद`],
    en: ['Rushes you', 'A short deadline is meant to stop you from checking. Take your time.'],
    hi: ['जल्दबाज़ी करवाता है', 'कम समय इसलिए दिया जाता है ताकि आप जांच न करें। आराम से सोचें।'],
  },
];

// Signs found by looking at links rather than words. Used by engine.js.
export const linkRules = {
  'link-lookalike': {
    weight: 4,
    en: ['The link imitates a known name', 'It uses the name of a bank, company or office, but it is not one of their web addresses that Ruko knows.'],
    hi: ['लिंक किसी जाने-माने नाम की नकल करता है', 'इसमें बैंक, कंपनी या दफ़्तर का नाम है, पर यह उनके उन पतों में से नहीं है जिन्हें Ruko जानता है।'],
  },
  'link-disguised': {
    weight: 5,
    en: ['The link hides where it goes', 'It uses a trick, such as a bare number, look-alike letters or an @ sign, to disguise the real address.'],
    hi: ['लिंक असली पता छुपाता है', 'असली पता छुपाने के लिए इसमें नंबर, मिलते-जुलते अक्षर या @ का इस्तेमाल हुआ है।'],
  },
  'link-cheap': {
    weight: 2,
    en: ['The link has an ending often used by scams', 'Endings like .xyz, .top and .shop are cheap and popular with scammers. Some honest sites use them too.'],
    hi: ['लिंक का अंत ठगी में अक्सर इस्तेमाल होता है', '.xyz, .top, .shop जैसे पते सस्ते होते हैं और ठग इन्हें खूब इस्तेमाल करते हैं। कुछ सही साइटें भी करती हैं।'],
  },
  'link-short': {
    weight: 1,
    en: ['The link is shortened', 'You cannot see where a short link really goes until you open it.'],
    hi: ['लिंक छोटा किया गया है', 'छोटे लिंक को खोले बिना पता नहीं चलता कि वह कहां जाता है।'],
  },
};

// name found in a link -> the web addresses that really belong to it.
// Any .gov.in, .nic.in or .bank.in address is also accepted: only government
// bodies and RBI-regulated banks can register those.
export const brands = {
  sbi: ['sbi.co.in', 'onlinesbi.sbi', 'bank.sbi', 'sbicard.com', 'sbilife.co.in', 'sbimf.com'],
  hdfc: ['hdfcbank.com', 'hdfcbank.net', 'hdfclife.com', 'hdfcfund.com', 'hdfcergo.com', 'hdfcsec.com'],
  icici: ['icicibank.com', 'icicidirect.com', 'iciciprulife.com', 'icicilombard.com', 'icicipruamc.com'],
  axisbank: ['axisbank.com', 'axisbank.co.in'],
  kotak: ['kotak.com', 'kotakmf.com', 'kotaklife.com', 'kotaksecurities.com'],
  paytm: ['paytm.com', 'paytm.in', 'paytmbank.com', 'paytmmoney.com', 'p.paytm.me'],
  phonepe: ['phonepe.com', 'phon.pe'],
  netbanking: [],
  kyc: [],
  amazon: ['amazon.in', 'amazon.com', 'amazonaws.com', 'amazonpay.in', 'amazon.co.uk', 'amazon.jobs'],
  flipkart: ['flipkart.com'],
  google: ['google.com', 'google.co.in', 'googleapis.com', 'googleblog.com'],
  whatsapp: ['whatsapp.com', 'whatsapp.net'],
  netflix: ['netflix.com'],
  microsoft: ['microsoft.com', 'microsoftonline.com'],
  jio: ['jio.com', 'jiomart.com', 'jiohotstar.com', 'jiocinema.com', 'jiosaavn.com'],
  airtel: ['airtel.in', 'airtel.com'],
  indiapost: [],
  bluedart: ['bluedart.com'],
  fedex: ['fedex.com'],
  dhl: ['dhl.com', 'dhl.de'],
  delhivery: ['delhivery.com'],
  incometax: [],
  aadhaar: [],
  uidai: [],
  challan: [],
  parivahan: [],
  irctc: ['irctc.co.in', 'irctc.com'],
  epfo: [],
};

export const cheapEndings = ['xyz', 'top', 'shop', 'site', 'online', 'click', 'live', 'icu', 'cc', 'buzz', 'cyou', 'vip', 'club', 'info', 'loan', 'win', 'sbs', 'rest', 'cfd', 'lol', 'monster'];
export const shorteners = ['bit.ly', 'tinyurl.com', 'cutt.ly', 'is.gd', 't.ly', 'rb.gy', 'shorturl.at', 'goo.gl', 'ow.ly', 'rebrand.ly', 'tiny.cc', 's.id', 'v.gd'];
