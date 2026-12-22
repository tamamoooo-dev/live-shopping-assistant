import assert from 'node:assert/strict';
import { sizeChoices, isOfSize, sizeText, sizeWords } from './sizeChips.js';
import { parseSize } from './match.js';

const sizes = (...names) => names.map((name) => parseSize(name, ''));
const labels = (list, max) => sizeChoices(list, max).map(sizeText);

// Smallest to largest, only what was found twice; a pack counts by its item.
const milk = sizes('Milk 2 L', 'Milk 2 Ltr', 'Milk 150 ml', 'Milk 150ml', 'Milk 6 x 150 ml', 'Milk 1 L', 'Milk 1L', 'Milk 1.75 L', 'Milk');
assert.deepEqual(labels(milk), ['150 ml', '1 L', '2 L']);
assert.equal(sizeChoices(milk)[0].count, 3);

// Near twins are one size, named by the commonest of them.
const cans = sizes('Cola 330 ml', 'Cola 330 ml', 'Cola 325 ml', 'Cola 185 ml', 'Cola 180 ml', 'Cola 180 ml');
assert.deepEqual(labels(cans), ['180 ml', '330 ml']);
assert.ok(isOfSize(parseSize('Cola 325 ml', ''), { unit: 'ml', amount: 330 }));
assert.ok(!isOfSize(parseSize('Cola 300 ml', ''), { unit: 'ml', amount: 330 }));
assert.ok(!isOfSize(parseSize('Rice 330 g', ''), { unit: 'ml', amount: 330 }));

// The unit most of the offers use comes first (milk powder after the milk).
const mixed = sizes('Milk 1 L', 'Milk 1 L', 'Milk 1 L', 'Milk 2 L', 'Milk 2 L', 'Powder 900 g', 'Powder 900 g', 'Powder 2.25 kg', 'Powder 2.25 kg');
assert.deepEqual(labels(mixed), ['1 L', '2 L', '900 g', '2.25 kg']);
// Counted goods go by how many there are.
assert.deepEqual(labels(sizes('Eggs 30 pcs', 'Eggs 30 pcs', 'Eggs 15 pcs', 'Eggs 15 pcs')), ['15 pcs', '30 pcs']);

// The commonest ones when there are too many, still in order.
const many = sizes(...[1, 2, 3, 4, 5].flatMap((kg) => Array.from({ length: kg + 1 }, () => `Rice ${kg} kg`)));
assert.deepEqual(labels(many, 3), ['3 kg', '4 kg', '5 kg']);

// Nothing read, nothing offered.
assert.deepEqual(sizeChoices([null, undefined, parseSize('Bread', '')]), []);

// A written size stays as it is written in English (Arabic: sizeWords.test.mjs).
for (const label of ['500 ml', '6 × 1.5 L', '30 pcs', '']) assert.equal(sizeWords(label), label);
assert.equal(sizeWords(null), '');
console.log('size chip tests passed');
