# Deploy Kaho Kirana — Render + Supabase + Groq

One Render web service serves the API and the built PWA. Supabase stores data. Groq runs the LLM,
with OpenRouter as the first fallback. All secrets live in the Render dashboard, never in the repo.

## 1. Groq key

1. Open <https://console.groq.com/keys> → **Create API Key**.
2. Copy the `gsk_…` value. You will paste it into Render as `LLM_API_KEY`.
3. Leave `LLM_MODEL` empty to use the default `openai/gpt-oss-120b`, or set a model your account exposes.

> The free Groq tier allows **8,000 tokens per minute**. One utterance costs ~2k tokens (catalog + rules), so
> rapid-fire turns can hit `429`. The API retries once with the provider's `retry-after`, then falls back to the
> next provider in the chain (OpenRouter), and finally the built-in rule parser, which still handles every demo
> phrase. Upgrade to Dev tier for a busy counter.

## 1b. OpenRouter fallback key

1. Open <https://openrouter.ai/settings/keys> → **Create key**.
2. Copy the `sk-or-v1-…` value into Render as `OPENROUTER_API_KEY`.
3. Leave `OPENROUTER_MODEL` at `openai/gpt-oss-20b`, or set `openai/gpt-oss-120b` (cheaper and stronger).
4. Add credit under **Settings → Credits**. The key has a spending cap; a `402` means it is spent.

> The chain tries Groq first, then OpenRouter, then Gemini, then Mistral (only if that key is set), then the rule
> parser. A rejected key is skipped for 10 minutes (`LLM_BREAKER_MS`), so a dead fallback costs one round trip,
> not one per sentence.

## 2. Supabase Postgres

1. Create a project in the **Mumbai** region.
2. Project Settings → Database → Connection string → **Session pooler** (IPv4-friendly for Render).
3. Replace `[YOUR-PASSWORD]` with the database password. If the password has special characters,
   URL-encode it (`@` → `%40`, `#` → `%23`, etc.).
4. The schema applies automatically on boot from `backend/db/schema.sql`.

Example shape (do not commit the real value):

```
postgresql://postgres.xxxx:PASSWORD@aws-0-ap-south-1.pooler.supabase.com:5432/postgres
```

## 3. Render

1. Push `main` to GitHub.
2. Render → **New → Blueprint** → select the repo. `render.yaml` creates the `kaho-kirana` web service.
3. In the service’s **Environment** tab set:

| Key | Value |
|---|---|
| `LLM_API_KEY` | your `gsk_…` Groq key |
| `LLM_PROVIDER` | `groq` (already set by the Blueprint) |
| `LLM_MODEL` | optional; leave empty for `openai/gpt-oss-120b` |
| `DATABASE_URL` | Supabase Session pooler URL |
| `OPENROUTER_API_KEY` | fallback LLM when the Groq call fails or is rate-limited (`sk-or-v1-…`) |
| `OPENROUTER_MODEL` | optional; defaults to `openai/gpt-oss-20b` |
| `GEMINI_API_KEY` | optional; next LLM in the chain, after OpenRouter |
| `MISTRAL_API_KEY` | optional; last LLM fallback, needs a paid API budget |
| `DEEPGRAM_API_KEY` | primary speech-to-text (Nova-3, `language=multi`) |
| `CARTESIA_API_KEY` | text-to-speech (female Hindi voice, Meera) |
| `SARVAM_API_KEY` | optional; STT fallback when Deepgram fails |
| `CARTESIA_VOICE_ID` | optional; already set by the Blueprint |

4. Deploy. Wait for the health check `/api/health` to pass.
5. Open `/api/config`. It must show:

```json
{"llm":"groq:openai/gpt-oss-120b → openrouter:openai/gpt-oss-20b → rules","stt":"deepgram","tts":"cartesia","store":"postgres"}
```

If it shows `llm:"rules"`, the key is missing or the provider is wrong. If it shows
`store:"memory"`, `DATABASE_URL` is missing or unreachable. A provider that rejected its key (`401`/`402`/`403`)
appears as e.g. `openrouter (unavailable: billing)` until the 10-minute cooldown ends.

> OpenRouter keys are pre-paid credit. A `402` means the key’s budget is spent: top up at
> <https://openrouter.ai/settings/credits>. `gpt-oss-20b` costs $0.075/$0.30 per million input/output tokens,
> so the $1 key budget is roughly 13M input tokens. Set `OPENROUTER_MODEL=openai/gpt-oss-120b` for the cheaper,
> stronger model ($0.05/$0.25 per M). The rule parser answers if every provider fails, so the app keeps working.

## 4. Phone install

1. Open the Render URL in **Chrome on Android** (HTTPS is required for the mic).
2. Allow microphone access.
3. Chrome menu → **Add to Home screen**.
4. Run `docs/VOICE_QA.md` on the phone.

## 5. Verify from the terminal

```bash
BASE=https://YOUR-SERVICE.onrender.com
curl -s $BASE/api/health
curl -s $BASE/api/config

# Create a shop and run one bill
SHOP=$(curl -s -X POST $BASE/api/shops -H 'content-type: application/json' \
  -d '{"name":"Demo Kirana","ownerName":"Rakesh","phone":"9876543210","language":"hi"}' \
  | python3 -c 'import sys,json; print(json.load(sys.stdin)["shop"]["id"])')
curl -s -X POST $BASE/api/interpret -H "content-type: application/json" -H "x-shop-id: $SHOP" \
  -d '{"transcript":"Do kilo atta, ek Parle-G","draft":[]}'
```

Then restart the Render service and confirm `GET /api/snapshot` still returns the shop (Supabase persistence).

## Troubleshooting

| Symptom | Check |
|---|---|
| `x-render-routing: no-server` / 404 at the root | The service is suspended or has no successful deploy. Open Render → Logs. |
| `llm:"rules"` | `LLM_API_KEY` empty, or `LLM_PROVIDER` not `groq`. |
| `store:"memory"` | `DATABASE_URL` empty, wrong password, or missing `?sslmode=require`. |
| Groq 401 | Key revoked or copied with whitespace. |
| Groq 400 model error | Set `LLM_MODEL` to a model listed at <https://console.groq.com/docs/models>. |
| Groq 429 / `llm failed, falling back to rules` in logs | Free tier is 8k tokens/min; utterances under ~5s apart exceed it. The app retries, then uses OpenRouter, then the rule parser. Space turns or upgrade the Groq tier. |
| `openrouter (unavailable: billing)` | The key’s credit or spending cap is used up. Top up at <https://openrouter.ai/settings/credits>, or clear `OPENROUTER_API_KEY` to skip it. |
| `openrouter (unavailable: auth)` | Key revoked or copied with whitespace; create a new key. |
| Mic does not start | Must be HTTPS (Render URL) or localhost; check Chrome site permissions. |
| First request slow | Free Render instances sleep after 15 minutes idle (≈1 minute cold start). |

## Security

- `backend/.env` is git-ignored. Never commit real keys.
- The browser only calls `/api/*` on the same origin; it never sees Groq, OpenRouter or Supabase credentials.
- Shop access is an unguessable `x-shop-id` header. Add Supabase Auth (phone OTP) before a real pilot.
