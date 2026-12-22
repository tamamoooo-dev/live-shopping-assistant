// cartPage.js — the #/cart page: the flyer products picked while browsing
// brochures, grouped by store (that's how you actually shop them), with
// quantity steppers, per-store subtotals and a grand total. Purely local
// (src/cart.js is localStorage) — renders instantly, works offline. A shared
// link (#/cart?l=…, cartLink.js) shows the sender's cart the same way.
//
// "View flyer" re-opens the in-app viewer ON THE PRODUCT'S OWN PAGE when the
// brochure is still held (brochureId + pageIndex snapshotted at add time);
// once an edition expires out of the engine the link simply hides.

import { cartItems, setQty, removeLines, putBack, togglePurchased, importItems, updateItem, CART_EVENT } from './cart.js';
import { ENGINE_STORES, loadBrochures, loadBrochurePages, loadHotspots, assetUrl, storeLabel, storeColor } from './brochure.js';
import { openBrochureViewer } from './viewer.js';
import { cropFromPage } from './viewer/sheet.js';
import { t, tn, getLang } from './i18n.js';
import { shareLink } from './cartShare.js';
import { cartLink, linkPayload, unpackList } from './cartLink.js';
import { mountQuickAdd } from './cartQuickAdd.js';
import { QUICK_ITEMS } from './quickAddCatalog.js';
import { iconHtml } from './quickIcons.js';
import { daysLeft, daysTag } from './marketplace.js';
import { storeIcon } from './storeIdentity.js';
import { storeHref } from './flyerCards.js';
import { toast } from './toast.js';
import { ICONS } from './uiIcons.js';
import { smallPicture } from './pictures.js';

const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) =>
    c === '&' ? '&amp;' : c === '<' ? '&lt;' : c === '>' ? '&gt;' : c === '"' ? '&quot;' : '&#39;',
  );
const fmt = (n) => (Number.isInteger(n) ? String(n) : Number(n).toFixed(2));
// An amount inside a sentence: kept in one piece among Arabic words.
const sar = (n) => `\u2066${fmt(n)} SAR\u2069`;

// A quick-add line (cartQuickAdd.js) has no store and no price.
const hasPrice = (it) => typeof it.price === 'number' && Number.isFinite(it.price);
const savedOn = (it) => (hasPrice(it) && it.oldPrice > it.price ? (it.oldPrice - it.price) * (it.qty || 1) : 0);
const hasEnded = (it) => (daysLeft(it.validTo) ?? 0) < 0;
const itemName = (it) =>
  (getLang() === 'ar' ? it.nameAr || it.name : it.name || it.nameAr) || t('cart.flyerProduct');

// An everyday item shows the catalog's current icon — so fruits added before
// each had its own (all 🍎) show theirs now.
const CATALOG = new Map(QUICK_ITEMS.map((it) => [`list:${it.id}`, it]));
const iconOf = (it) => CATALOG.get(it.id)?.icon || it.icon || '🛒';

let listRoot = null;
let sharedRoot = null;

export function initCartPage() {
  const root = document.getElementById('cart-root');
  if (!root) return;
  if (!listRoot) {
    // The Quick add panel is built once and never re-rendered, so typing and
    // an open category survive cart changes; only the list below redraws.
    root.removeAttribute('aria-live');
    root.replaceChildren();
    sharedRoot = document.createElement('div');
    sharedRoot.className = 'cart-shared-root';
    root.append(sharedRoot);
    mountQuickAdd(root);
    listRoot = document.createElement('div');
    listRoot.className = 'cart-list';
    listRoot.setAttribute('aria-live', 'polite');
    root.append(listRoot);
    // Re-render on any cart change while the page is visible (badge and page
    // share the one event; re-rendering a hidden page is harmless but skipped).
    window.addEventListener(CART_EVENT, () => {
      if (!document.getElementById('page-cart').hidden) render(listRoot);
    });
  }
  showShared(sharedRoot, linkPayload());
  render(listRoot);
}

