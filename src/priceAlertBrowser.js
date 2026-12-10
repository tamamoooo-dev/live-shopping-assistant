// priceAlertBrowser.js — Lulu, Carrefour and noon.com for price alerts, read
// by the owner's own Chrome when the owner presses Check now.
//
// None of them answers a server. Lulu's firewall refuses the engine (HTTP
// 403 on every request, checked again 2026-12-08), Carrefour sends a server
// an empty page, and Noon's marketplace (www.noon.com) refuses servers: the
// engine's own Noon is Noon Minutes, which missed a noon.com price the owner
// found (2026-12-10). So the engine's rounds never see them. All three answer
// the owner's Chrome, and "use my browser" (browserRelay.js) already runs the
// owner's own searches there. A press of Check now on a watch does the same
// with the watch's search words, and sends what came back to the engine
// (POST /price-alerts/observe). The engine judges each listing as it judges
// every store's, and may alert. noon.com rows are the engine's `br:noon:…`,
// apart from its Noon Minutes rows.
//
// The owner's rule (2026-11-12): only a search the owner starts runs in that
// browser. So this runs only from the button: never on a timer, never for the
// engine's rounds. A store that refuses the browser is not asked again in the
// same check (the extension itself then waits an hour).

import { luluProvider } from './providers/lulu.js';
import { carrefourProvider } from './providers/carrefour.js';
import { noonBrowserProvider } from './providers/noonBrowser.js';
import { priceAlertObservePlan, observePriceAlert } from './brochure.js';

export const BROWSER_CHECK_STORES = ['lulu', 'carrefour', 'noon'];
// The stores the engine never reads itself (their only chip is the browser's).
// Noon is not one: the engine reads Noon Minutes, and its chip stays.
export const ENGINE_BLIND_STORES = ['lulu', 'carrefour'];
// Search words per store for one watch (the engine's rounds use up to four).
// The extension allows 30 searches in 10 minutes.
export const BROWSER_QUERIES = 3;
// The engine's limit per post (watchObserve.js MAX_OBSERVED).
const MAX_OBSERVED = 300;
// How long one browser reading counts as today's price (watchObserve.js).
export const BROWSER_FRESH_MS = 12 * 60 * 60 * 1000;

const PROVIDERS = { lulu: luluProvider, carrefour: carrefourProvider, noon: noonBrowserProvider };
const searchStore = (store, query) => PROVIDERS[store].strategies[0].run(query);

// The search words: the owner's own extra words first, then the engine's.
export function browserQueries(searchExtra, planned = []) {
  const words = [searchExtra, ...(Array.isArray(planned) ? planned : [])]
    .map((q) => String(q || '').replace(/\s+/g, ' ').trim())
    .filter(Boolean);
  return [...new Set(words)].slice(0, BROWSER_QUERIES);
}

const textOrNull = (v) => (typeof v === 'string' && v.trim() ? v.trim() : null);

// One store result (the connector's normalized shape) -> one listing for the
// engine, or null without an id, a name or a price. The engine checks every
// field again (watchObserve.js observedListing).
export function observedRow(r, query) {
  if (!r || typeof r !== 'object' || r.id == null || r.id === '') return null;
  const name = textOrNull(r.name);
  const price = Number(r.price);
  if (!name || !(price > 0)) return null;
  const old = Number(r.oldPrice);
  return {
    id: String(r.id),
    name,
    brand: textOrNull(r.brand),
    size: textOrNull(r.size),
    price,
    oldPrice: old > price ? old : null,
    currency: textOrNull(r.currency) || 'SAR',
    link: textOrNull(r.link),
    image: textOrNull(r.image),
    // noon.com says whether it can be bought now (an unbuyable listing is no deal).
    ...(typeof r.inStock === 'boolean' ? { inStock: r.inStock } : {}),
    query,
  };
}

// What one store's browser read for the search words, each word in turn. A
// refusal, or a browser that is off, paused or busy, stops the store;
// relayNote(store) then says why. -> { listings, answered, complete, stopped }
export async function readStore(store, queries, search = searchStore) {
  const byId = new Map();
  let answered = 0;
  let stopped = false;
  for (const query of queries) {
    let results;
    try {
      results = await search(store, query);
    } catch (err) {
      if (err && err.blocked) {
        stopped = true;
        break;
      }
      continue;
    }
    answered += 1;
    for (const r of Array.isArray(results) ? results : []) {
      const row = observedRow(r, query);
      if (row && !byId.has(row.id)) byId.set(row.id, row);
    }
  }
  return { listings: [...byId.values()].slice(0, MAX_OBSERVED), answered, complete: answered === queries.length, stopped };
}

// One store's reading to the engine, which judges it (what was read before a
// stop is still sent, as an incomplete check).
//   -> { store, state: 'ok', read, counts, alerted, asked }
//    | { store, state: 'stopped' }   the browser did not answer
//    | { store, state: 'failed' }    no search worked
//    | { store, state: 'error', error }   the engine refused the post
export async function sendReading(store, watchId, reading, observe = observePriceAlert) {
  if (!reading.answered) return { store, state: reading.stopped ? 'stopped' : 'failed' };
  const res = await observe(watchId, { store, complete: reading.complete, listings: reading.listings });
  if (!res || res.error) return { store, state: 'error', error: res?.error || 'no answer' };
  const ids = (v) => (Array.isArray(v) ? v : []);
  return { store, state: 'ok', read: reading.listings.length, counts: res.counts || {}, alerted: ids(res.alerted), asked: ids(res.asked) };
}

// One store for one watch: read, then send.
export async function checkStore(store, watchId, queries, deps = {}) {
  return sendReading(store, watchId, await readStore(store, queries, deps.search), deps.observe);
}

// Every browser store for one watch. The browser reads them side by side
// (the extension answers them at once); the readings go to the engine one at a
// time, each judged from the watch as the one before left it (two judgings of
// one watch at once would each write over the other's result). `onStore`
// hears each store's result as it comes.
//   -> { queries, results } | { error }
export async function checkWatchInBrowser(watch, { onStore = () => {}, deps = {} } = {}) {
  const plan = await (deps.plan || priceAlertObservePlan)();
  if (!plan || plan.error) return { error: plan?.error || 'no answer' };
  const entry = (Array.isArray(plan.watches) ? plan.watches : []).find((x) => x.id === watch.id);
  const planned = entry?.queries?.length ? entry.queries : [watch.product?.name];
  const queries = browserQueries(watch.searchExtra, planned);
  if (!queries.length) return { error: 'no search words' };
  let turn = Promise.resolve();
  const results = await Promise.all(BROWSER_CHECK_STORES.map(async (store) => {
    const reading = await readStore(store, queries, deps.search);
    const mine = turn.then(() => sendReading(store, watch.id, reading, deps.observe));
    turn = mine.catch(() => {});
    const result = await mine;
    onStore(result);
    return result;
  }));
  return { queries, results };
}
