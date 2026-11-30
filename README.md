<div align="center">

<img src="docs/images/banner.png" alt="Kaho Kirana — Bolo aur dukaan chal padi" width="100%" />

# Kaho Kirana

**Bolo aur dukaan chal padi.** Voice-first billing, stock and udhaar (credit) assistant for India’s kirana shops.

![Node](https://img.shields.io/badge/Node-20%2B-1A4F8B?style=flat-square)
![React](https://img.shields.io/badge/React-18-3D8FD6?style=flat-square)
![PWA](https://img.shields.io/badge/PWA-installable-4AA3EC?style=flat-square)
![Postgres](https://img.shields.io/badge/Supabase-Postgres-123A6B?style=flat-square)
![Deploy](https://img.shields.io/badge/Deploy-Render-0B2545?style=flat-square)
![Tests](https://img.shields.io/badge/tests-21%20passing-3D8FD6?style=flat-square)

[Why](#why) · [Demo](#demo) · [Features](#features) · [Quick start](#quick-start) · [Deploy](#deploy-on-render--supabase) · [Testing](#testing) · [Architecture](#architecture) · [API](#api)

</div>

---

## Why

A kirana owner usually runs the counter alone: weighing, taking UPI, answering the phone and serving several customers at once. Udhaar is written in a notebook only the owner can read, stock runs out without warning, and expired goods are noticed when a customer complains. Billing apps assume **two free hands and comfortable English**, so they are not adopted.

**Kaho Kirana works by voice, in the way shopkeepers already talk.** Say “Do kilo atta, ek Parle-G aur aadha litre Amul doodh” while serving, and the bill builds itself, adds the total and reads it back. Credit, stock, reorders and reminders work the same way, and nothing involving money is saved until the shopkeeper says **“Haan”**.

## Demo

<div align="center">
<img src="docs/images/demo-billing.gif" alt="Voice billing demo: bill builds as the shopkeeper speaks, then a correction" width="800" />
<br/><sub>Voice billing from the product film: three items spoken → ₹148 → “Parle-G teen kar do” → ₹168</sub>
</div>

## Features

<img src="docs/images/billing.png" alt="Voice billing flow: bill, correction, udhaar confirmation, saved" width="100%" />

| | |
|---|---|
| 🎙 **Voice billing** | Hinglish, Hindi in Devanagari, local units (kilo, pav, aadha, dedh, dhai, peti, darjan), several items in one sentence |
| ✏️ **Corrections** | “Parle-G teen kar do”, “nahi, do packet”, “doodh hata do”, “galat ho gaya” (undo) |
| 💸 **Safe udhaar** | Confirmation sheet shows previous due → this bill → new due; saved only after “Haan” or a tap |
| 📦 **Stock** | “2 peti Maggi aayi, 1300 rupaye, expiry March” → +96 packs; low-stock and expiry alerts |
| 🔁 **Reorder** | Prompts when an item drops below its reorder level; WhatsApp order goes only after “Haan, bhej do” |
| 📊 **Questions** | “Aaj kitni bikri hui?”, “Kya khatam ho raha hai?”, “Sharma ji ka kitna baaki hai?”, “Kya expire hone wala hai?” |
| 💬 **Reminders** | “Jinka 500 se zyada baaki hai, unko yaad dilao” → polite WhatsApp reminders after confirmation |
| 🛟 **Never guesses** | Ambiguous product or customer → big buttons; unknown product → asks the price; low confidence → asks again |
| ⌨️ **Typed fallback** | Every flow works without a mic (mic denied, unsupported browser, noisy shop) |
| 🌐 **11 languages** | Hindi, English, Marathi, Gujarati, Bengali, Tamil, Telugu, Kannada, Malayalam, Punjabi, Odia |

### Onboarding

<img src="docs/images/onboarding.png" alt="Onboarding: welcome, language, shop details, mic permission, first voice try" width="100%" />

### Ambiguity handling

<img src="docs/images/smart.png" alt="Ambiguous product, unknown product, ambiguous customer, reorder confirmation" width="100%" />

### Insights and udhaar

<img src="docs/images/insights.png" alt="Sales answer, reminder confirmation, WhatsApp reminders, udhaar tab" width="100%" />

### Core screens

<img src="docs/images/screens.png" alt="Home, stock, bills and settings screens" width="100%" />

## Quick start

> Requires **Node 20+**. Use **Chrome** (desktop or Android) for the best Web Speech support. The mic works on `localhost` or HTTPS only.

```bash
git clone https://github.com/sam1dh/Kaho-Kirana.git
cd kaho-kirana
npm run install:all
cp backend/.env.example backend/.env    # works with everything empty

npm run dev:api     # terminal 1 → http://localhost:8787
npm run dev:web     # terminal 2 → http://localhost:5173
npm test            # backend tests, including the spec acceptance test
```

With an empty `.env`, the app uses the **built-in Hinglish rule parser** and an **in-memory store**, which is enough to run the full demo without any keys.

### Run with Docker (one command)

```bash
docker compose up --build
```

Open **http://localhost:8787** — the image builds the PWA and serves the API **and** the app on a single port,
exactly like the Render production service. Health check: `curl localhost:8787/api/health`.

No configuration is needed: with no LLM key the rule parser answers, and with no `DATABASE_URL` the in-memory
demo store is used (data resets when the container stops). To use the real providers, create `backend/.env` from
the template — compose picks it up at runtime (secrets are never baked into the image):

```bash
cp backend/.env.example backend/.env   # fill in the keys you have, then
docker compose up --build
curl localhost:8787/api/config         # shows which LLM / STT / TTS / store is live
```

### Environment variables (`backend/.env`)

| Variable | Required | Purpose |
|---|---|---|
| `LLM_API_KEY` | Recommended | Primary LLM key (Anthropic, OpenAI, Gemini or Groq). Empty → OpenRouter/Gemini/Mistral, then the offline rule parser |
| `LLM_PROVIDER` | With a key | `anthropic` (default), `openai`, `gemini` or `groq` |
| `LLM_MODEL` | Optional | Override the default model name for your provider |
| `OPENROUTER_API_KEY` | Recommended | First fallback: one key for many models, tried when the primary fails, times out or returns invalid JSON |
| `OPENROUTER_MODEL` | Optional | Defaults to `openai/gpt-oss-20b`; any model id the key can use (e.g. `openai/gpt-oss-120b`) |
| `GEMINI_API_KEY` | Optional | Adds Gemini after OpenRouter (`gemini-2.5-flash` by default) |
| `GEMINI_MODEL` | Optional | Defaults to `gemini-2.5-flash` |
| `MISTRAL_API_KEY` | Optional | Last LLM fallback; needs a paid API budget on the Mistral account |
| `MISTRAL_MODEL` | Optional | Defaults to `mistral-small-latest` |
| `LLM_BREAKER_MS` | Optional | How long a provider rejected with `401`/`402`/`403` is skipped; defaults to 10 minutes |
| `DEEPGRAM_API_KEY` | Recommended | Primary speech-to-text (Nova-3, `language=multi` for Hinglish) |
| `DEEPGRAM_MODEL` | Optional | Defaults to `nova-3` |
| `DEEPGRAM_LANGUAGE` | Optional | Defaults to `multi` (code-switching). Hindi/English shops use it |
| `SARVAM_API_KEY` | Optional | STT fallback when Deepgram fails or the language is unsupported |
| `CARTESIA_API_KEY` | Recommended | Text-to-speech with a female Hindi voice |
| `CARTESIA_MODEL` | Optional | Defaults to `sonic-3.5` |
| `CARTESIA_VERSION` | Optional | `Cartesia-Version` header; defaults to `2026-08-14` |
| `CARTESIA_VOICE_ID` | Optional | Defaults to Meera, a warm female Hindi voice (`a81fccdc-5595-4dfc-ae76-4de6a515b8a2`) |
| `DATABASE_URL` | For persistence | Supabase → Project Settings → Database → **Session pooler** connection string. Schema applies automatically on boot |
| `SHOP_TZ_OFFSET_MIN` | Optional | Defaults to `330` (IST) for “aaj ki bikri” |

Keys stay on the server. The browser never talks to the LLM, Deepgram, Cartesia or Supabase directly.

### Voice & AI providers

Every stage has a fallback, so a missing or failing key never breaks billing:

| Stage | Chain |
|---|---|
| **LLM** (understanding) | `LLM_PROVIDER` → **OpenRouter** (if keyed) → **Gemini** (if keyed) → **Mistral** (if keyed) → offline rule parser |
| **Speech-to-text** | **Deepgram** Nova-3 → Sarvam → browser Web Speech |
| **Text-to-speech** | **Cartesia** (female Hindi voice, Meera) → browser `speechSynthesis` |

Each LLM gets 8 seconds; a timeout, `429`/`5xx`, network error or invalid JSON moves to the next one, and
`/api/interpret` reports which answered (`llm:groq`, `llm:openrouter`, `llm:gemini`, `llm:mistral` or `rules`). A rejected key
(`401`/`402`/`403`) takes that provider out of the chain for 10 minutes instead of paying a round trip on every
sentence; it is retried automatically after the cooldown. `/api/config` lists the active
provider names only — never keys. Spoken replies are cached on the server (last 200) and in the browser, and the
mic stops playback the moment it starts so the app never hears itself. Settings → **Bolkar jawab** turns TTS off
completely.

## PWA

Kaho Kirana is an installable PWA, not just a responsive website:

- `frontend/public/manifest.webmanifest` — `display: standalone`, portrait, theme `#1A4F8B`, 192/512 PNG and maskable icons
- `frontend/public/sw.js` — app-shell cache (`kk-shell-v2`); `/api/*` always goes to the network
- `frontend/index.html` — `viewport-fit=cover`, theme-color, Apple touch icon
- Install on Android Chrome: open the HTTPS URL → **Add to Home screen** (the mic also needs HTTPS)

Verified in headless Chrome: manifest 200, all four icons 200, service worker active, no console errors.

## Deploy on Render + Supabase

1. **Supabase:** create a project (Mumbai region) and copy the *Session pooler* connection string.
2. **Render:** New → **Blueprint** → select this repo (uses [`render.yaml`](render.yaml)). One web service serves both the API and the PWA.
3. In the Render dashboard set `DATABASE_URL`, `LLM_API_KEY` and `LLM_PROVIDER`.
4. Open the Render URL on an Android phone in Chrome → **Add to Home screen**.

> Free Render instances sleep after 15 minutes of inactivity (about a 1-minute cold start). Use a paid instance for real shops.

## Testing

**Automated (backend):** `npm test` runs 32 tests, including the spec’s acceptance test, the provider-fallback chain, the circuit breaker, unit/pack conversion, ambiguous-name resolution and the Postgres read retry:

| Step | Utterance | Expected |
|---|---|---|
| 1 | “Do kilo atta, ek Parle-G aur aadha litre Amul doodh” | 3 lines, **₹148** |
| 2 | “Parle-G teen kar do” | **₹168** |
| 3 | “Sharma ji ke khate mein likh do” → “Haan” | Sharma ji **₹450 → ₹618**; stock atta 40→38, Parle-G 120→117, doodh 15→14 |

**Manual end-to-end:** [`docs/testing/kaho-kirana-e2e-test-cases.csv`](docs/testing/kaho-kirana-e2e-test-cases.csv) has the full workflow (onboarding, billing, udhaar, stock, queries, reminders, undo, edge cases, API, PWA and deployment) with steps, inputs and the exact expected replies. Each case can be run by voice or with the typed box.

## Architecture

<img src="docs/images/architecture.png" alt="Architecture: phone → interpret → LLM or rules → resolver → app state → service → Postgres" width="100%" />

> The diagram shows the core flow. Each AI stage is a chain: LLM (`primary → OpenRouter → Gemini → Mistral → rules`), speech-to-text
> (`Deepgram → Sarvam → browser`) and text-to-speech (`Cartesia → browser`), so any single provider can fail
> without stopping the bill.

**Design rules**
1. **The LLM never does arithmetic.** It returns JSON actions only; prices, totals, stock and balances are computed in `service.js` and re-priced on save.
2. **Every money action needs consent.** Udhaar entries, distributor orders, reminders and undoing a saved bill all wait for “Haan” or a tap.
3. **Never guess.** Confidence below 0.7, an ambiguous match or an unknown item becomes a question, and lines already confirmed are kept.

### Project structure

```
backend/
  src/server.js         Express app; also serves frontend/dist in production
  src/routes.js         HTTP routes + zod validation
  src/service.js        Pricing, bills, stock, queries, undo (all arithmetic)
  src/llm.js            LLM chain (primary → OpenRouter → Gemini → Mistral) → JSON actions
  src/stt.js            Speech-to-text chain (Deepgram → Sarvam)
  src/tts.js            Cartesia voice + in-memory audio cache
  src/ruleParser.js     Offline Hinglish / Devanagari parser
  src/resolve.js        Fuzzy matching, units → packs, confidence gate
  src/store/            memory.js · postgres.js (transactions)
  db/schema.sql         Tables, indexes, RLS safety net
  test/                 Acceptance + unit tests
frontend/
  src/state/AppContext.jsx   Voice command loop, draft bill, confirmations
  src/lib/speech.js          Web Speech / MediaRecorder + speechSynthesis
  src/i18n.js                11 languages, Hinglish + English copy, spoken replies
  src/screens/               Onboarding (7 steps), Home, Billing, Udhaar, Stock, Bills
docs/
  SPEC.md                    Product behaviour (source of truth)
  testing/                   End-to-end test cases (CSV)
```

## API

Requests identify the shop with the `x-shop-id` header (returned by `POST /api/shops`).

| Method | Path | Purpose |
|---|---|---|
| `GET` | `/api/health`, `/api/config` | Health; active LLM, STT and store |
| `POST` | `/api/shops` | Create a shop and seed the demo catalogue |
| `GET` | `/api/snapshot` | Shop, products, customers, distributors |
| `POST` | `/api/interpret` | `{ transcript, draft }` → resolved actions |
| `POST` / `GET` | `/api/bills` | Save a bill (server re-prices) / today’s bills |
| `POST` | `/api/stock/arrivals` | Stock in with cost and expiry |
| `POST` | `/api/customers` | Add a customer |
| `GET` | `/api/customers/dues?min=500` | Customers owing at least `min` |
| `GET` | `/api/summary`, `/api/query/:type` | Home dashboard; `sales_today`, `low_stock`, `expiring`, `top_items`, `balance` |
| `GET` / `POST` | `/api/actions/last`, `/api/actions/undo` | Undo the last saved bill or stock arrival |
| `POST` | `/api/reset` | Reset demo data |
| `POST` | `/api/stt` | Raw audio → Deepgram or Sarvam transcript (20/min per shop, 8 MB max) |
| `POST` | `/api/tts` | `{ text, lang }` → MP3 in the Cartesia Hindi voice (60/min per shop) |

## Design

Monochromatic blue: **dark blue** (`#0B2545`, `#1A4F8B`) for actions and headings, **sky blue** (`#3D8FD6`, `#4AA3EC`) for accents and attention, **ice white** (`#F6F9FD`, `#EEF6FD`) for the canvas. Red (`#C2412D`) is used only for expiry and the recording dot. Type is Plus Jakarta Sans, with Noto Sans for each Indian script. The mic stays bottom-centre within thumb reach, primary buttons are 56 px, and touch targets are at least 44 px.

## Roadmap

- [ ] Phone-OTP login (Supabase Auth) before a real pilot
- [ ] Hands-free confirmations (auto-listen after the app asks a question)
- [ ] Customer payments (“Sharma ji ne 200 diye”)
- [ ] Offline billing with sync
- [ ] UI copy for all 11 languages (speech recognition already supports them)
- [ ] WhatsApp Business API for automatic reminders

## Known limitations

- UI copy exists in Hinglish and English; the other nine languages set the speech-recognition language and fall back to English text.
- iOS Safari speech recognition is limited; set `DEEPGRAM_API_KEY` (or `SARVAM_API_KEY`) to use server-side speech-to-text.
- The prototype identifies a shop by an unguessable ID (no login yet).
