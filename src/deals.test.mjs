// deals.test.mjs — run: node src/deals.test.mjs
import assert from 'node:assert/strict';
import {
  dealPercent, dealSaving, sameDeal, mergeDeals, dealStores, spotlight, createFeed, loadPool, rankDeals, localToday, offerHas,
} from './deals.js';

let n = 0;
const offer = (fields) => {
  n += 1;
  return { id: `o${n}`, store: 'nesto', price: 5, oldPrice: 10, imageUrl: 'x.jpg', validTo: '2026-12-22', name: 'Some Product', ...fields };
};

/* what a deal is worth */
assert.equal(dealPercent(offer({ price: 25, oldPrice: 100 })), 75);
assert.equal(dealSaving(offer({ price: 20.95, oldPrice: 79 })), 58.05, 'riyals saved, two decimals');
assert.equal(dealSaving(offer({ price: 10, oldPrice: null })), 0, 'no old price, nothing claimed');
assert.equal(dealSaving(offer({ price: 10, oldPrice: 9 })), 0, 'an old price below the price is not a saving');

/* the same deal, printed more than once (flyers of 2026-12-22) */
const same = (a, b, why) => assert.equal(sameDeal(offer(a), offer(b)), true, why);
const apart = (a, b, why) => assert.equal(sameDeal(offer(a), offer(b)), false, why);
same({ name: 'Avoaky School Bag 16in Astd' }, { name: 'AVOAKY School Bag Astd', store: 'alwafa' }, 'a shorter name inside a longer one');
same({ name: 'Baseus Bass BH1 NC zWireless Headphones' }, { name: 'Baseus Bass BH1 NCzWireless Headphones' }, 'moved spaces');
same({ name: 'Royalford 3 in1 Rotary Grater' }, { name: 'Royalford 3 in 1 Rotary Grater' }, 'moved spaces around a filler word');
same({ name: null, nameAr: 'حقائب مدرسية متنوعة' }, { name: null, nameAr: 'حقائب مدرسيه منوعة' }, 'Arabic decides when no English name is held');
apart({ name: 'Bajaj Almond Drops Hair Oil' }, { name: 'Cheddar Cheese' }, 'one price is not one product');
apart({ name: 'Candice Lotion Butter' }, { name: 'Candice Lotion Aloe' }, 'a word replaced on both sides can be a real variant');
apart({ name: 'School Bag', price: 5 }, { name: 'School Bag', price: 6 }, 'another price is another deal');
apart({ name: 'School Bag', oldPrice: 10 }, { name: 'School Bag', oldPrice: 12 }, 'another old price is another deal');
apart({ name: 'Olive Oil', brand: { slug: 'a' } }, { name: 'Olive Oil', brand: { slug: 'b' } }, 'two brands');
apart({ name: 'Olive Oil', packageContents: { unit: 'ml', total: 500 } }, { name: 'Olive Oil', packageContents: { unit: 'ml', total: 1000 } }, 'two sizes');
apart({ name: 'Garlic' }, { name: 'Garlic Bag Small' }, 'one shared word is not enough');
apart({ name: 'Hair Straightener ES1', nameAr: 'مملس الشعر' }, { name: 'Hair Straightener HS9', nameAr: 'مملس الشعر' }, 'the generic Arabic name does not outvote the models');

/* one card per deal, with its stores */
const merged = mergeDeals([
  offer({ id: 'a', store: 'alwafa', name: 'Canopy Tent', validTo: '2026-12-22' }),
  offer({ id: 'b', store: 'nesto', name: 'Canopy Tent 3x3 Mtr', validTo: '2026-12-29' }),
  offer({ id: 'c', store: 'nesto', name: 'Canopy Tent 3x3 Mtr', validTo: '2026-12-22' }),
  offer({ id: 'd', store: 'nesto', name: 'Canopy Tent 4x4 Mtr' }),
]);
assert.equal(merged.length, 2, 'a bare name never chains two sizes into one');
assert.equal(merged[0].lead.id, 'b', 'the listing valid longest leads');
assert.deepEqual(dealStores(merged[0]).map((s) => [s.store, s.offer.id]), [['nesto', 'b'], ['alwafa', 'a']], 'the lead store first, each store once');

