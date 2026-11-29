// Thin API client. The shop is identified by the x-shop-id header (stored in localStorage).
const BASE = import.meta.env.VITE_API_URL || '';
let shopId = localStorage.getItem('kk.shopId') || '';

export const getShopId = () => shopId;
export function setShopId(id) {
  shopId = id || '';
  if (id) localStorage.setItem('kk.shopId', id);
  else localStorage.removeItem('kk.shopId');
}

async function request(path, { method = 'GET', body, headers = {}, raw = false } = {}, retried = false) {
  const res = await fetch(`${BASE}/api${path}`, {
    method,
    headers: {
      ...(raw ? {} : { 'Content-Type': 'application/json' }),
      ...(shopId ? { 'x-shop-id': shopId } : {}),
      ...headers,
    },
    body: raw ? body : body !== undefined ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  // In-memory demo server restarted → recreate the shop from the saved profile and retry once.
  if (res.status === 404 && data.code === 'shop_not_found' && !retried) {
    const profile = JSON.parse(localStorage.getItem('kk.profile') || 'null');
    if (profile?.shopName) {
      await createShop(profile);
      return request(path, { method, body, headers, raw }, true);
    }
  }
  if (res.status === 429) throw Object.assign(new Error('Bahut zyada requests. Thodi der baad try karein.'), { status: 429, data });
  if (!res.ok) throw Object.assign(new Error(data.error || `Request failed (${res.status})`), { status: res.status, data });
  return data;
}

export async function createShop(profile) {
  const data = await request('/shops', {
    method: 'POST',
    body: {
      name: profile.shopName,
      ownerName: profile.ownerName || '',
      phone: profile.phone || '',
      address: profile.address || '',
      language: profile.language || 'hi',
      languages: [profile.language, profile.language2].filter(Boolean),
    },
  }, true);
  setShopId(data.shop.id);
  return data;
}

export const api = {
  config: () => request('/config'),
  createShop,
  snapshot: () => request('/snapshot'),
  summary: () => request('/summary'),
  interpret: (transcript, draft, language) => request('/interpret', { method: 'POST', body: { transcript, draft, language } }),
  commitBill: (payload) => request('/bills', { method: 'POST', body: payload }),
  bills: () => request('/bills'),
  addStock: (payload) => request('/stock/arrivals', { method: 'POST', body: payload }),
  addCustomer: (payload) => request('/customers', { method: 'POST', body: payload }),
  receivePayment: (payload) => request('/customers/payments', { method: 'POST', body: payload }),
  dues: (min = 500) => request(`/customers/dues?min=${min}`),
  query: (type, params = {}) => request(`/query/${type}?${new URLSearchParams(params)}`),
  lastAction: () => request('/actions/last'),
  undo: (id) => request('/actions/undo', { method: 'POST', body: { id } }),
  reset: () => request('/reset', { method: 'POST' }),
  stt: (blob, lang) => request(`/stt?lang=${encodeURIComponent(lang)}`, { method: 'POST', body: blob, raw: true, headers: { 'Content-Type': blob.type || 'audio/webm' } }),
  // Server TTS returns audio bytes, not JSON → plain fetch.
  tts: async (text, lang) => {
    const res = await fetch(`${BASE}/api/tts`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(shopId ? { 'x-shop-id': shopId } : {}) },
      body: JSON.stringify({ text, lang }),
    });
    if (!res.ok) throw Object.assign(new Error(`Voice failed (${res.status})`), { status: res.status });
    return res.blob();
  },
};
