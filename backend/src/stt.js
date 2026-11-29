// Server-side speech-to-text chain: Deepgram (Nova-3) → Sarvam → the browser's Web Speech API.
// The browser records audio (MediaRecorder) and POSTs the raw bytes to /api/stt.
// Any failure bubbles up so the frontend can retry that utterance with browser recognition.

const DEEPGRAM_KEY = process.env.DEEPGRAM_API_KEY || '';
const DEEPGRAM_MODEL = process.env.DEEPGRAM_MODEL || 'nova-3';
const DEEPGRAM_LANGUAGE = process.env.DEEPGRAM_LANGUAGE || 'multi'; // Nova-3 code-switching (Hindi + English)
const SARVAM_KEY = process.env.SARVAM_API_KEY || '';
const SARVAM_MODEL = process.env.SARVAM_STT_MODEL || 'saarika:v2.5';

// Nova-3 multilingual languages (see developers.deepgram.com/docs/models-languages-overview).
const DEEPGRAM_LANGS = new Set(['af', 'ar', 'be', 'bn', 'bs', 'bg', 'ca', 'cs', 'da', 'de', 'el', 'en', 'es', 'et', 'fa', 'fi', 'fr', 'gl', 'gu', 'he', 'hi', 'hr', 'hu', 'id', 'it', 'ja', 'kn', 'ko', 'lt', 'lv', 'mk', 'mr', 'ms', 'nl', 'no', 'pl', 'pt', 'ro', 'ru', 'sk', 'sl', 'sr', 'sv', 'ta', 'te', 'th', 'tl', 'tr', 'uk', 'vi', 'xh', 'zh', 'zu']);

export const sttInfo = () => (DEEPGRAM_KEY ? 'deepgram' : SARVAM_KEY ? 'sarvam' : 'browser');

// Hindi and English shops use Nova-3's `multi` mode so a Hinglish sentence is not forced into one language.
// Malayalam / Punjabi / Odia are not in Nova-3's list: skip Deepgram and let Sarvam or the browser handle them.
function deepgramLanguage(languageCode) {
  const base = String(languageCode || 'hi').split('-')[0].toLowerCase();
  if (base === 'hi' || base === 'en') return DEEPGRAM_LANGUAGE;
  if (!DEEPGRAM_LANGS.has(base)) return null;
  return base;
}

const fail = (msg) => Object.assign(new Error(msg), { status: 502, expose: true, code: 'stt_unavailable' });

async function deepgram(buffer, mimeType, language, terms) {
  const url = new URL('https://api.deepgram.com/v1/listen');
  url.searchParams.set('model', DEEPGRAM_MODEL);
  url.searchParams.set('language', language);
  url.searchParams.set('smart_format', 'true');
  url.searchParams.set('punctuate', 'true');
  for (const term of terms.slice(0, 40)) if (term) url.searchParams.append('keyterm', term);
  const r = await fetch(url, {
    method: 'POST',
    headers: { Authorization: `Token ${DEEPGRAM_KEY}`, 'Content-Type': mimeType || 'audio/webm' },
    body: buffer,
    signal: AbortSignal.timeout(15000),
  });
  if (!r.ok) {
    const body = await r.text().catch(() => '');
    throw Object.assign(new Error(`Deepgram ${r.status}`), { status: r.status, detail: body.slice(0, 160) });
  }
  const data = await r.json();
  const alt = data.results?.channels?.[0]?.alternatives?.[0];
  const transcript = alt?.transcript || '';
  if (!transcript) throw Object.assign(new Error('Deepgram returned an empty transcript'), { empty: true });
  return { transcript, language: alt?.languages?.[0] || language, provider: 'deepgram' };
}

async function sarvam(buffer, mimeType, languageCode) {
  const form = new FormData();
  const ext = mimeType.includes('wav') ? 'wav' : mimeType.includes('ogg') ? 'ogg' : mimeType.includes('mp4') ? 'm4a' : 'webm';
  form.append('file', new Blob([buffer], { type: mimeType }), `audio.${ext}`);
  form.append('model', SARVAM_MODEL);
  form.append('language_code', languageCode || 'unknown');
  const r = await fetch('https://api.sarvam.ai/speech-to-text', {
    method: 'POST',
    headers: { 'api-subscription-key': SARVAM_KEY },
    body: form,
    signal: AbortSignal.timeout(15000),
  });
  if (!r.ok) {
    const body = await r.text().catch(() => '');
    throw Object.assign(new Error(`Sarvam ${r.status}`), { status: r.status, detail: body.slice(0, 160) });
  }
  const data = await r.json();
  if (!data.transcript) throw Object.assign(new Error('Sarvam returned an empty transcript'), { empty: true });
  return { transcript: data.transcript, language: data.language_code || languageCode, provider: 'sarvam' };
}

export async function transcribe(buffer, mimeType = 'audio/webm', languageCode = 'hi-IN', { terms = [] } = {}) {
  const failures = [];
  if (DEEPGRAM_KEY) {
    const lang = deepgramLanguage(languageCode);
    if (lang) {
      try {
        const out = await deepgram(buffer, mimeType, lang, terms);
        console.log(`[stt] deepgram ok (${lang})`);
        return out;
      } catch (e) {
        failures.push(`deepgram failed (${e.status || e.message})`);
        if (e.detail) console.warn(`[stt] deepgram error body: ${e.detail}`);
      }
    } else {
      failures.push(`deepgram skipped (${languageCode} unsupported)`);
    }
  }
  if (SARVAM_KEY) {
    try {
      const out = await sarvam(buffer, mimeType, languageCode);
      console.log(`[stt] ${failures.length ? `${failures.join(' → ')} → ` : ''}sarvam ok`);
      return out;
    } catch (e) {
      failures.push(`sarvam failed (${e.status || e.message})`);
      if (e.detail) console.warn(`[stt] sarvam error body: ${e.detail}`);
    }
  }
  if (failures.length) console.warn(`[stt] ${failures.join(' → ')} → browser`);
  throw fail('Server speech-to-text unavailable. Use the browser microphone or type instead.');
}
