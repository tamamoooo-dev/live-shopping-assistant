import { saleCompact, sizeOptionsPresentation } from '../salePresentation.js';
// viewer/sheet.js — the product card. In the flyer viewer it opens on a hotspot
// tap at HALF height, drags between three detents (peek / half / full) with
// velocity snapping, hands scrolling to the body at full height, and dismisses
// on a downward fling — the native bottom-sheet contract. Over Search and Browse
// (productCard.js) it opens whole, and the flyer is a button in it.
//
// Content (all from existing systems — the sheet is presentation only):
//   hero crop (self-hosted, cropFromPage) · bilingual name · price/was/−%
//   package size + per-unit price (match.js) · validity · intelligence lines +
//   price-history block (insights.js over /prices) · Add to Cart · Watch
//   (priceAlerts dialog → engine price alerts) · similar-offers strip (/offers).
//   "Available elsewhere" comparison lands in Phase 4 via renderCompare.

import { searchOffers, storeLabel, storeColor, cleanOfferName, pricesForQuery, valueLinesForQuery } from '../brochure.js';
import { addToCart, inCart } from '../cart.js';
import { openFlyerWatch } from '../priceAlerts.js';
import { productFamily, productType } from '../match.js';
import { buildInsights, historyQuery, offerSize, fmtMoney } from './insights.js';
import { structureOfferName } from './productName.js';
import { priceStatus } from './priceStatus.js';
import { t, tn, getLang, dayText } from '../i18n.js';
import { discountMarkHtml } from '../discountStatus.js';
import { sameProductRows, valueOf, lineQuery } from './sameProduct.js';
import { valueHistory } from './valueHistory.js';
import { toast } from '../toast.js';
import { openLayer } from '../layers.js';

/* --- self-hosted product crop --------------------------------------------------- */
// Hero + cart thumbnails are cropped FROM THE STORED PAGE IMAGE (engine /asset,
// CORS-open) using the tapped hotspot's bbox — exactly what the stored flyer
// shows, independent of the aggregator's CDN. Resolves a data-URL or null.
export function cropFromPage(pageSrc, spot, maxPx) {
  return new Promise((resolve) => {
    if (!pageSrc || !spot || !spot.w || !spot.h) return resolve(null);
    let settled = false;
    const done = (v) => {
      if (!settled) {
        settled = true;
        clearTimeout(timer);
        resolve(v);
      }
    };
    const timer = setTimeout(() => done(null), 2500);
    const src = new Image();
    src.crossOrigin = 'anonymous';
    src.onerror = () => done(null);
    src.onload = () => {
      try {
        const W = src.naturalWidth;
        const H = src.naturalHeight;
        const pad = 0.02;
        const x0 = Math.max(0, spot.x - pad);
        const y0 = Math.max(0, spot.y - pad);
        const w = Math.min(1 - x0, spot.w + 2 * pad) * W;
        const h = Math.min(1 - y0, spot.h + 2 * pad) * H;
        const scale = Math.min(1, maxPx / Math.max(w, h));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(w * scale));
        canvas.height = Math.max(1, Math.round(h * scale));
        canvas.getContext('2d').drawImage(src, x0 * W, y0 * H, w, h, 0, 0, canvas.width, canvas.height);
        done(canvas.toDataURL('image/jpeg', 0.82));
      } catch {
        done(null);
      }
    };
    src.src = pageSrc;
  });
}

const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) =>
    c === '&' ? '&amp;' : c === '<' ? '&lt;' : c === '>' ? '&gt;' : c === '"' ? '&quot;' : '&#39;',
  );

// The engine's value figure as the card prints it: "1kg 15.98", "1L 4.50",
// "2.10 each". Never computed here, only formatted.
const vnum = (v) => {
  const n = Number(v);
  return (n >= 100 ? String(Math.round(n)) : n < 0.1 ? n.toFixed(3) : n.toFixed(2)).replace(/\.00$/, '');
};
const valueText = (v) => (!v ? ''
  : v.unit === 'kg' ? t('market.valueKg', { value: vnum(v.value) })
    : v.unit === 'l' ? t('market.valueL', { value: vnum(v.value) })
      : t('market.valueEach', { value: vnum(v.value) }));
const perUnit = (v) => t(v && v.unit === 'kg' ? 'sheet.perKg' : v && v.unit === 'l' ? 'sheet.perL' : 'sheet.perPiece');
const fmtNum = (n) => (Number.isInteger(n) ? String(n) : Number(n).toFixed(2));
// "+29%" keeps its sign in front inside an Arabic sentence.
const signed = (pct) => `\u2066${pct > 0 ? '+' : ''}${pct}%\u2069`;

const PEEK_PX = 330; // enough for hero + price + actions, one-handed
const DISMISS_V = 0.55; // px/ms downward fling that closes from any detent

const FLYER_ICON = '<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 3.5h9.5L19 8v12.5H5z"/><path d="M14.5 3.5V8H19"/><path d="M8.5 12.5h7M8.5 16h4.5"/></svg>';
const NEXT_ICON = '<svg class="ps-flyer-next" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>';

