// brochures.js — the Brochures page:
//
//   #/brochures                       → mini marts, then every store's main
//                                       flyer on one screen, then the other
//                                       flyers of the stores that have several
//   #/brochures/store/<id>            → one store: all its flyers and its
//                                       biggest discounts (storePage.js)
//   #/brochures/minimarts/<username>  → a mini mart's offers
//   #/brochures?brochure=…&page=…&offer=…  → one offer in a flyer, as the price
//                                       alerts link it
//
// One read lists every store's flyers (engine /brochures); each cover loads
// when it comes into view (flyerShelf.js). A store with nothing running is
// said so, with the last flyer it had: an empty place is never a riddle.
// Opening a flyer stays inside the app (viewer.js).

import { ENGINE_STORES, loadBrochures } from './brochure.js';
import { el } from './marketplace.js';
import { storeIcon } from './storeIdentity.js';
import { myStores } from './browseTools.js';
import { storeShelves, flyerPages, countPages, noteFlyers, newFlyers } from './flyerShelf.js';
import { flyerCover, flyerCard, flyerSkeletons, openFlyer } from './flyerCards.js';
import { renderStorePage, storeHref } from './storePage.js';
import { createMinimartsSection, minimartShopFromHash, renderMinimartShop } from './minimartsSection.js';
import { flyerLinkOffer, openFlyerLink } from './flyerLink.js';
import { localToday } from './deals.js';
import { ICONS } from './uiIcons.js';
import { t, tn, dayText } from './i18n.js';

