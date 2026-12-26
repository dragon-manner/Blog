// Chiptune sound, made on the fly with Web Audio. Nothing plays until the reader presses Play.
import { get, set } from '../lib/store.js';

let ac = null, out = null, noiseBuf = null;
let soundOn = get('sound', true), musicOn = get('music', true);

function ready() {
  if (!ac) {
    try {
      ac = new (window.AudioContext || window.webkitAudioContext)();
      out = ac.createDynamicsCompressor();
      const g = ac.createGain(); g.gain.value = 0.8;
      out.connect(g).connect(ac.destination);
    } catch (e) { return false; }
  }
  if (ac.state === 'suspended') ac.resume();
  return true;
}

function tone(f, dur, { to = f, type = 'square', vol = 0.06, at = 0, attack = 0.004 } = {}) {
  const t = ac.currentTime + Math.max(0, at), o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t);
  if (to !== f) o.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(out); o.start(t); o.stop(t + dur + 0.02);
}

function noise(dur, { vol = 0.04, at = 0, type = 'highpass', f = 4000 } = {}) {
  if (!noiseBuf) { noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const t = ac.currentTime + Math.max(0, at), s = ac.createBufferSource(), q = ac.createBiquadFilter(), g = ac.createGain();
  s.buffer = noiseBuf; q.type = type; q.frequency.value = f;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(q).connect(g).connect(out); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.02);
}

const run = (notes, gap, opt = {}) => notes.forEach((f, i) => tone(f, opt.dur || 0.1, { ...opt, at: i * gap }));
const FX = {
  jump: () => tone(230, 0.16, { to: 560, vol: 0.05 }),
  jump2: () => { tone(340, 0.09, { to: 620, vol: 0.05 }); tone(520, 0.12, { to: 980, at: 0.05, vol: 0.04 }); },
  slam: () => tone(700, 0.16, { to: 120, type: 'triangle', vol: 0.1 }),
  thud: () => { noise(0.18, { vol: 0.12, type: 'lowpass', f: 420 }); tone(110, 0.14, { to: 50, type: 'triangle', vol: 0.14 }); },
  land: () => noise(0.05, { vol: 0.025, type: 'lowpass', f: 900 }),
  coin: (n = 0) => { const k = 2 ** ([0, 2, 4, 7, 9, 12][Math.min(5, n)] / 12); tone(988 * k, 0.05, { vol: 0.035 }); tone(1319 * k, 0.16, { at: 0.05, vol: 0.035 }); },
  gem: () => run([784, 988, 1175, 1568, 1976], 0.055, { dur: 0.18, vol: 0.05 }),
  heart: () => run([523, 659, 784, 1047], 0.07, { type: 'triangle', dur: 0.16, vol: 0.1 }),
  prize: () => run([659, 784, 988], 0.05, { vol: 0.045 }),
  smash: () => { noise(0.16, { vol: 0.12, type: 'bandpass', f: 1300 }); tone(190, 0.1, { to: 80, vol: 0.06 }); },
  stomp: () => { tone(420, 0.09, { to: 140, vol: 0.07 }); noise(0.07, { vol: 0.06, f: 1800 }); tone(520, 0.1, { to: 780, at: 0.05, vol: 0.03 }); },
  spring: () => { tone(180, 0.28, { to: 900, type: 'triangle', vol: 0.12 }); tone(360, 0.2, { to: 1300, vol: 0.025 }); },
  crumble: () => noise(0.25, { vol: 0.06, type: 'lowpass', f: 700 }),
  hurt: () => { tone(320, 0.22, { to: 90, type: 'sawtooth', vol: 0.06 }); noise(0.12, { vol: 0.07, f: 900 }); },
  pit: () => tone(620, 0.5, { to: 70, type: 'triangle', vol: 0.1 }),
  check: () => run([523, 784, 1047], 0.08, { dur: 0.18, vol: 0.045 }),
  over: () => run([392, 370, 349, 262], 0.17, { type: 'triangle', dur: 0.3, vol: 0.1 }),
  done: () => { run([523, 659, 784, 1047, 784, 1047, 1319], 0.095, { dur: 0.2, vol: 0.05 }); run([262, 330, 392, 523], 0.17, { type: 'triangle', dur: 0.3, vol: 0.09 }); },
  pick: () => { tone(660, 0.05, { vol: 0.035 }); tone(990, 0.08, { at: 0.05, vol: 0.035 }); },
  buy: () => run([784, 988, 1175, 1568], 0.06, { vol: 0.045 }),
  nope: () => { tone(200, 0.08, { vol: 0.05 }); tone(150, 0.14, { at: 0.09, vol: 0.05 }); },
};
export function sfx(name, arg) { if (soundOn && FX[name] && ready()) try { FX[name](arg); } catch (e) {} }

