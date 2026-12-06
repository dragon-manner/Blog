// Shared pixel art and shop catalogue for the runner (scene.js) and the shop (game.js).
// Sprites are strings: one character per pixel, "." is transparent.
// Upper-case letters are the PICO-8 palette; lower-case letters are extra shades (EXTRA)
// or slots that scene.js fills per zone, season and time of day.

export const PICO = {
  K: '#1d2b53', U: '#7e2553', F: '#008751', N: '#ab5236', D: '#5f574f', S: '#c2c3c7', W: '#fff1e8', R: '#ff004d',
  O: '#ffa300', Y: '#ffec27', G: '#00e436', B: '#29adff', L: '#83769c', P: '#ff77a8', E: '#ffccaa', X: '#000000',
};

export const EXTRA = {
  i: '#c8f0ff', // ice
  j: '#7fd4f5', // ice shade
  c: '#2e2e3a', // asphalt
  m: '#ffd36e', // flame core
  h: '#5a3a28', // dark wood
  q: '#3a8a3a', // cactus shade
  v: '#e8c27a', // sand
};

// The hero: R cap (W shine), h hair, S skin, K eyes, B shirt, P jeans, D shoes.
// Skins recolour R, S, K, B and P; hair and shoes keep their colours.
export const HERO = {
  runA: ['..RRRR..', '.RRRWRRR', '.hSSKS..', '..SSSS..', '.BBBBBB.', 'S.BBBB.S', '..BBBB..', '..PPPP..', '.PP..PP.', 'DD....DD'],
  runB: ['..RRRR..', '.RRRWRRR', '.hSSKS..', '..SSSS..', '.BBBBBB.', '.SBBBBS.', '..BBBB..', '..PPPP..', '..PP.P..', '..D..DD.'],
  jump: ['..RRRR..', '.RRRWRRR', '.hSSKS..', 'S.SSSS.S', '.BBBBBB.', '..BBBB..', '..BBBB..', '..PPPP..', '.PP..PP.', 'D......D'],
  // Coming down: arms out, legs reaching for the ground
  fall: ['..RRRR..', '.RRRWRRR', '.hSSKS..', 'S.SSSS.S', '.BBBBBB.', '..BBBB..', '..BBBB..', '..PPPP..', '..P..P..', '.DD..DD.'],
  // Landing crouch, one row shorter (drawn a pixel lower so the feet stay on the ground)
  land: ['..RRRR..', '.RRRWRRR', '.hSSKS..', '..SSSS..', '.BBBBBB.', 'S.BBBB.S', '..PPPP..', '.PP..PP.', 'DD....DD'],
  hurt: ['..RRRR..', '.RRRWRRR', '.hSXSX..', '..SSSS..', 'SBBBBBBS', '..BBBB..', '..BBBB..', '..PPPP..', '.PP..PP.', 'DD....DD'],
};

// Holiday hats, drawn over the cap (2 rows above the hero's head)
export const HATS = {
  santa: ['.....WW.', '...RRRWW', '..RRRRR.', 'WWWWWWWW'],
  witch: ['....UU..', '...UUU..', '..UUUUU.', 'XXXXXXXX'],
  party: ['....Y...', '...PY...', '..YPYP..', '.PYPYPY.'],
};

export const CRATE = ['NNNNNN', 'NOOOON', 'NONNON', 'NNOONN', 'NONNON', 'NOOOON', 'NNNNNN'];
export const COIN = [['.YY.', 'YOYY', 'YOYY', '.YY.'], ['.Y..', '.O..', '.Y..', '.Y..'], ['.YY.', 'YYOY', 'YYOY', '.YY.']];
export const BAT = [
  ['U......U', 'UU.UU.UU', '.UUUUUU.', '..UWWU..', '...UU...'],
  ['........', '...UU...', 'UUUUUUUU', 'U.UWWU.U', '...UU...'],
];
export const MOON = ['..WWW.', '.WWW..', 'WWW...', 'WWW...', 'WWW...', '.WWW..', '..WWW.'];
export const SUN = ['..OYYO..', '.YYYYYY.', 'OYYYYYYO', 'YYYYYYYY', 'YYYYYYYY', 'OYYYYYYO', '.YYYYYY.', '..OYYO..'];
// ? block: touch it for a random temporary power (two frames so it glints)
export const QBLOCK = [
  ['KKKKKKKK', 'KOYYYYOK', 'KYYKKYYK', 'KYYYYKYK', 'KYYYKYYK', 'KYYYYYYK', 'KOYYKYOK', 'KKKKKKKK'],
  ['KKKKKKKK', 'KOOOOOOK', 'KOOKKOOK', 'KOOOOKOK', 'KOOOKOOK', 'KOOOOOOK', 'KOOOKOOK', 'KKKKKKKK'],
];

