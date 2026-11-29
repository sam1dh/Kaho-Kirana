// Onboarding: Welcome → Language → Intro (3) → Shop info → Mic permission → First voice try → Done
import { useEffect, useMemo, useState } from 'react';
import { useApp } from '../../state/AppContext.jsx';
import { api, setShopId } from '../../api.js';
import { Button, BrandMark, TopBar, MicFab, ShopIllustration } from '../../components/ui.jsx';
import Icon from '../../components/Icon.jsx';
import { LANGS, strings, uiLang, sttLocale } from '../../i18n.js';
import { useSpeech, browserSttSupported } from '../../lib/speech.js';
import { parseSpokenDigits } from '../../lib/words.js';
import { rupee, qtyLabel, billTotal } from '../../lib/format.js';

const STEPS = ['welcome', 'language', 'intro', 'shop', 'mic', 'try', 'done'];

function FieldMic({ locale, onText, label }) {
  const s = useSpeech({ locale, onFinal: onText });
  if (!s.supported) return null;
  return (
    <button type="button" className={`field-mic ${s.listening ? 'on' : ''}`} onClick={s.toggle} aria-label={label}>
      <Icon name="mic" size={18} stroke={2.2} />
    </button>
  );
}

function Welcome({ S, onStart, onLogin }) {
  return (
    <div className="onb welcome">
      <ShopIllustration />
      <div className="lockup"><BrandMark size={36} /><span>Kaho Kirana</span></div>
      <h1 className="display center">{S.tagline}</h1>
      <p className="lead center">{S.welcomeSub}</p>
      <div className="onb-foot">
        <Button icon="arrow" onClick={onStart}>{S.start}</Button>
        <p className="center small">{S.haveAccount} <button className="link-btn inline" onClick={onLogin}>{S.login}</button></p>
      </div>
    </div>
  );
}

function Login({ S, onBack, onDone }) {
  const [id, setId] = useState('');
  const [err, setErr] = useState('');
  const submit = async (e) => {
    e.preventDefault();
    setShopId(id.trim());
    try {
      const snap = await api.snapshot();
      onDone(snap);
    } catch {
      setShopId('');
      setErr(S.loginFail);
    }
  };
  return (
    <div className="onb">
      <TopBar onBack={onBack} />
      <h1 className="title">{S.loginTitle}</h1>
      <p className="lead">{S.loginSub}</p>
      <form onSubmit={submit} className="stack">
        <input className="input" value={id} onChange={(e) => setId(e.target.value)} placeholder="xxxxxxxx-xxxx-…" aria-label="Shop ID" />
        {err && <p className="error">{err}</p>}
        <Button type="submit" icon="arrow">{S.loginBtn}</Button>
      </form>
    </div>
  );
}

function Language({ S, primary, secondary, setLangs, onNext, onBack }) {
  const tap = (code) => {
    if (code === primary) { if (secondary) setLangs(secondary, null); return; }
    if (code === secondary) return setLangs(primary, null);
    if (!primary) return setLangs(code, secondary);
    setLangs(primary, code);
  };
  return (
    <div className="onb">
      <TopBar step={1} onBack={onBack} />
      <h1 className="title">{S.langTitle}</h1>
      <p className="lead">{S.langSub}</p>
      <div className="legend"><span><i className="n1">1</i>{S.primaryLang}</span><span><i className="n2">2</i>{S.secondaryLang}</span></div>
      <div className="lang-grid">
        {LANGS.map((l) => {
          const sel = l.code === primary ? 1 : l.code === secondary ? 2 : 0;
          return (
            <button key={l.code} className={`lang-card sel${sel}`} onClick={() => tap(l.code)} aria-pressed={!!sel}>
              <b className={`script-${l.script}`}>{l.native}</b>
              <small>{l.en}</small>
              {sel > 0 && <i className={`n${sel}`}>{sel}</i>}
            </button>
          );
        })}
      </div>
      <p className="center small muted">{S.langNote}</p>
      <div className="onb-foot"><Button icon="arrow" onClick={onNext} disabled={!primary}>{S.next}</Button></div>
    </div>
  );
}

