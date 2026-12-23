// flyerShelf.test.mjs — run: node src/flyerShelf.test.mjs
import assert from 'node:assert/strict';
import { _setProfileStorage } from './profile.js';
import {
  sortFlyers, storeShelves, noteFlyers, newFlyers, flyerOpened, countPages, flyerPages, smallPage, prepareFlyers,
} from './flyerShelf.js';

const box = new Map();
_setProfileStorage({ getItem: (k) => box.get(k) ?? null, setItem: (k, v) => box.set(k, String(v)) });

const day = (offset) => {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const flyer = (id, fields = {}) => ({
  id, storageKey: id, sourceType: 'images', validFrom: day(-3), validTo: day(3), isCurrent: true, ...fields,
});
const ids = (list) => list.map((b) => b.id);

/* the main flyer is the longest one that is running and opens in the app */
{
  const pages = { toys: 11, main: 99, tech: 38, ended: 200 };
  const list = [
    flyer('toys', { validTo: day(9) }), flyer('ended', { validTo: day(-1) }), flyer('main'), flyer('tech'),
    flyer('site', { sourceType: 'link', sourceUrl: 'https://store.example' }),
  ];
  assert.deepEqual(ids(sortFlyers(list, pages)), ['main', 'tech', 'toys', 'site', 'ended']);
  assert.deepEqual(ids(sortFlyers([flyer('a'), flyer('b', { validTo: day(9) })], {})), ['b', 'a'], 'not counted: the one that runs on');
}

/* the shelves: own stores first, stores with nothing running apart */
{
  const stores = [{ id: 'panda' }, { id: 'lulu' }, { id: 'makkah' }, { id: 'mkhazin' }];
  const byStore = {
    'panda:central': [flyer('p1')],
    'lulu:central': [flyer('l1'), flyer('l2')],
    'makkah:central': [flyer('m1', { validTo: day(-9) }), flyer('m2', { validTo: day(-1) })],
  };
  const { shelves, quiet } = storeShelves(byStore, stores, { pages: { l1: 4 }, mine: ['lulu'] });
  assert.deepEqual(shelves.map((s) => [s.store.id, s.sure]), [['lulu', false], ['panda', true]]);
  assert.deepEqual(quiet.map((q) => [q.store.id, q.last?.id ?? null]), [['makkah', 'm2'], ['mkhazin', null]]);
  const counted = storeShelves(byStore, stores, { pages: { l1: 4, l2: 40 } }).shelves[1];
  assert.deepEqual([counted.sure, ids(counted.flyers)], [true, ['l2', 'l1']]);
}

/* new: nothing on the first visit, then what was not here before, until opened */
{
  noteFlyers(['a', 'b'], '2026-12-20');
  assert.deepEqual([...newFlyers('2026-12-20')], []);
  noteFlyers(['b', 'c', 'd'], '2026-12-22');
  assert.deepEqual([...newFlyers('2026-12-22')], ['c', 'd']);
  noteFlyers(['b', 'c', 'd'], '2026-12-23');
  assert.deepEqual([...newFlyers('2026-12-23')], ['c', 'd'], 'still new the day after');
  assert.deepEqual([...newFlyers('2026-12-24')], [], 'not on the third day');
  flyerOpened({ id: 'c' });
  assert.deepEqual([...newFlyers('2026-12-22')], ['d']);
  noteFlyers(['c', 'd', 'e'], '2027-01-01');
  assert.deepEqual([...newFlyers('2027-01-01')], ['e'], 'across a year end');
}

/* counts are read once, kept, and forgotten with the flyer */
{
  const asked = [];
  globalThis.fetch = async (url) => {
    asked.push(url.split('/').at(-2));
    if (url.includes('broken')) return new Response('no', { status: 500 });
    return Response.json({ pages: [{ index: 1, imageUrl: 'b' }, { index: 0, imageUrl: 'a' }] });
  };
  const x = flyer('x');
  const y = flyer('y');
  const broken = flyer('broken');
  assert.deepEqual(await countPages([x, broken], [x, broken]), { x: 2 });
  asked.length = 0;
  assert.deepEqual(await countPages([x, y], [x, y]), { x: 2, y: 2 });
  assert.deepEqual(asked, ['y']);
  await countPages([broken], [y, broken]);
  assert.deepEqual(asked, ['y', 'broken'], 'a failed read is asked again');
  assert.deepEqual(flyerPages(), { y: 2 });
  const now = [y, flyer('one'), flyer('two')];
  await Promise.all([countPages([now[1]], now), countPages([now[2]], now)]);
  assert.deepEqual(Object.keys(flyerPages()).sort(), ['one', 'two', 'y'], 'two stores counted at once both stay');
}

/* a cover: asked for by name, else from the flyer's own list; kept, and made once */
{
  const shelf = new Map();
  globalThis.caches = {
    open: async () => ({
      match: async (key) => shelf.get(key)?.clone(),
      put: async (key, res) => { shelf.set(key, res); },
      keys: async () => [...shelf.keys()],
      delete: async (key) => shelf.delete(key),
    }),
  };
  globalThis.createImageBitmap = async () => ({ width: 100, height: 140, close() {} }); // small already
  const asked = [];
  globalThis.fetch = async (url) => {
    asked.push(url.split('/brochures/')[1]);
    if (url.endsWith('meta.json')) return Response.json({ pages: [{ index: 0, imageUrl: `brochures/${url.split('/').at(-2)}/page00.jpg` }] });
    if (url.includes('viva') && url.endsWith('.webp')) return new Response('no', { status: 404 });
    return new Response(new Blob(['picture']));
  };
  const at = (id) => ({ ...flyer(id), storageKey: id });
  const [one, two] = await Promise.all([smallPage(at('named')), smallPage(at('named'))]);
  assert.ok(one.startsWith('blob:') && two.startsWith('blob:'));
  assert.deepEqual(asked, ['named/page00.webp'], 'without the list, and once for both');
  assert.ok((await smallPage(at('named'))).startsWith('blob:'));
  assert.equal(asked.length, 1, 'kept from then on');
  asked.length = 0;
  assert.ok((await smallPage(at('viva'))).startsWith('blob:'));
  assert.deepEqual(asked, ['viva/page00.webp', 'viva/meta.json', 'viva/page00.jpg'], 'a page with another name is looked up');

  asked.length = 0;
  const stores = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
  const byStore = Object.fromEntries(stores.map(({ id }) => [`${id}:central`, [{ ...at(`week-${id}`), store: id }]]));
  await prepareFlyers(byStore, stores, { covers: 2 });
  assert.deepEqual(asked.filter((u) => u.endsWith('.webp')), ['week-a/page00.webp', 'week-b/page00.webp'], 'the first covers, no more');
  assert.equal(Object.keys(flyerPages()).length, 3, 'and all counted');
}

/* the pages inside have a shelf of their own; `heldOnly` never fetches */
{
  const shelves = new Map();
  globalThis.caches = {
    open: async (name) => {
      if (!shelves.has(name)) shelves.set(name, new Map());
      const shelf = shelves.get(name);
      return {
        match: async (key) => shelf.get(key)?.clone(),
        put: async (key, res) => { shelf.set(key, res); },
        keys: async () => [...shelf.keys()],
        delete: async (key) => shelf.delete(key),
      };
    },
  };
  const asked = [];
  globalThis.fetch = async (url) => {
    asked.push(url.split('/brochures/')[1]);
    if (!url.endsWith('meta.json')) return new Response(new Blob(['picture']));
    return Response.json({ pages: Array.from({ length: 500 }, (_, i) => ({ index: i, imageUrl: `brochures/long/p${i}.webp` })) });
  };
  const long = flyer('long');
  assert.equal(await smallPage(long, 0, { heldOnly: true }), '', 'no cover on the phone');
  assert.equal(await smallPage(long, 7, { heldOnly: true }), '', 'nor that page');
  assert.deepEqual(asked, [], 'and nothing fetched to find out');

  assert.ok((await smallPage(long)).startsWith('blob:'));
  assert.ok((await smallPage(long, 7)).startsWith('blob:'));
  asked.length = 0;
  assert.ok((await smallPage(long, 0, { heldOnly: true })).startsWith('blob:'), 'the cover is held now');
  assert.ok((await smallPage(long, 7, { heldOnly: true })).startsWith('blob:'), 'and page 7');
  assert.deepEqual(asked, []);

  for (let n = 1; n < 420; n += 1) await smallPage(long, n);
  await new Promise((done) => { setTimeout(done, 20); }); // the shelf is tidied behind the picture
  assert.equal(shelves.get('lsa-covers-v1').size, 1, 'a long flyer leaves the covers alone');
  assert.equal(shelves.get('lsa-pages-v1').size, 400, 'and keeps no more than its shelf holds');
  asked.length = 0;
  assert.equal(await smallPage(long, 7, { heldOnly: true }), '', 'the oldest went');
  assert.ok((await smallPage(long, 419, { heldOnly: true })).startsWith('blob:'), 'the newest stayed');

  globalThis.caches = { open: async () => { throw new Error('no room'); } };
  assert.equal(await smallPage(long, 3, { heldOnly: true }), '', 'no shelf: nothing held');
  assert.deepEqual(asked, []);
}

console.log('flyer shelf tests passed');
