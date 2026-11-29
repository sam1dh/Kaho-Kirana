import Icon from './Icon.jsx';

export function Button({ kind = 'primary', icon, iconLeft, children, className = '', ...rest }) {
  return (
    <button className={`btn btn-${kind} ${className}`} {...rest}>
      {iconLeft && <Icon name={iconLeft} size={20} stroke={2.3} />}
      <span>{children}</span>
      {icon && <Icon name={icon} size={20} stroke={2.3} />}
    </button>
  );
}

export function BrandMark({ size = 40 }) {
  return (
    <span className="brand-mark" style={{ width: size, height: size, borderRadius: size * 0.3 }}>
      <Icon name="mic" size={size * 0.56} stroke={2.4} />
      <i style={{ width: size * 0.2, height: size * 0.2 }} />
    </span>
  );
}

export function TopBar({ step, onBack, onSkip, skipLabel = 'Skip', total = 5 }) {
  return (
    <div className="topbar">
      {onBack ? (
        <button className="icon-btn" onClick={onBack} aria-label="Back"><Icon name="back" size={24} /></button>
      ) : <span style={{ width: 44 }} />}
      {step ? (
        <div className="progress" aria-label={`Step ${step} of ${total}`}>
          {Array.from({ length: total }, (_, i) => <i key={i} className={i < step ? 'on' : ''} />)}
        </div>
      ) : <span />}
      {onSkip ? <button className="link-btn" onClick={onSkip}>{skipLabel}</button> : <span style={{ width: 44 }} />}
    </div>
  );
}

export function Sheet({ open, onClose, children, label }) {
  if (!open) return null;
  return (
    <div className="sheet-wrap" role="dialog" aria-modal="true" aria-label={label}>
      <div className="scrim" onClick={onClose} />
      <div className="sheet">
        <div className="handle" />
        {children}
      </div>
    </div>
  );
}

export function MicFab({ listening, onClick, size = 76, label, busy }) {
  return (
    <button className={`mic-fab ${listening ? 'listening' : ''} ${busy ? 'busy' : ''}`} style={{ width: size, height: size }} onClick={onClick} aria-label={label || 'Mic'} aria-pressed={listening}>
      {listening ? <span className="stop-square" /> : <Icon name="mic" size={size * 0.42} stroke={2.2} />}
    </button>
  );
}

export function Avatar({ name, size = 40 }) {
  return <span className="avatar" style={{ width: size, height: size, fontSize: size * 0.42 }}>{(name || '?').replace(/\(.*\)/, '').trim().charAt(0).toUpperCase()}</span>;
}

export function ShopIllustration({ ready = false, compact = false }) {
  const s = compact ? 0.72 : 1;
  return (
    <svg className="shop-ill" viewBox="0 0 360 340" style={{ maxHeight: 340 * s }} aria-hidden="true">
      <circle cx="180" cy="170" r="150" fill="#DDEDFB" />
      <circle cx="180" cy="170" r="120" fill="#EEF6FD" />
      <rect x="72" y="96" width="216" height="14" rx="7" fill="#0B2545" />
      {[0, 1, 2, 3, 4].map((i) => (
        <g key={i}>
          <rect x={80 + i * 40} y="108" width="40" height="40" fill={i % 2 ? '#F4F9FF' : '#1A4F8B'} />
        </g>
      ))}
      <rect x="88" y="150" width="184" height="126" fill="#FFFFFF" />
      {[0, 1, 2, 3, 4].map((i) => <ellipse key={i} cx={100 + i * 40} cy="150" rx="20" ry="12" fill={i % 2 ? '#F4F9FF' : '#1A4F8B'} />)}
      <rect x="96" y="196" width="168" height="4" rx="2" fill="#EAF1F9" />
      <rect x="96" y="238" width="168" height="4" rx="2" fill="#EAF1F9" />
      {[[104, 22, '#4AA3EC'], [122, 28, '#3D8FD6'], [140, 18, '#2C6FB5'], [156, 26, '#A8D4F6'], [176, 22, '#1A4F8B'], [196, 28, '#4AA3EC'], [214, 20, '#BFDDF5'], [232, 26, '#2C6FB5'], [248, 18, '#4AA3EC']].map(([x, h, c]) => <rect key={x} x={x} y={196 - h} width="14" height={h} rx="3" fill={c} />)}
      {[[104, 26, '#1A4F8B'], [124, 20, '#A8D4F6'], [142, 30, '#4AA3EC'], [162, 22, '#3D8FD6'], [182, 28, '#2C6FB5'], [202, 20, '#BFDDF5'], [220, 26, '#4AA3EC'], [240, 22, '#1A4F8B']].map(([x, h, c]) => <rect key={x} x={x} y={238 - h} width="16" height={h} rx="4" fill={c} />)}
      <rect x="72" y="270" width="216" height="44" rx="10" fill="#123A6B" />
      <rect x="72" y="270" width="216" height="8" rx="4" fill="#0B2545" />
      {ready ? (
        <g>
          <circle cx="268" cy="262" r="34" fill="#4AA3EC" stroke="#fff" strokeWidth="6" />
          <path d="M254 262l10 10 18-20" fill="none" stroke="#fff" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
        </g>
      ) : (
        <g>
          <circle cx="272" cy="272" r="50" fill="#fff" />
          <circle cx="272" cy="272" r="38" fill="#1A4F8B" />
          <g transform="translate(254 254) scale(1.5)" fill="none" stroke="#fff" strokeWidth="1.6" strokeLinecap="round"><rect x="9" y="2" width="6" height="12" rx="3" /><path d="M19 10v1a7 7 0 0 1-14 0v-1" /><line x1="12" y1="19" x2="12" y2="22" /></g>
          <rect x="28" y="44" width="184" height="44" rx="22" fill="#fff" />
          <circle cx="50" cy="66" r="12" fill="#DDEDFB" />
          <text x="70" y="71" fontFamily="Plus Jakarta Sans, sans-serif" fontSize="12.5" fontWeight="600" fill="#0F1D33">“Do kilo atta, ek Parle-G”</text>
        </g>
      )}
    </svg>
  );
}
