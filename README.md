# Kaho Kirana — “Bolo aur dukaan chal padi”

Voice-first billing, stock and udhaar (credit) assistant for Indian kirana shops. Mobile-first PWA.

- **Frontend:** React + Vite PWA (`frontend/`), monochromatic blue design matching the Penpot file
- **Backend:** Node + Express (`backend/`), serves the API **and** the built PWA from one service
- **Database:** Supabase Postgres (or an in-memory demo store when `DATABASE_URL` is empty)
- **Voice pipeline:** speech-to-text (browser Web Speech API, optional Sarvam) → LLM returns **JSON actions only** → **all money/stock math in code** → text-to-speech reply

```
Phone (PWA) ──► Express /api/interpret ──► LLM (or offline rule parser) ──► resolver (fuzzy match + units)
     ▲                                                                            │
     └──── spoken + on-screen reply ◄── draft bill / confirmations ◄─────────────┘
                     every money action (udhaar, order, reminder) needs "Haan" or a tap
```

## Run locally (2 terminals)

```bash
npm run install:all
cp backend/.env.example backend/.env      # works with everything empty (rules + memory store)
npm run dev:api                           # http://localhost:8787
npm run dev:web                           # http://localhost:5173  (proxies /api)
npm test                                  # backend tests incl. the spec's acceptance test
```

Open http://localhost:5173 in **Chrome** (best Web Speech support). Use the typed box to test every flow without a mic.

## Run with Docker (one command, works on a fresh clone)

```bash
docker compose up --build
```

Open **http://localhost:8787** — the image builds the PWA and serves the API **and** the app on a
single port, exactly like the Render production service. Health check: `curl localhost:8787/api/health`.

**No configuration is needed.** With no LLM key the built-in Hinglish rule parser answers, and with no
`DATABASE_URL` the in-memory demo store is used (data resets when the container stops). To run with the
real LLM, Postgres and Sarvam, create `backend/.env` from the template — compose picks it up automatically:

```bash
cp backend/.env.example backend/.env   # optional: fill in the keys below, then
docker compose up --build              # restart so the container reads them
curl localhost:8787/api/config         # shows which LLM / STT / store is live
```

Secrets never enter the image: `.dockerignore` excludes every `.env`, so keys are injected at runtime only.
`docker compose down` stops the stack.

## Environment variables (`backend/.env`)

| Var | Needed? | What |
|---|---|---|
| `LLM_API_KEY` | Recommended | Anthropic / OpenAI / Gemini key. Empty → built-in Hinglish rule parser (covers the demo script). |
| `LLM_PROVIDER` | With key | `anthropic` (default) \| `openai` \| `gemini` \| `groq` |
| `LLM_MODEL` | Optional | Defaults: `claude-haiku-5-5`, `gpt-4.1-mini`, `gemini-2.5-flash`, `openai/gpt-oss-120b` (Groq) — verify the current model name with your provider |
| `DATABASE_URL` | For persistence | Supabase → Project Settings → Database → Connection string → **Session pooler**. Schema auto-applies on boot (`backend/db/schema.sql`). |
| `SARVAM_API_KEY` | Optional | Server-side STT for Hinglish in noise. Frontend switches to MediaRecorder → `/api/stt` automatically. |
| `SHOP_TZ_OFFSET_MIN` | Optional | 330 (IST) for “aaj ki bikri”. |

Keys live **only** on the server. The browser never talks to Supabase or the LLM directly.

**Groq (recommended for the demo):** create a key at <https://console.groq.com/keys>, then set
`LLM_PROVIDER=groq` and `LLM_API_KEY=gsk_…`. The default model is `openai/gpt-oss-120b`
(JSON mode supported). Override with `LLM_MODEL` if your Groq account exposes a different model.

## Deploy on Render (single web service)

Step-by-step: [`docs/DEPLOY.md`](docs/DEPLOY.md). Phone voice checks: [`docs/VOICE_QA.md`](docs/VOICE_QA.md).

1. Push this repo to GitHub.
2. Render → **New → Blueprint** → select the repo (uses `render.yaml`), or New → Web Service with
   build `npm run build`, start `npm start`, health check `/api/health`, Node 22.
