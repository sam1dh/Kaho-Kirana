import { useApp } from '../state/AppContext.jsx';
import { Avatar, Button } from '../components/ui.jsx';
import Icon from '../components/Icon.jsx';
import { rupee, waLink } from '../lib/format.js';
import { reminderText } from '../i18n.js';

export default function Udhaar() {
  const { S, ul, snap, askRemind, askPaymentAmount } = useApp();
  const customers = [...(snap?.customers || [])].sort((a, b) => b.balance - a.balance);
  const total = customers.reduce((s, c) => s + c.balance, 0);
  return (
    <div className="screen list-screen">
      <header className="page-head">
        <h1>{S.udhaarTitle}</h1>
        <div className="head-stat"><small>{S.totalDue}</small><strong>{rupee(total)}</strong></div>
      </header>
      <Button kind="secondary" iconLeft="whatsapp" onClick={() => askRemind(500)}>{S.remindAll}</Button>
      <p className="hint">{S.udhaarHint}</p>
      <div className="card list">
        {customers.map((c) => (
          <div key={c.id} className="row">
            <Avatar name={c.name} />
            <div className="grow"><b>{c.name}</b><small>{c.phone}</small></div>
            <strong className={c.balance > 0 ? 'due' : 'muted'}>{c.balance > 0 ? rupee(c.balance) : S.noDue}</strong>
            {c.balance > 0 && (
              <button className="jama-btn" onClick={() => askPaymentAmount(c)}>{S.jama}</button>
            )}
            {c.balance > 0 && c.phone && (
              <a className="wa-btn" href={waLink(c.phone, reminderText(c, snap?.shop?.name || '', ul))} target="_blank" rel="noreferrer" aria-label={S.remind}><Icon name="whatsapp" size={18} /></a>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
