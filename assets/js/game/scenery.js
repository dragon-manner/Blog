// Everything behind and under the hero, painted once into off-screen canvases when a stage loads:
// a dithered sky, parallax layers that loop every LOOP pixels, and the ground tiles.
import { TILE, ROWS, CELL } from './sim.js';

export const LOOP = 720;
export const LAYER_H = 210;
export const HORIZON = 162;           // where the ground line sits inside a layer

// ---------- Small painting kit ----------
export function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h));
  return [c, c.getContext('2d')];
}
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
export const mix = (a, b, k) => {
  const A = rgb(a), B = rgb(b);
  return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * k).toString(16).padStart(2, '0')).join('');
};
const hash = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const rng = (seed) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const R = (g, c, x, y, w, h) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
function disc(g, c, cx, cy, r, floor = 1e9) {
  g.fillStyle = c;
  cx = Math.round(cx); cy = Math.round(cy);
  for (let y = -Math.floor(r); y <= r; y++) {
    if (cy + y >= floor) break;
    const w = Math.round(Math.sqrt(r * r - y * y));
    g.fillRect(cx - w, cy + y, w * 2 + 1, 1);
  }
}
// Soft light, for lamps and screens; stepped so it stays pixel art
export function glow(g, c, x, y, r, a = 0.12) {
  g.save(); g.globalCompositeOperation = 'lighter';
  for (let i = 4; i > 0; i--) { g.globalAlpha = a / 2; disc(g, c, x, y, (r * i) / 4); }
  g.restore();
}

// A layer that tiles sideways: painted three times so anything crossing the seam wraps around
function layer(paint) {
  const [c, g] = canvas(LOOP, LAYER_H);
  for (const off of [-LOOP, 0, LOOP]) { g.save(); g.translate(off, 0); paint(g, rng(7)); g.restore(); }
  return c;
}
// Rolling height that repeats every LOOP pixels
const wave = (x, base, amps) => base + amps.reduce((s, [n, a, p]) => s + a * Math.sin((x / LOOP) * Math.PI * 2 * n + p), 0);

export function sky(w, h, stops, horizon) {
  const [c, g] = canvas(w, h);
  const bands = 14, img = g.createImageData(c.width, c.height);
  const cols = Array.from({ length: bands + 1 }, (_, i) => {
    const v = (i / bands) * (stops.length - 1), k = Math.min(stops.length - 2, Math.floor(v));
    return rgb(mix(stops[k], stops[k + 1], v - k));
  });
  const bayer = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);
  for (let y = 0; y < c.height; y++) {
    const v = Math.min(0.9999, y / horizon) * bands, i0 = Math.floor(v), f = v - i0;
    for (let x = 0; x < c.width; x++) {
      const col = cols[Math.min(bands, i0 + (f > bayer[(x & 3) + (y & 3) * 4] ? 1 : 0))];
      img.data.set([col[0], col[1], col[2], 255], (y * c.width + x) * 4);
    }
  }
  g.putImageData(img, 0, 0);
  return c;
}

function hills(g, fn, fill, lit, shade) {
  for (let x = 0; x < LOOP; x++) {
    const y = Math.round(fn(x));
    R(g, fill, x, y, 1, LAYER_H - y);
    if (lit) R(g, lit, x, y, 1, 2);
    if (lit && (x * 7) % 5 < 2) R(g, lit, x, y + 2, 1, 1);
    if (shade) for (let d = 26; d < LAYER_H - y; d += 1) if ((x + d) % 2 === 0 && d < 34) R(g, shade, x, y + d, 1, 1); else if (d >= 34) { R(g, shade, x, y + 34, 1, LAYER_H - y - 34); break; }
  }
}

function cloud(g, r, x, y, s, [hi, mid, lo]) {
  const parts = Array.from({ length: 5 + Math.floor(s * 3) }, (_, i, a) => ({ dx: (i - 2.5 - s) * 7 * s + r() * 4, r: (5 + r() * 6 + (i > 1 && i < 5 + s ? 4 : 0)) * s }));
  for (const p of parts) disc(g, lo, x + p.dx, y - p.r * 0.45, p.r, y);
  for (const p of parts) disc(g, mid, x + p.dx - 1, y - p.r * 0.5 - 1, p.r * 0.9, y - 2);
  for (const p of parts) disc(g, hi, x + p.dx - 2, y - p.r * 0.75 - 1, p.r * 0.62, y - 4);
}

function tree(g, r, x, y, s, [hi, mid, lo], trunk) {
  R(g, trunk, x - 1, y - 12 * s, 3, 12 * s + 3);
  R(g, mix(trunk, '#000000', 0.3), x + 1, y - 12 * s, 1, 12 * s + 3);
  const blobs = [[-6, -13, 6], [6, -13, 6], [0, -20, 8], [-4, -17, 6], [5, -18, 6]].map(([a, b, c]) => [a * s + r() * 2, b * s, c * s]);
  for (const [a, b, c] of blobs) disc(g, lo, x + a, y + b, c);
  for (const [a, b, c] of blobs) disc(g, mid, x + a - 1, y + b - 1, c * 0.82);
  for (const [a, b, c] of blobs) disc(g, hi, x + a - 2, y + b - c * 0.4, c * 0.42);
  for (let i = 0; i < 14 * s; i++) R(g, r() < 0.5 ? hi : lo, x + (r() - 0.5) * 18 * s, y - 8 * s - r() * 18 * s, 1, 1);
}

function pine(g, x, y, s, [hi, mid, lo], trunk) {
  R(g, trunk, x - 1, y - 4, 2, 6);
  for (let i = 0; i < 4; i++) {
    const top = y - 6 * s - i * 6 * s, w = (11 - i * 2.3) * s;
    for (let d = 0; d < 9 * s; d++) {
      const k = Math.round((w * (d + 1)) / (9 * s));
      R(g, mid, x - k, top - 8 * s + d, k * 2, 1);
      R(g, lo, x, top - 8 * s + d, k, 1);
      if (d > 6 * s) R(g, lo, x - k, top - 8 * s + d, k * 2, 1);
      else R(g, hi, x - k, top - 8 * s + d, 1, 1);
    }
  }
}

// ---------- Theme palettes ----------
const nightly = (c, dark, k = 0.66) => (dark ? mix(c, '#141a44', k) : c);

