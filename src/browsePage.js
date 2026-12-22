// browsePage.js — Browse: "walk this week's market". Thin compositions over the
// engine's Browse API (brochure.js), the deal card (dealCard.js) and one
// running list (dealList.js):
//
//   #/browse                      → home: the biggest discounts, departments,
//                                   brands
//   #/browse/rail/drops[/<dept>]  → the biggest discounts, all or one department
//   #/browse/dept/<id>            → a department (aisle row + listing)
//   #/browse/aisle/<id>           → one aisle, on its department's page
//   #/browse/brands[/<order>[/<dept>]] → every brand (brandsPage.js)
//   #/browse/brand/<slug>[?q=…]   → a brand: identity, product families,
//                                   flyer offers, online stores
//
// Biggest discounts is the only rail (the owner removed the others).
// Filters work in place: the address follows (so a reload or a shared link
// opens the same list) without a history step per tap, and Back leaves the
// list instead of walking through every filter tried.
//
// Every engine read is best-effort: an unreachable engine shows a calm message
// with a way to try again. Flyer prices are machine-read, so every card opens
// the flyer it came from.

import { loadBrowseSummary, browseOffers } from './brochure.js';
import { createMemory, adaptiveSearch } from './core.js';
import { el, createMarketplace } from './marketplace.js';
import { ONLINE_STORES, BEST_EFFORT_ONLINE_STORES, rankOnlineResults } from './onlineStores.js';
import { createFeed, loadPool, rankDeals, spotlight, offerHas } from './deals.js';
import { dealCard, dealSkeletons, riyals } from './dealCard.js';
import { createDealList, poolSource } from './dealList.js';
import {
  DEPARTMENTS, DEPT_BY_ID, nodeName, backButton, choiceRow, departmentRow, storePicker, myStores, sortBar, viewToggle, savedView,
} from './browseTools.js';
import { homeBrands, renderBrandsIndex, BRAND_ORDERS } from './brandsPage.js';
import { brandIcon, brandStats, starButton } from './brandTiles.js';
import { noteBrandOpened } from './myBrands.js';
import { createFinder } from './finder.js';
import { ICONS } from './uiIcons.js';
import { noteSpot } from './pageMemory.js';
import { toast } from './toast.js';
import { t } from './i18n.js';

const RAIL = 'drops';
const STRIP = 12; // cards in the home strip
const onlineMemory = createMemory('app');

const root = () => document.getElementById('browse-root');

