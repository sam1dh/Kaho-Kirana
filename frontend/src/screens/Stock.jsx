import { useApp } from '../state/AppContext.jsx';
import Icon from '../components/Icon.jsx';
import { num, dateLabel, rupee } from '../lib/format.js';

export default function Stock() {
  const { S, ul, snap, summary, askReorder } = useApp();
  const products = [...(snap?.products || [])].sort((a, b) => a.name_en.localeCompare(b.name_en));
  const low = summary?.lowStock || [];
  const exp = summary?.expiring || [];
  const pct = (p) => Math.max(4, Math.min(100, (p.stock / Math.max(1, p.reorder_level * 3)) * 100));
  return (
    <div className="screen list-screen">
      <header className="page-head"><h1>{S.stockTitle}</h1></header>
      <p className="hint">{S.stockHint}</p>

      {low.length > 0 && (
        <>
          <h2 className="sub-head">{S.lowStock}</h2>
          <div className="card list">
            {low.map((p) => (
              <div key={p.id} className="row">
                <span className="alert-icon accent"><Icon name="box" size={18} /></span>
                <div className="grow"><b>{p.name_en}</b><small>{num(p.stock)} {S.left}</small></div>
                <button className="pill-btn" onClick={() => askReorder(p.id)}>{S.order}</button>
              </div>
            ))}
          </div>
        </>
      )}

      {exp.length > 0 && (
        <>
          <h2 className="sub-head">{S.expiring}</h2>
          <div className="card list">
            {exp.map((b, i) => (
              <div key={i} className="row">
                <span className="alert-icon danger"><Icon name="clock" size={18} /></span>
                <div className="grow"><b>{b.name}</b><small>{num(b.qty)}</small></div>
                <strong className="danger">{dateLabel(b.expiry, ul)}</strong>
              </div>
            ))}
          </div>
        </>
      )}

      <h2 className="sub-head">{S.allItems}</h2>
      <div className="card list">
        {products.map((p) => (
          <div key={p.id} className="row stock-row">
            <div className="grow">
              <div className="stock-top"><b>{p.name_en}</b><span className={p.stock <= p.reorder_level ? 'warn' : ''}>{num(p.stock)}</span></div>
              <div className="bar"><i style={{ width: `${pct(p)}%` }} className={p.stock <= p.reorder_level ? 'low' : ''} /></div>
              <small>{rupee(p.price)}</small>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
