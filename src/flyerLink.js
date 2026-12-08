// flyerLink.js — a link to one offer in a flyer, opened where the offer is.
//
// The price alerts link a flyer offer as #/brochures?brochure=<id>&page=<n>&offer=<id>
// (the engine's flyerPageLink, and flyerWatchListing in priceAlerts.js). Nothing
// read those links: Open landed on the list of flyers, and the owner had to find
// the product again (2026-12-08). Now the in-app flyer viewer opens on that
// page, flies to the offer, pulses it and shows its card, as a tap on a flyer
// offer in Search does (marketplace.js openFlyerOffer).

import { brochureForOffer, localLandingForOffer, storeLabel } from './brochure.js';

const ROUTE = '#/brochures?';

// The link -> the offer for the viewer to land on, or null for any other link.
// The brochure id names the store and region: <store>:<region>:<edition>.
export function flyerLinkOffer(href) {
  const text = String(href || '');
  const at = text.indexOf(ROUTE);
  if (at < 0) return null;
  const q = new URLSearchParams(text.slice(at + ROUTE.length));
  const brochureId = (q.get('brochure') || '').trim();
  const [store, region] = brochureId.split(':');
  if (!store || !region) return null;
  const rawPage = q.get('page');
  const page = rawPage == null || rawPage.trim() === '' ? NaN : Number(rawPage);
  return {
    store,
    region,
    brochureId,
    pageIndex: Number.isInteger(page) && page >= 0 ? page : null,
    offerId: (q.get('offer') || '').trim() || null,
  };
}

// Opens the flyer on the offer. -> true, or false when the app no longer holds
// that flyer.
export async function openFlyerLink(href) {
  const offer = flyerLinkOffer(href);
  if (!offer) return false;
  let landing = await localLandingForOffer(offer).catch(() => null);
  if (!landing) {
    // A held flyer whose page list cannot confirm the page (a PDF flyer): its
    // page by number, as the cart opens one. Never another flyer.
    const brochure = await brochureForOffer(offer).catch(() => null);
    if (!brochure) return false;
    landing = { brochure, targetPageId: null, targetPageIndex: offer.pageIndex, targetOfferId: offer.offerId };
  }
  // Loaded here, not imported above: the viewer's product card imports the
  // price alerts, which import this module.
  const { openBrochureViewer } = await import('./viewer.js?v=20260924.2');
  openBrochureViewer(landing.brochure, storeLabel(landing.brochure.store || offer.store), {
    targetPageId: landing.targetPageId,
    targetPageIndex: landing.targetPageIndex,
    targetOfferId: landing.targetOfferId,
  });
  return true;
}
