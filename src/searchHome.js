// searchHome.js — Search before a search: what was searched lately, the
// shopper's brands, this week's biggest discounts and the flyers that are new
// here. A first visit has none of its own yet and is told what the app does.
//
// The blocks are built once and stay; coming back only brings them up to date.

import { el } from './marketplace.js';
import { ENGINE_STORES, loadBrochures, loadBrowseSummary, isExternalBrochure } from './brochure.js';
import { ONLINE_STORES } from './onlineStores.js';
import { dealSpot } from './dealSpot.js';
import { brandPill } from './brandTiles.js';
import { myBrands } from './myBrands.js';
import { myStores } from './browseTools.js';
import { storeShelves, flyerPages, noteFlyers, newFlyers } from './flyerShelf.js';
import { flyerCover, flyerStore } from './flyerCards.js';
import { localToday } from './deals.js';
import { toast } from './toast.js';
import { ICONS } from './uiIcons.js';
import { t, tn } from './i18n.js';

const DEALS_FOR = 10 * 60_000; // the strip is asked again after this
const FLYERS = 10; // cards in the row of new flyers

let box = null;

//   recent       the shopper's last searches, newest first
//   onSearch(q)  makes a search
//   onClear()    forgets the last searches -> a way to bring them back
//   live()       whether this page is on screen
// -> a promise of the last day its offers are good for, once all of it is there
export function drawSearchHome(host, page) {
  if (!box) {
    box = {
      hero: hero(), recent: el('section', 'home-recent'), brands: el('section', 'home-brands'),
      deals: el('div'), flyers: el('section', 'home-flyers'), about: about(), dealsAt: 0, dealsFor: '',
    };
    host.replaceChildren(box.hero, box.recent, box.brands, box.deals, box.flyers, box.about);
  }
  box.page = page;
  drawRecent(page.recent, page);
  return Promise.all([drawDeals(page), drawBrands(), drawFlyers()]).then(([until]) => until);
}

// The row of last searches as it is now, for the look kept of this page.
export function recentRow(recent) {
  if (!box || !recent.length) return null;
  drawRecent(recent, box.page);
  return box.recent;
}

/* --- a first visit -------------------------------------------------------------------- */

function hero() {
  const block = el('div', 'home-hero');
  const lead = el('p');
  lead.innerHTML = t('home.heroLead', { online: ONLINE_STORES.length, flyers: ENGINE_STORES.length });
  block.append(el('h1', null, t('home.heroTitle')), lead);
  return block;
}

function about() {
  const block = el('div', 'home-block');
  block.append(el('h2', null, t('home.historyTitle')), el('p', 'home-hint', t('home.historyLead')));
  return block;
}

/* --- searched lately ------------------------------------------------------------------- */

function drawRecent(recent, page) {
  const first = !recent.length;
  box.hero.hidden = !first;
  box.about.hidden = !first;
  box.recent.hidden = first;
  if (first) return;
  const head = el('div', 'browse-rail-head');
  const clear = el('button', 'browse-seeall', t('home.clearRecent'));
  clear.type = 'button';
  clear.addEventListener('click', () => {
    const restore = page.onClear();
    drawRecent([], page);
    toast(t('home.recentCleared'), {
      action: t('deal.undo'),
      onAction: () => { restore(); drawRecent(recent, page); },
    });
  });
  head.append(el('h2', null, t('home.recentTitle')), clear);
  const row = el('div', 'pick-row');
  row.append(...recent.map((q) => {
    const chip = el('button', 'pick');
    chip.type = 'button';
    chip.innerHTML = ICONS.clock;
    const words = el('span', null, q);
    words.dir = 'auto';
    chip.appendChild(words);
    chip.addEventListener('click', () => page.onSearch(q));
    return chip;
  }));
  box.recent.replaceChildren(head, row);
}

/* --- the shopper's brands ----------------------------------------------------------------- */

async function drawBrands() {
  const starred = myBrands();
  if (!starred.length) {
    box.brands.replaceChildren();
    return;
  }
  const brands = (await loadBrowseSummary())?.brands || [];
  const bySlug = new Map(brands.map((brand) => [brand.slug, brand]));
  const live = starred.filter((slug) => bySlug.has(slug));
  if (!live.length) {
    box.brands.replaceChildren();
    return;
  }
  const head = el('div', 'browse-rail-head');
  const all = el('a', 'browse-seeall', t('home.allBrands'));
  all.href = '#/browse/brands';
  head.append(el('h2', null, t('brands.mine')), all);
  const row = el('div', 'brand-strip');
  row.append(...live.map((slug) => brandPill(bySlug.get(slug), 'mine')));
  box.brands.replaceChildren(head, row);
}

/* --- the biggest discounts ------------------------------------------------------------------- */

function drawDeals(page) {
  const stores = myStores().join();
  if (box.deals.firstChild && box.dealsFor === stores && Date.now() - box.dealsAt < DEALS_FOR) return box.dealsDrawn;
  box.dealsAt = Date.now();
  box.dealsFor = stores;
  box.dealsDrawn = new Promise((onDrawn) => {
    box.deals.replaceChildren(dealSpot({ live: page.live, onDrawn }, { departments: false }));
  });
  return box.dealsDrawn;
}

/* --- new flyers -------------------------------------------------------------------------------- */

let drawn = ''; // which flyers the row shows

async function drawFlyers() {
  const byStore = await loadBrochures({ onFresh: showNew });
  if (Object.keys(byStore).length) showNew(byStore);
}

function showNew(byStore) {
  const today = localToday();
  const pages = flyerPages();
  const mine = myStores();
  const { shelves } = storeShelves(byStore, ENGINE_STORES, { pages, mine });
  noteFlyers(shelves.flatMap((s) => s.flyers.map((b) => b.id)), today);
  const fresh = newFlyers(today);
  // One of each store first, the shopper's own stores before the others.
  const flyers = shelves
    .flatMap(({ store, flyers: all }) => all.filter((b) => fresh.has(b.id) && !isExternalBrochure(b)).map((flyer, turn) => ({ store, flyer, turn })))
    .sort((a, b) => a.turn - b.turn);
  const state = flyers.map(({ flyer }) => flyer.id).join();
  if (state === drawn) return;
  drawn = state;
  if (!flyers.length) {
    box.flyers.replaceChildren();
    return;
  }
  const head = el('div', 'browse-rail-head');
  const seeAll = el('a', 'browse-seeall', t('browse.seeAll'));
  seeAll.href = '#/brochures';
  head.append(el('h2', null, tn('home.newFlyers', flyers.length)), seeAll);
  const rail = el('div', 'flyer-rail');
  rail.append(...flyers.slice(0, FLYERS).map(({ store, flyer }) => {
    const card = el('article', 'flyer');
    card.append(flyerCover(flyer, { pages: pages[flyer.id] }), flyerStore(store));
    return card;
  }));
  box.flyers.replaceChildren(head, rail);
}
