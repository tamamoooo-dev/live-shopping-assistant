import { salePresentation, saleCompact, offerSizeLabel } from './salePresentation.js';
import { storeIcon } from './storeIdentity.js';
// marketplace.js — the ONE unified results experience (the "intelligent
// marketplace"). Every result is simply an OFFER: live online results and this
// week's flyer offers render in a single ranked grid, and the SOURCE is
// metadata — the store's logo plus a "+N days" validity tag on flyer-sourced
// cards — never a separate browsing experience (milestone directive:
// brochures and online stores must not feel like separate systems).
//
// Two pieces, one factory:
//   • the SOURCES STRIP — one line of per-store chips (store logo + count;
//     "no matches" / unavailable detail in the tooltip), so store-level state
//     stays honest without per-store result sections;
//   • the OFFERS GRID — all relevant offers from every source, ranked by
//     Search-Roadmap stage, then relevance band, then price, top N with
//     "Show all".
//
// Honesty rules carried over:
//   • Flyer prices are machine-extracted — every flyer card carries the tag
//     and clicks through to the flyer itself (in-app viewer when held).
//   • A store whose results were ALL irrelevant shows "no matches" (with the
//     hidden count) — never a grid full of unrelated products (the "48 chairs
//     from Amazon" failure mode).

import { openProductCard } from './productCard.js';
import { storeLabel } from './brochure.js';
import { unitPrice, eachPriceLabel, productFamily, productType, queryFamily, freshProduceIntent, isProcessedProduce, producePresence, normalizeText, parseSize, matchStage, offerMatchItem, queryTokens, stageBand } from './match.js';
import { featuredScore, featuredContext, recordChoice, isPrimaryPriceTier } from './featured.js';
import { bestValueFirst, misreadUnits } from './bestValue.js';
import { unitPriceLabel } from './compare.js';
import { openWatchDialog, openFlyerWatch } from './priceAlerts.js';
import { addToCart } from './cart.js';
import { t, tn, getLang, dayText } from './i18n.js';
import { RELAY_STORES, openRelayDialog, relayNote } from './browserRelay.js';
import { discountDot, discountNumber } from './discountStatus.js';
import { BRAND_ASSETS } from './identityAssets.js';
import { sizeChoices, isOfSize, sizeText } from './sizeChips.js';
import { place } from './place.js';
import { loadAhead, setPicture } from './pictures.js';
import { whenStill } from './still.js';
import { toast } from './toast.js';

// Render both source languages with the same emphasis, regardless of query.
export function productNameLines(offer, fallback = '') {
  const ar = String(offer.nameAr || '').trim();
  const en = String(offer.name || '').trim();
  const lines = [{text:ar,lang:'ar',dir:'rtl'},{text:en,lang:'en',dir:'ltr'}].filter(x=>x.text);
  if (document.documentElement.lang !== 'ar') lines.reverse();
  if (!lines.length && fallback) lines.push({text:fallback,lang:'',dir:'auto'});
  return lines.map(({text,lang,dir})=>{
    const node=el('div','card-name',text);node.dir=dir;if(lang)node.lang=lang;return node;
  });
}

const DEFAULT_VISIBLE = 12;
const ROOT = new URL('../', import.meta.url).href;

// The card-building primitives (el/money/cardTop/cardImage/cardBody/…) and
// the flyer-offer tap-through are EXPORTED: the Browse page composes its cards
// from these same pieces, so there is exactly one card idiom and one "open an
// offer" behaviour in the app (BROWSE-DESIGN.md §8 — reuse, never reimplement).
export function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
}

export function money(value, currency = 'SAR') {
  return value == null ? '' : `${Number(value).toFixed(2)} ${currency}`;
}

// The fallback query for the 07:00/19:00 monitoring rounds.
function watchQueryFor(item) {
  return (item.name || '').split(/\s+/).slice(0, 6).join(' ').slice(0, 80);
}

