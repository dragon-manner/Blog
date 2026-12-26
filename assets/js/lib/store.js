// Everything the site remembers lives in this browser's localStorage under "noitas:".
// Nothing here is cached in memory, so separate scripts on a page always agree with each other.
export const get = (key, fallback) => {
  try { const v = localStorage.getItem('noitas:' + key); return v === null ? fallback : JSON.parse(v); } catch (e) { return fallback; }
};
export const set = (key, value) => { try { localStorage.setItem('noitas:' + key, JSON.stringify(value)); } catch (e) {} };

export const coins = () => get('coins', 0);
export function addCoins(n) {
  if (!n) return;
  set('coins', Math.max(0, coins() + n));
  document.dispatchEvent(new CustomEvent('noitas:coins'));
}

export const owns = (id) => get('owned', []).includes(id);
export const own = (id) => set('owned', [...new Set([...get('owned', []), id])]);
export const equipped = (kind, fallback) => get('equipped', {})[kind] || fallback;
export const equip = (kind, id) => set('equipped', { ...get('equipped', {}), [kind]: id });

// The old shop sold things that no longer exist (or are free now). Hand those coins back, once.
const RETIRED = {
  'power:double-jump': 75, 'power:glider': 70, 'power:headstart': 80, 'power:lucky': 100, 'power:piggy': 110, 'power:spring': 65, 'power:combo': 70, 'power:treasure': 90,
  'reading:bookmark': 40, 'reading:glasses': 30, 'reading:narrator': 80, 'reading:lamp': 60, 'reading:locksmith': 100,
  'weather:sunny': 30, 'weather:rain': 40, 'weather:snow': 50, 'weather:storm': 70, 'weather:fog': 40, 'weather:blossom': 60, 'weather:aurora': 90,
  'palette:paper': 80, 'palette:sunset': 120, 'palette:gameboy': 100, 'palette:virtual': 150,
};
export function refundRetired() {
  const mine = get('owned', []);
  const back = mine.reduce((n, id) => n + (RETIRED[id] || 0), 0);
  if (!back) return;
  set('owned', mine.filter((id) => !RETIRED[id]));
  addCoins(back);
}
