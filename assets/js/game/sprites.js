// Pixel art as text: one letter per pixel, "." is see-through. Colours are from the Endesga 32
// palette, plus a few in-betweens. Shared by the game (run.js) and the shop (shop.js).

export const INK = {
  k: '#181425', n: '#262b44', N: '#3a4466', g: '#5a6988', G: '#8b9bb4', c: '#c0cbdc', w: '#ffffff',
  r: '#e43b44', R: '#a22633', o: '#f77622', y: '#feae34', Y: '#fee761', l: '#63c74d', L: '#3e8948', D: '#265c42',
  b: '#0099db', B: '#124e89', q: '#2ce8f5', p: '#f6757a', P: '#b55088', m: '#68386c',
  t: '#ead4aa', T: '#e4a672', s: '#c28569', S: '#b86f50', d: '#733e39', x: '#3e2731', e: '#f4e6c8',
};

// ---------- Hero, 16 x 20: black hair, clear glasses, grey tee, earphones ----------
// h/H hair, a/A skin, f frames, v lens, i tee, I tee shade, j/J jeans, z shoes, Z sole, u wire
const HEAD = [
  '......kkkkk.....',
  '....kkhhhhhkk...',
  '...khhHHHhhhhk..',
  '..khhHHhhhhhhhk.',
  '..khhhhhhhhhhhk.',
  '..khhhhhhahhahk.',
  '..khhhaahaaaak..',
  '..khaffffaffffk.',
  '..kAafvkfafvkf..',
  '..kuafvvfafvvf..',
  '...kuffffaffffk.',
  '....kAaaaaaaak..',
];
const HEAD_HURT = HEAD.map((r, i) => (i === 8 ? '..kAafkvfafkvf..' : i === 9 ? '..kuafvkfafvkf..' : r));
const HEAD_BLINK = HEAD.map((r, i) => (i === 8 ? '..kAafvvfafvvf..' : i === 9 ? '..kuafkkfafkkf..' : r));

const BODY = {
  stand: ['.....kuiiiiik...', '....kIiiiiiiak..', '....kIuiiiiiak..', '.....kjjjjjjk...', '.....kJjkkjjk...', '.....kJjk.kjjk..', '.....kzzk.kzzk..', '.....kZZk.kZZk..'],
  runA: ['....kkuiiiik....', '...kaIiiiiikk...', '...kakuiiiiaak..', '....kjjjjjjkk...', '...kJjjkkjjjk...', '..kJjk...kjjzk..', '.kzJk.....kzZk..', '.kZk.......kk...'],
  runB: ['.....kuiiiik....', '....kIiiiiik....', '....kIuiaaik....', '.....kjjjjjk....', '.....kJjjjk.....', '....kkJjjk......', '....kzzzzk......', '.....kZZZk......'],
  runC: ['....kkuiiiik....', '....kIaiiiik....', '....kIuaaiik....', '....kjjjjjjk....', '...kjjjkkJJJk...', '..kjjk...kJJzk..', '.kzjk.....kzZk..', '.kZk.......kk...'],
  runD: ['.....kuiiiik....', '....kIaiiiik....', '....kIuaaiik....', '.....kjjjjjk....', '.....kjjJJk.....', '....kkjjJk......', '....kzzzzk......', '.....kZZZk......'],
  jump: ['...kkkuiiiikkk..', '..kaaIiiiiiaak..', '...kkuiiiiikk...', '....kjjjjjjjkk..', '...kJjjkkjjjzk..', '...kJjk..kkzZk..', '...kzzk....kk...', '....kkk.........'],
  fall: ['..kakkuiiiikak..', '..kaaIiiiiiaak..', '...kkuiiiiikk...', '....kjjjjjjjk...', '....kJjkkkjjk...', '...kJjk...kjjk..', '...kzzk...kzzk..', '...kZk.....kZk..'],
  slam: ['....kkuiiiikk...', '....kIiiiiiik...', '....kIaaiaaik...', '....kjjjjjjjk...', '....kJjjkjjjk...', '....kkzzkzzkk...', '.....kZZkZZk....', '......kk.kk.....'],
};
const pose = (body, head = HEAD) => [...head, ...BODY[body]];
export const HERO = {
  idle: pose('stand'), blink: pose('stand', HEAD_BLINK),
  run: [pose('runA'), pose('runB'), pose('runC'), pose('runD')],
  jump: pose('jump'), fall: pose('fall'), slam: pose('slam'), hurt: pose('fall', HEAD_HURT),
};

