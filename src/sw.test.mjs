// sw.test.mjs — run: node src/sw.test.mjs
// The worker that keeps the app on the device, run against a pretend site.
// A mistake here could hold a shopper on a broken app, so the rules in sw.js
// are each tried: whole versions only, the old one until then, and a way out.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { createHash } from 'node:crypto';

const HOME = 'https://shop.example/app/';
const source = fs.readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
const version = (text) => createHash('sha256').update(text).digest('hex').slice(0, 10);

/* --- a pretend site, device and browser ------------------------------------------ */

function site(files, { build = '1', off = false } = {}) {
  const list = Object.entries(files).map(([file, text]) => `"./${file}?v=${version(text)}"`).join(',');
  return {
    files: { ...files },
    html: `<meta name="build" content="${version(build)}" /><meta name="app-cache" content="${off ? 'off' : 'on'}" />{${list}}`,
  };
}

function device() {
  const shelves = new Map();
  const shelfOf = (name) => {
    if (!shelves.has(name)) shelves.set(name, new Map());
    const held = shelves.get(name);
    const key = (request) => (typeof request === 'string' ? new URL(request, HOME).href : request.url);
    return {
      match: async (request) => held.get(key(request))?.clone(),
      put: async (request, res) => { held.set(key(request), res); },
      delete: async (request) => held.delete(key(request)),
      keys: async () => [...held.keys()].map((url) => ({ url })),
    };
  };
  return {
    shelves,
    caches: { open: async (name) => shelfOf(name), delete: async (name) => shelves.delete(name) },
    names: (shelf = 'lsa-app-v1') => [...(shelves.get(shelf)?.keys() || [])].map((url) => url.slice(HOME.length) || 'home').sort(),
  };
}

// A worker started on the device, with `net.site` as what is published.
function start(phone, net, { address = `${HOME}sw.js` } = {}) {
  const handlers = {};
  const shown = [];
  const asked = [];
  const context = {
    self: {
      registration: { scope: HOME, showNotification: async (title, options) => { shown.push({ title, ...options }); } },
      location: { href: address },
      navigator: { language: 'en-US' },
      clients: { claim: async () => {}, matchAll: async () => [], openWindow: async (url) => { shown.push({ opened: url }); } },
      skipWaiting() {},
      addEventListener: (type, run) => { handlers[type] = run; },
    },
    caches: phone.caches,
    crypto: globalThis.crypto,
    fetch: async (request, options = {}) => {
      const url = typeof request === 'string' ? request : request.url;
      asked.push(`${options.cache || '-'} ${url.replace(HOME, '')}`);
      if (net.down) throw new TypeError('offline');
      if (url === HOME) return new Response(net.site.html);
      if (url.startsWith('https://engine.example/')) return Response.json(net.engine);
      const text = net.site.files[new URL(url).pathname.replace('/app/', '')];
      return text == null ? new Response('no', { status: 404 }) : new Response(text, { headers: { date: net.date || new Date().toUTCString() } });
    },
    URL, Response, TextEncoder, TextDecoder, Uint8Array, setTimeout, clearTimeout, Date, Map, Set, Promise, console,
  };
  vm.runInNewContext(source, context);
  // -> the answer, once the work the worker asked time for is done too.
  const run = async (type, event, { patient = true } = {}) => {
    const extra = [];
    let answer;
    handlers[type]({ waitUntil: (p) => extra.push(p), respondWith: (p) => { answer = p; }, ...event });
    const given = await answer;
    for (const p of patient ? extra : []) await p; // the list may grow while it is awaited
    return given;
  };
  const get = (path, mode = 'cors') => run('fetch', { request: { method: 'GET', url: new URL(path, HOME).href, mode } });
  return {
    asked, shown, run, get,
    install: () => run('install', {}),
    open: async (path = '') => (await get(path, 'navigate')).text(),
    text: async (path) => (await get(path)).text(),
  };
}

const at = (file, text) => `${file}?v=${version(text)}`;
const one = site({ 'src/app.js': 'app one', 'src/cart.js': 'cart', 'styles.css': 'css one' }, { build: '1' });
const two = site({ 'src/app.js': 'app two', 'src/cart.js': 'cart', 'styles.css': 'css one' }, { build: '2' });
const three = site({ 'src/app.js': 'app three', 'styles.css': 'css three' }, { build: '3' });

/* the app opens without a connection */
{
  const phone = device();
  const net = { site: one };
  await start(phone, net).install();
  assert.deepEqual(phone.names(), ['home', at('src/app.js', 'app one'), at('src/cart.js', 'cart'), at('styles.css', 'css one')].sort());
  net.down = true;
  const later = start(phone, net);
  assert.equal(await later.open(), one.html);
  assert.equal(await later.open('index.html?x=1'), one.html);
  assert.equal(await later.text(at('src/app.js', 'app one')), 'app one');
}

/* a new version: the kept one opens, the new one is taken whole and opens next */
{
  const phone = device();
  const net = { site: one };
  await start(phone, net).install();
  net.site = two;
  const worker = start(phone, net);
  assert.equal(await worker.open(), one.html, 'nothing to wait for');
  assert.equal(await worker.open(), two.html);
  assert.ok(phone.names().includes(at('src/app.js', 'app one')), 'the version still on screen keeps its files');
  assert.ok(!worker.asked.some((a) => a.includes('cart.js')), 'an unchanged file is not downloaded again');

  net.site = three;
  const next = start(phone, net);
  await next.open();
  assert.equal(await next.open(), three.html);
  assert.deepEqual(phone.names().filter((n) => n.includes('app one')), []);
  assert.ok(!phone.names().includes(at('src/app.js', 'app one')), 'two versions back is gone');
  assert.ok(phone.names().includes(at('src/cart.js', 'cart')), 'one version back stays, even a file the app dropped');
}

