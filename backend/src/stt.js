// Optional server-side speech-to-text via Sarvam (better for Hinglish + counter noise).
// The browser records audio (MediaRecorder) and POSTs the raw bytes to /api/stt.
// NOTE: verify accepted audio formats and the current model name in Sarvam's docs; convert to WAV if webm is rejected.

const KEY = process.env.SARVAM_API_KEY || '';
const MODEL = process.env.SARVAM_STT_MODEL || 'saarika:v2.5';

export const sttEnabled = () => Boolean(KEY);

export async function transcribe(buffer, mimeType = 'audio/webm', languageCode = 'hi-IN') {
  if (!KEY) throw Object.assign(new Error('Server STT not configured'), { status: 501, expose: true });
  const form = new FormData();
  const ext = mimeType.includes('wav') ? 'wav' : mimeType.includes('ogg') ? 'ogg' : mimeType.includes('mp4') ? 'm4a' : 'webm';
  form.append('file', new Blob([buffer], { type: mimeType }), `audio.${ext}`);
  form.append('model', MODEL);
  form.append('language_code', languageCode || 'unknown');
  const r = await fetch('https://api.sarvam.ai/speech-to-text', {
    method: 'POST',
    headers: { 'api-subscription-key': KEY },
    body: form,
    signal: AbortSignal.timeout(15000),
  });
  if (!r.ok) throw Object.assign(new Error(`Sarvam STT failed (${r.status}): ${await r.text()}`), { status: 502, expose: true });
  const data = await r.json();
  return { transcript: data.transcript || '', language: data.language_code || languageCode };
}
