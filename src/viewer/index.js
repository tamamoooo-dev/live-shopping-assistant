// viewer/index.js — the Brochure Viewer shell: public API, chrome, data
// loading, and the wiring between the gesture-driven canvas (canvas.js), the
// product tap layer (hotspots.js), navigation (nav.js), the product sheet
// (sheet.js) and reading-position memory (state.js).
//
// Public API (unchanged from the old viewer, so no call site churns):
//   openBrochureViewer(b, storeName, opts)
//     opts.targetPageId     aggregator page id to open on (marketplace cards)
//     opts.targetPageIndex  source page index to open on (cart items)
//     opts.targetOfferId    offer to land on: page + fly-to + pulse + sheet
//     opts.card             false: land on the offer without opening its sheet
//   openFlyerOffer(offer, opts)   the offer's own flyer, opened at the offer
//   brochureDateLabel(b)
//
// Native-feel contract: the system BACK gesture closes the top layer (grid →
// sheet → viewer) instead of leaving the app — each layer is one history
// entry (layers.js). Reading position (page + zoom) persists per
// brochure for the session, so reopening lands where the user left.

import {
  loadBrochurePages,
  isPdfBrochure,
  pdfAssetUrl,
  loadHotspots,
  localLandingForOffer,
  storeLabel,
  cleanOfferName,
} from '../brochure.js';
import { smallPage, firstPage } from '../flyerShelf.js';
import { openLayer, leaveAll } from '../layers.js';
import { createPageCanvas } from './canvas.js';
import { fitSize, centered } from './transform.js';
import { sizeOf } from './measure.js';
import { createSpotLayer, spotForOffer } from './hotspots.js';
import { createNav } from './nav.js';
import { createSheet } from './sheet.js';
import { priceStatus } from './priceStatus.js';
import { createZoomMode, buildSequence, startIndexFor } from './zoomMode.js';
import { rememberPosition, recallPosition } from './state.js';
import { shareLink } from '../cartShare.js';
import { toast } from '../toast.js';
import { ICONS } from '../uiIcons.js';
import { t, tn, dayText } from '../i18n.js';

let viewerOpen = false;

// A human date label for a brochure: its validity window if known, else edition.
export function brochureDateLabel(b) {
  const from = dayText(b.validFrom);
  const to = dayText(b.validTo);
  if (from && to) return `${from} – ${to}`;
  return from || to || b.edition || '';
}

// Opens a flyer offer where it is printed. Only a verified page the app holds:
// D4D's sourceUrl is provenance for ingestion and checking tools, never a way in,
// and another flyer of the same store is never a stand-in (the old "page 1" bug).
// `ready` runs when the page is found, before the viewer opens; false from it
// calls the opening off (the shopper went back meanwhile).
// -> false when the app does not hold that page
export async function openFlyerOffer(offer, { ready = null, ...opts } = {}) {
  const landing = await localLandingForOffer(offer).catch(() => null);
  if (!landing) return false;
  if ((await ready?.()) === false) return true;
  openBrochureViewer(landing.brochure, storeLabel(offer.store), {
    ...opts,
    targetPageId: landing.targetPageId,
    targetPageIndex: landing.targetPageIndex,
    targetOfferId: landing.targetOfferId,
  });
  return true;
}

