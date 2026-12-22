// The cart's own store: what the page takes off must come back exactly as it was.
import assert from 'node:assert/strict';

const kept = new Map();
globalThis.localStorage = {
  getItem: (k) => (kept.has(k) ? kept.get(k) : null),
  setItem: (k, v) => kept.set(k, String(v)),
};
let events = 0;
globalThis.window = { dispatchEvent: () => { events++; } };

const { addToCart, cartItems, cartCount, setQty, removeLines, putBack, togglePurchased } = await import('./cart.js');

const seed = (n) => {
  kept.clear();
  const lines = Array.from({ length: n }, (_, i) => ({
    id: `line-${i}`, name: `Item ${i}`, qty: i + 1, addedAt: `2026-12-22T10:0${i}:00.000Z`,
  }));
  kept.set('lsa.cart.v1', JSON.stringify(lines));
};
const ids = () => cartItems().map((it) => it.id);
const raw = () => kept.get('lsa.cart.v1');

// Everything taken off and brought back: the same cart, byte for byte.
seed(5);
let before = raw();
const all = cartItems();
removeLines(all.map((it) => it.id));
assert.equal(cartItems().length, 0);
putBack(all);
assert.equal(raw(), before);

// One line from the middle returns to its own place, with its quantity.
const middle = cartItems().filter((it) => it.id === 'line-2');
removeLines(['line-2']);
assert.deepEqual(ids(), ['line-4', 'line-3', 'line-1', 'line-0']);
putBack(middle);
assert.equal(raw(), before);

// A line that is back in the cart by then is not doubled.
removeLines(['line-1']);
addToCart({ id: 'line-1', name: 'Item 1' });
const count = cartCount();
putBack([{ id: 'line-1', name: 'Item 1', qty: 2, addedAt: '2026-12-22T10:01:00.000Z' }]);
assert.equal(cartCount(), count);

// Quantity 0 takes the line off; a bought line keeps its mark through an undo.
seed(3);
setQty('line-0', 0);
assert.deepEqual(ids(), ['line-2', 'line-1']);
togglePurchased('line-1');
const bought = cartItems().filter((it) => it.purchased);
removeLines(bought.map((it) => it.id));
putBack(bought);
assert.equal(cartItems().find((it) => it.id === 'line-1').purchased, true);
assert.ok(events > 8, 'the page hears about every change');

console.log('cart tests passed');
