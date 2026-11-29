// Server-side text-to-speech: Cartesia (warm female Hindi voice) → the browser's speechSynthesis.
// Audio is cached in memory so repeated replies ("Theek hai, rehne diya.") don't cost a new call.

const KEY = process.env.CARTESIA_API_KEY || '';
const MODEL = process.env.CARTESIA_MODEL || 'sonic-3.5';
const VERSION = process.env.CARTESIA_VERSION || '2026-08-14';
// Meera — friendly, approachable Hindi female voice (Cartesia voice library).
const VOICE_ID = process.env.CARTESIA_VOICE_ID || 'a81fccdc-5595-4dfc-ae76-4de6a515b8a2';
const TIMEOUT_MS = 8000;
const CACHE_MAX = 200;

const cache = new Map(); // `${lang}:${text}` → Buffer, oldest first

export const ttsInfo = () => (KEY ? 'cartesia' : 'browser');
export const ttsVoice = () => ({ id: VOICE_ID, name: 'Meera' });

function remember(key, buf) {
  cache.set(key, buf);
  if (cache.size > CACHE_MAX) cache.delete(cache.keys().next().value);
}

export async function synthesize(text, lang = 'hi') {
  const clean = String(text).replace(/₹/g, '').trim().slice(0, 300);
  if (!clean) throw Object.assign(new Error('No text to speak'), { status: 400, expose: true });
  const language = lang === 'hi' ? 'hi' : 'en';
  const key = `${language}:${clean}`;
  const hit = cache.get(key);
  if (hit) {
    // refresh LRU position
    cache.delete(key);
    cache.set(key, hit);
    return { buffer: hit, contentType: 'audio/mpeg', provider: 'cache' };
  }
  if (!KEY) throw Object.assign(new Error('Server TTS not configured'), { status: 501, expose: true, code: 'tts_unavailable' });

  const r = await fetch('https://api.cartesia.ai/tts/bytes', {
    method: 'POST',
    headers: { Authorization: `Bearer ${KEY}`, 'Cartesia-Version': VERSION, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model_id: MODEL,
      transcript: clean,
      voice: { mode: 'id', id: VOICE_ID },
      language, // send the Devanagari `say` text with hi, the Latin text with en
      output_format: { container: 'mp3', bit_rate: 128000, sample_rate: 44100 },
    }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!r.ok) {
    const body = await r.text().catch(() => '');
    console.warn(`[tts] cartesia failed (${r.status}): ${body.slice(0, 160)}`);
    throw Object.assign(new Error('Voice unavailable'), { status: 502, expose: true, code: 'tts_unavailable' });
  }
  const buffer = Buffer.from(await r.arrayBuffer());
  if (!buffer.length) throw Object.assign(new Error('Voice returned no audio'), { status: 502, expose: true, code: 'tts_unavailable' });
  remember(key, buffer);
  return { buffer, contentType: 'audio/mpeg', provider: 'cartesia' };
}
