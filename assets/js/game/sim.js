// The game's rules, with no drawing and no DOM, so levels can be checked by a bot
// (scripts/check-levels.mjs). One step is always 1/120 s, which makes every run repeatable:
// the title-screen demo is just a list of recorded key presses.

export const TILE = 16;
export const ROWS = 12;
export const DT = 1 / 120;
export const HW = 10;           // hero hit box
export const HH = 18;
export const HOME = 72;         // where the hero sits on screen when nothing is in the way

const RISE = 900;               // gravity going up
const FALL = 1250;              // and coming down: a little heavier, so landings feel solid
const MAX_FALL = 330;
const JUMP = -305;
const JUMP_CUT = -110;          // let go early for a short hop
const JUMP_2 = -268;
const SPRING = -445;
const BOUNCE = -235;
const BOUNCE_HELD = -330;
const SLAM = 430;
const COYOTE = 0.09;            // you can still jump just after running off an edge
const BUFFER = 0.13;            // and a press just before landing still counts

const code = (c) => c.charCodeAt(0);
const C = {
  empty: code('.'), solid: code('#'), oneway: code('='), crate: code('B'), prize: code('?'),
  spike: code('^'), coin: code('o'), gem: code('G'), spring: code('S'), check: code('C'), finish: code('F'),
};
export const CELL = C;

// Build a level from a list of chunk drawings (levels.js)
export function buildLevel(stage, chunks) {
  const names = stage.chunks.trim().split(/\s+/);
  const parts = names.map((n) => {
    const gem = n.endsWith('*');
    const src = chunks[gem ? n.slice(0, -1) : n];
    if (!src) throw new Error('Unknown chunk ' + n);
    const lines = src.split('\n').filter((l) => l.trim());
    const w = Math.max(...lines.map((l) => l.length));
    const rows = [];
    for (let i = 0; i < ROWS - lines.length; i++) rows.push('.'.repeat(w));
    for (const l of lines) rows.push(l.padEnd(w, '.'));
    // Only starred chunks carry a gem; elsewhere it's an ordinary coin
    return { w, rows: gem ? rows : rows.map((r) => r.replace(/G/g, 'o')) };
  });
  const w = parts.reduce((s, p) => s + p.w, 0);
  const grid = new Uint8Array(w * ROWS).fill(C.empty);
  const lv = { ...stage, w, grid, walkers: [], flyers: [], lifts: [], falls: [], starts: [], gems: [], coins: 0, checkX: 0, finishX: 0 };
  let ox = 0;
  for (const p of parts) {
    lv.starts.push(ox);
    p.rows.forEach((row, y) => {
      for (let x = 0; x < p.w; x++) {
        const ch = row[x], gx = ox + x, i = y * w + gx;
        if (ch === 'w') lv.walkers.push({ x: gx * TILE, y: y * TILE });
        else if (ch === 'f') lv.flyers.push({ x: gx * TILE, y: y * TILE, p: gx * 0.7 });
        else if (ch === 'M' || ch === '~') {
          if (row[x - 1] === ch) continue;
          let n = 1;
          while (row[x + n] === ch) n++;
          (ch === 'M' ? lv.lifts : lv.falls).push({ x: gx * TILE, y: y * TILE, w: n * TILE, p: gx * 0.5 });
        } else {
          grid[i] = ch.charCodeAt(0);
          if (ch === 'o') lv.coins++;
          if (ch === 'G') lv.gems.push(i);
          if (ch === 'C') lv.checkX = gx;
          if (ch === 'F') lv.finishX = gx;
        }
      }
    });
    ox += p.w;
  }
  // Walkers pace their own bit of ground: up to three tiles either way, stopping at walls and edges
  const solid = (x, y) => x >= 0 && x < w && y < ROWS && [C.solid, C.crate, C.prize].includes(grid[y * w + x]);
  for (const e of lv.walkers) {
    const cx = e.x / TILE, cy = e.y / TILE;
    const free = (x) => !solid(x, cy) && (solid(x, cy + 1) || grid[(cy + 1) * w + x] === C.oneway) && grid[cy * w + x] !== C.spike;
    let a = cx, b = cx;
    while (b - cx < 3 && free(b + 1)) b++;
    while (cx - a < 3 && free(a - 1)) a--;
    e.a = a * TILE; e.b = b * TILE;
  }
  return lv;
}

