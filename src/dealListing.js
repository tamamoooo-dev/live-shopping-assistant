// dealListing.js — what the pages with a running list of offers share (Browse's
// departments and brands, a store's page): what to ask the engine for, what to
// say when there is nothing, and what to do when newer prices arrive.

import { browseOffers } from './brochure.js';
import { knownDeals } from './knownDeals.js';
import { el } from './marketplace.js';
import { createFeed, offerHas } from './deals.js';
import { createDealList, poolSource } from './dealList.js';
import { storePicker, myStores, sortBar, viewToggle, savedView } from './browseTools.js';
import { noteSpot } from './pageMemory.js';
import { toast } from './toast.js';
import { t } from './i18n.js';

export const RAIL = 'drops'; // the engine's biggest discounts, its only list we show

// What a list reads from the engine: one list, or one per chosen store.
export function scopeSources({ dept = '', aisle = '', brand = '', stores = [], order = 'discount' }) {
  const where = brand ? { brand, ...(aisle ? { aisle } : {}), sort: order }
    : aisle ? { aisle, sort: order }
      : dept ? { dept, sort: order }
        : { rail: RAIL };
  return stores.length ? stores.map((store) => ({ ...where, store })) : [where];
}

// The engine's pages, while the shopper is still there, telling the page when a
// kept first page turned out old.
export const loader = (wanted, onFresh = null) => (params) =>
  browseOffers(params, { wanted, onFresh: params.offset ? null : onFresh });

// Deals that take a moment to gather, as a list source. `start()` gives them,
// or null when nothing could be read (then "Try again" starts it once more).
export function pooled(start) {
  let inner = null;
  return {
    async next(count) {
      if (!inner) {
        const deals = await start();
        if (!deals) return { deals: [], grown: [], done: false, failed: true };
        inner = poolSource(deals);
      }
      return inner.next(count);
    },
  };
}
export const AHEAD = 48; // offers left when the next page is asked for

// Nothing to show: with stores chosen, the way out is one tap.
export function emptyList(picker) {
  return () => {
    const box = el('div', 'browse-empty');
    if (!myStores().length) {
      box.textContent = t('browse.empty');
      return box;
    }
    box.appendChild(el('p', null, t('stores.none')));
    const btn = el('button', 'browse-more', t('stores.showAll'));
    btn.type = 'button';
    btn.addEventListener('click', () => picker.clear());
    box.appendChild(btn);
    return box;
  };
}

// Newer prices behind the list on screen. Near the top (or while the page is
// still finding its place again) they slide in under as many cards as were up;
// further down the shopper is asked, so nothing moves under a thumb.
export function freshPrices(page, redraw) {
  let told = false;
  return () => {
    if (told || !page.live()) return;
    told = true;
    if (window.scrollY < 160) redraw(true);
    else {
      toast(t('deal.updated'), {
        action: t('deal.show'),
        ms: 6000,
        onAction: () => {
          if (!page.live()) return;
          window.scrollTo(0, 0);
          redraw(false);
        },
      });
    }
  };
}

export function toolsRow(...nodes) {
  const row = el('div', 'deal-tools');
  row.append(...nodes);
  return row;
}

// After a filter changes deep in a list, start reading it from its top.
export function toListTop(anchor) {
  const bar = document.querySelector('.topbar');
  const top = anchor.getBoundingClientRect().top + window.scrollY - (bar ? bar.offsetHeight : 0);
  if (window.scrollY > top) window.scrollTo(0, Math.max(0, top));
}

// The shared lower half: stores, order, grid or list, and the running list.
// `scope()` says what to read right now, `typed()` what the shopper searches
// for inside the list, and `nothing()` draws the answer when that finds nothing.
export function listing(host, page, { scope, auto = true, onFamilies = null, typed = () => '', nothing = null }) {
  const state = { order: page.back?.order === 'price' ? 'price' : 'discount' };
  const slot = el('div', 'browse-slot');
  const top = el('div');
  const picker = storePicker({ onChange: () => { reload(); toListTop(top); } });
  const empty = emptyList(picker);
  const list = createDealList(slot, {
    view: savedView(), auto, empty: () => (typed() && nothing ? nothing() : empty()), onShown: (count) => noteSpot({ shown: count }),
  });
  const sort = sortBar({
    active: state.order,
    options: ['discount', 'price'].map((id) => ({ id, text: t(`browse.sort.${id}`) })),
    onPick: (id) => { state.order = id; noteSpot({ order: id }); reload(); toListTop(top); },
  });
  top.append(picker, toolsRow(sort, viewToggle({ onChange: (view) => list.setView(view) })));
  host.append(top, slot);

  let turn = 0;
  function reload({ count = 0, quiet = false } = {}) {
    const mine = ++turn;
    const here = () => mine === turn && page.live();
    const read = loader(here, freshPrices(page, (keep) => {
      if (here()) reload({ count: keep ? Math.max(count, list.shown) : 0, quiet: true });
    }));
    const load = async (params) => {
      const data = await read(params);
      if (data?.families && page.live()) onFamilies?.(data.families);
      return data;
    };
    const text = typed();
    const stores = myStores();
    list.show(createFeed({
      load,
      sort: state.order,
      ahead: text ? 0 : AHEAD,
      keep: text ? (offer) => offerHas(offer, text) : null,
      sources: scopeSources({ ...scope(), stores, order: state.order }),
    }), { count, quiet, head: quiet || text || state.order !== 'discount' ? [] : knownDeals({ ...scope(), stores }) });
  }
  return { reload, top };
}