const CLASSIC = {
  h: '#262b44', H: '#5a6988', a: '#d99b76', A: '#b86f50', f: '#f4f8ff', v: '#ecc3a4', i: '#dfe6f0', I: '#a9b6cc', u: '#3a4466',
  j: '#3f6fb5', J: '#2a4b85', z: '#e43b44', Z: '#ffffff',
};
export const SKINS = {
  classic: { name: 'Burhanuddin', price: 0, blurb: 'Glasses, earphones, grey tee.', map: {} },
  ninja: { name: 'Ninja', price: 40, blurb: 'Moves quietly. Still trips on crates.', map: { h: '#181425', H: '#e43b44', a: '#181425', A: '#181425', f: '#d99b76', v: '#ffffff', i: '#262b44', I: '#181425', j: '#262b44', J: '#181425', z: '#3a4466', Z: '#e43b44', u: '#e43b44' } },
  slime: { name: 'Slime', price: 50, blurb: 'Squishy hero, same jump.', map: { h: '#3e8948', H: '#9be04f', a: '#63c74d', A: '#3e8948', f: '#3e8948', v: '#ffffff', i: '#63c74d', I: '#3e8948', j: '#3e8948', J: '#265c42', z: '#265c42', Z: '#193c3e', u: '#3e8948' } },
  knight: { name: 'Knight', price: 60, blurb: 'Full plate, zero extra defence.', map: { h: '#8b9bb4', H: '#ffffff', a: '#8b9bb4', A: '#5a6988', f: '#c0cbdc', v: '#262b44', i: '#c0cbdc', I: '#8b9bb4', j: '#8b9bb4', J: '#5a6988', z: '#5a6988', Z: '#3a4466', u: '#e43b44' } },
  robot: { name: 'Robot', price: 80, blurb: 'Beep. Boop. Jump.', map: { h: '#feae34', H: '#fee761', a: '#c0cbdc', A: '#8b9bb4', f: '#3a4466', v: '#2ce8f5', i: '#feae34', I: '#f77622', j: '#5a6988', J: '#3a4466', z: '#262b44', Z: '#8b9bb4', u: '#e43b44' } },
  hacker: { name: 'Hacker', price: 90, blurb: 'Hood up, green text, no sleep.', map: { h: '#262b44', H: '#3a4466', a: '#b86f50', A: '#733e39', f: '#63c74d', v: '#193c3e', i: '#262b44', I: '#181425', j: '#3a4466', J: '#262b44', z: '#63c74d', Z: '#ffffff', u: '#63c74d' } },
  astronaut: { name: 'Astronaut', price: 100, blurb: 'Dressed for the moon, running on grass.', map: { h: '#ffffff', H: '#ffffff', a: '#c0cbdc', A: '#8b9bb4', f: '#feae34', v: '#124e89', i: '#ffffff', I: '#c0cbdc', j: '#ffffff', J: '#c0cbdc', z: '#5a6988', Z: '#3a4466', u: '#f77622' } },
  gold: { name: 'Golden', price: 120, blurb: 'For people with too many coins.', map: { h: '#f77622', H: '#fee761', a: '#fee761', A: '#feae34', f: '#be4a2f', v: '#ffffff', i: '#feae34', I: '#f77622', j: '#f77622', J: '#be4a2f', z: '#fee761', Z: '#be4a2f', u: '#be4a2f' } },
};
export const heroInk = (id) => ({ ...INK, ...CLASSIC, ...(SKINS[id] || SKINS.classic).map });

