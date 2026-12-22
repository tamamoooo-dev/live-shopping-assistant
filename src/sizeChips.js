// sizeChips.js — the sizes a search found, to cut a long list down to one: a
// search for milk answers with the 150 ml cups first, and the shopper came for
// 2 litres. A view over the list, nothing more: no order changes.

import { getLang, t, tn } from './i18n.js';

const SAME = 0.03; // 180 and 185 ml are one size (what match.js sizeContradicts allows)

// What a shopper picks by: how much one item holds (a 6 × 200 ml pack is of
// 200 ml), and for counted goods how many there are (30 eggs).
const amountOf = (size) => Number(size?.unit === 'pcs' ? size.total : size?.each) || 0;

// `choice`: { unit, amount }
export function isOfSize(size, choice) {
  const amount = amountOf(size);
  return Boolean(amount) && size.unit === choice.unit
    && Math.abs(amount - choice.amount) / Math.max(amount, choice.amount) <= SAME;
}

// The sizes worth a button: found at least twice, the commonest `max` of them,
// the commonest unit first and smallest to largest within it.
// -> [{ unit, amount, count }]
export function sizeChoices(sizes, max = 8) {
  const units = new Map(); // unit -> how often each amount was found
  for (const size of sizes) {
    const amount = amountOf(size);
    if (!amount) continue;
    if (!units.has(size.unit)) units.set(size.unit, new Map());
    const found = units.get(size.unit);
    found.set(amount, (found.get(amount) || 0) + 1);
  }
  const choices = [];
  const total = new Map();
  for (const [unit, found] of units) {
    total.set(unit, [...found.values()].reduce((a, b) => a + b, 0));
    // The commonest amount names the button, and its near twins go with it.
    const left = [...found].sort((a, b) => b[1] - a[1] || a[0] - b[0]);
    while (left.length) {
      const [amount] = left[0];
      let count = 0;
      for (let i = left.length - 1; i >= 0; i -= 1) {
        if (!isOfSize({ unit, each: left[i][0], total: left[i][0] }, { unit, amount })) continue;
        count += left[i][1];
        left.splice(i, 1);
      }
      if (count > 1) choices.push({ unit, amount, count });
    }
  }
  return choices
    .sort((a, b) => b.count - a.count || a.amount - b.amount)
    .slice(0, max)
    .sort((a, b) => total.get(b.unit) - total.get(a.unit) || a.unit.localeCompare(b.unit) || a.amount - b.amount);
}

// A size as match.js or the engine writes it ("6 × 1.5 L"), in the reader's
// words; anything else in it stays as it is. To show, never to compare.
export function sizeWords(label) {
  const text = String(label || '');
  if (getLang() !== 'ar') return text;
  return text.replace(/(\d+(?:\.\d+)?)\s*(ml|l|g|kg|pcs)(?![a-z])/gi, (all, count, unit) => (
    unit.toLowerCase() === 'pcs' ? tn('size.pcs', Number(count)) : t(`size.${unit.toLowerCase()}`, { count })));
}

// "150 ml", "1.5 L", "30 pcs"
export function sizeText({ unit, amount }) {
  if (unit === 'pcs') return tn('size.pcs', amount);
  const large = amount >= 1000;
  const key = unit === 'ml' ? (large ? 'size.l' : 'size.ml') : (large ? 'size.kg' : 'size.g');
  return t(key, { count: Number((large ? amount / 1000 : amount).toFixed(2)) });
}
