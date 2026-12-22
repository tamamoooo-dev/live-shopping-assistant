// sw.js — the app on this device. Two jobs:
//
//   1. It keeps the app's own files, so the app opens at once, and opens
//      without a connection (then on the lists engineRead.js kept).
//   2. Price alert notifications (opt-in, priceAlerts.js) — the lower half.
//
// How the kept app stays right:
//   • index.html names every file with a version made from its content
//     (scripts/stamp.mjs). A file is kept only when its content matches that
//     version, so a half-published site can never be kept by mistake.
//   • A new index.html takes over only once all its files are here. Until then
//     the previous app, which is complete, keeps opening.
//   • Each opening shows the kept app straight away and looks for a newer one
//     behind it; the page is told (appShell.js) and reloads or offers to.
//   • Way out: <meta name="app-cache" content="off"> in index.html makes every
//     device drop its copies and load from the network again.
//
// Only the app's own files are touched. The engine, the stores and the flyer
// pictures go straight to the network, as if this were not here.

const SHELF = 'lsa-app-v1';
const PICTURES = 'lsa-pictures-v1'; // brand and store logos, kept as they are seen
const PICTURES_MAX = 900;
const PICTURE_AGE = 7 * 24 * 3600000;
const BIG = 1500000; // bytes; the full product index is read once in a while, not kept
const HOME = self.registration.scope;
const CHECK_PAUSE = 20000; // a check just made answers the next question too

const versionOf = (url) => (/^[0-9a-f]{10}$/.exec(url.searchParams.get('v') || '') || [''])[0];
const isHome = (url) => url.origin + url.pathname === HOME || url.origin + url.pathname === `${HOME}index.html`;
const buildOf = (html) => (/<meta name="build" content="([0-9a-f]+)"/.exec(html) || [])[1] || '';
const turnedOff = (html) => /<meta name="app-cache" content="off"/.test(html);
const filesOf = (html) => [...new Set(
  [...html.matchAll(/"(\.\/[^"?]+\.(?:js|css)\?v=[0-9a-f]{10})"/g)].map((m) => new URL(m[1], HOME).href),
)];

// The version is the start of the SHA-256 of the file (text with LF endings).
async function intact(res, url) {
  let bytes = await res.arrayBuffer();
  if (/\.(js|css)$/.test(url.pathname)) {
    bytes = new TextEncoder().encode(new TextDecoder('utf-8', { ignoreBOM: true }).decode(bytes).replace(/\r\n/g, '\n'));
  }
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
  return [...hash.slice(0, 5)].map((b) => b.toString(16).padStart(2, '0')).join('') === versionOf(url);
}

async function keepFile(shelf, href, res) {
  const url = new URL(href);
  if (!res.ok || Number(res.headers.get('content-length')) > BIG || !(await intact(res.clone(), url))) return false;
  await shelf.put(href, res);
  return true;
}

// Take over a new index.html, with all its files or not at all.
async function adopt(html) {
  if (turnedOff(html)) {
    await Promise.all([caches.delete(SHELF), caches.delete(PICTURES)]);
    return false;
  }
  const shelf = await caches.open(SHELF);
  const files = filesOf(html);
  if (!files.length) return false;
  const got = await Promise.all(files.map(async (href) => {
    if (await shelf.match(href)) return true;
    // The browser's own copy first; past it when that is not this version.
    for (const cache of ['default', 'reload']) {
      const res = await fetch(href, { cache });
      if (await keepFile(shelf, href, res)) return true;
    }
    return false;
  }));
  if (!got.every(Boolean)) return false;

  const before = await shelf.match(HOME);
  const old = before ? await before.text() : '';
  await shelf.put(HOME, new Response(html, { headers: { 'Content-Type': 'text/html; charset=utf-8' } }));
  // The previous app may still be open somewhere, so its files stay one round.
  const wanted = new Set([...files, ...filesOf(old)]);
  for (const key of await shelf.keys()) {
    if (/\.(js|css)$/.test(new URL(key.url).pathname) && !wanted.has(key.url)) await shelf.delete(key);
  }
  // Logos change together with the list that names them.
  const logos = (page) => (/<meta name="logos" content="([0-9a-f]+)"/.exec(page) || [])[1];
  if (old && logos(old) !== logos(html)) await caches.delete(PICTURES);
  return true;
}

// Look for a newer app. -> the build that opens next time, or '' when unknown.
let looking = null;
let lastLook = { at: 0, build: '' };
function check() {
  if (lastLook.build && Date.now() - lastLook.at < CHECK_PAUSE) return Promise.resolve(lastLook.build);
  looking = looking || (async () => {
    const res = await fetch(HOME, { cache: 'no-cache' });
    if (!res.ok) return '';
    const html = await res.text();
    const kept = await (await caches.open(SHELF)).match(HOME);
    if (kept && buildOf(await kept.text()) === buildOf(html) && !turnedOff(html)) return buildOf(html);
    return (await adopt(html)) ? buildOf(html) : '';
  })().catch(() => '').then((build) => {
    looking = null;
    lastLook = { at: Date.now(), build };
    return build;
  });
  return looking;
}

