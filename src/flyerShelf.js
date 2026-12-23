// flyerShelf.js — what the Brochures page knows about this week's flyers: which
// one is a store's main flyer, which are new to this shopper, and the small
// covers. Everything it learns is kept on the phone, so the page is there at
// once on the next visit.
//
// The engine's list names every flyer but not how long it is, and the main
// weekly flyer is simply the longest one (Panda 112 pages, Lulu 99 against 38
// for its next). The page count is in the flyer's own file; it is read once
// and remembered, since a flyer's pages do not change.

import { isActiveBrochure, isExternalBrochure, loadBrochurePages, assetUrl } from './brochure.js';
import { profileGet, profileSet } from './profile.js';

const PAGES = 'flyers.pages'; // { id: pages }
const SEEN = 'flyers.seen'; // { id: the day it first showed up here, or '' once it is old news }

const kept = (name) => {
  const saved = profileGet(name, null);
  return saved && typeof saved === 'object' && !Array.isArray(saved) ? saved : null;
};

/* --- the shelves ------------------------------------------------------------------- */

// The main flyer first: one that is running, then one that opens in the app,
// then the longest, then the one that runs on longest.
export function sortFlyers(flyers, pages = {}) {
  const rank = new Map(flyers.map((b) => [b, [
    Number(isActiveBrochure(b)), Number(!isExternalBrochure(b)), pages[b.id] || 0, String(b.validTo || ''),
  ]]));
  return flyers.slice().sort((a, b) => {
    const [x, y] = [rank.get(a), rank.get(b)];
    const at = x.findIndex((value, i) => value !== y[i]);
    if (at >= 0) return x[at] > y[at] ? -1 : 1;
    return String(a.id) < String(b.id) ? -1 : 1;
  });
}

// This week's market, store by store, the shopper's own stores first.
//   -> { shelves: [{ store, flyers, sure }], quiet: [{ store, last }] }
// `sure` is false while a store has several flyers and one of them has not
// been counted yet, so its main one is not known. `quiet` are the stores with
// nothing running, with the last flyer they had (or none).
export function storeShelves(byStore, stores, { pages = {}, mine = [] } = {}) {
  const order = [...stores].sort((a, b) => Number(mine.includes(b.id)) - Number(mine.includes(a.id)));
  const shelves = [];
  const quiet = [];
  for (const store of order) {
    const all = byStore[`${store.id}:central`] || [];
    const live = all.filter(isActiveBrochure);
    if (!live.length) {
      const ended = all.filter((b) => !isExternalBrochure(b));
      const until = (b) => String(b.validTo || '');
      quiet.push({ store, last: ended.reduce((last, b) => (!last || until(b) > until(last) ? b : last), null) });
      continue;
    }
    shelves.push({
      store,
      flyers: sortFlyers(live, pages),
      sure: live.length === 1 || live.every((b) => b.id in pages || isExternalBrochure(b)),
    });
  }
  return { shelves, quiet };
}

/* --- how long each flyer is -------------------------------------------------------- */

export const flyerPages = () => kept(PAGES) || {};

// Read the counts still missing for `flyers`, sixteen at a time (small files the
// engine only passes on), and remember them. `listed` are all the flyers there
// are now: the others are forgotten.
// -> the counts, with the new ones
export async function countPages(flyers, listed) {
  const known = flyerPages();
  const todo = flyers.filter((b) => !(b.id in known) && !isExternalBrochure(b));
  const counted = {};
  await Promise.all(Array.from({ length: 16 }, async () => {
    for (let b = todo.pop(); b; b = todo.pop()) {
      const data = await loadBrochurePages(b);
      if (data) counted[b.id] = data.pages.length;
    }
  }));
  // Several stores are counted at once: add to what is kept by now.
  const now = new Set(listed.map((b) => b.id));
  const all = Object.fromEntries(Object.entries({ ...flyerPages(), ...counted }).filter(([id]) => now.has(id)));
  profileSet(PAGES, all);
  return all;
}