export function newRun(lv, { hearts = 3, magnet = false, from = 0 } = {}) {
  const s = {
    t: 0, cam: 0, x: 0, y: 0, vy: 0, ground: true, jumps: 1, held: false, slam: false, wall: false, ride: -1, rideFall: -1,
    lastGround: 0, buffered: -9, safe: 0, blink: 0, wait: 0, hearts, maxHearts: hearts, coins: 0, gems: 0, magnet,
    checked: false, state: 'run',
    flags: new Uint8Array(lv.grid.length),        // coins taken, crates broken, prizes used
    deadW: new Uint8Array(lv.walkers.length), deadF: new Uint8Array(lv.flyers.length),
    fallT: new Float32Array(lv.falls.length).fill(-1),
    ev: [],
  };
  place(lv, s, from);
  return s;
}

export function cloneRun(s) {
  return { ...s, flags: s.flags.slice(), deadW: s.deadW.slice(), deadF: s.deadF.slice(), fallT: s.fallT.slice(), ev: [] };
}

function place(lv, s, col) {
  let row = ROWS - 1;
  while (row > 0 && lv.grid[(row - 1) * lv.w + col + 1] === C.solid) row--;
  s.safe = col;
  s.x = col * TILE + 8;
  s.y = row * TILE - HH;
  s.vy = 0; s.ground = true; s.jumps = 1; s.slam = false; s.ride = -1; s.rideFall = -1; s.wall = false;
  s.cam = s.x - HOME;
  s.lastGround = s.t;
}

export const walkerX = (e, t) => {
  const span = e.b - e.a;
  if (!span) return e.x;
  const d = (((e.x - e.a) + t * 22) % (span * 2) + span * 2) % (span * 2);
  return e.a + (d < span ? d : span * 2 - d);
};
export const walkerDir = (e, t) => {
  const span = e.b - e.a;
  return span && (((e.x - e.a) + t * 22) % (span * 2)) >= span ? -1 : 1;
};
export const flyerY = (e, t) => e.y + Math.sin(t * 2.4 + e.p) * 11;
export const liftY = (e, t) => e.y + Math.sin(t * 1.5 + e.p) * 22;
export const fallY = (e, t0, t) => (t0 < 0 || t - t0 < 0.32 ? e.y : e.y + 0.5 * 700 * (t - t0 - 0.32) ** 2);

