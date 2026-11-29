import { useEffect, useState } from 'react';
import { useApp } from '../state/AppContext.jsx';
import { Button } from '../components/ui.jsx';
import { api } from '../api.js';
import { rupee, timeLabel } from '../lib/format.js';

export default function Bills() {
  const { S, snap, summary, undo } = useApp();
  const [bills, setBills] = useState([]);
  useEffect(() => { api.bills().then((d) => setBills(d.items)).catch(() => {}); }, [summary]);
  const cust = (id) => snap?.customers.find((c) => c.id === id)?.name;
  return (
    <div className="screen list-screen">
      <header className="page-head">
        <h1>{S.billsTitle}</h1>
        <div className="head-stat"><small>{S.total}</small><strong>{rupee(summary?.sales?.total || 0)}</strong></div>
      </header>
      {bills.length === 0 ? <div className="empty-card">{S.noBills}</div> : (
        <div className="card list">
          {bills.map((b) => (
            <div key={b.id} className="row">
              <div className="grow">
                <b>{b.items.map((l) => l.name).slice(0, 2).join(', ')}{b.items.length > 2 ? ` +${b.items.length - 2}` : ''}</b>
                <small>{timeLabel(b.created_at)} · {b.payment === 'credit' ? `${S.udhaar}: ${cust(b.customer_id) || ''}` : b.payment.toUpperCase()}</small>
              </div>
              <strong>{rupee(b.total)}</strong>
            </div>
          ))}
        </div>
      )}
      <Button kind="ghost" iconLeft="undo" onClick={undo}>{S.undoLast}</Button>
    </div>
  );
}