function IntroArt({ i }) {
  if (i === 0) return (
    <div className="intro-art">
      <div className="bubble-user"><Icon name="mic" size={16} /> “Do kilo atta, ek Parle-G”</div>
      <div className="mini-bill">
        <div className="mb-head"><small>NAYA BILL</small><span className="live-dot">Live</span></div>
        <div className="mb-line"><span>Aashirvaad Atta 1kg<small>2 × ₹55</small></span><b>₹110</b></div>
        <div className="mb-line"><span>Parle-G<small>1 × ₹10</small></span><b>₹10</b></div>
        <div className="mb-total"><span>Total</span><b>₹120</b></div>
      </div>
      <div className="assistant-chip"><Icon name="volume" size={16} /> “Total 120 rupaye. Theek hai?”</div>
    </div>
  );
  if (i === 1) return (
    <div className="intro-art">
      <div className="mini-bill">
        <div className="mb-cust"><span className="avatar sm">S</span><span><b>Sharma ji</b><small>Khata</small></span><b className="due">₹450</b></div>
        <div className="mb-line"><span>Aaj · Atta, Parle-G</span><b>+ ₹120</b></div>
        <div className="mb-line"><span>12 Nov · Jama kiya</span><b className="sky">− ₹200</b></div>
      </div>
      <div className="wa-bubble">Namaste Sharma ji, aapke ₹450 baaki hain. Suvidha ho to chuka dein. Dhanyavaad!</div>
    </div>
  );
  return (
    <div className="intro-art">
      <div className="mini-bill">
        {[['Parle-G', '120', 90], ['Amul Doodh 500ml', '15', 38], ['Maggi', '6 bache', 10]].map(([n, q, w]) => (
          <div key={n} className="mb-stock"><span>{n}<b className={w < 20 ? 'sky' : ''}>{q}</b></span><div className="bar"><i style={{ width: `${w}%` }} /></div></div>
        ))}
      </div>
      <div className="assistant-dark">
        <p><Icon name="sparkle" size={16} /> Maggi sirf 6 bache hain. Distributor ko 2 peti ka order bhejun?</p>
        <div><span className="chip-sky">Haan, bhej do</span><span className="chip-outline">Nahi</span></div>
      </div>
    </div>
  );
}

function Intro({ S, onNext, onBack }) {
  const [i, setI] = useState(0);
  const slides = [[S.intro1, S.intro1Sub], [S.intro2, S.intro2Sub], [S.intro3, S.intro3Sub]];
  return (
    <div className="onb">
      <TopBar step={2} onBack={() => (i ? setI(i - 1) : onBack())} onSkip={onNext} skipLabel={S.skip} />
      <div className="intro-card"><IntroArt i={i} /></div>
      <h1 className="title">{slides[i][0]}</h1>
      <p className="lead">{slides[i][1]}</p>
      <div className="dots">{slides.map((_, k) => <i key={k} className={k === i ? 'on' : ''} />)}</div>
      <div className="onb-foot"><Button icon="arrow" onClick={() => (i < 2 ? setI(i + 1) : onNext())}>{S.next}</Button></div>
    </div>
  );
}

function ShopInfo({ S, locale, form, setForm, onNext, onBack, busy, error }) {
  const [touched, setTouched] = useState(false);
  const phoneOk = /^\d{10}$/.test(form.phone);
  const ok = form.shopName.trim() && form.ownerName.trim() && phoneOk;
  const set = (k) => (v) => setForm({ ...form, [k]: k === 'phone' ? v.replace(/\D/g, '').slice(-10) : v });
  const field = (k, label, icon, ph, extra = {}) => (
    <label className="field">
      <span className="field-label">{label} {extra.optional && <em>{S.optional}</em>}</span>
      <span className="input-wrap">
        {extra.prefix ? <span className="prefix">+91</span> : <Icon name={icon} size={20} className="muted" />}
        <input value={form[k]} onChange={(e) => set(k)(e.target.value)} placeholder={ph} inputMode={extra.numeric ? 'numeric' : 'text'} aria-label={label} />
        <FieldMic locale={locale} onText={(t) => set(k)(k === 'phone' ? (parseSpokenDigits(t) || t) : t.replace(/[.।]$/, ''))} label={label} />
      </span>
      {extra.help && <small className="help">{extra.help}</small>}
      {extra.error && <small className="error">{extra.error}</small>}
    </label>
  );
  return (
    <div className="onb">
      <TopBar step={3} onBack={onBack} />
      <h1 className="title">{S.shopTitle}</h1>
      <p className="lead">{S.shopSub}</p>
      <form className="stack" onSubmit={(e) => { e.preventDefault(); setTouched(true); if (ok) onNext(); }}>
        {field('shopName', S.shopName, 'store', S.shopNamePh)}
        {field('ownerName', S.ownerName, 'user', S.ownerPh)}
        {field('phone', S.mobile, 'phone', '98765 43210', { prefix: true, numeric: true, help: S.mobileHelp, error: touched && !phoneOk ? S.phoneInvalid : '' })}
        {field('address', S.address, 'pin', S.addressPh, { optional: true })}
        <div className="tip"><Icon name="mic" size={20} /> {S.voiceTip}</div>
        {error && <p className="error">{error}</p>}
        <div className="onb-foot"><Button type="submit" icon="arrow" disabled={busy}>{S.setupShop}</Button></div>
      </form>
    </div>
  );
}

