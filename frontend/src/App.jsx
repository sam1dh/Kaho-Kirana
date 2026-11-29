import { useEffect, useState } from 'react';
import { AppProvider, useApp } from './state/AppContext.jsx';
import Onboarding from './screens/onboarding/Onboarding.jsx';
import Home from './screens/Home.jsx';
import Billing from './screens/Billing.jsx';
import Udhaar from './screens/Udhaar.jsx';
import Stock from './screens/Stock.jsx';
import Bills from './screens/Bills.jsx';
import AssistantLayer from './components/AssistantLayer.jsx';
import { MicFab } from './components/ui.jsx';
import Icon from './components/Icon.jsx';

function BottomNav() {
  const { screen, setScreen, S, speech, toggleMic, busy } = useApp();
  const item = (id, icon, label) => (
    <button className={`nav-item ${screen === id ? 'on' : ''}`} onClick={() => setScreen(id)} aria-current={screen === id ? 'page' : undefined}>
      <Icon name={icon} size={22} stroke={screen === id ? 2.4 : 2} />
      <span>{label}</span>
    </button>
  );
  return (
    <nav className="bottom-nav">
      {item('home', 'home', S.navHome)}
      {item('bills', 'receipt', S.navBills)}
      <div className="nav-mic">
        <MicFab listening={speech.listening} onClick={toggleMic} busy={busy} label={S.navSpeak} />
        <span>{S.navSpeak}</span>
      </div>
      {item('udhaar', 'book', S.navUdhaar)}
      {item('stock', 'box', S.navStock)}
    </nav>
  );
}

// Floating "what I heard / what I said" strip on non-billing screens
function VoiceStrip() {
  const { speech, reply, heard, screen, S } = useApp();
  const [show, setShow] = useState(false);
  useEffect(() => {
    if (!reply) return undefined;
    setShow(true);
    const t = setTimeout(() => setShow(false), 7000);
    return () => clearTimeout(t);
  }, [reply]);
  if (screen === 'billing') return null;
  if (speech.listening || speech.interim) {
    return <div className="voice-strip live"><i className="rec" /> {speech.interim || S.listening}</div>;
  }
  if (!reply || !show) return null;
  return (
    <div className="voice-strip">
      {heard && <small>“{heard}”</small>}
      <span><Icon name="volume" size={16} /> {reply.text}</span>
    </div>
  );
}

function Main() {
  const { profile, screen } = useApp();
  if (!profile?.onboarded) return <Onboarding />;
  const Screen = { home: Home, billing: Billing, udhaar: Udhaar, stock: Stock, bills: Bills }[screen] || Home;
  return (
    <>
      <main className={`app-main ${screen === 'billing' ? 'no-nav' : ''}`}><Screen /></main>
      <VoiceStrip />
      {screen !== 'billing' && <BottomNav />}
      <AssistantLayer />
    </>
  );
}

export default function App() {
  return (
    <AppProvider>
      <div className="app-shell"><Main /></div>
    </AppProvider>
  );
}
