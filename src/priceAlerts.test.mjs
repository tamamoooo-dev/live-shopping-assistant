// priceAlerts.test.mjs — the Alerts tab's pure helpers: item sizes as the
// owner reads them, and the flyer anchor the engine keys flyer offers by.
import assert from 'node:assert/strict';
import { itemText, flyerWatchListing } from './priceAlerts.js';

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

console.log(`priceAlerts.test: ${passed} passed, 0 failed`);
