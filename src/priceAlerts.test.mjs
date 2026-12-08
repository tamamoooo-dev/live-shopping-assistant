// priceAlerts.test.mjs — the Alerts tab's pure helpers: item sizes as the
// owner reads them, and the flyer anchor the engine keys flyer offers by.
import assert from 'node:assert/strict';
import {
  itemText, flyerWatchListing, packOf, alertNumbers, basisKey, unitOf, unitText, labelItem, eventUnit, packPrice,
  tickRows, matchFrom, variantText,
} from './priceAlerts.js';

let passed = 0;
const eq = (a, b, m) => { assert.deepEqual(a, b, m); passed += 1; };

eq(itemText({ value: 1000, unit: 'ml' }), '1 L', '1000 ml reads as 1 L');
eq(itemText({ value: 1500, unit: 'ml' }), '1.5 L', '1500 ml reads as 1.5 L');
eq(itemText({ value: 330, unit: 'ml' }), '330 ml', 'small volumes stay in ml');
eq(itemText({ value: 185, unit: 'g' }), '185 g', 'grams');
eq(itemText({ value: 2000, unit: 'g' }), '2 kg', 'kilos');
eq(itemText({ value: 1, unit: 'pcs' }), 'piece', 'one piece');
eq(itemText(null), '', 'no item, no text');

const offer = {
  id: 'othaim:central:d4d:1', offerId: '1', store: 'othaim', name: 'Nadec UHT Milk 12x1L', nameAr: 'حليب نادك',
  brandNameEn: 'Nadec', size: '12x1L', price: 50, imageUrl: 'https://img.test/1.jpg', brochureId: 'othaim:central:w49', pageIndex: 3,
};
const l = flyerWatchListing(offer);
eq([l.id, l.provider, l.source, l.size, l.price, l.brand], ['offer:othaim:central:d4d:1', 'othaim', 'flyer', '12x1L', 50, 'Nadec'],
  'a flyer offer is watched as the engine keys it');
eq(l.link, '#/brochures?brochure=othaim%3Acentral%3Aw49&page=3&offer=1', 'its deal opens its own flyer page');
eq(flyerWatchListing({ ...offer, brochureId: null }).link, null, 'no page, no link');

// A live alert shows the price its link opens today (2026-12-08: the owner
// opened alerts and found other prices); an old alert's lost pack is derived.
eq([packOf(10, 1.25), packOf(14.99, 1.2492), packOf(6, 6), packOf(5, 3), packOf(null, 1)], [8, 12, 1, 1, 1],
  'pack = price ÷ per item when whole, else one');
const live = { value: 0.8325, price: 9.99, pack: 12, now: { value: 0.9167, price: 11, pack: 12, checkedAt: '2026-12-08T04:00:00Z' } };
eq(alertNumbers(live), { value: 0.9167, price: 11, pack: 12, checkedAt: '2026-12-08T04:00:00Z', item: null }, 'today\'s numbers win');
eq(alertNumbers({ ...live, now: { value: null, price: 11, pack: null, checkedAt: 'x' } }), { value: 0.8325, price: 9.99, pack: 12, checkedAt: null, item: null },
  'no value today: the alert\'s own numbers, no check time');
eq(alertNumbers({ value: 1.25, price: 10, pack: null }), { value: 1.25, price: 10, pack: 8, checkedAt: null, item: null }, 'an engine without `now` still reads right');
eq(alertNumbers({ value: 35, price: 28, pack: 1, item: { value: 800, unit: 'g' }, now: { value: 35, price: 28, pack: 1, item: { value: 800, unit: 'g' }, checkedAt: 'x' } }).item,
  { value: 800, unit: 'g' }, 'the listing\'s own size: an 800 g pack on a 1 kg watch');

// Per kg, litre or piece (2026-12-08): "1000 g for 30 is better than 800 at 28".
eq([basisKey({ value: 1000, unit: 'g' }), basisKey({ value: 1000, unit: 'ml' }), basisKey({ value: 1, unit: 'pcs' }), basisKey({ value: 185, unit: 'g' }), basisKey(null)],
  ['kg', 'l', 'pc', null, null], 'the three bases');
eq([unitText({ value: 1000, unit: 'g' }), unitText({ value: 1000, unit: 'ml' }), unitText({ value: 1, unit: 'pcs' }), unitText({ value: 185, unit: 'g' })],
  ['kg', 'litre', 'piece', '185 g'], 'per kg, per litre, per piece; an item of its own size as before');
