// dealCard.js — the Browse deal card. The saving leads: a large percent on the
// picture, the price, what it cost before and the riyals saved, then a name
// with room to be read.
//
// It keeps everything the compact Search card says (percent, watch, add to
// cart, stores, days left, brand, size, per-item price) and opens the same way:
// a tap shows the product's card (productCard.js), the flyer is a button in it.
// A deal printed by several stores is one card with each store's logo; a logo
// opens that store's offer.
//
// One set of nodes serves both views — the list view is only styling
// (`.deals.is-list`), so switching never rebuilds a card.

import {
  el, daysTag, brandMark, storeMark, cardFoot, flyerSizeLabel, flyerCartEntry,
} from './marketplace.js';
import { openProductCard } from './productCard.js';
import { cleanOfferName, storeLabel } from './brochure.js';
import { discountNumber, discountState } from './discountStatus.js';
import { dealStores } from './deals.js';
import { addToCart, setQty, cartItems, cartQuantities, CART_EVENT } from './cart.js';
import { openFlyerWatch } from './priceAlerts.js';
import { toast } from './toast.js';
import { loadAhead } from './pictures.js';
import { ICONS } from './uiIcons.js';
import { t, getLang } from './i18n.js';

// Discounts this deep usually come with terms ("1 piece per customer"), which
// only the flyer shows.
const TERMS_FROM = 80;
const STORES_SHOWN = 3;

// 5799 -> "5,799" · 20.95 -> "20.95" · 10 -> "10"
// Written out: a page of cards asks for a hundred of these, and the browser's
// own number formats are slow to start.
export function riyals(value) {
  const n = Number(value);
  const [whole, halalas] = (Number.isInteger(n) ? String(n) : n.toFixed(2)).split('.');
  return whole.replace(/\B(?=(\d{3})+$)/g, ',') + (halalas ? `.${halalas}` : '');
}

export function offerName(offer) {
  const [first, second] = getLang() === 'ar' ? [offer.nameAr, offer.name] : [offer.name, offer.nameAr];
  return cleanOfferName(first) || cleanOfferName(second) || t('browse.flyerProduct');
}

/* --- the parts ------------------------------------------------------------- */

// `soon`: on the screen at once, so it is not even waited to see where it lands.
function picture(offer, name, soon) {
  const box = el('div', 'deal-pic');
  if (offer.imageUrl) {
    const img = new Image();
    if (soon) img.fetchPriority = 'high';
    else loadAhead(img);
    img.decoding = 'async';
    img.alt = name;
    img.addEventListener('load', () => img.classList.add('is-in'), { once: true });
    img.addEventListener('error', () => box.classList.add('no-img'), { once: true });
    img.src = offer.imageUrl;
    if (img.complete) img.classList.add('is-in');
    box.appendChild(img);
  } else {
    box.classList.add('no-img');
  }
  const percent = discountNumber(offer);
  if (percent) {
    const off = el('span', `deal-off is-${discountState(offer)}`, `-${percent}%`);
    off.setAttribute('role', 'img');
    off.setAttribute('aria-label', t('deal.off', { percent }));
    box.appendChild(off);
  }
  return box;
}

function pricing(deal) {
  const { lead: offer } = deal;
  const box = el('div', 'deal-pricing');
  if (offer.price == null) {
    box.appendChild(el('span', 'no-price', t('market.tapForPrice')));
    return box;
  }
  const now = el('div', 'deal-price');
  now.append(el('strong', null, riyals(offer.price)), el('span', 'deal-cur', t('deal.sar')));
  box.appendChild(now);
  if (deal.saving) {
    const was = el('div', 'deal-was');
    const old = el('s', null, riyals(offer.oldPrice));
    old.setAttribute('aria-label', t('deal.was', { price: riyals(offer.oldPrice) }));
    was.append(old, el('span', 'deal-save', t('deal.save', { amount: riyals(deal.saving) })));
    box.appendChild(was);
  }
  return box;
}

