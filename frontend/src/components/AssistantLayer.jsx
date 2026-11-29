// Global overlays: money confirmations, choices, answer cards, typed input, settings, toast.
import { useState } from 'react';
import { useApp } from '../state/AppContext.jsx';
import { Avatar, Button, Sheet } from './ui.jsx';
import Icon from './Icon.jsx';
import { rupee, num, qtyLabel, waLink, dateLabel } from '../lib/format.js';
import { LANGS, reminderText } from '../i18n.js';
import { getShopId } from '../api.js';

function ListeningPill() {
  const { S, speech } = useApp();
  return (
    <div className={`listen-pill ${speech.listening ? 'on' : ''}`}>
      <i />{S.sayYesNo}
    </div>
  );
}

function PendingSheet() {
  const app = useApp();
  const { pending: p, S, ul, confirmPending, cancelPending, addCustom, setPaymentReceived, snap } = app;
  const [price, setPrice] = useState('');
  const [payAmt, setPayAmt] = useState('');
  if (!p) return null;
  const actions = (yesLabel) => (
    <>
      <ListeningPill />
      <div className="sheet-actions">
        <Button kind="secondary" onClick={cancelPending}>{S.no}</Button>
        <Button kind="primary" iconLeft="check" onClick={confirmPending}>{yesLabel}</Button>
      </div>
    </>
  );

  if (p.kind === 'credit') {
    return (
      <Sheet open onClose={cancelPending} label={S.confirmCredit}>
        <div className="sheet-head">
          <span className="sheet-icon"><Icon name="book" /></span>
          <div><h3>{S.confirmCredit}</h3><p>{S.checkOnce}</p></div>
        </div>
        <div className="cust-row">
          <Avatar name={p.customer.name} />
          <div className="grow"><b>{p.customer.name}</b><small>{p.customer.phone ? `+91 ${p.customer.phone.slice(0, 5)} ${p.customer.phone.slice(5)}` : ''}</small></div>
          <button className="link-btn" onClick={() => { cancelPending(); app.askCustomer(); }}>{S.change}</button>
        </div>
        <div className="ledger">
          <div><span>{S.prevDue}</span><b>{rupee(p.before)}</b></div>
          <div><span>{S.thisBill}</span><b>+ {rupee(p.total)}</b></div>
          <div className="big"><span>{S.newDue}</span><b>{rupee(p.after)}</b></div>
        </div>
        {actions(S.yesWrite)}
      </Sheet>
    );
  }
  if (p.kind === 'payment') {
    return (
      <Sheet open onClose={cancelPending} label={S.confirmPayment}>
        <div className="sheet-head">
          <span className="sheet-icon"><Icon name="wallet" /></span>
          <div><h3>{S.confirmPayment}</h3><p>{S.checkOnce}</p></div>
        </div>
        <div className="cust-row">
          <Avatar name={p.customer.name} />
          <div className="grow"><b>{p.customer.name}</b><small>{p.customer.phone ? `+91 ${p.customer.phone.slice(0, 5)} ${p.customer.phone.slice(5)}` : ''}</small></div>
        </div>
        <div className="ledger">
          <div><span>{S.prevDue}</span><b>{rupee(p.before)}</b></div>
          <div><span>{S.thisPayment}</span><b>− {rupee(p.amount)}</b></div>
          <div className="big"><span>{S.newDue}</span><b>{rupee(p.after)}</b></div>
        </div>
        {actions(S.yesPayment)}
      </Sheet>
    );
  }
  if (p.kind === 'order') {
    return (
      <Sheet open onClose={cancelPending} label={S.orderTitle}>
        <div className="sheet-head">
          <span className="sheet-icon"><Icon name="box" /></span>
          <div><h3>{S.orderTitle}</h3><p>{p.product.name_en} · {num(p.product.stock)} {S.left}</p></div>
        </div>
        <div className="ledger">
          <div><span>{S.orderTo}</span><b>{p.distributor?.name || '—'}</b></div>
          <div className="big"><span>{p.product.name_en}</span><b>{qtyLabel(p.product, p.qty, ul, { peti: true })}</b></div>
        </div>
        {actions(S.yesSend)}
      </Sheet>
    );
  }
  if (p.kind === 'remind') {
    const shop = snap?.shop?.name || '';
    return (
      <Sheet open onClose={cancelPending} label={S.remindTitle}>
        <div className="sheet-head">
          <span className="sheet-icon"><Icon name="whatsapp" /></span>
          <div><h3>{S.remindTitle}</h3><p>{p.customers.length} · ≥ {rupee(p.min)}</p></div>
        </div>
        <div className="mini-list">
          {p.customers.slice(0, 5).map((c) => <div key={c.id}><span>{c.name}</span><b>{rupee(c.balance)}</b></div>)}
        </div>
        <div className="wa-bubble">{reminderText(p.customers[0], shop, ul)}</div>
        {actions(S.yesRemind)}
      </Sheet>
    );
  }
  if (p.kind === 'undo_server') {
    return (
      <Sheet open onClose={cancelPending} label={S.undoTitle}>
        <div className="sheet-head">
          <span className="sheet-icon"><Icon name="undo" /></span>
          <div><h3>{S.undoTitle}</h3><p>{p.desc}</p></div>
        </div>
        {actions(S.yesUndo)}
      </Sheet>
    );
  }
  if (p.kind === 'new_customer') {
    return (
      <Sheet open onClose={cancelPending} label={S.newCustTitle}>
        <div className="sheet-head">
          <span className="sheet-icon"><Icon name="user" /></span>
          <div><h3>{S.newCustTitle}</h3><p>{p.name}</p></div>
        </div>
        {actions(S.yesAdd)}
      </Sheet>
    );
  }
  if (p.kind === 'payment_amount') {
    const submit = (e) => {
      e.preventDefault();
      const amt = Number(payAmt) || p.customer.balance;
      if (amt > 0) { setPaymentReceived({ customerId: p.customer.id, amount: amt }); setPayAmt(''); }
    };
    return (
      <Sheet open onClose={cancelPending} label={S.paymentAmountTitle}>
        <div className="sheet-head">
          <span className="sheet-icon"><Icon name="wallet" /></span>
          <div><h3>{S.paymentAmountTitle}: {p.customer.name}</h3><p>{S.paymentAmountSub}</p></div>
        </div>
        <form className="price-form" onSubmit={submit}>
          <span>₹</span>
          <input autoFocus inputMode="decimal" value={payAmt} onChange={(e) => setPayAmt(e.target.value.replace(/[^\d.]/g, ''))} placeholder={String(p.customer.balance)} aria-label={S.paymentAmountTitle} />
          <Button kind="primary" type="submit">{S.jama}</Button>
        </form>
      </Sheet>
    );
  }
  if (p.kind === 'price') {
    const submit = (e) => { e.preventDefault(); if (Number(price) > 0) { addCustom(p.name, Number(price), p.qty); setPrice(''); } };
    return (
      <Sheet open onClose={cancelPending} label={S.priceTitle}>
        <div className="sheet-head">
          <span className="sheet-icon"><Icon name="sparkle" /></span>
          <div><h3>{S.priceTitle}: {p.name}</h3><p>{S.priceSub}</p></div>
        </div>
        <form className="price-form" onSubmit={submit}>
          <span>₹</span>
          <input autoFocus inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value.replace(/[^\d.]/g, ''))} placeholder="20" aria-label={S.priceTitle} />
          <Button kind="primary" type="submit">{S.add}</Button>
        </form>
      </Sheet>
    );
  }
  return null;
}