// --- entry helpers (one comparable shape over both worlds) --------------------
// online entry: { kind:'online', store:{id,label,color}, it: NormalizedResult }
// flyer entry:  { kind:'flyer', listing: compare.js flyerListing }
function entryRel(e) {
  return e.kind === 'online' ? e.it._rel || 0 : e.listing.rel || 0;
}
function entryPrice(e) {
  return e.kind === 'online' ? e.it.price : e.listing.price;
}
// The store id an entry belongs to — the only key the retailer view-filter
// needs. Both worlds already carry it (online store, flyer listing.store).
function entryStoreId(e) {
  return e.kind === 'online' ? e.store.id : e.listing.store && e.listing.store.id;
}
// The view-filter also has one cross-store selector: this week's flyer offers.
// It reuses the exact same activeStore/toggle/render path as the store chips,
// keyed by this sentinel instead of a store id.
const FLYERS_FILTER = '__flyers__';
function entryMatchesFilter(e, filter) {
  return filter === FLYERS_FILTER ? e.kind === 'flyer' : entryStoreId(e) === filter;
}
const entrySize = (e) => (e.kind === 'online' ? e.it._size : e.listing.size);
// The entry's per-unit price ({ value, unit }) or null — the basis of the
// "Best value" ranking. Cached per entry (parseSize is not free).
function entryUnit(e) {
  if (e._unit === undefined) {
    e._unit = e.kind === 'online' ? unitPrice(e.it) : e.listing.up || null;
  }
  return e._unit;
}
function entryFamily(e) {
  if (e._family === undefined) {
    e._family =
      e.kind === 'online'
        ? productFamily(e.it.name)
        : e.listing.family !== undefined
          ? e.listing.family
          : productFamily(e.listing.name);
  }
  return e._family;
}
// The full text an entry is classified over (flyer OCR names are bilingual —
// the form/processing word often lands in only one language).
function entryText(e) {
  if (e.kind === 'online') return e.it.name || '';
  const o = e.listing.offer;
  return o ? `${o.name || ''} ${o.nameAr || ''}` : e.listing.name || '';
}
// The Search Roadmap stage (match.js matchStage) — the FIRST ranking key.
// Deterministic: respect the user's words before any other signal. Single word:
// primary product-name matches before flavour/ingredient/scent look-alikes.
// Multi word: every query term is mandatory (exact phrase > all whole-word >
// all matched) before the engine gradually relaxes to partial matches — a
// cheap same-family product missing a term ("حليب نادك" for "حليب المراعي")
// can never outrank a full match, however good its family band or price.
// Family bands and price order only WITHIN a stage.
function entryStage(e, query) {
  if (e._stage === undefined) {
    e._stage =
      e.kind === 'online'
        ? matchStage(e.it, query)
        : matchStage(e.listing.offer ? offerMatchItem(e.listing.offer) : { name: entryText(e), brand: '' }, query);
  }
  return e._stage;
}
// Relevance bands keep ranking stable across sources with different name
// quality (store catalogues vs flyer OCR): strong (whole-word tier) > good >
// weak; price orders within a band, so the best deals surface naturally.
// When the QUERY names a product family ("بيض" -> eggs, "طماطم" -> tomato),
// entries CONFIRMED to be that family take the top band (fresh tomatoes above
// every tomato-paste/ketchup look-alike, however cheap), entries of a KNOWN
// different family drop to the bottom band, and family-less entries rank by
// lexical strength in between — mirrors the engine /offers famRank tiering.
// A bare produce query additionally means FRESH (freshFam): a same-family
// entry with a FORM word ("رول فراولة" — a cake roll the lexicon can't see)
// drops to the bottom, a processed one (frozen/canned/peeled) to the middle;
// "فراولة مجمدة" as the query switches this off.
// Part of the search engine's ranking (makeComparator) — every perspective
// keeps these bands (Lowest price collapses only the STAGE key, never these).
function entryBand(e, qFam, freshFam) {
  if (qFam) {
    const f = entryFamily(e);
    if (f === qFam) {
      if (freshFam === qFam) {
        if (e._ptype === undefined) e._ptype = productType(entryText(e));
        if (e._ptype) return 0;
        if (e._proc === undefined) e._proc = isProcessedProduce(entryText(e));
        if (e._proc) return 2;
      }
      return 3;
    }
    if (f) return 0;
    // family-less but the produce appears only as a FLAVOUR ("مصاصات
    // بالفراولة" whose head noun escaped the lexicon) -> bottom band
    if (freshFam) {
      if (e._flav === undefined) e._flav = producePresence(entryText(e), freshFam) === 'flavored';
      if (e._flav) return 0;
    }
  }
  const r = entryRel(e);
  return r >= 75 ? 2 : r >= 45 ? 1 : 0;
}
// Three ranking perspectives the user can switch between:
//   • 'price'    — PRICE-FIRST, **LOCKED** (user directive 2026-07-16, see
//     featured.js isPrimaryPriceTier): exactly TWO tiers. Genuine matches of
//     the queried product are ordered by PRICE ALONE — "milk 1 riyal comes
//     before milk 3 riyals no matter how identical the 3-riyal milk is to the
//     search criteria" — and the related tail (weak/flavour/known-different-
//     family matches) follows. Never split the genuine tier by any exactness
//     signal again unless the user explicitly asks.
//   • 'value'    — the products asked for by their price per kg, litre or
//     piece, misread sizes left out (bestValue.js).
//   • 'featured' — the INTELLIGENT perspective (featured.js): within each
//     quality group, products carrying meaningful category-aware signals
//     (organic/local/known produce brands/…), priced where the market expects,
//     and matching learned user preferences rise first. An intelligence layer
//     above the engine — it can never promote past a better stage or band.
// Match quality always comes first (stage → family band), so strong matches
// stay together and a cheap look-alike never outranks the real product in ANY
// perspective — the transition to related products is driven by match quality,
// never by an arbitrary numeric window.
function priceKey(a, b) {
  const pa = entryPrice(a);
  const pb = entryPrice(b);
  if (pa == null && pb == null) return entryRel(b) - entryRel(a);
  if (pa == null) return 1;
  if (pb == null) return -1;
  return pa - pb || entryRel(b) - entryRel(a);
}
// The entry's advertised discount fraction (0..1), or 0 when there is no real
// strike-through price. Honest by construction: only a "was" price HIGHER than
// the current price counts — the same gate the engine's Offer contract applies.
function entryDiscount(e) {
  if (e._disc === undefined) {
    const p = entryPrice(e);
    const old = e.kind === 'online' ? e.it.oldPrice : e.listing.oldPrice;
    e._disc = p != null && old != null && old > p ? (old - p) / old : 0;
  }
  return e._disc;
}
// The entry's Featured score (featured.js) — computed against a per-render
// context (expected price + learned preferences) and cached on the entry until
// the next Featured render (learning can change between renders).
function entryFeatured(e, ctx) {
  if (e._feat === undefined || e._featCtx !== ctx) {
    e._featCtx = ctx;
    e._feat = featuredScore(
      {
        text: entryText(e),
        brand: e.kind === 'online' ? e.it.brand : '',
        family: entryFamily(e),
        price: entryPrice(e),
        discount: entryDiscount(e),
      },
      ctx,
    );
  }
  return e._feat;
}
// makeComparator — the SEARCH ENGINE's ordering. Relevance backbone first
// (Search-Roadmap stage → family band) in EVERY perspective — strong matches
// stay together and related products only begin where match quality genuinely
// drops. Within a quality group the chosen perspective orders: price ascending
// (Lowest price — its stage key compares at the 'primary' band so price leads
// among genuine matches) or the Featured score. "Best value" has its own order.
function makeComparator(query, qFam, freshFam, sort, featCtx) {
  const multiWord = queryTokens(query).length > 1;
  return (a, b) => {
    if (sort === 'price') {
      // THE LOCKED CONTRACT (featured.js isPrimaryPriceTier): genuine matches
      // by price alone, then the related tail (which keeps the quality
      // backbone so a known look-alike still sits at the very bottom).
      const ga = isPrimaryPriceTier(entryStage(a, query), multiWord, entryBand(a, qFam, freshFam), qFam);
      const gb = isPrimaryPriceTier(entryStage(b, query), multiWord, entryBand(b, qFam, freshFam), qFam);
      if (ga !== gb) return ga ? -1 : 1;
      if (ga) return priceKey(a, b); // tier 1: PRICE ALONE — never split further
      const stage =
        stageBand(entryStage(b, query), multiWord, 'primary') -
        stageBand(entryStage(a, query), multiWord, 'primary');
      if (stage) return stage;
      const tailBand = entryBand(b, qFam, freshFam) - entryBand(a, qFam, freshFam);
      if (tailBand) return tailBand;
      return priceKey(a, b);
    }
    const stage = entryStage(b, query) - entryStage(a, query);
    if (stage) return stage;
    const band = entryBand(b, qFam, freshFam) - entryBand(a, qFam, freshFam);
    if (band) return band;
    if (sort === 'featured' && featCtx) {
      const f = entryFeatured(b, featCtx) - entryFeatured(a, featCtx);
      if (f) return f;
      return priceKey(a, b); // equal intelligence: cheapest first
    }
    return priceKey(a, b);
  };
}

// The per-card match-tier badge (UX layer — explains WHY a card sits where it
// does, without touching ranking). It reads the SAME keys the comparator sorts
// on: a product of a different identity than the query family (chocolate milk
// for a "milk" search, ketchup for "tomato") reads "Related" — this is exactly
// why a cheaper look-alike sits below a pricier exact product in every sort.
// Otherwise the Search-Roadmap stage decides: all query terms present →
// "Best match", strong-but-partial → "Close match", weaker → "Related".
function matchBadge(e, query, qFam, freshFam) {
  if (qFam && entryBand(e, qFam, freshFam) <= 0) return { cls: 'related', text: t('market.badge.related') };
  const stage = entryStage(e, query);
  if (stage >= 4) return { cls: 'best', text: t('market.badge.best') };
  if (stage === 3) return { cls: 'close', text: t('market.badge.close') };
  return { cls: 'related', text: t('market.badge.related') };
}

