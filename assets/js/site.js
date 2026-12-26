// Small things every page needs: theme switch, menu, copy buttons, reading tools.
// No sounds and no pop-ups here; the game keeps those to itself.
import { get, set, addCoins, refundRetired } from './lib/store.js';

const root = document.documentElement;
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---------- Light and dark ----------
document.getElementById('theme-toggle')?.addEventListener('click', () => {
  const next = root.dataset.theme === 'dark' ? 'light' : 'dark';
  root.dataset.theme = next;
  try { localStorage.setItem('pref-theme', next); } catch (e) {}
});

// ---------- Menu sheet (small screens) ----------
const sheet = document.querySelector('.sheet-menu');
document.querySelector('.menu-btn')?.addEventListener('click', () => sheet?.showModal());
sheet?.addEventListener('click', (e) => { if (e.target === sheet) sheet.close(); });

// ---------- Copy buttons on code blocks ----------
document.addEventListener('click', (e) => {
  const btn = e.target.closest('.code-copy');
  const code = btn?.closest('.code-block')?.querySelector('pre code');
  if (!code) return;
  const done = () => { btn.textContent = 'Copied'; btn.classList.add('is-done'); setTimeout(() => { btn.textContent = 'Copy'; btn.classList.remove('is-done'); }, 1800); };
  const fallback = () => {
    const range = document.createRange(), sel = getSelection();
    range.selectNodeContents(code); sel.removeAllRanges(); sel.addRange(range);
    try { if (document.execCommand('copy')) done(); } catch (err) {}
    sel.removeAllRanges();
  };
  const text = code.textContent.replace(/\n$/, '');
  if (navigator.clipboard?.writeText) navigator.clipboard.writeText(text).then(done, fallback); else fallback();
});

// ---------- Programming: the laptop's keys go down when you press yours ----------
if (document.querySelector('.keys')) {
  const press = (e) => document.querySelector(`.keys [data-k="${CSS.escape(e.key === ' ' ? 'space' : e.key.toLowerCase())}"]`)?.classList.toggle('is-down', e.type === 'keydown');
  addEventListener('keydown', press); addEventListener('keyup', press);
}

// ---------- Posts already read ----------
const read = new Set(get('cleared', []));
document.querySelectorAll('[data-path]').forEach((el) => {
  if (!read.has(el.dataset.path)) return;
  el.classList.add('is-read');
  el.querySelector('.card-read')?.removeAttribute('hidden');
});

// ---------- Inside a post ----------
const post = document.querySelector('.post-single');
const content = post?.querySelector('.post-content');
if (content) {
  const path = location.pathname;
  const headH = () => { const h = document.querySelector('.header'); return h && getComputedStyle(h).position === 'sticky' ? h.offsetHeight : 0; };

  // Reaching the end marks the post as read and pays a few coins for the game, without a word
  const io = new IntersectionObserver((en) => {
    if (!en[0].isIntersecting || scrollY < 200) return;
    io.disconnect();
    if (read.has(path)) return;
    set('cleared', [...read, path]);
    addCoins(25);
  });
  const end = post.querySelector('.post-footer');
  if (end) io.observe(end);

  // ---- Reading tools: text size, listen, pick up where you left off ----
  const bar = post.querySelector('.read-tools');
  const tool = (html, label) => {
    const b = document.createElement('button');
    b.type = 'button'; b.innerHTML = html;
    if (label) b.setAttribute('aria-label', label);
    bar.append(b);
    return b;
  };

  const SIZES = [0.9, 1, 1.12, 1.25, 1.4];
  let size = Math.max(0, SIZES.indexOf(get('textSize', 1)));
  if (get('textSize', 1) === 1) size = 1;
  const less = tool('A<small>−</small>', 'Smaller text'), more = tool('A<small>+</small>', 'Bigger text');
  const resize = (d) => {
    size = Math.min(SIZES.length - 1, Math.max(0, size + d));
    post.style.setProperty('--read-scale', SIZES[size]);
    if (d) set('textSize', SIZES[size]);
    less.disabled = size === 0; more.disabled = size === SIZES.length - 1;
  };
  less.addEventListener('click', () => resize(-1));
  more.addEventListener('click', () => resize(1));
  resize(0);

  // Listen: the browser's own voice reads a paragraph at a time and marks where it is.
  // Many Linux browsers have no voices, so the button only appears once there is one.
  if ('speechSynthesis' in window) {
    const synth = speechSynthesis;
    let b = null, on = false, list = [], now = null;
    const mark = (el) => { now?.classList.remove('is-reading'); now = el; el?.classList.add('is-reading'); };
    const stop = () => { on = false; synth.cancel(); mark(null); b.textContent = 'Listen'; b.setAttribute('aria-pressed', 'false'); };
    const speak = (k) => {
      if (!on || k >= list.length) { stop(); return; }
      const el = list[k], r = el.getBoundingClientRect();
      mark(el);
      if (r.top < headH() || r.bottom > innerHeight) el.scrollIntoView({ block: 'center', behavior: still ? 'auto' : 'smooth' });
      const u = new SpeechSynthesisUtterance((el.querySelector('.h-text') || el).textContent.trim());
      u.lang = root.lang || 'en';
      u.onend = () => speak(k + 1);
      u.onerror = (e) => { if (e.error !== 'interrupted' && e.error !== 'canceled') stop(); };
      synth.speak(u);
    };
    const offer = () => {
      if (b || !synth.getVoices().length) return;
      b = tool('Listen');
      b.setAttribute('aria-pressed', 'false');
      b.addEventListener('click', () => {
        if (on) { stop(); return; }
        list = [...content.querySelectorAll('h2, h3, p, li')].filter((el) => el.textContent.trim() && !el.closest('pre, table, figure') && !(el.tagName === 'P' && el.closest('li')));
        on = true; b.textContent = 'Stop'; b.setAttribute('aria-pressed', 'true');
        synth.cancel();
        speak(Math.max(0, list.findIndex((el) => el.getBoundingClientRect().bottom > headH() + 8)));
      });
    };
    offer();
    synth.addEventListener?.('voiceschanged', offer);
    addEventListener('pagehide', () => synth.cancel());
  }

  const blocks = [...content.children];
  const saved = get('marks', {})[path];
  const target = saved?.i > 2 ? blocks[saved.i] : null;
  if (target) {
    const b = tool('Continue where you left off');
    b.className = 'is-continue';
    b.addEventListener('click', () => { scrollTo({ top: target.getBoundingClientRect().top + scrollY - headH() - 16, behavior: still ? 'auto' : 'smooth' }); b.remove(); });
  }
  let waiting = false;
  addEventListener('scroll', () => {
    if (waiting) return;
    waiting = true;
    setTimeout(() => {
      waiting = false;
      const marks = get('marks', {});
      if (end && end.getBoundingClientRect().top < innerHeight) delete marks[path];
      else {
        const i = blocks.findIndex((el) => el.getBoundingClientRect().bottom > headH() + 8);
        if (i < 0) return;
        marks[path] = { i };
      }
      set('marks', marks);
    }, 500);
  }, { passive: true });

  bar.hidden = false;
}

refundRetired();