export const THEMES = {
  // ===== Green Hills: bright day, or moonlight in dark mode =====
  gamedev: {
    sky: (dark) => (dark ? ['#10132f', '#1a2354', '#2f4488', '#5b78b0'] : ['#3b8fdc', '#63bdee', '#a4e2f4', '#e3f7ec']),
    motes: (dark) => (dark ? ['#e8ff8a'] : ['#ffffff', '#fee761']),
    layers(dark) {
      const n = (c, k) => nightly(c, dark, k);
      const cl = dark ? ['#4a5f9e', '#38498a', '#2a3872'] : ['#ffffff', '#e2f3fb', '#b4dcf0'];
      const leaf = [n('#86d68c'), n('#46a878'), n('#2c8068')];
      return [
        { f: 0.04, img: layer((g, r) => { for (let i = 0; i < 8; i++) cloud(g, r, i * 92 + r() * 40, 46 + r() * 60, 0.7 + r() * 0.9, cl); }) },
        { f: 0.1, img: layer((g) => {
          hills(g, (x) => wave(x, 104, [[2, 14, 0], [5, 9, 1], [11, 3, 2]]), n('#8fd0e0', 0.55), n('#b5e6ec', 0.55), n('#7fc4d4', 0.6));
          hills(g, (x) => wave(x, 122, [[3, 9, 2], [7, 5, 4]]), n('#6fbfae', 0.6), n('#93d8b8', 0.6), n('#5fb0a4', 0.62));
        }) },
        { f: 0.24, img: layer((g, r) => {
          const y = (x) => wave(x, 138, [[2, 8, 1], [6, 5, 0], [9, 2, 3]]);
          for (let i = 0; i < 26; i++) { const x = i * 28 + r() * 12; if (r() < 0.6) pine(g, x, y(x) + 3, 0.8 + r() * 0.5, [n('#6cc49a'), n('#459a84'), n('#34807a')], n('#5a4038')); }
          hills(g, y, n('#62bd98'), n('#97dcae'), n('#50a98c'));
        }) },
        { f: 0.46, img: layer((g, r) => {
          const y = (x) => wave(x, 156, [[3, 6, 0], [8, 3, 1]]);
          for (let i = 0; i < 13; i++) { const x = i * 56 + r() * 26; tree(g, r, x, y(x) + 2, 1 + r() * 0.5, leaf, n('#7a4a34')); }
          hills(g, y, n('#3f9f7c'), n('#74cc92'), n('#2f8570'));
        }) },
      ];
    },
  },

  // ===== The Library: lamplight, endless shelves =====
  books: {
    sky: () => ['#1c1220', '#33202a', '#573630', '#80543c'],
    motes: () => ['#ffe2a0', '#feae34'],
    layers() {
      const spines = ['#8a3a3c', '#a86a3a', '#4a6a58', '#3f5878', '#7a4a68', '#b08a4a', '#5a3a34', '#9a5a40'];
      const shelf = (g, r, x, top, w, rows, rowH, dim, wood) => {
        const D = (c) => mix(c, '#2a1a22', dim);
        const h = rows * rowH + 4;
        R(g, D(wood), x, top, w, LAYER_H - top);
        R(g, D(mix(wood, '#ffd08a', 0.35)), x, top, w, 2);
        R(g, D(mix(wood, '#ffd08a', 0.2)), x, top, 1, h);
        for (let k = 0; k < rows; k++) {
          const y0 = top + 4 + k * rowH;
          R(g, D('#1e1218'), x + 3, y0, w - 6, rowH - 3);
          let bx = x + 4;
          while (bx < x + w - 7) {
            const bw = 2 + Math.floor(r() * 4), bh = rowH - 6 - Math.floor(r() * 5);
            if (r() < 0.1) { bx += 4; continue; }
            const c = spines[Math.floor(r() * spines.length)];
            R(g, D(c), bx, y0 + rowH - 3 - bh, bw, bh);
            R(g, D(mix(c, '#ffe0a0', 0.35)), bx, y0 + rowH - 3 - bh, 1, bh);
            if (bw > 3) R(g, D('#e0b860'), bx + 1, y0 + rowH - bh + 1, bw - 2, 1);
            bx += bw + (r() < 0.12 ? 1 : 0);
          }
          R(g, D(mix(wood, '#ffd08a', 0.25)), x + 2, y0 + rowH - 3, w - 4, 1);
        }
      };
      return [
        { f: 0.07, img: layer((g, r) => { for (let i = 0; i < 12; i++) shelf(g, r, i * 60, 26 + (i % 3) * 10, 54, 8, 17, 0.62, '#5a3a30'); }) },
        { f: 0.16, img: layer((g, r) => {
          // Tall arched windows with moonlight between the bookcases
          for (let i = 0; i < 4; i++) {
            const x = i * 180 + 28;
            disc(g, '#4a3030', x + 22, 62, 25); R(g, '#4a3030', x - 3, 62, 51, 80);
            disc(g, '#2c3c6c', x + 22, 62, 21, 63); R(g, '#2c3c6c', x + 1, 62, 43, 68);
            disc(g, '#3f5590', x + 22, 62, 16, 63); R(g, '#3f5590', x + 6, 62, 33, 40);
            for (let s = 0; s < 9; s++) R(g, '#dfe8ff', x + 4 + r() * 36, 50 + r() * 60, 1, 1);
            if (i === 1) { disc(g, '#f4ecd0', x + 30, 66, 6); disc(g, '#3f5590', x + 33, 64, 5); }
            R(g, '#4a3030', x + 21, 41, 3, 90); R(g, '#4a3030', x, 84, 45, 3); R(g, '#6a4838', x - 6, 130, 57, 4);
          }
          for (let i = 0; i < 4; i++) shelf(g, r, i * 180 + 96, 48 + (i % 2) * 12, 92, 6, 19, 0.38, '#6e4634');
        }) },
        { f: 0.34, img: layer((g, r) => {
          // Hanging lamps
          for (let i = 0; i < 6; i++) {
            const x = i * 120 + 40, y = 44 + (i % 3) * 12;
            R(g, '#2a1a20', x, 0, 1, y); R(g, '#8a5a2c', x - 3, y, 7, 2); R(g, '#c8863a', x - 6, y + 2, 13, 3); R(g, '#fee7a0', x - 4, y + 5, 9, 2);
            glow(g, '#ff9a3a', x, y + 8, 34, 0.09); glow(g, '#ffd27a', x, y + 7, 12, 0.18);
          }
          for (let i = 0; i < 5; i++) shelf(g, r, i * 144 + 10, 104 + (i % 2) * 14, 74, 4, 18, 0.36, '#7a4c34');
        }) },
        { f: 0.55, img: layer((g, r) => {
          // Low piles of books, kept nearly in silhouette so nobody tries to stand on them
          for (let i = 0; i < 16; i++) {
            const x = i * 45 + r() * 14; let y = 172;
            const n = 1 + Math.floor(r() * 4);
            for (let k = 0; k < n; k++) {
              const w = 20 + r() * 14, h = 4 + Math.floor(r() * 3), c = mix(spines[Math.floor(r() * 8)], '#1c1220', 0.74), dx = r() * 6 - 3;
              y -= h; R(g, c, x + dx, y, w, h); R(g, mix(c, '#ffd08a', 0.1), x + dx, y, w, 1); R(g, mix('#e8d4a8', '#1c1220', 0.72), x + dx + w - 3, y + 1, 3, h - 2);
            }
          }
          R(g, '#2a1a22', 0, 166, LOOP, 60);
        }) },
      ];
    },
  },

  // ===== Rooftops: the last ten minutes of sunset =====
  mylife: {
    sky: () => ['#2f2a60', '#6a3d78', '#c4566a', '#f58a55', '#ffd07a'],
    motes: () => ['#ffd9a0'],
    layers() {
      const block = (g, r, x, base, w, h, wall, lit, detail) => {
        const y = base - h, dark = mix(wall, '#1e1838', 0.35);
        R(g, wall, x, y, w, LAYER_H - y); R(g, dark, x + w * 0.62, y, w * 0.38, LAYER_H - y);
        R(g, mix(wall, '#ffd07a', 0.45), x - 1, y, w + 2, 2);
        for (let wy = y + 7; wy < LAYER_H; wy += 10) for (let wx = x + 4; wx < x + w - 5; wx += 8) {
          const on = r() < lit;
          R(g, on ? '#ffd98a' : mix(wall, '#1e1838', 0.55), wx, wy, 4, 5);
          if (on) R(g, '#fff2c0', wx, wy, 4, 1);
        }
        if (!detail) return;
        const k = r();
        if (k < 0.35) { R(g, '#2a2446', x + 5, y - 5, 1, 5); R(g, '#2a2446', x + 14, y - 5, 1, 5); R(g, '#3a3258', x + 4, y - 14, 12, 9); R(g, '#5a4a78', x + 4, y - 14, 12, 2); }
        else if (k < 0.6) { R(g, '#2a2446', x + 9, y - 16, 1, 16); for (let i = 0; i < 4; i++) R(g, '#2a2446', x + 5 + i, y - 15 + i * 3, 9 - i * 2, 1); }
        else if (k < 0.8) { disc(g, '#c0a0b0', x + 10, y - 5, 5); disc(g, '#8a6a90', x + 11, y - 4, 4); R(g, '#2a2446', x + 9, y - 2, 2, 2); }
      };
      return [
        { f: 0.02, img: layer((g) => { disc(g, '#ffe08a', 520, 118, 34); disc(g, '#fff0b8', 520, 118, 28); glow(g, '#ff9a5a', 520, 118, 90, 0.08); for (let i = 0; i < 6; i++) R(g, '#f58a55', 480, 122 + i * 5, 80, 1 + i * 0.5); }) },
        { f: 0.05, img: layer((g, r) => { for (let i = 0; i < 7; i++) cloud(g, r, i * 104 + r() * 40, 60 + r() * 46, 0.6 + r() * 0.8, ['#ffb08a', '#d8708a', '#9a4f80']); }) },
        { f: 0.11, img: layer((g, r) => {
          for (let i = 0; i < 26; i++) block(g, r, i * 28 + r() * 6, 150, 20 + r() * 12, 22 + r() * 34, '#a0506e', 0.1);
          for (const x of [150, 470]) { disc(g, '#8a4568', x, 104, 13, 106); R(g, '#8a4568', x - 13, 105, 27, 60); R(g, '#8a4568', x, 82, 1, 10); for (const d of [-24, 24]) { R(g, '#8a4568', x + d - 2, 94, 5, 70); disc(g, '#8a4568', x + d, 93, 3); } }
        }) },
        { f: 0.25, img: layer((g, r) => { for (let i = 0; i < 18; i++) block(g, r, i * 40 + r() * 8, 158, 30 + r() * 10, 26 + r() * 34, ['#6e3f6e', '#7c4668', '#5f3a70'][i % 3], 0.38, true); }) },
        { f: 0.48, img: layer((g, r) => {
          for (let i = 0; i < 9; i++) {
            const x = i * 80 + r() * 20;
            block(g, r, x, 170, 46 + r() * 14, 20 + r() * 20, ['#48305e', '#523462', '#3f2c5a'][i % 3], 0.5, true);
            if (i % 2 === 0) {  // a palm in the gap
              const px = x + 66; for (let k = 0; k < 46; k++) R(g, '#2e2248', px + Math.sin(k / 16) * 4, 172 - k, 2, 1);
              const tx = px + Math.sin(46 / 16) * 4;
              for (const [dx, dy] of [[-1, 0.35], [-0.9, -0.1], [-0.5, -0.55], [0.5, -0.55], [0.9, -0.1], [1, 0.35]]) for (let k = 0; k < 15; k++) R(g, '#2e2248', tx + dx * k, 126 + dy * k + (k * k) / 28, 2, 2);
            } else {            // washing on a line
              for (let k = 0; k < 30; k++) R(g, '#2e2248', x + 50 + k, 146 + Math.sin((k / 30) * Math.PI) * 3, 1, 1);
              ['#d8708a', '#ffd98a', '#7a8ac8'].forEach((c, j) => R(g, mix(c, '#48305e', 0.25), x + 54 + j * 8, 148, 5, 8));
            }
          }
        }) },
      ];
    },
  },

  // ===== Motherboard: a city that happens to be a computer =====
  programming: {
    sky: () => ['#070d1a', '#0b1c30', '#0f3346', '#17565e'],
    motes: () => ['#2ce8f5', '#63c74d'],
    layers() {
      return [
        { f: 0.03, img: layer((g, r) => { for (let i = 0; i < 70; i++) { const x = r() * LOOP, y = r() * 120, n = 2 + Math.floor(r() * 5); for (let k = 0; k < n; k++) { g.globalAlpha = 0.12 + 0.3 * (k / n); R(g, '#2c8f8a', x, y + k * 6, 2, 3); } } g.globalAlpha = 1; }) },
        { f: 0.1, img: layer((g, r) => {
          for (let i = 0; i < 20; i++) {
            const x = i * 36 + r() * 8, w = 22 + r() * 14, y = 74 + r() * 52;
            R(g, '#10334a', x, y, w, 140); R(g, '#1a4a60', x, y, w, 2); R(g, '#1a4a60', x, y, 1, 140);
            for (let wy = y + 6; wy < 170; wy += 5) for (let wx = x + 4; wx < x + w - 3; wx += 4) if (r() < 0.32) R(g, r() < 0.75 ? '#2c8f9a' : '#5cc0a0', wx, wy, 2, 1);
          }
        }) },
        { f: 0.24, img: layer((g, r) => {
          for (let i = 0; i < 12; i++) {
            const x = i * 60 + r() * 14, w = 34 + r() * 12, y = 96 + r() * 34;
            R(g, '#0c2536', x, y, w, 120); R(g, '#1f5a66', x, y, w, 2); R(g, '#143a4c', x + 2, y + 5, w - 4, 1);
            for (let k = 0; k < 5; k++) {      // rack units with status lights
              const ry = y + 10 + k * 13; R(g, '#12303f', x + 3, ry, w - 6, 9); R(g, '#0a1c2a', x + 5, ry + 2, w * 0.45, 5);
              for (let j = 0; j < 3; j++) R(g, ['#63c74d', '#feae34', '#2ce8f5', '#1a4a50'][Math.floor(r() * 4)], x + w - 8 - j * 4, ry + 4, 2, 1);
            }
            if (i % 3 === 0) { R(g, '#1f5a66', x + w / 2, y - 20, 1, 20); disc(g, '#e43b44', x + w / 2, y - 21, 1); glow(g, '#e43b44', x + w / 2, y - 21, 9, 0.2); }
          }
        }) },
        { f: 0.48, img: layer((g, r) => {
          for (let i = 0; i < 12; i++) {
            const x = i * 60 + r() * 16, k = i % 4;
            if (k === 0) { for (let j = 0; j < 7; j++) { R(g, '#0a1826', x + j * 5, 132, 3, 60); R(g, '#1c4454', x + j * 5, 132, 1, 60); } R(g, '#0a1826', x - 2, 158, 40, 40); }
            else if (k === 2) { R(g, '#0a1826', x, 144, 34, 50); R(g, '#1c4454', x, 144, 34, 1); for (let j = 0; j < 8; j++) R(g, '#6a5a30', x + 1 + j * 4, 162, 2, 40); }
            else for (const d of [0, 14]) { R(g, '#0a1826', x + d, 138 + d / 2, 11, 60); R(g, '#1f4f60', x + d + 1, 138 + d / 2, 2, 60); R(g, '#28606e', x + d, 137 + d / 2, 11, 2); }
          }
          R(g, '#0a1826', 0, 172, LOOP, 60);
        }) },
      ];
    },
  },
};