// D4D lists branch/language variants of the SAME flyer offer (same store, same
// price, near-identical OCR name). Collapse them for the grid: within one
// store+price bucket, a listing whose name tokens overlap an already-kept
// listing's by ≥70% is a duplicate only when identity evidence is compatible.
// Replacing a word can name a real variant (saffron/cardamom, black/green);
// overlap alone must not hide it. Extra/missing OCR words can still collapse.
function dedupeFlyers(listings) {
  const kept = [];
  const buckets = new Map(); // store|price -> [{listing, tokens}]
  for (const l of listings) {
    const key = `${l.store.id}|${l.price}`;
    const toks = new Set(normalizeText(l.name).split(' ').filter(Boolean));
    // Use the explicit stored size when an engine offer is available. Noisy
    // Arabic name parsing must not contradict the same stored pack on copies.
    const size = l.offer ? parseSize('', l.offer.size || '') : l.size;
    const seen = buckets.get(key) || [];
    let dup = false;
    for (const prior of seen) {
      const other = prior.listing;
      // Different Registry IDs alone do not prove different products: a
      // visually identical slipper offer currently has two canonical IDs.
      if (l.brandSlug && other.brandSlug && l.brandSlug !== other.brandSlug) continue;
      // Parsed sizes already share base units. Ignore parser provenance, but
      // protect both the item size and the pack count, even at equal totals.
      if (size?.unit && prior.size?.unit) {
        if (size.unit !== prior.size.unit) continue;
        if (['each', 'pack'].some(field => size[field] > 0 && prior.size[field] > 0 &&
          Math.abs(size[field] - prior.size[field]) > 1e-8)) continue;
      }
      let inter = 0;
      for (const t of toks) if (prior.tokens.has(t)) inter += 1;
      // A subset may be abbreviated OCR; words replaced on BOTH sides are
      // unresolved identity evidence. Keep both rather than guess a variant.
      if (inter < toks.size && inter < prior.tokens.size) continue;
      const union = prior.tokens.size + toks.size - inter;
      if (union > 0 && inter / union >= 0.7) {
        dup = true;
        break;
      }
    }
    if (!dup) {
      kept.push(l);
      seen.push({ listing: l, tokens: toks, size });
      buckets.set(key, seen);
    }
  }
  return kept;
}

// --- cards ---------------------------------------------------------------------
// ONE compact card for every source (search grid + Browse), top to bottom:
//   • over the image, one line: the discount dot with its percentage ("23%"),
//     and the watch bell + Add-to-Cart;
//   • info: the store's logo, the flyer's remaining days ("+6 days"), and the
//     brand's logo (its name when no logo is held and the name lacks it);
//   • the product name, bold, on one line — ▸ opens whatever doesn't fit (the
//     full name, the other language, the multi-buy terms, review notes);
//   • the price (70%) and the struck old price (30%), on one line;
//   • size / count, then the unit and per-item prices, on the last line.
// Store and brand names live in the logos' tooltips and accessible names.

// The top row over the image. `fallbackDiscount` is a store's own discount
// text, shown only when the prices alone can't place a dot.
export function cardTop(product, actions = [], fallbackDiscount = '') {
  const top = el('div', 'card-top');
  const dot = discountDot(product);
  if (dot) {
    const state = dot.className.match(/is-(low|mid|high)/)?.[1] || '';
    const pill = el('span', `card-discount is-${state}`);
    const pct = el('span', 'card-discount-pct', `${discountNumber(product)}%`);
    pct.setAttribute('aria-hidden', 'true');
    pill.append(dot, pct);
    top.appendChild(pill);
  } else if (fallbackDiscount) {
    top.appendChild(el('span', 'card-discount', fallbackDiscount));
  }
  const acts = el('div', 'card-actions');
  for (const b of actions) if (b) acts.appendChild(b);
  top.appendChild(acts);
  return top;
}

export function cardImage(src, alt) {
  const imgWrap = el('div', 'card-img');
  if (src) {
    const img = new Image();
    loadAhead(img);
    img.decoding = 'async';
    img.alt = alt || '';
    setPicture(img, src);
    img.addEventListener('error', () => imgWrap.classList.add('no-img'));
    imgWrap.appendChild(img);
  } else {
    imgWrap.classList.add('no-img');
  }
  return imgWrap;
}

// The store's logo, named by tooltip + accessible name; its name as text when
// no logo is held or the image fails.
export function storeMark(id, label) {
  const mark = el('span', 'card-store');
  mark.title = label;
  const icon = storeIcon(id || label);
  if (icon.tagName !== 'IMG') {
    mark.textContent = label;
    mark.classList.add('is-text');
    return mark;
  }
  mark.setAttribute('role', 'img');
  mark.setAttribute('aria-label', label);
  icon.addEventListener('error', () => {
    mark.textContent = label;
    mark.classList.add('is-text');
    mark.removeAttribute('role');
    mark.removeAttribute('aria-label');
  }, { once: true });
  mark.appendChild(icon);
  return mark;
}

// Whole days a flyer offer has left (0 = its last day, negative = ended), or
// null without a validity date. Calendar days, local time.
export function daysLeft(validTo) {
  if (!validTo) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(validTo));
  const end = m ? new Date(+m[1], +m[2] - 1, +m[3]) : new Date(validTo);
  if (Number.isNaN(end.getTime())) return null;
  end.setHours(0, 0, 0, 0);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.round((end - today) / 86400000);
}

export function daysTag(validTo) {
  const n = daysLeft(validTo);
  if (n == null) return null;
  const text = n < 0 ? t('market.ended')
    : n === 0 ? t('market.lastDay')
      : t(`market.daysLeft.${n === 1 ? 'one' : getLang() === 'ar' && n > 10 ? 'many' : 'other'}`, { count: n });
  const tag = el('span', `card-days${n < 0 ? ' is-ended' : n <= 1 ? ' is-urgent' : ''}`, text);
  tag.title = t('market.flyerUntil', { date: dayText(validTo) });
  return tag;
}