// Obstacles. Arrays of arrays are animation frames.
export const OBST = {
  crate: CRATE,
  stump: ['.OOOOOO.', 'ONNNNNNO', '.NNhNNN.', '.NNhNNN.', '.NhNNNN.', 'NNNNNNNN'],
  rock: ['..SSSD..', '.SSWSSD.', 'SSSSSSDD', 'SSSSSDDD', '.DDDDDD.'],
  ice: ['jjjjjjj', 'jiiiiWj', 'jiiiWij', 'jiiiiij', 'jiWiiij', 'jWiiiij', 'jjjjjjj'],
  cone: ['..OO..', '..OO..', '.WWWW.', '.OOOO.', 'WWWWWW', 'OOOOOO', 'DDDDDD'],
  present: ['.Y...Y.', '..YYY..', 'RRRYRRR', 'RRRYRRR', 'YYYYYYY', 'RRRYRRR', 'RRRYRRR'],
  pumpkin: ['...FF...', '.NOFOON.', 'NOOOOOON', 'NOXOOXON', 'NOOOOOON', 'NOXXXXON', '.NNOONN.'],
  cactus: ['...G...', '..GGG..', '..GqG..', 'G.GGG..', 'GqGqG.G', 'GGGGG.G', '..GqGqG', '..GGGGG', '..GqG..', '..GGG..', '..GqG..', '..GGG..'],
  spire: ['..W..', '..Wi.', '.Wij.', '.Wij.', '.Wiij', 'WWiij', 'Wiiij', 'Wiiij', 'Wiijj', 'Wiiij', 'Wiiij', 'jjjjj'],
  tumble: [
    ['..NON..', '.N.O.N.', 'NONNNON', 'O.NON.O', 'NONNNON', '.N.O.N.', '..NON..'],
    ['..ONO..', '.O.N.O.', 'ONOOONO', 'N.ONO.N', 'ONOOONO', '.O.N.O.', '..ONO..'],
  ],
  snowball: [
    ['..WWW..', '.WWWWW.', 'WWLWWWS', 'WWWWWWS', 'WWWWWSS', '.WWSSS.', '..SSS..'],
    ['..WWW..', '.WWWWW.', 'WWWWWWS', 'WWWWWWS', 'WWWWLSS', '.WWSSS.', '..SSS..'],
  ],
  tire: [
    ['.XXXX.', 'XDXXDX', 'XX..XX', 'XX..XX', 'XDXXDX', '.XXXX.'],
    ['.XDXX.', 'XXXXXD', 'XX..XX', 'XX..XX', 'DXXXXX', '.XXDX.'],
  ],
  bird: [
    ['...RR...', '....RR..', '.ORKRRR.', '..RRRRRR', '........'],
    ['........', '........', '.ORKRRR.', '..RRRRRR', '...RR...'],
  ],
  bat: BAT,
  drone: [
    ['WWW...WWW', '.S..D..S.', '.SDDDDDS.', '..DRDBD..'],
    ['.W.....W.', '.S..D..S.', '.SDDDDDS.', '..DBDRD..'],
  ],
  fire: [
    ['..R...', '..RO.R', '.ROORR', 'RROmOR', 'ROmmOR', '.OmmO.'],
    ['...R..', 'R.OR..', 'RROOR.', 'ROmORR', 'ROmmOR', '.OmmO.'],
  ],
};

