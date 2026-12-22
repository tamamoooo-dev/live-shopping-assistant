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
//   brochureDateLabel(b)
//
// Native-feel contract: the system BACK gesture closes the top layer (grid →
// sheet → viewer) instead of leaving the app — each layer is one history
// entry (layerHistory below). Reading position (page + zoom) persists per
// brochure for the session, so reopening lands where the user left.

import {
  loadBrochurePages,
  isPdfBrochure,
  pdfAssetUrl,
  loadHotspots,
  cleanOfferName,
} from '../brochure.js';
import { createPageCanvas } from './canvas.js';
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

// --- system-back integration -----------------------------------------------------
// One history entry per open layer. UI closes go THROUGH history.back() so the
// entry count always matches the layer count; popstate closes the top layer.
function createLayerHistory(onEmpty) {
  const layers = []; // close functions, bottom -> top
  let closingAll = false;
  const onPop = () => {
    const top = layers.pop();
    if (top) top();
    if (!layers.length) {
      window.removeEventListener('popstate', onPop);
      if (!closingAll) onEmpty && onEmpty();
    }
  };
  return {
    push(close) {
      if (!layers.length) window.addEventListener('popstate', onPop);
      layers.push(close);
      history.pushState({ vv: layers.length }, '');
    },
    // Close the top layer via the back stack (keeps history balanced).
    back() {
      if (layers.length) history.back();
    },
    // Close everything (the ✕ button): unwind every entry in one go. Going back
    // takes a moment; whoever moves on to another screen waits for the answer,
    // or the step back would undo that move.
    closeAll() {
      if (!layers.length) return Promise.resolve();
      closingAll = true;
      window.removeEventListener('popstate', onPop);
      const depth = layers.length;
      while (layers.length) layers.pop()();
      const back = new Promise((done) => {
        window.addEventListener('popstate', done, { once: true });
        setTimeout(done, 700);
      });
      history.go(-depth);
      return back;
    },
    depth: () => layers.length,
  };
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
  let hotspots = null; // { spotsByIndex, offers, note }
  let pageIndices = []; // per rendered page: its source index
  let pageSrcs = [];
  const spotLayers = new Map(); // rendered page i -> layer
  let hinted = false;
  const cleanups = [];

  const hist = createLayerHistory();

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
    document.body.style.overflow = '';
    overlay.remove();
    if (restoreFocus && typeof restoreFocus.focus === 'function') restoreFocus.focus();
  };

  hist.push(destroy); // the viewer itself is the bottom history layer
  closeBtn.addEventListener('click', () => hist.closeAll());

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
  function trapTab(e) {
    const focusables = [...overlay.querySelectorAll('button, a[href], [tabindex="0"]')].filter(
      (el) => !el.disabled && !el.hidden && el.offsetParent !== null,
    );
    if (!focusables.length) return;
    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  }
  function onKey(e) {
    if (e.key === 'Escape') {
      // A native <dialog> (e.g. the watch-price dialog) owns Escape — it
      // closes itself; peeling a viewer layer too would double-close.
      if (document.querySelector('dialog[open]')) return;
      hist.back(); // peel the top layer, like system back
    }
    else if (e.key === 'Tab') trapTab(e);
    else if (!canvas) return;
    // In Zoom the arrows step through PRODUCTS, not pages — that is the unit
    // the user is reading.
    else if (e.key === 'ArrowLeft') (zoom ? zoom.prev() : canvas.goTo(canvas.index() - 1));
    else if (e.key === 'ArrowRight') (zoom ? zoom.next() : canvas.goTo(canvas.index() + 1));
    else if (e.key === '+' || e.key === '=') zoomIn.click();
    else if (e.key === '-' || e.key === '_') zoomOut.click();
  }
  document.body.style.overflow = 'hidden';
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
    if (!hotspots || spotLayers.has(i)) return;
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
    const n = layer.spots.length;
    hint.textContent = tn('viewer.spotsHint', n);
    stage.appendChild(hint);
    setTimeout(() => hint.remove(), 3500);
  }

  function openSheet(entry, opts = {}) {
    if (!sheet) return;
    const wasOpen = sheet.isOpen();
    sheet.open(entry, { detent: opts.detent || 'half' });
    if (!wasOpen) hist.push(() => sheet.close());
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
        setTimeout(() => hist.back(), 0);
      },
    });
    if (!zoom) return;
    overlay.classList.add('is-zoom');
    zoomBtn.setAttribute('aria-pressed', 'true');
    setChrome(true); // the way out must always be visible
    hist.push(closeZoom);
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
  zoomBtn.addEventListener('click', () => (zoom ? hist.back() : openZoom()));

  /* --- data ------------------------------------------------------------------------ */
  loadBrochurePages(b).then((data) => {
    if (!viewerOpen) return;
    if (!data || !data.pages.length) {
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

    nav = createNav(bottom, data.pages.map((src) => ({ src })), {
      // The overview grid works in Zoom too: jumping lands on that page's
      // first product instead of leaving the reading layout.
      onJump: (i) => (zoom ? zoom.goToPage(i) : canvas && canvas.goTo(i)),
    });
    bottom.append(nav.strip);
    overlay.insertBefore(nav.indicator, bottom);

    // The sheet controller (its own history layer via onOpen/onClose).
    let sheetLayerLive = false;
    sheet = createSheet(overlay, {
      brochure: b,
      currentSourceIndex: () => pageIndices[canvas ? canvas.index() : 0],
      onOpen: () => {
        sheetLayerLive = true;
      },
      onClose: () => {
        if (sheetLayerLive) {
          sheetLayerLive = false;
          stage.focus({ preventScroll: true });
        }
      },
      // "Full comparison in Search": close the whole viewer stack, then hand
      // the query to the search page (app.js listens) — the entire
      // marketplace + summary machinery runs, nothing re-implemented here.
      openSearch: async (q) => {
        await hist.closeAll();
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
      onMountPage: (i, contentEl) => attachSpots(i, contentEl),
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
          setTimeout(() => hist.closeAll(), 180);
        } else {
          overlay.style.transform = '';
          overlay.style.opacity = '';
        }
      },
    });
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
      canvas.centerOn(found.spot, { ms: 460, insetBottom: SHEET_PEEK });
      layer && layer.pulse(found.spot.offerId);
      const offer = hotspots.offers[found.spot.offerId];
      setTimeout(() => {
        if (!viewerOpen || !offer) return;
        openSheet({ offer, spot: found.spot, pageSrc: pageSrcs[rendered] }, { detent: 'peek' });
      }, 620);
    }, 90);
  }
}
