// brandFinder.js — finding a brand among hundreds. PURE (no DOM), covered by
// brandFinder.test.mjs.
//
// A shopper types what they remember: the start of the name, a word of it, the
// name in the other alphabet, or a spelling by ear. Each is a step, and a
// better step always comes first:
//   0 the name itself        1 the name starts so       2 a word of it does
//   3 somewhere inside       4 a letter or two off      5 sounds the same

import { normalizeText } from './match.js';

/* --- two ways to write a name down ------------------------------------------ */

const plain = (text) => normalizeText(text || '');
// Letters only: "Al Kabeer", "Al-Kabeer" and "AlKabeer" are one name.
export const letterKey = (text) => plain(text).replace(/ /g, '');

// The consonants, with Arabic and Latin letters on one scale, so "نستله",
// "nestle" and "nesstly" meet. Vowels are what spellings differ in most, so
// only a vowel at the very start is kept: "milk" is not "Emlaq".
const ARABIC = {
  ب: 'b', پ: 'b', ت: 't', ط: 't', ث: 't', ج: 'g', چ: 'g', غ: 'g', گ: 'g', ح: 'h', ه: 'h', خ: 'k', ق: 'k', ك: 'k', ک: 'k',
  د: 'd', ذ: 'd', ض: 'd', ر: 'r', ز: 's', س: 's', ص: 's', ظ: 's', ش: 'x', ف: 'f', ڤ: 'f', ل: 'l', م: 'm', ن: 'n',
};
const LATIN = { p: 'b', b: 'b', t: 't', j: 'g', g: 'g', h: 'h', k: 'k', q: 'k', d: 'd', r: 'r', z: 's', s: 's', f: 'f', v: 'f', l: 'l', m: 'm', n: 'n' };
export function soundKey(text) {
  const word = plain(text).split(' ').filter((w, i, all) => !(all.length > 1 && (w === 'al' || w === 'el' || w === 'ال')))
    .map((w) => (w.startsWith('ال') && w.length > 4 ? w.slice(2) : w))
    .join('')
    .replace(/sh|ch|تش/g, 'ش').replace(/kh/g, 'k').replace(/gh/g, 'g').replace(/ph/g, 'f').replace(/th/g, 't')
    .replace(/x/g, 'ks').replace(/c(?=[eiy])/g, 's').replace(/c/g, 'k')
    .replace(/[hه]$/, '');
  let key = /^[aeiouاأإآعء]/.test(word) ? 'a' : '';
  for (const letter of word) {
    const sound = ARABIC[letter] || LATIN[letter] || '';
    if (sound && sound !== key.at(-1)) key += sound;
  }
  return key;
}

/* --- how far apart two spellings are ---------------------------------------- */

// Edits between a and b (a swap of neighbours is one), or Infinity past `max`.
export function editDistance(a, b, max = 2) {
  if (Math.abs(a.length - b.length) > max) return Infinity;
  let before = [];
  let last = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i += 1) {
    const row = [i];
    let best = i;
    for (let j = 1; j <= b.length; j += 1) {
      const swap = i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1] ? before[j - 2] + 1 : Infinity;
      row[j] = Math.min(last[j] + 1, row[j - 1] + 1, last[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1), swap);
      if (row[j] < best) best = row[j];
    }
    if (best > max) return Infinity;
    before = last;
    last = row;
  }
  return last[b.length] <= max ? last[b.length] : Infinity;
}

/* --- finding ------------------------------------------------------------------ */

// The keys of a brand's names, worked out once per brand.
const cards = new WeakMap();
function cardOf(brand) {
  let card = cards.get(brand);
  if (!card) {
    const names = [brand.en, brand.ar].filter(Boolean);
    card = names.map((name) => ({
      key: letterKey(name),
      words: plain(name).split(' ').filter(Boolean),
      sound: soundKey(name),
    }));
    cards.set(brand, card);
  }
  return card;
}

function stepOf(query, brand) {
  let best = Infinity;
  for (const { key, words, sound } of cardOf(brand)) {
    if (!key) continue;
    if (key === query.key) return 0;
    if (key.startsWith(query.key)) best = Math.min(best, 1);
    else if (words.some((w) => w.startsWith(query.key) || (w.startsWith('ال') && w.slice(2).startsWith(query.key)))) best = Math.min(best, 2);
    else if (query.key.length >= 4 && key.includes(query.key)) best = Math.min(best, 3);
    if (best < 4) continue;
    // A typo, in the whole name or in the part typed so far. Short words are
    // left alone: one letter off "tang" is half the catalogue.
    const slack = query.key.length >= 7 ? 2 : query.key.length >= 4 ? 1 : 0;
    if (slack && key[0] === query.key[0]
      && (editDistance(query.key, key, slack) <= slack
        || (query.key.length >= 5 && editDistance(query.key, key.slice(0, query.key.length), 1) <= 1))) best = 4;
    else if (query.sound.replace(/^a/, '').length >= 3 && (sound === query.sound || (query.sound.length >= 4 && sound.startsWith(query.sound)))) best = Math.min(best, 5);
  }
  return best;
}