/* --- new to this shopper -------------------------------------------------------------- */

const dayBefore = (day) => {
  const d = new Date(`${day}T12:00:00`);
  d.setDate(d.getDate() - 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

// Note the flyers on the page. On the very first visit nothing counts as new.
export function noteFlyers(ids, today) {
  const before = kept(SEEN);
  profileSet(SEEN, Object.fromEntries(ids.map((id) => [id, before ? before[id] ?? today : ''])));
}

// New for two days, or until it is opened.
export function newFlyers(today) {
  const since = dayBefore(today);
  return new Set(Object.entries(kept(SEEN) || {}).filter(([, day]) => day && day >= since).map(([id]) => id));
}

export function flyerOpened(flyer) {
  const seen = kept(SEEN);
  if (seen?.[flyer.id]) profileSet(SEEN, { ...seen, [flyer.id]: '' });
  // The viewer reads the flyer's file anyway: one that grew since is counted again.
  loadBrochurePages(flyer).then((data) => {
    if (data) profileSet(PAGES, { ...flyerPages(), [flyer.id]: data.pages.length });
  });
}

/* --- covers ---------------------------------------------------------------------------- */

// A cover is the flyer's first page at full size, 180 KB each and a hundred of
// them. The list shows them small: each is fetched when it comes into view,
// shrunk once, and the small copy (about 40 KB) is kept.
const COVERS = { name: 'lsa-covers-v1', most: 240 }; // Cache API buckets
// The pages inside have a shelf of their own: leafing through a long flyer must not
// push the covers out.
const INSIDE = { name: 'lsa-pages-v1', most: 400 };
const COVER_WIDTH = 420; // a 140-point card on a phone with three dots to the point

// Runs in the worker, on its own: nothing else of this file is there.
async function shrinkThere({ data: { id, blob, width } }) {
  let small = null;
  try {
    const picture = await createImageBitmap(blob);
    if (picture.width > width) {
      const canvas = new OffscreenCanvas(width, Math.round((picture.height * width) / picture.width));
      const pen = canvas.getContext('2d');
      pen.imageSmoothingQuality = 'high';
      pen.drawImage(picture, 0, 0, canvas.width, canvas.height);
      small = await canvas.convertToBlob({ type: 'image/jpeg', quality: 0.82 });
    }
    picture.close();
    if (!small || small.size >= blob.size) small = blob;
  } catch { /* the page does it */ }
  postMessage({ id, small });
}

// Shrinking a cover takes a phone long enough to be felt, and a page of flyers
// has dozens: it is done beside the page, which stays free for the shopper.
const answers = new Map(); // id -> resolve
let worker; // null where there is none
let asked = 0;
function shrinkBeside(blob) {
  if (worker === undefined) {
    worker = null;
    try {
      if (typeof OffscreenCanvas !== 'undefined') worker = new Worker(URL.createObjectURL(new Blob([`onmessage = ${shrinkThere}`], { type: 'text/javascript' })));
    } catch { /* no workers here */ }
    if (worker) {
      worker.onmessage = ({ data: { id, small } }) => { answers.get(id)?.(small); answers.delete(id); };
      worker.onerror = () => { worker = null; for (const answer of answers.values()) answer(null); answers.clear(); };
    }
  }
  if (!worker) return null;
  return new Promise((done) => {
    asked += 1;
    answers.set(asked, done);
    worker.postMessage({ id: asked, blob, width: COVER_WIDTH });
  });
}

async function shrink(blob) {
  const beside = await shrinkBeside(blob);
  if (beside) return beside;
  const picture = await createImageBitmap(blob);
  try {
    if (picture.width <= COVER_WIDTH) return blob;
    const canvas = document.createElement('canvas');
    canvas.width = COVER_WIDTH;
    canvas.height = Math.round((picture.height * COVER_WIDTH) / picture.width);
    const pen = canvas.getContext('2d');
    pen.imageSmoothingQuality = 'high';
    pen.drawImage(picture, 0, 0, canvas.width, canvas.height);
    // Safari writes no WebP and would hand back a large PNG instead.
    const small = await new Promise((done) => { canvas.toBlob(done, 'image/jpeg', 0.82); });
    return small && small.size < blob.size ? small : blob;
  } finally {
    picture.close?.();
  }
}

// One after the other: begun together, they would all be ready only at the very end.
let shrinking = Promise.resolve();
function inTurn(job) {
  const mine = shrinking.then(job);
  shrinking = mine.catch(() => {});
  return mine;
}

const pageAt = async (b, n) => (await loadBrochurePages(b))?.pages[n] || '';
// The first page goes by this name in 94 of 95 flyers (2026-12-22). Asked for by
// name it need not wait for the flyer's own list; the others are looked up there.
export const firstPage = (b) => assetUrl(`brochures/${b.storageKey}/page00.webp`);
async function fetchPage(b, n) {
  let res = n ? null : await fetch(firstPage(b)).catch(() => null);
  if (!res?.ok) {
    const page = await pageAt(b, n);
    res = page ? await fetch(page) : null;
  }
  return res?.ok ? res.blob() : null;
}

let busy = 0;
const line = [];
async function inLine(job) {
  if (busy >= 6) await new Promise((go) => { line.push(go); }); // as many as a phone shows at once
  else busy += 1;
  try {
    return await job();
  } finally {
    const next = line.shift();
    if (next) next();
    else busy -= 1;
  }
}

// The small copy of a flyer's page (its cover: 0): the one kept, or a new one, which
// is kept from then on. Asked for twice at once it is made once. -> null when
// there is no such page
async function keepSmall(shelf, { most }, key, small) {
  try {
    await shelf.put(key, new Response(small));
    const keys = await shelf.keys();
    for (const old of keys.slice(0, Math.max(0, keys.length - most))) await shelf.delete(old);
  } catch {
    /* no room: made again next time */
  }
}
const making = new Map();
const smallKey = (b, n) => assetUrl(`brochures/${b.storageKey}/${n ? `small-${n}` : 'cover'}`);
async function smallCopy(b, n, { heldOnly = false } = {}) {
  const key = smallKey(b, n);
  const place = n ? INSIDE : COVERS;
  let shelf = null;
  try {
    shelf = await caches.open(place.name);
    const held = await shelf.match(key);
    if (held) return held.blob();
  } catch {
    /* no shelf here: fetched every time */
  }
  if (heldOnly) return null;
  if (!making.has(key)) {
    making.set(key, (async () => {
      const page = await inLine(() => fetchPage(b, n));
      const small = page && await inTurn(() => shrink(page));
      if (small && shelf) keepSmall(shelf, place, key, small); // shown meanwhile
      return small;
    })().finally(() => making.delete(key)));
  }
  return making.get(key);
}

// The same as an address an <img> can show, or '' when there is none. With
// `heldOnly` nothing is fetched: only a copy that is on the phone already.
export async function smallPage(b, n = 0, options) {
  if (!b.storageKey) return '';
  try {
    const small = await smallCopy(b, n, options);
    return small ? URL.createObjectURL(small) : '';
  } catch {
    if (options?.heldOnly) return '';
    return pageAt(b, n); // not shrunk: shown as it is
  }
}

// Before the page of flyers is opened: those new since the last visit are counted,
// and the covers it starts with are made, one after the other. It then opens
// complete instead of with a screen of empty boxes.
export async function prepareFlyers(byStore, stores, { mine = [], covers = 9 } = {}) {
  const shelvesNow = () => storeShelves(byStore, stores, { pages: flyerPages(), mine }).shelves;
  await countPages(shelvesNow().flatMap((s) => s.flyers), Object.values(byStore).flat());
  if (typeof caches === 'undefined') return; // nowhere to keep a cover
  for (const { flyers: [main] } of shelvesNow().slice(0, covers)) {
    if (main.storageKey) await smallCopy(main, 0).catch(() => null);
  }
}
