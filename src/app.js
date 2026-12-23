// app.js — the app shell: which page an address opens, the two navigation bars
// with their badges, and what starts once, at the beginning.
//
//   #/search      Live Search: every store and flyer in one list (searchPage.js)
//   #/browse      the market: departments, brands, discounts (browsePage.js)
//   #/brochures   every store's flyers, and the mini marts (brochures.js)
//   #/alerts      price alerts (priceAlerts.js)
//   #/cart        the shopping list (cartPage.js)
//
// The addresses are hashes, so they work on GitHub Pages, can be sent, and Back
// returns to the place the shopper left (pageMemory.js).

import { loadBrochures } from './brochure.js';
import { initSearchPage, openSearch, searchFor, searchInStore, focusSearch } from './searchPage.js';
import { initBrowsePage } from './browsePage.js';
import { initBrochuresPage } from './brochures.js';
import { refreshMinimartsBadge } from './minimartsSection.js';
import { initAlertsPage, refreshAlertsBadge } from './priceAlerts.js';
import { initCartPage } from './cartPage.js';
import { cartCount, CART_EVENT } from './cart.js';
import { t, applyI18n, initLangSwitch } from './i18n.js';
import { initProfile } from './profile.js';
import { arrive, settleAt, spotKey, samePlace } from './pageMemory.js';
import { initToTop } from './toTop.js';
import { startAppShell } from './appShell.js';
import { readBrowseAhead, readFlyersAhead } from './readAhead.js';
import { liftLook } from './firstLook.js';

/* --- the router ---------------------------------------------------------------------- */

const PAGES = ['search', 'browse', 'brochures', 'alerts', 'cart'];
const pages = PAGES.map((name) => [name, document.getElementById(`page-${name}`)]);
const pageOf = (hash) => PAGES.find((name) => hash.startsWith(`#/${name}`)) || 'search';

const left = new Map(); // page -> the address and place the shopper left it at
const leave = (hash) => left.set(pageOf(hash), { hash, spot: spotKey() });

let opened = false; // the first screen is up
function route() {
  const back = arrive();
  if (opened) liftLook();
  const name = pageOf(location.hash);
  for (const [id, page] of pages) page.hidden = id !== name;
  document.title = t(`title.${name}`);
  for (const link of document.querySelectorAll('[data-nav]')) {
    const active = link.dataset.nav === name;
    link.classList.toggle('is-active', active);
    if (active) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
  if (!back && opened) window.scrollTo(0, 0); // an app just opened is at its top
  opened = true;
  if (name === 'search') openSearch(back);
  if (name === 'browse') initBrowsePage(back); // re-renders per sub-route hash
  if (name === 'brochures') initBrochuresPage(back); // the list is built once and refreshed
  if (name === 'alerts') initAlertsPage(true); // fresh state on every visit
  if (name === 'cart') initCartPage(); // local data, re-rendered per visit
  if (back) settleAt(back.y);
}

window.addEventListener('hashchange', (e) => {
  leave(new URL(e.oldURL).hash);
  route();
});

// Opens an address at once, as a link to it would.
function go(hash, state = null) {
  leave(location.hash);
  history.pushState(state, '', hash);
  route();
}

/* --- the tabs --------------------------------------------------------------------------- */

// A tab opens where it was left. Tapped again it goes to its first screen, then
// to the top of it (on Search, into the box).
function openTab(name) {
  const root = `#/${name}`;
  if (pageOf(location.hash) !== name) {
    const was = left.get(name);
    const spot = was && samePlace(was.spot);
    go(was?.hash || root, spot ? { spot } : null);
  } else if (location.hash && location.hash !== root) go(root);
  else if (window.scrollY > 4) window.scrollTo({ top: 0, behavior: 'smooth' });
  else if (name === 'search') focusSearch();
}

for (const link of document.querySelectorAll('[data-nav]')) {
  link.addEventListener('click', (e) => {
    if (e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return; // a new tab or window
    e.preventDefault();
    openTab(link.dataset.nav);
  });
}

// "/" goes to the search box from anywhere, as on most shops.
window.addEventListener('keydown', (e) => {
  if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.target.closest?.('input, textarea, select, [contenteditable]') || document.querySelector('[role="dialog"], dialog[open]')) return;
  e.preventDefault();
  if (pageOf(location.hash) !== 'search') openTab('search');
  focusSearch();
});

/* --- the badges ---------------------------------------------------------------------------- */

// Kept live by the cart module's CustomEvent; painted once at boot so a
// returning user sees their saved cart count immediately.
function paintCartBadge(count) {
  for (const badge of document.querySelectorAll('[data-cart-badge]')) {
    badge.textContent = count > 99 ? '99+' : String(count);
    badge.hidden = count === 0;
  }
}
window.addEventListener(CART_EVENT, (e) => paintCartBadge(e.detail.count));

/* --- a search asked for by another screen ------------------------------------------------------ */

// A store's page: "Search this store".
window.addEventListener('supersearch:search-store', (e) => searchInStore(e.detail?.store));
// The flyer viewer's full comparison, a brand's "search everywhere".
window.addEventListener('supersearch:search-query', (e) => {
  if (e.detail?.query) searchFor(e.detail.query);
});

/* --- start --------------------------------------------------------------------------------------- */

initProfile(); // the local profile: created silently on first open, then reloaded
applyI18n(); // language metadata (lang; dir stays ltr in Phase 1) + static shell
initLangSwitch(); // the language chip beside the logo
paintCartBadge(cartCount());
const search = initSearchPage(go);
initToTop();
route();
if (pageOf(location.hash) === 'search') search.ready();
// What nobody waits for comes after the page's own lists and pictures, one thing
// after the other: the engine answers only a few questions at a time, and so
// does a phone.
const later = [
  loadBrochures, // a product's card finds its flyer in this list
  refreshAlertsBadge, // unseen price alerts -> badge on the Alerts tab
  refreshMinimartsBadge, // new mini mart offers -> badge on the Brochures tab
  readBrowseAhead, // so that Browse opens at once
  readFlyersAhead, // and the page of flyers with its covers
];
const runLater = () => {
  const job = later.shift();
  if (later.length) setTimeout(runLater, 400);
  job();
};
setTimeout(runLater, 2000);
// An iPhone shows that a button is pressed only on a page that listens for it.
document.addEventListener('touchstart', () => {}, { passive: true });
startAppShell(); // the app kept on this device, and moving to a newer one
window.lsaStarted = true; // the check in index.html: this copy of the app works
