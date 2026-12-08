// priceAlerts.test.mjs — the Alerts tab's pure helpers: item sizes as the
// owner reads them, and the flyer anchor the engine keys flyer offers by.
import assert from 'node:assert/strict';
import { itemText, flyerWatchListing, packOf, alertNumbers } from './priceAlerts.js';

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
eq(alertNumbers(live), { value: 0.9167, price: 11, pack: 12, checkedAt: '2026-12-08T04:00:00Z' }, 'today\'s numbers win');
eq(alertNumbers({ ...live, now: { value: null, price: 11, pack: null, checkedAt: 'x' } }), { value: 0.8325, price: 9.99, pack: 12, checkedAt: null },
  'no value today: the alert\'s own numbers, no check time');
eq(alertNumbers({ value: 1.25, price: 10, pack: null }), { value: 1.25, price: 10, pack: 8, checkedAt: null }, 'an engine without `now` still reads right');

console.log(`priceAlerts.test: ${passed} passed, 0 failed`);
