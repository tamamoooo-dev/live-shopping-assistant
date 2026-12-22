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
const COVERS = 'lsa-covers-v1'; // Cache API bucket
const COVERS_MAX = 240;
const COVER_WIDTH = 420; // a 140-point card on a phone with three dots to the point

async function shrink(blob) {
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

const pageAt = async (b, n) => (await loadBrochurePages(b))?.pages[n] || '';
async function fetchPage(b, n) {
  const page = await pageAt(b, n);
  const res = page ? await fetch(page) : null;
  return res?.ok ? shrink(await res.blob()) : null;
}

let busy = 0;
const line = [];
async function inLine(job) {
  if (busy >= 4) await new Promise((go) => { line.push(go); });
  else busy += 1;
  try {
    return await job();
  } finally {
    const next = line.shift();
    if (next) next();
    else busy -= 1;
  }
}

// A flyer's page (its cover: 0), small, as an address an <img> can show, or ''
// when there is none.
export async function smallPage(b, n = 0) {
  if (!b.storageKey) return '';
  const key = assetUrl(`brochures/${b.storageKey}/${n ? `small-${n}` : 'cover'}`);
  let shelf = null;
  try {
    shelf = await caches.open(COVERS);
    const held = await shelf.match(key);
    if (held) return URL.createObjectURL(await held.blob());
  } catch {
    /* no shelf here: fetched every time */
  }
  try {
    const small = await inLine(() => fetchPage(b, n));
    if (!small) return '';
    shelf?.put(key, new Response(small)).then(async () => {
      const keys = await shelf.keys();
      for (const old of keys.slice(0, Math.max(0, keys.length - COVERS_MAX))) await shelf.delete(old);
    }).catch(() => {});
    return URL.createObjectURL(small);
  } catch {
    return pageAt(b, n); // not shrunk: shown as it is
  }
}