// --- a shared cart, opened from a link (#/cart?l=…) -------------------------------
// The sender's cart page as they see it — same store groups, cards, pictures
// and totals — in place of the visitor's own cart until they add it or close
// it. Nothing is added without their tap.
let sharedRevision = 0;
async function showShared(box, packed) {
  const current = ++sharedRevision;
  const root = box.parentElement;
  if (!packed) {
    root.classList.remove('is-shared');
    return box.replaceChildren();
  }
  let items = null;
  try {
    items = await unpackList(packed);
  } catch {
    /* a cut or edited link: say so below */
  }
  if (current !== sharedRevision) return;
  const done = () => {
    root.classList.remove('is-shared');
    box.replaceChildren();
    // Back to the plain cart address, so a reload does not offer it again.
    history.replaceState(null, '', `${location.pathname}${location.search}#/cart`);
  };
  if (!items) {
    root.classList.remove('is-shared');
    box.innerHTML = `
      <section class="cart-shared is-bad" role="alert">
        <p>${esc(t('cart.shared.bad'))}</p>
        <div class="cart-shared-actions"><button type="button" class="cart-shared-close">${esc(t('cart.shared.close'))}</button></div>
      </section>`;
    box.querySelector('.cart-shared-close').addEventListener('click', done);
    return;
  }
  // A crop names a page on this app's own engine (cartLink.js checked the key).
  for (const it of items) {
    if (it.crop) it.crop = { src: assetUrl(it.crop.key), x: it.crop.x, y: it.crop.y, w: it.crop.w, h: it.crop.h };
  }
  const { sections, total } = listParts(items, { readOnly: true });
  box.innerHTML = `
    <section class="cart-shared-head" aria-labelledby="cart-shared-title">
      <h2 id="cart-shared-title" class="cart-shared-title">📩 ${esc(t('cart.shared.title'))}</h2>
      <p class="cart-shared-note">${esc(t('cart.shared.note'))}</p>
    </section>
    <div class="cart-toolbar">
      ${total}
      <span class="cart-toolbar-actions">
        <button type="button" class="cart-shared-add">${esc(t('cart.shared.addAll'))}</button>
        <button type="button" class="cart-shared-close">${esc(t('cart.shared.close'))}</button>
      </span>
    </div>
    ${sections}`;
  root.classList.add('is-shared');

  // Pictures cut from flyer pages: the same cut from the same page as on the
  // sender's phone.
  const pics = items.map((it) =>
    it.image || !it.crop
      ? null
      : cropFromPage(it.crop.src, it.crop, 220).then((url) => {
          if (!url) return;
          it.image = url;
          const row = [...box.querySelectorAll('.cart-item')].find((r) => r.dataset.id === it.id);
          if (row) row.querySelector('.cart-thumb').innerHTML = `<img src="${esc(url)}" alt="">`;
        }),
  );
  for (const row of box.querySelectorAll('.cart-item')) {
    const item = items.find((it) => it.id === row.dataset.id);
    const flyerBtn = row.querySelector('.cart-flyer');
    if (flyerBtn) flyerBtn.addEventListener('click', () => openFlyer(item, flyerBtn));
  }
  box.querySelector('.cart-shared-close').addEventListener('click', done);
  const addBtn = box.querySelector('.cart-shared-add');
  addBtn.addEventListener('click', async () => {
    addBtn.disabled = true;
    await Promise.all(pics); // each gives up after a few seconds
    importItems(items);
    done();
    box.innerHTML = `<p class="cart-shared-added" role="status">${esc(t('cart.shared.added'))}</p>`;
    setTimeout(() => {
      if (box.firstElementChild?.classList.contains('cart-shared-added')) box.replaceChildren();
    }, 2500);
  });
}

// Taken off the list, with a way back.
function remove(items, text, ms) {
  removeLines(items.map((it) => it.id));
  toast(text, { action: t('deal.undo'), onAction: () => putBack(items), ms });
}

