// The game on the home page (and the 404 page): draws the simulation from sim.js, reads input,
// and runs the title, pause and results screens. While the demo plays it's just a banner;
// pressing Play fills the window.
import { buildLevel, newRun, step, DT, TILE, ROWS, CELL, HOME, HH, HW, walkerX, walkerDir, flyerY, liftY, fallY } from './sim.js';
import { CHUNKS, WORLDS, STAGES } from './levels.js';
import { DEMO } from './demo.js';
import { HERO, SKINS, TRAILS, CRITTERS, COIN, GEM, HEART, HEART_OFF, CRATE, PRIZE, PRIZE_USED, SPRING, FLAG, INK, heroInk, toCanvas } from './sprites.js';
import { THEMES, LOOP, HORIZON, sky, paintLevel, paintDoor, glow, canvas as offscreen } from './scenery.js';
import { liveWeather, holidayFor } from './weather.js';
import { sfx, music, sound } from './audio.js';
import { get, set, addCoins, owns, equipped } from '../lib/store.js';

const box = document.querySelector('.cabinet');
const cv = box?.querySelector('canvas');
const ctx = cv?.getContext('2d');

if (ctx) {
  const root = document.documentElement;
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = (s) => box.querySelector(s);
  const ui = { title: $('.g-title'), hud: $('.g-hud'), hearts: $('.g-hearts'), gems: $('.g-gems'), coins: $('.g-coins b'), bar: $('.g-bar i'), stage: $('.g-stage'), tip: $('.g-tip'), panel: $('.g-panel'), stages: $('.g-stages'), sky: $('.g-weather') };
  const rand = (a, b) => a + Math.random() * (b - a);

  // ---------- Sprites, painted once ----------
  const art = { coin: COIN.map((r) => toCanvas(r)), gem: toCanvas(GEM), crate: toCanvas(CRATE), prize: toCanvas(PRIZE), used: toCanvas(PRIZE_USED), spring: toCanvas(SPRING), flag: toCanvas(FLAG), flagUp: toCanvas(FLAG, { ...INK, r: '#63c74d', R: '#3e8948' }) };
  const critters = Object.fromEntries(Object.entries(CRITTERS).map(([k, v]) => [k, { walker: v.walker.map((r) => toCanvas(r)), flyer: v.flyer.map((r) => toCanvas(r)) }]));
  let hero = {};
  function dress(id) { const ink = heroInk(id); hero = Object.fromEntries(Object.entries(HERO).map(([k, v]) => [k, Array.isArray(v[0]) ? v.map((f) => toCanvas(f, ink)) : toCanvas(v, ink)])); }

  // ---------- State ----------
  let mode = 'title';            // title | play | pause | over | done
  let stageNo = DEMO.stage, lv, run, theme, scene, slices, door, back;
  let S = 3, VW = 320, VH = 180, offY = 0;
  let acc = 0, last = 0, raf = 0, clock = 0, onScreen = true;
  let input = { jump: false, slam: false };
  let prev = { x: 0, y: 0, cam: 0 };
  let bits = [], pops = [], weather = [], motes = [], fireworks = [];
  let shake = 0, freeze = 0, squash = 0, coinRun = 0, coinAt = 0, stride = 0, nextBlink = 2;
  let iris = null, trail = [], wx = null, demo = null, retryFrom = 0, retry = null;
  const holiday = holidayFor(new Date());
  const dark = () => root.dataset.theme === 'dark';

  const progress = () => get('stages', {});
  const cleared = (i) => !!progress()[STAGES[i].no];
  const open = (i) => i === 0 || cleared(i - 1) || cleared(i);
  const count = (b) => (b & 1) + (b >> 1 & 1) + (b >> 2 & 1);

  // ---------- Loading a stage ----------
  function load(i) {
    stageNo = i; lv = buildLevel(STAGES[i], CHUNKS);
    theme = WORLDS[lv.world].id;
    paint();
    door = paintDoor(theme);
  }
  function paint() {
    scene = THEMES[theme].layers(dark());
    slices = paintLevel(lv, theme, dark());
    back = sky(VW, VH, THEMES[theme].sky(dark()), 144 + offY + 6);
    motes = Array.from({ length: calm ? 0 : Math.round(VW / 22) }, () => ({ x: rand(0, VW), y: rand(10, VH - 40), p: rand(0, 6.3), c: THEMES[theme].motes(dark())[Math.random() < 0.6 ? 0 : THEMES[theme].motes(dark()).length - 1] }));
    weather = [];
  }
  function begin(from = 0) {
    const play = mode !== 'title';
    run = newRun(lv, { hearts: play && owns('power:shield') ? 4 : 3, magnet: play && owns('power:magnet'), from });
    bits = []; pops = []; trail = []; acc = 0; coinRun = 0; shake = 0; freeze = 0;
    prev = { x: run.x, y: run.y, cam: run.cam };
    input = { jump: false, slam: false };
  }

  // The view: whole screen pixels per art pixel, with enough world visible to react in time
  function resize() {
    const r = cv.getBoundingClientRect(), d = Math.min(3, window.devicePixelRatio || 1);
    const pw = Math.max(1, Math.round(r.width * d)), ph = Math.max(1, Math.round(r.height * d));
    S = Math.max(1, Math.min(Math.floor(ph / 172), Math.floor(pw / (pw > ph ? 300 : 212))));
    const w = Math.ceil(pw / S), h = Math.ceil(ph / S);
    if (cv.width === pw && cv.height === ph && w === VW && h === VH && back) return;
    cv.width = pw; cv.height = ph; VW = w; VH = h;
    offY = VH - ROWS * TILE - Math.min(76, Math.max(0, Math.round((VH - 200) * 0.3)));   // the ground is painted 80px deep
    ctx.imageSmoothingEnabled = false;
    if (lv) paint();
  }

  // ---------- Effects ----------
  const spray = (x, y, n, cols, o = {}) => { for (let i = 0; i < n; i++) bits.push({ x, y, vx: rand(-60, 60) * (o.s || 1) + (o.vx || 0), vy: rand(-90, 10) * (o.s || 1), g: o.g ?? 260, t: rand(0.25, 0.6) * (o.t || 1), c: cols[Math.floor(Math.random() * cols.length)], z: Math.random() < 0.4 ? 2 : 1 }); };
  const DUST = { gamedev: ['#e3f7ec', '#b0ea62'], books: ['#f0dcb0', '#c8a874'], mylife: ['#ffe0a8', '#e8a878'], programming: ['#3fd0a0', '#feae34'] };
  function pop(x, y, text, c = '#fee761') { pops.push({ x, y, text, c, t: 0.7 }); }

  function react(e) {
    const loud = mode === 'play';
    const s = (n, a) => loud && sfx(n, a);
    const dust = DUST[theme];
    switch (e.k) {
      case 'jump': s('jump'); spray(e.x, e.y, 5, dust, { s: 0.5 }); break;
      case 'jump2': s('jump2'); for (let i = 0; i < 8; i++) bits.push({ x: e.x + Math.cos(i * 0.785) * 5, y: e.y, vx: Math.cos(i * 0.785) * 55, vy: 18, g: 0, t: 0.25, c: '#ffffff', z: 1 }); break;
      case 'slam': s('slam'); break;
      case 'land': s('land'); spray(e.x, e.y, 4, dust, { s: 0.45 }); squash = 0.09; break;
      case 'thud': s('thud'); spray(e.x, e.y, 14, dust, { s: 1.1 }); squash = 0.14; shake = Math.max(shake, 0.18); break;
      case 'coin': {
        coinRun = clock - coinAt < 0.5 ? coinRun + 1 : 0; coinAt = clock;
        s('coin', coinRun); spray(e.x, e.y, 4, ['#fee761', '#ffffff'], { s: 0.7, t: 0.7 }); break;
      }
      case 'gem': s('gem'); spray(e.x, e.y, 22, ['#2ce8f5', '#ffffff', '#0099db'], { s: 1.4 }); freeze = 0.05; pop(e.x, e.y - 6, 'GEM', '#2ce8f5'); break;
      case 'smash': s('smash'); spray(e.x, e.y, 14, ['#c28569', '#733e39', '#ead4aa'], { s: 1.5 }); shake = Math.max(shake, 0.12); pop(e.x, e.y, '+2'); break;
      case 'prize': s('prize'); spray(e.x, e.y - 4, 10, ['#fee761', '#feae34'], { s: 1.2 }); pop(e.x, e.y - 8, '+5'); break;
      case 'heart': s('heart'); spray(e.x, e.y - 4, 10, ['#e43b44', '#f6757a']); pop(e.x, e.y - 8, '+1', '#f6757a'); break;
      case 'stomp': s('stomp'); spray(e.x, e.y, 12, ['#ffffff', '#fee761', dust[0]], { s: 1.3 }); freeze = 0.045; break;
      case 'spring': s('spring'); spray(e.x, e.y, 8, ['#ffffff', '#f6757a']); break;
      case 'crumble': s('crumble'); spray(e.x, e.y + 4, 8, dust, { s: 0.6 }); break;
      case 'hurt': s('hurt'); spray(e.x, e.y, 14, ['#e43b44', '#ffffff'], { s: 1.3 }); shake = 0.3; freeze = 0.09; if (loud) navigator.vibrate?.(40); break;
      case 'pit': s('pit'); spray(e.x, e.y, 14, ['#ffffff', dust[0]], { s: 1.5 }); shake = 0.25; if (loud) navigator.vibrate?.(40); break;
      case 'check': s('check'); spray(e.x, 120, 20, ['#63c74d', '#fee761', '#ffffff'], { s: 1.3 }); pop(e.x, 100, 'CHECKPOINT', '#9be04f'); retryFrom = lv.checkX; break;
      case 'over': if (loud) lose(); else restartDemo(); break;
      case 'done': if (loud) win(); else restartDemo(); break;
    }
  }

  // ---------- Update ----------
  function tick(dt) {
    clock += dt;
    if (shake > 0) shake -= dt;
    if (squash > 0) squash -= dt;
    if (iris) { iris.t += dt; if (iris.t >= iris.d) { const f = iris.then; iris = null; f?.(); } }
    if (freeze > 0) { freeze -= dt; return; }
    const moving = mode === 'title' || mode === 'play' || (mode === 'done' && run.x < lv.finishX * TILE + 10);
    if (moving && !(iris && iris.out)) {
      acc = Math.min(0.1, acc + dt);
      while (acc >= DT) {
        acc -= DT;
        prev = { x: run.x, y: run.y, cam: run.cam };
        if (mode === 'title') replay();
        step(lv, run, input);
        input.slam = false;
        if (run.ev.length) { const ev = run.ev; run.ev = []; ev.forEach(react); }
        if (freeze > 0) break;
      }
    }
    stride += dt * lv.speed / 11;
    const push = (list, f) => { for (let i = list.length - 1; i >= 0; i--) if (!f(list[i])) list.splice(i, 1); };
    push(bits, (p) => { p.t -= dt; p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; return p.t > 0; });
    push(pops, (p) => { p.t -= dt; p.y -= 26 * dt; return p.t > 0; });
    push(trail, (p) => (p.t -= dt) > 0);
    const tr = TRAILS[equipped('trail', 'none')];
    if (mode === 'play' && tr?.colors.length && run.state === 'run' && run.wait <= 0) {
      if (tr === TRAILS.rainbow) tr.colors.forEach((c, i) => trail.push({ x: run.x + 1, y: run.y + 3 + i * 2, t: 0.35, c, w: 3, h: 2 }));
      else if (Math.random() < 0.7) trail.push({ x: run.x + rand(-2, 4), y: run.y + rand(2, HH), t: rand(0.25, 0.55), c: tr.colors[Math.floor(Math.random() * tr.colors.length)], w: 1 + (Math.random() < 0.4), h: 1 });
    }
    ambient(dt);
  }

  const outside = () => theme === 'gamedev' || theme === 'mylife';
  function ambient(dt) {
    if (calm || !outside()) return;
    const drift = mode === 'pause' || mode === 'over' ? 0 : lv.speed * 0.6;
    let kind = wx?.kind, k = wx?.intensity || 0;
    if (holiday === 'christmas' && kind !== 'rain' && kind !== 'storm') { kind = 'snow'; k = Math.max(0.3, kind === 'snow' ? k : 0.3); }
    const rate = kind === 'rain' ? VW * 0.9 * k : kind === 'storm' ? VW * 1.2 : kind === 'snow' ? VW * 0.16 * k : 0;
    for (let n = rate * dt; n > 0; n--) if (Math.random() < n) weather.push(kind === 'snow' ? { s: 1, x: rand(0, VW * 1.5), y: -2, vx: -8, vy: rand(18, 36), p: rand(0, 6) } : { x: rand(0, VW * 1.4), y: -6, vx: -60, vy: rand(330, 420) });
    weather = weather.filter((d) => { d.x += (d.vx - drift * (d.s ? 0.6 : 0.3) + (d.s ? Math.sin(clock * 2 + d.p) * 10 : 0)) * dt; d.y += d.vy * dt; return d.y < 146 + offY && d.x > -10; });
    if ((holiday === 'newyear' || holiday === 'diwali') && Math.random() < dt * 0.9) {
      const x = rand(0, VW), y = rand(14, 90), c = ['#fee761', '#f6757a', '#2ce8f5', '#63c74d', '#ffffff'][Math.floor(Math.random() * 5)];
      for (let i = 0; i < 34; i++) { const a = (i / 34) * 6.283, v = rand(30, 52); fireworks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: rand(0.7, 1.2), c }); }
    }
    fireworks = fireworks.filter((f) => { f.t -= dt; f.vy += 26 * dt; f.vx *= 0.985; f.x += f.vx * dt; f.y += f.vy * dt; return f.t > 0; });
  }

  // ---------- Draw ----------
  const q = (v) => Math.round(v * S) / S;       // land on real screen pixels: smooth but crisp
  const put = (img, x, y) => ctx.drawImage(img, q(x), q(y));
  const flip = (img, x, y) => { ctx.save(); ctx.translate(q(x) + img.width, q(y)); ctx.scale(-1, 1); ctx.drawImage(img, 0, 0); ctx.restore(); };

  function draw() {
    const a = acc / DT, lerp = (p, n) => p + (n - p) * a;
    const cam = Math.max(0, lerp(prev.cam, run.cam) - lead()), hx = lerp(prev.x, run.x), hy = Math.abs(prev.y - run.y) > 40 ? run.y : lerp(prev.y, run.y);
    ctx.setTransform(S, 0, 0, S, 0, 0);
    ctx.drawImage(back, 0, 0);

    for (const f of fireworks) { ctx.globalAlpha = Math.min(1, f.t * 2); ctx.fillStyle = f.c; ctx.fillRect(q(f.x), q(f.y), 1, 1); }
    ctx.globalAlpha = 1;
    for (const l of scene) {
      const x = -(((cam + clock * (l.f < 0.06 ? 14 : 0)) * l.f) % LOOP);
      for (let k = x; k < VW; k += LOOP) if (k + LOOP > 0) put(l.img, k, offY + 144 - HORIZON + 4);
    }
    for (const m of motes) {
      const x = (((m.x - cam * 0.35) % VW) + VW) % VW, y = m.y + Math.sin(clock * 0.8 + m.p) * 7;
      ctx.globalAlpha = 0.25 + 0.5 * Math.max(0, Math.sin(clock * 1.6 + m.p)); ctx.fillStyle = m.c; ctx.fillRect(q(x), q(y), 1, 1);
    }
    ctx.globalAlpha = 1;

    const sx = shake > 0 && !calm ? rand(-2, 2) * Math.min(1, shake * 5) : 0, sy = shake > 0 && !calm ? rand(-2, 2) * Math.min(1, shake * 5) : 0;
    ctx.translate(q(sx), q(sy));
    ctx.translate(-q(cam), offY);

    if (lv.finishX) put(door, lv.finishX * TILE - 12, 144 - door.height);
    for (const s of slices) if (s.x < cam + VW && s.x + s.c.width > cam) ctx.drawImage(s.c, s.x, 0);
    things(cam);

    for (const p of trail) { ctx.globalAlpha = Math.min(1, p.t * 3); ctx.fillStyle = p.c; ctx.fillRect(q(p.x), q(p.y), p.w, p.h); }
    ctx.globalAlpha = 1;
    drawHero(hx, hy);
    for (const p of bits) { ctx.fillStyle = p.c; ctx.fillRect(q(p.x), q(p.y), p.z, p.z); }
    ctx.textAlign = 'center'; ctx.font = '10px "Jersey 10"';
    for (const p of pops) { ctx.fillStyle = '#181425'; ctx.fillText(p.text, q(p.x) + 1, q(p.y) + 1); ctx.fillStyle = p.c; ctx.fillText(p.text, q(p.x), q(p.y)); }

    ctx.setTransform(S, 0, 0, S, 0, 0);
    for (const d of weather) { if (d.s) { ctx.fillStyle = '#ffffff'; ctx.fillRect(q(d.x), q(d.y), d.p > 4 ? 2 : 1, d.p > 4 ? 2 : 1); } else { ctx.globalAlpha = 0.45; ctx.fillStyle = '#d8ecff'; ctx.fillRect(q(d.x), q(d.y), 1, 6); ctx.globalAlpha = 1; } }
    if (outside() && (wx?.kind === 'fog' || wx?.kind === 'storm' || wx?.kind === 'rain')) { ctx.globalAlpha = wx.kind === 'fog' ? 0.22 : 0.14; ctx.fillStyle = wx.kind === 'fog' ? '#c0cbdc' : '#1a2354'; ctx.fillRect(0, 0, VW, VH); ctx.globalAlpha = 1; }
    if (iris) drawIris(hx - cam + HW / 2, hy + offY + HH / 2);
  }

  const near = (x, cam) => x > cam - 40 && x < cam + VW + 24;
  function things(cam) {
    const { grid, w } = lv;
    for (let y = 0; y < ROWS; y++) for (let x = Math.max(0, Math.floor(cam / TILE) - 1); x < Math.min(w, Math.ceil((cam + VW) / TILE) + 1); x++) {
      const i = y * w + x, c = grid[i], f = run.flags[i], px = x * TILE, py = y * TILE;
      if (c === CELL.empty || c === CELL.solid) continue;
      if (c === CELL.prize) { put(f ? art.used : art.prize, px, py); continue; }
      if (f) continue;
      if (c === CELL.coin) put(art.coin[Math.floor(clock * 7 + x * 0.6) % 4], px + 3, py + 3 + Math.sin(clock * 3 + x * 0.7) * 1.2);
      else if (c === CELL.gem) { const by = py + Math.sin(clock * 2.4) * 2; glow(ctx, '#2ce8f5', px + 8, by + 8, 15, 0.1 + 0.04 * Math.sin(clock * 4)); put(art.gem, px + 1, by + 2); }
      else if (c === CELL.crate) put(art.crate, px, py);
      else if (c === CELL.spring) put(art.spring, px, py + 6);
      else if (c === CELL.check) put(run.checked ? art.flagUp : art.flag, px + 3, py - 8);
    }
    lv.lifts.forEach((l) => { if (near(l.x, cam)) plank(l, liftY(l, run.t)); });
    lv.falls.forEach((l, i) => { if (!near(l.x, cam)) return; const t0 = run.fallT[i], y = fallY(l, t0, run.t); if (y < 260) plank(l, y, t0 >= 0 && run.t - t0 < 0.32 ? rand(-1, 1) : 0, true); });
    const crew = critters[theme];
    lv.walkers.forEach((e, i) => { if (run.deadW[i] || !near(e.x, cam)) return; const img = crew.walker[Math.floor(clock * 5 + i) % 2]; const x = walkerX(e, run.t); (walkerDir(e, run.t) > 0 ? put : flip)(img, x, e.y + TILE - img.height); });
    lv.flyers.forEach((e, i) => { if (run.deadF[i] || !near(e.x, cam)) return; put(crew.flyer[Math.floor(clock * 6 + i) % 2], e.x, flyerY(e, run.t)); });
  }
  function plank(l, y, dx = 0, weak = false) {
    const x = q(l.x + dx); y = q(y);
    const [edge, body, top] = { gamedev: ['#3e2731', '#c28569', '#ead4aa'], books: ['#1c1220', '#a83a44', '#f4e6c8'], mylife: ['#241c40', '#4f7a8c', '#ffe0a8'], programming: ['#071018', '#3a4a54', '#2ce8f5'] }[theme];
    ctx.fillStyle = edge; ctx.fillRect(x, y, l.w, 8); ctx.fillStyle = body; ctx.fillRect(x + 1, y + 1, l.w - 2, 6); ctx.fillStyle = top; ctx.fillRect(x + 1, y + 1, l.w - 2, 1);
    ctx.fillStyle = edge;
    if (weak) for (let k = 6; k < l.w - 4; k += 9) { ctx.fillRect(x + k, y + 2, 1, 3); ctx.fillRect(x + k + 1, y + 4, 2, 1); ctx.fillRect(x + k + 2, y + 5, 1, 2); }
    else { ctx.fillRect(x + 4, y + 4, 2, 1); ctx.fillRect(x + l.w - 6, y + 4, 2, 1); ctx.fillStyle = top; ctx.fillRect(x + l.w / 2 - 3, y + 3, 6, 1); ctx.fillRect(x + l.w / 2 - 2, y + 4, 4, 1); ctx.fillRect(x + l.w / 2 - 1, y + 5, 2, 1); }
  }

  function drawHero(x, y) {
    if (run.wait > 0 || (mode === 'done' && x > lv.finishX * TILE + 8)) return;
    if (run.blink > 0 && Math.floor(clock * 18) % 2) return;
    let img;
    if (run.state === 'over') img = hero.hurt;
    else if (!run.ground) img = run.slam ? hero.slam : run.vy < 30 ? hero.jump : hero.fall;
    else if (calm && mode === 'title') img = hero.idle;
    else if (run.wall) img = hero.run[1];
    else img = hero.run[Math.floor(stride) % 4];
    const bob = run.ground && Math.floor(stride) % 2 && mode !== 'over' ? 1 : 0;
    let sw = 16, sh = 20;
    if (squash > 0) { sw = 18; sh = 18; } else if (!run.ground && run.vy < -180) { sw = 15; sh = 21; }
    ctx.drawImage(img, q(x - 3 - (sw - 16) / 2), q(y + HH - sh - bob), sw, sh);
  }

  // Black closing in on the hero, in steps: the change of scene in every old platformer
  function drawIris(cx, cy) {
    const k = Math.min(1, iris.t / iris.d), full = Math.hypot(VW, VH);
    const r = Math.max(0, Math.round((iris.out ? 1 - k : k) ** 1.6 * full / 3) * 3);
    ctx.fillStyle = '#0b0a14';
    for (let y = 0; y < VH; y += 1) {
      const d = y - cy, w = Math.abs(d) < r ? Math.sqrt(r * r - d * d) : 0;
      if (!w) { ctx.fillRect(0, y, VW, 1); continue; }
      ctx.fillRect(0, y, Math.max(0, Math.round(cx - w)), 1); ctx.fillRect(Math.round(cx + w), y, VW, 1);
    }
  }
  const wipe = (then) => { iris = { t: 0, d: calm ? 0.01 : 0.38, out: true, then: () => { then(); iris = { t: 0, d: calm ? 0.01 : 0.42, out: false }; } }; };

  // ---------- Demo on the title screen ----------
  // On wide screens the title sits on the left, so the camera keeps the hero to the right of it
  const lead = () => (mode === 'title' && ui.title && VW > 330 ? Math.round(VW * 0.6) - HOME : 0);
  function cue() {
    begin(); demo = { keys: DEMO.keys.split(' ').map((p) => p.split('x').map(Number)), i: 0, n: 0, s: 0 };
    const from = calm ? Math.max(lead(), 260) : lead();
    for (let i = 0; i < 2400 && (run.cam < from || !run.ground); i++) { replay(); step(lv, run, input); input.slam = false; }
    run.ev = []; prev = { x: run.x, y: run.y, cam: run.cam };
  }
  function restartDemo() { wipe(() => { if (mode === 'title') cue(); }); }
  function replay() {
    if (!demo) { input.jump = false; return; }
    if (demo.s === 0) { const k = demo.keys[demo.i]; const a = k ? k[0] : 0; input.jump = a === 1; input.slam = a === 2; if (k && ++demo.n >= k[1]) { demo.i++; demo.n = 0; } }
    else input.slam = false;
    demo.s = (demo.s + 1) % DEMO.every;
  }

  // ---------- HUD and panels ----------
  let hudKey = '';
  const icon = (rows, s = 3) => { const c = toCanvas(rows); return `<img src="${c.toDataURL()}" width="${c.width * s}" height="${c.height * s}" alt="">`; };
  const ICON = { heart: icon(HEART), off: icon(HEART_OFF), gem: icon(GEM, 2), coin: icon(COIN[0], 2) };
  function hud() {
    const got = lv.gems.map((g, i) => run.gems >> i & 1);
    const at = Math.min(100, Math.round((run.x / (lv.finishX * TILE)) * 100));
    const key = [run.hearts, got, run.coins, at].join();
    if (key === hudKey) return; hudKey = key;
    ui.hearts.innerHTML = Array.from({ length: run.maxHearts }, (_, i) => (i < run.hearts ? ICON.heart : ICON.off)).join('');
    ui.hearts.setAttribute('aria-label', `${run.hearts} hearts`);
    ui.gems.innerHTML = got.map((g) => `<span class="${g ? 'got' : ''}">${ICON.gem}</span>`).join('');
    ui.coins.textContent = run.coins;
    ui.bar.style.width = at + '%';
    tips();
  }

  // Short lessons on the very first stage, shown just before each trick is needed
  const TIPS = {
    start: ['Space to jump', 'Tap to jump'], gap: ['Hold it to jump further', 'Hold to jump further'], walk: ['Land on things to squash them', 'Land on things to squash them'],
    'steps*': ['Press again in the air to double jump', 'Tap again in the air to double jump'], prize: ['Hit ? blocks from below', 'Hit ? blocks from below'], crates: ['↓ in the air smashes down', 'Swipe down to smash'],
  };
  let tipNow = '';
  function tips() {
    let text = '';
    if (stageNo === 0 && !cleared(0)) {
      const names = lv.chunks.split(' '), col = run.x / TILE;
      const i = lv.starts.findLastIndex((c) => c <= col + 5);
      text = (names.indexOf(names[i]) === i && TIPS[names[i]]?.[matchMedia('(hover: none)').matches ? 1 : 0]) || '';
    }
    if (text === tipNow) return;
    tipNow = text; ui.tip.textContent = text; ui.tip.hidden = !text;
  }

  function panel(html) {
    ui.panel.innerHTML = html; ui.panel.hidden = !html;
    if (html) requestAnimationFrame(() => ui.panel.querySelector('[data-main]')?.focus({ preventScroll: true }));
  }
  const btn = (act, label, main) => `<button type="button" class="g-btn${main ? ' is-main' : ''}" data-do="${act}"${main ? ' data-main' : ''}>${label}</button>`;
  const soundRow = () => `<div class="g-row">${btn('sound', `Sound: ${sound.on ? 'on' : 'off'}`)}${btn('music', `Music: ${sound.music ? 'on' : 'off'}`)}</div>`;

  function bank() { if (run.coins) { addCoins(run.coins); run.coins = 0; } }

  function win() {
    mode = 'done'; music.stop(); sfx('done'); ui.tip.hidden = true;
    const st = STAGES[stageNo], all = progress(), old = all[st.no] || { g: 0 }, world = WORLDS[st.world];
    const took = run.t, best = !old.t || took < old.t, gems = run.gems, found = run.coins;
    all[st.no] = { g: old.g | gems, t: best ? took : old.t };
    set('stages', all);
    bank(); stageMenu();
    const next = stageNo + 1 < STAGES.length;
    setTimeout(() => {
      if (mode !== 'done') return;
      panel(`<p class="g-kicker">${st.no} · ${world.name}</p><h2>Stage clear</h2>
        <div class="g-got">${[0, 1, 2].map((i) => `<span class="${gems >> i & 1 ? 'got' : ''}" style="--i:${i}">${icon(GEM, 3)}</span>`).join('')}</div>
        <p class="g-sum">${ICON.coin} <b>+${found}</b> coins <span>${took.toFixed(1)}s${best && old.t ? ', new best' : ''}</span></p>
        <div class="g-col">${next ? btn('next', `Next: ${STAGES[stageNo + 1].no} ${WORLDS[STAGES[stageNo + 1].world].name}`, true) : btn('quit', 'That was the last one. Nice.', true)}
        <a class="g-btn" href="${world.href}">Open ${world.section}</a><div class="g-row">${btn('again', 'Play again')}${btn('quit', 'Back to the blog')}</div></div>`);
    }, 900);
  }

  function lose() {
    mode = 'over'; music.stop(); sfx('over'); ui.tip.hidden = true;
    const from = retryFrom; const found = run.coins; retry = { from, gems: run.gems, flags: run.flags.slice(), checked: run.checked };
    bank();
    setTimeout(() => {
      if (mode !== 'over') return;
      panel(`<p class="g-kicker">${STAGES[stageNo].no} · ${WORLDS[lv.world].name}</p><h2>Out of hearts</h2>
        <p class="g-sum">${ICON.coin} You keep the <b>${found}</b> coins you found.</p>
        <div class="g-col">${btn('retry', from ? 'Back to the checkpoint' : 'Try again', true)}<div class="g-row">${from ? btn('again', 'Start over') : ''}${btn('quit', 'Back to the blog')}</div></div>`);
    }, 650);
  }

  function pause() {
    if (mode !== 'play') return;
    mode = 'pause'; music.hold(); input.jump = false;
    panel(`<p class="g-kicker">${STAGES[stageNo].no} · ${WORLDS[lv.world].name}</p><h2>Paused</h2><div class="g-col">${btn('resume', 'Keep playing', true)}${btn('again', 'Restart stage')}${soundRow()}${btn('quit', 'Back to the blog')}</div>`);
  }
  function resume() { panel(''); mode = 'play'; last = 0; acc = 0; music.resume(theme); wake(); }

  function start(i, keep) {
    mode = 'play'; panel(''); last = 0;
    root.classList.add('is-playing');
    ui.title.hidden = true; ui.hud.hidden = false; hudKey = ''; tipNow = ''; ui.tip.hidden = true;
    dress(equipped('skin', 'classic'));
    resize();
    sfx('pick');
    wipe(() => {
      load(i);
      const from = keep ? keep.from : 0;
      begin(from);
      retryFrom = from;
      if (keep) { run.gems = keep.gems; run.flags = keep.flags; run.checked = keep.checked; }
      ui.stage.textContent = `${STAGES[i].no} ${WORLDS[lv.world].name}`;
      if (mode === 'play') music.play(theme);
      hudKey = '';
    });
    wake();
  }

  function quit() {
    if (mode === 'play' || mode === 'pause') bank();
    music.stop(); panel(''); mode = 'title';
    root.classList.remove('is-playing');
    ui.hud.hidden = true; ui.tip.hidden = true; ui.title.hidden = false;
    iris = null; load(DEMO.stage); resize(); cue();
    stageMenu();
    ui.title.querySelector('.g-play')?.focus({ preventScroll: true });
    scrollTo({ top: 0 });
    wake();
  }

  // Stage picker: eight small tiles, each with the gems you've found
  let picked = -1;
  function stageMenu() {
    if (!ui.stages) return;
    const all = progress(), firstNew = STAGES.findIndex((s, i) => open(i) && !cleared(i));
    if (picked < 0 || !open(picked) || cleared(picked)) picked = firstNew < 0 ? 0 : firstNew;
    ui.stages.innerHTML = STAGES.map((s, i) => `<li><button type="button" data-stage="${i}" data-w="${WORLDS[s.world].id}" ${open(i) ? '' : 'disabled'} aria-pressed="${i === picked}" aria-label="Stage ${s.no}, ${WORLDS[s.world].name}${open(i) ? `, ${count(all[s.no]?.g || 0)} of 3 gems` : ', locked'}"><b>${s.no}</b><i>${[0, 1, 2].map((k) => `<u class="${(all[s.no]?.g || 0) >> k & 1 ? 'got' : ''}"></u>`).join('')}</i></button></li>`).join('');
    const label = $('.g-play');
    if (label) label.textContent = Object.keys(all).length ? `Play ${STAGES[picked].no}` : 'Play';
  }

  box.addEventListener('click', (e) => {
    const s = e.target.closest('[data-stage]');
    if (s) { picked = +s.dataset.stage; start(picked); return; }
    const d = e.target.closest('[data-do]')?.dataset.do;
    if (!d) return;
    if (d === 'play') start(Math.max(0, picked));
    if (d === 'pause') pause();
    if (d === 'resume') { sfx('pick'); resume(); }
    if (d === 'next') start(stageNo + 1);
    if (d === 'again') { if (mode === 'pause') bank(); start(stageNo); }
    if (d === 'retry') start(stageNo, retry.from ? retry : null);
    if (d === 'quit') quit();
    if (d === 'sound' || d === 'music') { if (d === 'sound') sound.toggle(); else sound.toggleMusic(); mode = 'play'; pause(); ui.panel.querySelector(`[data-do="${d}"]`)?.focus(); }
  });

  // ---------- Input ----------
  const JUMP = ['Space', 'ArrowUp', 'KeyW', 'KeyZ'], DOWN = ['ArrowDown', 'KeyS', 'KeyX'];
  addEventListener('keydown', (e) => {
    if (mode === 'title') return;
    if (e.code === 'Escape' || e.code === 'KeyP') { e.preventDefault(); e.stopImmediatePropagation(); if (mode === 'play') pause(); else if (mode === 'pause') resume(); return; }
    if (mode === 'play') {
      if (JUMP.includes(e.code)) { e.preventDefault(); input.jump = true; }
      if (DOWN.includes(e.code)) { e.preventDefault(); if (!e.repeat) input.slam = true; }
      return;
    }
    // Arrow keys move between the buttons on a panel
    const list = [...ui.panel.querySelectorAll('.g-btn')];
    if (!list.length) return;
    const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.code];
    if (step) { e.preventDefault(); list[(list.indexOf(document.activeElement) + step + list.length) % list.length].focus(); }
  }, true);
  addEventListener('keyup', (e) => {
    if (!JUMP.includes(e.code)) return;
    input.jump = false;
    if (mode === 'play') e.preventDefault();
  });
  let finger = null;
  cv.addEventListener('pointerdown', (e) => {
    if (mode !== 'play') return;
    e.preventDefault();
    finger = { id: e.pointerId, y: e.clientY, used: false };
    input.jump = true;
  });
  addEventListener('pointermove', (e) => {
    if (!finger || e.pointerId !== finger.id || finger.used) return;
    if (e.clientY - finger.y > 26) { finger.used = true; input.jump = false; input.slam = true; }
  });
  const lift = (e) => { if (finger && e.pointerId === finger.id) { finger = null; input.jump = false; } };
  addEventListener('pointerup', lift); addEventListener('pointercancel', lift);
  cv.addEventListener('contextmenu', (e) => { if (mode !== 'title') e.preventDefault(); });

  // ---------- Loop ----------
  function frame(now) {
    raf = 0;
    const dt = Math.min(0.05, (now - (last || now)) / 1000); last = now;
    if (mode !== 'pause') tick(dt);
    draw();
    if (mode === 'play') hud();
    wake();
  }
  // With reduced motion the banner is a still picture; a game you start yourself still runs
  function wake() { if (!raf && !document.hidden && (mode === 'title' ? onScreen && !calm : mode !== 'pause')) raf = requestAnimationFrame(frame); }

  document.addEventListener('visibilitychange', () => { last = 0; if (document.hidden) pause(); wake(); });
  addEventListener('blur', () => { if (mode === 'play') pause(); });
  addEventListener('pagehide', () => { if (mode === 'play' || mode === 'pause') bank(); });
  new IntersectionObserver((en) => { onScreen = en[0].isIntersecting; last = 0; wake(); }).observe(box);
  new ResizeObserver(() => { resize(); draw(); }).observe(cv);
  let wasDark = dark();
  new MutationObserver(() => { if (dark() !== wasDark) { wasDark = dark(); paint(); draw(); } }).observe(root, { attributes: true, attributeFilter: ['data-theme'] });

  dress(equipped('skin', 'classic'));
  resize();
  load(DEMO.stage);
  cue();
  stageMenu();
  draw();
  box.classList.add('is-ready');
  wake();

  liveWeather().then((w) => {
    wx = w;
    const what = { rain: 'raining', storm: 'storming', snow: 'snowing', fog: 'foggy' }[w?.kind];
    if (what && ui.sky) { ui.sky.textContent = `It's ${what} in here because it's ${what} where you are.`; ui.sky.hidden = false; }
  });
}