/* a varied strip */
const mixed = mergeDeals([
  ...Array.from({ length: 10 }, (_, i) => offer({ name: `Gadget Model ${i}`, dept: 'home-electronics', price: 1 + i / 100, oldPrice: 100 })),
  offer({ name: 'Fresh Milk', dept: 'dairy-eggs', price: 6 }),
  offer({ name: 'Basmati Rice', dept: 'pantry', price: 7 }),
  offer({ name: 'Water', dept: 'beverages', price: 1 }),
]);
const strip = spotlight(mixed, 4);
assert.deepEqual(strip.map((d) => d.lead.dept), ['home-electronics', 'home-electronics', 'dairy-eggs', 'pantry'], 'every department gets in before a second gadget');
assert.ok(strip.every((d, i) => !i || strip[i - 1].percent >= d.percent), 'biggest discount first');
assert.ok(!strip.some((d) => d.lead.name === 'Water'), 'a one-word name is too thin for the strip');
assert.equal(spotlight(mixed.slice(0, 6), 5).length, 5, 'one department alone still fills the strip');

/* the running list */
const pages = (offers, step) => async ({ offset, limit }) => {
  assert.equal(limit, step);
  return { offers: offers.slice(offset, offset + limit) };
};
{
  const list = [90, 80, 80, 70, 60, 50, 40].map((p, i) => offer({ name: `Product Number ${i}`, price: 100 - p, oldPrice: 100 }));
  const feed = createFeed({ load: pages(list, 3), sources: [{}], step: 3, today: '2026-12-22' });
  const first = await feed.next(2);
  assert.deepEqual(first.deals.map((d) => Math.round(d.percent)), [90, 80, 80], 'a batch finishes the prices it is in');
  assert.equal(first.done, false);
  const rest = await feed.next(50);
  assert.deepEqual(rest.deals.map((d) => Math.round(d.percent)), [70, 60, 50, 40]);
  assert.equal(rest.done, true, 'an empty page ends the list');
}
{
  const list = [offer({ price: 5 }), offer({ name: 'Other Thing', price: 8 }), offer({ name: 'Full Price', oldPrice: null }), offer({ name: 'More Full', oldPrice: null })];
  const feed = createFeed({ load: pages(list, 2), sources: [{}], step: 2, discountedOnly: true, today: '2026-12-22' });
  const all = await feed.next(50);
  assert.equal(all.deals.length, 2, 'the discount list stops at the first offer that saves nothing');
  assert.equal(all.done, true);
}
{
  const list = [offer({ validTo: '2026-12-21' }), offer({ name: 'Still Running', validTo: null })];
  const feed = createFeed({ load: pages(list, 5), sources: [{}], step: 5, today: '2026-12-22' });
  assert.deepEqual((await feed.next(9)).deals.map((d) => d.lead.name), ['Still Running'], 'an ended offer in a saved copy is left out');
}
{
  const byStore = {
    nesto: [offer({ id: 'n1', name: 'School Bag Blue', price: 10, oldPrice: 100 }), offer({ id: 'n2', name: 'Fry Pan', price: 40, oldPrice: 100 })],
    alwafa: [offer({ id: 'w1', store: 'alwafa', name: 'School Bag Blue', price: 10, oldPrice: 100 }), offer({ id: 'w2', store: 'alwafa', name: 'Green Tea', price: 30, oldPrice: 100 })],
  };
  const load = async ({ store, offset }) => ({ offers: offset ? [] : byStore[store] });
  const feed = createFeed({ load, sources: [{ store: 'nesto' }, { store: 'alwafa' }], today: '2026-12-22' });
  const { deals } = await feed.next(10);
  assert.deepEqual(deals.map((d) => d.lead.name), ['School Bag Blue', 'Green Tea', 'Fry Pan'], 'several stores read as one list, in order');
  assert.deepEqual(dealStores(deals[0]).map((s) => s.store), ['nesto', 'alwafa'], 'sister stores share one card');
}
{
  let up = false;
  const load = async ({ store, offset }) => {
    if (store === 'b' && !up) return null;
    return { offers: offset ? [] : [offer({ name: `Only ${store} thing`, store, price: store === 'a' ? 9 : 1 })] };
  };
  const feed = createFeed({ load, sources: [{ store: 'a' }, { store: 'b' }], today: '2026-12-22' });
  const broken = await feed.next(10);
  assert.equal(broken.failed, true);
  assert.equal(broken.deals.length, 0, 'nothing is shown out of order while a store is unread');
  up = true;
  const again = await feed.next(10);
  assert.equal(again.failed, false);
  assert.deepEqual(again.deals.map((d) => d.lead.store), ['b', 'a'], 'asking again carries on where it stopped');
}