function render(root) {
  const items = cartItems();
  // What the cart is for is said while it is empty.
  document.querySelector('#page-cart .page-head p').hidden = items.length > 0;
  if (!items.length) {
    root.innerHTML = `
      <div class="cart-empty">
        <div class="cart-empty-icon" aria-hidden="true">🛒</div>
        <h2>${esc(t('cart.empty'))}</h2>
        <p>${esc(t('cart.emptyHint'))}</p>
        <a class="cart-browse" href="#/brochures">${esc(t('cart.browse'))}</a>
      </div>`;
    return;
  }

  const { sections, total } = listParts(items);
  const bought = items.filter((it) => it.purchased);
  const ended = items.filter((it) => !it.purchased && hasEnded(it));
  root.innerHTML = `
    <div class="cart-toolbar is-sticky">
      ${total}
      <button type="button" class="cart-share" aria-label="${esc(t('cart.shareAria'))}">
        ${ICONS.share}
        <span class="cart-share-label">${esc(t('cart.share'))}</span>
      </button>
      ${bought.length ? `<span class="cart-progress" aria-hidden="true"><span style="width:${Math.round((bought.length / items.length) * 100)}%"></span></span>` : ''}
    </div>
    ${ended.length ? `
    <div class="cart-ended">
      <span>${esc(tn('cart.ended', ended.length))}</span>
      <button type="button" class="cart-ended-remove">${esc(tn('cart.removeEnded', ended.length))}</button>
    </div>` : ''}
    ${sections}
    <div class="cart-end">
      ${bought.length ? `<button type="button" class="cart-clear cart-clear-bought">${esc(tn('cart.removeBought', bought.length))}</button>` : ''}
      <button type="button" class="cart-clear cart-clear-all">${esc(t('cart.clear'))}</button>
    </div>
    ${items.some(hasPrice) ? `<p class="cart-note">${esc(t('cart.note'))}</p>` : ''}`;

  root.querySelector('.cart-clear-all').addEventListener('click', () => remove(items, t('cart.cleared'), 8000));
  root.querySelector('.cart-clear-bought')?.addEventListener('click', () => remove(bought, tn('cart.removedLines', bought.length), 6000));
  root.querySelector('.cart-ended-remove')?.addEventListener('click', () => remove(ended, tn('cart.removedLines', ended.length), 6000));
  // Packed now, so a tap goes straight to the share sheet (Safari wants the
  // share call close to the tap).
  const link = cartLink(items).catch(() => null);
  const shareBtn = root.querySelector('.cart-share');
  shareBtn.addEventListener('click', () => share(shareBtn, link));

  for (const row of root.querySelectorAll('.cart-item')) {
    const id = row.dataset.id;
    const item = items.find((it) => it.id === id);
    const takeOff = () => remove([item], t('cart.removed', { name: itemName(item) }));
    row.querySelector('.cart-minus').addEventListener('click', () => ((item.qty || 1) > 1 ? setQty(id, item.qty - 1) : takeOff()));
    row.querySelector('.cart-plus').addEventListener('click', () => setQty(id, (item.qty || 1) + 1));
    row.querySelector('.cart-remove').addEventListener('click', takeOff);
    row.querySelector('.cart-check').addEventListener('click', () => togglePurchased(id));
    row.querySelector('.cart-find')?.addEventListener('click', () => {
      window.dispatchEvent(new CustomEvent('supersearch:search-query', { detail: { query: itemName(item) } }));
    });
    const flyerBtn = row.querySelector('.cart-flyer');
    if (flyerBtn) flyerBtn.addEventListener('click', () => openFlyer(item, flyerBtn));
  }
  backfillCrops(items);
}