// Background trees. a = canopy, b = canopy shade, t = trunk, w = snow, p = blossom/fruit
export const TREES = {
  round: ['..aaa..', '.aaaab.', 'aaaaabb', 'aaaabbb', '.abbbb.', '..bbb..', '...t...', '...t...'],
  blossom: ['..apa..', '.paaap.', 'aapaabb', 'apaapbb', '.abbpb.', '..bbb..', '...t...', '...t...'],
  bare: ['.w.w.w.', '.t.t.t.', '..ttt..', 'w..t..w', 't.ttt.t', '.t.t.t.', '...t...', '...t...'],
  pine: ['...a...', '..aab..', '...ab..', '..aabb.', '.aaabb.', '..aabb.', '.aaabbb', 'aaaabbb', '...t...', '...t...'],
  snowpine: ['...w...', '..wwb..', '...ab..', '..wwbb.', '.aaabb.', '..wwbb.', '.aaabbb', 'wwaabbb', '...t...', '...t...'],
  cactus: ['.a.', '.a.', 'aaa', 'aa.', '.a.'],
};

// Small shield and glider canopy shown next to the hero during a run
export const SHIELD = ['.BBBB.', 'BWWWWB', 'BWBBWB', 'BWBBWB', '.BWWB.', '..BB..'];
export const CANOPY = ['..PPPP..', '.PPWPPP.', 'PPWPPPPP', 'S......S', '.S....S.'];

// 3x5 pixel font for score pop-ups ("#" is ink)
export const FONT = {
  0: ['###', '#.#', '#.#', '#.#', '###'], 1: ['.#.', '##.', '.#.', '.#.', '###'],
  2: ['###', '..#', '###', '#..', '###'], 3: ['###', '..#', '.##', '..#', '###'],
  4: ['#.#', '#.#', '###', '..#', '..#'], 5: ['###', '#..', '###', '..#', '###'],
  6: ['###', '#..', '###', '#.#', '###'], 7: ['###', '..#', '.#.', '.#.', '.#.'],
  8: ['###', '#.#', '###', '#.#', '###'], 9: ['###', '#.#', '###', '..#', '###'],
  '+': ['...', '.#.', '###', '.#.', '...'], x: ['...', '#.#', '.#.', '#.#', '...'],
};

// ---------- Shop icons ----------
export const ICON_SHIELD = ['.KKKKKKKK.', 'KBBBBBBBBK', 'KBWWBBBBBK', 'KBWBBBBBBK', 'KBBBBBBBBK', '.KBBBBBBK.', '..KBBBBK..', '...KBBK...', '....KK....'];
export const ICON_MAGNET = ['KKKK..KKKK', 'KWWK..KWWK', 'KRRK..KRRK', 'KRRK..KRRK', 'KRRK..KRRK', 'KRRKKKKRRK', '.KRRRRRRK.', '..KKKKKK..'];
export const ICON_DOUBLE = ['....KK....', '...KGGK...', '..KGGGGK..', '.KGGKKGGK.', 'KGGK..KGGK', 'KKK.KK.KKK', '...KGGK...', '..KGGGGK..', '.KGGKKGGK.', 'KGGK..KGGK', 'KKK....KKK'];
export const ICON_FEATHER = ['.......KK', '......KWK', '.....KWWK', '....KWWK.', '...KWWWK.', '..KWWWK..', '..KWWK...', '.KWWK....', '.KKK.....', 'K........'];
export const ICON_ROCKET = ['....KK....', '...KWWK...', '...KWWK...', '..KWBBWK..', '..KWBBWK..', '..KWWWWK..', '.KRKWWKRK.', '.KRKWWKRK.', '..K.OO.K..', '....YY....', '....O.....'];
export const ICON_CLOVER = ['.KKK.KKK.', 'KGGGKGGGK', 'KGGGGGGGK', '.KGGGGGK.', 'KGGGGGGGK', 'KGGGKGGGK', '.KKKFKKK.', '....F....', '...F.....'];
export const ICON_PIGGY = ['..K....K..', '.KPK..KPK.', 'KPPPPPPPPK', 'KPKPPPPPPK', 'KPPPPPPPPKK', 'KEEPPPPPPK', '.KPPPPPPK.', '..KPK.KPK.', '..KK...KK.'];

