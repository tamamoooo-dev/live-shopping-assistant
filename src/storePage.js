// storePage.js — one store (#/brochures/store/<id>): its flyers, and its
// biggest discounts of the week, all or one department. The logos on top move
// between stores in place, so Back still leads to the list.

import { ENGINE_STORES, loadBrochures } from './brochure.js';
import { brochureDateLabel } from './viewer.js';
import { el } from './marketplace.js';
import { storeIcon } from './storeIdentity.js';
import { backButton, departmentRow, liveStores, myStores, savedView, viewToggle } from './browseTools.js';
import { storeShelves, flyerPages, countPages, newFlyers } from './flyerShelf.js';
import { flyerCover, flyerCard, flyerPeek, flyerSkeletons, flyerTitle, openFlyer, storeHref } from './flyerCards.js';
import { AHEAD, scopeSources, loader, freshPrices, toolsRow, toListTop } from './dealListing.js';
import { knownDeals } from './knownDeals.js';
import { createDealList } from './dealList.js';
import { createFeed, localToday } from './deals.js';
import { noteSpot } from './pageMemory.js';
import { t, tn } from './i18n.js';

let turn = null;

export function renderStorePage(host, store, back = null) {
  const mine = {};
  turn = mine;
  const page = { back, live: () => turn === mine && host.isConnected && !host.hidden };

  const head = el('div', 'browse-list-head store-head');
  const names = el('div', 'store-head-names');
  const count = el('p');
  names.append(el('h1', null, store.label), count);
  head.append(backButton('#/brochures'), storeIcon(store.id, true), names);
  if (store.search) {
    const search = el('a', 'bstore-search', t('brochures.searchStore'));
    search.href = '#/search';
    search.addEventListener('click', (e) => {
      e.preventDefault();
      window.dispatchEvent(new CustomEvent('supersearch:search-store', { detail: { store: store.search } }));
    });
    head.appendChild(search);
  }
  const flyers = el('div', 'store-flyers');
  flyers.append(...flyerSkeletons(1));
  host.replaceChildren(head, storeTabs(host, store), flyers);
  fillFlyers(store, flyers, count, page);
  storeDeals(host, store, page);
}

// Every store with a flyer, by its logo, the shopper's own first.
function storeTabs(host, active) {
  const row = el('nav', 'pick-row pick-stores store-tabs');
  row.setAttribute('aria-label', t('flyers.pickStore'));
  const draw = (live) => {
    const own = myStores();
    const list = ENGINE_STORES.filter((s) => live.includes(s.id) || s.id === active.id)
      .sort((a, b) => Number(own.includes(b.id)) - Number(own.includes(a.id)));
    row.replaceChildren(...list.map((s) => {
      const link = el('a', `pick-store${s.id === active.id ? ' is-active' : ''}`);
      link.href = storeHref(s.id);
      link.title = s.label;
      link.setAttribute('aria-label', s.label);
      if (s.id === active.id) link.setAttribute('aria-current', 'page');
      link.appendChild(storeIcon(s.id, true));
      link.addEventListener('click', (e) => {
        if (e.ctrlKey || e.metaKey || e.shiftKey) return;
        e.preventDefault();
        if (s.id === active.id) return;
        history.replaceState(history.state, '', link.href);
        noteSpot({ dept: '', shown: 0, all: false });
        window.scrollTo(0, 0);
        renderStorePage(host, s);
      });
      return link;
    }));
    const on = row.querySelector('.is-active');
    row.scrollLeft = on ? on.offsetLeft - (row.clientWidth - on.offsetWidth) / 2 : 0;
  };
  draw([]);
  liveStores().then((live) => { if (row.isConnected) draw(live); });
  return row;
}

/* --- the flyers: the main one in full, then the others ----------------------------------- */

const FIRST = 6; // flyers shown before "Show all": two rows on a phone, one on a wide screen