// ---------- Ground ----------
const SEG = 1024;               // the level is painted in slices; phones dislike very wide canvases

export function paintLevel(lv, theme, dark) {
  const slices = [];
  const total = (lv.w + 30) * TILE;            // the ground carries on past the last door
  const at = (x, y) => (x < 0 || y < 0 ? CELL.empty : y >= ROWS ? CELL.solid : lv.grid[y * lv.w + Math.min(x, lv.w - 1)]);
  const solid = (x, y) => at(x, y) === CELL.solid;
  for (let ox = 0; ox < total; ox += SEG) {
    const [c, g] = canvas(Math.min(SEG, total - ox), ROWS * TILE + 80);
    g.translate(-ox, 0);
    const x0 = Math.floor(ox / TILE) - 2, x1 = Math.ceil((ox + SEG) / TILE) + 2;
    for (let x = x0; x < x1; x++) {
      if (x >= 0 && x < lv.w && !solid(x, ROWS - 1)) {        // pits fall away into the dark
        for (let d = 0; d < 128; d += 4) { g.globalAlpha = Math.min(0.94, 0.3 + d / 60); R(g, '#0b0a1c', x * TILE, 9 * TILE + d, TILE, 4); }
        g.globalAlpha = 1;
      }
      for (let y = 0; y < ROWS + 5; y++) {
        const cy = Math.min(y, ROWS - 1);
        if (!solid(x, cy)) continue;
        const up = y < ROWS && !solid(x, y - 1), depth = up ? 0 : Math.max(0, y - 8);   // shade by how far underground, so raised blocks match
        TILES[theme].solid(g, x * TILE, y * TILE, { x, y, depth, up, left: !solid(x - 1, cy), right: !solid(x + 1, cy), down: y < ROWS - 1 && !solid(x, y + 1), dark });
      }
    }
    for (let x = x0; x < x1; x++) for (let y = 0; y < ROWS; y++) {
      const k = at(x, y);
      if (k === CELL.oneway) TILES[theme].plank(g, x * TILE, y * TILE, { left: at(x - 1, y) !== k, right: at(x + 1, y) !== k, x, dark });
      if (k === CELL.spike) TILES[theme].spike(g, x * TILE, y * TILE, x, dark);
      if (k !== CELL.spike && k !== CELL.solid && k !== CELL.spring && k !== CELL.check && y < ROWS - 1 && solid(x, y + 1) && y > 2 && hash(x * 3.7 + y) < 0.5) TILES[theme].decor(g, x * TILE, (y + 1) * TILE, hash(x * 9.1 + y), x, dark, solid(x + 1, y + 1) && !solid(x + 1, y) && at(x + 1, y) !== CELL.spike);
    }
    slices.push({ c, x: ox });
  }
  return slices;
}

