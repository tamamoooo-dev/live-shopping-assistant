// The words shoppers type for what our names call something else: the same list
// as the engine's (matching.js), on names of live offers of 2026-12-25.
// Run: node src/searchWords.test.mjs
import assert from 'node:assert/strict';
import { flyerListing } from './compare.js';
import { isPrimaryMatch, matchStage } from './match.js';

const flyer = (name, nameAr) => ({ store: 'farm', price: 9.95, name, nameAr });
const FLOUR = flyer('Foom White Flour', 'دقيق أبيض');
const TAHINI = flyer('Al Jameel Finest Tahini', 'طحينة الجميل');
for (const [query, offer] of [
  ['طحين', FLOUR], ['دقيق', FLOUR], ['flour', FLOUR], ['طحين', flyer('FIRST MILLS', 'طحين سوبر فاخر')], ['flour', flyer('FIRST MILLS', 'طحين سوبر فاخر')],
  ['مكرونة', flyer('AL JOUD MACARONI', 'معكرونة الجود')], ['pasta', flyer('AL JOUD MACARONI', 'معكرونة الجود')], ['باستا', flyer('1881 ORGANIC PASTA', 'معكرونة عضوي')],
  ['جمبري', flyer('Al Kabeer Medium Shrimp', 'روبيان متوسط')], ['ربيان', flyer('Farmed Prawns Defrosted', 'روبيان')],
  ['مشروم', flyer('WHITE MUSHROOM', 'فطر أبيض')], ['بازيلا', flyer('Countryside Taste Green Peas', 'بازلاء')], ['كيكة', flyer('Bells Rich Plum Cake', 'كيك برقوق')],
  ['بسكوت', flyer('Memories Tea Biscuit', 'بسكويت ميموريز')], ['شوكلاتة', flyer('TOBLERONE', 'شوكولاتة توبليرون')], ['كبدة', flyer('OSOUL CHICKEN LIVER', 'كبد دجاج')],
  ['كتشب', flyer('RANA KETCHUP 340GM', 'كاتشب رانا')], ['مخللات', flyer('TANGY MIXED PICKLE', 'مخلل متنوع')], ['لحمة', flyer('Anaam Saudi Mutton Mince', 'لحم غنم سعودي مفروم')],
  ['هوت دوج', flyer('Seara Chicken Franks', 'نقانق دجاج')], ['اكياس زبالة', flyer('Rex Garbage Bag', 'أكياس قمامة')], ['كاسات', flyer('CENTURY PAPER CUPS', 'سنشري أكواب ورق')],
  ['آيسكريم', flyer('Al Amal Ice Cream', 'آيس كريم')], ['كورن فليكس', flyer("Natur's Corn Flakes", 'رقائق الذرة')], ['منقا', flyer('ORIGINAL MANGO DRINK', 'مشروب مانجو')],
  ['toothpaste', flyer('COLGATE TOOTH PASTE GREEN', 'معجون أسنان أخضر')], ['حفايظ', flyer('Fine Baby Diapers', 'حفاضات أطفال')], ['شيبسي', flyer('PRINGLES ASTD', 'شيبس متنوع')],
]) {
  assert.ok(flyerListing(offer, query), `${query} finds ${offer.name}`);
}

// A longer word that begins the same is another product.
for (const query of ['طحين', 'دقيق', 'flour']) assert.equal(flyerListing(TAHINI, query), null, `${query} is not tahini`);
assert.ok(flyerListing(TAHINI, 'طحينة'));
assert.equal(flyerListing(flyer('AFTA CHICK PEAS', 'حمص حب'), 'بازلاء'), null);
assert.ok(flyerListing(flyer('AFTA CHICK PEAS', 'حمص حب'), 'حمص'));
// "Ice cream" is one thing: a body cream is not half of it.
assert.equal(matchStage({ name: 'NIVEA CREAM TIN 400ML' }, 'ice cream'), 0);
assert.ok(isPrimaryMatch({ name: 'Galaxy Ice Cream Vanilla' }, 'ice cream'));
// A store may put words between: these two stay two words.
assert.ok(isPrimaryMatch({ name: 'معجون سنسوداين لتبييض الأسنان' }, 'معجون أسنان'));
assert.ok(isPrimaryMatch({ name: 'سائل فيري لغسيل الصحون' }, 'سائل صحون'));

console.log('searchWords: all passed');
