// deals.js — the logic behind Browse's offer lists: "Biggest discounts", a
// department, a brand. PURE (no DOM, no network: the page loader is passed in),
// so deals.test.mjs covers it under Node.
//
// Three jobs:
//   • what a deal is worth — the percent off and the riyals saved;
//   • one card per deal — flyers print one product several times (two editions
//     of a store, sister stores sharing a flyer). Listings that agree on both
//     prices AND on the name become one deal that names each of its stores;
//   • one running list out of the engine's pages, for one store or for several
//     at once, always in the right order.
//
// Prices are never touched here: a deal shows what its flyer says.

import { normalizeText, canonicalMatchText, expandToken, tokens } from './match.js';
import { discountPercent } from './discountStatus.js';

/* --- what a deal is worth ------------------------------------------------- */

export const dealPercent = (offer) => discountPercent(offer) || 0;

export function dealSaving(offer) {
  return dealPercent(offer) ? Math.round((offer.oldPrice - offer.price) * 100) / 100 : 0;
}

// Whether an offer's names have every word typed so far, in either language:
// "tun" and "تونة" both find the tuna. For filtering a list as it is typed.
export function offerHas(offer, text) {
  const names = canonicalMatchText(`${offer.name || ''} ${offer.nameAr || ''}`).split(' ');
  return tokens(text).every((token) =>
    expandToken(token).some((word) => names.some((name) => name.startsWith(word))));
}

/* --- one card per deal ---------------------------------------------------- */

// Words that say "several kinds" or "one piece", never which product it is.
const FILLER = new Set([
  'assorted', 'astd', 'asstd', 'asst', 'assrtd', 'each', 'pc', 'pcs', 'piece', 'pieces', 'per',
  'the', 'and', 'or', 'with', 'for', 'of', 'in', 'a',
  'متنوع', 'متنوعه', 'منوع', 'منوعه', 'مشكل', 'مشكله', 'تشكيله', 'حبه', 'قطعه', 'من', 'مع', 'او', 'و',
]);
const words = (name) => normalizeText(name).split(' ').filter((w) => w && !FILLER.has(w));
const letters = (name) => normalizeText(name).replace(/ /g, '');

// true / false, or null when one side has no name to compare.
// Same letters (OCR moves the spaces), or every word of the shorter name is in
// the longer one. A word REPLACED on both sides ("butter" / "aloe") can name a
// real variant, so those stay two deals — the same rule Search uses.
function sameWords(nameA, nameB) {
  const a = words(nameA);
  const b = words(nameB);
  if (!a.length || !b.length) return null;
  if (a.join('') === b.join('') || letters(nameA) === letters(nameB)) return true;
  const [short, long] = a.length <= b.length ? [a, b] : [b, a];
  if (short.length < 2) return false;
  const set = new Set(long);
  return short.every((w) => set.has(w));
}

function packsClash(a, b) {
  if (!a?.unit || !b?.unit) return false;
  if (a.unit !== b.unit) return true;
  if (!(a.total > 0) || !(b.total > 0)) return false;
  return Math.abs(a.total - b.total) / Math.max(a.total, b.total) > 0.03;
}

// "6 × 170 g" and "170 g" at one store for one price: the same shelf label, and
// one reading missed the count.
function countMissed(a, b) {
  const [one, many] = [a.packageContents, b.packageContents].sort((x, y) => (x?.pack || 1) - (y?.pack || 1));
  return a.store === b.store && one?.unit && one.unit === many?.unit && !(one.pack > 1) && many.pack > 1 && one.total === many.each;
}

export function sameDeal(a, b) {
  if (a.price !== b.price || (a.oldPrice ?? null) !== (b.oldPrice ?? null)) return false;
  if (a.brand?.slug && b.brand?.slug && a.brand.slug !== b.brand.slug) return false;
  if (packsClash(a.packageContents, b.packageContents) && !countMissed(a, b)) return false;
  // The English name carries the brand and model, so where both have one it
  // decides; the Arabic name alone is often just the kind of product.
  const english = sameWords(a.name, b.name);
  if (english != null) return english;
  return sameWords(a.nameAr, b.nameAr) === true;
}

// Dates as the engine writes them sort as they are; localeCompare would load the
// rules of a whole alphabet for it, the slowest step of a list's first drawing.
const laterFirst = (a, b) => (a === b ? 0 : a > b ? -1 : 1);

// The listing a deal shows: the one that read the whole pack, then the one
// valid longest, then one with a picture, then the fuller name.
function pickLead(offers) {
  return offers.slice().sort((a, b) =>
    Number(countMissed(a, b) && b.packageContents.pack > 1) - Number(countMissed(a, b) && a.packageContents.pack > 1)
    || laterFirst(String(a.validTo || ''), String(b.validTo || ''))
    || Number(Boolean(b.imageUrl)) - Number(Boolean(a.imageUrl))
    || String(b.name || '').length - String(a.name || '').length)[0];
}