const TILES = {
  gamedev: {
    solid(g, px, py, { x, y, up, left, right, down, depth, dark }) {
      const n = (c) => nightly(c, dark, 0.34);
      const dirt = [n('#b86f50'), n('#a05c46'), n('#84483c'), n('#6a3a36')][Math.min(3, depth)];
      R(g, dirt, px, py, 16, 16);
      for (let i = 0; i < 5; i++) { const h = hash(x * 13 + y * 7 + i); R(g, h < 0.5 ? n('#cf8a62') : n('#733e39'), px + h * 13, py + hash(h * 99) * 13, 2 + (h * 10 % 2), 1 + (h > 0.8 ? 1 : 0)); }
      if (hash(x * 5 + y * 3) < 0.13) { R(g, n('#8b9bb4'), px + 5, py + 7, 5, 4); R(g, n('#c0cbdc'), px + 5, py + 7, 4, 1); R(g, n('#5a6988'), px + 6, py + 10, 4, 1); }
      const edge = n('#3e2731');
      if (left) { R(g, edge, px, py, 1, 16); R(g, n('#cf8a62'), px + 1, py, 1, 16); }
      if (right) { R(g, edge, px + 15, py, 1, 16); R(g, n('#733e39'), px + 13, py, 2, 16); }
      if (down) R(g, edge, px, py + 15, 16, 1);
      if (up) {
        R(g, n('#265c42'), px, py - 1, 16, 1);
        R(g, n('#3e8948'), px, py, 16, 6); R(g, n('#63c74d'), px, py, 16, 4); R(g, n('#b0ea62'), px, py, 16, 1);
        for (let i = 0; i < 16; i += 2) { const h = Math.floor(hash(x * 16 + i) * 4); R(g, n('#63c74d'), px + i, py + 4, 2, h); R(g, n('#3e8948'), px + i, py + 4 + h, 2, 2); R(g, n('#265c42'), px + i, py + 6 + h, 2, 1); }
        if (left) { R(g, n('#265c42'), px - 2, py, 1, 7); R(g, n('#63c74d'), px - 1, py, 2, 6); R(g, n('#265c42'), px - 1, py + 6, 1, 1); }
        if (right) { R(g, n('#265c42'), px + 17, py, 1, 7); R(g, n('#3e8948'), px + 15, py, 2, 6); R(g, n('#265c42'), px + 16, py + 6, 1, 1); }
      }
    },
    plank(g, px, py, { left, right, x, dark }) {
      const n = (c) => nightly(c, dark, 0.32);
      R(g, n('#3e2731'), px, py, 16, 8); R(g, n('#c28569'), px, py + 1, 16, 5); R(g, n('#ead4aa'), px, py + 1, 16, 1); R(g, n('#8a5844'), px, py + 5, 16, 1);
      R(g, n('#733e39'), px + 15, py + 1, 1, 6); R(g, n('#8a5844'), px + 3 + (x % 3) * 2, py + 3, 5, 1);
      if (left) { R(g, n('#3e2731'), px, py, 1, 8); R(g, n('#63c74d'), px + 1, py - 1, 6, 2); R(g, n('#3e8948'), px + 2, py + 1, 3, 2); }
      if (right) R(g, n('#3e2731'), px + 15, py, 1, 8);
    },
    spike(g, px, py, x, dark) {
      const n = (c) => nightly(c, dark, 0.4);
      for (const [dx, h] of [[1, 9], [6, 12], [11, 8]]) for (let i = 0; i < h; i++) { const w = Math.max(1, Math.round(((i + 1) / h) * 4)); R(g, n('#181425'), px + dx + 2 - Math.ceil(w / 2) - 1, py + 16 - h + i, w + 2, 1); R(g, n('#8a3f6a'), px + dx + 2 - Math.ceil(w / 2), py + 16 - h + i, w, 1); R(g, n('#e88ab0'), px + dx + 2 - Math.ceil(w / 2), py + 16 - h + i, 1, 1); }
      R(g, n('#265c42'), px, py + 14, 16, 2);
    },
    decor(g, px, py, h, x, dark, roomy) {
      const n = (c) => nightly(c, dark, 0.32);
      if (h < 0.4) for (let i = 0; i < 4; i++) { const t = 2 + Math.floor(hash(x + i) * 4); R(g, n(i % 2 ? '#63c74d' : '#3e8948'), px + 3 + i * 2, py - t, 1, t); }
      else if (h < 0.68) { const c = ['#ffffff', '#fee761', '#f6757a', '#b0a0ff'][x % 4]; R(g, n('#3e8948'), px + 7, py - 5, 1, 5); R(g, n('#63c74d'), px + 8, py - 3, 2, 1); R(g, n(c), px + 6, py - 8, 3, 1); R(g, n(c), px + 5, py - 7, 5, 1); R(g, n(c), px + 6, py - 6, 3, 1); R(g, n('#f77622'), px + 7, py - 7, 1, 1); }
      else if (h < 0.78) { R(g, n('#ead4aa'), px + 6, py - 4, 3, 4); R(g, n('#e43b44'), px + 4, py - 7, 7, 3); R(g, n('#e43b44'), px + 5, py - 8, 5, 1); R(g, n('#ffffff'), px + 5, py - 6, 1, 1); R(g, n('#ffffff'), px + 8, py - 7, 2, 1); }
      else if (roomy) { for (const [a, r] of [[4, 5], [11, 6], [17, 5]]) disc(g, n('#2f7a4a'), px + a, py - 3, r, py); for (const [a, r] of [[3, 4], [10, 5], [16, 4]]) disc(g, n('#4fb054'), px + a, py - 4, r, py - 2); for (const [a, r] of [[2, 1.5], [9, 2.4], [15, 1.6]]) disc(g, n('#94dc62'), px + a, py - 6, r); if (x % 2) for (const a of [4, 11, 16]) R(g, n('#e43b44'), px + a, py - 4, 2, 2); }
    },
  },

  books: {
    solid(g, px, py, { x, y, up, left, right, depth }) {
      // Each row is a run of books lying flat, some spine out, some pages out
      const at = x + (y % 2 ? 2 : 0) + y * 3, id = Math.floor(at / 4), k = ((at % 4) + 4) % 4, h = hash(id * 3.3 + y * 17);
      const base = ['#a83a44', '#2f6a78', '#c07a34', '#4a7a4c', '#6a4a88', '#8a4a3c', '#3a5488'][Math.floor(h * 7)];
      const dim = Math.min(0.55, depth * 0.17), D = (c) => mix(c, '#1c1220', dim);
      const first = k === 0 || left, last = k === 3 || right;
      R(g, D(base), px, py, 16, 16); R(g, D(mix(base, '#ffffff', 0.32)), px, py, 16, 1); R(g, D(mix(base, '#1c1220', 0.45)), px, py + 13, 16, 3); R(g, '#1c1220', px, py + 15, 16, 1);
      if (hash(id * 7.7 + y) < 0.42) {
        R(g, D('#f0dcb0'), px + (first ? 1 : 0), py + 3, 16 - (last ? 3 : 0) - (first ? 1 : 0), 10);
        for (let i = 0; i < 5; i++) R(g, D(i % 2 ? '#d8bc88' : '#c8a874'), px + (first ? 2 : 0), py + 4 + i * 2, 16 - (last ? 4 : 0) - (first ? 2 : 0), 1);
      } else {
        if (k === 0 || k === 3) { R(g, D('#fed070'), px + (k ? 9 : 4), py + 2, 1, 11); R(g, D('#e0a040'), px + (k ? 11 : 6), py + 2, 1, 11); }
        else R(g, D('#fed070'), px + (k === 1 ? 4 : 0), py + 7, 12, 1), R(g, D('#e0a040'), px + (k === 1 ? 7 : 0), py + 9, 7, 1);
      }
      if (first) R(g, '#1c1220', px, py, 1, 16);
      if (last) R(g, '#1c1220', px + 15, py, 1, 16);
      if (up) { R(g, mix(base, '#ffffff', 0.55), px + (first ? 1 : 0), py, 16 - (first ? 1 : 0) - (last ? 1 : 0), 1); R(g, mix(base, '#ffe0a0', 0.3), px + (first ? 1 : 0), py + 1, 16 - (first ? 1 : 0) - (last ? 1 : 0), 1); }
    },
    plank(g, px, py, { left, right }) {
      R(g, '#1c1220', px, py, 16, 7); R(g, '#a8683c', px, py + 1, 16, 4); R(g, '#e8a860', px, py + 1, 16, 1); R(g, '#7a4830', px, py + 4, 16, 1);
      if (left) { R(g, '#1c1220', px, py, 1, 7); R(g, '#c8903c', px + 3, py + 6, 2, 5); R(g, '#c8903c', px + 3, py + 10, 5, 1); }
      if (right) { R(g, '#1c1220', px + 15, py, 1, 7); R(g, '#c8903c', px + 11, py + 6, 2, 5); R(g, '#c8903c', px + 8, py + 10, 5, 1); }
    },
    spike(g, px, py, x) {   // sharpened pencils
      [[0, '#feae34', '#d88020'], [5, '#e43b44', '#a22633'], [10, '#3f8ac8', '#2a5a90']].forEach(([dx, c, d], i) => {
        const h = 12 + ((x + i) % 3); const t = py + 16 - h;
        R(g, '#181425', px + dx, t + 4, 6, h - 4); R(g, '#181425', px + dx + 1, t + 1, 4, 3); R(g, '#181425', px + dx + 2, t - 1, 2, 2);
        R(g, c, px + dx + 1, t + 5, 4, h - 5); R(g, d, px + dx + 3, t + 5, 2, h - 5); R(g, '#f0d0a0', px + dx + 1, t + 3, 4, 2); R(g, '#f0d0a0', px + dx + 2, t + 1, 2, 2); R(g, '#40384c', px + dx + 2, t, 2, 1);
      });
    },
    decor(g, px, py, h, x, dark, roomy) {
      if (h < 0.3) { R(g, '#7a4830', px + 4, py - 2, 8, 2); R(g, '#f4e6c8', px + 6, py - 8, 4, 6); R(g, '#d8bc88', px + 9, py - 8, 1, 6); R(g, '#181425', px + 7, py - 9, 1, 1); R(g, '#feae34', px + 7, py - 12, 2, 3); R(g, '#fff2b0', px + 7, py - 11, 1, 2); glow(g, '#ff9a3a', px + 8, py - 11, 16, 0.16); }
      else if (h < 0.5) { R(g, '#262b44', px + 4, py - 5, 7, 5); R(g, '#3a4466', px + 5, py - 6, 5, 1); R(g, '#8b9bb4', px + 5, py - 4, 1, 3); for (let i = 0; i < 9; i++) { R(g, i > 3 ? '#ffffff' : '#c0cbdc', px + 8 + i * 0.6, py - 6 - i, 1 + (i > 3 ? 2 : 0), 1); } }
      else if (h < 0.75 && roomy) { let y = py; ['#a83a44', '#3a5488', '#c07a34'].slice(0, 1 + (x % 3)).forEach((c, i) => { y -= 4; R(g, '#1c1220', px + 1 + i * 2, y, 18 - i * 3, 4); R(g, c, px + 1 + i * 2, y, 17 - i * 3, 3); R(g, '#f0dcb0', px + 14 - i, y + 1, 4, 1); R(g, mix(c, '#ffffff', 0.35), px + 1 + i * 2, y, 17 - i * 3, 1); }); }
      else if (roomy) { disc(g, '#2f5a88', px + 9, py - 11, 6); disc(g, '#4a8ac0', px + 8, py - 12, 4); R(g, '#63a85a', px + 6, py - 14, 3, 3); R(g, '#63a85a', px + 10, py - 11, 3, 2); R(g, '#c8903c', px + 8, py - 5, 2, 3); R(g, '#c8903c', px + 5, py - 2, 8, 2); R(g, '#c8903c', px + 15, py - 15, 1, 8); }
    },
  },

  mylife: {
    solid(g, px, py, { x, y, up, left, right, depth, down }) {
      const id = Math.floor(x / 9), wall = ['#c8705c', '#4f7a8c', '#d89a5a', '#7a5a90', '#5a8a70'][Math.floor(hash(id * 2.3) * 5)];
      const D = (c) => mix(c, '#2a1f48', Math.min(0.62, 0.12 + depth * 0.13));
      R(g, D(wall), px, py, 16, 16);
      for (let i = 0; i < 3; i++) { const h = hash(x * 11 + y * 5 + i); if (h < 0.5) { R(g, D(mix(wall, '#1e1838', 0.18)), px + h * 22, py + 3 + i * 5, 4, 1); } }
      if (!up && y > 9 && x % 3 === 1 && !left && !right) {          // windows, some with a light on
        const on = hash(x * 4.1 + y) < 0.55;
        R(g, '#241c40', px + 2, py + 1, 12, 12); R(g, on ? '#ffd070' : '#3f3866', px + 3, py + 2, 10, 10); if (on) { R(g, '#fff0b8', px + 3, py + 2, 10, 3); R(g, '#e89040', px + 9, py + 5, 4, 7); }
        R(g, '#241c40', px + 7, py + 2, 1, 10); R(g, D('#f0c8a0'), px + 1, py + 13, 14, 2);
      }
      if (left || Math.floor((x - 1) / 9) !== id) { R(g, '#241c40', px, py, 1, 16); R(g, D(mix(wall, '#ffd98a', 0.4)), px + 1, py, 1, 16); }
      if (right) { R(g, '#241c40', px + 15, py, 1, 16); R(g, D(mix(wall, '#1e1838', 0.4)), px + 13, py, 2, 16); }
      if (down) R(g, '#241c40', px, py + 15, 16, 1);
      if (up) {       // a warm, sun-lit parapet
        R(g, '#e8a878', px, py, 16, 6); R(g, '#ffe0a8', px, py, 16, 2); R(g, '#a8605c', px, py + 5, 16, 1); R(g, '#241c40', px, py + 6, 16, 1); R(g, D(mix(wall, '#1e1838', 0.45)), px, py + 7, 16, 3);
        if (x % 2) R(g, '#c07a60', px + 7, py + 2, 1, 3);
        if (left) R(g, '#241c40', px - 1, py, 1, 7);
        if (right) R(g, '#241c40', px + 16, py, 1, 7);
      }
    },
    plank(g, px, py, { left, right, x }) {   // striped shop awning
      R(g, '#241c40', px, py, 16, 3); R(g, '#ffe0a8', px, py + 1, 16, 1);
      for (let i = 0; i < 4; i++) { const c = (x * 4 + i) % 2 ? '#e8505c' : '#fff0dc'; R(g, '#241c40', px + i * 4, py + 3, 4, 7); R(g, c, px + i * 4, py + 3, 4, 5); R(g, mix(c, '#2a1f48', 0.3), px + i * 4, py + 7, 4, 1); R(g, c, px + i * 4 + 1, py + 8, 2, 1); }
      if (left) R(g, '#241c40', px, py, 1, 9); if (right) R(g, '#241c40', px + 15, py, 1, 9);
    },
    spike(g, px, py, x) {   // cactus in a clay pot
      R(g, '#181425', px + 1, py + 9, 14, 7); R(g, '#c8604c', px + 2, py + 10, 12, 5); R(g, '#e88a68', px + 2, py + 10, 12, 1); R(g, '#8a3f40', px + 3, py + 14, 10, 1);
      R(g, '#181425', px + 4, py - 1, 8, 11); R(g, '#4a9a58', px + 5, py, 6, 10); R(g, '#7ccf6a', px + 5, py, 2, 10); R(g, '#2f6a50', px + 9, py, 2, 10);
      for (const [a, b] of [[3, 2], [12, 3], [3, 6], [12, 7], [6, -2], [9, -2]]) R(g, '#fff0dc', px + a, py + b, 1, 1);
      if (x % 2) { R(g, '#ff8aa0', px + 7, py - 3, 3, 2); }
    },
    decor(g, px, py, h, x, dark, roomy) {
      if (h < 0.3) { R(g, '#241c40', px + 1, py - 5, 14, 5); R(g, '#8a6a5c', px + 2, py - 4, 12, 4); R(g, '#c09a78', px + 2, py - 4, 12, 1); for (let i = 0; i < 6; i++) { const t = 2 + Math.floor(hash(x + i) * 3); R(g, i % 2 ? '#5aa86a' : '#3f8a5a', px + 2 + i * 2, py - 5 - t, 2, t); } if (x % 2) for (const a of [4, 9]) R(g, '#ffe070', px + a, py - 9, 2, 2); }
      else if (h < 0.48) { R(g, '#3a2c58', px + 7, py - 18, 1, 18); for (let i = 0; i < 3; i++) R(g, '#3a2c58', px + 3 + i, py - 17 + i * 4, 9 - i * 2, 1); }
      else if (h < 0.66 && roomy) { R(g, '#3a2c58', px + 3, py - 5, 1, 5); R(g, '#3a2c58', px + 15, py - 5, 1, 5); R(g, '#241c40', px + 1, py - 18, 17, 14); R(g, '#3f5a80', px + 2, py - 17, 15, 12); R(g, '#7a9ac0', px + 2, py - 17, 15, 2); for (let i = 0; i < 3; i++) R(g, '#2c4468', px + 2, py - 13 + i * 3, 15, 1); }
      else if (h < 0.85 && roomy) { R(g, '#3a2c58', px + 8, py - 3, 2, 3); disc(g, '#d8c0cc', px + 9, py - 8, 6); disc(g, '#a88aa8', px + 11, py - 7, 4); R(g, '#241c40', px + 4, py - 12, 2, 2); }
      else { R(g, '#241c40', px + 5, py - 9, 6, 9); R(g, '#ffd070', px + 6, py - 7, 4, 5); R(g, '#fff0b8', px + 7, py - 6, 2, 3); R(g, '#8a5a5c', px + 6, py - 9, 4, 1); glow(g, '#ff9a4a', px + 8, py - 5, 13, 0.18); }
    },
  },

  programming: {
    solid(g, px, py, { x, y, up, left, right, down, depth }) {
      const D = (c) => mix(c, '#071018', Math.min(0.5, depth * 0.12));
      R(g, D('#14463f'), px, py, 16, 16);
      const h = hash(x * 3.1 + y * 7.9);         // copper traces that line up between tiles
      R(g, D('#1f6a58'), px + 4, py, 1, 16);
      if (h < 0.5) R(g, D('#1f6a58'), px, py + 9, 16, 1);
      if (h > 0.35 && h < 0.7) { R(g, D('#2f8f6e'), px + 11, py, 1, 10); R(g, D('#2f8f6e'), px + 11, py + 9, 5, 1); }
      if (h > 0.6) { R(g, D('#feae34'), px + 10, py + 8, 3, 3); R(g, D('#0a2624'), px + 11, py + 9, 1, 1); }
      if (depth > 0 && h > 0.86 && !left && !right) { R(g, '#0a1218', px + 1, py + 3, 14, 10); R(g, '#26343c', px + 1, py + 3, 14, 1); R(g, '#3a4a54', px + 3, py + 6, 6, 1); for (let i = 0; i < 4; i++) { R(g, D('#c8a050'), px + 2 + i * 4, py + 1, 2, 2); R(g, D('#c8a050'), px + 2 + i * 4, py + 13, 2, 2); } }
      if (h > 0.55 && h < 0.62) { R(g, '#2ce8f5', px + 7, py + 4, 2, 1); glow(g, '#2ce8f5', px + 8, py + 4, 7, 0.16); }
      const edge = '#071018';
      if (left) { R(g, edge, px, py, 1, 16); R(g, D('#2f8f6e'), px + 1, py, 1, 16); }
      if (right) R(g, edge, px + 15, py, 1, 16);
      if (down) R(g, edge, px, py + 15, 16, 1);
      if (up) { R(g, '#0a2624', px, py, 16, 6); R(g, '#3fd0a0', px, py, 16, 1); R(g, '#1f7a62', px, py + 1, 16, 2); for (let i = 0; i < 4; i++) { R(g, '#feae34', px + 1 + i * 4, py + 3, 2, 3); R(g, '#fee761', px + 1 + i * 4, py + 3, 1, 1); } }
    },
    plank(g, px, py, { left, right }) {     // a stick of RAM
      R(g, '#071018', px, py, 16, 10); R(g, '#1f8a62', px, py + 1, 16, 6); R(g, '#6fe8b0', px, py + 1, 16, 1);
      R(g, '#0a1218', px + 2, py + 3, 12, 3); R(g, '#3a4a54', px + 3, py + 3, 4, 1); for (let i = 0; i < 5; i++) R(g, '#feae34', px + 1 + i * 3, py + 7, 2, 2);
      if (left) R(g, '#071018', px, py, 1, 10); if (right) R(g, '#071018', px + 15, py, 1, 10);
    },
    spike(g, px, py) {       // bare pins with a charge on them
      for (let i = 0; i < 4; i++) { const h = 10 + (i % 2) * 3; R(g, '#071018', px + i * 4, py + 15 - h, 4, h + 1); R(g, '#c0cbdc', px + 1 + i * 4, py + 16 - h, 2, h); R(g, '#ffffff', px + 1 + i * 4, py + 16 - h, 1, h - 4); R(g, '#feae34', px + 1 + i * 4, py + 12, 2, 4); }
      glow(g, '#2ce8f5', px + 8, py + 4, 9, 0.12); R(g, '#a0fcff', px + 4, py + 3, 2, 1); R(g, '#a0fcff', px + 6, py + 2, 2, 1); R(g, '#a0fcff', px + 8, py + 3, 3, 1);
    },
    decor(g, px, py, h, x, dark, roomy) {
      if (h < 0.35) { R(g, '#071018', px + 4, py - 12, 8, 12); R(g, '#3a5a9a', px + 5, py - 11, 6, 11); R(g, '#6a8ad0', px + 5, py - 11, 2, 11); R(g, '#c0cbdc', px + 5, py - 11, 6, 2); R(g, '#1c2c50', px + 9, py - 9, 2, 9); }
      else if (h < 0.6) { const c = ['#63c74d', '#ff5a60', '#2ce8f5'][x % 3]; R(g, '#8b9bb4', px + 6, py - 4, 1, 4); R(g, '#8b9bb4', px + 9, py - 4, 1, 4); R(g, '#071018', px + 4, py - 11, 8, 7); R(g, c, px + 5, py - 10, 6, 6); R(g, '#ffffff', px + 6, py - 9, 1, 3); glow(g, c, px + 8, py - 7, 13, 0.2); }
      else if (h < 0.8) { R(g, '#c8a050', px + 1, py - 1, 14, 1); R(g, '#071018', px + 3, py - 5, 10, 5); R(g, '#d8b080', px + 4, py - 4, 8, 3); R(g, '#e43b44', px + 5, py - 4, 1, 3); R(g, '#3e2731', px + 7, py - 4, 1, 3); R(g, '#feae34', px + 10, py - 4, 1, 3); }
      else if (roomy) { R(g, '#071018', px + 1, py - 9, 18, 9); R(g, '#1c2a34', px + 2, py - 8, 16, 8); R(g, '#3a4a54', px + 2, py - 8, 16, 1); R(g, '#63c74d', px + 4, py - 5, 5, 1); R(g, '#63c74d', px + 4, py - 3, 8, 1); for (let i = 0; i < 4; i++) R(g, '#c8a050', px + 3 + i * 4, py - 1, 2, 1); }
    },
  },
};