export function step(lv, s, input) {
  const { grid, w } = lv;
  const at = (cx, cy) => (cx < 0 || cx >= w || cy < 0 || cy >= ROWS ? C.empty : s.flags[cy * w + cx] ? C.empty : grid[cy * w + cx]);
  const isSolid = (c) => c === C.solid || c === C.crate || c === C.prize;
  const say = (k, x, y, n) => s.ev.push({ k, x, y, n });

  s.t += DT;
  if (s.state === 'done') { s.x += lv.speed * 0.6 * DT; return; }
  if (s.state !== 'run') return;
  if (s.wait > 0) {                       // short beat after falling in a pit
    s.wait -= DT;
    if (s.wait <= 0) {
      if (s.hearts <= 0) { s.state = 'over'; say('over', s.x, s.y); return; }
      place(lv, s, s.safe);
      s.fallT.fill(-1);
      s.blink = 1.6;
      say('respawn', s.x, s.y);
    }
    return;
  }
  if (s.blink > 0) s.blink -= DT;

  // ---- Jump and slam ----
  const pressed = input.jump && !s.held;
  const released = !input.jump && s.held;
  s.held = input.jump;
  if (pressed) s.buffered = s.t;
  if (released && s.vy < JUMP_CUT && !s.boosted) s.vy = JUMP_CUT;
  if (s.t - s.buffered < BUFFER) {
    if (s.ground || s.t - s.lastGround < COYOTE || s.wall) {
      s.vy = JUMP; s.ground = false; s.ride = -1; s.rideFall = -1; s.slam = false; s.boosted = false;
      s.lastGround = -9; s.buffered = -9; s.jumps = 1;
      if (!s.held) s.vy = JUMP * 0.72;
      say('jump', s.x + HW / 2, s.y + HH);
    } else if (s.jumps > 0 && pressed) {
      s.vy = JUMP_2; s.jumps = 0; s.slam = false; s.boosted = false; s.buffered = -9;
      say('jump2', s.x + HW / 2, s.y + HH);
    }
  }
  if (input.slam && !s.ground && !s.slam) { s.slam = true; s.boosted = false; s.vy = SLAM; say('slam', s.x + HW / 2, s.y); }

  // ---- Sideways: the hero runs by itself; a wall holds it up and the camera slows to wait ----
  const lag = s.cam + HOME - s.x;
  const vx = lv.speed * (lag > 1 ? 1.3 : 1);
  let nx = Math.min(s.x + vx * DT, Math.max(s.x, s.cam + HOME + lv.speed * DT));
  s.wall = false;
  const front = Math.floor((nx + HW) / TILE);
  const y0 = Math.floor((s.y + 1) / TILE), y1 = Math.floor((s.y + HH - 0.01) / TILE);
  for (let cy = y0; cy <= y1; cy++) {
    if (!isSolid(at(front, cy)) || isSolid(at(Math.floor((s.x + HW - 0.01) / TILE), cy))) continue;
    // Feet just short of a ledge: step up instead of stopping dead
    if (s.y + HH - cy * TILE <= 6 && s.vy >= 0 && !isSolid(at(front, cy - 1))) { s.y = cy * TILE - HH; continue; }
    nx = front * TILE - HW - 0.01;
    s.wall = true;
    break;
  }
  s.x = nx;
  s.cam += lv.speed * (lag > 6 ? 0.5 : 1) * DT;
  if (s.cam + HOME > s.x + 200) s.cam = s.x + 200 - HOME;

  // ---- Up and down ----
  let px = null;                          // platform under the feet this step
  if (s.ride >= 0) { const l = lv.lifts[s.ride]; if (s.x + HW > l.x && s.x < l.x + l.w) px = liftY(l, s.t); else s.ride = -1; }
  if (s.rideFall >= 0) { const l = lv.falls[s.rideFall]; if (s.x + HW > l.x && s.x < l.x + l.w && s.t - s.fallT[s.rideFall] < 0.6) px = fallY(l, s.fallT[s.rideFall], s.t); else s.rideFall = -1; }
  const was = s.ground;
  if (px !== null) {
    s.y = px - HH; s.vy = 0; s.ground = true;
  } else {
    if (!s.slam) s.vy = Math.min(MAX_FALL, s.vy + (s.vy < 0 ? RISE : FALL) * DT);
    if (s.wall && s.vy > 60 && !s.slam) s.vy = 60;              // slide down walls
    const oldFeet = s.y + HH;
    let ny = s.y + s.vy * DT;
    s.ground = false;
    const c0 = Math.floor((s.x + 1) / TILE), c1 = Math.floor((s.x + HW - 1) / TILE);
    if (s.vy >= 0) {
      const cy = Math.floor((ny + HH) / TILE);
      for (let cx = c0; cx <= c1; cx++) {
        const c = at(cx, cy), top = cy * TILE;
        if (c === C.spring && oldFeet <= top + 10 && ny + HH >= top + 8) {
          s.vy = SPRING; s.ground = false; s.jumps = 1; s.slam = false; s.boosted = true; s.lastGround = -9;
          say('spring', cx * TILE + 8, top + 8);
          ny = top + 8 - HH;
          break;
        }
        if (s.slam && c === C.crate) { smash(cx, cy); s.vy = SLAM * 0.8; continue; }
        if (isSolid(c) || (c === C.oneway && oldFeet <= top + 0.5)) {
          if (oldFeet > top + 7) continue;
          ny = top - HH;
          land(cx, cy, c);
          break;
        }
      }
      if (!s.ground && s.vy >= 0) {
        lv.lifts.forEach((l, i) => {
          const y = liftY(l, s.t);
          if (!s.ground && s.x + HW > l.x && s.x < l.x + l.w && oldFeet <= y + 5 && ny + HH >= y) { s.ride = i; ny = y - HH; land(0, 0, 0); }
        });
        lv.falls.forEach((l, i) => {
          const y = fallY(l, s.fallT[i], s.t);
          if (!s.ground && y < l.y + 60 && s.x + HW > l.x && s.x < l.x + l.w && oldFeet <= y + 5 && ny + HH >= y) {
            s.rideFall = i; ny = y - HH; land(0, 0, 0);
            if (s.fallT[i] < 0) { s.fallT[i] = s.t; say('crumble', l.x + l.w / 2, l.y); }
          }
        });
      }
    } else {
      const cy = Math.floor(ny / TILE);
      for (let cx = c0; cx <= c1; cx++) {
        const c = at(cx, cy);
        if (!isSolid(c)) continue;
        ny = (cy + 1) * TILE; s.vy = 20;
        if (c === C.crate) smash(cx, cy);
        if (c === C.prize) prize(cx, cy);
        break;
      }
    }
    s.y = ny;
  }
  if (s.ground) {
    s.lastGround = s.t; s.jumps = 1; s.boosted = false;
    if (!was) s.slam = false;
  }

  function land(cx, cy, c) {
    if (!was) say(s.slam ? 'thud' : 'land', s.x + HW / 2, s.y + HH);
    if (s.slam && c === C.prize) prize(cx, cy);
    s.vy = 0; s.ground = true;
  }
  function smash(cx, cy) {
    s.flags[cy * w + cx] = 1; s.coins += 2;
    say('smash', cx * TILE + 8, cy * TILE + 8, 2);
  }
  function prize(cx, cy) {
    s.flags[cy * w + cx] = 2;             // turns into a plain block (drawn as used)
    const heart = s.hearts < s.maxHearts;
    if (heart) s.hearts++; else s.coins += 5;
    say(heart ? 'heart' : 'prize', cx * TILE + 8, cy * TILE, 5);
  }

  // ---- Things to touch ----
  const gx0 = Math.floor((s.x - 2) / TILE), gx1 = Math.floor((s.x + HW + 2) / TILE);
  const gy0 = Math.floor((s.y - 2) / TILE), gy1 = Math.floor((s.y + HH + 1) / TILE);
  const reach = s.magnet ? 2 : 0;
  for (let cy = gy0 - reach; cy <= gy1 + reach; cy++) {
    for (let cx = gx0; cx <= gx1 + reach; cx++) {
      const c = at(cx, cy);
      if (c === C.coin) { s.flags[cy * w + cx] = 1; s.coins++; say('coin', cx * TILE + 8, cy * TILE + 8, 1); }
      const near = cy >= gy0 && cy <= gy1 && cx <= gx1;
      if (c === C.gem && near) { s.flags[cy * w + cx] = 1; s.gems |= 1 << lv.gems.indexOf(cy * w + cx); say('gem', cx * TILE + 8, cy * TILE + 8); }
      if (c === C.spike && s.x + HW > cx * TILE + 4 && s.x < cx * TILE + 12 && s.y + HH > cy * TILE + 7 && s.y < cy * TILE + 16) hurt();
    }
  }
  const col = Math.floor(s.x / TILE);
  if (!s.checked && lv.checkX && col >= lv.checkX) { s.checked = true; say('check', lv.checkX * TILE + 8, s.y); }
  for (let i = lv.starts.length - 1; i >= 0; i--) if (lv.starts[i] <= col) { if (s.ground) s.safe = Math.max(s.safe, lv.starts[i]); break; }

  const stomp = (ex, ey, ew, eh, kill) => {
    if (s.x + HW <= ex || s.x >= ex + ew || s.y + HH <= ey || s.y >= ey + eh) return;
    if (s.slam || (s.vy > 0 && s.y + HH < ey + eh * 0.7)) {
      kill(); s.coins += 1; s.jumps = 1;
      s.vy = s.held ? BOUNCE_HELD : BOUNCE; s.slam = false; s.ground = false; s.boosted = true;
      say('stomp', ex + ew / 2, ey + eh / 2, 1);
    } else hurt();
  };
  lv.walkers.forEach((e, i) => { if (!s.deadW[i] && Math.abs(e.x - s.x) < 90) stomp(walkerX(e, s.t) + 2, e.y + 4, 12, 12, () => { s.deadW[i] = 1; }); });
  lv.flyers.forEach((e, i) => { if (!s.deadF[i] && Math.abs(e.x - s.x) < 40) stomp(e.x + 1, flyerY(e, s.t) + 2, 14, 11, () => { s.deadF[i] = 1; }); });

  function hurt() {
    if (s.blink > 0 || s.wait > 0) return;
    s.hearts--; s.blink = 1.5;
    say('hurt', s.x + HW / 2, s.y + HH / 2);
    if (s.hearts <= 0) { s.state = 'over'; say('over', s.x, s.y); }
  }

  if (s.y > ROWS * TILE + 12 || s.x < s.cam - HW) {
    s.hearts--; s.wait = 0.55; s.cam = Math.max(s.cam, s.x - HOME);
    say('pit', s.x + HW / 2, ROWS * TILE);
  }
  if (lv.finishX && s.x > lv.finishX * TILE + 4) { s.state = 'done'; say('done', s.x, s.y); }
}
