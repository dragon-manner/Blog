// What the sky is doing where the reader is, so it can rain in the game when it rains outside.
// Looks only: weather never changes how a stage plays.
// - weather: live conditions from Open-Meteo (free, no key) for an approximate location
// - holidays: fireworks for New Year and Diwali, snow around Christmas
//
// Location, most precise first: a cached result, the site's /api/geo function (the host,
// Vercel or Cloudflare, reads a city-level location from the visitor's IP and hands it back
// to this browser only), then a guess from the browser's timezone. No permission prompts.
// Coordinates are rounded before use.

import { TZ } from './tz.js';

const read = (k) => { try { return JSON.parse(localStorage.getItem('noitas:' + k)); } catch (e) { return null; } };
const write = (k, v) => { try { localStorage.setItem('noitas:' + k, JSON.stringify(v)); } catch (e) {} };

function fromTimezone() {
  let tz = '';
  try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) { return null; }
  const cut = tz.indexOf('/');
  if (cut < 0) return null;
  const region = tz.slice(0, cut);
  const city = tz.slice(cut + 1);
  for (const block of TZ.split('|')) {
    const i = block.indexOf(':');
    if (block.slice(0, i) !== region) continue;
    for (const entry of block.slice(i + 1).split(';')) {
      const [name, lat, lon] = entry.split(',');
      if (name === city) return { lat: +lat, lon: +lon, how: 'timezone' };
    }
  }
  return null;
}

function timeout(ms) {
  if (typeof AbortSignal !== 'undefined' && AbortSignal.timeout) return AbortSignal.timeout(ms);
  return undefined;
}

async function fromSite() {
  try {
    const res = await fetch('/api/geo', { signal: timeout(2500), headers: { accept: 'application/json' } });
    if (!res.ok || !(res.headers.get('content-type') || '').includes('json')) return null;
    const j = await res.json();
    if (typeof j.lat !== 'number' || typeof j.lon !== 'number') return null;
    return { lat: j.lat, lon: j.lon, city: typeof j.city === 'string' ? j.city : '', how: 'ip' };
  } catch (e) {
    return null;
  }
}

// A real location is kept for a day; a timezone guess only for an hour, so it gets replaced
// by the real thing as soon as the location lookup answers
async function locate() {
  const cached = read('where');
  const keep = cached?.how === 'ip' ? 24 * 3600e3 : 3600e3;
  if (cached && Date.now() - cached.at < keep) return cached;
  const loc = (await fromSite()) || fromTimezone();
  if (loc) write('where', { ...loc, at: Date.now() });
  return loc;
}

// WMO weather codes -> [kind, intensity 0..1, label]
function wmo(code) {
  if (code <= 1) return ['clear', 0, 'Clear sky'];
  if (code === 2) return ['clear', 0.5, 'Partly cloudy'];
  if (code === 3) return ['cloudy', 1, 'Overcast'];
  if (code === 45 || code === 48) return ['fog', 1, 'Fog'];
  if (code >= 51 && code <= 57) return ['rain', 0.35, 'Drizzle'];
  if (code >= 61 && code <= 67) return ['rain', code >= 65 ? 1 : code >= 63 ? 0.7 : 0.45, code >= 65 ? 'Heavy rain' : 'Rain'];
  if (code >= 71 && code <= 77) return ['snow', code >= 75 ? 1 : 0.6, 'Snow'];
  if (code >= 80 && code <= 82) return ['rain', code === 82 ? 1 : 0.6, 'Rain showers'];
  if (code === 85 || code === 86) return ['snow', 0.8, 'Snow showers'];
  if (code >= 95) return ['storm', 1, 'Thunderstorm'];
  return ['clear', 0, 'Clear sky'];
}

export async function liveWeather() {
  const cached = read('wx2');
  if (cached && Date.now() - cached.at < 30 * 60e3) return cached;
  const loc = await locate();
  if (!loc) return null;
  try {
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${loc.lat.toFixed(1)}&longitude=${loc.lon.toFixed(1)}&current=temperature_2m,weather_code,is_day`;
    const res = await fetch(url, { signal: timeout(5000) });
    if (!res.ok) return null;
    const c = (await res.json()).current;
    const [kind, intensity, label] = wmo(c.weather_code);
    const wx = { kind, intensity, label, temp: Math.round(c.temperature_2m), lat: loc.lat, city: loc.city || '', at: Date.now() };
    write('wx2', wx);
    return wx;
  } catch (e) {
    return null;
  }
}

// Diwali moves with the lunar calendar (Lakshmi Puja dates)
const DIWALI = { 2026: [10, 8], 2027: [9, 29], 2028: [9, 17], 2029: [10, 5], 2030: [9, 26] };

export function holidayFor(date) {
  const m = date.getMonth() + 1;
  const d = date.getDate();
  if ((m === 12 && d === 31) || (m === 1 && d === 1)) return 'newyear';
  if (m === 12 && d <= 26) return 'christmas';
  const dw = DIWALI[date.getFullYear()];
  if (dw) {
    const diff = (date - new Date(date.getFullYear(), dw[0], dw[1])) / 864e5;
    if (diff > -3 && diff < 2) return 'diwali';
  }
  if (m === 10 && d >= 24) return 'halloween';
  return null;
}
