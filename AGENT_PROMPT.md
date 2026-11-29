# Prompt for the coding agent — Kaho Kirana prototype (2-hour sprint)

Copy everything below into your coding agent (Claude Code, Cursor, etc.) from the repo root.

---

You are a senior full-stack engineer finishing **Kaho Kirana**, a voice-first billing, stock and udhaar (credit) PWA for Indian kirana shops. We have **2 hours** to ship a working prototype on **Render + Supabase**. The repo already contains a working, tested starter. **Do not rewrite it.** Verify, connect real services, deploy, and polish in the priority order below.

## Read first (5 min)
1. `README.md`: architecture, env vars, API, demo script.
2. `docs/SPEC.md`: product behaviour and the **acceptance test** (source of truth).
3. Skim `backend/src/service.js`, `backend/src/resolve.js`, `frontend/src/state/AppContext.jsx`.

## What already works (don't break it)
- Express API that also serves the built PWA (`npm run build && npm start`), with an in-memory store, or Postgres when `DATABASE_URL` is set (schema auto-applies, real transactions).
- Voice pipeline: browser STT (or Sarvam via `/api/stt`) → `/api/interpret` → LLM (Anthropic/OpenAI/Gemini) **or** an offline Hinglish/Devanagari rule parser → resolver (fuzzy matching, units → packs, confidence < 0.7 → clarify) → frontend applies actions → spoken and on-screen reply.
- Flows: billing, corrections ("Parle-G teen kar do", "nahi, do packet", "doodh hata do"), cash/UPI/udhaar with a **confirmation sheet**, stock arrival, queries, reorder prompt, dues reminders via WhatsApp links, undo (draft and server), unknown product (asks price), ambiguous product/customer (big buttons + voice), new customer, low-stock warnings, reset demo, typed fallback everywhere.
- UI: 7-step onboarding, Home, Billing, Udhaar, Stock, Bills, matching the Penpot design (monochromatic blue).
- `npm test` passes 12 backend tests, including the spec acceptance test (₹168 bill, Sharma ji ₹618, atta 38 / Parle-G 117 / doodh 14).

## Non-negotiable rules
1. **No arithmetic in the LLM.** Prices, totals, balances and stock are computed in `service.js` (server) and `lib/format.js` (draft display). The LLM only extracts intent, names, quantities and units.
2. **Every money action** (udhaar entry, distributor order, reminders, undoing a saved bill) needs a spoken "haan" or a tap on the confirmation sheet before saving.
3. **Never guess.** Low confidence or unknown input → clarify, keep confirmed lines.
4. **Keys stay on the server.** The frontend never calls Supabase or the LLM directly. Never commit `.env`.
5. **Keep the typed fallback** working for every flow (testing without a mic and for users who deny mic access).
6. Keep the design system in `frontend/src/styles.css` (blue tokens). Red only for expiry and the recording dot. Touch targets ≥ 44 px.
7. No new frameworks or state libraries. Small, focused diffs. Run `npm test` after backend changes and `npm --prefix frontend run build` after frontend changes.

## Sprint plan (timeboxed; do in order, stop polishing when time is up)

### 0. Verify locally (10 min)
```bash
npm run install:all && npm test
cp backend/.env.example backend/.env
npm run dev:api   # terminal 1
npm run dev:web   # terminal 2 → http://localhost:5173 in Chrome
```
Complete onboarding, then run the README demo script **using the typed box**. Confirm ₹148 → ₹168 → confirmation sheet shows ₹450 → ₹618 → saved. Fix anything broken before moving on.

### 1. Connect the real LLM (15 min)
- Put `LLM_PROVIDER` + `LLM_API_KEY` in `backend/.env`. **Check that the default model name in `backend/src/llm.js` is valid for your account**; set `LLM_MODEL` if not.
- `GET /api/config` must show the provider, not `rules`.
- Re-run the demo script. If the LLM output fails zod validation or picks wrong items, fix the **system prompt/examples in `llm.js`**, not the resolver. The service falls back to the rule parser on LLM errors; watch the server log for `[interpret] LLM failed`.
- Add 3 tests in `backend/test/` for any LLM-independent bug you fix.

### 2. Connect Supabase (15 min)
- Create a Supabase project (Mumbai region). Copy the **Session pooler** connection string (IPv4-friendly) into `DATABASE_URL`.
- Restart the API: tables are created automatically from `backend/db/schema.sql`. `GET /api/config` shows `store: postgres`.
- Repeat the acceptance flow, restart the server, and confirm the data persists (balance still ₹618).

### 3. Deploy to Render early (20 min)
- Push to GitHub. Render → New → **Blueprint** (uses `render.yaml`), or a Web Service with build `npm run build`, start `npm start`, health `/api/health`, Node 22.
- Set `LLM_API_KEY`, `LLM_PROVIDER`, `DATABASE_URL` (and optionally `SARVAM_API_KEY`) in the dashboard.
- The mic needs **HTTPS** (or localhost), so test real voice on an Android phone in Chrome using the Render URL. Use "Add to Home screen".

### 4. Real-voice QA on the phone (25 min)
Speak the whole demo script in Hinglish at counter-level noise. Chrome `hi-IN` returns **Devanagari** text, so fix misses by:
- adding Devanagari and Hinglish **aliases** in `backend/src/seed.js` (reset demo afterwards so the shop re-seeds), and
- extending keyword lists in `backend/src/ruleParser.js` / the prompt examples in `llm.js`.
Log every failed utterance in `docs/VOICE_QA.md` (heard text → expected → fix).

### 5. Polish, if time remains (pick in this order) (25 min)
1. **Hands-free confirmations:** after the app *speaks* a question (credit confirm, order, which product/customer, price), automatically start listening once TTS ends (`SpeechSynthesisUtterance.onend` → `speech.start()`), and stop after 5 s of silence. Guard against the mic hearing the app's own voice.
2. **Highlight the unclear part:** when a `clarify` action arrives after some items were added, show the unresolved phrase (`action.heard`) highlighted in the transcript strip on the Billing screen.
3. **Spoken phone digits** in onboarding dictation ("nau aath saat…" → digits) in `Onboarding.jsx`.
4. **Reorder queue:** if a bill drops several items below their reorder level, ask about them one by one.
5. **Customer payment ("jama")**: "Sharma ji ne 200 diye" → confirmation → negative ledger entry (new action type `receive_payment`; add it to the resolver, service, a store method, and tests).
6. Lighthouse PWA check: add 192/512 PNG icons in `frontend/public` and the manifest.

### 6. Final check (10 min)
- `npm test` is green and `npm --prefix frontend run build` succeeds.
- On the deployed URL, the voice acceptance test passes end to end with no console errors.
- Update the README if behaviour changed. Commit with clear messages.

## Definition of done
- Deployed Render URL works on an Android phone (Chrome), installable as a PWA.
- The spec acceptance test passes **by voice** and by typing, and data persists in Supabase.
- Every money action requires "haan" or a tap; nothing is ever saved on a guess.
- No secrets in the repo or the frontend bundle.

## Known limitations (fine for the prototype; mention them in the demo)
- UI copy exists in Hinglish and English; the other 9 languages set the speech-recognition locale and fall back to English text.
- iOS Safari speech recognition is limited. Set `SARVAM_API_KEY` to use server STT (verify Sarvam's accepted audio formats; convert to WAV if webm is rejected).
- The shop is identified by an unguessable shop ID header (no auth). Add Supabase Auth (phone OTP) before a real pilot.
- Free Render instances sleep after 15 min idle (about a 1 min cold start).
