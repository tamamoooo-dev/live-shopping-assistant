// priceAlertBrowser.test.mjs — Lulu, Carrefour and noon.com on Check now, read by the
// owner's own browser: the search words, what goes to the engine, when a store
// stops, and the line the card shows. The browser and the engine are stubs.
import assert from 'node:assert/strict';
import {
  BROWSER_CHECK_STORES, ENGINE_BLIND_STORES, BROWSER_QUERIES, browserQueries, observedRow, checkStore, checkWatchInBrowser,
} from './priceAlertBrowser.js';
import { browserResultText, checkedLong } from './priceAlerts.js';

let passed = 0;
const eq = (a, b, m) => { assert.deepEqual(a, b, m); passed += 1; };

eq(BROWSER_CHECK_STORES, ['lulu', 'carrefour', 'noon'], 'the three stores that refuse the engine (noon = www.noon.com)');
eq(ENGINE_BLIND_STORES, ['lulu', 'carrefour'], 'Noon keeps its own chip: the engine reads Noon Minutes');
eq(BROWSER_QUERIES, 3, 'three words per store');

// --- the words ------------------------------------------------------------------
eq(browserQueries('  Uno  kitchen ', ['اونو مناديل مطبخ', 'Uno kitchen', 'أونو مناديل', 'Uno']),
  ['Uno kitchen', 'اونو مناديل مطبخ', 'أونو مناديل'], 'the owner\'s extra words first, no repeats, three at most');
eq(browserQueries(null, ['تندرينا 185', '', null]), ['تندرينا 185'], 'empty words dropped');
eq(browserQueries(null, null), [], 'no words at all');

// --- one result -> one listing for the engine --------------------------------------
const luluResult = {
  id: 4711, name: ' مناديل مطبخ أونو 12 رول ', image: 'https://img.test/u.jpg', price: 14.95, oldPrice: 19.95,
  currency: 'SAR', link: 'https://gcc.luluhypermarket.com/ar-sa/uno-p4711', size: '', brand: 'Uno', discountLabel: '25% Off',
};
eq(observedRow(luluResult, 'Uno'), {
  id: '4711', name: 'مناديل مطبخ أونو 12 رول', brand: 'Uno', size: null, price: 14.95, oldPrice: 19.95, currency: 'SAR',
  link: 'https://gcc.luluhypermarket.com/ar-sa/uno-p4711', image: 'https://img.test/u.jpg', query: 'Uno',
}, 'the fields the engine reads, the search word with it');
eq(observedRow({ ...luluResult, price: 0 }, 'q'), null, 'no price: not sent');
eq(observedRow({ ...luluResult, name: '   ' }, 'q'), null, 'no name: not sent');
eq(observedRow({ ...luluResult, id: '' }, 'q'), null, 'no id: not sent');
eq(observedRow({ ...luluResult, oldPrice: 9 }, 'q').oldPrice, null, 'an "old price" under the price is not one');
eq(observedRow({ ...luluResult, currency: '', link: '', image: null }, 'q').currency, 'SAR', 'riyals unless said');
eq([observedRow({ ...luluResult, inStock: false }, 'q').inStock, 'inStock' in observedRow({ ...luluResult, inStock: 'x' }, 'q')], [false, false],
  'noon.com\'s in-stock goes with the listing, only when it is said');

// --- one store ----------------------------------------------------------------------
const refused = () => Object.assign(new Error('Lulu refuses automated requests.'), { blocked: true });
function stubs(answers, reply = { counts: { seen: 2, match: 1, unsure: 0, waiting: 0 }, alerted: [] }) {
  const asked = [];
  const posted = [];
  return {
    asked,
    posted,
    search: async (store, q) => {
      asked.push(`${store}:${q}`);
      const a = answers[q];
      if (a instanceof Error) throw a;
      return a;
    },
    observe: async (id, body) => {
      posted.push({ id, ...body });
      return reply;
    },
  };
}
const r1 = { id: 1, name: 'A', price: 10 };
const r2 = { id: 2, name: 'B', price: 12 };

let s = stubs({ one: [r1, r2], two: [r2, { id: 3, name: 'C', price: 0 }] });
let out = await checkStore('lulu', 'w1', ['one', 'two'], s);
eq(s.asked, ['lulu:one', 'lulu:two'], 'each word in turn');
eq(s.posted.length, 1, 'one post for the store');
eq([s.posted[0].id, s.posted[0].store, s.posted[0].complete], ['w1', 'lulu', true], 'every word answered: a complete check');
eq(s.posted[0].listings.map((l) => [l.id, l.query]), [['1', 'one'], ['2', 'one']], 'a listing found twice is sent once; unpriced ones not at all');
eq(out, { store: 'lulu', state: 'ok', read: 2, counts: { seen: 2, match: 1, unsure: 0, waiting: 0 }, alerted: [], asked: [] }, 'what the engine made of it');

s = stubs({ one: [r1], two: new Error('Connector HTTP 502') });
out = await checkStore('carrefour', 'w1', ['one', 'two'], s);
eq([out.state, s.posted[0].complete], ['ok', false], 'a word that failed: sent, as an incomplete check');

s = stubs({ one: refused(), two: [r1] });
out = await checkStore('lulu', 'w1', ['one', 'two'], s);
eq([out, s.asked, s.posted.length], [{ store: 'lulu', state: 'stopped' }, ['lulu:one'], 0], 'a refusal stops the store at once; nothing sent');