// What is kept under this address, or nothing if the device's storage is stuck:
// then the app loads from the network, as it would without this worker.
function onShelf(name, href) {
  const look = caches.open(name).then((shelf) => shelf.match(href)).catch(() => undefined);
  return Promise.race([look, new Promise((done) => { setTimeout(done, 3000); })]);
}

async function openApp(event) {
  const kept = await onShelf(SHELF, HOME);
  event.waitUntil(check());
  return kept || fetch(event.request);
}

async function openFile(event, url) {
  const kept = await onShelf(SHELF, url.href);
  if (kept) return kept;
  const res = await fetch(event.request);
  const copy = res.clone();
  event.waitUntil((async () => {
    const shelf = await caches.open(SHELF);
    if (!(await keepFile(shelf, url.href, copy)) || /\.(js|css)$/.test(url.pathname)) return;
    // A data file: only its latest version stays.
    for (const key of await shelf.keys()) {
      if (key.url !== url.href && new URL(key.url).pathname === url.pathname) await shelf.delete(key);
    }
  })().catch(() => {}));
  return res;
}

async function openPicture(event) {
  const { url } = event.request;
  const kept = await onShelf(PICTURES, url);
  const made = kept ? Date.parse(kept.headers.get('date') || '') || 0 : 0;
  if (Date.now() - made < PICTURE_AGE) return kept;
  const load = fetch(url).then((res) => {
    const copy = res.ok ? res.clone() : null;
    event.waitUntil((async () => {
      if (!copy) return;
      const shelf = await caches.open(PICTURES);
      await shelf.put(url, copy);
      const keys = await shelf.keys();
      for (const key of keys.slice(0, Math.max(0, keys.length - PICTURES_MAX))) await shelf.delete(key);
    })().catch(() => {}));
    return res;
  });
  if (!kept) return load;
  event.waitUntil(load.catch(() => {}));
  return kept;
}

self.addEventListener('install', (event) => {
  self.skipWaiting();
  // Notifications need the worker whether or not the files could be kept.
  event.waitUntil(check());
});
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || !request.url.startsWith(HOME)) return;
  const url = new URL(request.url);
  if (request.mode === 'navigate') {
    if (isHome(url)) event.respondWith(openApp(event));
  } else if (versionOf(url)) event.respondWith(openFile(event, url));
  else if (url.href.startsWith(`${HOME}icons/`)) event.respondWith(openPicture(event));
});

// The page asks when it starts and when it comes back to the front.
self.addEventListener('message', (event) => {
  if (!event.data || event.data.type !== 'lsa:check') return;
  event.waitUntil(check().then((build) => {
    if (build && event.source) event.source.postMessage({ type: 'lsa:build', build });
  }));
});

/* --- price alerts --------------------------------------------------------------- */

// A push arrives → show the newest unseen alert; a tap → open the Alerts tab.
// The push carries no data (no keys on the engine side); the worker asks the
// engine what is new for this browser's profile, given in its own address
// (?p=<profile>&e=<engine>), which it has only when notifications were turned on.

const params = new URL(self.location.href).searchParams;
const PROFILE = params.get('p') || '';
const ENGINE = params.get('e') || '';

const TEXT = {
  en: { title: 'Price alert', question: 'Is this your product?', fallback: 'A watched price changed — open Price alerts.' },
  ar: { title: 'تنبيه سعر', question: 'هل هذا منتجك؟', fallback: 'تغيّر سعر تراقبه — افتح تنبيهات الأسعار.' },
};

self.addEventListener('push', (event) => {
  event.waitUntil((async () => {
    let e = null;
    try {
      const url = `${ENGINE}/price-alerts/latest?profile=${encodeURIComponent(PROFILE)}`;
      const res = await fetch(url, { cache: 'no-store' });
      if (res.ok) e = (await res.json()).event;
    } catch { /* show the generic note */ }
    const lang = (self.navigator.language || 'en').startsWith('ar') ? 'ar' : 'en';
    const tx = TEXT[lang];
    const money = (v) => (v == null ? '' : `${Number(v).toFixed(2)}`);
    let body = tx.fallback;
    if (e && e.kind === 'question') body = `${tx.question} ${e.name || ''}`;
    else if (e) body = `${e.name || ''} — ${money(e.value)} ${e.currency || 'SAR'}${e.itemLabel ? ` / ${e.itemLabel}` : ''} @ ${e.store || ''}`;
    await self.registration.showNotification(tx.title, {
      body,
      tag: e ? e.id : 'price-alert',
      icon: './icons/icon-192.png',
      badge: './icons/icon-192.png',
      data: { url: './#/alerts' },
    });
  })());
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const target = new URL(event.notification.data?.url || './#/alerts', self.registration.scope).href;
  event.waitUntil((async () => {
    const wins = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const w of wins) {
      if (w.url.startsWith(self.registration.scope)) { await w.navigate(target).catch(() => null); return w.focus(); }
    }
    return self.clients.openWindow(target);
  })());
});
