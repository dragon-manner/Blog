// Title screen runner: a low-res canvas scaled up with crisp pixels.
// The demo plays itself and tours every zone. Press start / Space / tap to take over.
//
// The world reacts to the visitor: live local weather (rain, snow, storms, fog), the season
// where they are, and holidays (Christmas, New Year, Halloween, Diwali). Levels move through
// five zones, each with its own obstacles. Coins go into the wallet (game.js); permanent
// power-ups, skins, trails and weather charms come from the item shop.
import { HERO, COIN, MOON, SUN, SHIELD, CANOPY, QBLOCK, FONT, OBST, TREES, HATS, TRAILS, heroColors, drawSprite } from './sprites.js';
import { liveWeather, roughLatitude, seasonFor, holidayFor, HOLIDAY_NAMES, WEATHER_FX, CHARMS } from './world.js';

const canvas = document.querySelector('.scene canvas');
const stage = canvas?.closest('.title-screen, .game-over');

if (canvas && canvas.getContext && stage) {
  const ctx = canvas.getContext('2d');
  const root = document.documentElement;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const noop = () => {};
  const N = () => window.Noitas || {
    sfx: noop, unlock: noop, earn: noop, confetti: noop, pause: noop,
    music: { play: noop, stop: noop, tempo: noop }, store: { get: (k, d) => d, set: noop },
    has: () => false, skin: 'classic', trail: 'none', weather: 'live',
  };

  const hud = {
    score: stage.querySelector('.hud-score'),
    hi: stage.querySelector('.hud-hi'),
    coins: stage.querySelector('.hud-c'),
    level: stage.querySelector('.hud-level'),
    power: stage.querySelector('.hud-power'),
    wx: stage.querySelector('.hud-wx'),
    msg: stage.querySelector('.game-msg'),
    text: stage.querySelector('.game-msg-text'),
    start: stage.querySelector('.press-start'),
    env: stage.querySelector('.start-env'),
  };
  const startLabel = hud.start?.textContent || 'Press start';

  // The art is drawn on a grid of PX-sized pixels, but the canvas itself is full size,
  // so things can move in single screen-pixel steps instead of jumping a whole art pixel.
  let PX = 4;
  const q = (v) => Math.round(v * PX) / PX;   // snap to the screen grid (stays crisp)
  const GROUND = 6;
  // Jump arc: same height and airtime as before, but it rises, hangs for a beat at the top
  // and comes down a little quicker, so landings feel weighty instead of floaty.
  const RISE = 300;        // gravity on the way up
  const FALL = 480;        // gravity on the way down
  const APEX = 0.6;        // gravity multiplier near the top while jump is held
  const APEX_V = 15;       // "near the top" = vertical speed under this
  const MAX_FALL = 210;    // terminal velocity
  const FAST_FALL = 720;   // holding down pulls you to the ground faster
  const JUMP = -118;       // full jump (held)
  const JUMP_CUT = -72;    // let go early for a short hop
  const JUMP_2 = -100;     // double jump
  const COYOTE = 0.09;     // you can still jump just after running off an edge
  const BUFFER = 0.13;     // a press just before landing still counts
  const GLIDE = 26;        // fall speed cap while gliding
  const LAND_T = 0.09;     // how long the landing crouch shows

  // Five zones; each level moves you to the next one
  const ZONES = [
    { name: 'Green Hills', far: 'round', block: 'crate', tall: null, roller: null, flyer: 'bird', ground: 'grass' },
    { name: 'Pine Woods', far: 'pine', block: 'stump', tall: null, roller: null, flyer: 'bat', ground: 'grass' },
    { name: 'Dune Sea', far: 'cactus', block: 'rock', tall: 'cactus', roller: 'tumble', flyer: 'bird', ground: 'sand' },
    { name: 'Frost Peaks', far: 'snowpine', block: 'ice', tall: 'spire', roller: 'snowball', flyer: 'bird', ground: 'snow' },
    { name: 'Neon City', far: 'city', block: 'cone', tall: null, roller: 'tire', flyer: 'drone', ground: 'road' },
  ];

  let W = 0, H = 0, groundY = 0, scaleW = 1;
  let stars = [], clouds = [], things = [], sparks = [], floats = [], drops = [], trail = [], fireworks = [], fireflies = [], birds = [];
  let scroll = 0, t = 0, nextShot = 2, nextThing = 1.2, shake = 0, flash = 0, freeze = 0, dustT = 0;
  let nextBolt = 4, bolt = null, nextFw = 1, nextBirds = 3, demoZoneT = 0;
  let shooting = null;
  let dark = true;

  // Game state
  let mode = 'demo';          // demo | play | over
  let speed = 34, score = 0, runCoins = 0, overAt = 0, level = 1;
  let hi = N().store.get('hi', 0);
  let shield = false, airJumps = 0, paused = false, soft = false, held = false, down = false;
  let lastGround = 0, bufferedAt = -1, combo = 0, lastCoin = -9;
  const powers = { star: 0, magnet: 0, double: 0, rocket: 0, slow: 0 };
  let colors = heroColors('classic');
  let zone = 0, prevZone = 0, zoneScroll = 0;

  const hero = { x: 0, y: 0, vy: 0, onGround: true, dead: false, blink: 0, fell: false, land: 0 };
  const HH = HERO.runA.length;
  const RAINBOW = ['#ff004d', '#ffa300', '#ffec27', '#00e436', '#29adff', '#ff77a8'];

  const rand = (a, b) => a + Math.random() * (b - a);
  const pad = (n) => String(Math.floor(n)).padStart(6, '0');
  const hash = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

  // ---------- Colour helpers ----------
  const rgb = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const hex = (r, g, b) => '#' + [r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
  const mix = (a, b, k) => { const A = rgb(a), B = rgb(b); return hex(A[0] + (B[0] - A[0]) * k, A[1] + (B[1] - A[1]) * k, A[2] + (B[2] - A[2]) * k); };

  // ---------- Environment: season, holiday, weather ----------
  const lat = roughLatitude();
  const today = new Date();
  const season = seasonFor(today, lat);
  const holiday = holidayFor(today);
  const temperate = Math.abs(lat) >= 24;
  let live = null;
  let weather = { kind: 'clear', intensity: 0 };
  let fx = WEATHER_FX.clear;

  function pickWeather() {
    const charm = CHARMS[N().weather];
    if (charm) weather = { ...charm, charm: true };
    else if (live) weather = { kind: live.kind, intensity: live.intensity, label: live.label, temp: live.temp, live: true };
    else weather = { kind: 'clear', intensity: 0 };
    fx = WEATHER_FX[weather.kind] || WEATHER_FX.clear;
    // Christmas gets a light dusting of snow on dry days (looks only; gameplay follows the real sky)
    if (holiday === 'christmas' && !weather.charm && (weather.kind === 'clear' || weather.kind === 'cloudy')) {
      weather = { ...weather, kind: 'snow', intensity: 0.18, festive: true };
    }
  }

  function envLine() {
    if (!hud.env) return;
    const bits = [];
    if (holiday) bits.push(`${HOLIDAY_NAMES[holiday]} edition`);
    if (weather.charm) bits.push(`${weather.label} charm`);
    else if (live) bits.push(`${live.city ? `Weather in ${live.city}` : 'Your weather'}: ${live.label.toLowerCase()}, ${live.temp}°C`);
    else bits.push(`${season[0].toUpperCase()}${season.slice(1)} where you are`);
    if (fx.score > 1) bits.push(`score ×${fx.score}`);
    hud.env.textContent = bits.join(' · ');
    hud.env.hidden = false;
  }

  // ---------- Palette ----------
  let pal = {}, zp = [], skyCanvas = null;
  const spriteCache = new Map();

  function skyStops() {
    const k = weather.festive ? 'clear' : weather.kind;
    if (dark) {
      if (k === 'storm') return ['#05070e', '#111624', '#232a3e'];
      if (k === 'rain' || k === 'cloudy') return ['#0a0e1c', '#171f33', '#2a334c'];
      if (k === 'snow') return ['#131a30', '#252f50', '#424c76'];
      if (k === 'fog') return ['#171d2c', '#293145', '#434c64'];
      if (holiday === 'halloween') return ['#0b0620', '#2a1245', '#5c2468'];
      if (holiday === 'diwali') return ['#0a0820', '#22164a', '#5a2a4e'];
      return ['#070b22', '#111a45', '#2d2f70'];
    }
    if (k === 'storm') return ['#2e3648', '#4a5470', '#717b94'];
    if (k === 'rain') return ['#5d7290', '#8597ae', '#b3bfcc'];
    if (k === 'cloudy') return ['#6f9ccc', '#a9c8e4', '#dde9f2'];
    if (k === 'snow') return ['#93abc6', '#c3d2e2', '#eef3f8'];
    if (k === 'fog') return ['#aeb8c4', '#c9d0d8', '#e2e6ea'];
    const h = today.getHours();
    if (h >= 17 && h < 19) return ['#3a4fa0', '#d4708a', '#ffc070'];
    if (h >= 5 && h < 7) return ['#5a78c8', '#f0a0b0', '#ffe0b0'];
    return ['#2f8ff0', '#72c2ff', '#d4f1ff'];
  }

  function buildPalette() {
    spriteCache.clear();
    const stops = skyStops();
    const hz = stops[2];
    const k = weather.kind;
    const wet = k === 'rain' || k === 'storm';
    const snowy = k === 'snow' || (temperate && season === 'winter' && k !== 'rain' && k !== 'storm');
    const haze = k === 'fog' ? 0.45 : wet ? 0.2 : k === 'snow' || k === 'cloudy' ? 0.15 : 0;
    const dim = (c) => (dark ? mix(c, '#0b1030', 0.62) : wet ? mix(c, '#4a5570', 0.22) : c);
    const air = (c, depth) => mix(dim(c), hz, Math.min(0.85, depth + haze * (depth > 0 ? 1 : 0)));

    // Foliage by season (day colours; night and weather are applied by air())
    const tropicalSummer = !temperate && season === 'summer';
    const leaf = {
      spring: ['#6ad66f', '#3fae5a'], summer: tropicalSummer ? ['#8cc04a', '#5e9238'] : ['#3fbf4f', '#24913f'],
      monsoon: ['#2fb352', '#1a7d3c'], autumn: ['#e08a2c', '#b8501f'], winter: temperate ? ['#7f9a80', '#5f7862'] : ['#58a862', '#3b7f48'],
    }[season];
    const grass = {
      spring: ['#5fe05a', '#2aa048'], summer: tropicalSummer ? ['#c8c850', '#94922f'] : ['#00e436', '#008751'],
      monsoon: ['#18d850', '#008751'], autumn: ['#c2b24a', '#8a7a34'], winter: temperate ? ['#a6b494', '#6e7d66'] : ['#7fcf5a', '#3f9a48'],
    }[season];

    const moonCol = holiday === 'halloween' ? '#ffa300' : null;
    pal = {
      hz, wet, snowy,
      mtn: air(k === 'snow' || snowy ? '#b4c4da' : '#9fb2cf', 0.5),
      mtnCap: air('#ffffff', 0.45),
      capAt: snowy ? 0.62 : 0.86,
      cloud: dark
        ? (wet ? ['#262c3c', '#1a1f2c'] : k === 'snow' ? ['#3a4466', '#2c3452'] : ['#26305e', '#1c244a'])
        : (k === 'storm' ? ['#5a6274', '#3e4555'] : k === 'rain' ? ['#a0abb8', '#7c8794'] : k === 'cloudy' ? ['#e6ebf0', '#b8c2cc'] : k === 'snow' ? ['#eef2f6', '#c4ced9'] : ['#ffffff', '#d4e4f4']),
      rain: dark ? '#6f8fd0' : '#eef6ff',
      snow: '#ffffff',
      fog: dark ? '#3a4258' : '#e0e4e9',
      dust: dark ? '#83769c' : '#ffccaa',
      wire: dark ? '#0a0d1c' : '#3a3540',
      moon: moonCol,
      puddle: dark ? '#3a4a80' : '#9fc8ec',
    };

    const snowTop = ['#ffffff', '#c8d8ea'];
    zp = ZONES.map((z) => {
      let far, near, top, dirt, dots, tree;
      if (z.ground === 'grass') {
        const woods = z.far === 'pine';
        far = woods ? mix(leaf[1], '#0d3a2a', 0.45) : mix(grass[1], leaf[1], 0.4);
        near = woods ? mix(grass[1], '#0d3a2a', 0.25) : grass[1];
        top = snowy ? snowTop : grass;
        dirt = woods ? ['#6a3e2a', '#4a2a1e'] : ['#ab5236', '#7e2553'];
        tree = woods ? { a: '#1f7a4a', b: '#155a38', t: '#5a3a28', w: '#ffffff', p: '#ff77a8' } : { a: leaf[0], b: leaf[1], t: '#6a3a22', w: '#ffffff', p: season === 'autumn' ? '#ffec27' : '#ff77a8' };
      } else if (z.ground === 'sand') {
        far = '#f0c070'; near = '#e0a050';
        top = snowy && k === 'snow' ? snowTop : ['#ffd88a', '#e8b060'];
        dirt = ['#c27b37', '#a5602a'];
        tree = { a: '#4a9a4a', b: '#3a7a3a', t: '#4a9a4a', w: '#ffffff', p: '#ff77a8' };
      } else if (z.ground === 'snow') {
        far = '#dfe8f2'; near = '#c4d4e6';
        top = snowTop;
        dirt = ['#8a9bb8', '#6b7a99'];
        tree = { a: '#2a6a5a', b: '#1d4a40', t: '#4a3a30', w: '#ffffff', p: '#ffffff' };
      } else {
        far = '#4a4e7a'; near = '#2f3258';
        top = ['#83769c', '#c2c3c7'];
        dirt = ['#2e2e3a', '#ffec27'];
        tree = { a: '#000000', b: '#000000', t: '#000000', w: '#000000', p: '#000000' };
      }
      dots = dirt[1];
      const t2 = { a: air(tree.a, 0.3), b: air(tree.b, 0.3), t: air(tree.t, 0.3), w: air(tree.w, 0.3), p: air(tree.p, 0.25) };
      return {
        far: air(far, 0.3), near: air(near, 0.12), nearCap: air('#ffffff', 0.12),
        top: dim(top[0]), top2: dim(top[1]),
        dirt: wet ? dim(mix(dirt[0], '#000000', 0.15)) : dim(dirt[0]),
        dots: z.ground === 'road' ? dirt[1] : dim(dots),
        pit: dark ? '#04060f' : '#1d2b53',
        tree: t2,
        win: dark ? ['#ffec27', '#ff77a8', '#29adff'] : ['#a8c8ff', '#d4e4ff', '#a8c8ff'],
      };
    });

    skyCanvas = renderSky(stops);
  }

  // Dithered pixel gradient, rendered once per palette into an offscreen canvas
  function renderSky(stops) {
    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    const g = c.getContext('2d');
    const img = g.createImageData(W, H);
    const BANDS = 10;
    const band = [];
    for (let i = 0; i <= BANDS; i++) {
      const v = i / BANDS;
      band.push(rgb(v < 0.55 ? mix(stops[0], stops[1], v / 0.55) : mix(stops[1], stops[2], (v - 0.55) / 0.45)));
    }
    const bayer = [0, 0.5, 0.75, 0.25];
    const span = Math.max(1, groundY);
    for (let y = 0; y < H; y++) {
      const v = Math.min(1, y / span) * BANDS;
      const i0 = Math.min(BANDS, Math.floor(v));
      const f = v - i0;
      for (let x = 0; x < W; x++) {
        const col = band[f > bayer[(x & 1) + (y & 1) * 2] ? Math.min(BANDS, i0 + 1) : i0];
        const p = (y * W + x) * 4;
        img.data[p] = col[0]; img.data[p + 1] = col[1]; img.data[p + 2] = col[2]; img.data[p + 3] = 255;
      }
    }
    g.putImageData(img, 0, 0);
    return c;
  }

  // Cached sprite blits for anything drawn often
  function blit(rows, x, y, colors, key) {
    let c = spriteCache.get(key);
    if (!c) {
      c = document.createElement('canvas');
      c.width = Math.max(...rows.map((r) => r.length));
      c.height = rows.length;
      drawSprite(c.getContext('2d'), rows, 0, 0, colors);
      spriteCache.set(key, c);
    }
    ctx.drawImage(c, q(x), q(y));
  }

  function frames(name) {
    const a = OBST[name];
    return Array.isArray(a[0]) ? a : [a];
  }

  // ---------- Terrain ----------
  function hill(x, seed, amp, base) {
    return Math.round(base + amp * (0.55 * Math.sin(x / 23 + seed) + 0.3 * Math.sin(x / 11 + seed * 2) + 0.15 * Math.sin(x / 5.3 + seed * 3)));
  }

  // Jagged far mountains from two overlapping triangle waves
  function peak(x) {
    const tri = (v, p) => Math.abs(((v / p) % 2 + 2) % 2 - 1);
    return Math.round(Math.min(32, groundY * 0.5) * (0.35 + 0.45 * (1 - tri(x, 37)) + 0.2 * (1 - tri(x + 11, 13))));
  }

  function tower(u, seed, minH, varH, w) {
    const b = Math.floor(u / w);
    const within = u - b * w;
    if (within >= w - 2) return [0, b, within];
    return [Math.round(minH + hash(b * 3.1 + seed) * varH), b, within];
  }

  // New zones roll in from the right: each layer has its own moving boundary
  function setZone(z) {
    if (z === zone) return;
    prevZone = zone;
    zone = z;
    zoneScroll = scroll;
  }

  function zoneAt(x, f) {
    if (prevZone === zone) return zone;
    return x >= W - (scroll - zoneScroll) * Math.max(f, 0.4) ? zone : prevZone;
  }

  function resize() {
    const r = canvas.getBoundingClientRect();
    PX = r.width < 600 ? 3 : 4;
    W = Math.max(1, Math.ceil(r.width / PX));
    H = Math.max(1, Math.ceil(r.height / PX));
    canvas.width = W * PX;
    canvas.height = H * PX;
    ctx.imageSmoothingEnabled = false;
    groundY = H - GROUND;
    scaleW = Math.min(1, Math.max(0.72, W / 300));
    hero.x = Math.round(Math.min(W * 0.12, 56));
    if (hero.onGround) hero.y = groundY - HH;

    // A calm night sky: a few soft white stars, the odd coloured one, slow twinkle
    stars = [];
    const n = Math.round(W * (groundY - 10) / 420);
    for (let i = 0; i < n; i++) {
      const tint = Math.random();
      stars.push({ x: Math.floor(rand(0, W)), y: Math.floor(rand(0, groundY - 16)), c: tint < 0.8 ? 0 : tint < 0.92 ? 4 : 1, p: rand(0, 6.28), s: rand(0.5, 1.4), big: Math.random() < 0.05 });
    }
    makeClouds();
    fireflies = Array.from({ length: Math.round(W / 60) }, () => ({ x: rand(0, W), y: rand(groundY - 30, groundY - 4), p: rand(0, 6.28), vx: rand(-4, 4), vy: rand(-3, 3) }));
    things = things.filter((o) => o.x < W + 10);
    buildPalette();
    seedWeather();
  }

  function makeClouds() {
    const k = weather.festive ? 'clear' : weather.kind;
    const per = { clear: weather.intensity > 0.3 ? 50 : 85, cloudy: 26, rain: 26, storm: 20, snow: 32, fog: 60, blossom: 80, aurora: 120 }[k] || 80;
    clouds = [];
    for (let j = 0; j < Math.max(2, Math.round(W / per)); j++) {
      const near = Math.random() < 0.4;
      clouds.push({ x: rand(-10, W), y: Math.floor(rand(2, groundY * (near ? 0.4 : 0.5))), w: Math.floor(rand(12, near ? 30 : 22)), v: rand(2, 5) * (near ? 1.6 : 1), near });
    }
  }

  // ---------- HUD ----------
  let msgTimer = 0;
  function setMsg(text, kind, ms) {
    if (!hud.msg) return;
    clearTimeout(msgTimer);
    hud.text.textContent = text;
    hud.msg.dataset.kind = kind || '';
    hud.text.style.animation = 'none';
    void hud.text.offsetWidth;
    hud.text.style.animation = '';
    if (ms) msgTimer = setTimeout(() => { if (mode === 'play' && !soft) setMsg('', ''); }, ms);
  }

  const POWER_NAMES = { star: 'Star', magnet: 'Magnet', double: 'x2 coins', rocket: 'Rocket', slow: 'Slow-mo' };
  let hudCache = '';
  function drawHud() {
    const power = Object.entries(powers).filter(([, v]) => v > 0).map(([k, v]) => `${POWER_NAMES[k]} ${Math.ceil(v)}`).join(' · ');
    const wxTag = mode === 'play' && fx.score > 1 ? `${(weather.festive ? live?.label : weather.label) || weather.kind} ×${fx.score}` : '';
    const key = [Math.floor(score), hi, runCoins, level, power, wxTag].join('|');
    if (key === hudCache) return;
    hudCache = key;
    if (hud.score) hud.score.textContent = pad(score);
    if (hud.hi) hud.hi.textContent = pad(hi);
    if (hud.coins) hud.coins.textContent = runCoins;
    if (hud.level) hud.level.textContent = level;
    if (hud.power) { hud.power.textContent = power; hud.power.hidden = !power; }
    if (hud.wx) { hud.wx.textContent = wxTag; hud.wx.hidden = !wxTag; }
  }

  // ---------- Control ----------
  const vel = () => speed * scaleW * (mode === 'play' ? fx.speed : 1) * (powers.slow > 0 ? 0.6 : 1);
  const rocketY = () => Math.max(6, groundY - 34);
  const has = (id) => mode === 'play' && N().has(id);

  function canGroundJump() {
    return hero.onGround || (!hero.fell && t - lastGround < COYOTE && hero.vy >= 0);
  }

  function jump() {
    if (hero.dead || powers.rocket > 0) return;
    if (canGroundJump()) {
      hero.vy = JUMP * (has('power:spring') ? 1.09 : 1);   // spring shoes: about 20% higher
      hero.onGround = false;
      lastGround = -9;
      bufferedAt = -1;
      if (mode === 'play') { N().sfx('jump'); dust(hero.x + 2, groundY - 1, 2); }
    } else if (mode === 'play' && airJumps > 0) {
      airJumps -= 1;
      hero.vy = JUMP_2 * (has('power:spring') ? 1.09 : 1);
      N().sfx('jump2');
      puff(hero.x + 4, hero.y + HH, '#fff1e8');
    } else if (mode === 'play') {
      bufferedAt = t;
    }
  }

  function release() {
    held = false;
    if (!hero.onGround && hero.vy < JUMP_CUT) hero.vy = JUMP_CUT;
  }

  const lasts = () => (N().has('power:lucky') ? 1.5 : 1);

  function start() {
    mode = 'play';
    speed = 42;
    score = 0;
    runCoins = 0;
    level = 1;
    combo = 0;
    things = [];
    sparks = [];
    floats = [];
    for (const k in powers) powers[k] = 0;
    nextThing = 1.1;
    soft = false;
    paused = false;
    hero.dead = false;
    hero.fell = false;
    hero.vy = 0;
    hero.onGround = true;
    hero.y = groundY - HH;
    hero.blink = 0;
    hero.land = 0;
    colors = heroColors(N().skin);
    shield = N().has('power:shield');
    airJumps = 0;
    prevZone = zone = 0;
    if (N().has('power:headstart')) powers.rocket = 3;
    if (document.activeElement === hud.start) hud.start.blur();
    stage.classList.add('is-playing');
    stage.classList.remove('is-over');
    setMsg(`Go! · ${ZONES[0].name}`, 'go', 900);
    N().sfx('start');
    N().music.tempo(150);
    N().music.play();
    N().unlock('hop');
    hudCache = '';
    drawHud();

    // If the playfield is partly off screen (under the sticky header or below the fold), bring it into view
    const r = canvas.getBoundingClientRect();
    const top = document.querySelector('.header')?.offsetHeight || 0;
    if (r.top < top - 4 || r.bottom > innerHeight + 4) scrollBy({ top: r.top - top, behavior: still ? 'auto' : 'smooth' });
    if (still) schedule(true);
  }

  function gameOver() {
    mode = 'over';
    overAt = t;
    hero.dead = true;
    soft = false;
    if (!hero.fell) { hero.vy = -80; hero.onGround = false; }
    shake = 0.35;
    flash = 0.08;
    freeze = 0.22;
    N().music.stop();
    N().sfx(hero.fell ? 'fall' : 'die');
    setTimeout(() => N().sfx('over'), 650);
    navigator.vibrate?.(90);
    stage.classList.remove('is-playing');
    stage.classList.add('is-over');
    if (hud.start) hud.start.textContent = 'Play again';

    const bonus = Math.floor(score / 100) * (N().has('power:piggy') ? 2 : 1);
    const best = score > hi;
    if (best) { hi = Math.floor(score); N().store.set('hi', hi); }
    if (bonus) N().earn(bonus);
    if (score >= 500) N().unlock('marathon');
    if (level >= 3) N().unlock('zones');

    const head = best && score > 0 ? 'New best' : 'Game over';
    setMsg(`${head} · ${pad(score)} · ${ZONES[zone].name} · +${runCoins + bonus} coins`, 'over');
    if (best && score > 50) {
      const r = canvas.getBoundingClientRect();
      setTimeout(() => N().confetti(r.left + r.width / 2, r.top + r.height / 2), 300);
    }
    hudCache = '';
    drawHud();
  }

  // Scrolling away or switching apps mid-run holds the game until you come back and tap
  function softPause() {
    if (mode !== 'play' || paused) return;
    paused = true;
    soft = true;
    held = false;
    down = false;
    N().music.stop();
    setMsg('Paused · tap or press Space to continue', 'pause');
  }

  function resumeSoft() {
    paused = false;
    soft = false;
    last = 0;
    N().music.play();
    setMsg('', '');
    schedule();
  }

  function act() {
    if (soft) { resumeSoft(); return; }
    if (mode === 'play') { held = true; jump(); return; }
    if (mode === 'over' && t - overAt < 0.7) return;
    start();
    held = true;
  }

  // ---------- Spawning ----------
  function addObst(name, x, extra = {}) {
    const rows = frames(name)[0];
    const o = { kind: 'obst', s: name, x, w: rows[0].length, h: rows.length, v: 0, ...extra };
    if (o.y === undefined) o.y = groundY - o.h;
    things.push(o);
    return o;
  }

  function blockFor() {
    if ((holiday === 'christmas' || holiday === 'newyear') && Math.random() < 0.55) return 'present';
    if (holiday === 'halloween' && Math.random() < 0.55) return 'pumpkin';
    return ZONES[zone].block;
  }

  function flyerFor() {
    const z = ZONES[zone];
    if (z.flyer === 'drone') return 'drone';
    if (holiday === 'halloween' || dark) return 'bat';
    return z.flyer;
  }

  function addTall(x) {
    const z = ZONES[zone];
    if (z.tall) { addObst(z.tall, x); return; }
    const b = blockFor();
    const h = frames(b)[0].length;
    addObst(b, x);
    addObst(b, x, { y: groundY - h * 2 });
  }

  function pitAt(x) {
    return things.find((o) => o.kind === 'pit' && x > o.x + 1 && x < o.x + o.w - 1);
  }

  function addCoins(x, baseY, count, arc) {
    for (let i = 0; i < count; i++) {
      const lift = arc ? Math.round(Math.sin((i / Math.max(1, count - 1)) * Math.PI) * arc) : 0;
      things.push({ kind: 'coin', x: x + i * 7, y: baseY - lift, w: 4, h: 4 });
    }
  }

  function spawnDemo() {
    const r = Math.random();
    const x = W + 4;
    const z = ZONES[zone];
    if (r < 0.3) addObst(blockFor(), x);
    else if (r < 0.42) things.push({ kind: 'pit', x, w: 14 });
    else if (r < 0.52 && z.tall) addObst(z.tall, x);
    else if (r < 0.6 && z.roller) addObst(z.roller, x, { v: 14, roll: true });
    else addCoins(x, groundY - (Math.random() < 0.5 ? 22 : 9), Math.floor(rand(2, 5)), 2);
    nextThing = rand(1.4, 3.0);
  }

  function spawnPlay() {
    const x = W + 4;
    const z = ZONES[zone];
    if (powers.rocket > 0) {
      // Rocket: a coin highway at flying height
      addCoins(x, rocketY() + 3, 6, 0);
      nextThing = 0.55;
      return;
    }
    const powered = Object.values(powers).some((v) => v > 0);
    const options = [
      ['block', 30],
      ['coins', has('power:treasure') ? 36 : 24],
      ['blockCoins', score > 30 ? 12 : 0],
      ['pit', score > 40 ? 14 : 0],
      ['tall', score > 80 ? 13 : 0],
      ['roller', score > 120 && z.roller ? 11 : 0],
      ['flyer', score > 150 ? 12 : 0],
      ['qblock', score > 60 && !powered ? (N().has('power:lucky') ? 13 : 7) : 0],
    ];
    let roll = Math.random() * options.reduce((s, o) => s + o[1], 0);
    const pick = options.find((o) => (roll -= o[1]) < 0)[0];
    let gap = 0;

    if (pick === 'block') addObst(blockFor(), x);
    if (pick === 'tall') addTall(x);
    if (pick === 'blockCoins') {
      addObst(blockFor(), x + 10);
      addCoins(x, groundY - 16, 4, 6);
    }
    if (pick === 'pit') {
      const w = Math.round(rand(12, 15 + Math.min(5, level)));
      things.push({ kind: 'pit', x, w });
      addCoins(x + Math.round(w / 2) - 2, groundY - 18, 1, 0);
      gap = 0.25;
    }
    if (pick === 'roller') { addObst(z.roller, x, { v: 16 + Math.min(level, 8) * 2, roll: true }); gap = 0.3; }
    // Flyers come in at jump height: stay on the ground
    if (pick === 'flyer') addObst(flyerFor(), x, { y: groundY - HH - 8, v: 12 + Math.min(level, 8) * 2, fly: true, wob: rand(0, 6) });
    if (pick === 'coins') addCoins(x, groundY - (Math.random() < 0.5 ? 20 : 9), Math.floor(rand(3, 7)) + (has('power:treasure') ? 2 : 0), 5);
    if (pick === 'qblock') things.push({ kind: 'qblock', x, y: groundY - 24, w: 8, h: 8 });

    // Always leave room to land and jump again
    nextThing = gap + Math.max(0.85, rand(1.0, 1.85) - Math.min(0.45, (speed - 42) / 130));
  }

  // ---------- Particles ----------
  function puff(x, y, c, n = 6) {
    for (let i = 0; i < n; i++) sparks.push({ x, y, vx: rand(-25, 25), vy: rand(-20, 5), life: rand(0.2, 0.4), c });
  }

  function dust(x, y, n = 1) {
    for (let i = 0; i < n; i++) sparks.push({ x: x + rand(-1, 1), y, vx: rand(-18, -6), vy: rand(-12, -4), life: rand(0.15, 0.3), c: pal.dust, g: 20 });
  }

  function burst(x, y, c = '#ffec27') {
    for (let i = 0; i < 4; i++) sparks.push({ x, y, vx: rand(-22, 22), vy: rand(-34, -10), life: rand(0.2, 0.4), c: i % 2 ? c : '#fff1e8' });
  }

  function float(x, y, text, c = '#ffec27') {
    floats.push({ x, y, text, c, life: 0.8 });
  }

  function newDrop(y) {
    const k = weather.kind;
    if (k === 'rain' || k === 'storm') return { k: 'r', x: rand(0, W + 50), y, vx: k === 'storm' ? -70 : -35, vy: rand(170, 230) };
    if (k === 'snow') return { k: 's', x: rand(0, W + 20), y, vx: -6, vy: rand(9, 20), p: rand(0, 6.28), big: Math.random() < 0.25 };
    return null;
  }

  // Start with about as many drops as the steady fall holds, so the first seconds aren't busier
  function seedWeather() {
    drops = [];
    const k = weather.kind;
    const n = k === 'rain' || k === 'storm' ? W * 0.2 * weather.intensity : k === 'snow' ? W * 0.3 * weather.intensity : 0;
    for (let i = 0; i < n; i++) { const d = newDrop(rand(0, groundY)); if (d) drops.push(d); }
  }

  function spawnWeather(dt) {
    const k = weather.kind;
    const I = weather.intensity || 0.6;
    let rate = 0;
    if (k === 'rain') rate = W * 1.0 * I;
    if (k === 'storm') rate = W * 1.6;
    if (k === 'snow') rate = W * 0.12 * I;
    let n = rate * dt;
    while (n > 0) { if (Math.random() < n) { const d = newDrop(-3); if (d) drops.push(d); } n -= 1; }

    // Drifting petals in spring or with the blossom charm, leaves in autumn
    const dry = k !== 'rain' && k !== 'storm' && k !== 'snow';
    const petals = k === 'blossom' ? W * 0.06 : season === 'spring' && dry ? W * 0.012 : 0;
    const leaves = season === 'autumn' && dry ? W * 0.012 : 0;
    if (Math.random() < petals * dt) drops.push({ k: 'p', x: rand(0, W + 30), y: -2, vx: rand(-14, -6), vy: rand(8, 16), p: rand(0, 6.28), c: Math.random() < 0.7 ? '#ff77a8' : '#fff1e8' });
    if (Math.random() < leaves * dt) drops.push({ k: 'l', x: rand(0, W + 30), y: -2, vx: rand(-14, -6), vy: rand(10, 18), p: rand(0, 6.28), c: ['#ffa300', '#ff004d', '#ffec27', '#ab5236'][(Math.random() * 4) | 0] });
  }

  function strike() {
    // Lightning: a bolt, a flash, a rumble. During a run it can set a patch of ground on fire.
    const x = Math.round(rand(W * 0.55, W * 0.92));
    const pts = [[x + rand(-6, 6), 0]];
    let y = 0, bx = pts[0][0];
    while (y < groundY) { y += rand(3, 7); bx += rand(-4, 4); pts.push([bx, Math.min(groundY, y)]); }
    pts[pts.length - 1][0] = x;
    bolt = { pts, life: 0.22 };
    flash = Math.max(flash, 0.12);
    setTimeout(() => N().sfx('thunder'), 250);
    if (mode === 'play' && score > 40 && !things.some((o) => o.kind !== 'coin' && Math.abs(o.x - x) < 22)) {
      addObst('fire', x - 3);
      puff(x, groundY - 2, '#ffa300', 10);
    }
  }

  const overlap = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

  function givePower() {
    const kinds = ['star', 'magnet', 'double', 'rocket', 'slow'];
    const k = kinds[(Math.random() * kinds.length) | 0];
    powers[k] = { star: 5, magnet: 8, double: 8, rocket: 3.5, slow: 6 }[k] * lasts();
    setMsg({ star: 'Star power!', magnet: 'Coin magnet!', double: 'Double coins!', rocket: 'Rocket!', slow: 'Slow motion!' }[k], 'power', 1100);
    N().sfx('power');
    if (k === 'slow') N().music.tempo(Math.round((150 + (level - 1) * 8) * 0.7));
    flash = 0.05;
  }

  function hurt() {
    if (powers.star > 0 || powers.rocket > 0 || hero.blink > 0) return false;
    if (shield) {
      shield = false;
      hero.blink = 1.2;
      shake = 0.2;
      N().sfx('hit');
      puff(hero.x + 4, hero.y + 4, '#29adff');
      return false;
    }
    gameOver();
    return true;
  }

  // ---------- Update ----------
  function update(dt) {
    t += dt;
    if (freeze > 0) { freeze -= dt; return; }   // hit-stop on death
    if (shake > 0) shake -= dt;
    if (flash > 0) flash -= dt;
    if (hero.blink > 0) hero.blink -= dt;
    const hadRocket = powers.rocket > 0;
    const hadSlow = powers.slow > 0;
    for (const k in powers) if (powers[k] > 0) powers[k] = Math.max(0, powers[k] - dt);
    if (hadRocket && powers.rocket === 0) { hero.blink = 1.2; hero.vy = 0; }
    if (hadSlow && powers.slow === 0) N().music.tempo(150 + (level - 1) * 8);

    const moving = mode !== 'over';
    const v = vel();
    if (mode === 'play') {
      speed = Math.min(110, speed + dt * 1.3);
      score += speed * dt * 0.25 * fx.score;
      const lv = 1 + Math.floor(score / 250);
      if (lv > level) {
        level = lv;
        setZone((level - 1) % ZONES.length);
        setMsg(`Level ${level} · ${ZONES[zone].name}`, 'level', 1300);
        N().sfx('level');
        N().music.tempo(150 + (level - 1) * 8);
        speed = Math.min(110, speed + 4);
      }
    } else if (mode === 'demo' && !still) {
      // The demo tours every zone
      demoZoneT += dt;
      if (demoZoneT > 14) { demoZoneT = 0; setZone((zone + 1) % ZONES.length); }
    }
    if (moving) scroll += v * dt;
    if (prevZone !== zone && (scroll - zoneScroll) * 0.4 > W + 20) prevZone = zone;

    // Hero
    const cx = hero.x + 4;
    if (powers.rocket > 0 && !hero.dead) {
      hero.onGround = false;
      hero.vy = 0;
      hero.y += (rocketY() - hero.y) * Math.min(1, dt * 5);
      if (Math.random() < 0.6) sparks.push({ x: hero.x + rand(2, 5), y: hero.y + HH, vx: -v * 0.6, vy: rand(10, 30), life: rand(0.15, 0.3), c: Math.random() < 0.5 ? '#ffa300' : '#ffec27', g: 0 });
    } else {
      if (hero.onGround && !hero.dead && pitAt(cx)) {
        hero.onGround = false;
        hero.vy = 0;
        lastGround = t;
      }
      if (!hero.onGround) {
        // Rise, hang briefly at the top while jump is held, then drop a little faster
        let g = hero.vy < 0 ? RISE : FALL;
        if (held && Math.abs(hero.vy) < APEX_V && !hero.dead) g *= APEX;
        if (down && hero.vy > -20) g = FAST_FALL;
        hero.vy = Math.min(hero.vy + g * (mode === 'play' ? fx.gravity : 1) * dt, down ? MAX_FALL * 1.4 : MAX_FALL);
        if (held && hero.vy > GLIDE && has('power:glider') && !hero.dead) hero.vy = GLIDE;
        hero.y += hero.vy * dt;
        const floor = groundY - HH;
        const overPit = pitAt(cx);
        if (!hero.dead && hero.y >= floor && !overPit && !hero.fell) {
          const impact = hero.vy;
          hero.y = floor;
          hero.vy = 0;
          hero.onGround = true;
          lastGround = t;
          if (impact > 60) hero.land = LAND_T;
          if (mode === 'play') {
            airJumps = N().has('power:double-jump') ? 1 : 0;
            dust(hero.x + 4, groundY - 1, impact > 120 ? 3 : 2);
            // Jump buffering: a press just before touching down jumps right away
            if (t - bufferedAt < BUFFER) { jump(); if (!held) release(); }
          }
        } else if (!hero.dead && overPit && hero.y > floor + 3) {
          hero.fell = true;
          if (mode === 'play' && !powers.star && !shield && hero.blink <= 0) gameOver();
          else if (mode === 'play') {
            // Star, shield or a fresh landing from a rocket bounces you out of a pit
            if (!powers.star && hero.blink <= 0) shield = false;
            hero.fell = false;
            hero.vy = JUMP * 1.1;
            hero.blink = Math.max(hero.blink, 1);
            N().sfx('hit');
          } else {
            hero.fell = false;
            hero.vy = JUMP;
          }
        }
      } else if (mode === 'play') {
        // A puff of dust every few steps, not a constant stream
        dustT -= dt;
        if (dustT <= 0) { dust(hero.x + 1, groundY - 1); dustT = 0.3; }
      }
    }
    if (hero.land > 0) hero.land -= dt;

    // Trail from the shop
    const tr = TRAILS[N().trail];
    if (tr && tr.colors.length && !hero.dead && moving && !still) {
      const id = N().trail;
      if (id === 'rainbow') {
        tr.colors.forEach((c, i) => trail.push({ x: hero.x + 1, y: Math.round(hero.y) + 2 + i, vx: -v, vy: 0, life: 0.35, c, w: 2 }));
      } else if (Math.random() < 0.8) {
        const c = tr.colors[(Math.random() * tr.colors.length) | 0];
        trail.push({ x: hero.x + rand(0, 2), y: hero.y + rand(2, HH - 1), vx: -v * rand(0.7, 1), vy: id === 'ember' ? -rand(10, 25) : rand(-6, 6), life: rand(0.3, 0.55), c, w: 1 });
      }
    }

    if (moving) {
      nextThing -= dt;
      if (nextThing <= 0) (mode === 'play' ? spawnPlay : spawnDemo)();
    }

    // Demo autopilot hops everything on the ground
    if (mode === 'demo' && hero.onGround) {
      for (const o of things) {
        if (o.kind === 'obst' && !o.fly) {
          const dx = o.x - (hero.x + 7);
          if (dx > 0 && dx < (v + o.v) * 0.2) { jump(); break; }
        } else if (o.kind === 'pit') {
          const dx = o.x - (hero.x + 5);
          if (dx > -2 && dx < v * 0.1 + 2) { jump(); break; }
        }
      }
    }

    const box = { x: hero.x + 1, y: hero.y + 1, w: 6, h: HH - 1 };
    const magnet = mode === 'play' && (powers.magnet > 0 || N().has('power:magnet'));
    for (let i = things.length - 1; i >= 0; i--) {
      const o = things[i];
      if (moving) o.x -= (v + (o.v || 0)) * dt;
      if (o.fly) o.y += Math.sin(t * 6 + o.wob) * 6 * dt;

      if (o.kind === 'coin') {
        const reach = powers.magnet > 0 ? 40 : 22;
        if (magnet && Math.abs(o.x - hero.x) < reach && Math.abs(o.y - hero.y) < 30) {
          o.x += (hero.x + 2 - o.x) * Math.min(1, dt * 9);
          o.y += (hero.y + 4 - o.y) * Math.min(1, dt * 9);
        }
        if (!hero.dead && overlap(box, o)) {
          o.got = true;
          burst(o.x + 2, o.y + 2);
          if (mode === 'play') {
            combo = t - lastCoin < (has('power:combo') ? 1.5 : 0.75) ? combo + 1 : 1;
            lastCoin = t;
            const mult = combo >= 10 ? 3 : combo >= 5 ? 2 : 1;
            const value = powers.double > 0 ? 2 : 1;
            runCoins += value;
            score += 10 * mult * fx.score;
            N().earn(value);
            N().sfx('coin', combo);
            float(o.x, o.y - 2, mult > 1 ? `+${10 * mult}x${mult}` : '+10');
            if (combo === 5 || combo === 10) setMsg(`Combo x${mult}`, 'combo', 700);
            if (runCoins >= 10) N().unlock('coins');
          }
        }
      } else if (o.kind === 'qblock') {
        if (!hero.dead && mode === 'play' && overlap(box, o)) {
          o.got = true;
          burst(o.x + 4, o.y + 4, '#ffa300');
          float(o.x, o.y - 4, '+50', '#ff77a8');
          score += 50;
          givePower();
        }
      } else if (o.kind === 'obst' && mode === 'play' && !hero.dead && overlap(box, { x: o.x + 1, y: o.y + 1, w: o.w - 2, h: o.h - 1 })) {
        if (powers.star > 0 || powers.rocket > 0) {
          // Star power and rockets smash through
          o.got = true;
          burst(o.x + 3, o.y + 3, '#ff004d');
          float(o.x, o.y - 3, '+25', '#ff77a8');
          score += 25;
          shake = 0.1;
          N().sfx('stomp');
        } else {
          hurt();
        }
      }

      if (o.x < -(o.w || 12) - 4 || o.got) things.splice(i, 1);
    }

    for (let s = sparks.length - 1; s >= 0; s--) {
      const p = sparks[s];
      p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += (p.g ?? 120) * dt;
      if (p.life <= 0) sparks.splice(s, 1);
    }
    for (let s = trail.length - 1; s >= 0; s--) {
      const p = trail[s];
      p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.life <= 0) trail.splice(s, 1);
    }
    for (let f = floats.length - 1; f >= 0; f--) {
      floats[f].life -= dt;
      floats[f].y -= 14 * dt;
      if (floats[f].life <= 0) floats.splice(f, 1);
    }

    // Weather
    spawnWeather(dt);
    const drift = moving ? v : 0;
    for (let i = drops.length - 1; i >= 0; i--) {
      const d = drops[i];
      if (d.k === 'r') {
        d.x += (d.vx - drift * 0.3) * dt; d.y += d.vy * dt;
        if (d.y >= groundY) {
          if (Math.random() < 0.1) sparks.push({ x: d.x, y: groundY - 1, vx: rand(-15, 15), vy: rand(-30, -15), life: 0.15, c: pal.rain });
          drops.splice(i, 1);
          continue;
        }
      } else {
        d.p += dt * 2;
        d.x += (d.vx + Math.sin(d.p) * (d.k === 's' ? 6 : 10) - drift * 0.4) * dt;
        d.y += d.vy * dt;
        if (d.y >= groundY + 1) { drops.splice(i, 1); continue; }
      }
      if (d.x < -10) drops.splice(i, 1);
    }

    if (weather.kind === 'storm' && !still) {
      nextBolt -= dt;
      if (nextBolt <= 0) { strike(); nextBolt = rand(3.5, 8); }
    }
    if (bolt) { bolt.life -= dt; if (bolt.life <= 0) bolt = null; }

    // Fireworks on New Year and Diwali
    if ((holiday === 'newyear' || holiday === 'diwali') && !still) {
      nextFw -= dt;
      if (nextFw <= 0) {
        fireworks.push({ x: rand(W * 0.15, W * 0.9), y: groundY - 10, vy: -rand(70, 95), top: rand(6, groundY * 0.45), c: ['#ff004d', '#ffec27', '#29adff', '#00e436', '#ff77a8', '#ffa300'][(Math.random() * 6) | 0], bits: null });
        nextFw = rand(1.2, 2.6);
      }
      for (let i = fireworks.length - 1; i >= 0; i--) {
        const f = fireworks[i];
        if (!f.bits) {
          f.y += f.vy * dt;
          if (f.y <= f.top) {
            f.bits = Array.from({ length: 22 }, (_, j) => { const a = (j / 22) * Math.PI * 2, s = rand(22, 40); return { x: f.x, y: f.y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: rand(0.8, 1.3) }; });
          }
        } else {
          let alive = 0;
          for (const b of f.bits) { b.life -= dt; b.x += b.vx * dt; b.y += b.vy * dt; b.vy += 30 * dt; b.vx *= 0.98; if (b.life > 0) alive++; }
          if (!alive) fireworks.splice(i, 1);
        }
      }
    }

    // Ambient life: birds by day, fireflies on warm nights
    if (!dark && (weather.kind === 'clear' || weather.kind === 'cloudy' || weather.kind === 'blossom') && !weather.festive) {
      nextBirds -= dt;
      if (nextBirds <= 0) {
        const y = rand(6, groundY * 0.4);
        const n = 2 + ((Math.random() * 3) | 0);
        for (let i = 0; i < n; i++) birds.push({ x: W + 4 + i * 5, y: y + (i % 2) * 3 + i, p: rand(0, 6), v: rand(9, 13) });
        nextBirds = rand(8, 16);
      }
    }
    for (let i = birds.length - 1; i >= 0; i--) {
      const b = birds[i];
      b.x -= (b.v + drift * 0.15) * dt;
      if (b.x < -6) birds.splice(i, 1);
    }
    for (const f of fireflies) {
      f.vx += rand(-10, 10) * dt; f.vy += rand(-10, 10) * dt;
      f.vx = Math.max(-5, Math.min(5, f.vx)); f.vy = Math.max(-4, Math.min(4, f.vy));
      f.x += (f.vx - drift * 0.5) * dt; f.y += f.vy * dt;
      if (f.x < -2) f.x = W + 2;
      if (f.x > W + 3) f.x = -1;
      f.y = Math.max(groundY - 32, Math.min(groundY - 3, f.y));
    }

    nextShot -= dt;
    if (dark && nextShot <= 0 && !shooting && skyClear()) {
      shooting = { x: rand(W * 0.3, W), y: rand(0, groundY * 0.3), life: 0.9 };
      nextShot = rand(10, 20);
    }
    if (shooting) {
      shooting.x -= 110 * dt; shooting.y += 55 * dt; shooting.life -= dt;
      if (shooting.life <= 0) shooting = null;
    }

    for (const cl of clouds) {
      cl.x -= (cl.v + (cl.near ? drift * 0.05 : 0)) * dt;
      if (cl.x + cl.w < -2) { cl.x = W + rand(0, 20); cl.y = Math.floor(rand(2, groundY * (cl.near ? 0.4 : 0.5))); }
    }

    if (mode === 'play') drawHud();
  }

  const skyClear = () => !['rain', 'storm', 'fog', 'cloudy'].includes(weather.kind) && !(weather.kind === 'snow' && !weather.festive);

  // ---------- Draw ----------
  function cloud(x, y, w, fill, shade) {
    x = q(x);
    const a = Math.floor(w * 0.18), b = Math.floor(w * 0.5);
    ctx.fillStyle = shade;
    ctx.fillRect(x + 1, y + 4, w - 2, 2);
    ctx.fillStyle = fill;
    ctx.fillRect(x, y + 2, w, 3);
    ctx.fillRect(x + 2, y + 1, b - 1, 1);
    ctx.fillRect(x + a + 1, y, Math.max(2, Math.floor(w * 0.22)), 1);
    ctx.fillRect(x + b, y + 1, Math.floor(w * 0.32), 1);
    ctx.fillRect(x + b + 1, y, Math.max(2, Math.floor(w * 0.16)), 1);
  }

  // Tiny 3x5 pixel font for score pop-ups
  function text(str, x, y, c) {
    let cx = Math.round(x);
    for (const ch of str) {
      const g = FONT[ch];
      if (g) {
        drawSprite(ctx, g, cx + 1, Math.round(y) + 1, { '#': '#1d2b53' });
        drawSprite(ctx, g, cx, Math.round(y), { '#': c });
      }
      cx += 4;
    }
  }

  function disc(cx, cy, r, c, alpha = 1) {
    ctx.globalAlpha = alpha;
    ctx.fillStyle = c;
    for (let y = -r; y <= r; y++) {
      const w = Math.round(Math.sqrt(r * r - y * y));
      ctx.fillRect(cx - w, cy + y, w * 2 + 1, 1);
    }
    ctx.globalAlpha = 1;
  }

  function drawSky() {
    if (skyCanvas) ctx.drawImage(skyCanvas, 0, 0);
    const k = weather.kind;

    // Northern lights: the aurora charm, or winter nights far north/south
    if (dark && (k === 'aurora' || (season === 'winter' && Math.abs(lat) > 55 && skyClear()))) {
      for (let x = 0; x < W; x++) {
        const y0 = Math.round(groundY * 0.12 + Math.sin(x / 17 + t * 0.4) * 4 + Math.sin(x / 7 + t * 0.9) * 2);
        const h = 6 + Math.round(3 + Math.sin(x / 9 + t * 0.7) * 3);
        ctx.globalAlpha = 0.16 + 0.1 * Math.sin(x / 13 + t);
        ctx.fillStyle = '#00e436';
        ctx.fillRect(x, y0, 1, h);
        ctx.fillStyle = '#ff77a8';
        ctx.fillRect(x, y0 - 2, 1, 2);
      }
      ctx.globalAlpha = 1;
    }

    if (dark) {
      // Stars fade softly in and out instead of blinking on and off
      const show = skyClear() ? 1 : k === 'cloudy' ? 0.3 : 0;
      for (let i = 0; i < stars.length * show; i++) {
        const st = stars[i];
        const on = Math.sin(t * st.s + st.p);
        ctx.globalAlpha = 0.3 + 0.45 * (on + 1) / 2;
        ctx.fillStyle = ['#fff1e8', '#ffec27', '#29adff', '#ff77a8', '#c2c3c7'][st.c];
        ctx.fillRect(st.x, st.y, 1, 1);
        if (st.big && on > 0.85) { ctx.globalAlpha = 0.35; ctx.fillRect(st.x - 1, st.y, 3, 1); ctx.fillRect(st.x, st.y - 1, 1, 3); }
      }
      ctx.globalAlpha = 1;
      if (shooting) {
        for (let j = 0; j < 7; j++) {
          ctx.globalAlpha = Math.max(0, 1 - j / 7) * Math.min(1, shooting.life * 2);
          ctx.fillStyle = j ? '#fff1e8' : '#ffec27';
          ctx.fillRect(Math.round(shooting.x + j * 2), Math.round(shooting.y - j), 1, 1);
        }
        ctx.globalAlpha = 1;
      }
      if (k !== 'storm' && k !== 'rain') {
        const mx = W - 22, my = W < 200 ? 15 : 6;   // phones: below the score line
        disc(mx + 3, my + 3, 9, '#fff1e8', 0.06);
        disc(mx + 3, my + 3, 6, '#fff1e8', 0.08);
        if (pal.moon) { disc(mx + 3, my + 3, 5, pal.moon); ctx.fillStyle = '#ab5236'; ctx.fillRect(mx + 1, my + 2, 2, 1); ctx.fillRect(mx + 4, my + 5, 1, 1); }
        else drawSprite(ctx, MOON, mx, my);
      }
    } else if (k === 'clear' || k === 'blossom' || k === 'aurora' || k === 'cloudy' || weather.festive) {
      const sx = W - 26, sy = W < 200 ? 15 : 5;
      const pulse = still ? 0 : Math.round(Math.sin(t * 2));
      disc(sx + 4, sy + 4, 12 + pulse, '#fff6c0', k === 'cloudy' ? 0.08 : 0.14);
      disc(sx + 4, sy + 4, 8, '#fff6c0', k === 'cloudy' ? 0.1 : 0.2);
      drawSprite(ctx, SUN, sx, sy);
    }

    for (const cl of clouds) if (!cl.near) cloud(cl.x, cl.y, cl.w, pal.cloud[0], pal.cloud[1]);

    for (const f of fireworks) {
      if (!f.bits) { ctx.fillStyle = '#fff1e8'; ctx.fillRect(Math.round(f.x), Math.round(f.y), 1, 2); continue; }
      for (const b of f.bits) {
        if (b.life <= 0) continue;
        ctx.globalAlpha = Math.min(1, b.life * 1.5);
        ctx.fillStyle = b.life > 0.5 ? f.c : '#fff1e8';
        ctx.fillRect(Math.round(b.x), Math.round(b.y), 1, 1);
      }
      ctx.globalAlpha = 1;
    }

    ctx.fillStyle = dark ? '#c2c3c7' : '#1d2b53';
    for (const b of birds) {
      const up = Math.floor(t * 6 + b.p) % 2;
      const x = q(b.x), y = Math.round(b.y);
      ctx.globalAlpha = 0.65;
      ctx.fillRect(x, y + up, 1, 1); ctx.fillRect(x + 1, y + 1, 1, 1); ctx.fillRect(x + 2, y + up, 1, 1);
    }
    ctx.globalAlpha = 1;
  }

  // Each parallax layer is sampled on whole art pixels, then slid by the leftover fraction
  // so it glides at its own speed instead of stepping.
  function slide(f) {
    const at = scroll * f;
    const whole = Math.floor(at);
    ctx.save();
    ctx.translate(-q(at - whole), 0);
    return whole;
  }

  function drawTerrain() {
    const capH = Math.min(32, groundY * 0.5);
    const mtn = slide(0.1);
    for (let x = 0; x <= W; x++) {
      const hm = peak(x + mtn);
      ctx.fillStyle = pal.mtn;
      ctx.fillRect(x, groundY - hm, 1, hm);
      if (hm > capH * pal.capAt) { ctx.fillStyle = pal.mtnCap; ctx.fillRect(x, groundY - hm, 1, Math.max(2, Math.round((hm - capH * pal.capAt) * 0.8))); }
    }
    ctx.restore();

    // Far layer: hills with trees, dunes with cacti, or a city skyline
    const far = slide(0.25);
    for (let x = 0; x <= W; x++) {
      const z = zoneAt(x, 0.25);
      const p = zp[z];
      if (ZONES[z].far === 'city') {
        const [h, b, within] = tower(x + far, 1, 8, Math.min(18, groundY * 0.45), 11);
        if (!h) continue;
        ctx.fillStyle = p.far;
        ctx.fillRect(x, groundY - h, 1, h);
        if (within % 3 === 1 && within < 8) {
          for (let wy = groundY - h + 2; wy < groundY - 2; wy += 3) {
            if (hash(b * 7.3 + wy * 1.7 + within) > (dark ? 0.5 : 0.75)) { ctx.fillStyle = p.win[(b + wy) % 3]; ctx.fillRect(x, wy, 1, 1); }
          }
        }
      } else {
        const sand = ZONES[z].ground === 'sand';
        const hf = sand ? Math.round(Math.min(18, groundY * 0.36) + 4 * Math.sin((x + far) / 31)) : hill(x + far, 1.7, 7, Math.min(22, groundY * 0.42));
        ctx.fillStyle = p.far;
        ctx.fillRect(x, groundY - hf, 1, hf);
      }
    }
    // Trees sit on the far hills
    const S = 7;
    for (let k = Math.floor(far / S) - 2; k <= Math.floor((far + W) / S) + 1; k++) {
      const ax = Math.round(k * S + hash(k + 50) * 3 - far);
      const z = zoneAt(ax, 0.25);
      const type = ZONES[z].far;
      if (type === 'city') continue;
      const chance = { round: 0.4, pine: 0.78, cactus: 0.1, snowpine: 0.66 }[type];
      if (hash(k) > chance) continue;
      let rows = TREES[type];
      if (type === 'round') {
        if (temperate && season === 'winter') rows = TREES.bare;
        else if (season === 'spring' || weather.kind === 'blossom') rows = TREES.blossom;
      }
      if (type === 'pine' && pal.snowy) rows = TREES.snowpine;
      const sand = ZONES[z].ground === 'sand';
      const hf = sand ? Math.round(Math.min(18, groundY * 0.36) + 4 * Math.sin((ax + far) / 31)) : hill(ax + far, 1.7, 7, Math.min(22, groundY * 0.42));
      const tc = zp[z].tree;
      // Autumn trees come in mixed colours
      const colorsT = type === 'round' && season === 'autumn' ? { ...tc, a: [tc.a, mix(tc.a, '#ffec27', 0.4), mix(tc.a, '#ff004d', 0.35)][k % 3] } : tc;
      blit(rows, ax - 3, groundY - hf - rows.length + 2, colorsT, `${type}:${rows === TREES.blossom ? 'b' : rows === TREES.bare ? 'w' : rows === TREES.snowpine ? 's' : 'n'}:${z}:${type === 'round' && season === 'autumn' ? k % 3 : 0}`);
    }
    ctx.restore();

    // Near layer
    const near = slide(0.6);
    for (let x = 0; x <= W; x++) {
      const z = zoneAt(x, 0.6);
      const p = zp[z];
      if (ZONES[z].far === 'city') {
        const [h, b, within] = tower(x + near, 7, 4, Math.min(10, groundY * 0.25), 16);
        if (!h) continue;
        ctx.fillStyle = p.near;
        ctx.fillRect(x, groundY - h, 1, h);
        if (dark && within % 4 === 2 && within < 12 && hash(b * 2.1 + within) > 0.45) { ctx.fillStyle = p.win[b % 3]; ctx.fillRect(x, groundY - h + 2, 1, 1); }
      } else {
        const hn = hill(x + near, 4.1, 4, Math.min(11, groundY * 0.22));
        ctx.fillStyle = p.near;
        ctx.fillRect(x, groundY - hn, 1, hn);
        if (pal.snowy && ZONES[z].ground !== 'sand') { ctx.fillStyle = p.nearCap; ctx.fillRect(x, groundY - hn, 1, 1); }
      }
    }
    ctx.restore();
    for (const cl of clouds) if (cl.near) cloud(cl.x, cl.y, cl.w, pal.cloud[0], pal.cloud[1]);
  }

  function groundStrip(x0, x1, p, road) {
    if (x1 <= x0) return;
    ctx.fillStyle = p.top;
    ctx.fillRect(x0, groundY, x1 - x0, 1);
    ctx.fillStyle = p.top2;
    ctx.fillRect(x0, groundY + 1, x1 - x0, 1);
    ctx.fillStyle = p.dirt;
    ctx.fillRect(x0, groundY + 2, x1 - x0, GROUND - 2);
    ctx.fillStyle = p.dots;
    const g = q(scroll % 8);
    for (let d = -g; d < x1; d += 8) {
      if (d + 6 < x0) continue;
      if (road) { if (d >= x0 && d + 3 <= x1) ctx.fillRect(d, groundY + 3, 3, 1); }
      else { if (d + 2 >= x0 && d + 2 < x1) ctx.fillRect(d + 2, groundY + 3, 1, 1); if (d + 6 >= x0 && d + 6 < x1) ctx.fillRect(d + 6, groundY + 5, 1, 1); }
    }
  }

  function drawGround() {
    // Where the new zone's ground starts; off the left edge once it has fully rolled in
    const front = prevZone === zone ? -99 : q(W - (scroll - zoneScroll));
    const edge = Math.max(0, Math.min(W, front));
    groundStrip(0, edge, zp[prevZone], ZONES[prevZone].ground === 'road');
    groundStrip(edge, W, zp[zone], ZONES[zone].ground === 'road');

    // Grass tufts, flowers, pebbles, puddles
    const S = 6, s0 = Math.floor(scroll);
    const flowers = { spring: ['#ff77a8', '#fff1e8', '#ffec27'], summer: ['#ffec27', '#ffa300'], monsoon: ['#fff1e8'], autumn: ['#ffa300', '#ab5236'], winter: [] }[season];
    for (let k = Math.floor(s0 / S) - 1; k <= Math.floor((s0 + W) / S) + 1; k++) {
      const x = q(k * S + hash(k + 9) * 4 - scroll);
      const z = zoneAt(x, 1);
      const gtype = ZONES[z].ground;
      const h = hash(k);
      if (gtype === 'grass' && !pal.snowy) {
        if (h < 0.35) { ctx.fillStyle = zp[z].top2; ctx.fillRect(x, groundY - 1, 1, 1); if (h < 0.12) ctx.fillRect(x + 1, groundY - 2, 1, 2); }
        else if (h < 0.47 && flowers.length) { ctx.fillStyle = zp[z].top2; ctx.fillRect(x, groundY - 1, 1, 1); ctx.fillStyle = flowers[k % flowers.length]; ctx.fillRect(x, groundY - 2, 1, 1); }
      } else if (gtype === 'sand' && h < 0.15) {
        ctx.fillStyle = zp[z].dots; ctx.fillRect(x, groundY - 1, 2, 1);
      }
      if (pal.wet && gtype !== 'road' && hash(k * 1.3 + 4) < 0.12) {
        ctx.fillStyle = pal.puddle; ctx.fillRect(x, groundY, 5, 1);
      }
      if (holiday === 'diwali' && k % 7 === 0 && gtype !== 'road') {
        // Diyas: little clay lamps with flickering flames
        ctx.fillStyle = '#ab5236'; ctx.fillRect(x, groundY - 1, 3, 1);
        ctx.fillStyle = Math.floor(t * 8 + k) % 3 ? '#ffec27' : '#ffa300'; ctx.fillRect(x + 1, groundY - 2, 1, 1);
        ctx.globalAlpha = 0.25; ctx.fillStyle = '#ffec27'; ctx.fillRect(x - 1, groundY - 3, 5, 2); ctx.globalAlpha = 1;
      }
    }

    // Pits cut through the ground
    for (const o of things) {
      if (o.kind !== 'pit') continue;
      const x = q(o.x);
      const p = zp[zoneAt(x, 1)];
      ctx.fillStyle = p.pit;
      ctx.fillRect(x, groundY, o.w, GROUND);
      ctx.fillStyle = p.top2;
      ctx.fillRect(x - 1, groundY, 1, GROUND);
      ctx.fillRect(x + o.w, groundY, 1, GROUND);
    }

    // A signpost marks where a new zone begins, and scrolls away with the ground
    if (front > -10 && front < W) {
      const x = front + 2;
      ctx.fillStyle = '#ab5236'; ctx.fillRect(x + 3, groundY - 9, 1, 9);
      ctx.fillStyle = '#5f574f'; ctx.fillRect(x, groundY - 12, 8, 5);
      ctx.fillStyle = '#fff1e8'; ctx.fillRect(x + 1, groundY - 11, 6, 3);
      ctx.fillStyle = '#ff004d'; ctx.fillRect(x + 3, groundY - 10, 3, 1); ctx.fillRect(x + 5, groundY - 11, 1, 3);
    }
  }

  function drawThings() {
    for (const o of things) {
      const x = q(o.x), y = q(o.y);
      if (o.kind === 'obst') {
        const f = frames(o.s);
        const i = f.length > 1 ? Math.floor(t * (o.roll ? 10 : 8)) % f.length : 0;
        const bounce = o.s === 'tumble' ? -Math.round(Math.abs(Math.sin(t * 7 + o.x * 0.1)) * 3) : 0;
        blit(f[i], x, y + bounce, undefined, `o:${o.s}:${i}`);
      } else if (o.kind === 'qblock') blit(QBLOCK[Math.floor(t * 4) % 2], x, y + Math.round(Math.sin(t * 5)), undefined, `q:${Math.floor(t * 4) % 2}`);
      else if (o.kind === 'coin') { const i = Math.floor(t * 6 + o.x / 7) % 3; blit(COIN[(i + 3) % 3], x, y, undefined, `c:${(i + 3) % 3}`); }
    }
  }

  function drawHero() {
    for (const p of trail) {
      ctx.globalAlpha = Math.min(1, p.life * 3);
      ctx.fillStyle = p.c;
      ctx.fillRect(q(p.x), Math.round(p.y), p.w, 1);
    }
    ctx.globalAlpha = 1;

    // Shadow on the ground, smaller the higher you are
    if (!hero.dead && !pitAt(hero.x + 4)) {
      const lift = groundY - HH - hero.y;
      const w = Math.max(2, 7 - Math.round(lift / 6));
      ctx.globalAlpha = 0.3;
      ctx.fillStyle = '#000000';
      ctx.fillRect(hero.x + 4 - Math.floor(w / 2), groundY, w, 1);
      ctx.globalAlpha = 1;
    }

    // Run: two strides with a one-pixel bob. Air: up pose rising, legs down falling.
    // Landing: a quick crouch.
    const step = Math.floor(t * (8 + speed / 12)) % 2;
    let frame = HERO.runA, lift = 0;
    if (!hero.onGround) frame = hero.vy < 30 || powers.rocket > 0 ? HERO.jump : HERO.fall;
    else if (hero.land > 0) { frame = HERO.land; lift = -1; }
    else if (step) { frame = HERO.runB; lift = 1; }
    if (hero.dead) { frame = HERO.hurt; lift = 0; }
    if (mode === 'over' && hero.y > H) frame = null;
    if (still && mode === 'demo') { frame = HERO.runA; lift = 0; }
    const flicker = hero.blink > 0 && Math.floor(t * 16) % 2;
    let skin = colors;
    if (powers.star > 0) {
      const c = RAINBOW[Math.floor(t * 14) % RAINBOW.length];
      skin = { ...colors, R: c, B: RAINBOW[(Math.floor(t * 14) + 3) % RAINBOW.length] };
      if (Math.random() < 0.25) sparks.push({ x: hero.x + rand(0, 8), y: hero.y + rand(0, HH), vx: -20, vy: 0, life: 0.2, c, g: 0 });
    }
    const hy = q(hero.y);
    if (frame && !flicker) {
      const top = hy - lift;
      drawSprite(ctx, frame, hero.x, top, skin);
      const hat = holiday === 'christmas' ? HATS.santa : holiday === 'halloween' ? HATS.witch : holiday === 'newyear' ? HATS.party : null;
      if (hat) blit(hat, hero.x, top - 3, undefined, `hat:${holiday}`);
    }
    if (powers.rocket > 0 && !hero.dead) {
      ctx.fillStyle = Math.floor(t * 20) % 2 ? '#ffec27' : '#ffa300';
      ctx.fillRect(hero.x + 2, hy + HH, 4, 1);
      ctx.fillRect(hero.x + 3, hy + HH + 1, 2, 1 + (Math.floor(t * 20) % 2));
    }
    if (held && !hero.onGround && hero.vy >= GLIDE - 1 && has('power:glider') && !hero.dead) blit(CANOPY, hero.x, hy - 6, undefined, 'canopy');
    if (shield && mode === 'play') blit(SHIELD, hero.x + 9, hy - 2, undefined, 'shield');
  }

  function drawWeather() {
    for (const d of drops) {
      const x = q(d.x), y = q(d.y);
      if (d.k === 'r') {
        ctx.globalAlpha = 0.5;
        ctx.fillStyle = pal.rain;
        ctx.fillRect(x, y, 1, 3);
        if (weather.kind === 'storm') ctx.fillRect(x - 1, y + 2, 1, 2);
      } else if (d.k === 's') {
        // Festive snow is a light dusting of single flakes; real snow has some bigger ones
        const big = d.big && !weather.festive;
        ctx.globalAlpha = weather.festive ? 0.6 : 0.85;
        ctx.fillStyle = pal.snow;
        ctx.fillRect(x, y, big ? 2 : 1, big ? 2 : 1);
      } else {
        ctx.globalAlpha = 0.95;
        ctx.fillStyle = d.c;
        ctx.fillRect(x, y, 2, Math.sin(d.p) > 0 ? 1 : 2);
      }
    }
    ctx.globalAlpha = 1;

    if (dark && (season === 'summer' || season === 'monsoon' || season === 'spring') && !['rain', 'storm', 'snow'].includes(weather.kind)) {
      for (const f of fireflies) {
        const on = Math.sin(t * 3 + f.p);
        if (on < 0.2) continue;
        ctx.globalAlpha = on;
        ctx.fillStyle = '#e4ff6a';
        ctx.fillRect(Math.round(f.x), Math.round(f.y), 1, 1);
      }
      ctx.globalAlpha = 1;
    }

    if (bolt) {
      ctx.fillStyle = '#fff1e8';
      for (let i = 1; i < bolt.pts.length; i++) {
        const [x0, y0] = bolt.pts[i - 1], [x1, y1] = bolt.pts[i];
        const steps = Math.max(1, Math.abs(y1 - y0));
        for (let s = 0; s <= steps; s++) ctx.fillRect(Math.round(x0 + (x1 - x0) * (s / steps)), Math.round(y0 + (y1 - y0) * (s / steps)), 1, 1);
      }
    }

    if (weather.kind === 'fog') {
      // Fog thickens toward the right: you see less of what's coming
      const from = Math.round(W * (mode === 'play' ? 0.5 : 0.6));
      ctx.fillStyle = pal.fog;
      for (let x = from; x < W; x++) {
        ctx.globalAlpha = Math.min(0.88, ((x - from) / (W - from)) * 0.95);
        ctx.fillRect(x, 0, 1, groundY + GROUND);
      }
      for (let i = 0; i < 3; i++) {
        const y = Math.round(groundY - 6 - i * 9);
        const off = (t * (4 + i * 2) + i * 50) % (W + 60);
        ctx.globalAlpha = 0.14;
        ctx.fillRect(Math.round(W - off), y, 60, 3);
        ctx.fillRect(Math.round(W - off - W * 0.6), y + 1, 40, 2);
      }
      ctx.globalAlpha = 1;
    }
  }

  // String lights across the top of the scene on holidays
  function drawGarland() {
    const set = { christmas: ['#ff004d', '#00e436', '#ffec27', '#29adff'], newyear: ['#ffec27', '#fff1e8', '#ffa300'], diwali: ['#ffec27', '#ffa300', '#ff77a8'], halloween: ['#ffa300', '#83769c', '#00e436'] }[holiday];
    if (!set) return;
    const period = Math.max(30, Math.round(W / 6)), sag = 5;
    for (let x = 0; x < W; x++) {
      const y = 1 + Math.round(Math.sin(((x % period) / period) * Math.PI) * sag);
      ctx.fillStyle = pal.wire;
      ctx.fillRect(x, y, 1, 1);
      if (x % 6 === 3) {
        const i = Math.floor(x / 6);
        const on = still || (Math.floor(t * 0.8) + i) % 3 !== 0;
        ctx.fillStyle = set[i % set.length];
        ctx.globalAlpha = on ? 1 : 0.35;
        ctx.fillRect(x, y + 1, 1, 2);
        if (on) { ctx.globalAlpha = 0.12; ctx.fillRect(x - 1, y + 1, 3, 3); }
        ctx.globalAlpha = 1;
      }
    }
  }

  function draw() {
    ctx.setTransform(PX, 0, 0, PX, 0, 0);
    ctx.clearRect(0, 0, W, H);
    if (shake > 0 && !still) ctx.translate(Math.round(rand(-1, 1)), Math.round(rand(-1, 1)));

    drawSky();
    drawTerrain();
    drawGround();
    drawThings();
    drawHero();

    for (const p of sparks) {
      ctx.fillStyle = p.c;
      ctx.fillRect(q(p.x), q(p.y), 1, 1);
    }
    for (const f of floats) {
      if (f.life < 0.25 && Math.floor(t * 20) % 2) continue;
      text(f.text, f.x, f.y, f.c);
    }

    drawWeather();
    drawGarland();

    // Flash on big moments and lightning
    if (flash > 0 && !still) {
      ctx.globalAlpha = weather.kind === 'storm' ? 0.45 : 0.6;
      ctx.fillStyle = '#fff1e8';
      ctx.fillRect(0, 0, W, H);
      ctx.globalAlpha = 1;
    }
  }

  // ---------- Loop ----------
  let last = 0, raf = 0, visible = true;

  function loop(now) {
    raf = 0;
    const dt = Math.min(0.05, (now - (last || now)) / 1000);
    last = now;
    if (!paused) update(dt);
    draw();
    schedule();
  }

  // Reduced motion: the demo is a still frame, but a game you start still runs
  function schedule(force) {
    const run = force || !still || mode !== 'demo';
    if (!raf && visible && !document.hidden && run) raf = requestAnimationFrame(loop);
  }

  function refreshEnv() {
    pickWeather();
    makeClouds();
    buildPalette();
    seedWeather();
    envLine();
    draw();
  }

  function readTheme() { dark = root.dataset.theme !== 'light'; }

  readTheme();
  pickWeather();
  stage.classList.toggle('has-garland', !!holiday);
  resize();
  colors = heroColors(N().skin);
  if (still) {
    addObst(blockFor(), Math.round(W * 0.55));
    things.push({ kind: 'coin', x: Math.round(W * 0.35), y: groundY - 12, w: 4, h: 4 });
  }
  envLine();
  draw();
  drawHud();

  liveWeather().then((wx) => {
    if (!wx) return;
    live = wx;
    refreshEnv();
  });

  new MutationObserver(() => { readTheme(); buildPalette(); draw(); }).observe(root, { attributes: true, attributeFilter: ['data-theme'] });
  new ResizeObserver(() => { resize(); draw(); }).observe(canvas);
  new IntersectionObserver((entries) => {
    const en = entries[0];
    visible = en.isIntersecting;
    if (en.intersectionRatio < 0.4) softPause();
    last = 0;
    schedule();
  }, { threshold: [0, 0.4] }).observe(canvas);
  document.addEventListener('visibilitychange', () => {
    last = 0;
    // Leaving the tab mid-run holds the game rather than letting you die off screen
    if (document.hidden) softPause();
    schedule();
  });
  document.addEventListener('noitas:pause', () => { paused = true; if (mode === 'play') N().music.stop(); });
  document.addEventListener('noitas:resume', () => {
    paused = false;
    soft = false;
    last = 0;
    held = false;
    down = false;
    if (mode === 'play') { N().music.play(); setMsg('', ''); }
    schedule();
  });
  document.addEventListener('noitas:weather', refreshEnv);
  document.addEventListener('noitas:shop', () => { colors = heroColors(N().skin); });

  // ---------- Input ----------
  // Tap anywhere on the stage (not on links or the player card)
  stage.addEventListener('pointerdown', (e) => {
    if (e.target.closest('a, button, .player, input')) return;
    if (e.pointerType === 'mouse') e.preventDefault();
    act();
  });
  addEventListener('pointerup', () => { if (held) release(); });
  addEventListener('pointercancel', () => { if (held) release(); });
  hud.start?.addEventListener('click', () => { act(); held = false; });

  const JUMP_KEYS = ['Space', 'ArrowUp', 'KeyW'];
  const DOWN_KEYS = ['ArrowDown', 'KeyS'];
  const onStage = () => {
    const r = stage.getBoundingClientRect();
    return r.top < innerHeight * 0.6 && r.bottom > innerHeight * 0.25;
  };
  const busy = (e) => document.querySelector('dialog[open]') || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || e.target.isContentEditable;

  addEventListener('keydown', (e) => {
    const isJump = JUMP_KEYS.includes(e.code);
    const isDown = DOWN_KEYS.includes(e.code);
    if ((!isJump && !isDown && e.code !== 'KeyP') || busy(e)) return;
    const active = mode === 'play' || (mode === 'over' && onStage());

    if (e.code === 'KeyP') {
      if (mode === 'play') { e.preventDefault(); N().pause(); }
      return;
    }
    if (isDown) {
      // Down = fast fall; never let it scroll the page mid-run
      if (mode === 'play' && !soft) { e.preventDefault(); down = true; }
      return;
    }
    // Before a run starts, a focused link or button keeps its normal Space behaviour
    if (mode === 'demo' && /^(BUTTON|A)$/.test(e.target.tagName)) return;
    if (soft && !onStage()) return;
    if (!active && !(mode === 'demo' && onStage())) return;

    // Held keys fire repeated keydowns: swallow them all so the page never scrolls during a run
    e.preventDefault();
    if (!e.repeat) act();
  });

  addEventListener('keyup', (e) => {
    if (DOWN_KEYS.includes(e.code)) down = false;
    if (!JUMP_KEYS.includes(e.code)) return;
    if (mode === 'play' || held) e.preventDefault();
    release();
  });

  // Show the start label again if the page is restored from the back/forward cache
  if (hud.start) hud.start.textContent = startLabel;
  schedule();
}