function ChoiceSheet() {
  const { choice: c, setChoice, pickChoice, S, ul } = useApp();
  if (!c) return null;
  return (
    <Sheet open onClose={() => setChoice(null)} label={c.kind === 'customer' ? S.whoTitle : S.whichTitle}>
      <h3 className="sheet-title">{c.kind === 'customer' ? S.whoTitle : S.whichTitle}</h3>
      <div className="choice-grid">
        {c.options.slice(0, 8).map((o) => (
          c.kind === 'customer' ? (
            <button key={o.id} className="choice" onClick={() => pickChoice(o)}>
              <Avatar name={o.name} size={36} />
              <span className="grow"><b>{o.name}</b><small>{o.balance > 0 ? `${S.prevDue} ${rupee(o.balance)}` : S.noDue}</small></span>
            </button>
          ) : (
            <button key={o.productId} className="choice" onClick={() => pickChoice(o)}>
              <span className="grow"><b>{o.product.name_en}</b><small>{rupee(o.product.price)} · {o.qty ? qtyLabel(o.product, o.qty, ul) : ''}</small></span>
            </button>
          )
        ))}
      </div>
      <ListeningPill />
    </Sheet>
  );
}

function AnswerSheet() {
  const { answer: a, setAnswer, S, ul, snap, reply } = useApp();
  if (!a) return null;
  const close = () => setAnswer(null);
  const shop = snap?.shop?.name || '';
  let body = null;
  if (a.kind === 'sales_today') {
    body = (
      <div className="answer-stat">
        <small>{S.todaySales}</small>
        <strong>{rupee(a.data.total)}</strong>
        <div className="split">
          <div><small>{S.cash}</small><b>{rupee(a.data.cash)}</b></div>
          <div><small>{S.upi}</small><b>{rupee(a.data.upi)}</b></div>
          <div><small>{S.udhaar}</small><b>{rupee(a.data.credit)}</b></div>
        </div>
      </div>
    );
  } else if (a.kind === 'low_stock') {
    body = <div className="mini-list">{a.data.items.map((p) => <div key={p.id}><span>{p.name_en}</span><b className="warn">{num(p.stock)} {S.left}</b></div>)}</div>;
  } else if (a.kind === 'expiring') {
    body = <div className="mini-list">{a.data.items.map((b, i) => <div key={i}><span>{b.name}</span><b className="danger">{dateLabel(b.expiry, ul)}</b></div>)}</div>;
  } else if (a.kind === 'top_items') {
    body = <div className="mini-list">{a.data.items.map((i) => <div key={i.name}><span>{i.name}</span><b>{rupee(i.amount)}</b></div>)}</div>;
  } else if (a.kind === 'balance') {
    body = (
      <div className="cust-row">
        <Avatar name={a.data.name} />
        <div className="grow"><b>{a.data.name}</b><small>{S.prevDue}</small></div>
        <strong className="due">{rupee(a.data.balance)}</strong>
      </div>
    );
  } else if (a.kind === 'dues' || a.kind === 'reminders') {
    body = (
      <div className="mini-list">
        {a.data.map((c) => (
          <div key={c.id}>
            <span>{c.name}</span>
            <b>{rupee(c.balance)}</b>
            {a.kind === 'reminders' && <a className="wa-btn" href={waLink(c.phone, reminderText(c, shop, ul))} target="_blank" rel="noreferrer"><Icon name="whatsapp" size={18} /></a>}
          </div>
        ))}
      </div>
    );
  } else if (a.kind === 'whatsapp') {
    body = <a className="btn btn-primary" href={a.url} target="_blank" rel="noreferrer" onClick={close}><Icon name="whatsapp" size={20} /><span>{S.openWa}</span></a>;
  }
  return (
    <Sheet open onClose={close} label={S.answer}>
      {reply && <p className="answer-reply"><Icon name="volume" size={18} /> {reply.text}</p>}
      {body}
      <Button kind="secondary" onClick={close}>{S.close}</Button>
    </Sheet>
  );
}

