// layers.test.mjs — Back, Escape and the layers over a page.
// Run: node src/layers.test.mjs
import assert from 'node:assert/strict';

// A browser's history, as far as this needs it: entries, and a step back that
// arrives a moment later. The page was reloaded with one layer open.
const heard = {};
const listen = (name, fn) => { (heard[name] ||= []).push(fn); };
const tell = (name, event) => { for (const fn of heard[name] || []) fn(event); };
let entries = [{ spot: 'a' }, { spot: 'a', layer: 1 }];
let at = 1;
let deaf = false;
let steps = 0;
const classes = new Set();
let dialog = null;
const styles = {};
globalThis.window = { addEventListener: listen, innerWidth: 1280 };
globalThis.document = {
  addEventListener: listen,
  querySelector: () => dialog,
  documentElement: {
    clientWidth: 1265,
    classList: { contains: (name) => classes.has(name), toggle: (name, on) => (on ? classes.add(name) : classes.delete(name)) },
    style: { setProperty: (name, value) => { styles[name] = value; } },
  },
};
globalThis.history = {
  get state() { return entries[at]; },
  pushState(state) { entries = [...entries.slice(0, at + 1), state]; at += 1; },
  replaceState(state) { entries[at] = state; },
  go(by) {
    steps += 1;
    if (!deaf) setTimeout(() => { at += by; tell('popstate'); }, 5);
  },
};
const later = (ms = 14) => new Promise((done) => setTimeout(done, ms));
const back = () => { history.go(-1); return later(); };
const key = (name) => tell('keydown', { key: name, preventDefault() {} });

const { openLayer, leaveAll } = await import('./layers.js');
await later();
assert.equal(at, 0, 'what a reload left behind is dropped');

const closed = [];
const layer = (name) => openLayer((all) => closed.push(all ? `${name} (all)` : name));

// Back closes the top layer only.
let card = layer('card');
assert.equal(at, 1);
assert.equal(history.state.spot, 'a', 'the entry keeps the place of the page under it');
assert.ok(classes.has('has-layer'), 'the page keeps still');
assert.equal(styles['--scrollbar'], '15px');
document.documentElement.clientWidth = 1280; // the scrollbar is gone now
let flyer = layer('flyer');
assert.equal(styles['--scrollbar'], '15px', 'measured before it went');
assert.equal(flyer.isTop(), true);
assert.equal(card.isTop(), false);
await back();
assert.deepEqual(closed, ['flyer']);
assert.equal(card.isTop(), true);
assert.ok(classes.has('has-layer'));
await back();
assert.deepEqual(closed, ['flyer', 'card']);
assert.equal(at, 0);
assert.equal(classes.size, 0);

// Closed by its own button: gone at once, and no dead entry stays behind.
closed.length = 0;
card = layer('card');
flyer = layer('flyer');
let sheet = layer('sheet');
const answer = sheet.leave();
assert.deepEqual(closed, ['sheet'], 'at once');
await answer;
assert.equal(at, 2);
assert.equal(flyer.isTop(), true, 'what lies under it stays');
await sheet.leave();
assert.equal(at, 2, 'closing twice goes back once');

// A layer takes what lies on it along, and says so.
layer('sheet');
await flyer.leave();
assert.deepEqual(closed, ['sheet', 'sheet (all)', 'flyer']);
assert.equal(at, 1);

// Escape closes the top one, but not under a dialog.
dialog = {};
key('Escape');
await later();
assert.equal(card.isTop(), true);
dialog = null;
key('Escape');
await later();
assert.equal(closed.at(-1), 'card');
assert.equal(at, 0);
key('Escape');
assert.equal(at, 0, 'nothing open, nothing done');

// Off to another screen.
closed.length = 0;
layer('card');
layer('flyer');
await leaveAll();
assert.deepEqual(closed, ['flyer (all)', 'card']);
assert.equal(at, 0);
await leaveAll();
assert.equal(at, 0);

// A link to another page: everything over this one goes.
closed.length = 0;
layer('card');
layer('flyer');
history.pushState(null);
tell('popstate');
assert.deepEqual(closed, ['flyer (all)', 'card']);
await later();
assert.equal(at, 3, 'and the new address stays');
entries = [{ spot: 'a' }];
at = 0;

// Closed and opened again before the browser answered.
closed.length = 0;
card = layer('card');
card.leave();
let next = layer('next');
await later();
assert.deepEqual(closed, ['card'], 'the step back does not close the new one');
assert.equal(next.isTop(), true);
await back();
assert.deepEqual(closed, ['card', 'next']);
assert.equal(at, 0);

// Two closed right after each other: one step back at a time.
closed.length = 0;
card = layer('card');
flyer = layer('flyer');
steps = 0;
flyer.leave();
await card.leave();
assert.deepEqual(closed, ['flyer', 'card']);
assert.equal(at, 0);
assert.equal(steps, 2);

// A stack closed and a new one opened before the browser answered: it gets an
// entry of its own, so Back closes it.
closed.length = 0;
card = layer('card');
layer('flyer');
card.leave();
next = layer('next');
at = 2; // this browser counted from where it was when it was asked
await later();
assert.equal(history.state.layer, 1);
await back();
assert.deepEqual(closed, ['flyer (all)', 'card', 'next']);

// A browser that has nowhere to go back to.
entries = [{ spot: 'a' }];
at = 0;
closed.length = 0;
card = layer('card');
deaf = true;
await card.leave();
assert.equal(history.state.layer, 0, 'the entry says that nothing is open');
deaf = false;
layer('card');
await back();
assert.deepEqual(closed, ['card', 'card']);

console.log('layers tests passed');