// Brand logo from the identity registry: the engine's brand slug, else the
// online listing's brand name slugged the same way (archived marks included).
// The name as text only where `allowText`: flyer names no longer carry the
// brand, while an online store's brand field can hold its own slogan.
const slugify = (s) => String(s || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
  .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
export function brandMark(slug, brand, name, allowText = true) {
  const key = slug || slugify(brand);
  const asset = key ? BRAND_ASSETS[key] || BRAND_ASSETS[`archive-${key}`] : null;
  const label = brand || slug || '';
  const textMark = () => {
    if (!allowText || !brand || normalizeText(name).includes(normalizeText(brand))) return null;
    const span = el('span', 'card-brand-name', brand);
    span.dir = 'auto';
    return span;
  };
  if (!asset) return textMark();
  const img = el('img', 'card-brand-logo');
  img.src = ROOT + asset.file;
  if (asset.background) img.style.backgroundColor = asset.background;
  img.alt = label;
  img.title = label;
  img.loading = 'lazy';
  img.decoding = 'async';
  img.addEventListener('error', () => {
    const text = textMark();
    if (text) img.replaceWith(text);
    else img.remove();
  }, { once: true });
  return img;
}

// The name row (bold, one line) and its ▸ panel. The triangle shows at once
// when the panel has lines; a name cut short is found in one batched pass
// (all widths read, then all toggles written) after the cards are attached,
// and again on resize and when the web fonts land.
let pendingTitles = [];
let titleTimer = 0;
function syncTitles(titles) {
  const closed = titles.filter((t) => !t.classList.contains('is-open'));
  const show = closed.map((t) => {
    const name = t.querySelector('.card-name');
    return t.dataset.more === '1' || name.scrollWidth > name.clientWidth + 1;
  });
  closed.forEach((t, i) => { t.querySelector('.card-more-toggle').hidden = !show[i]; });
}
function flushTitleSync() {
  titleTimer = 0;
  const ready = pendingTitles.filter((t) => t.isConnected);
  // Not attached yet: one more pass shortly; after that, resize covers it.
  const later = pendingTitles.filter((t) => !t.isConnected && !t.dataset.retried);
  later.forEach((t) => { t.dataset.retried = '1'; });
  pendingTitles = later;
  if (later.length) titleTimer = setTimeout(flushTitleSync, 100);
  syncTitles(ready);
}
function queueTitleSync(title) {
  pendingTitles.push(title);
  if (!titleTimer) titleTimer = setTimeout(flushTitleSync, 0);
}
const syncAllTitles = () => syncTitles([...document.querySelectorAll('.card-title')]);
let resizeTimer = null;
window.addEventListener('resize', () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(syncAllTitles, 150);
});
document.fonts?.ready.then(syncAllTitles);

// Whether a name reads right-to-left (its first strong letter is Arabic), so
// the ▸ follows the name in its own reading order.
const FIRST_STRONG = /[A-Za-z\u00C0-\u024F]|[\u0590-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFF]/;
const readsRtl = (s) => {
  const m = FIRST_STRONG.exec(s || '');
  return !!m && !/[A-Za-z\u00C0-\u024F]/.test(m[0]);
};

function cardTitle(name, more) {
  const frag = document.createDocumentFragment();
  const title = el('div', 'card-title');
  title.dir = readsRtl(name) ? 'rtl' : 'ltr';
  const nameEl = el('div', 'card-name', name);
  nameEl.dir = 'auto';
  const toggle = el('button', 'card-more-toggle');
  toggle.type = 'button';
  toggle.hidden = !more.length;
  toggle.setAttribute('aria-expanded', 'false');
  toggle.setAttribute('aria-label', t('market.moreDetails'));
  const panel = el('div', 'card-more');
  panel.hidden = true;
  for (const line of more) {
    const row = el('div', null, line);
    row.dir = 'auto';
    panel.appendChild(row);
  }
  title.dataset.more = more.length ? '1' : '0';
  toggle.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    const open = !title.classList.contains('is-open');
    title.classList.toggle('is-open', open);
    toggle.setAttribute('aria-expanded', String(open));
    panel.hidden = !open;
  });
  title.append(nameEl, toggle);
  frag.append(title, panel);
  queueTitleSync(title);
  return frag;
}

function priceNumber(value) {
  return Number(value).toFixed(2);
}

// Current price (70%) and the struck old price (30%), on one line. The old
// price drops the currency the current price already states.
function cardPrice(price, oldPrice, currency = 'SAR') {
  const row = el('div', 'card-prices');
  if (price == null) {
    row.appendChild(el('span', 'no-price', t('market.tapForPrice')));
    return row;
  }
  const now = el('span', 'price');
  now.append(el('span', 'price-value', priceNumber(price)), el('span', 'price-cur', currency || 'SAR'));
  row.appendChild(now);
  if (oldPrice != null) {
    row.classList.add('has-old');
    const old = el('span', 'old-price', priceNumber(oldPrice));
    old.title = money(oldPrice, currency || 'SAR');
    row.appendChild(old);
  }
  return row;
}

// The last line: size / count first, then the unit and per-item prices. `each`
// is the engine's per-item price (`offer.eachPrice`) — it renders wherever the
// unit price renders, since the two answer different questions.
export function cardFoot({ size, up, each, sale, currency }) {
  const what = [];
  const cost = [];
  if (size) what.push(size);
  if (sale?.count > 1) {
    const [count, perItem] = saleCompact(sale, money(sale.packagePrice, currency || 'SAR'));
    what.push(count);
    cost.push(perItem);
  }
  const upLabel = unitPriceLabel({ up });
  if (upLabel) cost.push(upLabel);
  const eachLabel = sale?.count > 1 && each?.pack === sale.count ? '' : eachPriceLabel(each);
  if (eachLabel) cost.push(eachLabel);
  if (!what.length && !cost.length) return null;
  const foot = el('div', 'card-foot');
  if (what.length) {
    const w = el('span', 'card-foot-size', what.join(' · '));
    w.dir = 'auto';
    foot.appendChild(w);
  }
  if (cost.length) foot.appendChild(el('span', 'card-foot-cost', cost.join(' · ')));
  return foot;
}

// The card body every source shares.
//   spec: { store:{id,label}, validTo, brandSlug, brand, brandText, name,
//           altName, price, oldPrice, currency, size, up, each, sale, review,
//           more:[lines] }
export function cardBody(spec) {
  const body = el('div', 'card-body');
  const info = el('div', 'card-info');
  info.appendChild(storeMark(spec.store.id, spec.store.label));
  const days = daysTag(spec.validTo);
  if (days) info.appendChild(days);
  const brand = brandMark(spec.brandSlug, spec.brand, spec.name, spec.brandText !== false);
  if (brand) info.appendChild(brand);
  body.appendChild(info);

  const more = [];
  if (spec.altName && spec.altName !== spec.name) more.push(spec.altName);
  if (spec.sale?.count > 1) more.push(...salePresentation(spec.sale, money(spec.sale.packagePrice, spec.currency || 'SAR')));
  if (spec.review) more.push(t('market.saleReview'));
  more.push(...(spec.more || []));
  body.appendChild(cardTitle(spec.name, more));

  body.appendChild(cardPrice(spec.price, spec.oldPrice, spec.currency));
  const foot = cardFoot(spec);
  if (foot) body.appendChild(foot);
  return body;
}