3. Set `LLM_API_KEY`, `DATABASE_URL` (Supabase Session pooler URL) in the Render dashboard.
4. Open the Render URL on your phone in Chrome → “Add to Home screen”.

Free Render instances sleep after 15 min idle (≈1 min cold start). Use a paid instance for real shops.

## Demo script (spec acceptance test)

1. “Do kilo atta, ek Parle-G aur aadha litre Amul doodh” → 3 lines, **₹148**
2. “Parle-G teen kar do” → **₹168**
3. “Sharma ji ke khate mein likh do” → confirmation sheet ₹450 → **₹618** → “Haan”
4. “Distributor se 2 peti Maggi aayi, 1300 rupaye, expiry March” → +96, stock 102
5. “Sharma ji ne 200 diye” → confirmation sheet → balance **₹418** → “Haan”
6. “Aaj kitni bikri hui?” · “Kya khatam ho raha hai?” · “Kya expire hone wala hai?” · “Sharma ji ka kitna baaki hai?”
7. “Jinka 500 se zyada baaki hai, unko yaad dilao” → confirm → WhatsApp links
8. “Galat ho gaya” → undo (draft change, or last saved bill/payment after confirmation)

Also handled: “nahi, do packet” (correct last item), “doodh hata do”, misheard “Pearl” → “Parle-G ya Parle Monaco?”, “Gupta ji” → Ramesh/Suresh, unknown product → asks price, unknown customer → offers to add, low stock warning, reorder prompt after a bill drops an item below its reorder level, and the **Jama** button on Udhaar for tap-only payment entry.

## API

`x-shop-id` header identifies the shop (returned by `POST /api/shops`).

| Method | Path | Purpose |
|---|---|---|
| GET | `/api/health`, `/api/config` | health; which LLM / STT / store is active |
| POST | `/api/shops` | create shop + seed demo catalog (30 products, 10 customers, 2 distributors) |
| GET | `/api/snapshot` | shop, products, customers, distributors |
| POST | `/api/interpret` | `{ transcript, draft:[{productId,qty}] }` → resolved actions |
| POST | `/api/bills` · GET `/api/bills` | save bill (server re-prices) · today’s bills |
| POST | `/api/stock/arrivals` | stock in with cost + expiry |
| POST | `/api/customers` · GET `/api/customers/dues?min=500` | add customer · dues list |
| POST | `/api/customers/payments` | customer pays udhaar: `{ customerId, amount }` → negative ledger entry + undoable action |
| GET | `/api/summary` · `/api/query/:type` | home dashboard · sales_today, low_stock, expiring, top_items, balance |
| GET/POST | `/api/actions/last` · `/api/actions/undo` | undo last saved bill / stock arrival / payment |
| POST | `/api/reset` | reset demo data |
| POST | `/api/stt` | raw audio → Sarvam transcript (optional) |

## Project layout

```
backend/src/
  server.js        Express app; serves frontend/dist in production
  routes.js        HTTP + validation (zod)
  service.js       pricing, bills, stock, queries, undo  ← all arithmetic
  llm.js           provider-agnostic LLM → JSON actions (Anthropic/OpenAI/Gemini/Groq)
  ruleParser.js    offline Hinglish/Devanagari parser (fallback + no-key demo)
  resolve.js       fuzzy product/customer matching, units → packs, confidence < 0.7 → clarify
  text.js          normalisation, number words, units, Levenshtein, expiry parsing
  store/           memory.js · postgres.js (transactions) — same interface
  stt.js           optional Sarvam STT
backend/db/schema.sql
backend/test/acceptance.test.js
frontend/src/
  state/AppContext.jsx   voice command loop, draft bill, confirmations
  lib/speech.js          Web Speech / MediaRecorder + speechSynthesis
  i18n.js                11 languages, Hinglish + English copy, spoken reply templates
  screens/               onboarding (7 steps), Home, Billing, Udhaar, Stock, Bills
  components/            AssistantLayer (sheets), ui, Icon
```