// The store groups and the total line — one layout for the visitor's own cart
// and for a shared one (readOnly: no ticking, steppers or remove).
function listParts(items, { readOnly = false } = {}) {
  // Group by store, keeping each group's items in recency order but sinking
  // purchased ones to the bottom (the live shopping list stays on top).
  // Quick-add lines (no store) form their own "My list" group.
  const groups = new Map();
  for (const it of items) {
    const key = it.store || '';
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(it);
  }

  // Totals count only what's still TO BUY — ticked items are already in the
  // trolley; the number you see is the number left to spend. Lines with no
  // price are counted, never guessed into the total.
  let grand = 0;
  let saved = 0;
  let boughtCount = 0;
  let openCount = 0;
  let pricedOpen = 0;
  let unpriced = 0;
  const sections = [];
  for (const [store, list] of groups) {
    list.sort((a, b) => (a.purchased ? 1 : 0) - (b.purchased ? 1 : 0));
    const open = list.filter((it) => !it.purchased);
    boughtCount += list.length - open.length;
    let subtotal = 0;
    let groupSaved = 0;
    let groupCount = 0;
    for (const it of open) {
      const qty = it.qty || 1;
      groupCount += qty;
      groupSaved += savedOn(it);
      if (hasPrice(it)) { subtotal += it.price * qty; pricedOpen += 1; }
      else unpriced += qty;
    }
    openCount += groupCount;
    grand += subtotal;
    saved += groupSaved;
    const count = groupCount ? esc(tn('cart.shareText.count', groupCount)) : esc(t('cart.allBought'));
    const head = store
      ? `${storeHead(store, list[0].storeName || storeLabel(store), count)}
          <span class="cart-store-sub">${fmt(subtotal)} SAR${groupSaved ? `<small>−${fmt(groupSaved)}</small>` : ''}</span>`
      : `<span class="cart-store-chip cart-list-chip">${esc(t('cart.myList'))}</span>
          <span class="cart-store-sub"><small class="is-count">${count}</small></span>`;
    sections.push(`
      <section class="cart-store">
        <header class="cart-store-head">
          ${head}
        </header>
        ${list.map((it) => itemRow(it, readOnly)).join('')}
      </section>`);
  }

  const facts = [
    saved ? `<span class="cart-saved">${esc(t('cart.youSave', { amount: sar(saved) }))}</span>` : '',
    pricedOpen && unpriced ? `<span>${esc(tn('cart.unpriced', unpriced))}</span>` : '',
    boughtCount ? `<span>${esc(tn('cart.inTrolley', boughtCount))}</span>` : '',
  ].filter(Boolean);
  const total = `
      <span class="cart-sum">
        <span class="cart-total">${pricedOpen
    ? `${esc(t('cart.toBuy'))} <strong>${sar(grand)}</strong>`
    : `<strong>${esc(tn('cart.shareText.count', openCount))}</strong>`}</span>
        ${facts.length ? `<span class="cart-facts">${facts.join('&nbsp;· ')}</span>` : ''}
      </span>`;
  return { sections: sections.join(''), total };
}

// A group's store: its logo and name lead to its flyers, a mini mart's to its
// offers. One without a logo keeps its coloured name.
const HAS_FLYERS = new Set(ENGINE_STORES.map((s) => s.id));
function storeHead(store, name, count) {
  const logo = storeIcon(store);
  const inside = logo.tagName === 'IMG'
    ? `${logo.outerHTML}<span class="cart-store-text"><strong>${esc(name)}</strong><small>${count}</small></span>`
    : `<span class="cart-store-chip" style="--chip:${storeColor(store)}">${esc(name)}</span><small>${count}</small>`;
  const shop = /^mm:(.+)/.exec(store)?.[1];
  const href = HAS_FLYERS.has(store) ? storeHref(store) : shop ? `#/brochures/minimarts/${encodeURIComponent(shop)}` : '';
  return href ? `<a class="cart-store-name" href="${esc(href)}">${inside}</a>` : `<span class="cart-store-name">${inside}</span>`;
}

function itemRow(it, readOnly = false) {
  const qty = it.qty || 1;
  const name = itemName(it);
  // How much it is and how long the price holds. A mini mart's name says its size.
  const facts = [it.size ? `<span dir="auto">${esc(it.size)}</span>` : '', daysTag(it.validTo)?.outerHTML || ''].filter(Boolean).join('');
  const price = hasPrice(it)
    ? `<strong>${fmt(it.price)} ${esc(it.currency || 'SAR')}</strong>
          ${it.oldPrice ? `<s>${fmt(it.oldPrice)}</s>` : ''}
          ${qty > 1 ? `<span class="cart-line">× ${qty} = ${fmt(it.price * qty)}</span>` : ''}`
    : `<span class="cart-noprice">${esc(t('cart.noPrice'))}</span>`;
  const tick =
    '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4.5 12.5l5 5L19.5 7"/></svg>';
  const check = readOnly
    ? `<span class="cart-check" aria-hidden="true">${tick}</span>`
    : `<button type="button" class="cart-check" role="checkbox" aria-checked="${!!it.purchased}"
        aria-label="${it.purchased ? 'Purchased — tap to un-tick' : 'Mark as purchased'}">${tick}</button>`;
  const qtyBox = readOnly
    ? `<div class="cart-qty is-static" aria-label="${esc(t('cart.quantity'))}"><span>× ${qty}</span></div>`
    : `<div class="cart-qty" aria-label="${esc(t('cart.quantity'))}">
        <button type="button" class="cart-minus" aria-label="${esc(t('cart.decrease'))}">−</button>
        <span>${qty}</span>
        <button type="button" class="cart-plus" aria-label="${esc(t('cart.increase'))}">+</button>
      </div>`;
  const picture = smallPicture(it.image);
  return `
    <article class="cart-item${it.purchased ? ' is-purchased' : ''}${hasEnded(it) ? ' is-ended' : ''}" data-id="${esc(it.id)}">
      ${check}
      <div class="cart-thumb">${
        it.image
          ? `<img src="${esc(picture)}"${picture === it.image ? '' : ` data-whole="${esc(it.image)}"`} alt="" loading="lazy" referrerpolicy="no-referrer">`
          : `<span aria-hidden="true">${iconHtml(iconOf(it))}</span>`
      }</div>
      <div class="cart-info">
        <p class="cart-name" dir="auto">${esc(name)}</p>
        <p class="cart-price">
          ${price}
        </p>
        ${facts ? `<p class="cart-what">${facts}</p>` : ''}
        <p class="cart-actions">
          ${readOnly || it.store || hasPrice(it) ? '' : `<button type="button" class="cart-find">${esc(t('cart.findOffers'))}</button>`}
          ${it.brochureId ? `<button type="button" class="cart-flyer">${esc(t('cart.viewFlyer'))}</button>` : ''}
          ${readOnly ? '' : `<button type="button" class="cart-remove">${esc(t('cart.remove'))}</button>`}
        </p>
      </div>
      ${qtyBox}
    </article>`;
}