export const TRAILS = {
  none: { name: 'No trail', price: 0, colors: [], blurb: 'Just footprints.' },
  stardust: { name: 'Stardust', price: 40, colors: ['#fee761', '#ffffff', '#feae34'], blurb: 'Sparkles behind you.' },
  ember: { name: 'Ember', price: 60, colors: ['#e43b44', '#f77622', '#feae34'], blurb: 'Fast enough to catch fire.' },
  frost: { name: 'Frost', price: 60, colors: ['#0099db', '#2ce8f5', '#ffffff'], blurb: 'Cold steps, cool hero.' },
  rainbow: { name: 'Rainbow', price: 120, colors: ['#e43b44', '#feae34', '#fee761', '#63c74d', '#0099db', '#b55088'], blurb: 'Very subtle.' },
};

// Permanent perks. Ids match what older versions of the shop sold, so nobody loses one.
export const PERKS = {
  shield: { name: 'Extra heart', price: 90, blurb: 'Start every stage with four hearts.' },
  magnet: { name: 'Coin magnet', price: 60, blurb: 'Coins nearby come to you.' },
};

// ---------- Pickups ----------
const COIN_1 = ['...kkkk...', '..kYYYyk..', '.kYwYYyyk.', '.kYwYyYyk.', '.kYYyYYyk.', '.kYYyYYyk.', '.kYYyYyyk.', '.kyYYyyok.', '..kyyook..', '...kkkk...'];
const COIN_2 = ['....kk....', '...kYyk...', '..kwYyyk..', '..kwYyyk..', '..kYyYyk..', '..kYyYyk..', '..kYYyyk..', '..kYyyok..', '...kyok...', '....kk....'];
const COIN_3 = ['....kk....', '....kk....', '...kYyk...', '...kYyk...', '...kYyk...', '...kYyk...', '...kYyk...', '...kyok...', '....kk....', '....kk....'];
export const COIN = [COIN_1, COIN_2, COIN_3, COIN_2];
export const GEM = [
  '...kkkkkkkk...', '..kqwwqqqqbk..', '.kqwwqqqqqbbk.', 'kqwwqqqqqqbbbk', 'kqqqqqqqqbbbBk', 'kkkkkkkkkkkkkk', '.kqqwqqqbbbBk.', '..kqwqqqbbBk..', '...kqqqbbBk...', '....kqqbBk....', '.....kbBk.....', '......kk......'];
export const HEART = ['.kk.kk.', 'krrkrrk', 'krwrrrk', 'krrrrRk', '.krrRk.', '..kRk..', '...k...'];
export const HEART_OFF = ['.kk.kk.', 'knnknnk', 'knnnnnk', 'knnnnnk', '.knnnk.', '..knk..', '...k...'];

// ---------- Blocks ----------
export const CRATE = [
  'kkkkkkkkkkkkkkkk', 'kTTTTTTTTTTTTTTk', 'kTSSSSSSSSSSSSdk', 'kTSdddddddddddSk', 'kTSdSTSSSSSTddSk', 'kTSdTSTSSSTSddSk', 'kTSdSTSTSTSSddSk', 'kTSdSSTSTSSSddSk',
  'kTSdSTSTSTSSddSk', 'kTSdTSSSTSTSddSk', 'kTSdSSSSSTSTddSk', 'kTSddddddddddSSk', 'kTSSSSSSSSSSSSdk', 'kTddddddddddddxk', 'kxxxxxxxxxxxxxxk', 'kkkkkkkkkkkkkkkk'];
export const PRIZE = [
  '.kkkkkkkkkkkkkk.', 'kYYYYYYYYYYYYYyk', 'kYyyyyyyyyyyyyok', 'kYykyyyyyyyykyok', 'kYyyykkkkkkyyyok', 'kYyykkwwwwkkyyok', 'kYyykwwkkwwkyyok', 'kYyyykkyowwkyyok',
  'kYyyyyyowwkkyyok', 'kYyyyyywwkkyyyok', 'kYyyyyykkkyyyyok', 'kYyyyyywwkyyyyok', 'kYykyyyykkyykyok', 'kYyyyyyyyyyyyyok', 'kyooooooooooooSk', '.kkkkkkkkkkkkkk.'];
