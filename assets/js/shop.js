// Fills the shop page. Skins and trails are worn one at a time; perks just stay on.
import { HERO, SKINS, TRAILS, PERKS, HEART, COIN, heroInk, toCanvas, drawRows } from './game/sprites.js';
import { sfx } from './game/audio.js';
import { coins, addCoins, owns, own, equipped, equip } from './lib/store.js';

const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const say = document.querySelector('.shop-say');
const DEFAULT = { skin: 'classic', trail: 'none' };
const STOCK = { skin: SKINS, trail: TRAILS, power: PERKS };
const worn = (kind) => { const id = equipped(kind, DEFAULT[kind]); return STOCK[kind][id] ? id : DEFAULT[kind]; };
const moving = [];

function picture(kind, id) {
  const c = document.createElement('canvas'), g = c.getContext('2d');
  if (kind === 'power') return id === 'shield' ? toCanvas(HEART) : toCanvas(COIN[0]);
  c.width = kind === 'trail' ? 34 : 16; c.height = 20;
  let f = 0;
  const paint = () => {
    g.clearRect(0, 0, c.width, c.height);
    const cols = TRAILS[id]?.colors || [];
    if (kind === 'trail' && id === 'rainbow') cols.forEach((col, i) => { g.fillStyle = col; g.fillRect(0, 4 + i * 2, 24, 2); });
    else if (kind === 'trail') for (let i = 0; cols.length && i < 16; i++) { const x = Math.floor(Math.random() * 20); g.globalAlpha = 0.35 + (x / 20) * 0.65; g.fillStyle = cols[i % cols.length]; g.fillRect(x, 3 + Math.floor(Math.random() * 14), 1 + (i % 3 === 0), 1); }
    g.globalAlpha = 1;
    drawRows(g, HERO.run[f % 4], c.width - 16, 0, heroInk(kind === 'skin' ? id : worn('skin')));
    f++;
  };
  paint(); moving.push(paint);
  return c;
}

const redraw = [];
function item(kind, id, it) {
  const li = document.createElement('li'), key = `${kind}:${id}`;
  li.innerHTML = `<div class="good-pic"></div><div class="good-text"><h3>${it.name}</h3><p>${it.blurb}</p></div><button type="button" class="btn"></button>`;
  li.querySelector('.good-pic').append(picture(kind, id));
  const b = li.querySelector('button');
  const refresh = () => {
    const have = !it.price || owns(key), on = kind === 'power' ? have : worn(kind) === id;
    li.classList.toggle('is-on', on);
    b.disabled = on;
    b.classList.toggle('is-dear', !have && coins() < it.price);
    b.innerHTML = on ? (kind === 'power' ? 'Yours' : 'Wearing') : have ? 'Wear' : `<img src="/sprites/coin.svg" alt="" width="16" height="16">${it.price}`;
    b.setAttribute('aria-label', on ? `${it.name}, in use` : have ? `Wear ${it.name}` : `Buy ${it.name} for ${it.price} coins`);
  };
  b.addEventListener('click', () => {
    if (it.price && !owns(key)) {
      const short = it.price - coins();
      if (short > 0) { sfx('nope'); say.textContent = `${it.name} needs ${short} more ${short === 1 ? 'coin' : 'coins'}.`; return; }
      addCoins(-it.price); own(key); sfx('buy');
      say.textContent = `${it.name} is yours.`;
    } else { sfx('pick'); say.textContent = ''; }
    if (kind !== 'power') equip(kind, id);
    redraw.forEach((f) => f());
  });
  redraw.push(refresh);
  return li;
}

document.querySelectorAll('.goods').forEach((ul) => { for (const [id, it] of Object.entries(STOCK[ul.dataset.kind])) ul.append(item(ul.dataset.kind, id, it)); });
const purse = document.querySelector('.shop-coins b');
redraw.push(() => { purse.textContent = coins().toLocaleString(); });
redraw.forEach((f) => f());
document.addEventListener('noitas:coins', () => redraw.forEach((f) => f()));
if (!still) setInterval(() => { if (!document.hidden) moving.forEach((f) => f()); }, 130);
