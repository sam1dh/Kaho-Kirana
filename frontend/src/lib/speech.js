// Voice in (browser Web Speech, or MediaRecorder → /api/stt for Deepgram/Sarvam) and voice out
// (Cartesia audio with speechSynthesis fallback).
import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../api.js';

const SR = typeof window !== 'undefined' ? window.SpeechRecognition || window.webkitSpeechRecognition : null;
const SILENCE_MS = 5000; // spec: silence for 5 s → stop listening, keep transcript
const MAX_RECORD_MS = 12000;
const TTS_TIMEOUT_MS = 2500; // slow voice → speak with the device instead of leaving the shopkeeper waiting

export const browserSttSupported = () => Boolean(SR);
export const recorderSupported = () => typeof window !== 'undefined' && !!navigator.mediaDevices?.getUserMedia && typeof MediaRecorder !== 'undefined';

/**
 * useSpeech({ locale: 'hi-IN', mode: 'browser' | 'server', onFinal(text) })
 * Tap to start, tap to stop. Browser mode auto-ends after a pause; both modes stop after 5 s of silence.
 * If the server transcriber fails, that utterance is dropped with a toast and the next tap uses the browser.
 */
export function useSpeech({ locale = 'hi-IN', mode = 'browser', onFinal }) {
  const [listening, setListening] = useState(false);
  const [interim, setInterim] = useState('');
  const [error, setError] = useState(null);
  const [serverDown, setServerDown] = useState(false);
  const cbRef = useRef(onFinal);
  const recRef = useRef(null);
  const interimRef = useRef('');
  cbRef.current = onFinal;

  const server = !serverDown && (mode === 'server' || (!SR && recorderSupported()));
  const supported = server ? recorderSupported() : Boolean(SR);

  const stop = useCallback(() => {
    const r = recRef.current;
    if (!r) return;
    try { r.stop(); } catch { /* already stopped */ }
  }, []);

  const startBrowser = useCallback(() => {
    const rec = new SR();
    rec.lang = locale;
    rec.interimResults = true;
    rec.continuous = false;
    rec.maxAlternatives = 1;
    let finalText = '';
    let heardSomething = false;
    let silenceTimer = setTimeout(() => { if (!heardSomething) rec.stop(); }, SILENCE_MS);
    rec.onresult = (e) => {
      heardSomething = true;
      clearTimeout(silenceTimer);
      silenceTimer = setTimeout(() => rec.stop(), SILENCE_MS);
      let inter = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i];
        if (r.isFinal) finalText += r[0].transcript + ' ';
        else inter += r[0].transcript;
      }
      interimRef.current = (finalText + inter).trim();
      setInterim(interimRef.current);
    };
    rec.onerror = (e) => { if (e.error !== 'no-speech' && e.error !== 'aborted') setError(e.error); };
    rec.onend = () => {
      clearTimeout(silenceTimer);
      recRef.current = null;
      setListening(false);
      const text = (finalText.trim() || interimRef.current).trim();
      interimRef.current = '';
      setInterim('');
      if (text) cbRef.current?.(text);
    };
    recRef.current = rec;
    rec.start();
  }, [locale]);

  const startServer = useCallback(async () => {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const mime = MediaRecorder.isTypeSupported('audio/webm') ? 'audio/webm' : '';
    const rec = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
    const chunks = [];
    const maxTimer = setTimeout(() => rec.state !== 'inactive' && rec.stop(), MAX_RECORD_MS);
    rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    rec.onstop = async () => {
      clearTimeout(maxTimer);
      stream.getTracks().forEach((t) => t.stop());
      recRef.current = null;
      setListening(false);
      setInterim('…');
      try {
        const blob = new Blob(chunks, { type: rec.mimeType || 'audio/webm' });
        const { transcript } = await api.stt(blob, locale);
        setInterim('');
        if (transcript?.trim()) cbRef.current?.(transcript.trim());
      } catch {
        // Server STT down: tell the user once, then use browser recognition from the next tap onwards.
        setInterim('');
        setServerDown(true);
        setError('stt-failed');
      }
    };
    recRef.current = rec;
    rec.start();
  }, [locale]);

  const start = useCallback(async () => {
    if (recRef.current) return;
    setError(null);
    setInterim('');
    stopSpeaking();
    try {
      setListening(true);
      if (server) await startServer();
      else startBrowser();
    } catch (e) {
      setListening(false);
      setError(e.name === 'NotAllowedError' ? 'not-allowed' : e.message);
    }
  }, [server, startBrowser, startServer]);

  const toggle = useCallback(() => (recRef.current ? stop() : start()), [start, stop]);

  useEffect(() => () => stop(), [stop]);

  return { listening, interim, error, supported, start, stop, toggle, serverDown };
}