// createSheet(host, ctx) — host is what the card lies in. ctx:
//   brochure, currentSourceIndex()   the flyer around it, in the viewer only
//   stops           the heights it rests at, ['full'] outside the viewer
//   openFlyer(offer) -> whether that product's flyer could be opened
//   openSearch(q)   the full comparison in Search
//   onClose()
// Each product opened from another one, and the enlarged picture, is a layer of
// its own (layers.js): Back returns to the product before it, then closes the card.
export function createSheet(host, ctx) {
  const stops = ctx.stops || ['full', 'half', 'peek'];
  let layer = null; // the card's own
  const steps = []; // one for each product opened from another
  let sheet = null;
  let scrim = null;
  let body = null;
  let detent = 'half'; // 'peek' | 'half' | 'full'
  const stack = []; // { offer, spot?, pageSrc?, cropUrl?, cartThumb?, scrolled? }

  const H = () => sheet ? sheet.getBoundingClientRect().height : 0;
  const visibleFor = (d) =>
    d === 'full' ? H() : d === 'half' ? Math.min(H(), Math.max(PEEK_PX + 60, H() * 0.58)) : Math.min(H(), PEEK_PX);
  const offsetFor = (d) => H() - visibleFor(d);

  function setDetent(d, { animate = true } = {}) {
    detent = d;
    if (!sheet) return;
    sheet.style.transition = animate ? 'transform 0.26s cubic-bezier(0.2, 0.9, 0.25, 1)' : 'none';
    sheet.style.transform = `translateY(${offsetFor(d)}px)`;
    sheet.dataset.detent = d;
    if (body) body.style.overflowY = d === 'full' ? 'auto' : 'hidden';
    scrim && scrim.classList.toggle('is-deep', d === 'full');
  }

  function isOpen() {
    return !!sheet;
  }

  function open(entry, { push = true, detent: startDetent = 'half' } = {}) {
    if (entry && !entry.offer) entry = { offer: entry };
    const first = !sheet;
    if (push) {
      if (!first) {
        stack.at(-1).scrolled = body.scrollTop;
        steps.push(openLayer((all) => {
          steps.pop();
          stack.pop();
          if (!all) open(stack.at(-1), { push: false });
        }, host));
      }
      stack.push(entry);
    }
    if (first) {
      layer = openLayer(takeDown, host);
      scrim = document.createElement('div');
      scrim.className = 'ps-scrim';
      scrim.addEventListener('click', close);
      host.appendChild(scrim);
      sheet = document.createElement('div');
      sheet.className = 'ps-sheet ps-sheet-v2';
      sheet.setAttribute('role', 'dialog');
      sheet.setAttribute('aria-modal', 'true');
      sheet.setAttribute('aria-label', t('sheet.dialogLabel'));
      host.appendChild(sheet);
      wireDrag(sheet);
    }
    render(entry);
    if (first) {
      // Enter from off-screen to the requested detent.
      sheet.style.transition = 'none';
      sheet.style.transform = `translateY(${H()}px)`;
      requestAnimationFrame(() => sheet && setDetent(stops.includes(startDetent) ? startDetent : stops[0]));
    }
    const closeBtn = sheet.querySelector('.ps-close');
    if (closeBtn) closeBtn.focus({ preventScroll: true });
  }

  /* --- image lightbox (floats above the card, over the brochure) ------------- */
  let lightbox = null;
  let lightboxLayer = null;
  function openLightbox(src, alt) {
    if (lightbox) return closeLightbox(); // second tap on the image restores it
    lightboxLayer = openLayer(() => {
      lightbox.remove();
      lightbox = null;
    });
    lightbox = document.createElement('div');
    lightbox.className = 'ps-lightbox';
    lightbox.innerHTML = `<img class="ps-lightbox-img" src="${esc(src)}" alt="${esc(alt || '')}">`;
    lightbox.addEventListener('click', closeLightbox);
    host.appendChild(lightbox);
  }
  function closeLightbox() {
    if (lightbox) lightboxLayer.leave();
  }

  function close() {
    if (sheet) layer.leave();
  }

  function takeDown() {
    const el = sheet;
    const sc = scrim;
    sheet = null;
    scrim = null;
    body = null;
    stack.length = 0;
    el.style.transition = 'transform 0.2s ease-in';
    el.style.transform = `translateY(${el.getBoundingClientRect().height + 24}px)`;
    sc && sc.classList.add('is-closing');
    setTimeout(() => {
      el.remove();
      sc && sc.remove();
    }, 200);
    ctx.onClose && ctx.onClose();
  }

  /* --- detent dragging (pointer events, arms on handle / collapsed / top) ------- */
  function wireDrag(el) {
    let startY = null;
    let startOffset = 0;
    let armed = false;
    let dragging = false;
    let lastY = 0;
    let lastT = 0;
    let vy = 0;
    const release = (e) => {
      try {
        el.releasePointerCapture(e.pointerId);
      } catch {
        /* already released */
      }
    };
    el.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      const onHandle = e.target.closest('.ps-grab, .ps-head');
      const bodyEl = el.querySelector('.ps-body');
      // Arm when: on the handle/header, or the sheet isn't full (body doesn't
      // scroll), or the body is scrolled to its very top (pull-down begins).
      armed = !!onHandle || detent !== 'full' || (bodyEl && bodyEl.scrollTop <= 0);
      if (!armed) return;
      // Capture NOW (the pattern the stage proves out): once the sheet starts
      // following the finger, hit-testing must never steal the stream.
      try {
        el.setPointerCapture(e.pointerId);
      } catch {
        /* capture is an optimization, not a requirement */
      }
      startY = e.clientY;
      lastY = e.clientY;
      lastT = e.timeStamp;
      startOffset = offsetFor(detent);
      dragging = false;
    });
    el.addEventListener('pointermove', (e) => {
      if (startY == null || !armed) return;
      const dy = e.clientY - startY;
      if (!dragging) {
        if (Math.abs(dy) < 8) return;
        // Upward drag while full belongs to the body's scroll, not the sheet.
        if (dy < 0 && detent === 'full') {
          startY = null;
          release(e);
          return;
        }
        dragging = true;
      }
      const dt = Math.max(1, e.timeStamp - lastT);
      vy = (e.clientY - lastY) / dt;
      lastY = e.clientY;
      lastT = e.timeStamp;
      const next = Math.max(0, startOffset + dy);
      el.style.transition = 'none';
      el.style.transform = `translateY(${next}px)`;
      if (dy > 0) e.preventDefault && e.preventDefault();
    });
    const settle = (e) => {
      if (startY == null) return;
      const wasDragging = dragging;
      startY = null;
      dragging = false;
      release(e);
      if (!wasDragging) return;
      justDragged = true; // the trailing click of a drag must not press a button
      setTimeout(() => {
        justDragged = false;
      }, 0);
      // Project the release with a dash of velocity, then snap.
      const projected = currentOffset(el) + vy * 160;
      const h = H();
      if (vy > DISMISS_V || (stops.length > 1 ? h - projected < PEEK_PX * 0.55 : projected > h * 0.3)) return close();
      let best = stops[0];
      let bestDist = Infinity;
      for (const d of stops) {
        const dist = Math.abs(offsetFor(d) - projected);
        if (dist < bestDist) {
          bestDist = dist;
          best = d;
        }
      }
      setDetent(best);
    };
    el.addEventListener('pointerup', settle);
    el.addEventListener('pointercancel', () => {
      if (dragging) setDetent(detent);
      startY = null;
      dragging = false;
    });
    // Pointer capture retargets the synthesized `click` to the CAPTURE element
    // (this sheet), so taps on the sheet's buttons never reach them. Forward a
    // non-drag click to the real control under the release point. Browsers
    // that don't retarget still hit `e.target !== el` and pass through — no
    // double activation either way.
    el.addEventListener('click', (e) => {
      if (e.target !== el || justDragged) return;
      const real = document.elementFromPoint(e.clientX, e.clientY);
      const control = real && real.closest('button, a');
      if (control && control !== el && el.contains(control)) control.click();
    });
    // Product image: a single tap enlarges it in a lightbox floating ABOVE the
    // card (covering the brochure), a second tap restores it — no long-press
    // (which summoned the iOS share menu) and no pinch. One delegated handler
    // covers both the captured tap (retargeted to `el`, hit via elementFromPoint)
    // and a direct click (e.target is the box itself).
    el.addEventListener('click', (e) => {
      if (justDragged) return;
      const hit = e.target === el ? document.elementFromPoint(e.clientX, e.clientY) : e.target;
      const box = hit && hit.closest && hit.closest('.ps-imgbox');
      if (!box || !el.contains(box)) return;
      const img = box.querySelector('.ps-img');
      if (img && img.getAttribute('src')) openLightbox(img.getAttribute('src'), img.getAttribute('alt'));
    });
  }
  let justDragged = false;
  const currentOffset = (el) => {
    const m = /translateY\((-?[\d.]+)px\)/.exec(el.style.transform || '');
    return m ? parseFloat(m[1]) : 0;
  };

  /* --- what the card says about how it is sold ------------------------------------- */
  // The slots that hang on the engine's reading of size and value.
  function factsOf(offer) {
    const { label: sizeText, unit, each } = offerSize(offer);
    // Unit price then per-item price, the same order and the same pairing the
    // search cards use — "how good is this" before "what does one cost".
    const sale = offer.saleQuantity;
    const ar = getLang() === 'ar';
    const basisUnit = offer.priceBasis?.unit || null;
    const multi = sale?.count > 1;
    const sold = multi ? saleCompact(sale, '')[0]
      : basisUnit === 'kg' ? t('market.soldPerKg') : basisUnit === 'l' ? t('market.soldPerL')
        : basisUnit === 'piece' ? t('market.soldPerPiece')
          // The engine's "bought whole" flag on a single package (the flyer's
          // "PC حبة"). The container word itself (jar, box, bag) is not in the
          // offer data, so it is never guessed from the name or category.
          : offer.sellingMode === 'discrete' && (offer.packageContents?.pack ?? 1) === 1 ? t('market.soldPerPiece') : '';
    const size = multi
      ? String((ar ? sale.packageSizeAr : sale.packageSizeEn) || sale.packageSize || '').trim()
      : basisUnit && !/[\d٠-٩۰-۹]/u.test(sizeText || '') ? '' : sizeText || '';
    const values = [];
    if (multi && sale.packagePrice != null) {
      values.push(ar ? saleCompact(sale, vnum(sale.packagePrice))[1] : t('market.valueEach', { value: vnum(sale.packagePrice) }));
    }
    if (Number(each?.value) > 0 && !(multi && each.pack === sale.count)) values.push(t('market.valueEach', { value: vnum(each.value) }));
    if (unit) {
      const v = vnum(unit.value);
      values.push(unit.unit === 'kg' ? t('market.valueKg', { value: v }) : unit.unit === 'L' ? t('market.valueL', { value: v })
        : unit.unit === 'pc' ? t('market.valueEach', { value: v }) : '');
    }
    return { sold, size, values: [...new Set(values.filter(Boolean))] };
  }

  // A long word ("Philadelphia") is set smaller, never broken in the middle.
  function fitWords(box) {
    box.style.cssText = '';
    const words = document.createRange();
    words.selectNodeContents(box);
    const tooWide = () => words.getBoundingClientRect().width > box.clientWidth - 4;
    for (let size = 12; size >= 8.5 && tooWide(); size -= 0.5) box.style.fontSize = `${size}px`;
    if (tooWide()) box.style.overflowWrap = 'anywhere';
  }

  // Answers arrive late: is this product still the one on the card?
  const shows = (offer) => Boolean(sheet) && stack.at(-1)?.offer === offer;

  // The comparison's own answer holds this very offer. A Browse list leaves out
  // what the value is read from, so it is taken from there; a price that has
  // arrived meanwhile redraws the card. -> whether it did
  function completeFacts(offer, offers) {
    const full = offers.find((o) => o.id === offer.id);
    if (full && priceStatus(offer) !== 'priced' && priceStatus(full) === 'priced') {
      stack.at(-1).offer = full;
      render(stack.at(-1));
      return true;
    }
    if (offer.unitPrice || !full?.unitPrice) return false;
    for (const key of ['unitPrice', 'priceBasis', 'sellingMode', 'category', 'brandSlug']) offer[key] = full[key] ?? offer[key];
    const { sold, values } = factsOf(offer);
    for (const [cls, text] of [['.ps-fact-sold', sold], ['.ps-value', values[0]]]) {
      const slot = sheet.querySelector(cls);
      if (!slot || !text || slot.textContent) continue;
      slot.textContent = text;
      slot.title = text;
      if (slot.parentElement.classList.contains('ps-facts')) fitWords(slot);
    }
    loadValueHistory(offer);
    return false;
  }

  // Where the product is printed: in the flyer around the card, or in its own.
  const inThisFlyer = ({ offer, spot }) => Boolean(ctx.brochure
    && (spot || !offer.brochureId || offer.brochureId === ctx.brochure.id));
  const printedIn = (entry) => (inThisFlyer(entry)
    ? { brochureId: ctx.brochure.id, pageIndex: ctx.currentSourceIndex() }
    : { brochureId: entry.offer.brochureId || null, pageIndex: Number.isInteger(entry.offer.pageIndex) ? entry.offer.pageIndex : null });

  /* --- rendering -------------------------------------------------------------------- */
  function render(entry) {
    closeLightbox(); // a stale enlarged image must not linger over a new card
    const offer = entry.offer;
    // An unpriced flyer product (price pending / unavailable) is shown and
    // tappable like any other; only what needs a real price is withheld.
    const priced = priceStatus(offer) === 'priced';
    const discount =
      offer.oldPrice && offer.oldPrice > offer.price
        ? Math.round(((offer.oldPrice - offer.price) / offer.oldPrice) * 100)
        : null;
    const fmt = (n) => (Number.isInteger(n) ? String(n) : Number(n).toFixed(2));
    const todayYMD = new Date().toISOString().slice(0, 10);
    const ended = !!(offer.validTo && offer.validTo < todayYMD);
    const until = offer.validTo
      ? t(ended ? 'sheet.ended' : 'sheet.until', { date: dayText(offer.validTo) })
      : '';
    // Structured display fields (productName.js): per-language name lines,
    // brand and size each in their own field — never the raw merged OCR
    // string unless nothing structured could be derived from it.
    const sn = structureOfferName(offer);
    const name = sn.en;
    const nameAr = sn.ar;
    const title = name || nameAr || sn.brand || sn.fallback || t('sheet.product');
    // The owner's three-line card (2026-11-20). Line 1: brand (left) · how it
    // is sold (middle) · size (right). Line 2: the name in the app's language,
    // one line, ▸ when cut. Line 3: price (left) · discount (middle) · value
    // (right). Only the price carries a tiny currency, in red under the
    // crossed-out old price. Left/right are physical in both languages.
    const ar = getLang() === 'ar';
    const shownName = (ar ? nameAr || name : name || nameAr) || sn.brand || sn.fallback || t('sheet.product');
    const brandText = (ar ? offer.brandNameAr || offer.brandNameEn : offer.brandNameEn || offer.brandNameAr) || sn.brand || '';
    const { sold: soldText, size: sizeSlot, values: valueList } = factsOf(offer);
    // What no longer has a slot: the review warning and per-size unit prices.
    const notes = [
      offer.quantityReviewRequired ? t('market.saleReview') : '',
      ...sizeOptionsPresentation(offer.sizeOptions, fmtMoney),
    ].filter(Boolean).join(' · ');
    const slot = (cls, text) => `<span class="${cls}" dir="auto"${text ? ` title="${esc(text)}"` : ''}>${esc(text || '')}</span>`;

    sheet.innerHTML = `
      <div class="ps-grab" aria-hidden="true"></div>
      <header class="ps-head">
        <button type="button" class="ps-back" ${stack.length > 1 ? '' : 'hidden'} aria-label="${esc(t('sheet.back'))}">‹</button>
        <span class="ps-store" style="--chip:${storeColor(offer.store)}">${esc(storeLabel(offer.store))}</span>
        ${until ? `<span class="ps-until${ended ? ' is-ended' : ''}">${esc(until)}</span>` : ''}
        <button type="button" class="ps-close" aria-label="${esc(t(ctx.brochure ? 'sheet.close' : 'sheet.closeCard'))}">✕</button>
      </header>
      <div class="ps-body">
        <div class="ps-hero">
          <div class="ps-imgbox">${
            offer.imageUrl
              ? `<img class="ps-img" src="${esc(offer.imageUrl)}" alt="${esc(title)}">`
              : '<div class="ps-noimg" aria-hidden="true">🛒</div>'
          }</div>
          <div class="ps-headline">
            <div class="ps-facts">${slot('ps-fact-brand', brandText)}${slot('ps-fact-sold', soldText)}${slot('ps-fact-size', sizeSlot)}</div>
            <div class="ps-title-row" dir="${/^[^A-Za-z؀-ۿ]*[؀-ۿ]/.test(shownName) ? 'rtl' : 'ltr'}">
              <h3 class="ps-name" dir="auto">${esc(shownName)}</h3>
              <button type="button" class="ps-name-more" hidden aria-expanded="false" aria-label="${esc(t('market.moreDetails'))}"></button>
            </div>
            <div class="ps-line3">${
              // No price yet: the line stays blank — the crop already shows the
              // printed price (user decision 2026-09-24: no "Price pending").
              priced
                ? `<span class="ps-price${({ 6: ' is-long', 7: ' is-long is-xlong' })[Number(offer.price).toFixed(2).length] || (Number(offer.price) >= 10000 ? ' is-long is-xlong' : '')}">${
                  discount ? `<s class="ps-was" aria-label="${esc(t('market.wasPrice', { price: fmt(offer.oldPrice) }))}">${Number(offer.oldPrice).toFixed(2)}</s>` : ''
                }<b class="ps-now">${Number(offer.price).toFixed(2)}<small class="ps-cur">${esc(t('market.currencyShort'))}</small></b></span>
              <span class="ps-pct">${discount ? discountMarkHtml(offer) : ''}</span>
              <span class="ps-value" dir="auto" title="${esc(valueList.join(' · '))}">${esc(valueList[0] || '')}</span>`
                : ''
            }</div>
            ${notes ? `<p class="ps-meta">${esc(notes)}</p>` : ''}
          </div>
        </div>
        <div class="ps-actions">
          <button type="button" class="ps-add"${priced ? '' : ' disabled'}>
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="20" r="1.6"/><circle cx="17" cy="20" r="1.6"/><path d="M3 4h2.2l2.4 11.2a1.6 1.6 0 0 0 1.6 1.3h7.9a1.6 1.6 0 0 0 1.6-1.3L20.5 8H6"/></svg>
            <span>${inCart(offer.id) ? esc(t('sheet.addAgain')) : esc(t('sheet.addToList'))}</span>
          </button>
          <button type="button" class="ps-watch" aria-label="${esc(t('sheet.watchAria'))}">
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 8a6 6 0 1 0-12 0c0 7-3 8-3 8h18s-3-1-3-8"/><path d="M13.7 20a2 2 0 0 1-3.4 0"/></svg>
            <span>${esc(t('sheet.watch'))}</span>
          </button>
          <button type="button" class="ps-similar-btn" aria-label="${esc(t('sheet.similarAria'))}">
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/></svg>
            <span>${esc(t('sheet.similarBtn'))}</span>
          </button>
        </div>
        ${ctx.openFlyer && !inThisFlyer(entry) ? `<button type="button" class="ps-flyer${priced ? '' : ' is-first'}">${FLYER_ICON}<span class="ps-flyer-text" dir="auto">${
          esc(t(priced ? 'sheet.openFlyer' : 'sheet.openFlyerForPrice', { store: storeLabel(offer.store) }))}</span>${NEXT_ICON}</button>` : ''}
        <div class="ps-insights" hidden></div>
        <div class="ps-vhist" hidden>
          <h4 class="ps-vhist-title"></h4>
          <div class="ps-vhist-body"></div>
        </div>
        <div class="ps-history" hidden>
          <h4>${esc(t('sheet.priceHistory'))}</h4>
          <div class="ps-history-body"></div>
        </div>
        <div class="ps-compare" hidden>
          <h4>${esc(t('sheet.availableElsewhere'))}</h4>
          <div class="ps-compare-body"></div>
        </div>
        ${ctx.brochure ? '' : '<div class="ps-wait" aria-hidden="true"><i class="sk"></i><i class="sk"></i><i class="sk"></i></div>'}
        <p class="ps-note">${esc(t('sheet.note'))}</p>
        <div class="ps-related" hidden>
          <h4>${esc(t('sheet.similar'))}</h4>
          <div class="ps-rel-strip"></div>
        </div>
      </div>`;
    body = sheet.querySelector('.ps-body');
    setDetent(detent, { animate: false });

    // ▸ only when the one-line name is cut; it opens the whole name.
    const facts = [...sheet.querySelectorAll('.ps-facts > span')];
    const titleRow = sheet.querySelector('.ps-title-row');
    const nameEl = titleRow.querySelector('.ps-name');
    const moreBtn = titleRow.querySelector('.ps-name-more');
    // Measured whenever the name's box settles (the sheet slides in, fonts
    // land, the window turns), not once: a single early check missed it.
    const fit = () => {
      if (!nameEl.isConnected) return;
      facts.forEach(fitWords);
      if (titleRow.classList.contains('is-open')) return;
      moreBtn.hidden = !(nameEl.scrollWidth > nameEl.clientWidth + 1);
    };
    if (typeof ResizeObserver === 'function') new ResizeObserver(fit).observe(nameEl);
    requestAnimationFrame(fit);
    setTimeout(fit, 320);
    document.fonts?.ready.then(fit);
    moreBtn.addEventListener('click', () => {
      const open = !titleRow.classList.contains('is-open');
      titleRow.classList.toggle('is-open', open);
      moreBtn.setAttribute('aria-expanded', String(open));
    });

    // A picture that is gone leaves the plain tile, not a broken one.
    sheet.querySelector('.ps-img')?.addEventListener('error', (e) => {
      const none = document.createElement('div');
      none.className = 'ps-noimg';
      none.setAttribute('aria-hidden', 'true');
      none.textContent = '🛒';
      e.target.replaceWith(none);
    }, { once: true });

    // Self-hosted hero swap (cached per entry).
    if (entry.spot && entry.pageSrc) {
      const box = sheet.querySelector('.ps-imgbox');
      (entry.cropUrl ? Promise.resolve(entry.cropUrl) : cropFromPage(entry.pageSrc, entry.spot, 640)).then(
        (url) => {
          if (!url || !box || !box.isConnected) return;
          entry.cropUrl = url;
          box.innerHTML = `<img class="ps-img" src="${url}" alt="${esc(title)}">`;
        },
      );
    }

    sheet.querySelector('.ps-close').addEventListener('click', close);
    const backBtn = sheet.querySelector('.ps-back');
    backBtn.addEventListener('click', () => steps.at(-1)?.leave());

    /* The flyer — nothing of it is loaded before this tap. */
    const flyerBtn = sheet.querySelector('.ps-flyer');
    flyerBtn?.addEventListener('click', async () => {
      if (flyerBtn.classList.contains('is-busy')) return;
      flyerBtn.classList.add('is-busy');
      flyerBtn.setAttribute('aria-busy', 'true');
      const opened = await ctx.openFlyer(offer);
      flyerBtn.classList.remove('is-busy');
      flyerBtn.removeAttribute('aria-busy');
      if (!opened) toast(t('deal.noFlyer'));
    });

    /* Add to list — a priced offer only: the list totals real prices. */
    const addBtn = sheet.querySelector('.ps-add');
    if (priced) addBtn.addEventListener('click', async () => {
      let thumb = entry.cartThumb || null;
      if (!thumb && entry.spot && entry.pageSrc) {
        thumb = await cropFromPage(entry.pageSrc, entry.spot, 220);
        if (thumb) entry.cartThumb = thumb;
      }
      addToCart({
        id: offer.id,
        store: offer.store,
        name,
        nameAr,
        size: sizeSlot || null,
        price: offer.price,
        oldPrice: offer.oldPrice,
        currency: offer.currency || 'SAR',
        image: thumb || offer.imageUrl,
        // Where the picture sits on the page, so a shared cart link can carry
        // it (cartLink.js) — a data: crop is too big for a link.
        crop: thumb && entry.spot && entry.pageSrc
          ? { src: entry.pageSrc, x: entry.spot.x, y: entry.spot.y, w: entry.spot.w, h: entry.spot.h }
          : null,
        sourceUrl: offer.sourceUrl,
        ...printedIn(entry),
        validTo: offer.validTo,
      });
      addBtn.classList.add('is-added');
      addBtn.querySelector('span').textContent = t('sheet.added');
      setTimeout(() => {
        if (!addBtn.isConnected) return;
        addBtn.classList.remove('is-added');
        const span = addBtn.querySelector('span');
        if (span) span.textContent = t('sheet.addAgain');
      }, 1300);
    });

    /* Watch — the engine's Price Monitoring, via the existing dialog. */
    const seed = historyQuery(offer);
    sheet.querySelector('.ps-watch').addEventListener('click', () => {
      const { brochureId, pageIndex } = printedIn(entry);
      const link = brochureId && pageIndex != null
        ? `#/brochures?brochure=${encodeURIComponent(brochureId)}&page=${encodeURIComponent(pageIndex)}`
          + `&offer=${encodeURIComponent(offer.offerId || offer.id)}`
        : null;
      openFlyerWatch(offer, title, { ...(link ? { link } : {}), image: offer.imageUrl || entry.cropUrl || null });
    });

    /* Similar — scroll to the strip (opens full height so it's visible). */
    sheet.querySelector('.ps-similar-btn').addEventListener('click', () => {
      setDetent('full');
      const rel = sheet.querySelector('.ps-related');
      setTimeout(() => rel && !rel.hidden && rel.scrollIntoView({ behavior: 'smooth', block: 'start' }), 280);
    });

    const here = body;
    Promise.allSettled([loadIntelligence(offer, seed), loadCompare(offer, seed), loadValueHistory(offer), loadRelated(offer)])
      .then(() => {
        if (!here.isConnected) return;
        here.querySelector('.ps-wait')?.remove();
        // Back from a product further down: where the shopper was.
        if (entry.scrolled && !here.scrollTop) here.scrollTop = entry.scrolled;
        entry.scrolled = 0;
      });
  }

  /* --- lowest value recorded: the exact product, any size (valueHistory.js) ------ */
  // Every saved flyer price of this product, priced per kg / L / piece by the
  // engine (GET /prices/lines); the same-product rule of the store comparison
  // decides which lines count. Shown only when this offer has a value itself.
  async function loadValueHistory(offer) {
    if (!sheet || priceStatus(offer) !== 'priced' || !valueOf(offer)) return;
    const q = lineQuery(offer);
    if (!q) return;
    const doc = await valueLinesForQuery(q);
    if (!doc || !shows(offer)) return;
    const vh = valueHistory(offer, doc.offers);
    const box = sheet.querySelector('.ps-vhist');
    const bodyEl = sheet.querySelector('.ps-vhist-body');
    if (!vh || !box || !bodyEl) return;
    const cur = t('market.currencyShort');
    const detail = (p, withStore) => {
      if (!p.line) return esc(t('sheet.thisOfferTag'));
      const l = p.line;
      const bits = [withStore ? storeLabel(l.store) : '', l.size || '', `${fmtNum(l.price)} ${cur}`, dayText(l.validFrom)];
      // Each bit isolated, so a Latin store name and an Arabic date keep their order.
      return bits.filter(Boolean).map((b) => `<bdi>${esc(b)}</bdi>`).join(' · ');
    };
    const row = (label, p, withStore) => `
      <div class="ps-h-row"><span dir="auto">${esc(label)}</span><b class="ps-vh-val"><span dir="auto">${esc(valueText(p))}</span><small>${detail(p, withStore)}</small></b></div>`;
    const pct = Math.round(((vh.mine.value - vh.anywhere.value) / vh.anywhere.value) * 100);
    const badge = !vh.anywhere.line || pct < 1
      ? `<span class="ps-h-badge is-good" dir="auto">${esc(t('sheet.lowestValueBadge'))}</span>`
      : `<span class="ps-h-badge" dir="auto">${esc(t('sheet.vsLow', { pct: signed(pct) }))}</span>`;
    sheet.querySelector('.ps-vhist-title').textContent = t('sheet.lowestValueTitle', { per: perUnit(vh.mine) });
    bodyEl.innerHTML = `${row(t('sheet.lowestHere', { store: storeLabel(offer.store) }), vh.here, false)}${
      row(t('sheet.lowestAnywhere'), vh.anywhere, true)}
      <div class="ps-h-row"><span dir="auto">${esc(t('sheet.thisOffer'))}</span><b><span dir="auto">${esc(valueText(vh.mine))}</span> ${badge}</b></div>
      <p class="ps-vh-note">${esc(t('sheet.lowestValueNote', { n: vh.count + 1, date: dayText(vh.since) }))}</p>`;
    box.hidden = false;
  }

  /* --- "Available elsewhere" (same product, other stores, this week) ------------ */
  // Built from the SAME cached /offers call the similar strip uses — zero extra
  // requests. Exact by rule (sameProduct.js): same brand, same product words,
  // same variant, any size; ranked by the engine's price per kg / L / piece,
  // never by shelf price (owner, 2026-11-20: a 200 ml was "cheaper" than a
  // 500 ml). Live online prices stay one tap away via Search.
  async function loadCompare(offer, seed) {
    if (!seed || !sheet) return;
    const data = await searchOffers(seed, 50);
    if (!shows(offer) || completeFacts(offer, (data && data.offers) || [])) return;
    const box = sheet.querySelector('.ps-compare');
    const bodyEl = sheet.querySelector('.ps-compare-body');
    if (!box || !bodyEl) return;
    // An unpriced product has nothing to compare against.
    const priced = priceStatus(offer) === 'priced';
    const all = priced ? sameProductRows(offer, (data && data.offers) || []) : [];
    const rows = all.slice(0, 4);
    const rowEls = rows.map(({ offer: o, value, pct }) => {
      const badge = pct <= -2
        ? `<span class="ps-h-badge is-good">−${Math.abs(pct)}%</span>`
        : pct >= 2
          ? `<span class="ps-h-badge">+${pct}%</span>`
          : `<span class="ps-h-badge">${esc(t('sheet.sameValue'))}</span>`;
      const size = offerSize(o).label || '';
      const row = document.createElement('button');
      row.type = 'button';
      row.className = 'ps-cmp-row';
      row.innerHTML = `
        <span class="ps-rel-store" style="--chip:${storeColor(o.store)}">${esc(storeLabel(o.store))}</span>
        <span class="ps-cmp-what">
          <span class="ps-cmp-name" dir="auto">${esc(cleanOfferName(o.name) || cleanOfferName(o.nameAr) || '')}</span>
          ${size ? `<small class="ps-cmp-size" dir="auto">${esc(size)}</small>` : ''}
        </span>
        <span class="ps-cmp-nums">
          <b class="ps-cmp-price">${fmtNum(o.price)} <small>${esc(t('market.currencyShort'))}</small></b>
          ${value ? `<small class="ps-cmp-value" dir="auto">${esc(valueText(value))}</small>` : ''}
        </span>
        ${badge}`;
      row.addEventListener('click', () => open({ offer: o }));
      return row;
    });

    const more = document.createElement('button');
    more.type = 'button';
    more.className = 'ps-cmp-more';
    more.textContent = t('sheet.fullComparison');
    more.addEventListener('click', () => ctx.openSearch && ctx.openSearch(seed));

    if (rowEls.length) {
      bodyEl.replaceChildren(...rowEls, more);
      box.hidden = false;
      // The headline: this exact product is better value somewhere else, or
      // nowhere else this week. Said only when the comparison is by value or
      // by the very same size.
      const best = rows[0];
      const ins = sheet.querySelector('.ps-insights');
      if (ins) {
        const line = document.createElement('div');
        if (best.pct <= -3) {
          line.className = 'ps-insight is-good';
          line.innerHTML = `<span class="ps-insight-ic" aria-hidden="true">💸</span><span dir="auto">${esc(
            best.by === 'value'
              ? t('sheet.betterValueAt', { store: storeLabel(best.offer.store), value: valueText(best.value), pct: Math.abs(best.pct), per: perUnit(best.value) })
              : t('sheet.cheaperAt', { store: storeLabel(best.offer.store), price: fmtMoney(best.offer.price) }),
          )}</span>`;
        } else if (all.every((r) => r.pct >= 0)) {
          line.className = 'ps-insight is-good';
          line.innerHTML = `<span class="ps-insight-ic" aria-hidden="true">🏷️</span><span dir="auto">${esc(
            t(best.by === 'value' ? 'sheet.bestValueHere' : 'sheet.bestPriceHere', { n: all.length, per: perUnit(valueOf(offer)) }),
          )}</span>`;
        }
        if (line.className) {
          // Marked so the history lines (loaded in parallel) keep it.
          line.classList.add('is-compare');
          ins.prepend(line);
          ins.hidden = false;
        }
      }
    } else {
      // Nothing that is provably the same product: say so, and still offer
      // the full search.
      const none = document.createElement('p');
      none.className = 'ps-cmp-none';
      none.textContent = t('sheet.noExactMatch');
      bodyEl.replaceChildren(none, more);
      box.hidden = false;
    }
  }

  /* --- intelligence + history (insights.js over /prices) ---------------------------- */
  async function loadIntelligence(offer, seed) {
    if (!seed || !sheet) return;
    const prices = await pricesForQuery(seed).catch(() => null);
    if (!shows(offer)) return;
    const { lines, history } = buildInsights({ offer, prices, storeLabel });
    const box = sheet.querySelector('.ps-insights');
    if (box && lines.length) {
      // The store-comparison line may have landed first: keep it on top.
      box.replaceChildren(
        ...box.querySelectorAll('.is-compare'),
        ...lines.map((l) => {
          const row = document.createElement('div');
          row.className = `ps-insight is-${l.tone}`;
          row.innerHTML = `<span class="ps-insight-ic" aria-hidden="true">${l.icon}</span><span dir="auto">${esc(l.text)}</span>`;
          return row;
        }),
      );
      box.hidden = false;
    }
    const hist = sheet.querySelector('.ps-history');
    const histBody = sheet.querySelector('.ps-history-body');
    if (hist && histBody && history && prices) {
      const trendGlyph = history.trend === 'down' ? '↘' : history.trend === 'up' ? '↗' : '→';
      const trendWord = t(
        history.trend === 'down' ? 'sheet.trendDown' : history.trend === 'up' ? 'sheet.trendUp' : 'sheet.trendSteady',
      );
      const weeksCount = history.weeks || prices.weeks || 0;
      const vs = history.atLowest
        ? `<span class="ps-h-badge is-good" dir="auto">${esc(t('sheet.atHistoricalLow'))}</span>`
        : `<span class="ps-h-badge" dir="auto">${esc(t('sheet.vsLow', { pct: signed(history.pct) }))}</span>`;
      // "This offer" positions the offer's own price; an unpriced one has none.
      const thisOffer = priceStatus(offer) === 'priced'
        ? `
        <div class="ps-h-row"><span dir="auto">${esc(t('sheet.thisOffer'))}</span><b><bdi>${esc(fmtMoney(offer.price))}</bdi> ${vs}</b></div>`
        : '';
      histBody.innerHTML = `
        <div class="ps-h-row"><span dir="auto">${esc(t('sheet.lowestRecorded'))}${history.label ? ` <small dir="auto">(${esc(history.label)})</small>` : ''}</span><b><bdi>${esc(fmtMoney(history.lowest.price))}</bdi>${
          history.lowest.store ? ` <small dir="auto">${esc(t('sheet.atStore', { store: storeLabel(history.lowest.store) }))}</small>` : ''
        }</b></div>${thisOffer}
        <div class="ps-h-row"><span dir="auto">${esc(t('sheet.recordedOver'))}</span><b><bdi>${esc(tn('sheet.weeks', weeksCount))}</bdi> <small class="ps-h-trend" dir="auto">${trendGlyph} ${esc(trendWord)}</small></b></div>`;
      hist.hidden = false;
    }
  }

  /* --- similar offers strip ------------------------------------------------------------ */
  async function loadRelated(offer) {
    const seed = historyQuery(offer);
    if (!seed || !sheet) return;
    const data = await searchOffers(seed, 50); // the comparison's own question: asked once for both
    if (!shows(offer)) return;
    const box = sheet.querySelector('.ps-related');
    const strip = sheet.querySelector('.ps-rel-strip');
    if (!box || !strip) return;
    // Confidence gate (quality over quantity): a "similar" product must share
    // the anchor's product FAMILY and must not be a different TYPE/form (never
    // put chicken nuggets under a chicken roll). A family we can't determine on
    // either side is not confident enough — show nothing rather than a weak
    // look-alike. Below threshold the strip says "No similar products".
    const anchorName = `${offer.name || ''} ${offer.nameAr || ''}`;
    const anchorFamily = productFamily(anchorName);
    const anchorType = productType(anchorName);
    const rel = ((data && data.offers) || [])
      .filter((o) => o.id !== offer.id)
      .filter((o) => {
        const name = `${o.name || ''} ${o.nameAr || ''}`;
        const fam = productFamily(name);
        if (!anchorFamily || !fam || fam !== anchorFamily) return false;
        const typ = productType(name);
        if (anchorType && typ && anchorType !== typ) return false;
        return true;
      })
      .slice(0, 10);
    box.hidden = false;
    if (!rel.length) {
      const empty = document.createElement('p');
      empty.className = 'ps-rel-empty';
      empty.textContent = t('sheet.noSimilar');
      strip.replaceChildren(empty);
      return;
    }
    strip.replaceChildren(
      ...rel.map((o) => {
        const card = document.createElement('button');
        card.type = 'button';
        card.className = 'ps-rel-card';
        card.innerHTML = `
          ${discountMarkHtml(o)}
          ${o.imageUrl ? `<img src="${esc(o.imageUrl)}" alt="" loading="lazy">` : '<div class="ps-rel-noimg" aria-hidden="true">🛒</div>'}
          <span class="ps-rel-price">${o.price} <small>${esc(o.currency && o.currency !== 'SAR' ? o.currency : t('deal.sar'))}</small></span>
          <span class="ps-rel-store" style="--chip:${storeColor(o.store)}">${esc(storeLabel(o.store))}</span>
          <span class="ps-rel-name" dir="auto">${esc(cleanOfferName(o.name) || cleanOfferName(o.nameAr) || '')}</span>`;
        card.addEventListener('click', () => open({ offer: o }));
        return card;
      }),
    );
  }

  // A newer copy of a product on the card (its price arrived after the flyer
  // was fetched): every stack entry of it takes the new copy, and the card is
  // redrawn in place when that product is the one showing.
  function refresh(offer) {
    if (!sheet || !offer) return;
    for (const entry of stack) if (entry.offer && entry.offer.id === offer.id) entry.offer = offer;
    const top = stack[stack.length - 1];
    if (top && top.offer === offer) render(top);
  }

  return { open, close, isOpen, setDetent, refresh };
}