function TypeSheet() {
  const { typeOpen, setTypeOpen, handle, S } = useApp();
  const [text, setText] = useState('');
  if (!typeOpen) return null;
  const submit = (e) => { e.preventDefault(); if (text.trim()) { handle(text); setText(''); setTypeOpen(false); } };
  return (
    <Sheet open onClose={() => setTypeOpen(false)} label={S.typeHere}>
      <form className="type-form" onSubmit={submit}>
        <input autoFocus value={text} onChange={(e) => setText(e.target.value)} placeholder={S.billEmpty.replace(/^.*?: /, '')} aria-label={S.typeHere} />
        <Button kind="primary" type="submit" icon="send">{S.send}</Button>
      </form>
      <div className="chips">
        {[S.askSales, S.askLow, S.askBal, S.askExp].map((q) => <button key={q} className="chip" onClick={() => { handle(q); setTypeOpen(false); }}>“{q}”</button>)}
      </div>
    </Sheet>
  );
}

function SettingsSheet() {
  const { settingsOpen, setSettingsOpen, S, profile, setProfile, resetDemo, logout } = useApp();
  if (!settingsOpen) return null;
  const close = () => setSettingsOpen(false);
  return (
    <Sheet open onClose={close} label={S.settings}>
      <h3 className="sheet-title">{S.settings}</h3>
      <label className="field-label">{S.language}</label>
      <select className="select" value={profile.language} onChange={(e) => setProfile({ ...profile, language: e.target.value })}>
        {LANGS.map((l) => <option key={l.code} value={l.code}>{l.native} · {l.en}</option>)}
      </select>
      <label className="toggle-row">
        <span>{S.voiceReplies}</span>
        <input type="checkbox" checked={profile.voiceReplies !== false} onChange={(e) => setProfile({ ...profile, voiceReplies: e.target.checked })} />
      </label>
      <label className="field-label">{S.shopId}</label>
      <code className="shop-id">{getShopId()}</code>
      <div className="stack">
        <Button kind="secondary" iconLeft="refresh" onClick={async () => { await resetDemo(); close(); }}>{S.resetDemo}</Button>
        <Button kind="ghost" onClick={() => { close(); logout(); }}>{S.redoOnboarding}</Button>
      </div>
    </Sheet>
  );
}

export default function AssistantLayer() {
  const { toast } = useApp();
  return (
    <>
      <PendingSheet />
      <ChoiceSheet />
      <AnswerSheet />
      <TypeSheet />
      <SettingsSheet />
      {toast && <div className="toast" role="status">{toast}</div>}
    </>
  );
}
