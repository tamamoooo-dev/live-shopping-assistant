// firstLook.test.mjs — run: node src/firstLook.test.mjs
// The script at the end of index.html starts the app. Whatever happens to the look it
// may show first, the app has to start, once.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const script = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]).find((code) => code.includes('lsa.look.'));
assert.ok(script && html.indexOf(script) > html.indexOf('class="tabbar"'), 'it runs when the page and its bars are there');

const LOOK = { build: 'b1', lang: 'ar', until: Date.now() + 1000, html: '<section>deals</section>' };
function open({ hash = '', look = LOOK, bars = ['TOP', 'TABS'], lang = 'ar', build = 'b1', hidden = false, state = null, spots = null, blocked = false } = {}) {
  const seen = { apps: [], box: null, begin: null, frames: [], timers: [] };
  const list = () => { const names = new Set(); return { add: (n) => names.add(n), remove: (n) => names.delete(n), toggle: (n, on) => (on ? names.add(n) : names.delete(n)), has: (n) => names.has(n) }; };
  const nodes = { '.topbar': {}, '.tabbar': {}, 'link[rel="modulepreload"]': { href: 'app.js' }, 'meta[name="build"]': { content: build } };
  const links = ['search', 'browse', 'cart'].map((nav) => ({ dataset: { nav }, classList: list() }));
  const root = { lang: 'en', classList: list() };
  const document = {
    hidden, documentElement: root,
    head: { appendChild: (app) => { assert.deepEqual([app.type, app.src], ['module', 'app.js']); seen.apps.push(app); } },
    body: { insertBefore: (box) => { seen.box = box; } },
    createElement: () => ({ setAttribute() {}, remove() { seen.box = null; } }),
    getElementById: () => null,
    querySelector: (what) => nodes[what],
    querySelectorAll: () => links,
    addEventListener: (what, act) => { if (what === 'focusin') seen.begin = act; },
  };
  const kept = { 'lsa.lang': lang, 'lsa.look.bars': JSON.stringify(bars), 'lsa.look.search': typeof look === 'string' ? look : JSON.stringify(look) };
  const storage = (of) => ({ getItem: (k) => { if (blocked) throw new Error('blocked'); return of[k] ?? null; } });
  const window = {};
  new Function('window', 'document', 'location', 'history', 'localStorage', 'sessionStorage', 'setTimeout', 'requestAnimationFrame', script)(
    window, document, { hash }, { state }, storage(kept), storage({ 'lsa.spots.v1': spots && JSON.stringify(spots) }),
    (act, ms) => seen.timers.push([ms, act]), (act) => seen.frames.push(act),
  );
  return { seen, nodes, links, root, window, now: seen.apps.length };
}

// A good look is up before the app starts, and gone when the app says so.
{
  const { seen, nodes, links, root, window, now } = open();
  assert.equal(now, 0, 'the look is painted first');
  assert.equal(seen.box.innerHTML, LOOK.html);
  assert.deepEqual([nodes['.topbar'].innerHTML, nodes['.tabbar'].innerHTML, root.lang], ['TOP', 'TABS', 'ar']);
  assert.deepEqual(links.map((l) => l.classList.has('is-active')), [true, false, false]);
  for (const act of seen.frames) act();
  for (const [ms, act] of seen.timers) if (ms < 1000) act();
  assert.equal(seen.apps.length, 1, 'the app starts once, with or without a frame');
  window.lsaLook();
  assert.deepEqual([seen.box, root.classList.has('has-look')], [null, false]);
}
// Typing at once, and an app that never says so, take it away too.
for (const end of [({ seen }) => seen.begin(), ({ seen }) => seen.timers.find(([ms]) => ms > 1000)[1]()]) {
  const opened = open();
  end(opened);
  assert.equal(opened.seen.box, null);
}
assert.ok(open({ hash: '#/search', bars: null }).seen.box, 'bars that were not kept stay as they are');
// Left at the top of the page: a reload may show it.
assert.ok(open({ state: { spot: 'k' }, spots: [['k', { y: 0 }]] }).seen.box);

// No look, or one that would show something untrue: the app starts right away.
const wrong = {
  'nothing kept': { look: null }, 'another build': { build: 'b2' }, 'another language': { lang: null }, 'an offer has ended': { look: { ...LOOK, until: Date.now() - 1 } },
  'another page': { hash: '#/cart' }, 'a search': { hash: '#/search?q=milk' }, 'no look of that page': { hash: '#/browse' }, 'not on screen': { hidden: true },
  'spoiled': { look: '{oops' }, 'storage blocked': { blocked: true }, 'left further down': { state: { spot: 'k' }, spots: [['k', { y: 300 }]] },
  'left with something typed': { state: { spot: 'k' }, spots: [['k', { y: 0, q: 'nadec' }]] },
};
for (const [why, how] of Object.entries(wrong)) {
  const { seen, now } = open(how);
  assert.deepEqual([now, seen.box], [1, null], why);
}

// The page beneath: the look goes when it is drawn, and also when it never is.
globalThis.requestAnimationFrame = (act) => setTimeout(act, 0);
globalThis.window = { scrollY: 99, addEventListener() {} };
globalThis.document = { hidden: false, addEventListener() {} };
const { startPage, liftLook } = await import('./firstLook.js');
const page = { querySelectorAll: () => [], getAnimations: () => [] };
liftLook(); // nothing up: nothing happens
for (const drawn of [() => Promise.resolve(''), () => Promise.reject(new Error('no list')), () => new Promise(() => {})]) {
  let lifted = 0;
  globalThis.window.lsaLook = () => { lifted += 1; };
  startPage('search', page, drawn(), () => true);
  await new Promise((go) => setTimeout(go, 1800));
  assert.equal(lifted, 1);
}
console.log('first look: up before the app, never untrue, and the app always starts once.');