/* a half-published site: page new, one file still the old one */
{
  const phone = device();
  const net = { site: one };
  await start(phone, net).install();
  net.site = { html: two.html, files: { ...two.files, 'src/app.js': 'app one' } };
  await start(phone, net).open();
  assert.equal(await start(phone, net).open(), one.html, 'the whole app stays until all of the new one is there');
  assert.ok(!phone.names().includes(at('src/app.js', 'app two')), 'the wrong content is never kept under the new name');
  net.site = two;
  await start(phone, net).open();
  assert.equal(await start(phone, net).open(), two.html);
}

/* the same on a first visit: nothing half is kept, the network serves */
{
  const phone = device();
  const net = { site: { html: two.html, files: { ...two.files, 'src/app.js': 'app one' } } };
  const worker = start(phone, net);
  await worker.install();
  assert.ok(!phone.names().includes('home'));
  assert.equal(await worker.open(), two.html, 'straight from the network');
}

/* the way out */
{
  const phone = device();
  const net = { site: one };
  await start(phone, net).install();
  net.site = site(two.files, { build: '4', off: true });
  const worker = start(phone, net);
  await worker.open();
  assert.deepEqual([...phone.shelves.keys()], [], 'every copy is dropped');
  assert.equal(await worker.open(), net.site.html, 'and the network serves again');
}

/* the page asks whether there is something newer */
{
  const phone = device();
  const net = { site: one };
  await start(phone, net).install();
  net.site = two;
  const said = [];
  const source_ = { postMessage: (m) => said.push(m) };
  const worker = start(phone, net);
  await worker.run('message', { data: { type: 'lsa:check' }, source: source_ });
  await worker.run('message', { data: { type: 'lsa:check' }, source: source_ });
  assert.deepEqual(said.map((m) => m.build), [version('2'), version('2')]);
  assert.equal(worker.asked.filter((a) => a === 'no-cache ').length, 1, 'asked twice, looked once');
  net.down = true;
  const cut = start(phone, net);
  await cut.run('message', { data: { type: 'lsa:check' }, source: source_ });
  assert.equal(said.length, 2, 'no connection, nothing to say');
}

/* logos are kept as they are seen; everything else is left alone */
{
  const phone = device();
  const net = { site: { ...one, files: { ...one.files, 'icons/brands/almarai.png': 'logo' } } };
  const worker = start(phone, net);
  await worker.install();
  assert.equal(await worker.text('icons/brands/almarai.png'), 'logo');
  net.down = true;
  assert.equal(await worker.text('icons/brands/almarai.png'), 'logo');
  assert.equal(await worker.get('https://engine.example/browse'), undefined, 'the engine is not touched');
  assert.equal(await worker.get('data/some.json'), undefined, 'nor a file without a version');
  assert.equal(await worker.run('fetch', { request: { method: 'POST', url: HOME, mode: 'navigate' } }), undefined);
}

/* an old logo is shown at once and fetched again behind it */
{
  const phone = device();
  const icons = { 'icons/brands/goody.png': 'old logo' };
  const net = { site: { ...one, files: icons }, date: new Date(Date.now() - 9 * 24 * 3600000).toUTCString() };
  const worker = start(phone, net);
  await worker.text('icons/brands/goody.png');
  net.site = { ...one, files: { 'icons/brands/goody.png': 'new logo' } };
  net.date = new Date().toUTCString();
  assert.equal(await worker.text('icons/brands/goody.png'), 'old logo');
  assert.equal(await worker.text('icons/brands/goody.png'), 'new logo');
}

/* a data file: kept when its content is right, only the latest version */
{
  const phone = device();
  const net = { site: { ...one, files: { 'data/names.json.gz': 'names one' } } };
  const worker = start(phone, net);
  await worker.text(at('data/names.json.gz', 'names one'));
  assert.deepEqual(phone.names(), [at('data/names.json.gz', 'names one')]);
  await worker.text(at('data/names.json.gz', 'names two'));
  assert.deepEqual(phone.names(), [at('data/names.json.gz', 'names one')], 'still the old content: not kept as the new one');
  net.site.files['data/names.json.gz'] = 'names two';
  await worker.text(at('data/names.json.gz', 'names two'));
  assert.deepEqual(phone.names(), [at('data/names.json.gz', 'names two')]);
}

/* a device whose storage hangs still opens the app */
{
  const phone = device();
  phone.caches.open = () => new Promise(() => {});
  const net = { site: one };
  const request = { method: 'GET', url: HOME, mode: 'navigate' };
  const given = await start(phone, net).run('fetch', { request }, { patient: false });
  assert.equal(await given.text(), one.html);
}

/* price alerts work as before */
{
  const net = { site: one, engine: { event: { id: 'e1', kind: 'drop', name: 'Milk', value: 9.5, store: 'Panda' } } };
  const worker = start(device(), net, { address: `${HOME}sw.js?p=me&e=https%3A%2F%2Fengine.example` });
  await worker.run('push', {});
  assert.deepEqual([worker.shown[0].title, worker.shown[0].body, worker.shown[0].tag], ['Price alert', 'Milk — 9.50 SAR @ Panda', 'e1']);
  assert.ok(worker.asked.some((a) => a.includes('/price-alerts/latest?profile=me')));
  await worker.run('notificationclick', { notification: { close() {}, data: { url: './#/alerts' } } });
  assert.equal(worker.shown[1].opened, `${HOME}#/alerts`);
}

console.log('service worker tests passed');
process.exit(0); // the stuck-storage case leaves a promise open