// Game upgrades
export const ICON_SPRING = ['..KKKK....', '..KRRK....', '..KRRK....', '..KRRKKK..', '..KRRRRRK.', '..KKKKKKK.', '..SSSSSS..', '...SSSS...', '..SSSSSS..', '...SSSS...', '..SSSSSS..'];
export const ICON_COMBO = ['....R.....', '...RR..R..', '...RRR.RR.', '..RROR.RR.', '..ROORRRR.', '.RROOYORR.', '.ROYYYYOR.', '.ROYYYYOR.', '..ROYYOR..', '...RRRR...'];
export const ICON_MAP = ['.KKKKKKKK.', 'KEEEEEEEEK', 'KEOEEEEEEK', 'KEEOEREREK', 'KEEEOEREEK', 'KEEEEREREK', 'KEEEEEEEEK', '.KKKKKKKK.'];

// Reading tools
export const ICON_BOOKMARK = ['.KKKKKKK.', '.KRRRRRK.', '.KRWRRRK.', '.KRRRRRK.', '.KRRRRRK.', '.KRRRRRK.', '.KRRRRRK.', '.KRRKRRK.', '.KRK.KRK.', '.KK...KK.'];
export const ICON_GLASSES = ['L.........L', 'L.........L', 'LLLLL.LLLLL', 'LBWBLLLBWBL', 'LBBWL.LBBWL', 'LBBBL.LBBBL', '.LLL...LLL.'];
export const ICON_SPEAKER = ['....K.....', '...KK..B..', 'KKKWK...B.', 'KWWWK.B.B.', 'KWWWK.B.B.', 'KKKWK...B.', '...KK..B..', '....K.....'];
export const ICON_LAMP = ['...LLLL...', '..LOOOOL..', '.LOOOOOOL.', 'LLLLLLLLLL', '...YYYY...', '....LL....', '....LL....', '....LL....', '..LLLLLL..'];
export const ICON_KEY = ['.KKK......', 'KYYYK.....', 'KY.YKKKKKK', 'KYYYYYYYYK', '.KKKKKYKYK', '.....KYKYK', '......K.K.'];

export const ICON_LIVE = ['...KKKK...', '.KKBBGGKK.', 'KBBBGGGGBK', 'KBGGGGBBBK', 'KBBGGBBBBK', 'KBBBBGGBBK', 'KBBBGGGGBK', '.KKBBGGKK.', '...KKKK...'];
export const ICON_RAIN = ['...SSS....', '..SWWWS...', '.SWWWWWSS.', 'SWWWWWWWWS', 'SSSSSSSSSS', '..........', '.B..B..B..', 'B..B..B...', '..........', '.B..B..B..'];
export const ICON_SNOW = ['...SSS....', '..SWWWS...', '.SWWWWWSS.', 'SWWWWWWWWS', 'SSSSSSSSSS', '..........', '.W...W...W', '...W...W..', '.W...W....', '...W...W..'];
export const ICON_STORM = ['...LLL....', '..LDDDL...', '.LDDDDDLL.', 'LDDDDDDDDL', 'LLLLYLLLLL', '....YY....', '...YY.....', '..YYYY....', '....Y.....', '...Y......'];
export const ICON_FOG = ['..........', 'SSSSSS....', '..........', '...SSSSSSS', '..........', 'SSSSSSSS..', '..........', '..SSSSSSSS', '..........'];
export const ICON_BLOSSOM = ['...PP.....', '..PWWP....', '.PPWWPP...', '..PPPP..P.', '...PP..PWP', '.........P', '.P........', 'PWP...P...', '.P...PWP..', '......P...'];
export const ICON_AURORA = ['KKKKKKKKKK', 'KPPKKKKPPK', 'KGPPKKPPGK', 'KGGPPPPGGK', 'KKGGGGGGKK', 'KKKGGGGKKK', 'KWKKKKKKWK', 'KKKKWKKKKK', 'KKKKKKKKKK'];

