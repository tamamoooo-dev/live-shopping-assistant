// knownDeals.test.mjs — run: node src/knownDeals.test.mjs
import assert from 'node:assert/strict';
import { noteList, knownDeals, _forgetLists } from './knownDeals.js';

let n = 0;
const offer = (percent, over = {}) => {
  n += 1;
  return {
    id: `o${n}`, store: 'nesto', dept: 'frozen', aisle: 'frozen-food', name: `Thing number ${n} kind${n}`,
    price: 100 - percent, oldPrice: 100, validTo: '2999-01-01', ...over,
  };
};
const percents = (deals) => deals.map((d) => Math.round(d.percent));

// Nothing read: nothing known.
assert.deepEqual(knownDeals({ dept: 'frozen' }), []);

// The list of all stores holds the top of each department, brand and store.
noteList({ rail: 'drops', limit: 120, offset: 0 }, [
  offer(90, { dept: 'bakery', aisle: 'bread' }), offer(80), offer(75, { store: 'lulu', brand: { slug: 'sadia' } }),
  offer(70, { validTo: '2001-01-01' }), offer(65, { aisle: 'frozen-poultry' }), offer(60, { dept: 'bakery', aisle: 'bread' }),
]);
assert.deepEqual(percents(knownDeals({ dept: 'frozen' })), [80, 75, 65], 'what has ended is left out');
assert.deepEqual(percents(knownDeals({ dept: 'frozen', stores: ['lulu'] })), [75]);
assert.deepEqual(percents(knownDeals({ brand: 'sadia' })), [75]);
assert.deepEqual(knownDeals({ dept: 'baby' }), []);

// A department's own page reaches further down, for each of its aisles too.
noteList({ dept: 'frozen', sort: 'discount', offset: 0 }, [
  offer(80), offer(65, { aisle: 'frozen-poultry' }), offer(50, { aisle: 'frozen-poultry' }), offer(40), offer(0, { oldPrice: null }),
]);
assert.deepEqual(percents(knownDeals({ dept: 'frozen', aisle: 'frozen-poultry' })), [65, 50]);
assert.deepEqual(percents(knownDeals({ dept: 'frozen' })), [80, 65, 50, 40, 0]);
assert.deepEqual(percents(knownDeals({ dept: 'frozen' }, { discountedOnly: true })), [80, 65, 50, 40]);
assert.deepEqual(percents(knownDeals({ dept: 'bakery' })), [90, 60], 'and says nothing about another department');

// A brand: from the departments it sells in (almarai: dairy), and any other it was
// met in, down to where the first of these ends.
_forgetLists();
const almarai = (percent, dept) => offer(percent, { dept, brand: { slug: 'almarai' } });
noteList({ dept: 'pantry' }, [almarai(70, 'pantry'), offer(55, { dept: 'pantry' })]);
assert.deepEqual(knownDeals({ brand: 'almarai' }), [], 'its main department has not been read');
noteList({ dept: 'dairy-eggs' }, [almarai(80, 'dairy-eggs'), almarai(60, 'dairy-eggs'), almarai(50, 'dairy-eggs'), offer(40, { dept: 'dairy-eggs' })]);
noteList({ dept: 'beauty-health' }, [offer(65, { dept: 'beauty-health' })]);
assert.deepEqual(percents(knownDeals({ brand: 'almarai' })), [80, 70, 60], 'the third department has nothing of it, and does not count');
noteList({ brand: 'almarai' }, [almarai(80, 'dairy-eggs'), almarai(20, 'dairy-eggs')]);
assert.deepEqual(percents(knownDeals({ brand: 'almarai' })), [80, 20], 'its own list says it best');

// Several stores: down to where the shortest of their lists ends.
_forgetLists();
noteList({ rail: 'drops', store: 'nesto' }, [offer(70), offer(30), offer(10)]);
assert.deepEqual(knownDeals({ stores: ['nesto', 'lulu'] }), [], 'one of them has not been read');
assert.deepEqual(knownDeals({}), [], 'one store is not all of them');
noteList({ rail: 'drops', store: 'lulu' }, [offer(60, { store: 'lulu' }), offer(40, { store: 'lulu' })]);
assert.deepEqual(percents(knownDeals({ stores: ['nesto', 'lulu'] })), [70, 60, 40]);

// Another order, or a later page, is no top.
_forgetLists();
noteList({ dept: 'frozen', sort: 'price', offset: 0 }, [offer(20)]);
noteList({ dept: 'frozen', sort: 'discount', offset: 120 }, [offer(20)]);
noteList({ dept: 'frozen', sort: 'discount', offset: 0 }, []);
assert.deepEqual(knownDeals({ dept: 'frozen' }), []);

console.log('known deals tests passed');