// What the price history adds, and a word on terms for the deepest cuts.
function notes(offer) {
  const badges = offer.badges || {};
  const lines = [];
  if (badges.lowestEver) lines.push(['good', t('browse.badge.lowestEver', { weeks: badges.lowestEver.weeks })]);
  else if (badges.rare) lines.push(['good', t('browse.badge.rare')]);
  if (badges.multibuy) lines.push(['good', t('browse.badge.multibuy')]);
  if ((discountNumber(offer) || 0) >= TERMS_FROM) lines.push(['warn', t('deal.terms')]);
  if (offer.quantityReviewRequired === true && offer.saleQuantity) lines.push(['warn', t('market.saleReview')]);
  if (!lines.length) return null;
  const row = el('div', 'deal-notes');
  for (const [kind, text] of lines.slice(0, 2)) row.appendChild(el('span', `deal-note is-${kind}`, text));
  return row;
}

function storesRow(deal) {
  const row = el('div', 'deal-stores');
  const stores = dealStores(deal);
  for (const { store, offer } of stores.slice(0, STORES_SHOWN)) {
    const label = storeLabel(store);
    const mark = storeMark(store, label);
    if (stores.length === 1) {
      row.appendChild(mark);
      break;
    }
    const btn = el('button', 'deal-store');
    btn.type = 'button';
    btn.title = t('deal.openAt', { store: label });
    btn.setAttribute('aria-label', btn.title);
    mark.removeAttribute('title');
    mark.setAttribute('aria-hidden', 'true');
    btn.appendChild(mark);
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      openProductCard(offer);
    });
    row.appendChild(btn);
  }
  if (stores.length > STORES_SHOWN) row.appendChild(el('span', 'deal-store-more', `+${stores.length - STORES_SHOWN}`));
  return row;
}

// The brand's logo opens the brand's page: the shortest way from "I like this"
// to everything the brand has on offer.
function brandLink(offer, name) {
  const ar = getLang() === 'ar';
  const label = (ar ? offer.brandNameAr || offer.brand?.ar : offer.brandNameEn || offer.brand?.en)
    || offer.brand?.en || offer.brand?.ar || '';
  const slug = offer.brand?.slug || offer.brandSlug || null;
  const mark = brandMark(slug, label, name);
  if (!mark || !slug) return mark;
  const link = el('a', 'deal-brand');
  link.href = `#/browse/brand/${slug}`;
  link.title = t('deal.brandPage', { brand: label || slug });
  link.setAttribute('aria-label', link.title);
  link.appendChild(mark);
  link.addEventListener('click', (e) => e.stopPropagation());
  return link;
}

/* --- add to cart, with the cart's own count -------------------------------- */

const heldCount = (ids, held) => ids.reduce((sum, id) => sum + (held.get(id) || 0), 0);

function paintAdd(btn, held) {
  const count = heldCount(btn.dataset.cartIds.split(' '), held);
  if (btn.dataset.count === String(count)) return;
  btn.dataset.count = String(count);
  btn.classList.toggle('is-held', count > 0);
  btn.innerHTML = count ? `<span class="deal-add-count">${count}</span>` : ICONS.plus;
  const name = btn.dataset.name;
  btn.title = count ? t('deal.inCart', { count }) : t('market.addCart');
  btn.setAttribute('aria-label', count ? t('deal.inCartAria', { name, count }) : t('market.addCartAria', { name }));
}

// Every card on screen follows the cart, whichever screen changed it.
if (typeof window !== 'undefined') {
  window.addEventListener(CART_EVENT, () => {
    const held = cartQuantities();
    for (const btn of document.querySelectorAll('.deal-add')) paintAdd(btn, held);
  });
}

