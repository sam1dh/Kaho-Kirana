import { useApp } from '../state/AppContext.jsx';
import { BrandMark } from '../components/ui.jsx';
import Icon from '../components/Icon.jsx';
import { rupee, num } from '../lib/format.js';

export default function Home() {
  const { S, ul, snap, summary, profile, handle, askReorder, setScreen, setSettingsOpen, setTypeOpen } = useApp();
  const sales = summary?.sales || { total: 0, count: 0, cash: 0, upi: 0, credit: 0 };
  const low = summary?.lowStock?.[0];
  const exp = summary?.expiring || [];
  const dues = summary?.dues;
  const alerts = [
    low && { key: 'low', icon: 'box', tone: 'accent', title: `${low.name_en} · ${S.onlyLeft(num(low.stock))}`, sub: S.orderQ(low.reorder_qty >= 48 && low.reorder_qty % 48 === 0 ? `${low.reorder_qty / 48} peti` : num(low.reorder_qty)), action: { label: S.order, run: () => askReorder(low.id) } },
    exp.length > 0 && { key: 'exp', icon: 'clock', tone: 'danger', title: S.willExpire(exp.length), sub: `${S.inDays} · ${exp.slice(0, 2).map((e) => e.name.split(' ').slice(0, 2).join(' ')).join(', ')}…`, go: 'stock' },
    dues?.total > 0 && { key: 'dues', icon: 'wallet', tone: 'soft', title: S.duesLabel(rupee(dues.total)), sub: S.duesSub(dues.count), go: 'udhaar' },
  ].filter(Boolean);
  const today = new Date().toLocaleDateString(ul === 'hi' ? 'en-IN' : 'en-IN', { weekday: 'short', day: 'numeric', month: 'short' });

  return (
    <div className="screen home">
      <header className="home-head">
        <BrandMark size={40} />
        <div className="grow">
          <h1>{snap?.shop?.name || profile?.shopName}</h1>
          <p>{S.namaste}, {profile?.ownerName || ''} · {today}</p>
        </div>
        <button className="icon-btn" onClick={() => setSettingsOpen(true)} aria-label={S.settings}><Icon name="settings" /></button>
      </header>

      <section className="today-card" onClick={() => handle(S.askSales)} role="button" tabIndex={0}>
        <small>{S.todaySales}</small>
        <div className="today-row">
          <strong>{rupee(sales.total)}</strong>
          <span className="pill-glass"><Icon name="trend" size={16} /> {sales.count} {sales.count === 1 ? 'bill' : S.bills}</span>
        </div>
        <div className="split">
          <div><small>{S.cash}</small><b>{rupee(sales.cash)}</b></div>
          <div><small>{S.upi}</small><b>{rupee(sales.upi)}</b></div>
          <div><small>{S.udhaar}</small><b className="sky">{rupee(sales.credit)}</b></div>
        </div>
      </section>

      <div className="section-head">
        <h2>{S.attention}</h2>
        {alerts.length > 0 && <span className="count">{alerts.length}</span>}
      </div>
      {alerts.length === 0 && <div className="empty-card"><Icon name="check" /> {S.allGood}</div>}
      <div className="alerts">
        {alerts.map((a) => (
          <div key={a.key} className="alert-card" onClick={() => a.go && setScreen(a.go)} role={a.go ? 'button' : undefined}>
            <span className={`alert-icon ${a.tone}`}><Icon name={a.icon} size={20} /></span>
            <div className="grow"><b>{a.title}</b><small>{a.sub}</small></div>
            {a.action ? <button className="pill-btn" onClick={(e) => { e.stopPropagation(); a.action.run(); }}>{a.action.label}</button> : <Icon name="chevR" size={20} className="muted" />}
          </div>
        ))}
      </div>

      <p className="label">{S.tryAsking}</p>
      <div className="chips scroll">
        <button className="chip chip-type" onClick={() => setTypeOpen(true)}><Icon name="keyboard" size={16} /> {S.typeHere}</button>
        {[S.askSales, S.askLow, S.askBal, S.askExp].map((q) => <button key={q} className="chip" onClick={() => handle(q)}>“{q}”</button>)}
      </div>
    </div>
  );
}