// Listings in, deals out. A deal: { id, lead, offers[], percent, saving }.
// `add` says whether the listing opened a new deal or joined one already held.
export function createDealBook() {
  const byPrice = new Map(); // "price|old price" -> deals
  return {
    add(offer) {
      const key = `${offer.price}|${offer.oldPrice ?? ''}`;
      const held = byPrice.get(key) || [];
      // Every listing in the deal has to agree, so a bare "Canopy Tent" cannot
      // chain a 3x3 and a 4x4 into one.
      const deal = held.find((d) => d.offers.every((o) => sameDeal(o, offer)));
      if (deal) {
        deal.offers.push(offer);
        return { deal, isNew: false };
      }
      const made = {
        id: offer.id, lead: offer, offers: [offer], percent: dealPercent(offer), saving: dealSaving(offer),
      };
      held.push(made);
      byPrice.set(key, held);
      return { deal: made, isNew: true };
    },
  };
}

// Settle which listing leads, once a batch is complete and before it is drawn.
export function settleDeal(deal) {
  deal.lead = pickLead(deal.offers);
  deal.id = deal.lead.id;
  return deal;
}

export function mergeDeals(offers) {
  const book = createDealBook();
  const deals = [];
  for (const offer of offers) {
    const { deal, isNew } = book.add(offer);
    if (isNew) deals.push(deal);
  }
  return deals.map(settleDeal);
}

// The deal's stores, the lead's first, each with its own best listing.
export function dealStores(deal) {
  const byStore = new Map();
  for (const offer of [deal.lead, ...deal.offers]) {
    const held = byStore.get(offer.store);
    if (!held) byStore.set(offer.store, offer);
    else if (held !== deal.lead && String(offer.validTo || '') > String(held.validTo || '')) byStore.set(offer.store, offer);
  }
  return [...byStore].map(([store, offer]) => ({ store, offer }));
}

/* --- a varied top pick (the strip on the Browse home) ---------------------- */

// The best deal of each department first, so a week full of gadgets cannot
// push the groceries out; then the next best, at most `cap` per department.
// Shown biggest discount first.
export function spotlight(deals, count = 12, cap = 2) {
  const good = (d) => d.lead.imageUrl && words(d.lead.name || d.lead.nameAr).length >= 2;
  const picked = new Set();
  const perDept = new Map();
  const take = (limit) => {
    for (const deal of deals) {
      if (picked.size >= count) return;
      const dept = deal.lead.dept || 'more';
      if (picked.has(deal) || (perDept.get(dept) || 0) >= limit || !good(deal)) continue;
      picked.add(deal);
      perDept.set(dept, (perDept.get(dept) || 0) + 1);
    }
  };
  for (let limit = 1; limit <= cap; limit += 1) take(limit);
  if (picked.size < count) take(Infinity);
  return [...picked].sort((a, b) => b.percent - a.percent || a.lead.price - b.lead.price);
}

/* --- one running list ------------------------------------------------------ */

