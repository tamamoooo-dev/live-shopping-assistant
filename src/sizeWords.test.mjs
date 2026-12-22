import assert from 'node:assert/strict';

// The language is read once, as the page starts.
globalThis.localStorage = { getItem: () => 'ar' };
const { sizeWords } = await import('./sizeChips.js');
const { buildInsights, offerSize } = await import('./viewer/insights.js');

// Only the units change; what is no size stays as it is written.
const words = {
  '500 ml': '500 مل', '6 × 1.5 L': '6 × 1.5 لتر', '2.25 kg': '2.25 كجم', '12 × 23 g': '12 × 23 جم',
  '30 pcs': '30 حبة', '5 pcs': '5 حبات', '750w': '750w', '3 large': '3 large', '1.5Lt': '1.5Lt',
};
for (const [label, shown] of Object.entries(words)) assert.equal(sizeWords(label), shown);
assert.equal(sizeWords(null), '');

// The product card says the size in its box and beside the lowest price alike.
const offer = { name: 'Sweet Soy Sauce 500ml', size: '500ml', price: 10, store: 'danube' };
const prices = { weeks: 4, variants: [{ key: 'ml:500', sizeUnit: 'ml', sizeTotal: 500, label: '500 ml', lowest: { price: 10, store: 'danube' }, weeks: 4 }] };
assert.equal(offerSize(offer).label, '500 مل');
assert.equal(buildInsights({ offer, prices }).history.label, '500 مل');
console.log('Arabic size tests passed');