const STORE_BY_ID = new Map(ENGINE_STORES.map((s) => [s.id, s]));
const storeFromHash = () => STORE_BY_ID.get(/^#\/brochures\/store\/([a-z0-9-]+)/.exec(location.hash)?.[1]) || null;

let minimarts = null;
let shelfBox = null;

// `back` is the remembered place when the shopper returns here (pageMemory.js).
export function initBrochuresPage(back = null) {
  openLinkedOffer();
  const shop = minimartShopFromHash();
  const store = storeFromHash();
  const root = document.getElementById('brochure-stores');
  if (!minimarts) {
    root.replaceChildren();
    minimarts = createMinimartsSection();
    shelfBox = el('div', 'flyers');
    root.append(minimarts, shelfBox);
  } else if (!shop && !store) minimarts.refreshMinimarts();
  if (!shop && !store) fillShelves();
  showOver(shop || store, (view) => {
    if (shop) renderMinimartShop(view, shop);
    else renderStorePage(view, store, back);
  });
}

// A shop's or a store's own page takes the place of the list and its heading;
// the list stays built underneath, so Back shows it at once.
function showOver(open, draw) {
  const page = document.getElementById('page-brochures');
  let view = document.getElementById('brochures-over');
  if (!view) {
    view = el('div', 'mm-shop-view');
    view.id = 'brochures-over';
    page.appendChild(view);
  }
  page.querySelector('.page-head').hidden = Boolean(open);
  document.getElementById('brochure-stores').hidden = Boolean(open);
  view.hidden = !open;
  if (open) draw(view);
  else view.replaceChildren();
}

/* --- a link to one offer in a flyer --------------------------------------------------- */

// The flyer opens on that offer, over this page. The address drops the link (no
// hashchange fires), so Back after the viewer shows the list and does not open
// the flyer again.
function openLinkedOffer() {
  const href = location.hash;
  if (!flyerLinkOffer(href)) return;
  history.replaceState(history.state, '', '#/brochures');
  linkNotice(null);
  openFlyerLink(href).then((opened) => {
    if (!opened) linkNotice(t('brochures.linkGone'));
  });
}

function linkNotice(text) {
  const page = document.getElementById('page-brochures');
  page.querySelector('.brochures-notice')?.remove();
  if (!text) return;
  const note = el('p', 'brochures-notice', text);
  note.setAttribute('role', 'status');
  page.querySelector('.page-head').after(note);
}

/* --- the flyers ------------------------------------------------------------------------- */

let drawn = ''; // what is on screen, so an unchanged list is left alone

async function fillShelves() {
  if (!drawn) {
    const grid = el('div', 'flyer-grid');
    grid.append(...flyerSkeletons(6));
    shelfBox.replaceChildren(grid);
  }
  const byStore = await loadBrochures({ onFresh: paint });
  if (Object.keys(byStore).length) paint(byStore);
  else if (!drawn) shelfBox.replaceChildren(failure());
}

function failure() {
  const box = el('div', 'browse-empty', t('flyers.failed'));
  const again = el('button', 'browse-more', t('deal.tryAgain'));
  again.type = 'button';
  again.addEventListener('click', fillShelves);
  box.appendChild(again);
  return box;
}

function paint(byStore) {
  const today = localToday();
  const options = () => ({ pages: flyerPages(), mine: myStores() });
  const { shelves, quiet } = storeShelves(byStore, ENGINE_STORES, options());
  const all = shelves.flatMap((s) => s.flyers);
  noteFlyers(all.map((b) => b.id), today);
  draw(shelves, quiet, today);

  // Count what is not counted yet, the stores whose main flyer hangs on it first.
  const listed = Object.values(byStore).flat();
  const redraw = () => {
    const now = storeShelves(byStore, ENGINE_STORES, options());
    draw(now.shelves, now.quiet, today);
  };
  const open = shelves.filter((s) => !s.sure);
  Promise.all(open.map((s) => countPages(s.flyers, listed).then(redraw)))
    .then(() => countPages(all, listed))
    .then(redraw);
}

const cards = new Map(); // what a card shows -> the card, so a redraw moves it and keeps its cover

function draw(shelves, quiet, today) {
  const fresh = newFlyers(today);
  const pages = flyerPages();
  const state = JSON.stringify([shelves.map((s) => [s.store.id, s.sure, s.flyers.map((b) => [b.id, pages[b.id], fresh.has(b.id)])]), quiet.map((q) => [q.store.id, q.last?.id])]);
  if (state === drawn) return;
  drawn = state;
  const used = new Set();
  const keep = (key, make) => {
    if (!cards.has(key)) cards.set(key, make());
    used.add(key);
    return cards.get(key);
  };
  const facts = (b) => ({ pages: pages[b.id], isNew: fresh.has(b.id) });
  const keyOf = (kind, b) => [kind, b.id, pages[b.id] || 0, fresh.has(b.id)].join(' ');

  const grid = el('div', 'flyer-grid');
  grid.append(...shelves.map((s) => (s.sure
    ? keep(`${keyOf('main', s.flyers[0])} ${s.flyers.length}`, () => mainCard(s, facts(s.flyers[0]), s.flyers.some((b) => fresh.has(b.id))))
    : waitingCard(s))));
  const rows = shelves.filter((s) => s.sure && s.flyers.length > 1).map((s) => {
    const row = el('section', 'flyer-row');
    const head = el('div', 'browse-rail-head');
    const title = el('h2');
    const link = el('a');
    link.href = storeHref(s.store.id);
    link.append(storeIcon(s.store.id), el('span', null, t('flyers.moreFrom', { store: s.store.label })));
    title.appendChild(link);
    const seeAll = el('a', 'browse-seeall', t('flyers.seeAll', { count: s.flyers.length }));
    seeAll.href = link.href;
    head.append(title, seeAll);
    const rail = el('div', 'flyer-rail');
    rail.append(...s.flyers.slice(1).map((b) => keep(keyOf('one', b), () => flyerCard(b, facts(b)))));
    row.append(head, rail);
    return row;
  });

  const all = shelves.flatMap((s) => s.flyers);
  const lead = [tn('flyers.count', all.length), tn('flyers.stores', shelves.length)];
  if (fresh.size) lead.push(tn('flyers.newCount', fresh.size));
  const head = el('div', 'browse-rail-head');
  head.append(el('h2', null, t('flyers.main')), el('span', 'flyers-lead', lead.join(' · ')));
  // Rows keep their place sideways through a redraw.
  const at = [...shelfBox.querySelectorAll('.flyer-rail')].map((rail) => rail.scrollLeft);
  shelfBox.replaceChildren(head, grid, ...rows, ...(quiet.length ? [quietStores(quiet)] : []));
  shelfBox.querySelectorAll('.flyer-rail').forEach((rail, i) => { if (at[i]) rail.scrollLeft = at[i]; });
  for (const key of cards.keys()) if (!used.has(key)) cards.delete(key);
}

// A store in the grid: its main flyer, and under it the way to all of them.
function mainCard({ store, flyers }, facts, anyNew) {
  const card = el('article', 'flyer');
  const link = el('a', 'flyer-store');
  link.href = storeHref(store.id);
  const count = el('span', `flyer-store-count${flyers.length > 1 ? ' is-more' : ''}`, tn('flyers.count', flyers.length));
  if (anyNew) count.classList.add('has-new');
  link.append(storeIcon(store.id), storeName(store, count));
  card.append(flyerCover(flyers[0], facts), link);
  return card;
}

function storeName(store, ...under) {
  const text = el('span', 'flyer-store-text');
  text.append(el('span', 'flyer-store-name', store.label), ...under);
  return text;
}

function waitingCard({ store }) {
  const [card] = flyerSkeletons(1);
  const name = el('div', 'flyer-store');
  name.append(storeIcon(store.id), storeName(store));
  card.lastChild.replaceWith(name);
  return card;
}

function quietStores(quiet) {
  const box = el('section', 'flyers-quiet');
  box.appendChild(el('h2', null, t('flyers.quiet')));
  for (const { store, last } of quiet) {
    const row = el(last ? 'button' : 'div', 'flyers-quiet-row');
    const text = el('span', 'flyers-quiet-text');
    text.append(
      el('strong', null, store.label),
      el('span', null, last?.validTo ? t('flyers.lastEnded', { date: dayText(last.validTo) }) : t('brochures.noneHeld')),
    );
    row.append(storeIcon(store.id, true), text);
    if (last) {
      row.type = 'button';
      row.insertAdjacentHTML('beforeend', ICONS.forward);
      row.addEventListener('click', () => openFlyer(last));
    }
    box.appendChild(row);
  }
  return box;
}