/* sorting the biggest discounts another way */
{
  const list = [offer({ name: 'Small Item', price: 1, oldPrice: 10 }), offer({ name: 'Large Screen', price: 2000, oldPrice: 6000 }), offer({ name: 'Mid Thing', price: 40, oldPrice: 90 })];
  const { deals, whole, failed } = await loadPool({ load: pages(list, 2), sources: [{}], pages: 5, step: 2, today: '2026-12-22' });
  assert.equal(whole, true);
  assert.equal(failed, false);
  assert.deepEqual(rankDeals(deals, 'saving').map((d) => d.lead.name), ['Large Screen', 'Mid Thing', 'Small Item']);
  assert.deepEqual(rankDeals(deals, 'price').map((d) => d.lead.name), ['Small Item', 'Mid Thing', 'Large Screen']);
  const top = await loadPool({ load: pages(list, 1), sources: [{}], pages: 2, step: 1, today: '2026-12-22' });
  assert.equal(top.whole, false, 'a list cut short says so');
  assert.equal(top.deals.length, 2);

  // The first pages are handed over while the rest is read, and never when
  // they are all there is.
  const early = [];
  const rest = await loadPool({ load: pages(list, 1), sources: [{}], pages: 5, step: 1, today: '2026-12-22', onFirst: (d) => early.push(d.length) });
  assert.deepEqual([early, rest.deals.length, rest.whole], [[1], 3, true]);
  const small = [];
  await loadPool({ load: async ({ offset }) => ({ offers: offset ? [] : [offer({ name: 'Free Thing', price: 5, oldPrice: null })] }), sources: [{}], step: 1, today: '2026-12-22', onFirst: (d) => small.push(d) });
  assert.equal(small.length, 0);

  const broken = await loadPool({ load: async () => null, sources: [{}], today: '2026-12-22' });
  assert.deepEqual([broken.failed, broken.whole, broken.deals.length], [true, false, 0]);
}

/* reading ahead: the next page is asked for before the last one runs out */
{
  const list = Array.from({ length: 9 }, (_, i) => offer({ name: `Thing number ${i} kind${i}`, price: 10 + i, oldPrice: 100 }));
  const asked = [];
  const load = async (params) => { asked.push(params.offset); return pages(list, 3)(params); };
  const feed = createFeed({ load, sources: [{}], step: 3, ahead: 2, today: '2026-12-22' });
  const first = await feed.next(2);
  assert.equal(first.deals.length, 2);
  assert.deepEqual(asked, [0, 3], 'one offer left: the second page is already on its way');
  const names = [...first.deals];
  for (let i = 0; i < 6; i += 1) names.push(...(await feed.next(2)).deals);
  assert.deepEqual(names.map((d) => d.lead.price), list.map((o) => o.price), 'nothing is lost or repeated');
  assert.equal(new Set(asked).size, asked.length, 'and no page is read twice');
}

/* one shelf label read twice, once without its count */
{
  const g = (each, pack) => ({ unit: 'g', each, pack, total: each * pack });
  const milk = (fields) => offer({ store: 'almadina', name: 'Almarai Evaporated Milk', price: 8.95, oldPrice: 19.95, ...fields });
  const one = milk({ packageContents: g(170, 1), validTo: '2026-12-24' });
  const six = milk({ packageContents: g(170, 6) });
  const [deal, ...more] = mergeDeals([one, six]);
  assert.deepEqual([more.length, deal.lead], [0, six], 'one card, showing the whole pack');
  assert.equal(mergeDeals([one, milk({ packageContents: g(170, 6), store: 'nesto' })]).length, 2, 'two stores may sell two sizes');
  assert.equal(mergeDeals([one, milk({ packageContents: g(400, 1) })]).length, 2, 'and two sizes stay two deals');
}

/* searching inside a list */
{
  const tuna = offer({ name: 'Goody Light Tuna In Water 160 g', nameAr: 'قودي لحم تونة خفيف' });
  for (const text of ['tuna', 'tun', 'light tu', 'تونة', 'التونة', 'goody تون']) assert.ok(offerHas(tuna, text), text);
  for (const text of ['mayo', 'tuna mayo', 'una']) assert.ok(!offerHas(tuna, text), text);
  assert.ok(offerHas(tuna, ''), 'nothing typed leaves nothing out');

  // Kept offers come from as many pages as it takes.
  const list = Array.from({ length: 7 }, (_, i) => offer({ name: i === 5 ? 'Sea Tuna' : `Thing ${i} kind${i}`, price: 10 + i, oldPrice: 100 }));
  const feed = createFeed({ load: pages(list, 2), sources: [{}], step: 2, keep: (o) => offerHas(o, 'tuna'), today: '2026-12-22' });
  const found = await feed.next(24);
  assert.deepEqual([found.deals.map((d) => d.lead.name), found.done], [['Sea Tuna'], true]);
}

assert.equal(localToday(new Date(2026, 0, 5, 23, 30)), '2026-01-05', "the shopper's own calendar day");

console.log('deals tests passed');