// A flyer offer's size line (card + cart): a reading or a stored package,
// never a sale's pack.
export function flyerSizeLabel(offer) {
  const showSize = offer.sizeReading || (offer.size && !offer.saleQuantity && Object.hasOwn(offer, 'packageContents'));
  return showSize ? offerSizeLabel(offer) : '';
}

// A flyer offer's body (search grid + Browse): the size line follows the same
// rule as before — a reading or a stored package, never a sale's pack.
export function flyerCardBody(offer, name, { brand = '', up = null, more = [] } = {}) {
  const altName = name === offer.nameAr ? offer.name : offer.nameAr;
  return cardBody({
    store: { id: offer.store, label: storeLabel(offer.store) },
    validTo: offer.validTo,
    brandSlug: offer.brandSlug || null,
    brand,
    name,
    altName: altName ? String(altName).trim() : '',
    price: offer.price,
    oldPrice: offer.oldPrice ?? null,
    currency: offer.currency || 'SAR',
    size: flyerSizeLabel(offer),
    up,
    each: offer.eachPrice || null,
    sale: offer.saleQuantity || null,
    review: offer.quantityReviewRequired === true,
    more,
  });
}

// The card's Add-to-Cart button; `entry` is what addToCart stores.
export function cartButton(name, entry) {
  const cartBtn = el('button', 'card-watch card-cart', '🛒');
  cartBtn.type = 'button';
  cartBtn.title = t('market.addCart');
  cartBtn.setAttribute('aria-label', t('market.addCartAria', { name }));
  cartBtn.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    addToCart(entry);
    cartBtn.textContent = '✓';
    cartBtn.classList.add('is-added');
    setTimeout(() => {
      cartBtn.textContent = '🛒';
      cartBtn.classList.remove('is-added');
    }, 1200);
  });
  return cartBtn;
}

// The flyer offer as a cart line — the same id as the viewer sheet's add
// (offer.id), so quantities merge whichever path added the product.
export function flyerCartEntry(offer) {
  return {
    id: offer.id,
    store: offer.store,
    name: offer.name || null,
    nameAr: offer.nameAr || null,
    size: flyerSizeLabel(offer) || null,
    price: offer.price,
    oldPrice: offer.oldPrice ?? null,
    currency: offer.currency || 'SAR',
    image: offer.imageUrl || null,
    sourceUrl: offer.sourceUrl || null,
    brochureId: offer.brochureId || null,
    pageIndex: Number.isInteger(offer.pageIndex) ? offer.pageIndex : null,
    validTo: offer.validTo || null,
  };
}

function onlineCard(store, item, up) {
  const a = el('a', 'card');
  // Only navigate when the result carries a real absolute product URL — never
  // send the user to a broken/relative href (a card should always lead exactly
  // where it says, or stay put).
  const href = typeof item.link === 'string' && /^https?:\/\//.test(item.link) ? item.link : null;
  if (href) {
    a.href = href;
    a.target = '_blank';
    a.rel = 'noopener';
  }

  const actions = [];
  if (item.id != null && item.price != null) {
    // Watch bell: one tap sets a target-price watch on THIS product.
    //   • Amazon — an exact-product watch: the engine looks up THAT ASIN only
    //     by its stable id (Keepa-style). Marketplace SKUs have no cross-store
    //     equivalent, so this behaviour is preserved exactly.
    //   • every other store — a cross-source watch: the engine generalizes it to
    //     product + brand and includes Amazon in the sweep
    //     (query + name + size) but let the engine super-search ALL stores and
    //     this week's flyers daily and take the lowest trustworthy price.
    //     One bell, best price everywhere.
    const bell = el('button', 'card-watch', '🔔');
    bell.type = 'button';
    const exact = store.id === 'amazon';
    bell.title = exact ? t('market.watchExact') : t('market.watchCross');
    bell.setAttribute('aria-label', t('market.watchAria', { name: item.name }));
    // The listing exactly as the store returned it: both names, the full
    // title, the store's own size and brand. The engine builds the value
    // contract (brand, variant, size per item, pack) from this.
    const listing = {
      id: String(item.id),
      provider: store.id,
      name: item.name,
      nameEn: item.nameEn || null,
      fullName: item.fullName || null,
      fullNameEn: item.fullNameEn || null,
      brand: item.brand || null,
      brandEn: item.brandEn || null,
      size: item.size || null,
      // Barcode keys: the store's other listings of this exact pack are
      // matched by them without a judgement.
      barcodes: Array.isArray(item.barcodes) ? item.barcodes.slice(0, 6) : null,
      price: item.price,
      link: item.link || null,
      image: item.image || null,
    };
    bell.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      openWatchDialog({ provider: store.id, query: watchQueryFor(item), listing });
    });
    actions.push(bell);
    // Add to Cart: one tap puts THIS product on the local shopping list (same
    // list the flyer viewer's sheet feeds), no page-leaving detour required.
    actions.push(cartButton(item.name, {
      id: `${store.id}:${item.id}`,
      store: store.id,
      name: item.name,
      nameAr: null,
      price: item.price,
      oldPrice: item.oldPrice ?? null,
      currency: item.currency || 'SAR',
      image: item.image || null,
      sourceUrl: href,
      validTo: null,
    }));
  }
  a.appendChild(cardTop(item, actions, item.discountLabel));
  a.appendChild(cardImage(item.image, item.name));
  // No per-item price for an ONLINE listing, ever: it never passed through the
  // engine, so nothing computed one, and this module must not derive it (see
  // match.js eachPriceLabel).
  a.appendChild(cardBody({
    store: { id: store.id, label: store.label },
    brand: item.brand || '',
    brandText: false,
    name: item.name,
    price: item.price,
    oldPrice: item.oldPrice ?? null,
    currency: item.currency || 'SAR',
    size: item.size || '',
    up,
  }));
  return a;
}

function flyerCard(listing, up) {
  const offer = listing.offer;
  // A div with button semantics, NOT a <button>: the card carries its own
  // Add-to-Cart <button> and buttons cannot nest. Same keyboard contract.
  const card = el('div', 'card card-flyer');
  card.setAttribute('role', 'button');
  card.tabIndex = 0;
  const displayName = listing.name;
  card.title = t('market.flyerCardTitle', { name: displayName });

  // Watch bell: the flyer offer itself is the watched product's anchor.
  const bell = el('button', 'card-watch', '🔔');
  bell.type = 'button';
  bell.title = t('market.watchCross');
  bell.setAttribute('aria-label', t('market.watchAria', { name: displayName }));
  bell.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    openFlyerWatch(offer, displayName);
  });
  card.appendChild(cardTop(offer, [bell, cartButton(displayName, flyerCartEntry(offer))]));
  card.appendChild(cardImage(offer.imageUrl, displayName));
  card.appendChild(flyerCardBody(offer, displayName, { brand: listing.brand, up }));

  card.addEventListener('click', () => openProductCard(offer));
  card.addEventListener('keydown', (e) => {
    if (e.target !== card) return;
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      openProductCard(offer);
    }
  });
  return card;
}

