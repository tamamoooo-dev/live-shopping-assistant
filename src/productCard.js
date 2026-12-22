// productCard.js — a flyer product's card, opened over Search and Browse: the
// very card the flyer viewer shows (viewer/sheet.js), without the flyer. Nothing
// of the flyer is loaded until its button is tapped, and closing the flyer comes
// back to the card.

import { createSheet } from './viewer/sheet.js';
import { openFlyerOffer } from './viewer.js';
import { leaveAll } from './layers.js';

let host = null;

export function openProductCard(offer) {
  if (host) return;
  const from = document.activeElement;
  const box = document.createElement('div');
  box.className = 'pc-host';
  document.body.appendChild(box);
  host = box;
  const sheet = createSheet(box, {
    stops: ['full'],
    openFlyer: (wanted) => openFlyerOffer(wanted, { card: false, ready: () => host === box }),
    // The whole comparison runs on the Search page (app.js listens).
    openSearch: async (query) => {
      await leaveAll();
      window.dispatchEvent(new CustomEvent('supersearch:search-query', { detail: { query } }));
    },
    onClose: () => {
      host = null;
      box.classList.add('is-closing');
      setTimeout(() => box.remove(), 220); // it slides out first
      from?.focus?.({ preventScroll: true });
    },
  });
  // A copy: what the card learns about the product stays in it. A Browse list
  // says nothing about the price per kg or litre; the card must not work one out
  // of its own reading of the size, so it is marked as not known yet.
  sheet.open({
    offer: { ...offer, unitPrice: offer.unitPrice ?? null, brandSlug: offer.brandSlug || offer.brand?.slug || null },
  }, { detent: 'full' });
}
