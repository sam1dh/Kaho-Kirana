export const money = (x) => Math.round(Number(x) * 100) / 100;
export const rupee = (x) => '₹' + Number(x || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 });
export const num = (x) => Number(x || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 });
export const lineAmount = (l) => money(l.qty * l.price);
export const billTotal = (lines) => money(lines.reduce((s, l) => s + lineAmount(l), 0));

// Human quantity label for a line, e.g. "2 kg", "500 ml", "3 packet", "2 peti"
export function qtyLabel(p, qty, lang = 'hi', { peti = false } = {}) {
  const hi = lang === 'hi';
  const size = Number(p.pack_size || 1) * qty;
  if (p.unit === 'kg') return size < 1 ? `${Math.round(size * 1000)} ${hi ? 'gram' : 'g'}` : `${num(size)} kg`;
  if (p.unit === 'l') return size < 1 ? `${Math.round(size * 1000)} ml` : `${num(size)} ${hi ? 'litre' : 'L'}`;
  if (peti && qty >= 48 && qty % 48 === 0) return `${qty / 48} peti`;
  return `${num(qty)} ${hi ? 'packet' : qty === 1 ? 'pack' : 'packs'}`;
}

// Devanagari version for text-to-speech
export function qtyLabelHi(p, qty, { peti = false } = {}) {
  const size = Number(p.pack_size || 1) * qty;
  if (p.unit === 'kg') return size < 1 ? `${Math.round(size * 1000)} ग्राम` : `${num(size)} किलो`;
  if (p.unit === 'l') return size < 1 ? `${Math.round(size * 1000)} मिलीलीटर` : `${num(size)} लीटर`;
  if (peti && qty >= 48 && qty % 48 === 0) return `${qty / 48} पेटी`;
  return `${num(qty)} पैकेट`;
}

export const initials = (name = '') => name.replace(/\(.*\)/, '').trim().charAt(0).toUpperCase();

export function waLink(phone, text) {
  const digits = String(phone || '').replace(/\D/g, '');
  const to = digits.length === 10 ? `91${digits}` : digits;
  return `https://wa.me/${to}?text=${encodeURIComponent(text)}`;
}

export const timeLabel = (iso) => new Date(iso).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
export const dateLabel = (iso, lang = 'hi') => new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