// The brands a text could mean, best first: [{ brand, step }]. Within a step
// the brand with the most offers leads.
export function findBrands(text, brands, limit = 30) {
  const query = { key: letterKey(text), sound: soundKey(text) };
  if (!query.key) return [];
  return brands
    .map((brand) => ({ brand, step: stepOf(query, brand) }))
    .filter((hit) => hit.step < Infinity)
    .sort((a, b) => a.step - b.step || b.brand.offers - a.brand.offers)
    .slice(0, limit);
}

// A brand's name, letter for letter -> the brand (the busiest, when two share it).
const byName = new WeakMap();
function nameIndex(brands) {
  let index = byName.get(brands);
  if (!index) {
    index = new Map();
    for (const brand of brands) {
      for (const name of [brand.en, brand.ar]) {
        const key = letterKey(name);
        if (key && !(index.get(key)?.offers >= brand.offers)) index.set(key, brand);
      }
    }
    byName.set(brands, index);
  }
  return index;
}

// A text that names a brand outright, with or without a product: "sadia",
// "almarai milk", "حليب المراعي" (Arabic puts the brand last).
// -> { brand, rest } or null; `rest` is the product, as it was typed.
export function splitBrand(text, brands) {
  const words = (text || '').trim().split(/\s+/).filter(Boolean);
  const index = nameIndex(brands);
  for (let n = Math.min(words.length, 4); n > 0; n -= 1) {
    for (const [name, rest] of [[words.slice(0, n), words.slice(n)], [words.slice(-n), words.slice(0, -n)]]) {
      const brand = index.get(letterKey(name.join(' ')));
      if (brand) return { brand, rest: rest.join(' ') };
    }
  }
  return null;
}

// The brands worth offering under a search box while it is being typed in: the
// one named outright, else the two likeliest beginnings, else a clear typo.
// -> [{ brand, rest }]
export function brandShortcuts(text, brands) {
  const named = splitBrand(text, brands);
  if (named) return [named];
  const letters = letterKey(text).length;
  if (letters < 3) return [];
  const hits = findBrands(text, brands, 2);
  const starts = hits.filter((hit) => hit.step === 1 || (hit.step === 2 && letters >= 4));
  const picks = starts.length ? starts : hits.filter((hit) => hit.step === 4 && letters >= 5).slice(0, 1);
  return picks.map(({ brand }) => ({ brand, rest: '' }));
}

/* --- who sells it ---------------------------------------------------------------- */

// This week's offers for a product, gathered by brand:
// [{ brand, count, from }], `from` being its lowest price.
export function brandsInOffers(offers, brands) {
  const bySlug = new Map(brands.map((b) => [b.slug, b]));
  const sellers = new Map();
  for (const offer of offers) {
    const brand = bySlug.get(offer.brandSlug || offer.brand?.slug);
    if (!brand) continue;
    const seller = sellers.get(brand) || { brand, count: 0, from: null };
    seller.count += 1;
    if (offer.price > 0 && (seller.from === null || offer.price < seller.from)) seller.from = offer.price;
    sellers.set(brand, seller);
  }
  return [...sellers.values()].sort((a, b) => b.count - a.count || b.brand.offers - a.brand.offers);
}

/* --- the alphabet ------------------------------------------------------------------ */

const shownName = (brand, lang) => (lang === 'ar' ? brand.ar || brand.en : brand.en || brand.ar) || '';
// Arabic indexes skip the article: المراعي stands under م, not under ا.
const withoutArticle = (name) => name.replace(/^ال(?=[\u0621-\u064A]{2})/, '');

export function letterOf(brand, lang) {
  const first = plain(withoutArticle(shownName(brand, lang).trim())).charAt(0).toUpperCase();
  return /[A-Z\u0621-\u064A]/.test(first) ? first : '#';
}

// Brands under their first letter, in reading order: [{ letter, brands }].
// Digits come first; the other alphabet comes last.
export function byLetter(brands, lang) {
  const collator = new Intl.Collator(lang, { sensitivity: 'base', numeric: true });
  const groups = new Map();
  for (const brand of brands) {
    const letter = letterOf(brand, lang);
    if (!groups.has(letter)) groups.set(letter, []);
    groups.get(letter).push(brand);
  }
  const own = (letter) => (letter === '#' ? 0 : /[A-Z]/.test(letter) === (lang !== 'ar') ? 1 : 2);
  return [...groups]
    .sort(([a], [b]) => own(a) - own(b) || collator.compare(a, b))
    .map(([letter, list]) => ({
      letter,
      brands: list.sort((a, b) => collator.compare(withoutArticle(shownName(a, lang)), withoutArticle(shownName(b, lang)))),
    }));
}
