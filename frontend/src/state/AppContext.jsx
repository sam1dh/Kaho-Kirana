// App state + the voice command loop: transcript → /api/interpret → resolved actions → draft / confirmations → spoken reply.
// Arithmetic for the draft bill happens here (qty × price); the server recomputes everything on save.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { api, getShopId, setShopId } from '../api.js';
import { useSpeech, speak } from '../lib/speech.js';
import { replies, strings, uiLang, sttLocale, reminderText, orderText } from '../i18n.js';
import { isYes, isNo, parseSpokenNumber, matchOption, titleCase, norm } from '../lib/words.js';
import { billTotal, money, waLink, rupee } from '../lib/format.js';

const Ctx = createContext(null);
export const useApp = () => useContext(Ctx);

const load = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
const save = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch { /* storage full / private mode */ } };
const join = (a, b) => (b ? { text: `${a.text} ${b.text}`, say: a.say && b.say ? `${a.say} ${b.say}` : undefined } : a);
const lineFromProduct = (p, qty, flags = {}) => ({ key: p.id, productId: p.id, name: p.name_en, name_hi: p.name_hi, unit: p.unit, pack_size: p.pack_size, price: Number(p.price), qty, flags });

export function AppProvider({ children }) {
  const [profile, setProfileState] = useState(() => load('kk.profile'));
  const [config, setConfig] = useState(null);
  const [snap, setSnapState] = useState(null);
  const [summary, setSummary] = useState(null);
  const [screen, setScreen] = useState('home');
  const [draft, setDraftState] = useState([]);
  const [pending, setPendingState] = useState(null);
  const [choice, setChoiceState] = useState(null);
  const [answer, setAnswer] = useState(null);
  const [reply, setReply] = useState(null);
  const [heard, setHeard] = useState('');
  const [unclear, setUnclear] = useState('');
  const [lastBill, setLastBill] = useState(null);
  const [busy, setBusy] = useState(false);
  const [toast, setToastState] = useState(null);
  const [typeOpen, setTypeOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const draftRef = useRef([]);
  const historyRef = useRef([]);
  const pendingRef = useRef(null);
  const choiceRef = useRef(null);
  const snapRef = useRef(null);
  const autoTokenRef = useRef(0);
  const speechRef = useRef(null);
  const profileRef = useRef(profile);
  profileRef.current = profile;

  const lang = profile?.language || 'hi';
  const ul = uiLang(lang);
  const R = useMemo(() => replies(ul), [ul]);
  const S = useMemo(() => strings(ul), [ul]);

  // ── setters that keep refs in sync (async flows read refs) ──
  const setProfile = useCallback((p) => { save('kk.profile', p); profileRef.current = p; setProfileState(p); }, []);
  const setSnap = useCallback((s) => { snapRef.current = s; setSnapState(s); }, []);
  const setDraft = useCallback((next, { record = true } = {}) => {
    if (record) historyRef.current.push(draftRef.current);
    draftRef.current = next;
    setDraftState(next);
  }, []);
  const setPending = useCallback((p) => { pendingRef.current = p; setPendingState(p); }, []);
  const setChoice = useCallback((c) => { choiceRef.current = c; setChoiceState(c); }, []);
  const toastTimer = useRef(null);
  const showToast = useCallback((text) => {
    setToastState(text);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToastState(null), 3200);
  }, []);

  const say = useCallback((msg, opts = {}) => {
    if (!msg) return;
    setReply(msg);
    autoTokenRef.current += 1;
    const token = autoTokenRef.current;
    const auto = Boolean(opts.autoListen);
    if (profileRef.current?.voiceReplies !== false) {
      speak(msg, ul, {
        tts: config?.tts || 'browser',
        queue: opts.queue,
        onend: auto
          ? () => setTimeout(() => {
            const s = speechRef.current;
            if (!s || s.listening) return;
            if (token !== autoTokenRef.current) return;
            if (!pendingRef.current && !choiceRef.current) return;
            if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
            s.start();
          }, 450)
          : undefined,
      });
    }
  }, [ul, config?.tts]);

  const products = () => new Map((snapRef.current?.products || []).map((p) => [p.id, p]));
  const customerById = (id) => snapRef.current?.customers.find((c) => c.id === id);

  const refresh = useCallback(async () => {
    if (!getShopId()) return;
    const s = await api.snapshot();
    setSnap(s);
    api.summary().then(setSummary).catch(() => {});
  }, [setSnap]);

  useEffect(() => {
    api.config().then(setConfig).catch(() => setConfig({ llm: 'offline', stt: 'browser' }));
  }, []);
  useEffect(() => {
    if (getShopId()) refresh().catch(() => {});
  }, [refresh, profile?.shopName]);

  // ── Speech ────────────────────────────────────────────────
  const handleRef = useRef(null);
  const speech = useSpeech({
    locale: sttLocale(lang),
    // Any server transcriber (deepgram / sarvam) records and uploads; "browser" uses Web Speech.
    mode: config?.stt && config.stt !== 'browser' ? 'server' : 'browser',
    onFinal: (t) => handleRef.current?.(t),
  });
  speechRef.current = speech;
  const micBlocked = profile?.micDenied || !speech.supported;
  const toggleMic = useCallback(() => {
    if (micBlocked) { setTypeOpen(true); if (!speech.supported) showToast(S.micUnsupported); return; }
    speech.toggle();
  }, [micBlocked, speech, showToast, S]);
  useEffect(() => {
    if (speech.error === 'not-allowed') { showToast(S.micUnsupported); setTypeOpen(true); }
    else if (speech.error === 'stt-failed') showToast(S.sttFallback);
  }, [speech.error, showToast, S]);

  // ── Draft helpers ─────────────────────────────────────────
  function addTo(lines, p, qty, qtyDefaulted) {
    const i = lines.findIndex((l) => l.productId === p.id);
    if (i >= 0) {
      const copy = [...lines];
      copy[i] = { ...copy[i], qty: money(copy[i].qty + qty), flags: { ...copy[i].flags, changed: true } };
      return copy;
    }
    return [...lines, lineFromProduct(p, qty, { qtyDefaulted, added: true })];
  }
  const withFlags = (lines) => {
    const P = products();
    return lines.map((l) => ({ ...l, flags: { ...l.flags, lowStock: l.productId ? l.qty > (P.get(l.productId)?.stock ?? Infinity) : false } }));
  };

  // ── Commit ────────────────────────────────────────────────
  async function commit(method, customer) {
    const lines = draftRef.current;
    if (!lines.length) return say(R.emptyBill());
    setBusy(true);
    try {
      const res = await api.commitBill({
        lines: lines.map((l) => (l.productId ? { productId: l.productId, qty: l.qty } : { name: l.name, price: l.price, qty: l.qty })),
        payment: method,
        customerId: customer?.id || null,
      });
      setSnap(res.snapshot);
      api.summary().then(setSummary).catch(() => {});
      const bill = { ...res.bill, customer: res.customer || null };
      setLastBill(bill);
      setDraft([], { record: false });
      historyRef.current = [];
      say(method === 'credit' ? R.creditAdded(res.customer, bill.total) : R.paid(method, bill.total));
      if (res.lowStock?.length) {
        const queue = res.lowStock.slice(1).map((p) => p.id);
        setTimeout(() => askReorder(res.lowStock[0].id, { queue }), 300);
      }
    } catch (e) {
      say(R.error());
      showToast(e.message);
    } finally {
      setBusy(false);
    }
  }

  function setPayment(a) {
    const lines = draftRef.current;
    if (!lines.length) return say(R.emptyBill());
    if (a.method !== 'credit') return commit(a.method);
    const c = customerById(a.customerId);
    if (!c) return askCustomer();
    const total = billTotal(lines);
    setPending({ kind: 'credit', customer: c, total, before: c.balance, after: money(c.balance + total) });
    say(R.confirmCredit(c, total, money(c.balance + total)), { autoListen: true });
  }

  // Customer pays udhaar: confirmation sheet before the negative ledger entry is saved.
  function setPaymentReceived({ customerId, amount }) {
    const c = customerById(customerId);
    if (!c) return askPayer('', null, amount);
    const amt = money(amount);
    if (!(amt > 0)) return say(R.clarify(), { autoListen: true });
    const after = money(c.balance - amt);
    setPending({ kind: 'payment', customer: c, amount: amt, before: c.balance, after });
    say(R.confirmPayment(c, amt, after), { autoListen: true });
  }

  function askPaymentAmount(customer) {
    setPending({ kind: 'payment_amount', customer });
    say(R.askPaymentAmount(customer), { autoListen: true });
  }

  function askCustomer(heardName, options) {
    const all = snapRef.current?.customers || [];
    const opts = options?.length ? options : [...all].sort((x, y) => y.balance - x.balance);
    setChoice({ kind: 'customer', then: { type: 'set_payment', method: 'credit' }, options: opts, heard: heardName });
    say(options?.length > 1 && heardName ? R.whichCustomer(titleCase(heardName), options) : R.whoCredit(), { autoListen: true });
  }

  function askPayer(heardName, options, amount) {
    const all = snapRef.current?.customers || [];
    const opts = options?.length ? options : [...all].sort((x, y) => y.balance - x.balance);
    setChoice({ kind: 'customer', then: { type: 'receive_payment', amount }, options: opts, heard: heardName });
    say(options?.length > 1 && heardName ? R.whichCustomer(titleCase(heardName), options) : R.whoPayment(), { autoListen: true });
  }

  function askReorder(productId, opts = {}) {
    const P = products();
    let p = productId ? P.get(productId) : null;
    if (!p) p = (snapRef.current?.products || []).filter((x) => x.stock <= x.reorder_level).sort((a, b) => a.stock - b.stock)[0];
    if (!p) return say(R.allStockOk());
    const dists = snapRef.current?.distributors || [];
    const distributor = dists.find((d) => d.id === p.distributor_id) || dists[0];
    const queue = opts.queue || [];
    setPending({ kind: 'order', product: p, qty: Number(p.reorder_qty) || 48, distributor, queue });
    say(R.askReorder(p, Number(p.reorder_qty) || 48), { autoListen: true });
  }

  async function askRemind(min) {
    const d = await api.dues(min);
    if (!d.items.length) return say(R.noDues(min));
    setPending({ kind: 'remind', customers: d.items, min });
    say(R.askRemind(d.items.length, min), { autoListen: true });
  }

  async function runQuery(a) {
    const type = a.query;
    if (type === 'balance') {
      const d = await api.query('balance', { customerId: a.customerId });
      setAnswer({ kind: 'balance', data: d.customer });
      return say(R.balance(d.customer));
    }
    if (type === 'dues') {
      const d = await api.dues(1);
      setAnswer({ kind: 'dues', data: d.items });
      return say(R.dues(d.items));
    }
    const d = await api.query(type);
    setAnswer({ kind: type, data: d });
    if (type === 'sales_today') say(R.sales(d));
    else if (type === 'low_stock') say(R.lowList(d.items));
    else if (type === 'expiring') say(R.expList(d.items));
    else if (type === 'top_items') say(R.top(d.items));
  }

  async function undo() {
    if (historyRef.current.length) {
      const prev = historyRef.current.pop();
      draftRef.current = prev;
      setDraftState(prev);
      return say(R.undoneDraft(billTotal(prev)));
    }
    const { action } = await api.lastAction();
    if (!action) return say(R.nothingToUndo());
    const P = products();
    const desc = action.type === 'bill'
      ? `${rupee(action.bill?.total || 0)} ${ul === 'hi' ? 'ka bill' : 'bill'}${action.bill?.customer_id ? ` (${customerById(action.bill.customer_id)?.name || ''})` : ''}`
      : action.type === 'payment'
        ? `${rupee(action.payload.amount)} ${ul === 'hi' ? 'jama' : 'payment'} (${customerById(action.payload.customerId)?.name || ''})`
        : `${P.get(action.payload.productId)?.name_en || ''} +${action.payload.qty} stock`;
    setPending({ kind: 'undo_server', action, desc });
    say(R.confirmUndo(desc), { autoListen: true });
  }

  function openWhatsApp(url) {
    const w = window.open(url, '_blank', 'noopener');
    if (!w) setAnswer({ kind: 'whatsapp', url }); // popup blocked (voice confirm has no user gesture) → show a button
  }

  async function confirmPending() {
    const p = pendingRef.current;
    if (!p) return;
    setPending(null);
    try {
      if (p.kind === 'credit') return await commit('credit', p.customer);
      if (p.kind === 'payment') {
        const r = await api.receivePayment({ customerId: p.customer.id, amount: p.amount });
        setSnap(r.snapshot);
        api.summary().then(setSummary).catch(() => {});
        return say(R.paymentReceived(r.customer, p.amount, r.customer.balance));
      }
      if (p.kind === 'order') {
        openWhatsApp(waLink(p.distributor?.phone, orderText(p.product, p.qty, snapRef.current?.shop?.name || '', ul)));
        say(R.orderOpened());
        if (p.queue?.length) setTimeout(() => askReorder(p.queue[0], { queue: p.queue.slice(1) }), 1100);
        return;
      }
      if (p.kind === 'remind') {
        setAnswer({ kind: 'reminders', data: p.customers });
        return say(R.remindersReady(p.customers.length));
      }
      if (p.kind === 'undo_server') {
        const r = await api.undo(p.action.id);
        setSnap(r.snapshot);
        api.summary().then(setSummary).catch(() => {});
        setLastBill(null);
        return say(R.undone(p.desc));
      }
      if (p.kind === 'new_customer') {
        const r = await api.addCustomer({ name: p.name });
        setSnap(r.snapshot);
        say(R.customerAdded(p.name));
        if (p.then?.type === 'set_payment') setTimeout(() => setPayment({ method: 'credit', customerId: r.customer.id }), 50);
        if (p.then?.type === 'receive_payment') setTimeout(() => setPaymentReceived({ customerId: r.customer.id, amount: p.then.amount }), 50);
      }
    } catch (e) {
      say(R.error());
      showToast(e.message);
    }
  }

  function cancelPending() {
    const p = pendingRef.current;
    setPending(null);
    say(R.cancelled());
    if (p?.kind === 'order' && p.queue?.length) setTimeout(() => askReorder(p.queue[0], { queue: p.queue.slice(1) }), 900);
  }

  function addCustom(name, price, qty = 1) {
    const line = { key: `c-${Date.now()}`, productId: null, name: titleCase(name), name_hi: '', unit: 'pc', pack_size: 1, price: Number(price), qty: Number(qty) || 1, flags: { changed: true } };
    const lines = [...draftRef.current.map((l) => ({ ...l, flags: { ...l.flags, changed: false } })), line];
    setDraft(lines);
    setPending(null);
    setScreen('billing');
    say(R.itemsTotal(lines.length, billTotal(lines)));
  }

  function pickChoice(opt) {
    const c = choiceRef.current;
    setChoice(null);
    if (!c) return;
    if (c.kind === 'customer') {
      if (c.then?.type === 'query') return runQuery({ query: 'balance', customerId: opt.id });
      if (c.then?.type === 'receive_payment') return setPaymentReceived({ customerId: opt.id, amount: c.then.amount });
      return setPayment({ method: 'credit', customerId: opt.id });
    }
    const P = products();
    const p = P.get(opt.productId);
    let lines = draftRef.current.map((l) => ({ ...l, flags: { ...l.flags, changed: false } }));
    if (c.then === 'remove') {
      lines = lines.filter((l) => l.productId !== p.id);
    } else if (c.then === 'edit' && lines.some((l) => l.productId === p.id)) {
      lines = lines.map((l) => (l.productId === p.id ? { ...l, qty: opt.qty, flags: { ...l.flags, changed: true } } : l));
    } else {
      lines = addTo(lines, p, opt.qty, c.qtyDefaulted);
    }
    lines = withFlags(lines);
    setDraft(lines);
    setScreen('billing');
    say(R.itemsTotal(lines.length, billTotal(lines)));
  }

  // Non-draft actions
  async function handleOther(a, res, addedCount) {
    switch (a.type) {
      case 'set_payment': return setPayment(a);
      case 'receive_payment': return setPaymentReceived(a);
      case 'add_stock': {
        const r = await api.addStock({ productId: a.productId, qty: a.qty, cost: a.cost || 0, expiry: a.expiry || null });
        setSnap(r.snapshot);
        api.summary().then(setSummary).catch(() => {});
        return say(R.stockAdded(r.product, a.qty, r.product.stock));
      }
      case 'query': return runQuery(a);
      case 'reorder': return askReorder(a.productId);
      case 'remind': return askRemind(a.minAmount);
      case 'undo': return undo();
      case 'confirm': return pendingRef.current ? confirmPending() : say(R.clarify());
      case 'cancel': return pendingRef.current ? cancelPending() : undefined;
      case 'choose_product': {
        const P = products();
        const options = a.options.map((o) => ({ ...o, product: P.get(o.productId) })).filter((o) => o.product);
        setChoice({ kind: 'product', then: a.then, options, qtyDefaulted: a.qtyDefaulted, heard: a.heard });
        return say(R.whichProduct(options.map((o) => o.product)), { autoListen: true });
      }
      case 'choose_customer': {
        const opts = (a.options || []).map(customerById).filter(Boolean);
        if (a.then?.type === 'query') {
          setChoice({ kind: 'customer', then: a.then, options: opts, heard: a.heard });
          return say(R.whichCustomer(titleCase(a.heard || ''), opts), { autoListen: true });
        }
        if (a.then?.type === 'receive_payment') return askPayer(a.heard, opts, a.then.amount);
        return askCustomer(a.heard, opts);
      }
      case 'unknown_product':
        setPending({ kind: 'price', name: a.name, qty: a.qty });
        return say(R.unknownProduct(), { autoListen: true });
      case 'unknown_customer':
        setPending({ kind: 'new_customer', name: a.name, then: a.then });
        return say(R.unknownCustomer(a.name), { autoListen: true });
      default:
        if (addedCount) return say(R.partialClarify());
        return say(res.reply_text ? { text: res.reply_text } : R.clarify());
    }
  }

  async function apply(res) {
    const P = products();
    let lines = draftRef.current.map((l) => ({ ...l, flags: { ...l.flags, changed: false, added: false } }));
    let added = 0;
    let changed = null;
    let unclearPart = '';
    const warn = [];
    let other = null;
    for (const a of res.actions) {
      if (a.type === 'clarify' && a.heard) unclearPart = a.heard;
      if (a.type === 'add_item') {
        const p = P.get(a.productId);
        if (!p) continue;
        lines = addTo(lines, p, a.qty, a.qtyDefaulted);
        added++;
        const total = lines.find((l) => l.productId === p.id).qty;
        if (total > p.stock) warn.push(p);
      } else if (a.type === 'edit_item') {
        const idx = a.productId ? lines.findIndex((l) => l.productId === a.productId) : lines.length - 1;
        if (idx < 0) {
          const p = P.get(a.productId);
          if (p) { lines = addTo(lines, p, a.qty); added++; }
          continue;
        }
        lines = lines.map((l, i) => (i === idx ? { ...l, qty: a.qty, flags: { ...l.flags, changed: true, qtyDefaulted: false } } : l));
        changed = { kind: 'edit', line: lines[idx] };
      } else if (a.type === 'remove_item') {
        const l = lines.find((x) => x.productId === a.productId);
        if (l) { lines = lines.filter((x) => x !== l); changed = { kind: 'remove', line: l }; }
      } else if (!other) {
        other = a;
      }
    }
    setUnclear(unclearPart);
    if (added || changed) {
      setDraft(withFlags(lines));
      setLastBill(null);
      setScreen('billing');
    }
    if (other) return handleOther(other, res, added);
    const total = billTotal(lines);
    if (added) {
      let msg = R.itemsTotal(lines.length, total);
      if (warn[0]) msg = join(msg, R.lowStockWarn(warn[0], warn[0].stock));
      return say(msg);
    }
    if (changed?.kind === 'edit') return say(R.lineChanged(changed.line, total));
    if (changed?.kind === 'remove') return say(R.removed(changed.line, total));
    return say(R.clarify());
  }

  // ── Entry point for every utterance (voice or typed) ──────
  const handle = useCallback(async (raw) => {
    const text = String(raw || '').trim();
    if (!text) return;
    setHeard(text);
    setUnclear('');
    setAnswer(null);
    const p = pendingRef.current;
    if (p) {
      if (p.kind === 'price') {
        const n = parseSpokenNumber(text);
        if (n) return addCustom(p.name, n, p.qty);
        if (isNo(text)) return cancelPending();
      } else if (p.kind === 'payment_amount') {
        const n = parseSpokenNumber(text);
        if (n) return setPaymentReceived({ customerId: p.customer.id, amount: n });
        if (/\b(pura|poora|puri|poori|full|sab|sara|saara)\b/.test(norm(text))) {
          return setPaymentReceived({ customerId: p.customer.id, amount: p.customer.balance });
        }
        if (isNo(text)) return cancelPending();
      } else if (isYes(text)) return confirmPending();
      else if (isNo(text)) return cancelPending();
      setPending(null); // anything else: drop the question and treat as a new command ("silence or nahi cancels")
    }
    const c = choiceRef.current;
    if (c) {
      const namesOf = c.kind === 'customer' ? (o) => [o.name, o.name_hi, ...(o.aliases || [])] : (o) => [o.product.name_en, o.product.name_hi, ...(o.product.aliases || [])];
      const opt = matchOption(text, c.options, namesOf);
      if (opt) return pickChoice(opt);
      setChoice(null);
    }
    setBusy(true);
    try {
      const res = await api.interpret(text, draftRef.current.filter((l) => l.productId).map((l) => ({ productId: l.productId, qty: l.qty })), lang);
      await apply(res);
    } catch (e) {
      say(R.error());
      showToast(e.message);
    } finally {
      setBusy(false);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lang, R]);
  handleRef.current = handle;

  // ── Tap actions (no voice) ────────────────────────────────
  const changeQty = (key, delta) => {
    const lines = draftRef.current
      .map((l) => (l.key === key ? { ...l, qty: money(Math.max(0, l.qty + delta)), flags: { ...l.flags, changed: true, qtyDefaulted: false } } : { ...l, flags: { ...l.flags, changed: false } }))
      .filter((l) => l.qty > 0);
    setDraft(withFlags(lines));
  };
  const removeLine = (key) => setDraft(draftRef.current.filter((l) => l.key !== key));
  const newBill = () => { setDraft([], { record: false }); historyRef.current = []; setLastBill(null); setReply(null); setHeard(''); setUnclear(''); };

  const finishOnboarding = (p, snapshot) => {
    if (snapshot) setSnap(snapshot);
    setProfile({ ...p, onboarded: true });
    setScreen('home');
    refresh().catch(() => {});
  };
  const logout = () => { setShopId(''); setProfile(null); setSnap(null); setSummary(null); newBill(); };
  const resetDemo = async () => {
    const r = await api.reset();
    setSnap(r.snapshot);
    api.summary().then(setSummary).catch(() => {});
    newBill();
    showToast(S.resetDone);
  };

  const value = {
    profile, setProfile, config, snap, setSnap, summary, refresh, screen, setScreen, lang, ul, S, R,
    draft, pending, choice, answer, setAnswer, reply, heard, unclear, lastBill, busy, toast, showToast,
    speech, toggleMic, micBlocked, handle, say,
    setPayment, setPaymentReceived, askCustomer, askPayer, askPaymentAmount, askReorder, askRemind, runQuery, undo, confirmPending, cancelPending, pickChoice, addCustom,
    setChoice, changeQty, removeLine, newBill, finishOnboarding, logout, resetDemo,
    typeOpen, setTypeOpen, settingsOpen, setSettingsOpen,
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