// ---------- Shop catalogue ----------
// Runner skins: colour swaps on the hero's letters
export const SKINS = {
  classic: { name: 'Classic', price: 0, map: { S: '#ffccaa', P: '#3b4a80', D: '#1d2b53' }, blurb: 'Red cap, blue shirt, jeans. The original.' },
  ninja: { name: 'Ninja', price: 40, map: { R: '#000000', B: '#1d2b53', P: '#000000', K: '#ff004d' }, blurb: 'Moves quietly. Still trips on crates.' },
  slime: { name: 'Slime', price: 50, map: { R: '#00e436', S: '#00e436', B: '#008751', P: '#008751', K: '#1d2b53' }, blurb: 'Squishy hero, same jump.' },
  knight: { name: 'Knight', price: 60, map: { R: '#c2c3c7', B: '#c2c3c7', P: '#5f574f', S: '#ffccaa' }, blurb: 'Full plate, zero extra defence.' },
  robot: { name: 'Robot', price: 80, map: { R: '#83769c', S: '#c2c3c7', K: '#ff004d', B: '#5f574f', P: '#83769c' }, blurb: 'Beep. Boop. Jump.' },
  hacker: { name: 'Hacker', price: 90, map: { R: '#000000', S: '#ffccaa', K: '#00e436', B: '#000000', P: '#1d2b53' }, blurb: 'Hoodie up, green text, no sleep.' },
  astronaut: { name: 'Astronaut', price: 100, map: { R: '#fff1e8', S: '#29adff', K: '#1d2b53', B: '#fff1e8', P: '#c2c3c7' }, blurb: 'Dressed for the moon, running on grass.' },
  gold: { name: 'Golden', price: 120, map: { R: '#ffa300', B: '#ffec27', P: '#ffa300', S: '#ffccaa' }, blurb: 'For people with too many coins.' },
};

// Trails: particles the hero leaves behind on a run
export const TRAILS = {
  none: { name: 'No trail', price: 0, colors: [], blurb: 'Just footprints.' },
  stardust: { name: 'Stardust', price: 40, colors: ['#ffec27', '#fff1e8'], blurb: 'Sparkles in your wake.' },
  ember: { name: 'Ember', price: 60, colors: ['#ff004d', '#ffa300', '#ffec27'], blurb: 'Running so fast the air catches fire.' },
  frost: { name: 'Frost', price: 60, colors: ['#29adff', '#c8f0ff', '#fff1e8'], blurb: 'Cold steps, cool hero.' },
  rainbow: { name: 'Rainbow', price: 120, colors: ['#ff004d', '#ffa300', '#ffec27', '#00e436', '#29adff', '#83769c'], blurb: 'A full rainbow ribbon. Very subtle.' },
};

export const POWERS = {
  'double-jump': { name: 'Double jump', price: 75, icon: ICON_DOUBLE, blurb: 'Jump once more in mid-air.' },
  magnet: { name: 'Coin magnet', price: 60, icon: ICON_MAGNET, blurb: 'Nearby coins fly to you.' },
  shield: { name: 'Shield', price: 90, icon: ICON_SHIELD, blurb: 'Survive one crash per run.' },
  glider: { name: 'Glider', price: 70, icon: ICON_FEATHER, blurb: 'Hold jump while falling to float down slowly.' },
  headstart: { name: 'Head start', price: 80, icon: ICON_ROCKET, blurb: 'Every run starts with a short rocket flight.' },
  lucky: { name: 'Lucky clover', price: 100, icon: ICON_CLOVER, blurb: 'More ? blocks, and their powers last longer.' },
  piggy: { name: 'Piggy bank', price: 110, icon: ICON_PIGGY, blurb: 'Double the coin bonus you get at game over.' },
  spring: { name: 'Spring shoes', price: 65, icon: ICON_SPRING, blurb: 'Every jump goes a little higher.' },
  combo: { name: 'Combo keeper', price: 70, icon: ICON_COMBO, blurb: 'Twice as long to chain coins, so x2 and x3 combos come easier.' },
  treasure: { name: 'Treasure map', price: 90, icon: ICON_MAP, blurb: 'Longer rows of coins turn up more often.' },
};