// ---------- One tune per world: eight bars of lead and bass, plus drums ----------
// Notes are semitones above the key; "." rests, "-" lets the note ring.
const N = (s) => s.trim().split(/\s+/).map((v) => (v === '.' ? null : v === '-' ? '-' : +v));
const SONGS = {
  gamedev: {
    key: 60, bpm: 138, lead: 'square',
    mel: N(`12 . 16 . 19 - 16 . 17 . 16 . 14 - . .   12 . 14 . 16 - 12 . 9 - - . 7 - . .   9 . 12 . 17 - 16 . 14 . 12 . 14 - . .   16 . 14 . 12 . 11 . 12 - - - . . 7 .
            12 . 16 . 19 - 16 . 21 - 19 . 16 - . .   17 . 16 . 14 - 17 . 16 - - . 12 - . .   9 . 12 . 17 . 21 . 19 - 16 . 12 - . .   14 . 16 . 14 . 11 . 12 - - - - . . .`),
    bass: [0, 9, 5, 7, 0, 2, 5, 7],
  },
  books: {
    key: 57, bpm: 112, lead: 'triangle',
    mel: N(`12 - . 15 - . 19 - 17 - 15 - 14 - . .   12 - . 14 - . 15 - 12 - - - 7 - . .   8 - . 12 - . 15 - 17 - 15 - 12 - . .   14 - . 17 - . 14 - 11 - - - - - . .
            19 - . 20 - . 19 - 15 - 17 - 19 - . .   17 - . 19 - . 17 - 14 - - - 10 - . .   8 - . 12 - . 17 - 15 - 14 - 12 - . .   11 - . 14 - . 17 - 12 - - - - - . .`),
    bass: [0, 0, 8, 7, 3, 10, 5, 7],
  },
  mylife: {
    key: 62, bpm: 124, lead: 'square',
    mel: N(`7 . . 9 . . 12 - . . 11 . 9 - . .   7 . . 9 . . 14 - . . 12 . 9 - . .   5 . . 9 . . 12 - . . 14 . 16 - . .   14 . 12 . 11 . 9 . 7 - - - . . . .
            16 . . 14 . . 12 - . . 14 . 16 - . .   17 . . 16 . . 14 - . . 12 . 9 - . .   5 . . 7 . . 9 - . . 12 . 14 - . .   12 . 11 . 9 . 11 . 12 - - - - . . .`),
    bass: [0, 9, 5, 7, 0, 2, 5, 7],
  },
  programming: {
    key: 53, bpm: 146, lead: 'sawtooth',
    mel: N(`12 . 12 . 15 . 12 . 19 . 17 . 15 . 12 .   12 . 12 . 15 . 12 . 22 - 19 . 17 - . .   8 . 8 . 12 . 15 . 20 . 19 . 15 . 12 .   10 . 10 . 14 . 17 . 19 - - . 17 . 14 .
            24 - 22 . 19 . 22 . 19 - 17 . 15 . 12 .   15 . 17 . 19 . 22 . 24 - - . 19 - . .   20 - 19 . 15 . 12 . 15 . 17 . 19 . 20 .   22 . 19 . 17 . 14 . 12 - - - - . . .`),
    bass: [0, 0, 8, 10, 0, 3, 8, 10],
  },
};
const hz = (m) => 440 * 2 ** ((m - 69) / 12);

export const music = (() => {
  let timer = 0, i = 0, next = 0, song = null;
  const tick = () => {
    const beat = 60 / song.bpm / 4;
    if (next < ac.currentTime - 0.2) next = ac.currentTime + 0.05;
    while (next < ac.currentTime + 0.14) {
      const at = next - ac.currentTime, k = i % song.mel.length, s = i % 16, root = song.key + song.bass[Math.floor(k / 16)];
      const n = song.mel[k];
      if (typeof n === 'number') {
        let len = 1; while (song.mel[(k + len) % song.mel.length] === '-') len++;
        const v = song.lead === 'triangle' ? 0.07 : song.lead === 'sawtooth' ? 0.02 : 0.024;
        tone(hz(song.key + n), beat * (len + 0.6), { type: song.lead, vol: v, at });
        tone(hz(song.key + n), beat * (len + 0.4), { type: 'square', vol: v * 0.22, at: at + beat * 2 });   // faint echo
      }
      if (s % 4 === 0 || s === 6 || s === 14) tone(hz(root - 24 + (s % 8 === 4 ? 12 : 0)), beat * 1.7, { type: 'triangle', vol: 0.11, at });
      if (s % 2 === 1) tone(hz(root + [0, 7, 12, 7][(s >> 1) % 4]), beat * 0.8, { type: 'square', vol: 0.007, at });
      if (s % 8 === 0) tone(130, 0.1, { to: 45, type: 'sine', vol: 0.16, at });
      if (s % 8 === 4) noise(0.09, { vol: 0.035, at, type: 'bandpass', f: 1900 });
      if (s % 2 === 0) noise(0.025, { vol: 0.012, at, f: 7500 });
      next += beat; i++;
    }
  };
  return {
    play(id) { this.stop(); if (!soundOn || !musicOn || !ready()) return; song = SONGS[id]; i = 0; next = ac.currentTime + 0.08; timer = setInterval(tick, 30); },
    hold() { clearInterval(timer); timer = 0; },
    resume(id) { if (timer || !soundOn || !musicOn || !ready()) return; if (!song) { this.play(id); return; } next = ac.currentTime + 0.08; timer = setInterval(tick, 30); },
    stop() { clearInterval(timer); timer = 0; song = null; },
  };
})();

export const sound = {
  get on() { return soundOn; }, get music() { return musicOn; },
  toggle() { soundOn = !soundOn; set('sound', soundOn); if (!soundOn) music.hold(); else sfx('pick'); },
  toggleMusic() { musicOn = !musicOn; set('music', musicOn); if (!musicOn) music.hold(); sfx('pick'); },
};