s = stubs({ one: [r1], two: refused(), three: [r2] });
out = await checkStore('lulu', 'w1', ['one', 'two', 'three'], s);
eq([out.state, s.asked.length, s.posted[0].complete, s.posted[0].listings.length], ['ok', 2, false, 1],
  'refused after a word: what was read is sent, incomplete, and the store is not asked again');

s = stubs({ one: new Error('x'), two: new Error('y') });
out = await checkStore('carrefour', 'w1', ['one', 'two'], s);
eq([out, s.posted.length], [{ store: 'carrefour', state: 'failed' }, 0], 'no word worked: failed, nothing sent');

s = stubs({ one: [r1] }, { error: 'This watch is paused.', status: 409 });
out = await checkStore('lulu', 'w1', ['one'], s);
eq(out, { store: 'lulu', state: 'error', error: 'This watch is paused.' }, 'the engine refused the post');

// --- one watch, every browser store -------------------------------------------------------
const plan = async () => ({ stores: ['lulu', 'carrefour', 'noon'], max: 300, watches: [{ id: 'w1', queries: ['اونو مناديل مطبخ', 'Uno'] }] });
s = stubs({ Uno: [r1], 'اونو مناديل مطبخ': [r2] });
const heard = [];
out = await checkWatchInBrowser({ id: 'w1', searchExtra: null, product: { name: 'x' } }, { onStore: (r) => heard.push(r.store), deps: { ...s, plan } });
eq(out.queries, ['اونو مناديل مطبخ', 'Uno'], 'the engine\'s words for this watch');
eq(out.results.map((r) => [r.store, r.state]), [['lulu', 'ok'], ['carrefour', 'ok'], ['noon', 'ok']], 'every store read');
eq([...heard].sort(), ['carrefour', 'lulu', 'noon'], 'each store reported as it finished');
eq(s.posted.map((p) => p.store).sort(), ['carrefour', 'lulu', 'noon'], 'one post per store');

// Read side by side, sent one at a time: two judgings of one watch at once
// would each write over the other's result.
{
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  let reading = 0; let readingMax = 0; let sending = 0; let sendingMax = 0;
  const deps = {
    plan,
    search: async () => { reading += 1; readingMax = Math.max(readingMax, reading); await sleep(15); reading -= 1; return [r1]; },
    observe: async () => { sending += 1; sendingMax = Math.max(sendingMax, sending); await sleep(15); sending -= 1; return { counts: {}, alerted: [] }; },
  };
  const both = await checkWatchInBrowser({ id: 'w1', searchExtra: null }, { deps });
  eq([readingMax, sendingMax, both.results.map((r) => r.state)], [3, 1, ['ok', 'ok', 'ok']], 'the stores read at once; one post at a time');
}

s = stubs({ 'Goody Tenderina': [r1] });
out = await checkWatchInBrowser({ id: 'w9', searchExtra: null, product: { name: 'Goody Tenderina' } }, { deps: { ...s, plan } });
eq(out.queries, ['Goody Tenderina'], 'a watch the plan does not list: its product name');
out = await checkWatchInBrowser({ id: 'w1' }, { deps: { ...s, plan: async () => ({ error: 'Engine unreachable' }) } });
eq(out, { error: 'Engine unreachable' }, 'no plan: nothing asked');

// --- the card's line per store ------------------------------------------------------------
eq(browserResultText({ store: 'lulu', state: 'ok', read: 34, counts: { match: 2 }, alerted: [] }),
  'Lulu in your browser: 34 read · same product: 2', 'found it');
eq(browserResultText({ store: 'carrefour', state: 'ok', read: 12, counts: { match: 0, unsure: 0, waiting: 0 }, alerted: [] }),
  'Carrefour in your browser: 12 read · your product is not there', 'not there');
eq(browserResultText({ store: 'lulu', state: 'ok', read: 5, counts: { match: 1, unsure: 1, waiting: 3 }, alerted: ['a_1'], asked: ['q_1'] }),
  'Lulu in your browser: 5 read · same product: 1 · not sure: 1 · still being checked: 3 · new alert · a question for you', 'everything at once');
eq(browserResultText({ store: 'carrefour', state: 'failed' }), 'Carrefour: could not be read; try again later', 'failed');
eq(browserResultText({ store: 'lulu', state: 'error', error: 'This watch is paused.' }), 'Lulu: This watch is paused.', 'engine error');
eq(browserResultText({ store: 'lulu', state: 'stopped' }).startsWith('Lulu: '), true, 'stopped: the browser\'s reason');
eq(browserResultText({ store: 'noon', state: 'ok', read: 50, counts: { match: 1 }, alerted: [] }),
  'noon.com in your browser: 50 read · same product: 1', 'noon.com by its own name, apart from Noon Minutes');

// --- "still on" only while the reading is recent ---------------------------------------------
const now = Date.parse('2026-12-08T12:00:00Z');
eq([checkedLong('2026-12-08T00:00:00Z', now), checkedLong('2026-12-07T22:59:00Z', now), checkedLong(null, now)], [false, true, false],
  'older than 13 hours: "last checked", not "still on"');

console.log(`priceAlertBrowser.test: ${passed} passed, 0 failed`);
