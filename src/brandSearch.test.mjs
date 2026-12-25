// A search for a brand finds the brand, wherever a store writes it. Every name
// here was a real answer of a store or of the flyers on 2026-12-25.
// Run: node src/brandSearch.test.mjs
import assert from 'node:assert/strict';
import { flyerListing } from './compare.js';
import { isRelevant, matchStage, namesBrand, relevance } from './match.js';
import { rankOnlineResults } from './onlineStores.js';

const shown = (query, items) => rankOnlineResults(items.map((i) => ({ price: 10, size: '', ...i })), query).primary.map((i) => i.name);

/* --- the stores ------------------------------------------------------------------ */

// Tamimi and Danube keep the brand out of the name: a search for it found nothing.
assert.deepEqual(shown('langnese', [
  { name: 'Pure Bee Honey', brand: 'Langnese' },
  { name: 'Pure Bee Buenhoning Honey', brand: 'Langnese' },
  { name: 'Acacia Honey', brand: 'Al Shifa' },
]), ['Pure Bee Honey', 'Pure Bee Buenhoning Honey']);
assert.deepEqual(shown('لانجنيز', [{ name: 'عسل نحل صافي', brand: 'لانجنيز' }, { name: 'عسل سدر', brand: 'الشفاء' }]), ['عسل نحل صافي']);
assert.deepEqual(shown('Almarai', [{ name: 'Cooking Cream', brand: 'Almarai' }]), ['Cooking Cream']);

// However it is spaced, in either direction.
for (const [query, brand] of [['al marai', 'Almarai'], ['almarai', 'Al Marai'], ['Al-Kabeer', 'Al Kabeer'], ['المراعي', 'المراعى'],
  ['johnsons', "Johnson's"], ["johnson's", "Johnson's"], ['johnson', "Johnson's"], ['nestle', 'Nestlé'], ['7 up', '7UP'],
  ['coca cola', 'Coca-Cola'], ['almarai 1L', 'Almarai'], ['تايد', 'Tide']]) {
  assert.ok(namesBrand({ brand }, query), `${query} is ${brand}`);
  assert.equal(shown(query, [{ name: 'Assorted', brand }]).length, 1, `${query} shows ${brand}`);
}
// The words a brand begins with.
assert.ok(namesBrand({ brand: 'Dove Men+Care' }, 'dove'));
assert.ok(namesBrand({ brand: 'California Garden' }, 'california'));

// Part of a word is not the brand, and neither is a word further in.
for (const [query, brand] of [['honey', 'Honeywell'], ['farm', 'Crystal Farm'], ['kiri', 'Kirkland'], ['sam', 'Samsung'],
  ['alma', 'Almarai'], ['garden', 'California Garden'], ['dove', 'Doves Farm']]) {
  assert.ok(!namesBrand({ brand }, query), `${query} is not ${brand}`);
}
// A product is not the brand named after it, unless that is the whole name.
assert.ok(!isRelevant({ name: 'Sensitive Wipes', brand: 'Water Wipes' }, 'water'));
assert.ok(!isRelevant({ name: 'Sun Lotion', brand: 'Banana Boat' }, 'banana'));
assert.ok(isRelevant({ name: 'Shawarma Marinated Italian', brand: 'Golden Chicken' }, 'golden chicken'));
assert.ok(!namesBrand({ brand: '' }, 'milk') && !namesBrand({}, 'milk') && !namesBrand({ brand: 'Almarai' }, ''));

// A brand and a product still have to match the product.
const mixed = rankOnlineResults([
  { name: 'Full Fat Milk', brand: 'Almarai', price: 6 }, { name: 'Greek Yoghurt', brand: 'Almarai', price: 5 }, { name: 'Full Fat Milk', brand: 'Nadec', price: 6 },
], 'almarai milk');
assert.deepEqual(mixed.primary.map((i) => i.brand), ['Almarai']);

// Found by its brand, a product ranks with the real matches, below the ones
// that carry the word in the name.
const byBrand = { name: 'Pure Bee Honey', brand: 'Langnese' };
const byName = { name: 'Langnese Bee Honey', brand: 'Langnese' };
assert.equal(matchStage(byBrand, 'langnese'), 4);
assert.ok(relevance(byBrand, 'langnese') >= 45 && relevance(byBrand, 'langnese') < relevance(byName, 'langnese'));

/* --- the flyers -------------------------------------------------------------------- */

const flyer = (name, nameAr, brandNameEn, brandNameAr, brandSlug) => ({ store: 'panda', price: 9.95, name, nameAr, brandNameEn, brandNameAr, brandSlug });
const sadia = flyer('SADIA CHICKEN NUGGETS', 'ناجتس دجاج', 'Sadia', 'ساديا', 'sadia');
// 191 of the 200 flyer offers for ساديا were thrown away: their Arabic name is
// the product, and the brand stands beside it.
for (const query of ['sadia', 'ساديا', 'دجاج ساديا', 'ناجتس ساديا']) assert.ok(flyerListing(sadia, query), query);
assert.ok(flyerListing(flyer('AL MARAI CONDENSED MILK', 'حليب مكثف محلى', 'Almarai', 'المراعي', 'almarai'), 'almarai'));
assert.ok(flyerListing(flyer('AL MARAI CONDENSED MILK', 'حليب مكثف محلى', 'Almarai', 'المراعي', 'almarai'), 'al marai'));
// A tile with two brands is both.
const two = flyer('Frozen Vegetables', 'خضار مشكلة مجمد', 'Montana / Dari', 'مونتانا / داري', null);
for (const query of ['montana', 'dari', 'داري', 'مونتانا']) assert.ok(flyerListing(two, query), query);
assert.equal(flyerListing(two, 'sadia'), null);
// The flyer's own text also names brands that aren't on the tile ("Wow!" beside
// the onions, almarai beside a feta): only the brand read off the tile counts.
assert.equal(flyerListing(flyer('Onion Red Per Kg', 'بصل أحمر', null, null, 'archive-wow'), 'wow'), null);
assert.equal(flyerListing(flyer('TROFOS GREEK FETA CHEESE', 'جبن فيتا يوناني', 'TROFOS', null, 'almarai'), 'المراعي'), null);

console.log('brandSearch: all passed');
