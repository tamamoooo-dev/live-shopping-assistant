// readAhead.js — Browse is read before it is opened, so that it opens at once: the
// summary and the biggest discounts soon after the app starts, then, for a shopper
// who uses Browse, their starred brands and every department.
//
// The engine's database may only do so much in ten seconds, and two or three of
// those lists use that up (engineRead.js). So: one at a time, only while the app
// has asked for nothing else for a while, never two in the same ten seconds, and
// once a day at most.

import { loadBrowseSummary, browseOffers, browseOffersHeld, browseOffersOnce } from './brochure.js';
import { engineIdleFor } from './engineRead.js';
import { PAGE } from './deals.js';
import { scopeSources } from './dealListing.js';
import { DEPARTMENTS, myStores } from './browseTools.js';
import { myBrands } from './myBrands.js';
import { profileGet, profileSet } from './profile.js';

const OPENED = 'browse.opened'; // when the shopper was last on Browse
const USED = 14 * 24 * 3600000;
const CALM = 4000; // ms without another question from this app
const REST = 10000; // ms after each list
const MISSES = 3; // refusals in a row before it is left for another day

const wait = (ms) => new Promise((done) => setTimeout(done, ms));
const firstPage = (params) => ({ ...params, limit: PAGE, offset: 0 });

// Not on a connection the shopper pays for by the byte, or a very slow one.
function welcome() {
  const link = navigator.connection;
  return !link?.saveData && !/2g/.test(link?.effectiveType || '');
}

export function readBrowseAhead() {
  loadBrowseSummary();
  for (const params of scopeSources({ stores: myStores() }).slice(0, 3)) browseOffers(firstPage(params));
  if (Date.now() - profileGet(OPENED, 0) < USED) readRest();
}

export function browseOpened() {
  if (Date.now() - profileGet(OPENED, 0) > 3600000) profileSet(OPENED, Date.now());
  readRest();
}

let started = false;
async function readRest() {
  const stores = myStores();
  // With several stores chosen a department is a list per store: too much to ask
  // for in advance.
  if (started || stores.length > 1 || !welcome()) return;
  started = true;
  const lists = [...myBrands().slice(0, 4).map((brand) => ({ brand })), ...DEPARTMENTS.map(({ id }) => ({ dept: id }))]
    .map((scope) => firstPage(scopeSources({ ...scope, stores })[0]));
  const missing = [];
  for (const list of lists) if (!await browseOffersHeld(list)) missing.push(list);
  let misses = 0;
  for (const list of missing) {
    while (document.hidden || engineIdleFor() < CALM) await wait(1000);
    misses = await browseOffersOnce(list) ? 0 : misses + 1;
    if (misses >= MISSES) return;
    await wait(REST);
  }
}
