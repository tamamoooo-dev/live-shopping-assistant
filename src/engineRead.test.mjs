// engineRead.test.mjs — run: node src/engineRead.test.mjs
import assert from 'node:assert/strict';
import { engineRead, engineHeld, engineOnce, engineAnew, engineIdleFor, SEARCHES, _setEngineIo } from './engineRead.js';

const URL_A = 'https://engine.test/browse/offers?a=1';
const HOUR = 3600000;
const valid = (j) => Array.isArray(j?.offers);
const settle = () => new Promise((r) => setTimeout(r, 5));

// A pretend phone and network.
function world(answers) {
  const w = {
    clock: 1000 * HOUR, asked: 0, waited: [], shelf: new Map(), answers,
    parts: {
      now: () => w.clock,
      wait: async (ms) => { w.waited.push(ms); },
      fetch: async () => {
        w.asked += 1;
        const a = w.answers.length > 1 ? w.answers.shift() : w.answers[0];
        if (a === 'offline') throw new TypeError('Failed to fetch');
        if (typeof a === 'number') return new Response('busy', { status: a });
        return new Response(JSON.stringify(a), { status: 200 });
      },
      shelf: async () => ({
        match: async (url) => w.shelf.get(String(url))?.clone(),
        put: async (url, res) => { w.shelf.set(String(url), res); },
        keys: async () => [...w.shelf.keys()],
        delete: async (url) => w.shelf.delete(String(url)),
      }),
    },
  };
  _setEngineIo(w.parts);
  return w;
}
const restart = (w) => _setEngineIo(w.parts); // the app is closed and opened again
const list = (...ids) => ({ offers: ids });

