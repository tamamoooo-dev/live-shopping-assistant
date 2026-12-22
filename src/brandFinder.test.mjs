// brandFinder.test.mjs — run: node src/brandFinder.test.mjs
import assert from 'node:assert/strict';
import {
  letterKey, soundKey, editDistance, findBrands, splitBrand, brandShortcuts, brandsInOffers, letterOf, byLetter,
} from './brandFinder.js';

const b = (slug, en, ar, offers = 5) => ({ slug, en, ar, offers, stores: 3 });
const brands = [
  b('almarai', 'Almarai', 'المراعي', 182), b('sadia', 'Sadia', 'ساديا', 202), b('nestle', 'Nestle', 'نستله', 40),
  b('nescafe', 'Nescafe', 'نسكافيه', 30), b('alkabeer', 'Al Kabeer', 'الكبير', 84), b('alalali', 'Al Alali', 'العلالي', 26),
  b('lipton', 'Lipton', 'ليبتون', 18), b('galaxy', 'Galaxy', 'جالاكسي', 25), b('tang', 'Tang', 'تانج', 10),
  b('fine', 'Fine', 'فاين', 22), b('persil', 'Persil', 'برسيل', 47), b('riomare', 'Rio Mare', '', 8), b('7days', '7Days', '', 4),
  b('abubint', 'Abu Bint', 'أبو بنت', 7), b('sunbulah', 'Sunbulah', 'السنبلة', 92), b('philips', 'Philips', '', 12),
];
const found = (text) => findBrands(text, brands).map((h) => h.brand.slug);
const first = (text) => found(text)[0];

// Letters: spacing, dashes, capitals and Arabic spelling variants do not count.
assert.equal(letterKey('Al-Kabeer'), letterKey('alkabeer'));
assert.equal(first('AL KABEER'), 'alkabeer');
assert.equal(first('kabeer'), 'alkabeer', 'a word of the name');
assert.equal(first('المراعى'), 'almarai');
assert.equal(first('مراعي'), 'almarai', 'without the article');
assert.equal(first('ابو بنت'), 'abubint');

// The start of a name, busiest brand first.
assert.deepEqual(found('nes'), ['nestle', 'nescafe']);
assert.equal(first('rio'), 'riomare');
assert.equal(first('7'), '7days');

// Typos, but not in short words.
assert.equal(first('almrai'), 'almarai');
assert.equal(first('nestel'), 'nestle', 'two letters swapped');
assert.equal(first('sunbula'), 'sunbulah');
assert.equal(first('galxy'), 'galaxy');
assert.deepEqual(found('tone'), [], 'one letter off a short word is another word');

// By ear, in either alphabet.
assert.equal(soundKey('نستله'), soundKey('Nestle'));
assert.equal(soundKey('ليبتون'), soundKey('lepton'));
assert.equal(first('lepton'), 'lipton');
assert.equal(first('perzil'), 'persil');
assert.equal(first('فيليبس'), 'philips', 'a brand with no Arabic name');
assert.equal(first('ريو ماري'), 'riomare');
assert.notEqual(soundKey('milk'), soundKey('Al Emlaq'), 'a vowel at the start is heard');

assert.deepEqual(found('zzzz'), []);
assert.deepEqual(found('  '), []);

// A better step always leads, whatever the number of offers.
assert.equal(findBrands('fine', brands)[0].step, 0);
assert.ok(findBrands('al', brands).every((h, i, all) => !i || all[i - 1].step <= h.step));

// A brand and a product in one text, in the order each language puts them.
const split = (text) => { const s = splitBrand(text, brands); return s && [s.brand.slug, s.rest]; };
assert.deepEqual(split('sadia'), ['sadia', '']);
assert.deepEqual(split('almarai fresh milk'), ['almarai', 'fresh milk']);
assert.deepEqual(split('حليب المراعي'), ['almarai', 'حليب']);
assert.deepEqual(split('تونة ريو'), null);
assert.deepEqual(split('Al Kabeer burger'), ['alkabeer', 'burger'], 'a name of two words');
assert.equal(split('milk'), null);
assert.equal(split(''), null);

// What a search box offers while it is being typed in.
const offered = (text) => brandShortcuts(text, brands).map((s) => [s.brand.slug, s.rest].filter(Boolean).join('+'));
assert.deepEqual(offered('nes'), ['nestle', 'nescafe']);
assert.deepEqual(offered('ne'), [], 'too short to be sure');
assert.deepEqual(offered('sadia nuggets'), ['sadia+nuggets']);
assert.deepEqual(offered('almrai'), ['almarai'], 'a clear typo');
assert.deepEqual(offered('milk'), []);

assert.equal(editDistance('abc', 'acb'), 1);
assert.equal(editDistance('abc', 'xyz'), Infinity);

// Who has the product this week.
assert.deepEqual(
  brandsInOffers([
    { brandSlug: 'sadia', price: 12 }, { brandSlug: 'almarai' }, { brandSlug: 'sadia', price: 9.5 }, { brandSlug: null, price: 1 }, { brandSlug: 'gone', price: 1 },
  ], brands).map(({ brand, count, from }) => [brand.slug, count, from]),
  [['sadia', 2, 9.5], ['almarai', 1, null]],
);

// The alphabet.
assert.equal(letterOf(brands[0], 'en'), 'A');
assert.equal(letterOf(brands[0], 'ar'), 'م', 'the article is skipped');
assert.equal(letterOf(b('x', '7Bahar', ''), 'en'), '#');
assert.equal(byLetter(brands, 'en')[0].letter, '#');
const ar = byLetter(brands, 'ar').map((g) => g.letter);
assert.ok(ar.indexOf('ا') < ar.indexOf('ن') && ar.indexOf('ن') < ar.indexOf('R'), 'the other alphabet comes last');
assert.deepEqual(byLetter(brands, 'en').find((g) => g.letter === 'A').brands.map((x) => x.slug), ['abubint', 'alalali', 'alkabeer', 'almarai']);

console.log('brand finder tests passed');