export const PRIZE_USED = PRIZE.map((r, y) => (y === 0 || y === 15 ? r : r.replace(/[Yy]/g, 'S').replace(/[wo]/g, 'd').replace(/(?<=.)k(?=.)/g, 'S')));
export const SPRING = ['.kkkkkkkkkkkkkk.', 'krrrrrrrrrrrrrRk', 'kpppppppppppppRk', '.kkkkkkkkkkkkkk.', '....kcGkkcGk....', '...kcGk..kcGk...', '....kcGkkcGk....', '.kkkkkkkkkkkkkk.', 'kNNNNNNNNNNNNNnk', '.kkkkkkkkkkkkkk.'];
export const FLAG = ['kk..........', 'kwkkkkkk....', 'kwkrrrrrkk..', 'kwkrwrrrrrk.', 'kwkrrrrrrRk.', 'kwkrrrrRkk..', 'kwkkkkkk....', ...Array(17).fill('kwk.........')];

// ---------- Creatures: two frames each ----------
export const CRITTERS = {
  // Green Hills: a slime that paces, a bat that hovers
  gamedev: {
    walker: [
      ['.....kkkkkk.....', '...kkPppppPkk...', '..kPpwwpppppPk..', '..kpwwppppppPk..', '.kPpppkpppkppPk.', '.kppppkpppkppPk.', '.kpppppppppppPk.', 'kPppppkkkkpppPPk', 'kPPppppppppPPPmk', '.kkkkkkkkkkkkkk.'],
      ['................', '....kkkkkkkk....', '..kkPpppppPPkk..', '.kPpwwppppppPPk.', '.kpwwpkpppkppPk.', 'kPppppkpppkppPPk', 'kpppppppppppppPk', 'kPpppppkkkkppPPk', 'kPPPppppppPPPPmk', '.kkkkkkkkkkkkkk.'],
    ],
    flyer: [
      ['kk............kk', 'kmk..k....k..kmk', 'kmmkkmkkkkmkkmmk', 'kmPmmmmmmmmmmPmk', '.kPmmYkmmkYmmPk.', '..kkmmmmmmmmkk..', '....kmwmmwmk....', '.....kmmmmk.....', '......kkkk......'],
      ['................', '.....k....k.....', '....kmkkkkmk....', '..kkmmmmmmmmkk..', '.kPmmYkmmkYmmPk.', 'kPPkmmmmmmmmkPPk', 'kmk.kmwmmwmk.kmk', 'kk...kmmmmk...kk', '......kkkk......'],
    ],
  },
  // The Library: a bookworm, and a book that learned to fly
  books: {
    walker: [
      ['...........kkkk.', '..........kwwlLk', '....kkkk..kwkllk', '...kllllkkklllLk', '..kllLLllllllLk.', '..klLkkkllllLLk.', '.kllk...kkllkk..', '.klLk....kLLk...', '..kk......kk....'],
      ['................', '...........kkkk.', '..........kwwlLk', '..........kwkllk', '.kkk.kkkkkklllLk', 'kllllllllllllLk.', 'klLLllLLllLLLLk.', '.kkkkkkkkkkkkk..', '................'],
    ],
    flyer: [
      ['kkk..........kkk', 'kwwkk......kkwwk', 'kcwwwkk..kkwwwck', 'kwccwwwkkwwwccwk', 'kRwwccwwwwccwwRk', '.kRRwwccccwwRRk.', '..kkRRwwwwRRkk..', '....kkRRRRkk....', '......kkkk......'],
      ['......kkkk......', '....kkwwwwkk....', '..kkwwccccwwkk..', '.kwwccwwwwccwwk.', 'kwccwwwkkwwwccwk', 'kRwwwkkRRkkwwwRk', 'kRRkk.kkkk.kkRRk', 'kkk..........kkk', '................'],
    ],
  },
  // Rooftops: a wind-up wooden rickshaw, and a paper kite
  mylife: {
    walker: [
      ['....kkkkkkkkk...', '...kTTTTTTTTSk..', '..kSSSSSSSSSSk..', '..kTk.kTk...kk..', '..kTk.kTk...kTk.', '..kTkkkTkkkkkTk.', '.kTSTSTSTSTSTSk.', '.kSSSSSSSSSSSSk.', '.kkdddkkkkdddkk.', '..kdTdk..kdTdk..', '...kkk....kkk...'],
      ['....kkkkkkkkk...', '...kTTTTTTTTSk..', '..kSSSSSSSSSSk..', '..kTk.kTk...kk..', '..kTk.kTk...kTk.', '..kTkkkTkkkkkTk.', '.kTSTSTSTSTSTSk.', '.kSSSSSSSSSSSSk.', '.kkddTkkkkddTkk.', '..kTddk..kTddk..', '...kkk....kkk...'],
    ],
    flyer: [
      ['.......kk.......', '......krrk......', '.....krrppk.....', '....krrrpppk....', '...krrrrppppk...', '..kYYYYkkbbbbk..', '...kYYYYbbbbk...', '....kYYYbbbk....', '.....kYYbbk.....', '......kYbk......', '.......kk.......', '......r.........', '.......y........', '......r.........'],
      ['.......kk.......', '......krrk......', '.....krrppk.....', '....krrrpppk....', '...krrrrppppk...', '..kYYYYkkbbbbk..', '...kYYYYbbbbk...', '....kYYYbbbk....', '.....kYYbbk.....', '......kYbk......', '.......kk.......', '........r.......', '.......y........', '........r.......'],
    ],
  },
  // Motherboard: an actual bug, and a pop-up window
  programming: {
    walker: [
      ['..k........k....', '...k......k.....', '....kkkkkk......', '..kkrrkrrrkkkk..', '.krrwrkrkrrknnk.', 'krrrrrkrrrrknwnk', 'krkrrrkrrrrknnnk', 'kRrrrrkrkrRknnk.', '.kkkkkkkkkkkkk..', '..k..k..k..k....', '.k..k..k..k.....'],
      ['.k.........k....', '..k.......k.....', '....kkkkkk......', '..kkrrkrrrkkkk..', '.krrwrkrkrrknnk.', 'krrrrrkrrrrknwnk', 'krkrrrkrrrrknnnk', 'kRrrrrkrkrRknnk.', '.kkkkkkkkkkkkk..', '...k..k..k..k...', '..k..k..k..k....'],
    ],
    flyer: [
      ['kkkkkkkkkkkkkkkk', 'krrrrrrrrrkwkwkk', 'krrrrrrrrrrkwkkk', 'krrrrrrrrrkwkwkk', 'kkkkkkkkkkkkkkkk', 'kcccccccccccccck', 'kccckkcccckkccck', 'kccckkcccckkccck', 'kcccccccccccccck', 'kcccckkkkkkcccck', 'kccckcccccckccck', 'kGGGGGGGGGGGGGGk', 'kkkkkkkkkkkkkkkk'],
      ['kkkkkkkkkkkkkkkk', 'krrrrrrrrrkwkwkk', 'krrrrrrrrrrkwkkk', 'krrrrrrrrrkwkwkk', 'kkkkkkkkkkkkkkkk', 'kcccccccccccccck', 'kcccccccccccccck', 'kcckkkcccckkkcck', 'kcccccccccccccck', 'kcccckkkkkkcccck', 'kccckcccccckccck', 'kGGGGGGGGGGGGGGk', 'kkkkkkkkkkkkkkkk'],
    ],
  },
};

export function drawRows(g, rows, x, y, ink = INK) {
  for (let r = 0; r < rows.length; r++) {
    const row = rows[r];
    for (let c = 0; c < row.length; c++) {
      if (row[c] === '.') continue;
      g.fillStyle = ink[row[c]] || '#ff00ff';
      g.fillRect(x + c, y + r, 1, 1);
    }
  }
}

export function toCanvas(rows, ink = INK) {
  const c = document.createElement('canvas');
  c.width = Math.max(...rows.map((r) => r.length));
  c.height = rows.length;
  drawRows(c.getContext('2d'), rows, 0, 0, ink);
  return c;
}
