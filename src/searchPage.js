// searchPage.js — Search:
//
//   #/search            → the home: lately searched, new flyers, the week's
//                         biggest discounts, the shopper's brands (searchHome.js)
//   #/search?q=<words>  → the results: live prices from the online stores and
//                         this week's flyer offers in one list
//
// The address carries the search, so Back returns to the one before it, a
// reload runs it again and it can be sent to someone. Results stay on the page
// while the shopper looks at another tab.
//
// One search model: the store chips are the scope; one store or all of them is
// the same flow, built on the shared Core (adaptiveSearch), the providers and
// the normalized result contract.

import { createMemory, adaptiveSearch } from './core.js';
import { storeIcon } from './storeIdentity.js';
import { initKnowledgeSearch } from './knowledgeUI.js';
import { rememberSearch } from './searchPreferences.js';
import { warmBrands, brandSuggestions, showBrandHint } from './brandHint.js';
import { searchOffers, storeLabel } from './brochure.js';
import { localToday } from './deals.js';
import { forgetSearches } from './engineRead.js';
import { startPage, keepBars, mendLook } from './firstLook.js';
import { flyerListing } from './compare.js';
import { createMarketplace } from './marketplace.js';
import { drawSearchHome, recentRow } from './searchHome.js';
import { t, tn } from './i18n.js';
import { BROCHURES_SOURCE_ID, splitSearchSources } from './searchSources.js';
import {
  ONLINE_STORES,
  ONLINE_STORE_BY_ID,
  BEST_EFFORT_ONLINE_STORES,
  rankOnlineResults,
} from './onlineStores.js';

const memory = createMemory('app');

// Online-store order comes from the shared catalogue; the flyer index is the
// one non-retailer source Search adds to its scope chips.
const BROCHURES_SOURCE = {
  id: BROCHURES_SOURCE_ID,
  kind: 'brochures',
  label: t('search.source.brochures'),
  color: '#8b5cf6',
};
// This week's flyers come first (the owner's order, 2026-11-16).
const SEARCH_SOURCES = [BROCHURES_SOURCE, ...ONLINE_STORES];
const SOURCE_BY_ID = Object.fromEntries(SEARCH_SOURCES.map((s) => [s.id, s]));

// How many flyer offers to pull from the engine per query. The engine holds
// 200+ genuinely-relevant offers for staple queries across 18 stores; 40 was
// starving the marketplace and the comparison of most of the flyer coverage.
// One request either way — the grid banding and "Show all" absorb the volume.
const OFFERS_FETCH_LIMIT = 120;

const $ = (id) => document.getElementById(id);
const form = $('search-form');
const input = $('search-input');
const button = $('search-button');
const status = $('status');
const results = $('results');
const page = $('page-search');
const home = $('home');
const chipsWrap = $('store-chips');
const chipAll = $('chip-all');

// A finger on glass: the keyboard would cover half the screen.
const byTouch = () => window.matchMedia('(pointer: coarse)').matches;

const FRESH = 60 * 60_000; // results older than an hour are asked again

let go = () => {}; // app.js: opens an address
let inFlight = null; // token so a newer search cancels an older one's rendering
let shown = ''; // the search whose results are on the page
let shownAt = 0;
let complete = false; // every store of it has answered
let asked = ''; // the last one made here, where the shopper's own stores count

/* --- the searches before this one ---------------------------------------------------- */

// The last few stay as they were left, with their order, filters and "Show all":
// Back shows them at once instead of asking every store again.
const KEPT = 3;
const left = new Map(); // search -> what was on the page

function setAside() {
  if (!shown || !complete) return;
  left.delete(shown);
  left.set(shown, {
    at: shownAt, said: status.textContent, hint: [...$('brand-hint').childNodes], page: [...results.childNodes],
  });
  if (left.size > KEPT) left.delete(left.keys().next().value);
}

function bringBack(q) {
  const was = left.get(q);
  if (!was || Date.now() - was.at >= FRESH) return false;
  setAside();
  left.delete(q);
  inFlight = null; // whatever still answers belongs to another search
  [shown, shownAt, complete] = [q, was.at, true];
  home.hidden = true;
  results.replaceChildren(...was.page);
  $('brand-hint').replaceChildren(...was.hint);
  status.textContent = was.said;
  setBusy(false);
  return true;
}

/* --- the screen for an address ------------------------------------------------------- */

const searchHref = (q) => `#/search?q=${encodeURIComponent(q)}`;
const queryIn = (hash) => (new URLSearchParams(hash.split('?')[1] || '').get('q') || '').trim();

// `back` is the remembered place when the shopper returns here (pageMemory.js).
export function openSearch(back) {
  const q = queryIn(location.hash);
  if (!q) {
    openHome();
    return;
  }
  document.title = t('title.results', { q });
  // Its results are still on the page, or were a moment ago.
  if (q === shown && Date.now() - shownAt < FRESH) return;
  if (back && bringBack(q)) {
    input.value = q;
    return;
  }
  // A link from another screen or another person looks in every store.
  if (q !== asked && !back) selectAllSources();
  input.value = q;
  runSearch(q);
}