export function openBrochureViewer(b, storeName, opts = {}) {
  if (viewerOpen) return;
  viewerOpen = true;
  const restoreFocus = document.activeElement;
  const isPdf = isPdfBrochure(b);
  const targetPageId = opts.targetPageId != null ? String(opts.targetPageId) : null;
  const targetPageIndex = Number.isInteger(opts.targetPageIndex) ? opts.targetPageIndex : null;

  /* --- shell ----------------------------------------------------------------- */
  const overlay = document.createElement('div');
  overlay.className = 'vv-overlay';
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.setAttribute('aria-label', t('viewer.dialogLabel', { store: storeName }));
  overlay.innerHTML = `
    <header class="vv-head">
      <div class="vv-title">
        <span class="vv-name"><span class="vv-store"></span><span class="vv-what" dir="auto"></span></span>
        <span class="vv-date" dir="auto"></span>
      </div>
      <span class="vv-zoomctl">
        <button type="button" class="vv-zoom-out" aria-label="${t('viewer.zoomOut')}">−</button>
        <button type="button" class="vv-zoom-in" aria-label="${t('viewer.zoomIn')}">+</button>
      </span>
      <button type="button" class="vv-zoombtn" aria-pressed="false" disabled
              title="${t('viewer.zoomModeHint')}">
        <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5M8 11h6M11 8v6"/></svg>
        <span>${t('viewer.zoomMode')}</span>
      </button>
      <button type="button" class="vv-share" aria-label="${t('viewer.share')}" title="${t('viewer.share')}">${ICONS.share}</button>
      <button type="button" class="vv-close" aria-label="${t('viewer.close')}">
        <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>
      </button>
    </header>
    <div class="vv-stage" tabindex="0" aria-label="${t('viewer.stageLabel')}">
      <div class="vv-loading"><span class="spinner" aria-hidden="true"></span> ${t('viewer.loading')}</div>
    </div>
    <div class="vv-bottom"></div>`;
  const $$ = (sel) => overlay.querySelector(sel);
  $$('.vv-store').textContent = storeName;
  $$('.vv-what').textContent = b.title || '';
  $$('.vv-date').textContent = brochureDateLabel(b);
  const stage = $$('.vv-stage');
  const bottom = $$('.vv-bottom');
  const closeBtn = $$('.vv-close');
  const zoomIn = $$('.vv-zoom-in');
  const zoomOut = $$('.vv-zoom-out');
  const zoomBtn = $$('.vv-zoombtn');

  let canvas = null;
  let nav = null;
  let sheet = null;
  let zoom = null; // the Zoom reading layer, when on
  let zoomLayer = null;
  let hotspots = null; // { spotsByIndex, offers, note }
  let pageIndices = []; // per rendered page: its source index
  let pageSrcs = [];
  const spotLayers = new Map(); // rendered page i -> layer
  let hinted = false;
  const cleanups = [];

  const destroy = () => {
    viewerOpen = false;
    document.removeEventListener('keydown', onKey, true);
    for (const fn of cleanups) fn();
    if (zoom) {
      zoom.destroy();
      zoom = null;
    }
    if (canvas) {
      rememberPosition(b.id, { page: canvas.index(), zoom: Math.round(canvas.zoom() * 100) / 100 });
      canvas.destroy();
    }
    nav && nav.destroy();
    overlay.remove();
    if (restoreFocus && typeof restoreFocus.focus === 'function') restoreFocus.focus();
  };

  // Back and Escape close what is on top: the product card, Zoom, the viewer.
  const viewerLayer = openLayer(destroy, overlay);
  const closeAll = () => viewerLayer.leave();
  closeBtn.addEventListener('click', closeAll);

  // A link to the page on screen (flyerLink.js opens it).
  $$('.vv-share').addEventListener('click', async () => {
    const link = new URLSearchParams({ brochure: b.id });
    const page = canvas ? pageIndices[canvas.index()] : null;
    if (Number.isInteger(page)) link.set('page', page);
    const result = await shareLink({
      title: [storeName, b.title].filter(Boolean).join(' — '),
      url: `${window.location.origin}${window.location.pathname}#/brochures?${link}`,
    });
    if (result === 'copied') toast(t('viewer.linkCopied'));
    else if (result === 'failed') toast(t('viewer.linkFailed'));
  });

  /* --- keyboard ----------------------------------------------------------------- */
  function onKey(e) {
    if (!canvas || document.querySelector('dialog[open]')) return;
    // In Zoom the arrows step through PRODUCTS, not pages — that is the unit
    // the user is reading.
    if (e.key === 'ArrowLeft') (zoom ? zoom.prev() : canvas.goTo(canvas.index() - 1));
    else if (e.key === 'ArrowRight') (zoom ? zoom.next() : canvas.goTo(canvas.index() + 1));
    else if (e.key === '+' || e.key === '=') zoomIn.click();
    else if (e.key === '-' || e.key === '_') zoomOut.click();
  }
  document.addEventListener('keydown', onKey, true);
  document.body.appendChild(overlay);
  closeBtn.focus();

  /* --- PDF branch ------------------------------------------------------------- */
  if (isPdf) {
    const url = pdfAssetUrl(b);
    $$('.vv-zoomctl').hidden = true;
    zoomBtn.hidden = true; // a PDF has no page images and no hotspots to crop
    if (!url) {
      stage.innerHTML = `<div class="vv-msg">${t('viewer.loadFailed')}</div>`;
      return;
    }
    const frame = document.createElement('iframe');
    frame.className = 'vv-pdf';
    frame.title = t('viewer.pdfTitle', { store: storeName });
    frame.src = url;
    stage.replaceChildren(frame);
    const open = document.createElement('a');
    open.className = 'vv-open-pdf';
    open.href = url;
    open.target = '_blank';
    open.rel = 'noopener';
    open.textContent = t('viewer.openPdf');
    bottom.appendChild(open);
    return;
  }

  /* --- chrome auto-hide --------------------------------------------------------- */
  const setChrome = (visible) => overlay.classList.toggle('is-chrome-hidden', !visible);
  const chromeVisible = () => !overlay.classList.contains('is-chrome-hidden');

  /* --- spot layers ---------------------------------------------------------------- */
  const spotLabel = (offer) => {
    const label = cleanOfferName(offer.name) || cleanOfferName(offer.nameAr) || t('viewer.flyerProduct');
    // No price yet: just the product — no "price pending" wording.
    return priceStatus(offer) === 'priced'
      ? t('viewer.hotspotAria', { label, price: `${offer.price} ${offer.currency || 'SAR'}` })
      : label;
  };

  function attachSpots(i, contentEl) {
    if (!hotspots || spotLayers.has(i) || !canvas.fitOf(i)) return; // a page still on its way: when it is there
    const spots = hotspots.spotsByIndex.get(pageIndices[i]) || [];
    if (!spots.length) return;
    const layer = createSpotLayer(contentEl, spots, hotspots.offers, {
      labelOf: spotLabel,
      onActivate: (offer, spot) => openSheet({ offer, spot, pageSrc: pageSrcs[i] }),
    });
    spotLayers.set(i, layer);
    if (i === (canvas ? canvas.index() : 0) && !hinted) hintSpots(i);
  }

  function hintSpots(i) {
    const layer = spotLayers.get(i);
    if (!layer || hinted) return;
    hinted = true;
    layer.flash();
    const hint = document.createElement('div');
    hint.className = 'vv-hint';
    hint.dir = 'auto';
    const n = layer.spots.length;
    hint.textContent = tn('viewer.spotsHint', n);
    stage.appendChild(hint);
    setTimeout(() => hint.remove(), 3500);
  }

  function openSheet(entry, opts = {}) {
    if (!sheet) return;
    sheet.open(entry, { detent: opts.detent || 'half' });
    if (entry.offer && priceStatus(entry.offer) !== 'priced') recheckPrices();
  }

  // An unpriced product may have been priced since this copy of the flyer was
  // fetched (Vision prices a new flyer over its first minutes): ask the engine
  // again, take the newer offers, redraw the page's spots (discount marks) and
  // the open card. Geometry never changes, so only the offers are swapped.
  function recheckPrices() {
    loadHotspots(b, { fresh: true }).then((data) => {
      if (!viewerOpen || !data || !hotspots || data.offers === hotspots.offers) return;
      const changed = Object.keys(data.offers).filter((id) => {
        const was = hotspots.offers[id];
        return !was || was.price !== data.offers[id].price || was.priceStatus !== data.offers[id].priceStatus;
      });
      Object.assign(hotspots.offers, data.offers);
      if (!changed.length) return;
      for (const [i, layer] of [...spotLayers]) {
        const contentEl = canvas && canvas.contentEl(i);
        layer.destroy();
        spotLayers.delete(i);
        if (contentEl) attachSpots(i, contentEl);
      }
      for (const id of changed) sheet && sheet.refresh(hotspots.offers[id]);
    });
  }

  /* --- Zoom (the optional two-product reading layout) ------------------------------- */
  // Normal mode is untouched. Zoom is a LAYER on top of it: same brochure, same
  // order, same product sheet — only the presentation changes, and turning it
  // off returns to the page the reader is on.
  const spotsOfPage = (i) =>
    hotspots && pageIndices.length ? hotspots.spotsByIndex.get(pageIndices[i]) || [] : [];

  // Zoom can only show products it has geometry for, so a page with no
  // hotspots disables the button rather than opening an empty mode.
  function refreshZoomBtn() {
    if (!canvas || !hotspots) {
      zoomBtn.disabled = true;
      return;
    }
    const usable = spotsOfPage(canvas.index()).some((s) => hotspots.offers[s.offerId]);
    zoomBtn.disabled = !usable && !zoom;
  }

  // `targetSpot` (from a press-and-hold on a product) opens Zoom ON that
  // product instead of at the top of the page — the whole point of the hold:
  // when you already know what you want to read, you should not have to swipe
  // to it. The Zoom button passes nothing and still starts the page.
  function openZoom(targetSpot) {
    if (zoom || !canvas || !hotspots) return;
    const entries = buildSequence({
      pageIndices,
      pageSrcs,
      spotsByIndex: hotspots.spotsByIndex,
      offers: hotspots.offers,
    });
    const start = startIndexFor(entries, canvas.index(), targetSpot);
    if (start < 0) return;
    zoom = createZoomMode(overlay, {
      entries,
      startIndex: start,
      labelOf: spotLabel,
      prevLabel: t('viewer.zoomPrev'),
      nextLabel: t('viewer.zoomNext'),
      onOpenProduct: (entry) =>
        openSheet({ offer: entry.offer, spot: entry.spot, pageSrc: entry.src }),
      // Reading past the end of a page moves the viewer underneath too, so the
      // page indicator, the thumbnail strip and the remembered reading position
      // all stay truthful — and exiting Zoom lands on the page just read.
      onPageChange: (page) => canvas.goTo(page, { animate: false }),
      // Hold again to leave — through the back stack, so the history depth
      // keeps matching the layer count.
      //
      // Deferred out of the pointer event on purpose: the hold fires with the
      // finger still down, and tearing the touch target out of the DOM in the
      // middle of dispatching its own event leaves iOS Safari with nowhere to
      // deliver the rest of the gesture — the page then ignores touches until
      // something else jolts it. Let the event finish first.
      onExitRequest: () => {
        if (navigator.vibrate) navigator.vibrate(12);
        setTimeout(() => zoomLayer.leave(), 0);
      },
    });
    if (!zoom) return;
    overlay.classList.add('is-zoom');
    zoomBtn.setAttribute('aria-pressed', 'true');
    setChrome(true); // the way out must always be visible
    zoomLayer = openLayer(closeZoom, overlay);
  }

  // Clear the state BEFORE tearing the layer down: if destroy() ever throws,
  // the alternative is a dead but still-mounted layer sitting invisibly over
  // the flyer, which reads to the user as "the page stopped responding".
  function closeZoom() {
    const z = zoom;
    if (!z) return;
    zoom = null;
    overlay.classList.remove('is-zoom');
    zoomBtn.setAttribute('aria-pressed', 'false');
    try {
      z.destroy();
    } finally {
      refreshZoomBtn();
      stage.focus({ preventScroll: true });
    }
  }

  // Toggling OFF goes through the back stack so the history depth keeps
  // matching the layer count (the same contract the sheet and grid follow).
  zoomBtn.addEventListener('click', () => (zoom ? zoomLayer.leave() : openZoom()));

  /* --- until the page is there -------------------------------------------------------- */
  // The small copy the phone holds (the cover that was tapped, a page seen before)
  // stands where the page will be: soft for a moment, instead of an empty screen. It
  // lies in the page's own place, so a swipe takes it along.
  let standIn = null;
  let standInPage = 0;
  let pageSeen = false;
  let early = null;
  function placeStandIn() {
    const place = canvas ? canvas.slotEl(standInPage) : stage;
    if (!standIn) return;
    if (place) place.prepend(standIn);
    else standIn.remove(); // the flyer has fewer pages now
  }
  async function standInFor(page) {
    standInPage = page;
    const src = await smallPage(b, page, { heldOnly: true });
    if (!src) return;
    const img = new Image();
    img.className = 'vv-page is-ready';
    img.alt = '';
    img.src = src;
    await img.decode().catch(() => {});
    URL.revokeObjectURL(src);
    if (!viewerOpen || pageSeen || !img.naturalWidth) return;
    const { w, h } = sizeOf(stage);
    const fit = fitSize(img.naturalWidth, img.naturalHeight, w, h);
    const { tx, ty } = centered(fit.w, fit.h, w, h);
    standIn = document.createElement('div');
    standIn.className = 'vv-content vv-standin';
    Object.assign(standIn.style, { width: `${fit.w}px`, height: `${fit.h}px`, transform: `translate(${tx}px, ${ty}px)` });
    standIn.appendChild(img);
    stage.querySelector('.vv-loading')?.remove();
    placeStandIn();
  }
  function pageThere() {
    pageSeen = true;
    early = null;
    const was = standIn;
    standIn = null;
    if (was) setTimeout(() => was.remove(), 250); // the page fades in over it
  }
  if (targetPageId == null && targetPageIndex == null) {
    const page = recallPosition(b.id)?.page || 0;
    standInFor(page);
    if (!page && b.storageKey) { // on its way while the flyer's own list is read
      early = new Image();
      early.fetchPriority = 'high';
      early.src = firstPage(b);
    }
  }

  /* --- data ------------------------------------------------------------------------ */
  loadBrochurePages(b).then((data) => {
    if (!viewerOpen) return;
    if (!data || !data.pages.length) {
      pageSeen = true; // no cover over the message
      stage.innerHTML = `<div class="vv-msg">${t('viewer.loadFailed')}</div>`;
      return;
    }
    pageSrcs = data.pages;
    pageIndices = Array.isArray(data.indices) ? data.indices : data.pages.map((_, i) => i);

    // Opening page: explicit target (marketplace/cart deep-link) beats the
    // remembered reading position, which beats page 1.
    let startPage = 0;
    const remembered = recallPosition(b.id);
    if (remembered && remembered.page < data.pages.length) startPage = remembered.page;
    if (targetPageId && Array.isArray(data.pageIds)) {
      const found = data.pageIds.indexOf(targetPageId);
      if (found >= 0) startPage = found;
    }
    if (targetPageIndex != null) {
      const found = pageIndices.indexOf(targetPageIndex);
      if (found >= 0) startPage = found;
    }

    stage.querySelector('.vv-loading')?.remove();

    nav = createNav(overlay, data.pages.map((src) => ({ src })), {
      // The overview grid works in Zoom too: jumping lands on that page's
      // first product instead of leaving the reading layout.
      onJump: (i) => (zoom ? zoom.goToPage(i) : canvas && canvas.goTo(i)),
      smallPage: (i, options) => smallPage(b, i, options),
    });
    setTimeout(nav.begin, 3000); // at the latest
    bottom.append(nav.strip);
    overlay.insertBefore(nav.indicator, bottom);

    sheet = createSheet(overlay, {
      brochure: b,
      currentSourceIndex: () => pageIndices[canvas ? canvas.index() : 0],
      onClose: () => stage.focus({ preventScroll: true }),
      // Another store's product, met in the comparison: its flyer takes the
      // place of this one.
      openFlyer: (offer) => openFlyerOffer(offer, { ready: closeAll }),
      // "Full comparison in Search": close everything over the page, then hand
      // the query to the search page (app.js listens) — the entire
      // marketplace + summary machinery runs, nothing re-implemented here.
      openSearch: async (q) => {
        await leaveAll();
        window.dispatchEvent(new CustomEvent('supersearch:search-query', { detail: { query: q } }));
      },
    });

    // A ~44px finger-sized minimum hit box (Apple HIG tap target), expressed
    // in page fractions at the CURRENT zoom so small products stay tappable
    // without moving any hotspot coordinates.
    const MIN_TAP_PX = 44;
    const tapMin = (i) => {
      const fit = canvas && canvas.fitOf(i);
      if (!fit) return { w: 0, h: 0 };
      const z = canvas.zoom() || 1;
      return { w: MIN_TAP_PX / (fit.w * z), h: MIN_TAP_PX / (fit.h * z) };
    };

    canvas = createPageCanvas(stage, {
      pages: data.pages.map((src) => ({ src })),
      startPage,
      onPageChange: (i) => {
        nav.setPage(i);
        rememberPosition(b.id, { page: i, zoom: 1 });
        refreshZoomBtn();
        const layer = spotLayers.get(i);
        if (layer && !hinted && !zoom) hintSpots(i);
      },
      onMountPage: (i, contentEl) => {
        attachSpots(i, contentEl);
        if (i === standInPage) pageThere();
        // The strip's small pages come after the page being read and the one beside it.
        if (i !== canvas.index() || data.pages.length === 1) nav.begin();
      },
      // A page leaving the render window takes its spot layer with it, so the
      // next mount builds a live one instead of keeping a detached husk.
      onUnmountPage: (i) => {
        const layer = spotLayers.get(i);
        if (!layer) return;
        layer.destroy();
        spotLayers.delete(i);
      },
      onPress: (i, { fx, fy }) => {
        const layer = spotLayers.get(i);
        if (!layer) return;
        const m = tapMin(i);
        const s = layer.hit(fx, fy, m.w, m.h);
        if (s) layer.press(s);
      },
      onPressCancel: () => {
        const layer = spotLayers.get(canvas ? canvas.index() : 0);
        layer && layer.release();
      },
      // Press and hold a product: jump straight into Zoom reading AT it.
      // A hold on empty flyer space is ignored — there is nothing to read.
      onLongPress: (i, { fx, fy }) => {
        if (zoom || !hotspots) return;
        const layer = spotLayers.get(i);
        if (!layer) return;
        const m = tapMin(i);
        const s = layer.hit(fx, fy, m.w, m.h);
        if (!s || !hotspots.offers[s.offerId]) return;
        if (navigator.vibrate) navigator.vibrate(12); // Android confirms the hold
        setTimeout(() => openZoom(s), 0); // same reason as onExitRequest below
      },
      onTap: (i, { fx, fy }) => {
        const layer = spotLayers.get(i);
        const m = tapMin(i);
        const s = layer && layer.hit(fx, fy, m.w, m.h);
        if (s && hotspots) {
          const offer = hotspots.offers[s.offerId];
          if (offer) {
            openSheet({ offer, spot: s, pageSrc: pageSrcs[i] });
            return;
          }
        }
        setChrome(!chromeVisible()); // empty tap: immersive toggle
      },
      onZoomChange: (z) => {
        zoomOut.disabled = z <= 1.01;
        zoomIn.disabled = z >= 3.99;
      },
      // Pull-down-to-dismiss (Photos-style): the viewer follows the finger,
      // dims, and a committed pull (or flick) closes through the history
      // stack; a hesitant one springs back.
      onPullDown: (dy) => {
        overlay.style.transition = 'none';
        overlay.style.transform = `translateY(${dy * 0.55}px)`;
        overlay.style.opacity = String(Math.max(0.5, 1 - dy / 900));
      },
      onPullDownEnd: (dy, vy) => {
        overlay.style.transition = 'transform 0.22s ease, opacity 0.22s ease';
        if (dy > 150 || vy > 0.65) {
          overlay.style.transform = 'translateY(100%)';
          overlay.style.opacity = '0';
          setTimeout(closeAll, 180);
        } else {
          overlay.style.transform = '';
          overlay.style.opacity = '';
        }
      },
    });
    placeStandIn();
    nav.setPage(startPage);
    refreshZoomBtn(); // hotspots may have landed before the pages did

    zoomIn.addEventListener('click', () => canvas.zoomTo(canvas.zoom() + 0.75));
    zoomOut.addEventListener('click', () => canvas.zoomTo(canvas.zoom() - 0.75));

    // Deep-linked product (Phase 3 orchestration entry point): land, fly, pulse.
    if (opts.targetOfferId != null) landOnOffer(String(opts.targetOfferId));
  });

  loadHotspots(b).then((data) => {
    if (!viewerOpen || !data) return;
    hotspots = data;
    if (canvas) {
      for (const i of [canvas.index(), canvas.index() - 1, canvas.index() + 1]) {
        const contentEl = canvas.contentEl(i);
        if (contentEl) attachSpots(i, contentEl);
      }
    }
    refreshZoomBtn(); // Zoom only becomes available once geometry has arrived
    if (pendingOffer) landOnOffer(pendingOffer);
  });

  /* --- deep-linked product landing (the search hand-off) --------------------------- */
  // A search result taps straight through to ITS product: land on the page,
  // fly the view to the hotspot (biased above the incoming sheet), pulse it,
  // then open the product sheet at peek — the user never hunts the flyer.
  // Every step degrades gracefully: unknown offer -> stay on the page the
  // page-level deep-link chose; missing geometry -> no fly-to, no pulse.
  const SHEET_PEEK = 330; // keep in sync with sheet.js PEEK_PX
  let pendingOffer = null;
  function landOnOffer(offerId) {
    if (!canvas || !hotspots) {
      pendingOffer = offerId; // runs when the missing half arrives
      return;
    }
    pendingOffer = null;
    const found = spotForOffer(hotspots, offerId);
    if (!found) return;
    const rendered = pageIndices.indexOf(found.pageIndex);
    if (rendered < 0) return;
    canvas.goTo(rendered, { animate: false });
    nav.setPage(rendered);
    // The spot layer appears when the page image decodes — wait briefly for it
    // (bounded; the sequence still runs without the pulse if decoding stalls).
    let tries = 0;
    const tick = setInterval(() => {
      const layer = spotLayers.get(rendered);
      tries += 1;
      if (!viewerOpen) return clearInterval(tick);
      if (!layer && tries < 25) return;
      clearInterval(tick);
      // Between the bars, or above the card that is about to open.
      const covered = ['.vv-bottom', '.vv-indicator']
        .map((bar) => stage.getBoundingClientRect().bottom - ($$(bar)?.getBoundingClientRect().top ?? Infinity));
      canvas.centerOn(found.spot, {
        ms: 460,
        insetTop: $$('.vv-head').offsetHeight,
        insetBottom: opts.card === false ? Math.max(0, ...covered) + 8 : SHEET_PEEK,
      });
      layer && layer.pulse(found.spot.offerId);
      if (opts.card === false) return; // the shopper comes from the product's card
      const offer = hotspots.offers[found.spot.offerId];
      setTimeout(() => {
        if (!viewerOpen || !offer) return;
        openSheet({ offer, spot: found.spot, pageSrc: pageSrcs[rendered] }, { detent: 'peek' });
      }, 620);
    }, 90);
  }
}
