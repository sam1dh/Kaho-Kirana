import { useState } from 'react';
import { useApp } from '../state/AppContext.jsx';
import { MicFab } from '../components/ui.jsx';
import Icon from '../components/Icon.jsx';
import { rupee, num, qtyLabel, lineAmount, billTotal, waLink } from '../lib/format.js';
import { billText } from '../i18n.js';

// Show the full utterance, with the phrase the resolver could not understand highlighted.
function heardText(text, phrase) {
  if (!phrase) return `“${text}”`;
  const i = text.toLowerCase().indexOf(phrase.toLowerCase());
  if (i < 0) return `“${text}”`;
  return <>“{text.slice(0, i)}<mark>{text.slice(i, i + phrase.length)}</mark>{text.slice(i + phrase.length)}”</>;
}

export default function Billing() {
  const { S, ul, draft, heard, unclear, reply, speech, toggleMic, busy, setScreen, setPayment, askCustomer, changeQty, removeLine, lastBill, newBill, handle, snap } = useApp();
  const [text, setText] = useState('');
  const total = billTotal(draft);
  const live = speech.listening || speech.interim;
  const submit = (e) => { e.preventDefault(); if (text.trim()) { handle(text); setText(''); } };

  return (
    <div className="screen billing">
      <header className="bar-head">
        <button className="icon-btn" onClick={() => setScreen('home')} aria-label={S.back}><Icon name="back" size={24} /></button>
        <h1>{S.newBill}</h1>
        {draft.length > 0 && <button className="link-btn" onClick={newBill}>{S.clearBill}</button>}
      </header>

      <div className={`transcript ${live ? 'live' : ''}`}>
        <small><i className={speech.listening ? 'rec' : ''} />{speech.listening ? S.listening : S.heard}</small>
        <p>{live ? speech.interim || '…' : heard ? heardText(heard, unclear) : S.billEmpty}</p>
        {!live && unclear && <small className="unclear-note">{S.unclear}</small>}
      </div>

      {lastBill ? (
        <div className="card saved-card">
          <span className="ok-badge"><Icon name="check" size={22} stroke={3} /></span>
          <h3>{S.billSaved}</h3>
          <strong>{rupee(lastBill.total)}</strong>
          <p>{lastBill.payment === 'credit' ? `${lastBill.customer?.name} · ${S.newDue} ${rupee(lastBill.customer?.balance)}` : lastBill.payment.toUpperCase()}</p>
          {lastBill.customer?.phone && (
            <a className="btn btn-secondary" href={waLink(lastBill.customer.phone, billText(lastBill, snap?.shop?.name || '', ul))} target="_blank" rel="noreferrer">
              <Icon name="whatsapp" size={20} /><span>{S.sendBillWa}</span>
            </a>
          )}
          <button className="btn btn-primary" onClick={newBill}><Icon name="plus" size={20} /><span>{S.startNew}</span></button>
        </div>
      ) : (
        <>
          <div className="card bill-card">
            {draft.length === 0 && <p className="empty">{S.billEmpty}</p>}
            {draft.map((l) => (
              <div key={l.key} className={`bill-line ${l.flags?.changed ? 'changed' : ''} ${l.flags?.added ? 'added' : ''} ${l.flags?.qtyDefaulted ? 'check' : ''}`}>
                <div className="grow">
                  <b>{l.name}</b>
                  <div className="line-meta">
                    <span className="qty-pill">{qtyLabel(l, l.qty, ul)} × {rupee(l.price)}</span>
                    {l.flags?.changed && <em>{S.changed}</em>}
                    {l.flags?.qtyDefaulted && <em className="warn">{S.checkQty}</em>}
                    {l.flags?.lowStock && <em className="danger">{S.lowStockFlag}</em>}
                  </div>
                </div>
                <div className="stepper">
                  <button onClick={() => changeQty(l.key, -1)} aria-label="−"><Icon name={l.qty <= 1 ? 'trash' : 'minus'} size={16} /></button>
                  <button onClick={() => changeQty(l.key, 1)} aria-label="+"><Icon name="plus" size={16} /></button>
                </div>
                <strong className="amt">{rupee(lineAmount(l))}</strong>
              </div>
            ))}
            {draft.length > 0 && (
              <div className="total-row">
                <span>{S.items(draft.length)} · {S.total}</span>
                <strong>{rupee(total)}</strong>
              </div>
            )}
          </div>

          {reply && <div className="reply"><Icon name="volume" size={18} /><span>{reply.text}</span></div>}

          {draft.length > 0 && (
            <>
              <p className="label strong">{S.payHow}</p>
              <div className="pay-grid">
                <button onClick={() => setPayment({ method: 'cash' })}><Icon name="wallet" size={24} /><span>{S.cash}</span></button>
                <button onClick={() => setPayment({ method: 'upi' })}><Icon name="phone" size={24} /><span>{S.upi}</span></button>
                <button onClick={() => askCustomer()}><Icon name="book" size={24} /><span>{S.udhaar}</span></button>
              </div>
              <p className="hint">{S.sayCredit}</p>
            </>
          )}
        </>
      )}

      <form className="voice-dock" onSubmit={submit}>
        <label className="type-input">
          <Icon name="keyboard" size={20} className="muted" />
          <input value={text} onChange={(e) => setText(e.target.value)} placeholder={S.typePh} aria-label={S.typePh} />
        </label>
        {text.trim() ? (
          <button className="send-btn" type="submit" aria-label={S.send}><Icon name="send" size={24} /></button>
        ) : (
          <MicFab size={64} listening={speech.listening} busy={busy} onClick={toggleMic} label={S.navSpeak} />
        )}
      </form>
    </div>
  );
}
