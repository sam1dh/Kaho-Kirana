# Voice QA — real phone checklist

Run this on the deployed URL (or `npm run dev` + phone on the same Wi-Fi) **in Chrome on Android**.
Do each scenario twice: once hands-free and once with the typed box. Every money action must show a
confirmation sheet and only save after spoken **“Haan”** or a tap.

## Before you start

- [ ] `LLM_PROVIDER=groq`, `LLM_API_KEY=gsk_…` set on the server (or `LLM_PROVIDER` unset to test rules).
- [ ] `DATABASE_URL` set if you want data to survive a restart.
- [ ] Phone volume is up; Chrome has microphone permission for the site.
- [ ] Shop created from onboarding; demo catalog seeded.
- [ ] Note the device, OS, Chrome version, and network (Wi-Fi/4G) at the top of your notes.

## Core script

| # | Say | Expected |
|---|---|---|
| 1 | “Do kilo atta, ek Parle-G aur aadha litre Amul doodh” | 3 lines, total ₹148, reply reads the total |
| 2 | “Parle-G teen kar do” | Parle-G qty 3, total ₹168 |
| 3 | “Sharma ji ke khate mein likh do” | Credit sheet: ₹450 → ₹618; says “Haan” or taps to save |
| 4 | “Sharma ji ne 200 diye” | Payment sheet: ₹618 → ₹418; “Haan” saves; ledger gets −200 |
| 5 | “Galat ho gaya” | Undo sheet names the ₹200 payment; “Haan” restores ₹618 |
| 6 | “Distributor se 2 peti Maggi aayi, 1300 rupaye, expiry March” | +96 stock, Maggi stock 102 |
| 7 | “Aaj kitni bikri hui?” | Sales card with cash/UPI/credit split |
| 8 | “Kya khatam ho raha hai?” | Low-stock list; only reorder prompt after confirmation |
| 9 | “Kya expire hone wala hai?” | Expiring list with red dates only |
| 10 | “Jinka 500 se zyada baaki hai, unko yaad dilao” | Reminder sheet; WhatsApp links open only on tap |

## Edge cases

- [ ] **Misheard product:** “Pearl” → asks “Parle-G ya Parle Monaco?”, confirmed lines are preserved.
- [ ] **Ambiguous customer:** “Gupta ji ne 100 diye” → asks Ramesh or Suresh, amount stays 100.
- [ ] **Unknown customer:** “Mohan ne 50 diye” → offers to add Mohan, then continues the payment.
- [ ] **Correction:** “nahi, do packet” edits the last line instead of adding a new one.
- [ ] **Remove:** “doodh hata do” removes the milk line and re-reads the total.
- [ ] **Cancel:** say “nahi” on any sheet → nothing is saved, draft stays intact.
- [ ] **Hands-free:** after a spoken question, the mic re-opens by itself and accepts the answer.
- [ ] **Typed fallback:** every flow above works by typing, including “200” for Jama.
- [ ] **Tap-only Jama:** Udhaar → **Jama** → type amount → confirmation sheet → save.
- [ ] **No double-save:** saying “Haan” twice must not create two bills/payments.
- [ ] **Noise:** test once with a fan/TV on; if STT fails, the typed box still works.

## Voice quality notes

- Hindi voice replies use the Devanagari `say` text; if the phone has no `hi-IN` voice, English text is spoken.
- Money is never spoken by the LLM; totals come from the server and are read from the reply template.
- If a phrase is highlighted in blue with “Yeh hissa samajh nahi aaya”, repeat just that phrase.

## Report template

```
Device / OS / Chrome:
Network:
Server: rules | groq:<model> | other
Passed:
Failed (scenario + what was heard + what happened):
Screenshot / recording:
```
