# Kaho Kirana — Product spec (source of truth for behaviour)

Build a mobile-first web app prototype called "Kaho Kirana", a voice-first billing, stock and credit assistant for Indian kirana shops.

## Users and languages
Kirana shop owners aged 25–60 in small towns and cities, usually alone at a busy, noisy counter. They speak Hindi, English, Hinglish, Marathi, Gujarati or Tamil, switch languages mid-sentence and have strong regional accents. They use local units and number words: kilo, pav (250 g), aadha (half), dedh (1.5), dhai (2.5), packet, peti (box of 48), darjan (12). Many cannot comfortably type or read English.

## Screen
A large mic button at the bottom: tap to start, tap to stop. Above it, a live transcript of what was heard. In the centre, the current bill or answer card. Large, high-contrast text with Hindi and English labels. Every reply is shown on screen and spoken aloud in the language the shopkeeper mostly used.

## Seed data
- 30 products, each with Hindi name, English name, spoken aliases, unit, price and stock. Include: Aashirvaad atta 1 kg ₹55 (stock 40, aliases "atta", "aata"); Parle-G ₹10 (120, "parle", "parle ji"); Parle Monaco ₹10 (30); Amul doodh 500 ml ₹28 (15, "doodh", "milk"); Maggi ₹14 (6).
- 10 customers with name, phone and amount owed (baaki): Sharma ji ₹450; Gupta ji (Ramesh) ₹620; Gupta ji (Suresh) ₹120.
- 2 distributors with WhatsApp numbers.

## Voice flow
1. **Billing.** "Do kilo atta, ek Parle-G aur aadha litre Amul doodh." Each item appears as a bill line as it is recognised. App says: "Teen cheezein, total 148 rupaye. Theek hai?"
2. **Corrections.** "Parle-G teen kar do" changes that quantity; "doodh hata do" removes that line. "Nahi, do packet" said straight after an item corrects that item. After any change, the app speaks only the changed line and the new total.
3. **Payment.** "Cash", "UPI" or "Sharma ji ke khate mein likh do." For credit: "Sharma ji ke khate mein 148 jud gaye. Ab kul baaki 598 rupaye." Stock reduces. A "Send bill on WhatsApp" button opens a pre-filled message to the customer.
4. **Stock arrival.** "Distributor se 2 peti Maggi aayi, 1300 rupaye, expiry March." App adds 96 units, records the purchase cost and expiry, and says: "Maggi ke 96 packet jud gaye. Ab stock 102."
5. **Questions.** "Aaj kitni bikri hui?", "Kya khatam ho raha hai?", "Sharma ji ka kitna baaki hai?", "Kya expire hone wala hai?" → one short spoken sentence plus a simple card.
6. **Reorder.** When stock falls below 10: "Maggi sirf 6 bache hain. Distributor ko 2 peti ka order bhejun?" Only after "Haan, bhej do" does it open WhatsApp with the pre-filled order. "Nahi" or silence cancels.
7. **Credit reminders.** "Jinka 500 se zyada baaki hai, unko yaad dilao." App lists matching customers and shows a polite Hindi reminder. It sends only after the shopkeeper says "Haan."

## When things go wrong
- Noise or low confidence: never guess. Keep confirmed lines, highlight the unclear part and ask: "Doosri cheez samajh nahi aayi, phir se bolein?"
- Misheard product (e.g., "Parle" heard as "Pearl"): fuzzy-match against names and aliases. If two products match, show both as big buttons and ask: "Parle-G ya Parle Monaco?" Answer by voice or tap.
- Unknown product: "Yeh product list mein nahi hai. Price bolein to jod doon?" Accept a spoken price.
- Missing quantity: default to 1 and highlight it for correction.
- Ambiguous customer: "Gupta ji naam ke do customer hain: Ramesh aur Suresh. Kaun?" Unknown customer: offer to add them by voice.
- Not enough stock: warn, allow the sale, flag the item.
- Mixed language or accent: understand the mix and reply in the shopkeeper's main language. Never ask them to speak English.
- Silence for 5 seconds: stop listening and keep the transcript.
- Undo: "Galat ho gaya" or "pichla cancel" reverses the last action and says what was undone.
- Every money action (credit entry, order, reminder) requires a spoken "haan" or a tap before saving.

## Technical rules
- LLM returns only JSON actions; if confidence < 0.7 → clarify.
- All price, stock and balance arithmetic in app code, never in the LLM.
- Typed fallback so every flow can be tested without a microphone. "Reset demo" available.

## Acceptance test
Saying the step 1 sentence, then "Parle-G teen kar do", then "Sharma ji ke khate mein likh do" must produce a **₹168 bill**, Sharma ji's balance of **₹618**, and correct stock reductions (atta 40→38, Parle-G 120→117, doodh 15→14).

## Design
Monochromatic blue: dark blue (#0B2545 / #1A4F8B) for actions and headings, sky blue (#3D8FD6 / #4AA3EC) for accents and attention, ice white (#F6F9FD / #EEF6FD) for canvas. Red (#C2412D) only for expiry and the recording dot. Plus Jakarta Sans + Noto Sans per script. Mic always bottom-centre; 56 px primary buttons; ≥44 px touch targets; body text ≥12.5 px. Design file: Penpot "kaho kirana" (pages 00 Foundations, 01 Onboarding, 02 Core App).