const tuna = { item: { value: 185, unit: 'g' }, pack: 1, basis: { value: 1000, unit: 'g' } };
const tunaOld = { item: { value: 185, unit: 'g' }, pack: 1 };
eq([unitOf(tuna), unitOf(tunaOld), unitOf(null)], [{ value: 1000, unit: 'g' }, { value: 185, unit: 'g' }, null], 'a watch with a basis is per basis; one without, per item');
eq(packPrice(32.4324, tuna), 6, 'a target of 32.43 a kg is 6.00 for the 185 g can');
eq(packPrice(4.1667, { item: { value: 1000, unit: 'ml' }, pack: 12, basis: { value: 1000, unit: 'ml' } }), 50, '4.17 a litre is 50.00 for 12 × 1 L');
eq(packPrice(6, { item: { value: 1000, unit: 'ml' }, pack: 1, basis: { value: 1000, unit: 'ml' } }), null, 'one litre carton: nothing to add');
eq(packPrice(1.25, { item: { value: 1, unit: 'pcs' }, pack: 12, basis: { value: 1, unit: 'pcs' } }), 15, '12 rolls at 1.25 a roll');
eq([packPrice(6, tunaOld), packPrice(5, { item: { value: 1000, unit: 'ml' }, pack: 12 })], [null, 60], 'no basis: the pack equivalent as before');
eq([packPrice(0, tuna), packPrice(30, { item: { value: 500, unit: 'ml' }, pack: 1, basis: { value: 1000, unit: 'g' } })], [null, null], 'no target, or another measure: nothing');
eq([labelItem('1 kg'), labelItem('1 L'), labelItem('1 pc'), labelItem('185 g'), labelItem('1.5 L'), labelItem('330 ml'), labelItem('12 × 1 L'), labelItem(null)],
  [{ value: 1000, unit: 'g' }, { value: 1000, unit: 'ml' }, { value: 1, unit: 'pcs' }, { value: 185, unit: 'g' }, { value: 1500, unit: 'ml' }, { value: 330, unit: 'ml' }, null, null],
  'the engine\'s item labels read back');
const watch = { product: { item: { value: 185, unit: 'g' }, basis: { value: 1000, unit: 'g' } } };
eq([eventUnit({ itemLabel: '1 kg' }, watch), eventUnit({ itemLabel: '185 g' }, watch), eventUnit({ itemLabel: null }, watch)],
  [{ value: 1000, unit: 'g' }, { value: 185, unit: 'g' }, { value: 185, unit: 'g' }],
  'an alert raised per kg reads per kg; an older one per can, even on a watch moved to per kg');

// Ticks (PRICE-ALERT.md §3.1): brand and stated variants on, size off.
const nadec = {
  brand: { id: 'nadec', ar: 'نادك', en: 'Nadec' }, item: { value: 1000, unit: 'ml' },
  match: { brand: true, size: false, open: [] },
  variants: [{ group: 'fat', value: 'full fat' }, { group: 'freshness', value: 'long-life' }],
};
const rows = tickRows(nadec);
eq(rows.map((r) => [r.id, r.checked, r.label]), [
  ['brand', true, 'Brand: Nadec'], ['variant:fat', true, 'Full fat'], ['variant:freshness', true, 'Long-life'], ['size', false, 'Only 1 L'],
], 'the defaults, named');
eq(matchFrom(rows), { brand: true, size: false, open: [] }, 'read back unchanged');
eq(matchFrom(rows.map((r) => (r.id === 'variant:fat' || r.id === 'brand' ? { ...r, checked: false } : r))), { brand: false, size: false, open: ['fat'] },
  'any brand, any fat');
eq(matchFrom(rows.map((r) => (r.id === 'size' ? { ...r, checked: true } : r))), { brand: true, size: true, open: [] }, 'this size only');
eq(tickRows({ ...nadec, brand: null, variants: [], match: { brand: true, size: false, open: ['fat'] } }).map((r) => [r.id, r.checked, r.label]),
  [['brand', true, 'The same brand'], ['size', false, 'Only 1 L']], 'no brand: "the same brand"; no stated variant, no tick');
eq(tickRows({ ...nadec, match: { brand: false, size: true, open: ['freshness'] } }).map((r) => r.checked), [false, true, false, true], 'saved ticks shown as saved');
eq([variantText({ group: 'oil', value: 'sunflower' }), variantText({ group: 'medium', value: 'water / brine' }), variantText({ group: 'x', value: 'odd' })],
  ['Sunflower oil', 'In water or brine', 'odd'], 'variant names; an unknown one as the engine wrote it');

console.log(`priceAlerts.test: ${passed} passed, 0 failed`);