// The way out of each stage: a doorway shaped like the section of the blog it stands for
export function paintDoor(theme) {
  const [c, g] = canvas(48, 60);
  const B = 60;
  if (theme === 'books') {          // an open book, standing up
    R(g, '#1c1220', 3, 8, 42, 52); R(g, '#a83a44', 4, 9, 40, 50); R(g, '#e06a68', 4, 9, 40, 1); R(g, '#f4e6c8', 7, 12, 34, 46); R(g, '#d8bc88', 23, 12, 2, 46); R(g, '#1c1220', 14, 24, 20, 36); disc(g, '#1c1220', 24, 25, 10, 26); R(g, '#ffd27a', 16, 26, 16, 34); disc(g, '#ffd27a', 24, 26, 8, 27); R(g, '#fff2b0', 19, 30, 10, 30);
    for (let i = 0; i < 3; i++) { R(g, '#b89868', 9, 16 + i * 3, 11, 1); R(g, '#b89868', 28, 16 + i * 3, 11, 1); } glow(g, '#ff9a3a', 24, 40, 24, 0.12);
  } else if (theme === 'mylife') {  // front door with a warm light on
    R(g, '#241c40', 6, 14, 36, 46); R(g, '#d89a5a', 7, 15, 34, 45); R(g, '#ffe0a8', 7, 15, 34, 2); for (let i = 0; i < 14; i++) R(g, '#8a3f50', 24 - i * 1.6 - 4, 1 + i, i * 3.2 + 8, 1); R(g, '#e8705c', 21, 1, 6, 1); R(g, '#241c40', 1, 15, 46, 1);
    R(g, '#241c40', 14, 26, 20, 34); R(g, '#ffd070', 16, 28, 16, 32); R(g, '#fff0b8', 19, 32, 10, 28); R(g, '#8a3f50', 28, 28, 4, 32); R(g, '#ffd070', 29, 44, 1, 2); R(g, '#ffe070', 9, 24, 3, 4); glow(g, '#ff9a4a', 24, 42, 24, 0.12);
  } else if (theme === 'programming') {   // a terminal you can walk into
    R(g, '#071018', 2, 6, 44, 48); R(g, '#c0cbdc', 3, 7, 42, 46); R(g, '#ffffff', 3, 7, 42, 1); R(g, '#8b9bb4', 3, 50, 42, 3); R(g, '#071018', 7, 11, 34, 36); R(g, '#0c2a2c', 8, 12, 32, 34); R(g, '#63e08a', 11, 16, 3, 1); R(g, '#63e08a', 14, 17, 2, 1); R(g, '#63e08a', 11, 18, 3, 1); R(g, '#63e08a', 18, 18, 6, 1); R(g, '#2f8f6e', 11, 23, 18, 1); R(g, '#2f8f6e', 11, 27, 13, 1); R(g, '#2f8f6e', 11, 31, 21, 1); R(g, '#63e08a', 11, 36, 5, 5); R(g, '#8b9bb4', 14, 54, 20, 3); R(g, '#5a6988', 8, 57, 32, 3); glow(g, '#2ce8a0', 24, 30, 26, 0.12);
  } else {                          // an arcade cabinet
    R(g, '#181425', 6, 2, 36, 58); R(g, '#124e89', 7, 3, 34, 57); R(g, '#0099db', 7, 3, 3, 57); R(g, '#e43b44', 9, 5, 30, 8); R(g, '#fee761', 13, 7, 4, 4); R(g, '#ffffff', 19, 8, 16, 2); R(g, '#181425', 10, 15, 28, 22); R(g, '#1a2c5a', 12, 17, 24, 18); R(g, '#63c74d', 12, 31, 24, 4); R(g, '#e43b44', 16, 26, 4, 5); R(g, '#fee761', 26, 23, 3, 3); R(g, '#262b44', 8, 39, 32, 6); R(g, '#e43b44', 13, 37, 3, 3); R(g, '#181425', 14, 40, 1, 2); R(g, '#fee761', 24, 40, 3, 2); R(g, '#63c74d', 30, 40, 3, 2); R(g, '#181425', 18, 50, 12, 7); R(g, '#feae34', 20, 52, 2, 3); glow(g, '#6ab8ff', 24, 26, 22, 0.1);
  }
  return c;
}
export const DOOR_FOOT = 60;