function addButton(deal, name, held) {
  const offer = deal.lead;
  const btn = el('button', 'deal-add');
  btn.type = 'button';
  btn.dataset.cartIds = deal.offers.map((o) => o.id).join(' ');
  btn.dataset.name = name;
  paintAdd(btn, held);
  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    addToCart(flyerCartEntry(offer));
    btn.classList.remove('is-bump');
    void btn.offsetWidth; // restart the little bounce on a second tap
    btn.classList.add('is-bump');
    toast(t('deal.added', { name }), {
      action: t('deal.undo'),
      onAction: () => {
        const line = cartItems().find((it) => it.id === offer.id);
        if (line) setQty(offer.id, (line.qty || 1) - 1);
      },
    });
  });
  return btn;
}

/* --- the card --------------------------------------------------------------- */

export function dealCard(deal, held = cartQuantities(), soon = false) {
  const offer = deal.lead;
  const name = offerName(offer);
  // A div with button semantics, not a <button>: it holds buttons of its own.
  const card = el('div', 'deal');
  card.setAttribute('role', 'button');
  card.tabIndex = 0;
  card.title = t('market.flyerCardTitle', { name });
  card.appendChild(picture(offer, name, soon));

  const bell = el('button', 'deal-bell');
  bell.type = 'button';
  bell.innerHTML = ICONS.bell;
  bell.title = t('market.watchCross');
  bell.setAttribute('aria-label', t('market.watchAria', { name }));
  bell.addEventListener('click', (e) => {
    e.stopPropagation();
    openFlyerWatch(offer, name);
  });
  card.appendChild(bell);

  const main = el('div', 'deal-main');
  main.append(pricing(deal), addButton(deal, name, held));
  const nameEl = el('div', 'deal-name', name);
  nameEl.dir = 'auto';
  main.appendChild(nameEl);
  const other = cleanOfferName(getLang() === 'ar' ? offer.name : offer.nameAr);
  if (other && other !== name) {
    const alt = el('div', 'deal-alt', other); // shown by the list view
    alt.dir = 'auto';
    main.appendChild(alt);
  }
  const noteRow = notes(offer);
  if (noteRow) main.appendChild(noteRow);
  // No unit price here, on purpose: the Browse feed leaves out the text it is
  // read from, so it could disagree with Search. The per-item price is safe.
  const foot = cardFoot({
    size: flyerSizeLabel(offer), up: null, each: offer.eachPrice || null, sale: offer.saleQuantity || null, currency: offer.currency,
  });
  if (foot) main.appendChild(foot);
  const last = el('div', 'deal-foot');
  last.appendChild(storesRow(deal));
  const days = daysTag(offer.validTo);
  if (days) last.appendChild(days);
  const brand = brandLink(offer, name);
  if (brand) last.appendChild(brand);
  card.append(main, last);

  card.addEventListener('click', () => openProductCard(offer));
  card.addEventListener('keydown', (e) => {
    if (e.target !== card || (e.key !== 'Enter' && e.key !== ' ')) return;
    e.preventDefault();
    openProductCard(offer);
  });
  return card;
}

// The cards of one list, kept while it is drawn again: a deal that reads the same
// keeps its card, picture and all, so nothing blinks when newer prices arrive.
export function cardShelf() {
  let before = new Map();
  let now = new Map();
  return {
    // The list is about to be drawn again.
    anew() { before = now; now = new Map(); },
    card(deal, held, soon) {
      const key = JSON.stringify([deal.id, deal.offers]);
      const card = before.get(key) || dealCard(deal, held, soon);
      before.delete(key);
      now.set(key, card);
      return card;
    },
  };
}

export function dealSkeletons(count) {
  const frag = document.createDocumentFragment();
  for (let i = 0; i < count; i += 1) {
    const card = el('div', 'deal is-skeleton');
    card.setAttribute('aria-hidden', 'true');
    card.innerHTML = '<div class="deal-pic sk"></div><div class="deal-main"><span class="sk"></span><span class="sk"></span><span class="sk"></span></div>';
    frag.appendChild(card);
  }
  return frag;
}
