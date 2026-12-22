// bestValue.test.mjs — "Best value" ranks what was asked for by its price per
// unit, and is not fooled by a misread size (2026-12-22).
import assert from 'node:assert/strict';
import { bestValueFirst, commonUnit, misreadUnits } from './bestValue.js';

const item = (name, price, value, unit = 'kg', { asked = true, stage = 4, band = 3 } = {}) =>
  ({ name, price, up: value == null ? null : { value, unit }, asked, stage, band });
const unitOf = (e) => e.up;
const isAsked = (e) => e.asked;
function rank(entries) {
  const { order, unit } = bestValueFirst(entries, {
    isAsked,
    unitOf,
    wrong: misreadUnits(entries, { isAsked, unitOf }),
    kinship: (a, b) => b.band - a.band,
    closeness: (a, b) => b.stage - a.stage || b.band - a.band,
    byPrice: (a, b) => a.price - b.price,
  });
  return { names: order.map((e) => e.name), unit };
}

/* the cheapest per kg leads, whatever its name begins with */
assert.deepEqual(rank([
  item('Rice Abu Gadr 10 kg', 64.95, 6.5, 'kg', { stage: 5 }),
  item('Ama Basmati Rice 5 kg', 22.99, 4.6),
  item('Rice King 10 kg', 65.99, 6.6, 'kg', { stage: 5 }),
]).names, ['Ama Basmati Rice 5 kg', 'Rice Abu Gadr 10 kg', 'Rice King 10 kg']);

/* a misread size is no bargain: the pack stands among those without one */
const cheeses = [
  item('Kiri Squares 30×500g', 37.8, 2.52),
  item('Egyptian Cream Cheese', 11.95, 11.95),
  item('Roaya Cream Cheese', 6.95, 13.9),
  item('Puck Squares', 4.75, 43.98),
  item('L’usine Cream Cheese', 3.5, 31.25),
  item('Hungarian Cream Cheese', 1.7, 17),
];
assert.equal(rank(cheeses).names[0], 'Egyptian Cream Cheese');
assert.equal(rank(cheeses).names.at(-1), 'Kiri Squares 30×500g');

/* sweets among the results do not make the big bag look impossible */
const sugar = [
  item('Al Osra 12 kg', 45.99, 3.83), item('Al Osra 1 kg', 3.75, 3.75), item('White sugar', 4.95, 4.95), item('Brown sugar', 3.49, 6.98),
  ...[60, 80, 90, 100, 120, 140].map((v, i) => item(`Sugar free sweet ${i}`, 9, v, 'kg', { asked: false, stage: 2, band: 0 })),
];
assert.equal(misreadUnits(sugar, { isAsked, unitOf }).size, 0);
assert.deepEqual(rank(sugar).names.slice(0, 4), ['Al Osra 1 kg', 'Al Osra 12 kg', 'White sugar', 'Brown sugar']);

/* prices per litre and per kg are never mixed; the unit is that of the products asked for */
const tea = rank([
  item('Ice tea', 2.5, 7.8, 'L'),
  item('Loose tea', 21.95, 48.35), item('Tea bags', 34.95, 186), item('Green tea', 12, 90),
  ...[1, 2, 3, 4].map((v) => item(`Drink ${v}`, 2, v, 'L', { asked: false, stage: 1, band: 0 })),
]);
assert.equal(tea.unit, 'kg');
assert.deepEqual(tea.names.slice(0, 4), ['Loose tea', 'Green tea', 'Tea bags', 'Ice tea']);

/* fresh tomatoes before tinned ones, however cheap the tin */
assert.deepEqual(rank([
  item('Peeled tomatoes, tin', 2, 5, 'kg', { band: 2 }), item('Tomato', 4.99, 4.99), item('Tomato, box', 13, 6.5),
]).names, ['Tomato', 'Tomato, box', 'Peeled tomatoes, tin']);

/* what only resembles the search stays below, by likeness first */
assert.deepEqual(rank([
  item('Honey yoghurt', 5.5, 34.4, 'kg', { asked: false, stage: 2, band: 0 }),
  item('Honey', 23.95, 47.9),
  item('Honey cream', 6.95, 44.8, 'kg', { asked: false, stage: 3, band: 1 }),
]).names, ['Honey', 'Honey cream', 'Honey yoghurt']);

/* nothing has a size: plain price */
assert.deepEqual(rank([item('B', 3, null), item('A', 2, null)]).names, ['A', 'B']);
assert.equal(commonUnit([], unitOf), null);

console.log('bestValue tests passed');