// Share the cart as a link (cartLink.js) — the link alone: the phone's share
// sheet, else the link is copied, with a short "Link copied" on the button
// (the list root is aria-live, so it is announced).
async function share(btn, link) {
  btn.disabled = true;
  const url = await link;
  const result = url ? await shareLink({ title: t('cart.shareText.title'), url }) : 'failed';
  btn.disabled = false;
  if (result !== 'copied' && result !== 'failed') return;
  const label = btn.querySelector('.cart-share-label');
  label.textContent = t(result === 'copied' ? 'cart.copied' : 'cart.copyFailed');
  btn.classList.add(result === 'copied' ? 'is-copied' : 'is-failed');
  setTimeout(() => {
    if (!btn.isConnected) return;
    label.textContent = t('cart.share');
    btn.classList.remove('is-copied', 'is-failed');
  }, 1800);
}

// Older flyer items hold only their cut picture (a data: URL — far too big for
// a link). Find once where it sits on its flyer page, so a shared link can
// carry it; the item re-renders and the link is packed again.
const cropTried = new Set();
async function backfillCrops(items) {
  const todo = items.filter(
    (it) => it.brochureId && !it.crop && /^data:/.test(it.image || '') && !cropTried.has(it.id),
  );
  if (!todo.length) return;
  for (const it of todo) cropTried.add(it.id);
  try {
    const all = Object.values((await loadBrochures()) || {}).flat();
    for (const it of todo) {
      const b = all.find((x) => x && x.id === it.brochureId);
      if (!b) continue; // the edition has expired: no page to cut from
      const [hot, pages] = await Promise.all([loadHotspots(b), loadBrochurePages(b)]);
      if (!hot || !pages) continue;
      const isIt = (s) => String(s.offerId) === it.id || String(hot.offers[s.offerId]?.id) === it.id;
      let index = it.pageIndex;
      let spot = (hot.spotsByIndex.get(index) || []).find(isIt);
      if (!spot) {
        for (const [i, spots] of hot.spotsByIndex) {
          spot = spots.find(isIt);
          if (spot) { index = i; break; }
        }
      }
      const at = (pages.indices || []).indexOf(index);
      const src = at >= 0 ? pages.pages[at] : null;
      if (spot && src) updateItem(it.id, { crop: { src, x: spot.x, y: spot.y, w: spot.w, h: spot.h } });
    }
  } catch {
    /* no picture in the link for these; the rest still travels */
  }
}

// Re-open the held brochure on the item's page. Held-ness is checked at click
// time against the engine's current list (best-effort — an expired edition
// falls back to the item's flyer deep-link when it has one).
async function openFlyer(item, btn) {
  btn.disabled = true;
  try {
    const byStore = await loadBrochures();
    let found = null;
    for (const list of Object.values(byStore)) {
      found = (list || []).find((b) => b.id === item.brochureId);
      if (found) break;
    }
    if (found) {
      openBrochureViewer(found, storeLabel(found.store), { targetPageIndex: item.pageIndex });
    } else {
      btn.textContent = t('cart.flyerExpired');
    }
  } finally {
    btn.disabled = false;
  }
}