// --- the factory -----------------------------------------------------------------
// createMarketplace(root, stores, query) renders the strip + grid into `root`
// and returns handles the search flow feeds as sources answer.
export function createMarketplace(root, stores, query = '', opts = {}) {
  const qFam = queryFamily(query);
  const freshFam = freshProduceIntent(query);
  const includeFlyers = opts.includeFlyers !== false;
  let sort = opts.sort === 'value' || opts.sort === 'featured' ? opts.sort : 'price';
  const onSort = typeof opts.onSort === 'function' ? opts.onSort : () => {};
  // Sources strip: ONE line of chips — each store's logo and its count, plus
  // one chip for this week's flyer offers. The store name and any detail (no
  // matches, unavailable, related/hidden counts) live in the tooltip and the
  // accessible name, so the visible chip stays logo + number.
  const strip = el('div', 'sources-strip');
  const chips = new Map();
  const setChipState = (c, text, detail = text, notes = []) => {
    c.state.textContent = text;
    const label = [c.label, detail, ...notes].filter(Boolean).join(' · ');
    c.chip.title = label;
    c.chip.setAttribute('aria-label', label);
  };
  for (const s of stores) {
    const chip = el('span', 'src-chip is-loading');
    chip.appendChild(storeIcon(s.id));
    const state = el('span', 'src-state');
    chip.appendChild(state);
    // Interactive retailer filter: the chip toggles this store as the sole
    // view. Reachable by keyboard.
    chip.setAttribute('role', 'button');
    chip.tabIndex = 0;
    chip.setAttribute('aria-pressed', 'false');
    // A blocked store the owner's own browser can read: the chip opens
    // "use my browser" instead (there is nothing to filter to).
    const activate = () => {
      if (chip.classList.contains('is-blocked') && RELAY_STORES.has(s.id)) openRelayDialog(s.id);
      else toggleStoreFilter(s.id);
    };
    chip.addEventListener('click', activate);
    chip.addEventListener('keydown', (ev) => {
      if (ev.key === 'Enter' || ev.key === ' ') {
        ev.preventDefault();
        activate();
      }
    });
    strip.appendChild(chip);
    const c = { chip, state, label: s.label };
    setChipState(c, '…', '');
    chips.set(s.id, c);
  }
  let flyerChip = null;
  let flyers = null;
  if (includeFlyers) {
    flyerChip = el('span', 'src-chip src-chip-flyers is-loading');
    flyerChip.appendChild(storeIcon('brochures'));
    const flyerState = el('span', 'src-state');
    flyerChip.appendChild(flyerState);
    flyers = { chip: flyerChip, state: flyerState, label: t('market.weeklyFlyers') };
    setChipState(flyers, '…', '');
    // Interactive filter, consistent with the store chips: toggles the view to
    // this week's flyer offers only. Reachable by keyboard.
    flyerChip.setAttribute('role', 'button');
    flyerChip.tabIndex = 0;
    flyerChip.setAttribute('aria-pressed', 'false');
    flyerChip.addEventListener('click', () => toggleStoreFilter(FLYERS_FILTER));
    flyerChip.addEventListener('keydown', (ev) => {
      if (ev.key === 'Enter' || ev.key === ' ') {
        ev.preventDefault();
        toggleStoreFilter(FLYERS_FILTER);
      }
    });
    // This week's flyers lead the strip (the owner's order, 2026-11-16).
    strip.prepend(flyerChip);
  }
  root.appendChild(strip);

  // The grid.
  const section = el('section', 'market');
  const head = el('div', 'market-head');
  head.appendChild(el('span', 'market-title', opts.title || t('market.allOffers')));
  const count = el('span', 'market-count', '…');
  head.appendChild(count);
  // Ranking explainer (A): one honest line that the grid is grouped by match
  // quality first, then priced within — so a pricier exact product above a
  // cheaper look-alike reads as intended, not as a broken price sort.
  const subnote = el('div', 'market-subnote');
  head.appendChild(subnote);

  // Ranking control (milestone objective 1): switch the grid between "Lowest
  // price" (default) and "Best value" (price per comparable unit). A11y: a radio
  // group so it reads as one control with two mutually-exclusive options.
  const sortWrap = el('div', 'sort-toggle');
  sortWrap.setAttribute('role', 'radiogroup');
  sortWrap.setAttribute('aria-label', t('market.rankBy'));
  const sortButtons = {};
  const SORTS = [
    ['price', t('market.lowestPrice')],
    ['value', t('market.bestValue')],
    ['featured', t('market.featured')],
  ];
  for (const [mode, label] of SORTS) {
    const b = el('button', 'sort-opt', label);
    b.type = 'button';
    b.setAttribute('role', 'radio');
    b.dataset.sort = mode;
    b.setAttribute('aria-checked', String(sort === mode));
    b.classList.toggle('is-active', sort === mode);
    b.addEventListener('click', () => {
      if (sort === mode) return;
      sort = mode;
      for (const [m, btn] of Object.entries(sortButtons)) {
        const on = m === mode;
        btn.setAttribute('aria-checked', String(on));
        btn.classList.toggle('is-active', on);
      }
      onSort(mode);
      render();
    });
    sortButtons[mode] = b;
    sortWrap.appendChild(b);
  }
  head.appendChild(sortWrap);
  section.appendChild(head);
  // The sizes found, to see one of them alone (sizeChips.js).
  const sizeRow = el('div', 'pick-row size-row');
  let sizesAt = 0; // how far it is scrolled, noted here because asking costs a layout
  sizeRow.addEventListener('scroll', () => { sizesAt = sizeRow.scrollLeft; }, { passive: true });
  sizeRow.setAttribute('role', 'group');
  sizeRow.setAttribute('aria-label', t('market.sizes'));
  sizeRow.hidden = true;
  section.appendChild(sizeRow);
  const body = el('div', 'market-body');
  const skeleton = el('div', 'results-grid');
  for (let i = 0; i < 4; i++) {
    const c = el('div', 'skeleton-card');
    c.innerHTML = '<div class="sk-img sk"></div><div class="sk-line sk"></div><div class="sk-line sk"></div>';
    skeleton.appendChild(c);
  }
  body.appendChild(skeleton);
  section.appendChild(body);
  root.appendChild(section);

  // What the list is made of. Each part stays and is only refilled, and a card is
  // drawn once and then moved: its picture never loads twice, and a name that was
  // opened stays open while the stores are still answering.
  const grid = el('div', 'results-grid');
  const note = el('div', 'store-note');
  const showAll = el('button', 'show-all');
  showAll.type = 'button';
  showAll.addEventListener('click', () => {
    expanded = !expanded;
    render();
  });
  const relatedBox = el('details', 'related-results');
  const relatedHead = el('summary', 'related-summary');
  const relatedGrid = el('div', 'results-grid');
  relatedBox.append(relatedHead, el('p', 'related-note', t('market.relatedNote')), relatedGrid);
  let relatedNow = [];
  const drawRelated = () => { if (relatedBox.open) place(relatedGrid, relatedNow.map(cardFor)); };
  relatedBox.addEventListener('toggle', drawRelated); // nobody pays for a list they did not open

  const drawnCards = new Map(); // entry -> { card, up }
  let misread = new Set();
  function cardFor(e) {
    // A price per unit that cannot be right is not shown.
    const up = misread.has(e) ? null : entryUnit(e);
    const held = drawnCards.get(e);
    if (held && held.up === up) {
      if (!held.card.isConnected) queueTitleSync(held.card.querySelector('.card-title'));
      return held.card;
    }
    const card = e.kind === 'online' ? onlineCard(e.store, e.it, up) : flyerCard(e.listing, up);
    // Featured LEARNING (featured.js): every real engagement with a card —
    // open, add-to-cart, watch — strengthens this query's relationship with
    // the chosen product's signals/brand. Capture-phase so inner buttons
    // count too; ranking-only, never touches the entry or product data.
    card.addEventListener(
      'click',
      () => recordChoice(query, entryText(e), e.kind === 'online' ? e.it.brand : ''),
      { capture: true },
    );
    drawnCards.set(e, { card, up });
    return card;
  }

  const pool = [];
  let expanded = false;
  let finished = false;
  // Retailer view-filter (Feature 1): a single selected store id, or null for
  // all. Purely a view reducer over the already-ranked+deduped pool — it never
  // triggers a search, re-ranks, or mutates any entry.
  let activeStore = null;
  let activeSize = null; // the same, for a size: { unit, amount }
  let sizesDrawn = '';

  // Toggle the retailer view-filter. Selecting the already-active store clears
  // it (back to all). Stores that contributed no entries aren't selectable.
  function toggleStoreFilter(id) {
    if (activeStore !== id && !pool.some((e) => entryMatchesFilter(e, id))) return;
    activeStore = activeStore === id ? null : id;
    expanded = false; // a freshly-scoped list starts collapsed
    render();
  }

  function pickSize(choice) {
    activeSize = choice;
    expanded = false;
    render();
  }

  // Redrawn only when it changed, so it keeps its place sideways while the
  // stores are still answering.
  function drawSizes(choices) {
    const isPicked = (c) => Boolean(activeSize) && isOfSize({ unit: c.unit, each: c.amount, total: c.amount }, activeSize);
    const state = JSON.stringify([choices, activeSize]);
    if (state === sizesDrawn) return;
    sizesDrawn = state;
    sizeRow.hidden = choices.length < 2 && !activeSize;
    const chip = (text, count, on, choice) => {
      const btn = el('button', `pick${on ? ' is-active' : ''}`);
      btn.type = 'button';
      btn.setAttribute('aria-pressed', String(on));
      btn.appendChild(el('span', null, text));
      if (count) btn.appendChild(el('span', 'pick-count', String(count)));
      btn.addEventListener('click', () => pickSize(on ? null : choice));
      return btn;
    };
    const at = sizesAt;
    sizeRow.replaceChildren(
      chip(t('market.allSizes'), 0, !activeSize, null),
      ...choices.map((c) => chip(sizeText(c), c.count, isPicked(c), c)),
    );
    if (at) sizeRow.scrollLeft = at;
  }

  // Featured's per-render context: the expected market price comes from the
  // PRIMARY matches only (a look-alike's price must not skew what "a banana
  // costs"), learned preferences are re-read so a tap refines the next render.
  function buildFeaturedContext() {
    const multiWord = queryTokens(query).length > 1;
    const primary = pool.filter(
      (e) => stageBand(entryStage(e, query), multiWord, 'primary') >= (multiWord ? 2 : 4),
    );
    return featuredContext(query, primary.map(entryPrice));
  }

  // Stores that answer together share one redraw. After the first one it comes twice
  // a second at most, and never under the thumb. New offers take their places while
  // the first row is in sight. A shopper who has read on keeps the list as it is: they
  // are told once, two seconds later or when every store has answered, and find the new
  // ones further up.
  let redrawDue = 0;
  let drawnAt = -Infinity;
  let undrawn = false; // offers came since the last drawing
  let heldSince = 0;
  let told = false;
  // What stays fixed above the results: the bar, and on Search its field.
  const topbar = document.querySelector('.topbar');
  const form = document.getElementById('search-form');
  const edge = () => Math.max(...[form, topbar].map((bar) => bar?.getBoundingClientRect().bottom || 0));
  const hasReadOn = () => {
    const first = grid.firstElementChild?.getBoundingClientRect();
    return Boolean(first?.height) && first.top + first.height / 2 < edge();
  };
  function renderSoon() {
    if (redrawDue) return;
    const wait = Math.max(80, 500 - (performance.now() - drawnAt));
    redrawDue = setTimeout(() => whenStill(arrived), wait);
  }
  function arrived() {
    const shown = [...grid.children];
    const sameTop = () => {
      const { asked } = ranked();
      return shown.every((card, i) => asked[i] && drawnCards.get(asked[i])?.card === card);
    };
    if (!undrawn || !hasReadOn() || sameTop()) {
      render();
      return;
    }
    redrawDue = 0;
    if (told) return;
    heldSince ||= performance.now();
    if (!finished && performance.now() - heldSince < 2000) {
      setTimeout(renderSoon, 500);
      return;
    }
    told = true;
    toast(t('deal.moreFound'), {
      action: t('deal.show'),
      ms: 6000,
      onAction: () => {
        window.scrollTo(0, head.getBoundingClientRect().top + window.scrollY - edge());
        render();
      },
    });
  }
  new IntersectionObserver((entries) => {
    if (entries.at(-1).isIntersecting && undrawn) renderSoon();
  }).observe(head);

  // The search engine produces the ranked list; the store and the size picked only
  // reduce which entries are shown. -> what was asked for and what is only related,
  // best first; the unit it was ranked by; the sizes to choose from
  function ranked() {
    const multiWord = queryTokens(query).length > 1;
    const band = (e) => entryBand(e, qFam, freshFam);
    const isAsked = (e) => isPrimaryPriceTier(entryStage(e, query), multiWord, band(e), qFam);
    // A price per unit that cannot be right is neither ranked nor shown.
    misread = misreadUnits(pool, { isAsked, unitOf: entryUnit });
    const kinship = (a, b) => band(b) - band(a);
    const { order: ordered, unit: valueUnit } = sort === 'value'
      ? bestValueFirst(pool, {
          isAsked,
          unitOf: entryUnit,
          wrong: misread,
          kinship,
          closeness: (a, b) => entryStage(b, query) - entryStage(a, query) || kinship(a, b),
          byPrice: priceKey,
        })
      : { order: [...pool].sort(makeComparator(query, qFam, freshFam, sort, sort === 'featured' ? buildFeaturedContext() : null)) };
    const view = activeStore ? ordered.filter((e) => entryMatchesFilter(e, activeStore)) : ordered;
    let asked = [];
    let related = [];
    for (const e of view) {
      (e.related || matchBadge(e, query, qFam, freshFam).cls === 'related' ? related : asked).push(e);
    }
    const ofSize = (e) => isOfSize(entrySize(e), activeSize);
    // Another store may not have the size picked: then its whole list shows.
    if (activeSize && !asked.some(ofSize)) activeSize = null;
    const sizes = sizeChoices(asked.map(entrySize));
    if (activeSize) {
      asked = asked.filter(ofSize);
      related = related.filter(ofSize);
    }
    return { asked, related, valueUnit, sizes };
  }

  function render() {
    clearTimeout(redrawDue);
    redrawDue = 0;
    if (pool.length) drawnAt = performance.now();
    undrawn = false;
    const { asked, related, valueUnit, sizes } = ranked();
    for (const [sid, c] of chips) {
      const has = pool.some((e) => entryStoreId(e) === sid);
      const on = activeStore === sid;
      c.chip.classList.toggle('is-filterable', has);
      c.chip.classList.toggle('is-active', on);
      c.chip.setAttribute('aria-pressed', String(on));
    }
    if (flyerChip) {
      const hasFlyers = pool.some((e) => e.kind === 'flyer');
      const flyersOn = activeStore === FLYERS_FILTER;
      flyerChip.classList.toggle('is-filterable', hasFlyers);
      flyerChip.classList.toggle('is-active', flyersOn);
      flyerChip.setAttribute('aria-pressed', String(flyersOn));
    }
    drawSizes(sizes);
    count.textContent = String(asked.length);
    subnote.textContent =
      valueUnit
        ? t(`market.cheapestPer.${valueUnit}`)
        : sort === 'featured'
        ? t('market.sortedFeatured')
        : t('market.sortedPrice');
    subnote.hidden = finished && !asked.length;
    section.classList.toggle('is-by-value', Boolean(valueUnit));
    const parts = [];
    if (asked.length) {
      place(grid, (expanded ? asked : asked.slice(0, DEFAULT_VISIBLE)).map(cardFor));
      parts.push(grid);
      if (asked.length > DEFAULT_VISIBLE) {
        showAll.textContent = expanded ? t('market.showFewer') : t('market.showAll', { count: asked.length });
        showAll.setAttribute('aria-expanded', String(expanded));
        parts.push(showAll);
      }
    } else if (finished) {
      note.textContent = related.length
        ? t('market.nonePrimary')
        : activeStore ? t('market.noneFromStore') : t('market.noneAnywhere');
      parts.push(note);
    } else if (!related.length) parts.push(skeleton);
    relatedNow = related;
    if (relatedNow.length) {
      relatedHead.textContent = t('market.relatedResults', { count: relatedNow.length });
      drawRelated();
      parts.push(relatedBox);
    }
    place(body, parts);
  }

  return {
    // A store answered with its RELEVANT (ranked) items; `hidden` counts the
    // unrelated results that were filtered out — surfaced, never dumped.
    addOnline(store, items, hidden = 0, related = []) {
      for (const it of items) pool.push({ kind: 'online', store, it });
      for (const it of related) pool.push({ kind: 'online', store, it, related: true });
      undrawn ||= Boolean(items.length || related.length);
      const c = chips.get(store.id);
      if (c) {
        c.chip.classList.remove('is-loading');
        if (!items.length) c.chip.classList.add('is-empty');
        const notes = [];
        if (related.length) notes.push(t('market.relatedSource', { count: related.length }));
        if (hidden > 0) notes.push(tn('market.hidden', hidden));
        setChipState(c, String(items.length), items.length ? String(items.length) : t('market.state.noMatches'), notes);
      }
      renderSoon();
    },
    // `blocked`: the store refuses automated checks (Lulu) — said calmly,
    // since it is not an outage and retrying will not change it.
    failStore(store, bestEffort, blocked = false) {
      const c = chips.get(store.id);
      if (c) {
        c.chip.classList.remove('is-loading');
        c.chip.classList.add(blocked ? 'is-blocked' : 'is-failed');
        const note = blocked ? relayNote(store.id) : null;
        if (blocked && RELAY_STORES.has(store.id)) c.chip.classList.add('can-relay');
        setChipState(c, '–', blocked
          ? t('market.state.blocked')
          : bestEffort ? t('market.state.tempUnavailable') : t('market.state.unreachable'), note ? [note] : []);
      }
      renderSoon();
    },
    // This week's flyer offers (compare.js flyerListings — already gated);
    // branch/language duplicates of the same offer collapse to one card. Called
    // again, the newer answer takes the place of the one the phone had kept, and
    // an offer that reads the same in both keeps its card.
    setFlyers(listings) {
      if (!includeFlyers) return 0;
      const unique = dedupeFlyers(listings);
      const reads = (e) => JSON.stringify(e.listing.offer);
      const before = new Map(pool.filter((e) => e.kind === 'flyer').map((e) => [reads(e), e]));
      const online = pool.filter((e) => e.kind !== 'flyer');
      const flyerOffers = unique.map((listing) => {
        const entry = { kind: 'flyer', listing };
        const same = before.size ? before.get(reads(entry)) : null;
        if (same) return same;
        entry.related = matchBadge(entry, query, qFam, freshFam).cls === 'related';
        return entry;
      });
      const primaryCount = flyerOffers.filter((e) => !e.related).length;
      pool.splice(0, pool.length, ...online, ...flyerOffers);
      undrawn = true;
      flyerChip.classList.remove('is-loading');
      flyerChip.classList.toggle('is-empty', !primaryCount);
      setChipState(
        flyers,
        String(primaryCount),
        primaryCount ? t('market.state.offers', { count: primaryCount }) : t('market.state.noMatches'),
        unique.length > primaryCount ? [t('market.relatedSource', { count: unique.length - primaryCount })] : [],
      );
      renderSoon();
      return primaryCount;
    },
    flyersUnavailable() {
      if (!includeFlyers) return 0;
      flyerChip.classList.remove('is-loading');
      flyerChip.classList.add('is-empty');
      setChipState(flyers, '–', t('market.state.unavailable'));
      renderSoon();
      return 0;
    },
    finish() {
      finished = true;
      renderSoon();
    },
    get size() {
      return pool.length;
    },
  };
}
