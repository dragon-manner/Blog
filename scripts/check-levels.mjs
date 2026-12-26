// Plays every stage with a bot to prove it can be finished with all three gems and no hits.
//   node scripts/check-levels.mjs           check all stages
//   node scripts/check-levels.mjs --demo    also re-record the title-screen demo (assets/js/game/demo.js)
import { writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { buildLevel, newRun, cloneRun, step, TILE } from '../assets/js/game/sim.js';
import { CHUNKS, STAGES } from '../assets/js/game/levels.js';

const EVERY = 7;      // the bot decides once every 7 steps (about 58 ms, roughly human)
const BEAM = 260;
const bits = (n) => (n & 1) + ((n >> 1) & 1) + ((n >> 2) & 1);

function solve(stage) {
  const lv = buildLevel(stage, CHUNKS);
  if (lv.gems.length !== 3) return { ok: false, why: `${lv.gems.length} gems instead of 3` };
  let beam = [{ s: newRun(lv), path: null, cost: 0, v: 0 }];
  for (let k = 0; k < 2000; k++) {
    const next = new Map();
    let done = null;
    for (const b of beam) {
      for (const a of [0, 1, 2]) {
        if (a === 2 && (b.s.ground || b.s.slam)) continue;
        const s = cloneRun(b.s);
        for (let i = 0; i < EVERY && s.state === 'run'; i++) step(lv, s, { jump: a === 1, slam: a === 2 });
        if (s.hearts < 3 || s.wait > 0) continue;
        const path = { a, prev: b.path };
        const cost = b.cost + (a === 2 ? 5 : a === 1 && b.path?.a !== 1 ? 2 : 0);   // no needless button mashing
        const passed = lv.gems.filter((g, i) => !(s.gems >> i & 1) && (g % lv.w) * TILE < s.x - 8).length;
        const v = bits(s.gems) * 1000 - passed * 5000 + s.coins - (s.cam + 72 - s.x) * 3 - cost;
        if (s.state === 'done') { if (!done || v > done.v) done = { s, path, v, cost }; continue; }
        const key = `${Math.round(s.y / 4)}|${Math.round(s.vy / 40)}|${s.jumps}|${s.held}|${s.gems}|${Math.round(s.x / 4)}|${s.slam}`;
        const old = next.get(key);
        if (!old || v > old.v) next.set(key, { s, path, v, cost });
      }
    }
    if (done) {
      const acts = [];
      for (let p = done.path; p; p = p.prev) acts.unshift(p.a);
      return { ok: done.s.gems === 7, why: 'gems ' + bits(done.s.gems), time: done.s.t, coins: done.s.coins, total: lv.coins, acts, tiles: lv.w };
    }
    if (!next.size) { const x = Math.max(...beam.map((b) => b.s.x)) / TILE; const i = lv.starts.findLastIndex((c) => c <= x); return { ok: false, why: `stuck in "${stage.chunks.split(' ')[i]}" (chunk ${i}, tile ${(x - lv.starts[i]).toFixed(1)})` }; }
    beam = [...next.values()].sort((a, b) => b.v - a.v).slice(0, BEAM);
  }
  return { ok: false, why: 'ran out of time' };
}

// Stages don't depend on each other, so they're checked side by side, leaving two cores free
if (!isMainThread) {
  parentPort.postMessage(solve(STAGES[workerData]));
} else {
  const results = [];
  let next = 0;
  const lane = async () => {
    while (next < STAGES.length) {
      const i = next++;
      results[i] = await new Promise((done, fail) => new Worker(new URL(import.meta.url), { workerData: i }).once('message', done).once('error', fail));
    }
  };
  await Promise.all(Array.from({ length: Math.max(1, Math.min(STAGES.length, availableParallelism() - 2)) }, lane));

  STAGES.forEach((stage, i) => {
    const r = results[i];
    console.log(`${stage.no}  ${r.ok ? 'ok  ' : 'FAIL'}  ${r.ok ? `${r.time.toFixed(1)}s, ${r.tiles} tiles, bot took ${r.coins} coins` : r.why}`);
    if (process.argv.includes('--demo') && r.ok && stage.demo) {
      // Run-length encoded: "0x12 1x5" means wait 12 beats, then hold jump for 5
      const rle = [];
      for (const a of r.acts) { const l = rle.at(-1); if (l && l[0] === a) l[1]++; else rle.push([a, 1]); }
      writeFileSync(new URL('../assets/js/game/demo.js', import.meta.url), `// Recorded by scripts/check-levels.mjs --demo: the bot's key presses, replayed on the title screen.\nexport const DEMO = { stage: ${i}, every: ${EVERY}, keys: '${rle.map(([a, n]) => `${a}x${n}`).join(' ')}' };\n`);
      console.log('      demo recorded');
    }
  });
  process.exit(results.every((r) => r.ok) ? 0 : 1);
}