export function localToday(now = new Date()) {
  const two = (n) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`;
}

// The engine's own orders, repeated here to join several stores' lists.
const ENGINE_ORDER = {
  discount: (a, b) => dealPercent(b) - dealPercent(a) || a.price - b.price,
  price: (a, b) => a.price - b.price,
};
export const bestFirst = (offers) => mergeDeals(offers.slice().sort(ENGINE_ORDER.discount));

export const PAGE = 120; // offers asked for at a time

// Pages from the engine -> deals, in order.
//   load(params)     one page: { offers } or null when it could not be read
//   sources          the lists to join, e.g. [{ rail:'drops', store:'nesto' }, …]
//   sort             'discount' | 'price' — the order the pages arrive in
//   discountedOnly   the list ends at the first offer that saves nothing
//   keep(offer)      false leaves an offer out (a search inside the list)
//   ahead            start reading the next page when fewer offers than this
//                    are left, so scrolling does not have to wait for it
// The engine reads `step` rows at an offset and then drops repeats, so a page
// can be short without being the last: only an empty page ends a list.
export function createFeed({
  load, sources, sort = 'discount', step = PAGE, ahead = 0, discountedOnly = false, keep = null, today = localToday(),
}) {
  const lanes = sources.map((params) => ({ params, offset: 0, queue: [], done: false, failed: false, reading: null }));
  const book = createDealBook();
  const shown = new Set();
  const seen = new Set();
  const order = ENGINE_ORDER[sort] || ENGINE_ORDER.discount;
  let rows = 0;

  async function readPage(lane) {
    lane.failed = false;
    const page = await load({ ...lane.params, limit: step, offset: lane.offset });
    if (!page) {
      lane.failed = true;
      return;
    }
    lane.offset += step;
    const offers = page.offers || [];
    rows += offers.length;
    if (!offers.length) lane.done = true;
    for (const offer of offers) {
      if (discountedOnly && !dealPercent(offer)) {
        lane.done = true; // sorted by discount: nothing after this saves anything
        break;
      }
      if (seen.has(offer.id) || (offer.validTo && offer.validTo < today)) continue;
      seen.add(offer.id);
      if (!keep || keep(offer)) lane.queue.push(offer);
    }
  }
  // One page of a list at a time, whether it is needed now or read ahead.
  function read(lane) {
    lane.reading ||= readPage(lane).finally(() => { lane.reading = null; });
    return lane.reading;
  }
  async function fill(lane) {
    lane.failed = false;
    while (!lane.done && !lane.queue.length) {
      await read(lane);
      if (lane.failed) return;
    }
  }

  return {
    // The next deals: { deals, grown, done, failed }. `grown` are deals already
    // handed out that another store's listing has just joined.
    async next(count = 24) {
      const deals = [];
      const grown = new Set();
      let failed = false;
      while (true) {
        await Promise.all(lanes.map(fill));
        // A list that could not be read may hold the next deal: stop here
        // rather than show the rest out of order.
        failed = lanes.some((lane) => lane.failed);
        const ready = lanes.filter((lane) => lane.queue.length);
        if (failed || !ready.length) break;
        let best = ready[0];
        for (const lane of ready) if (order(lane.queue[0], best.queue[0]) < 0) best = lane;
        // Repeats sit next to each other (same prices), so a full batch still
        // takes in the listings that belong to the deals it already has.
        const offer = best.queue[0];
        const last = deals.at(-1)?.offers[0];
        if (deals.length >= count && !(last && last.price === offer.price && last.oldPrice === offer.oldPrice)) break;
        best.queue.shift();
        const { deal, isNew } = book.add(offer);
        if (isNew) deals.push(deal);
        else if (shown.has(deal)) grown.add(deal);
      }
      for (const deal of deals) shown.add(settleDeal(deal));
      if (!failed) for (const lane of lanes) if (!lane.done && lane.queue.length < ahead) read(lane);
      return { deals, grown: [...grown], done: lanes.every((l) => l.done && !l.queue.length), failed };
    },
    get rows() { return rows; },
  };
}

// The engine only sorts by discount or price. "Most saved" and "cheapest"
// among the biggest discounts need the deals in hand, so read a set number of
// pages (all of a small department, the top of a big list) and sort those.
// `onFirst(deals)` hands over what the first pages hold, so the shopper sees an
// answer while the rest is read.
export async function loadPool({ load, sources, pages = 5, step = PAGE, today = localToday(), onFirst = null }) {
  const share = Math.max(1, Math.ceil(pages / Math.max(1, sources.length)));
  const offers = [];
  const seen = new Set();
  let failed = false;
  const lanes = sources.map((params) => ({ params, done: false }));
  const read = async (lane, index) => {
    const page = await load({ ...lane.params, limit: step, offset: index * step });
    if (!page) {
      failed = true;
      lane.done = true;
      return;
    }
    if (!page.offers.length) lane.done = true;
    for (const offer of page.offers) {
      if (!dealPercent(offer)) { lane.done = true; break; }
      if (seen.has(offer.id) || (offer.validTo && offer.validTo < today)) continue;
      seen.add(offer.id);
      offers.push(offer);
    }
  };
  const deals = () => bestFirst(offers);

  await Promise.all(lanes.map((lane) => read(lane, 0)));
  let whole = lanes.every((lane) => lane.done);
  if (!whole && share > 1 && offers.length) onFirst?.(deals());
  // Then two pages of each list at a time.
  for (let at = 1; at < share && !whole; at += 2) {
    const pair = at + 1 < share ? [at, at + 1] : [at];
    await Promise.all(lanes.filter((lane) => !lane.done).flatMap((lane) => pair.map((index) => read(lane, index))));
    whole = lanes.every((lane) => lane.done);
  }
  return { deals: deals(), failed, whole: whole && !failed };
}

export function rankDeals(deals, by) {
  const list = deals.slice();
  if (by === 'saving') return list.sort((a, b) => b.saving - a.saving || b.percent - a.percent);
  if (by === 'price') return list.sort((a, b) => a.lead.price - b.lead.price || b.percent - a.percent);
  return list.sort((a, b) => b.percent - a.percent || a.lead.price - b.lead.price);
}