function openHome() {
  if (shown) {
    setAside();
    inFlight = null;
    shown = '';
    results.replaceChildren();
    $('brand-hint').replaceChildren();
    status.textContent = '';
    input.value = '';
    setBusy(false);
  }
  home.hidden = false;
  const live = () => !home.hidden && !page.hidden;
  startPage('search', page, drawSearchHome(home, {
    recent: recentSearches(),
    onSearch: searchFor,
    onClear: () => {
      const before = memory.get('recent');
      memory.set('recent', '[]');
      forgetSearches();
      return () => memory.set('recent', before);
    },
    live: () => !home.hidden,
  }), live);
}

// Left with a search on the page: the look kept of the start page learns of it.
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) return;
  keepBars();
  const row = home.hidden && recentRow(recentSearches());
  if (row) mendLook('search', '.home-recent', row);
});

// A search made here: typed, or tapped in the lists of this page.
export function searchFor(text) {
  const q = (text || '').trim();
  if (!q) {
    input.focus();
    return;
  }
  asked = q;
  if (byTouch()) input.blur();
  // Asked again on its own page: the stores chosen may have changed.
  if (q === queryIn(location.hash)) runSearch(q);
  else go(searchHref(q));
}

export function focusSearch() {
  input.focus();
  input.select();
}

// "Search this store" on a store's page: that store alone, ready to type.
export function searchInStore(id) {
  if (ONLINE_STORE_BY_ID[id]) selectOnlyStore(id);
  go('#/search');
  window.scrollTo(0, 0);
  input.focus();
}

/* --- search-source chips (the single scope control) ------------------------------------ */

// Selection is remembered across visits — this is a daily-use tool.
const chipButtons = [];
function renderChips() {
  const saved = (memory.get('stores') || '').split(',').filter((id) => SOURCE_BY_ID[id]);
  // A newly-added store (one the user has never seen) defaults ON, so new
  // providers are discoverable without wiping the user's saved scope. Stores the
  // user has explicitly toggled off stay off. `known` records the stores the
  // user has seen; if that key predates this feature, we assume they already
  // knew about whatever they had saved.
  const knownRaw = memory.get('known-stores');
  const known = knownRaw != null ? new Set(knownRaw.split(',').filter(Boolean)) : new Set(saved);
  const newSources = SEARCH_SOURCES.map((s) => s.id).filter((id) => !known.has(id));
  const selected = saved.length
    ? new Set([...saved, ...newSources])
    : new Set(SEARCH_SOURCES.map((s) => s.id));
  memory.set('known-stores', SEARCH_SOURCES.map((s) => s.id).join(','));
  for (const s of SEARCH_SOURCES) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'chip';
    b.dataset.store = s.id;
    b.setAttribute('aria-pressed', String(selected.has(s.id)));
    // Logo only, like the results strip; the name is the tooltip + a11y name.
    b.setAttribute('aria-label', s.label);
    b.title = s.label;
    b.append(storeIcon(s.id));
    b.addEventListener('click', () => {
      b.setAttribute('aria-pressed', String(b.getAttribute('aria-pressed') !== 'true'));
      syncChips();
    });
    chipsWrap.appendChild(b);
    chipButtons.push(b);
  }
  chipAll.addEventListener('click', () => {
    const allOn = chipButtons.every((c) => c.getAttribute('aria-pressed') === 'true');
    for (const c of chipButtons) c.setAttribute('aria-pressed', String(!allOn));
    syncChips();
  });
  syncChips();
}

function syncChips() {
  const on = chipButtons.filter((c) => c.getAttribute('aria-pressed') === 'true');
  chipAll.setAttribute('aria-pressed', String(on.length === chipButtons.length));
  memory.set('stores', on.map((c) => c.dataset.store).join(','));
}

function selectedSources() {
  return chipButtons
    .filter((c) => c.getAttribute('aria-pressed') === 'true')
    .map((c) => SOURCE_BY_ID[c.dataset.store]);
}

function selectOnlyStore(storeId) {
  for (const c of chipButtons) c.setAttribute('aria-pressed', String(c.dataset.store === storeId));
  syncChips();
}

function selectAllSources() {
  for (const c of chipButtons) c.setAttribute('aria-pressed', 'true');
  syncChips();
}

/* --- recent searches -------------------------------------------------------------------- */

const RECENT_MAX = 12;
function recentSearches() {
  try {
    const list = JSON.parse(memory.get('recent') || '[]');
    return Array.isArray(list) ? list.filter((s) => typeof s === 'string') : [];
  } catch {
    return [];
  }
}
function saveRecent(q) {
  const list = [q, ...recentSearches().filter((s) => s.toLowerCase() !== q.toLowerCase())];
  memory.set('recent', JSON.stringify(list.slice(0, RECENT_MAX)));
}

/* --- the search (one flow for 1..N stores) ------------------------------------------------ */