// Reading tools: they change how posts work, not the runner. Bought once, they show up as a
// small row of buttons under the byline of every post.
export const READING = {
  bookmark: { name: 'Bookmark', price: 40, icon: ICON_BOOKMARK, blurb: 'Posts remember where you stopped reading and offer to take you back there.' },
  glasses: { name: 'Reading glasses', price: 30, icon: ICON_GLASSES, blurb: 'Make post text bigger or smaller. The size you pick sticks.' },
  narrator: { name: 'Narrator', price: 80, icon: ICON_SPEAKER, blurb: 'A Listen button that reads the post out loud, following along as it goes.' },
  lamp: { name: 'Reading lamp', price: 60, icon: ICON_LAMP, blurb: 'Focus mode: everything around the post fades away. Just you and the text.' },
  locksmith: { name: 'Locksmith', price: 100, icon: ICON_KEY, blurb: 'Locked posts cost 25% less.' },
};

// Weather charms: the runner uses your real local weather unless you equip one of these
export const WEATHERS = {
  live: { name: 'Live weather', price: 0, icon: ICON_LIVE, blurb: 'Whatever the sky is doing where you are.' },
  sunny: { name: 'Sunny day', price: 30, icon: SUN, blurb: 'Clear skies, every run.' },
  rain: { name: 'Rain', price: 40, icon: ICON_RAIN, blurb: 'Slick ground: a bit faster, score x1.1.' },
  snow: { name: 'Snowfall', price: 50, icon: ICON_SNOW, blurb: 'Floaty jumps on fresh snow, score x1.1.' },
  storm: { name: 'Thunderstorm', price: 70, icon: ICON_STORM, blurb: 'Lightning sets the ground on fire. Score x1.25.' },
  fog: { name: 'Fog', price: 40, icon: ICON_FOG, blurb: 'You can only see so far ahead. Score x1.2.' },
  blossom: { name: 'Blossom', price: 60, icon: ICON_BLOSSOM, blurb: 'Pink petals drifting across every world.' },
  aurora: { name: 'Aurora', price: 90, icon: ICON_AURORA, blurb: 'Northern lights over the night sky.' },
};

export const PALETTES = {
  pico: { name: 'PICO-8', price: 0, blurb: 'The default 16 colours.', swatch: ['#1d2b53', '#ff004d', '#ffec27', '#29adff'] },
  paper: { name: 'Ink and paper', price: 80, blurb: 'Black ink on warm paper. Calm.', swatch: ['#f4efe6', '#d9d2c3', '#5c5649', '#1a1a1a'] },
  sunset: { name: 'Sunset', price: 120, blurb: 'Purple dusk with orange light.', swatch: ['#2b1638', '#6b2d5c', '#f0785a', '#ffc46b'] },
  gameboy: { name: 'Pocket green', price: 100, blurb: 'Four shades of green, like a 1989 handheld.', swatch: ['#0f380f', '#306230', '#8bac0f', '#9bbc0f'] },
  virtual: { name: 'Red visor', price: 150, blurb: 'Red on black. Easy on nobody.', swatch: ['#000000', '#550000', '#aa0000', '#ff0000'] },
};

export function heroColors(skin) {
  return Object.assign({}, PICO, (SKINS[skin] || SKINS.classic).map);
}

// Draw a sprite into a 2D context at art-pixel coordinates
export function drawSprite(ctx, rows, x, y, colors = PICO) {
  for (let r = 0; r < rows.length; r++) {
    const row = rows[r];
    for (let c = 0; c < row.length; c++) {
      const ch = row[c];
      if (ch === '.') continue;
      ctx.fillStyle = colors[ch] || PICO[ch] || EXTRA[ch] || '#ff00ff';
      ctx.fillRect(x + c, y + r, 1, 1);
    }
  }
}