// --- routing ------------------------------------------------------------------
// app.js routes every #/browse* hash here; this parses the sub-path.
function parseHash() {
  const [path, search = ''] = (location.hash || '').replace(/^#\/browse\/?/, '').split('?');
  const [kind, id, extra] = path.split('/').filter(Boolean);
  if (kind === 'dept' && id) return { view: 'dept', dept: id, aisle: '' };
  if (kind === 'aisle' && id) return { view: 'dept', dept: '', aisle: id };
  // The old #/browse/brands/all links open A–Z, the original page.
  const dept = DEPT_BY_ID.has(extra) ? extra : '';
  if (kind === 'brands') return { view: 'brands', order: BRAND_ORDERS.includes(id) ? id : 'az', dept };
  if (kind === 'brand' && id) return { view: 'brand', brand: id, q: new URLSearchParams(search).get('q') || '' };
  if (kind === 'rail' && id === RAIL) return { view: 'deals', dept };
  return { view: 'home' };
}

let renderToken = null; // a newer render cancels an older one's async fills

// `back` is the remembered place when the shopper returns to this entry
// (pageMemory.js), or null on a new visit.
export function initBrowsePage(back = null) {
  const host = root();
  if (!host) return;
  const token = {};
  renderToken = token;
  const page = { token, back, live: () => renderToken === token };
  const route = parseHash();
  host.replaceChildren();
  if (route.view === 'deals') renderDeals(host, route, page);
  else if (route.view === 'brands') renderBrandsIndex(host, page, route, setAddress);
  else if (route.view === 'dept') renderDepartment(host, route, page);
  else if (route.view === 'brand') renderBrand(host, route, page);
  else renderHome(host, page);
}

// The address of the list on screen, without a history step.
function setAddress(hash) {
  if (location.hash !== hash) history.replaceState(history.state, '', hash);
}

/* --- shared bits -------------------------------------------------------------- */

// What a list reads from the engine: one list, or one per chosen store.
function scopeSources({ dept = '', aisle = '', brand = '', stores = [], order = 'discount' }) {
  const where = brand ? { brand, ...(aisle ? { aisle } : {}), sort: order }
    : aisle ? { aisle, sort: order }
      : dept ? { dept, sort: order }
        : { rail: RAIL };
  return stores.length ? stores.map((store) => ({ ...where, store })) : [where];
}

// The engine's pages, telling the page when a kept first page turned out old.
const loader = (onFresh = null) => (params) =>
  browseOffers(params, { onFresh: params.offset ? null : onFresh });

// Deals that take a moment to gather, as a list source. `start()` gives them,
// or null when nothing could be read (then "Try again" starts it once more).
function pooled(start) {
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
const AHEAD = 48; // offers left when the next page is asked for

// Nothing to show: with stores chosen, the way out is one tap.
function emptyList(picker) {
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
function freshPrices(page, redraw) {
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

function toolsRow(...nodes) {
  const row = el('div', 'deal-tools');
  row.append(...nodes);
  return row;
}

// After a filter changes deep in a list, start reading it from its top.
function toListTop(anchor) {
  const bar = document.querySelector('.topbar');
  const top = anchor.getBoundingClientRect().top + window.scrollY - (bar ? bar.offsetHeight : 0);
  if (window.scrollY > top) window.scrollTo(0, Math.max(0, top));
}

/* --- home ----------------------------------------------------------------------- */

function renderHome(host, page) {
  const hero = el('div', 'browse-hero');
  hero.appendChild(el('h1', null, t('browse.title')));
  const lead = el('p', 'browse-lead', t('browse.lead'));
  hero.appendChild(lead);
  // Everything below the find box steps aside while something is typed in it.
  const body = el('div');
  const finder = createFinder({
    hint: t('brands.find'),
    start: page.back?.q || '',
    onText: (text) => { body.hidden = Boolean(text); noteSpot({ q: text }); },
  });
  body.appendChild(dealSpot(page));
  host.append(hero, finder.box, finder.found, body);

  // Departments are drawn at once; their counts arrive with the summary.
  const depts = el('section', 'browse-depts');
  depts.appendChild(el('h2', null, t('browse.departments')));
  const grid = el('div', 'browse-dept-grid');
  const counts = new Map();
  for (const dept of DEPARTMENTS) {
    const tile = el('a', 'browse-dept-tile');
    tile.href = `#/browse/dept/${dept.id}`;
    tile.style.setProperty('--tint', dept.tint);
    const icon = el('span', 'browse-dept-icon', dept.icon);
    icon.setAttribute('aria-hidden', 'true');
    const name = el('span', 'browse-dept-name', nodeName(dept));
    name.dir = 'auto';
    const count = el('span', 'browse-dept-count');
    tile.append(icon, name, count);
    counts.set(dept.id, { tile, count });
    grid.appendChild(tile);
  }
  depts.appendChild(grid);
  const brands = el('div', 'browse-slot');
  body.append(depts, brands);

  const paint = (summary) => {
    if (summary.totals) {
      lead.textContent = t('browse.totals', {
        offers: summary.totals.offers.toLocaleString('en-US'), stores: summary.totals.stores,
      });
    }
    const live = new Map((summary.departments || []).map((d) => [d.id, d.offers]));
    for (const [id, { tile, count }] of counts) {
      tile.hidden = !live.get(id);
      count.textContent = live.get(id) ? live.get(id).toLocaleString('en-US') : '';
    }
    brands.replaceChildren(homeBrands(summary.brands || []));
  };
  loadBrowseSummary({ onFresh: (summary) => { if (page.live()) paint(summary); } }).then((summary) => {
    if (page.live() && summary) paint(summary);
  });
}

// The strip on the home page: the best deal of each department, or the
// biggest discounts of the one picked in the row above it.
function dealSpot(page) {
  const section = el('section', 'deal-spot');
  section.setAttribute('aria-label', t('browse.rail.drops'));
  const head = el('div', 'deal-spot-head');
  const titles = el('div', 'deal-spot-titles');
  titles.appendChild(el('h2', null, t('browse.rail.drops')));
  const sub = el('p', null, t('deal.heroIdle'));
  titles.appendChild(sub);
  const all = el('a', 'deal-spot-all', t('browse.seeAll'));
  head.append(titles, all);
  const strip = el('div', 'deal-strip');
  let dept = page.back?.dept || '';
  let turn = 0;

  async function fill({ quiet = false } = {}) {
    const mine = ++turn;
    const href = `#/browse/rail/${RAIL}${dept ? `/${dept}` : ''}`;
    all.href = href;
    if (!quiet) strip.replaceChildren(dealSkeletons(4));
    const stores = myStores();
    const feed = createFeed({
      load: loader(() => { if (page.live() && mine === turn && strip.scrollLeft < 40) fill({ quiet: true }); }),
      sources: scopeSources({ dept, stores }),
      discountedOnly: true,
    });
    const { deals, failed } = await feed.next(dept ? 24 : 100);
    if (!page.live() || mine !== turn) return;
    const picks = dept ? deals.slice(0, STRIP) : spotlight(deals, STRIP);
    if (!picks.length) {
      const note = el('div', 'browse-empty', t(failed ? 'browse.unavailable' : stores.length ? 'stores.none' : 'browse.empty'));
      if (failed) {
        const again = el('button', 'browse-more', t('deal.tryAgain'));
        again.type = 'button';
        again.addEventListener('click', () => fill());
        note.appendChild(again);
      }
      strip.replaceChildren(note);
      return;
    }
    sub.textContent = [
      t('deal.heroSub', { percent: Math.round(picks[0].percent) }),
      stores.length ? t(stores.length === 1 ? 'deal.atStores.one' : 'deal.atStores.other', { count: stores.length }) : '',
    ].filter(Boolean).join(' · ');
    const more = el('a', 'deal-strip-all');
    more.href = href;
    more.append(el('span', 'deal-strip-sign', '%'), el('span', null, t('deal.seeAll')));
    strip.replaceChildren(...picks.map((deal) => dealCard(deal)), more);
    if (!quiet) strip.scrollLeft = 0;
  }

  const row = departmentRow({
    active: dept,
    onPick: (id) => { dept = id; noteSpot({ dept }); fill(); },
  });
  section.append(head, row, strip);
  fill();
  return section;
}

/* --- the biggest discounts -------------------------------------------------------- */

function renderDeals(host, route, page) {
  const state = { dept: route.dept, sort: page.back?.sort || 'percent' };

  const hero = el('header', 'deal-hero');
  const titles = el('div', 'deal-hero-titles');
  titles.appendChild(el('h1', null, t('browse.rail.drops')));
  const sub = el('p', null, t('deal.heroIdle'));
  titles.appendChild(sub);
  hero.append(backButton(), titles);

  const depts = departmentRow({
    active: state.dept,
    onPick: (id) => {
      state.dept = id;
      setAddress(`#/browse/rail/${RAIL}${id ? `/${id}` : ''}`);
      reload();
      toListTop(depts);
    },
  });
  depts.classList.add('is-sticky');
  const picker = storePicker({ onChange: () => { reload(); toListTop(depts); } });
  const slot = el('div', 'browse-slot');
  const list = createDealList(slot, {
    view: savedView(),
    empty: emptyList(picker),
    onShown: (count) => noteSpot({ shown: count }),
    onFirst: (deals) => {
      const top = deals[0];
      if (!top) return;
      sub.textContent = state.sort === 'saving' ? t('deal.heroSaving', { amount: riyals(top.saving) })
        : state.sort === 'price' ? t('deal.heroPrice', { amount: riyals(top.lead.price) })
          : t('deal.heroSub', { percent: Math.round(top.percent) });
    },
  });
  const sort = sortBar({
    active: state.sort,
    options: ['percent', 'saving', 'price'].map((id) => ({ id, text: t(`sort.${id}`) })),
    onPick: (id) => { state.sort = id; noteSpot({ sort: id }); reload(); toListTop(depts); },
  });
  const note = el('p', 'deal-note-line', t('deal.source'));
  host.append(hero, depts, picker, toolsRow(sort, viewToggle({ onChange: (view) => list.setView(view) })), note, slot);

  let turn = 0;
  function reload({ count = 0, quiet = false } = {}) {
    const mine = ++turn;
    const here = () => mine === turn && page.live();
    const sources = scopeSources({ dept: state.dept, stores: myStores() });
    note.textContent = t('deal.source');
    if (state.sort === 'percent') {
      const load = loader(freshPrices(page, (keep) => {
        if (here()) reload({ count: keep ? Math.max(count, list.shown) : 0, quiet: true });
      }));
      list.show(createFeed({ load, sources, discountedOnly: true, ahead: AHEAD }), { count, quiet });
      return;
    }
    // The engine cannot sort these by riyals saved or by price: gather the
    // biggest discounts and sort them here. The first ones are shown at once.
    const ranked = (deals) => rankDeals(deals, state.sort);
    list.show(pooled(() => new Promise((answer) => {
      let early = false;
      loadPool({
        load: loader(),
        sources,
        onFirst: (deals) => {
          if (!here()) return;
          early = true;
          note.textContent = t('deal.looking');
          answer(ranked(deals));
        },
      }).then((got) => {
        if (!here()) return;
        note.textContent = got.whole ? t('deal.source') : t('deal.poolNote', { count: got.deals.length });
        if (!early) answer(got.failed && !got.deals.length ? null : ranked(got.deals));
        else settle(ranked(got.deals));
      });
    })), { count, quiet });
  }

  // The full order is in. With the first cards still in view it simply takes
  // over; further down the list carries on with the deals not shown yet, and
  // the shopper is told there are better ones above.
  function settle(deals) {
    const again = () => list.show(poolSource(deals), { count: list.shown, quiet: true });
    if (slot.getBoundingClientRect().top > -80) {
      again();
      return;
    }
    const seen = new Set(list.deals.flatMap((deal) => deal.offers.map((offer) => offer.id)));
    list.carryOn(poolSource(deals.filter((deal) => !deal.offers.some((offer) => seen.has(offer.id)))));
    toast(t('deal.moreFound'), { action: t('deal.show'), ms: 6000, onAction: () => { again(); toListTop(depts); } });
  }
  reload({ count: page.back?.shown || 0 });
}

/* --- listings: a department, a brand ------------------------------------------------- */

// The shared lower half: stores, order, grid or list, and the running list.
// `scope()` says what to read right now, `typed()` what the shopper searches
// for inside the list, and `nothing()` draws the answer when that finds nothing.
function listing(host, page, { scope, auto = true, onFamilies = null, typed = () => '', nothing = null }) {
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
    const read = loader(freshPrices(page, (keep) => {
      if (mine === turn) reload({ count: keep ? Math.max(count, list.shown) : 0, quiet: true });
    }));
    const load = async (params) => {
      const data = await read(params);
      if (data?.families && page.live()) onFamilies?.(data.families);
      return data;
    };
    const text = typed();
    list.show(createFeed({
      load,
      sort: state.order,
      ahead: text ? 0 : AHEAD,
      keep: text ? (offer) => offerHas(offer, text) : null,
      sources: scopeSources({ ...scope(), stores: myStores(), order: state.order }),
    }), { count, quiet });
  }
  return { reload, top };
}

function renderDepartment(host, route, page) {
  const state = { dept: route.dept, aisle: route.aisle };
  const head = el('div', 'browse-list-head');
  const icon = el('span', 'browse-head-icon');
  icon.setAttribute('aria-hidden', 'true');
  const h1 = el('h1');
  h1.dir = 'auto';
  head.append(backButton(), icon, h1);
  const aisles = el('div', 'browse-aisles');
  host.append(head, aisles);

  const paintHead = (dept) => {
    const known = DEPT_BY_ID.get(dept?.id || state.dept);
    icon.textContent = known?.icon || '';
    if (known) icon.style.setProperty('--tint', known.tint);
    h1.textContent = dept ? nodeName(dept) : known ? nodeName(known) : '';
  };
  paintHead(null);

  const body = listing(host, page, { scope: () => (state.aisle ? { aisle: state.aisle } : { dept: state.dept }) });
  body.reload({ count: page.back?.shown || 0 });

  loadBrowseSummary().then((summary) => {
    if (!page.live() || !summary) return;
    const dept = (summary.departments || []).find((d) =>
      d.id === state.dept || (state.aisle && d.aisles.some((a) => a.id === state.aisle)));
    if (!dept) return;
    state.dept = dept.id;
    paintHead(dept);
    if (dept.aisles.length < 2) return;
    aisles.classList.add('is-sticky');
    aisles.appendChild(choiceRow({
      label: t('browse.departments'),
      active: state.aisle,
      items: [
        { id: '', text: t('browse.allAisle') },
        ...dept.aisles.map((a) => ({ id: a.id, text: `${nodeName(a)} · ${a.offers}` })),
      ],
      onPick: (id) => {
        state.aisle = id;
        setAddress(id ? `#/browse/aisle/${id}` : `#/browse/dept/${dept.id}`);
        body.reload();
        toListTop(aisles);
      },
    }));
  });
}

// A brand page opens on the brand, not on a filter: its mark, both names and
// where it is on offer, then its product families, then the offers. Opened
// from the find box ("tuna" → Goody), it shows that product first.
function renderBrand(host, route, page) {
  const state = { aisle: page.back?.family || '', q: route.q };
  noteBrandOpened(route.brand);
  const hero = el('div', 'browse-brand-hero');
  const meta = el('div', 'browse-brand-meta');
  const h1 = el('h1', null, route.brand);
  h1.dir = 'auto';
  meta.appendChild(h1);
  hero.append(backButton(), brandIcon(route.brand, route.brand), meta, starButton(route.brand, route.brand));
  const families = el('div', 'browse-brand-families');
  const flyerHead = el('div', 'browse-section-head');
  flyerHead.appendChild(el('h2', null, t('browse.flyerOffers')));
  const inside = insideSearch(state.q, (text) => {
    state.q = text;
    setAddress(`#/browse/brand/${route.brand}${text ? `?q=${encodeURIComponent(text)}` : ''}`);
    body.reload({ quiet: true });
  });
  host.append(hero, families, flyerHead, inside.box);

  // The engine sends a brand's families with its first page; they describe the
  // whole brand, so they are drawn once and stay whatever is filtered.
  const drawFamilies = (list) => {
    if (families.childNodes.length || list.length < 2) return;
    families.append(el('h2', 'browse-family-label', t('browse.brandFamilies')), choiceRow({
      label: t('browse.brandFamilies'),
      active: state.aisle,
      items: [
        { id: '', text: t('browse.allAisle') },
        ...list.map((f) => ({ id: f.id, text: `${nodeName(f)} · ${f.offers}` })),
      ],
      onPick: (id) => { state.aisle = id; noteSpot({ family: id }); body.reload(); },
    }));
  };
  // "Show more" rather than endless loading: the online results sit below.
  const body = listing(host, page, {
    scope: () => ({ brand: route.brand, aisle: state.aisle }),
    auto: false,
    onFamilies: drawFamilies,
    typed: () => state.q,
    nothing: () => {
      const box = el('div', 'browse-empty');
      const words = el('p', null, t('brands.insideNone', { q: state.q }));
      words.dir = 'auto';
      const all = el('button', 'browse-more', t('brands.insideAll'));
      all.type = 'button';
      all.addEventListener('click', () => inside.clear());
      box.append(words, all);
      return box;
    },
  });
  body.reload({ count: page.back?.shown || 0 });

  loadBrowseSummary().then((summary) => {
    if (!page.live()) return;
    const brand = summary?.brands?.find((b) => b.slug === route.brand);
    if (brand) {
      const name = nodeName(brand);
      h1.textContent = name;
      const other = name === brand.en ? brand.ar : brand.en;
      const stats = el('p', 'browse-brand-stats');
      if (other && other !== name) {
        const second = el('bdi', null, other);
        stats.append(second, ' · ');
      }
      stats.append(brandStats(brand));
      meta.appendChild(stats);
      hero.querySelector('.star-btn').replaceWith(starButton(brand.slug, name));
      inside.hint(t('brands.inside', { name }));
    }
    // A brand with a handful of offers has nothing to search through.
    inside.box.hidden = !state.q && brand && brand.offers < 12;
    renderOnlineBrand(host, brand?.en || route.brand, page);
  });
}

// Search inside the list on screen, as it is typed.
function insideSearch(start, onText) {
  const box = el('div', 'find is-small');
  const lens = el('span', 'find-lens');
  lens.innerHTML = ICONS.search;
  const input = el('input', 'find-input');
  Object.assign(input, { type: 'search', enterKeyHint: 'search', autocomplete: 'off', spellcheck: false, dir: 'auto', value: start });
  input.setAttribute('autocapitalize', 'off');
  const clear = el('button', 'find-clear');
  clear.type = 'button';
  clear.innerHTML = ICONS.close;
  clear.title = t('brands.clear');
  clear.setAttribute('aria-label', clear.title);
  clear.hidden = !start;
  box.append(lens, input, clear);
  let last = start;
  let timer = 0;
  const say = () => {
    clearTimeout(timer);
    const text = input.value.trim();
    clear.hidden = !input.value;
    if (text === last) return;
    last = text;
    onText(text);
  };
  input.addEventListener('input', () => { clearTimeout(timer); clear.hidden = !input.value; timer = setTimeout(say, 220); });
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.isComposing) { say(); input.blur(); } });
  const empty = () => { input.value = ''; say(); };
  clear.addEventListener('click', () => { empty(); input.focus(); });
  const hint = (text) => { input.placeholder = text; input.setAttribute('aria-label', text); };
  hint(t('brands.insideIdle'));
  return { box, clear: empty, hint };
}

// A brand page is the only Browse view with a safe, canonical query. Search
// every online store with it and feed the SAME marketplace component as Live
// Search. Kept apart from the flyer list on purpose: online prices are live
// catalogue results, the list above is this week's flyers.
async function renderOnlineBrand(host, query, page) {
  const section = el('section', 'browse-online-section');
  section.appendChild(el('p', 'browse-online-lead', t('browse.onlineLead')));
  host.appendChild(section);

  const market = createMarketplace(section, ONLINE_STORES, query, {
    includeFlyers: false,
    title: t('browse.onlineOffers'),
  });

  await Promise.all(
    ONLINE_STORES.map(async (store) => {
      try {
        const { results } = await adaptiveSearch(store.provider, query, onlineMemory);
        if (!page.live()) return;
        const { primary, related, hidden } = rankOnlineResults(results, query);
        market.addOnline(store, primary, hidden, related);
      } catch (err) {
        if (!page.live()) return;
        market.failStore(store, BEST_EFFORT_ONLINE_STORES.has(store.id), Boolean(err && err.blocked));
        console.warn(`${store.label} Browse search failed:`, (err && err.details) || err);
      }
    }),
  );
  if (page.live()) market.finish();
}