function MicStep({ S, onNext, onBack, onDenied }) {
  const [state, setState] = useState('ask'); // ask | granted | denied
  const ask = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.getTracks().forEach((t) => t.stop());
      setState('granted');
    } catch {
      setState('denied');
    }
  };
  if (state === 'granted') return (
    <div className="onb">
      <TopBar step={4} onBack={onBack} />
      <div className="mic-hero granted"><span><Icon name="mic" size={52} /></span><i><Icon name="check" size={20} stroke={3} /></i></div>
      <h1 className="title">{S.micOkTitle}</h1>
      <p className="lead">{S.micOkSub}</p>
      <div className="card level"><span className="dot-live" /> <b className="grow">{S.micOkHear}</b><span className="wave">{[8, 14, 22, 16, 26, 12, 18, 10].map((h, i) => <i key={i} style={{ height: h }} />)}</span></div>
      <p className="small muted"><Icon name="volume" size={16} /> {S.micNoiseTip}</p>
      <div className="onb-foot"><Button icon="arrow" onClick={onNext}>{S.next}</Button></div>
    </div>
  );
  if (state === 'denied') return (
    <div className="onb">
      <TopBar step={4} onBack={onBack} />
      <div className="mic-hero denied"><span><Icon name="micOff" size={52} /></span><i>!</i></div>
      <h1 className="title">{S.micNoTitle}</h1>
      <p className="lead">{S.micNoSub}</p>
      <ol className="card steps">{[S.micStep1, S.micStep2, S.micStep3].map((s, i) => <li key={i}><i>{i + 1}</i>{s}</li>)}</ol>
      <div className="onb-foot stack">
        <Button iconLeft="refresh" onClick={ask}>{S.retry}</Button>
        <Button kind="secondary" iconLeft="keyboard" onClick={onDenied}>{S.typeInstead}</Button>
      </div>
    </div>
  );
  return (
    <div className="onb">
      <TopBar step={4} onBack={onBack} />
      <div className="mic-hero"><span><Icon name="mic" size={52} /></span></div>
      <h1 className="title">{S.micTitle}</h1>
      <p className="lead">{S.micSub}</p>
      <ul className="trust">
        <li><span><Icon name="shield" size={16} /></span>{S.micTrust1}</li>
        <li><span><Icon name="lock" size={16} /></span>{S.micTrust2}</li>
      </ul>
      <div className="onb-foot stack">
        <Button iconLeft="mic" onClick={ask}>{S.micAllow}</Button>
        <Button kind="ghost" onClick={onDenied}>{S.micLater}</Button>
      </div>
    </div>
  );
}

function FirstTry({ S, ul, locale, snapshot, onNext, onBack, micDenied }) {
  const [heard, setHeard] = useState('');
  const [lines, setLines] = useState(null);
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);
  const run = async (text) => {
    setHeard(text);
    setBusy(true);
    try {
      const res = await api.interpret(text, [], ul);
      const P = new Map((snapshot?.products || []).map((p) => [p.id, p]));
      const out = res.actions.filter((a) => a.type === 'add_item' && P.get(a.productId)).map((a) => {
        const p = P.get(a.productId);
        return { key: p.id, name: p.name_en, unit: p.unit, pack_size: p.pack_size, price: Number(p.price), qty: a.qty };
      });
      setLines(out);
    } catch {
      setLines([]);
    } finally {
      setBusy(false);
    }
  };
  const s = useSpeech({ locale, onFinal: run });
  const canSpeak = s.supported && !micDenied;
  const reset = () => { setLines(null); setHeard(''); };

  if (lines && lines.length) return (
    <div className="onb">
      <TopBar step={5} onBack={onBack} onSkip={onNext} skipLabel={S.skip} />
      <div className="success-head"><span><Icon name="check" size={22} stroke={3} /></span><div><h2>{S.tryGreat}</h2><p>{S.tryUnderstood}</p></div></div>
      <div className="bubble-user right">“{heard}”</div>
      <div className="card bill-card">
        <div className="mb-head"><small>{S.practiceBill}</small><span className="tag">{S.notSaved}</span></div>
        {lines.map((l) => (
          <div key={l.key} className="bill-line"><div className="grow"><b>{l.name}</b><div className="line-meta"><span className="qty-pill">{qtyLabel(l, l.qty, ul)} × {rupee(l.price)}</span></div></div><strong className="amt">{rupee(l.qty * l.price)}</strong></div>
        ))}
        <div className="total-row"><span>{S.total}</span><strong>{rupee(billTotal(lines))}</strong></div>
      </div>
      <p className="center small muted">{S.correctionTip}</p>
      <div className="onb-foot stack">
        <Button icon="arrow" onClick={onNext}>{S.next}</Button>
        <Button kind="secondary" iconLeft="refresh" onClick={reset}>{S.tryAgain}</Button>
      </div>
    </div>
  );

  return (
    <div className="onb">
      <TopBar step={5} onBack={onBack} onSkip={onNext} skipLabel={S.skip} />
      <h1 className="title">{S.tryTitle}</h1>
      <div className="card prompt-card"><small>{S.tryLabel}</small><p>{S.tryPrompt}</p></div>
      <div className="try-live">
        <small><i className={s.listening ? 'rec' : ''} />{s.listening ? S.listening : busy ? '…' : canSpeak ? S.tapToSpeak : ''}</small>
        <p>{s.interim || heard || ''}</p>
      </div>
      {canSpeak ? (
        <div className="try-mic">
          <MicFab size={124} listening={s.listening} onClick={s.toggle} label={S.navSpeak} busy={busy} />
          <p className="small muted center">{s.listening ? S.tapToStop : S.tapToSpeak}</p>
        </div>
      ) : null}
      <form className="type-form" onSubmit={(e) => { e.preventDefault(); if (typed.trim()) run(typed.trim()); }}>
        <input value={typed} onChange={(e) => setTyped(e.target.value)} placeholder="Do kilo atta aur ek Parle-G" aria-label={S.typeTry} />
        <Button kind="secondary" type="submit" icon="send">{S.send}</Button>
      </form>
    </div>
  );
}