async function fillFlyers(store, box, count, page) {
  let byStore = await loadBrochures({ onFresh: (newer) => { byStore = newer; draw(); } });
  if (!page.live()) return;
  let all = Boolean(page.back?.all);
  const draw = () => {
    if (!page.live()) return;
    const { shelves, quiet } = storeShelves(byStore, [store], { pages: flyerPages() });
    const fresh = newFlyers(localToday());
    const pages = flyerPages();
    const facts = (b) => ({ pages: pages[b.id], isNew: fresh.has(b.id) });
    if (!shelves.length) {
      const last = quiet[0]?.last;
      count.textContent = t('flyers.quiet');
      box.replaceChildren(...(last ? [mainFlyer(last, { pages: pages[last.id], ended: true })]
        : [el('p', 'browse-empty', t(Object.keys(byStore).length ? 'brochures.noneHeld' : 'flyers.failed'))]));
      return;
    }
    const [{ flyers, sure }] = shelves;
    count.textContent = tn('flyers.count', flyers.length);
    if (!sure) return;
    const parts = [mainFlyer(flyers[0], facts(flyers[0]))];
    const others = flyers.slice(1);
    if (others.length <= FIRST + 1) all = true; // one more is no reason for a button
    if (others.length) {
      const grid = el('div', 'flyer-grid');
      grid.append(...(all ? others : others.slice(0, FIRST)).map((b) => flyerCard(b, facts(b))));
      parts.push(grid);
    }
    if (!all) {
      const more = el('button', 'browse-more', t('flyers.showAll', { count: flyers.length }));
      more.type = 'button';
      more.addEventListener('click', () => {
        all = true;
        noteSpot({ all: true });
        parts[1].append(...others.slice(FIRST).map((b) => flyerCard(b, facts(b))));
        more.remove();
      });
      parts.push(more);
    }
    box.replaceChildren(...parts);
  };
  draw();
  const listed = Object.values(byStore).flat();
  await countPages(listed.filter((b) => b.store === store.id), listed);
  draw();
}

function mainFlyer(flyer, facts) {
  const card = el('div', 'store-main');
  const text = el('div', 'store-main-text');
  const open = el('button', 'store-main-open', t('flyers.open'));
  open.type = 'button';
  open.addEventListener('click', () => openFlyer(flyer));
  text.append(
    el('strong', null, flyerTitle(flyer)),
    el('span', null, brochureDateLabel(flyer)),
    ...(facts.pages ? [el('span', null, tn('flyers.pages', facts.pages))] : []),
    open,
  );
  const cover = flyerCover(flyer, { ...facts, pages: 0 });
  if (cover.tagName === 'A') open.replaceWith(el('span', null, t('brochures.officialPage')));
  card.append(cover, text, flyerPeek(flyer));
  return card;
}

/* --- the store's biggest discounts --------------------------------------------------------- */

function storeDeals(host, store, page) {
  const state = { dept: page.back?.dept || '' };
  const title = el('h2', 'store-deals-title', t('flyers.deals', { store: store.label }));
  const slot = el('div', 'browse-slot');
  const list = createDealList(slot, {
    view: savedView(),
    empty: () => el('p', 'browse-empty', t('browse.empty')),
    onShown: (shown) => noteSpot({ shown }),
  });
  const tools = toolsRow(title, viewToggle({ onChange: (view) => list.setView(view) }));
  const depts = departmentRow({
    active: state.dept,
    onPick: (dept) => {
      state.dept = dept;
      noteSpot({ dept });
      reload();
      toListTop(tools);
    },
  });
  host.append(tools, depts, slot);

  let run = 0;
  function reload({ count = 0, quiet = false } = {}) {
    const mine = ++run;
    const here = () => mine === run && page.live();
    const scope = { dept: state.dept, stores: [store.id] };
    list.show(createFeed({
      load: loader(here, freshPrices(page, (keep) => {
        if (here()) reload({ count: keep ? Math.max(count, list.shown) : 0, quiet: true });
      })),
      sort: 'discount',
      ahead: AHEAD,
      sources: scopeSources(scope),
    }), { count, quiet, head: quiet ? [] : knownDeals(scope, { discountedOnly: !state.dept }) });
  }
  reload({ count: page.back?.shown || 0 });
}
