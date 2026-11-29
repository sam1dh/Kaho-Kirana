// Voice in (Web Speech API, or MediaRecorder → /api/stt for Sarvam) and voice out (speechSynthesis).
import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../api.js';

const SR = typeof window !== 'undefined' ? window.SpeechRecognition || window.webkitSpeechRecognition : null;
const SILENCE_MS = 5000; // spec: silence for 5 s → stop listening, keep transcript
const MAX_RECORD_MS = 12000;

export const browserSttSupported = () => Boolean(SR);
export const recorderSupported = () => typeof window !== 'undefined' && !!navigator.mediaDevices?.getUserMedia && typeof MediaRecorder !== 'undefined';

/**
 * useSpeech({ locale: 'hi-IN', mode: 'browser' | 'server', onFinal(text) })
 * Tap to start, tap to stop. Browser mode auto-ends after a pause; both modes stop after 5 s of silence.
 */
export function useSpeech({ locale = 'hi-IN', mode = 'browser', onFinal }) {
  const [listening, setListening] = useState(false);
  const [interim, setInterim] = useState('');
  const [error, setError] = useState(null);
  const cbRef = useRef(onFinal);
  const recRef = useRef(null);
  const interimRef = useRef('');
  cbRef.current = onFinal;

  const server = mode === 'server' || (!SR && recorderSupported());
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
      } catch (e) {
        setInterim('');
        setError(e.message);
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

  return { listening, interim, error, supported, start, stop, toggle };
}

// ── Text-to-speech ─────────────────────────────────────────
let voicesCache = [];
if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
  const load = () => { voicesCache = window.speechSynthesis.getVoices(); };
  load();
  window.speechSynthesis.onvoiceschanged = load;
}

export function stopSpeaking() {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) window.speechSynthesis.cancel();
}

/**
 * speak({ text, say }, 'hi') — `say` is the Devanagari version for Hindi voices; falls back to the
 * Latin `text` with an Indian-English voice if the device has no Hindi voice.
 */
export function speak(msg, uiLang = 'hi', { queue = false, onend } = {}) {
  const done = () => { if (typeof onend === 'function') onend(); };
  if (typeof window === 'undefined' || !('speechSynthesis' in window) || !msg) { done(); return; }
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
  if (!queue) window.speechSynthesis.cancel();
  window.speechSynthesis.speak(u);
}
