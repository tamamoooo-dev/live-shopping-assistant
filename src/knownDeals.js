// knownDeals.js — the top of a list the phone has not read yet, from one it has.
//
// Every list comes biggest discount first, so the first page of a wide list (all
// stores, a whole department) holds the exact top of each narrower one inside it
// (a department, an aisle, one store), down to the discount that page ends at:
// 24 of 24 offers in their place for an aisle, measured 2026-12-22. That top is
// shown while the list itself is read, and stays put when the rest arrives.

import { bestFirst, dealPercent, localToday } from './deals.js';

const MOST = 24;
const PARTS = {
  dept: (offer) => offer.dept,
  aisle: (offer) => offer.aisle,
  brand: (offer) => offer.brand?.slug,
  store: (offer) => offer.store,
};
const every = (test) => Object.keys(PARTS).every(test);

const read = new Map(); // which list -> { of, offers, floor }, the latest reading

// A page the app has just read, with what it was asked for.
export function noteList(params, offers) {
  if (!offers?.length || Number(params.offset) || (params.sort || 'discount') !== 'discount') return;
  const key = Object.keys(PARTS).map((part) => params[part] || '').join(' ');
  read.set(key, { of: params, offers, floor: dealPercent(offers.at(-1)) });
}

// The deals known to stand at the top of a list, best first; [] when none are.
export function knownDeals({ stores = [], ...scope }, { discountedOnly = false } = {}) {
  const today = localToday();
  const tops = (stores.length ? stores : ['']).map((store) => {
    const want = { ...scope, store };
    const wider = [...read.values()]
      .filter(({ of }) => every((part) => !of[part] || of[part] === want[part]))
      .sort((a, b) => a.floor - b.floor)[0]; // the one that reaches furthest down
    return wider && {
      floor: wider.floor,
      offers: wider.offers.filter((offer) => every((part) => !want[part] || PARTS[part](offer) === want[part])),
    };
  });
  if (!tops.every(Boolean)) return [];
  // Several stores: only as far down as every one of them is known.
  const floor = Math.max(...tops.map((top) => top.floor));
  return bestFirst(tops.flatMap((top) => top.offers).filter((offer) => dealPercent(offer) >= floor
    && (!discountedOnly || dealPercent(offer) > 0)
    && !(offer.validTo && offer.validTo < today))).slice(0, MOST);
}

// Test hook: nothing read yet.
export const _forgetLists = () => read.clear();