function setBusy(busy) {
  button.disabled = busy;
  input.setAttribute('aria-busy', String(busy));
}

// Ranking, relevance, size parsing and equivalence live in match.js (the
// search-intelligence module) so the same logic drives both the marketplace
// grid and the shopping summary. Each store's results are ranked and the ones
// that don't match the query at all are DROPPED — honestly counted, never
// shown. (The old "fall back to everything when nothing matches" behaviour is
// gone on purpose: when Amazon fuzz-matches a query to 48 unrelated products,
// dumping them made Amazon look broken and fed garbage into the comparison.)
async function runSearch(q) {
  const selected = selectedSources();
  home.hidden = true;
  if (!selected.length) {
    shown = '';
    results.replaceChildren();
    status.textContent = t('search.needOneSource');
    return;
  }
  const { stores, brochures } = splitSearchSources(selected);

  if (q !== shown) setAside();
  left.delete(q);
  const token = {};
  inFlight = token;
  shown = q;
  shownAt = Date.now();
  complete = false;
  setBusy(true);
  status.textContent = tn('search.searching', selected.length);
  results.replaceChildren();
  showBrandHint($('brand-hint'), q, () => inFlight === token);
  rememberSearch(q);
  saveRecent(q);

  // ONE unified marketplace: every result is an offer — live online results
  // and this week's flyer offers in a single ranked grid, the source shown as
  // a lightweight badge. Per-store counts live in the one-line sources strip
  // above the grid (logo + number). The shopping summary that used to sit
  // above it is hidden; store flyers stay on the Brochures tab. The ranking
  // perspective (lowest price vs best value) is a remembered daily-use preference.
  // 'discount' was replaced by 'featured' (Search Intelligence milestone) —
  // a remembered Most-discounted preference migrates to the tab that took its
  // place, never silently back to the default.
  const savedRank = memory.get('rank') === 'discount' ? 'featured' : memory.get('rank');
  const market = createMarketplace(results, stores, q, {
    sort: ['value', 'featured'].includes(savedRank) ? savedRank : 'price',
    onSort: (mode) => memory.set('rank', mode),
    includeFlyers: brochures,
  });

  let online = 0;
  let fromFlyers = 0;
  let done = false;
  const tell = () => {
    const total = online + fromFlyers;
    status.textContent = tn('search.results', total, {
      total,
      sources: tn('search.sourcesInline', selected.length),
      q,
    });
  };

  // Physical-store flyer offers (the Brochure Engine's structured offers) join
  // the same grid as soon as the engine answers — including stores that have
  // no live search at all. flyerListing (compare.js) decides what qualifies.
  // A search made in the last day starts from the answer kept on the phone,
  // without what has ended since; the newer one follows.
  const takeFlyers = ({ offers }) => {
    if (inFlight !== token) return;
    const today = localToday();
    fromFlyers = market.setFlyers(offers
      .filter((o) => !(o.validTo && o.validTo < today))
      .map((o) => flyerListing(o, q, storeLabel))
      .filter(Boolean));
    if (done) tell();
  };
  const brochureSearch = brochures && searchOffers(q, OFFERS_FETCH_LIMIT, { onFresh: takeFlyers })
    .then((data) => {
      if (data) takeFlyers(data);
      else if (inFlight === token) market.flyersUnavailable();
    })
    .catch(() => {
      if (inFlight === token) market.flyersUnavailable();
    });

  await Promise.all(
    stores.map(async (s) => {
      try {
        const { results: found } = await adaptiveSearch(s.provider, q, memory);
        if (inFlight !== token) return;
        // Smart ranking + irrelevance filtering per store; only genuinely
        // matching results enter the marketplace.
        const { primary, related, hidden } = rankOnlineResults(found, q);
        online += primary.length;
        market.addOnline(s, primary, hidden, related);
      } catch (err) {
        if (inFlight !== token) return;
        market.failStore(s, BEST_EFFORT_ONLINE_STORES.has(s.id), Boolean(err && err.blocked));
        console.warn(`${s.label} search failed:`, (err && err.details) || err);
      }
    }),
  );
  await brochureSearch;
  if (inFlight !== token) return;
  done = true;
  complete = true;
  setBusy(false);
  market.finish();
  tell();
}

/* --- start ---------------------------------------------------------------------------------- */

//   open(hash)   opens an address of the app at once (app.js)
export function initSearchPage(open) {
  go = open;
  initKnowledgeSearch(input, form, undefined, brandSuggestions);
  input.addEventListener('focus', warmBrands, { once: true });
  renderChips();
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    searchFor(input.value);
  });
  // The owner saved, changed or removed their browser's code: the search on
  // screen is run again, so the store it unlocks answers at once.
  window.addEventListener('lsa:relay-changed', () => {
    left.clear();
    if (shown) runSearch(shown);
  });
  // With a keyboard at hand the box is ready to type in.
  return { ready: () => { if (!shown && !byTouch()) input.focus({ preventScroll: true }); } };
}