function Done({ S, form, onOpen }) {
  const lang = LANGS.find((l) => l.code === form.language);
  const lang2 = LANGS.find((l) => l.code === form.language2);
  return (
    <div className="onb done">
      <ShopIllustration ready compact />
      <h1 className="title center">{S.doneTitle}</h1>
      <p className="lead center">{S.doneSub}</p>
      <div className="card summary">
        <div><span className="ic"><Icon name="store" size={20} /></span><span><small>{S.shop}</small><b>{form.shopName}</b></span></div>
        <div><span className="ic"><Icon name="globe" size={20} /></span><span><small>{S.language}</small><b>{lang?.en}{lang2 ? ` + ${lang2.en}` : ''}</b></span></div>
        <div><span className="ic"><Icon name="mic" size={20} /></span><span><small>{S.assistant}</small><b className="ready"><i />{S.ready}</b></span></div>
      </div>
      <div className="onb-foot"><Button icon="arrow" onClick={onOpen}>{S.openShop}</Button></div>
    </div>
  );
}

export default function Onboarding() {
  const { finishOnboarding, setProfile, profile } = useApp();
  const [step, setStep] = useState(profile?.shopName && !profile?.onboarded ? 'mic' : 'welcome');
  const [login, setLogin] = useState(false);
  const [form, setForm] = useState(() => ({ language: 'hi', language2: 'en', shopName: '', ownerName: '', phone: '', address: '', ...(profile || {}) }));
  const [snapshot, setSnapshot] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const ul = uiLang(form.language);
  const S = useMemo(() => strings(ul), [ul]);
  // Resumed after a reload mid-onboarding: fetch the already-created shop
  useEffect(() => {
    if (!snapshot && ['mic', 'try', 'done'].includes(step)) api.snapshot().then(setSnapshot).catch(() => {});
  }, [step, snapshot]);
  const locale = sttLocale(form.language);
  const go = (name) => setStep(name);
  const prev = () => setStep(STEPS[Math.max(0, STEPS.indexOf(step) - 1)]);

  const createShop = async () => {
    setBusy(true);
    setError('');
    try {
      const res = await api.createShop(form);
      setSnapshot(res.snapshot);
      setProfile({ ...form, onboarded: false });
      go('mic');
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };
  const open = () => finishOnboarding({ ...form, micDenied: form.micDenied || false }, snapshot);

  if (login) return <Login S={S} onBack={() => setLogin(false)} onDone={(snap) => finishOnboarding({ ...form, shopName: snap.shop.name, ownerName: snap.shop.owner_name, language: snap.shop.language || 'hi' }, snap)} />;
  switch (step) {
    case 'welcome': return <Welcome S={S} onStart={() => go('language')} onLogin={() => setLogin(true)} />;
    case 'language': return <Language S={S} primary={form.language} secondary={form.language2} setLangs={(a, b) => setForm({ ...form, language: a, language2: b })} onNext={() => go('intro')} onBack={prev} />;
    case 'intro': return <Intro S={S} onNext={() => go('shop')} onBack={prev} />;
    case 'shop': return <ShopInfo S={S} locale={locale} form={form} setForm={setForm} onNext={createShop} onBack={prev} busy={busy} error={error} />;
    case 'mic': return <MicStep S={S} onNext={() => go('try')} onBack={prev} onDenied={() => { setForm({ ...form, micDenied: true }); go('try'); }} />;
    case 'try': return <FirstTry S={S} ul={ul} locale={locale} snapshot={snapshot} micDenied={form.micDenied || !browserSttSupported()} onNext={() => go('done')} onBack={prev} />;
    default: return <Done S={S} form={form} onOpen={open} />;
  }
}