// A busy engine is asked again.
{
  const w = world([500, 503, list('x')]);
  assert.deepEqual(await engineRead(URL_A, { valid }), list('x'));
  assert.equal(w.asked, 3);
  assert.ok(w.waited[0] < w.waited[1], 'the second pause is longer');
}
// A failure is never remembered.
{
  const w = world([500]);
  assert.equal(await engineRead(URL_A, { valid }), null);
  assert.equal(w.asked, 5, 'four more tries, then it gives up');
  w.answers = [list('y')];
  assert.deepEqual(await engineRead(URL_A, { valid }), list('y'), 'the next visit asks again');
}
// A refusal is not asked again: it would answer the same.
{
  const w = world([404]);
  assert.equal(await engineRead(URL_A, { valid }), null);
  assert.equal(w.asked, 1);
}
// At most two reads run together, and the newest question goes first.
{
  const w = world([list('z')]);
  const open = [];
  const order = [];
  w.parts.fetch = (url) => {
    order.push(url.slice(-1));
    return new Promise((done) => open.push(() => done(new Response(JSON.stringify(list('z')), { status: 200 }))));
  };
  _setEngineIo(w.parts);
  const all = ['1', '2', '3', '4'].map((n) => engineRead(`https://engine.test/${n}`, { valid }));
  await settle();
  assert.deepEqual(order, ['1', '2']);
  open.shift()();
  await settle();
  assert.deepEqual(order, ['1', '2', '4'], 'a tap does not wait behind older lists');
  while (order.length < 4 || open.length) { open.shift()?.(); await settle(); }
  assert.deepEqual((await Promise.all(all)).map((a) => a.offers[0]), ['z', 'z', 'z', 'z']);
}
// A search is remembered while the app is open, and not between visits.
{
  const w = world([list('s')]);
  await engineRead(URL_A, { valid, onPhone: false });
  await engineRead(URL_A, { valid, onPhone: false });
  await settle();
  assert.deepEqual([w.asked, w.shelf.size], [1, 0]);
  restart(w);
  await engineRead(URL_A, { valid, onPhone: false });
  assert.equal(w.asked, 2);
}
// A search kept for its next time has a place of its own, and a limit of its own.
{
  const w = world([list('s')]);
  const places = new Map();
  w.parts.shelf = async (name) => {
    const kept = places.get(name) || new Map();
    places.set(name, kept);
    return {
      match: async (url) => kept.get(url)?.clone(), put: async (url, res) => { kept.set(url, res); },
      keys: async () => [...kept.keys()], delete: async (url) => kept.delete(url),
    };
  };
  restart(w);
  for (let n = 0; n < 33; n += 1) { await engineRead(`https://engine.test/offers?q=${n}`, { valid, onPhone: SEARCHES }); await settle(); }
  await engineRead(URL_A, { valid });
  await settle();
  assert.deepEqual([places.get(SEARCHES.name).size, places.size], [30, 2], 'the oldest searches go, no list does');
  restart(w);
  w.clock += 20 * HOUR;
  w.answers = [list('newer')];
  let fresh = null;
  const again = await engineRead('https://engine.test/offers?q=32', { valid, onPhone: SEARCHES, heldFor: 24 * HOUR, onFresh: (d) => { fresh = d; } });
  await settle();
  assert.deepEqual([again, fresh], [list('s'), list('newer')]);
}
// Two askers, one request; then no request while the answer is fresh.
{
  const w = world([list('z')]);
  const [a, b] = await Promise.all([engineRead(URL_A, { valid }), engineRead(URL_A, { valid })]);
  assert.deepEqual(a, b);
  assert.equal(w.asked, 1);
  await engineRead(URL_A, { valid });
  assert.equal(w.asked, 1);
}
// The next visit: the kept copy at once, the newer one behind it.
{
  const w = world([list('old')]);
  await engineRead(URL_A, { valid });
  await settle();
  restart(w);
  w.clock += 2 * HOUR;
  w.answers = [list('new')];
  let fresh = null;
  assert.deepEqual(await engineRead(URL_A, { valid, onFresh: (d) => { fresh = d; } }), list('old'));
  await settle();
  assert.deepEqual(fresh, list('new'));
  assert.deepEqual(await engineRead(URL_A, { valid }), list('new'), 'and from then on the newer one');
}
// Nothing changed: nobody is told.
{
  const w = world([list('same')]);
  await engineRead(URL_A, { valid });
  await settle();
  restart(w);
  w.clock += 2 * HOUR;
  let told = 0;
  await engineRead(URL_A, { valid, same: (a, b) => a.offers.join() === b.offers.join(), onFresh: () => { told += 1; } });
  await settle();
  assert.equal(told, 0);
}
// An old copy waits for the engine, and stands in only when it cannot be reached.
{
  const w = world([list('monday')]);
  await engineRead(URL_A, { valid });
  await settle();
  restart(w);
  w.clock += 20 * HOUR;
  w.answers = ['offline'];
  assert.deepEqual(await engineRead(URL_A, { valid }), list('monday'));
  restart(w);
  w.clock += 80 * HOUR;
  assert.equal(await engineRead(URL_A, { valid }), null, 'but never days-old prices');
}
// Read ahead: without insisting, and kept for the visit it was for.
{
  const w = world([list('ahead')]);
  assert.equal(await engineHeld(URL_A), null);
  assert.deepEqual(await engineOnce(URL_A, { valid }), list('ahead'));
  await settle();
  restart(w);
  w.clock += 20 * HOUR;
  assert.deepEqual(await engineHeld(URL_A), list('ahead'), 'held since yesterday');
  w.clock += 5 * HOUR;
  assert.equal(await engineHeld(URL_A), null, 'too old to leave it at that');
  assert.equal(w.asked, 1, 'looking at what is held asks for nothing');
  w.answers = [500];
  assert.equal(await engineOnce(URL_A, { valid }), null);
  assert.equal(w.asked, 2, 'a busy engine is left alone');
  assert.deepEqual(await engineRead(URL_A, { valid, heldFor: 72 * HOUR }), list('ahead'), 'what was held stays');
  await settle(); // the newer one asked for behind it gives up
}
// A shopper who opens what is being read ahead makes it insist.
{
  const w = world([500, 500, list('wanted')]);
  const { fetch } = w.parts;
  let open;
  const gate = new Promise((go) => { open = go; });
  w.parts.fetch = async (url) => { await gate; return fetch(url); };
  _setEngineIo(w.parts);
  const ahead = engineOnce(URL_A, { valid });
  const opened = engineRead(URL_A, { valid });
  await settle();
  open();
  assert.deepEqual(await opened, list('wanted'));
  assert.deepEqual(await ahead, list('wanted'));
  assert.equal(w.asked, 3);
}
// Opened in the very moment the reading ahead gives up: never handed its nothing.
for (let steps = 0; steps < 40; steps += 1) {
  world([500, list('wanted')]);
  engineOnce(URL_A, { valid });
  for (let i = 0; i < steps; i += 1) await null;
  assert.deepEqual(await engineRead(URL_A, { valid }), list('wanted'), `after ${steps} steps`);
}
// A list the shopper has left is not asked for when its turn comes, nor again
// when it failed; for one they came back to, all goes on.
{
  const w = world([list('here')]);
  const { fetch } = w.parts;
  const open = [];
  const order = [];
  w.parts.fetch = async (url) => {
    order.push(url.slice(-1));
    await new Promise((go) => open.push(go));
    return fetch(url);
  };
  _setEngineIo(w.parts);
  const gone = new Set();
  const read = (n) => engineRead(`https://engine.test/${n}`, { valid, wanted: () => !gone.has(n) });
  const [one, , left, here] = ['1', '2', '3', '4'].map(read);
  await settle();
  for (const n of ['1', '2', '3']) gone.add(n);
  for (let i = 0; i < 10; i += 1) { open.shift()?.(); await settle(); }
  assert.deepEqual(order, ['1', '2', '4']);
  assert.deepEqual(await one, list('here'), 'one already under way is still used');
  assert.equal(await left, null);
  assert.deepEqual(await here, list('here'));
}
{
  const w = world([500, 500, 500, list('back')]);
  let there = true;
  w.parts.wait = async (ms) => { w.waited.push(ms); there = false; };
  _setEngineIo(w.parts);
  assert.equal(await engineRead(URL_A, { valid, wanted: () => there }), null);
  assert.equal(w.asked, 1, 'left during the first pause');
  there = true;
  w.parts.wait = async () => {};
  _setEngineIo(w.parts);
  assert.deepEqual(await engineRead(URL_A, { valid, wanted: () => there }), list('back'));
}
// How long the engine has been left alone.
{
  const w = world([list('a')]);
  await engineRead(URL_A, { valid });
  w.clock += 7000;
  assert.equal(engineIdleFor(), 7000);
  w.parts.fetch = () => new Promise(() => {});
  _setEngineIo(w.parts);
  engineRead('https://engine.test/slow', { valid });
  await settle();
  assert.equal(engineIdleFor(), 0, 'and not at all while it is being asked');
}
// Asked whatever is held.
{
  const w = world([list('old')]);
  await engineRead(URL_A, { valid });
  w.answers = [list('new')];
  assert.deepEqual(await engineRead(URL_A, { valid }), list('old'));
  assert.deepEqual(await engineAnew(URL_A, { valid }), list('new'));
  assert.deepEqual(await engineRead(URL_A, { valid }), list('new'));
}
// Storage that is blocked changes nothing but the head start.
{
  const w = world([list('ok')]);
  _setEngineIo({ ...w.parts, shelf: async () => { throw new Error('blocked'); } });
  assert.deepEqual(await engineRead(URL_A, { valid }), list('ok'));
}

_setEngineIo(null);
console.log('engine read tests passed');
