// hotspotsRefresh.test.mjs — a flyer's hotspots doc is asked for again while
// its prices settle (2026-12-16: the owner's Rabea tea card still had no price
// 20 minutes after Claude had priced it). Run: node src/hotspotsRefresh.test.mjs
import assert from 'node:assert/strict';
import { loadHotspots, hotspotsKeepMs } from './brochure.js';

const doc = (price, priceStatus) => ({
  pages: [{ index: 0, spots: [{ offerId: '1', x: 0, y: 0, w: 0.1, h: 0.1 }] }],
  offers: { 1: { id: 'o1', price, priceStatus } },
});
let served = [];
const calls = [];
globalThis.fetch = async (url, init) => {
  calls.push(init || null);
  const next = served.shift();
  if (next === 'fail') throw new Error('offline');
  return { ok: true, json: async () => next };
};
let now = 1_000_000;
Date.now = () => now;

assert.equal(hotspotsKeepMs({ offers: { 1: { price: 10 } } }), Infinity, 'all priced: kept for the session');
assert.equal(hotspotsKeepMs({ offers: { 1: { price: 10 }, 2: { price: null, priceStatus: 'pending' } } }), 60000);
assert.equal(hotspotsKeepMs({ offers: { 2: { price: null, priceStatus: 'unavailable' } } }), 600000);

{
  const b = { id: 'othaim:central:2026-W51-817205', sourceType: 'images' };
  served = [doc(null, 'pending'), doc(10)];
  const first = await loadHotspots(b);
  assert.equal(first.offers[1].priceStatus, 'pending');
  assert.equal(calls[0], null, 'the first ask may use the browser copy');
  now += 10_000;
  assert.equal(await loadHotspots(b), first, 'within a minute: the same copy');
  assert.equal(await loadHotspots(b, { fresh: true }), first, 'a tap within 15 s does not ask again');
  now += 10_000;
  const second = await loadHotspots(b, { fresh: true });
  assert.equal(second.offers[1].price, 10, 'a tap on an unpriced product asks again: priced now');
  assert.deepEqual(calls[1], { cache: 'no-cache' }, 'past the browser copy');
  now += 3_600_000;
  assert.equal(await loadHotspots(b, { fresh: true }), second, 'all priced: never asked again');
  assert.equal(calls.length, 2);
}
{
  const b = { id: 'aljazera:central:2026-W51-1', sourceType: 'images' };
  served = [doc(null, 'pending'), 'fail'];
  const first = await loadHotspots(b);
  now += 61_000;
  assert.equal(await loadHotspots(b), first, 'a failed second ask keeps the copy held');
}
console.log('hotspotsRefresh.test: all passed');