// ── Text-to-speech ─────────────────────────────────────────
let voicesCache = [];
if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
  const load = () => { voicesCache = window.speechSynthesis.getVoices(); };
  load();
  window.speechSynthesis.onvoiceschanged = load;
}

let audioEl = null;
let speakToken = 0;
const ttsUrls = new Map(); // `${lang}:${text}` → object URL (small client cache)

export function stopSpeaking() {
  speakToken += 1;
  if (typeof window !== 'undefined' && audioEl) {
    try { audioEl.pause(); } catch { /* not playing */ }
    audioEl.onended = null;
    audioEl.onerror = null;
    audioEl.removeAttribute('src');
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) window.speechSynthesis.cancel();
}

function speakBrowser(msg, uiLang, done) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) { done(); return; }
  const voices = voicesCache.length ? voicesCache : window.speechSynthesis.getVoices();
  const hiVoice = voices.find((v) => v.lang === 'hi-IN') || voices.find((v) => v.lang?.startsWith('hi'));
  const enVoice = voices.find((v) => v.lang === 'en-IN') || voices.find((v) => v.lang?.startsWith('en'));
  let text = msg.text;
  let voice = enVoice;
  let lang = 'en-IN';
  if (uiLang === 'hi' && hiVoice && msg.say) { text = msg.say; voice = hiVoice; lang = 'hi-IN'; }
  const u = new SpeechSynthesisUtterance(String(text).replace(/₹/g, ''));
  u.lang = lang;
  if (voice) u.voice = voice;
  u.rate = 1.02;
  u.onend = done;
  u.onerror = done;
  window.speechSynthesis.speak(u);
}

function playUrl(url, token, done) {
  if (!audioEl) audioEl = new Audio();
  audioEl.onended = null;
  audioEl.onerror = null;
  audioEl.src = url;
  audioEl.onended = () => { if (token === speakToken) done(); };
  audioEl.onerror = () => { if (token === speakToken) done(); };
  return audioEl.play().then(() => true).catch(() => false);
}

/**
 * speak({ text, say }, 'hi', { tts: 'cartesia' | 'browser', queue, onend })
 * `say` is the Devanagari version for Hindi; with Cartesia it is sent with language hi.
 * Any TTS error or a slow reply falls back to the device voice for that reply.
 */
export function speak(msg, uiLang = 'hi', { queue = false, onend, tts = 'browser' } = {}) {
  if (!msg) { onend?.(); return; }
  if (!queue) stopSpeaking();
  const token = ++speakToken;
  const done = () => { if (token === speakToken) onend?.(); };

  if (tts !== 'cartesia' || typeof window === 'undefined') { speakBrowser(msg, uiLang, done); return; }

  const lang = uiLang === 'hi' && msg.say ? 'hi' : 'en';
  const text = String((lang === 'hi' && msg.say) || msg.text || '').replace(/₹/g, '').slice(0, 300);
  if (!text) { speakBrowser(msg, uiLang, done); return; }

  const cacheKey = `${lang}:${text}`;
  if (ttsUrls.has(cacheKey)) {
    playUrl(ttsUrls.get(cacheKey), token, done).then((ok) => { if (!ok && token === speakToken) speakBrowser(msg, uiLang, done); });
    return;
  }

  let timer;
  const timeout = new Promise((resolve) => { timer = setTimeout(() => resolve(null), TTS_TIMEOUT_MS); });
  Promise.race([api.tts(text, lang).catch(() => null), timeout])
    .then(async (blob) => {
      clearTimeout(timer);
      if (token !== speakToken) return; // a newer reply or the mic cancelled this one
      if (!blob) { speakBrowser(msg, uiLang, done); return; }
      const url = URL.createObjectURL(blob);
      if (ttsUrls.size >= 40) URL.revokeObjectURL(ttsUrls.values().next().value);
      ttsUrls.set(cacheKey, url);
      const ok = await playUrl(url, token, done);
      if (!ok && token === speakToken) speakBrowser(msg, uiLang, done);
    })
    .catch(() => { clearTimeout(timer); if (token === speakToken) speakBrowser(msg, uiLang, done); });
}
