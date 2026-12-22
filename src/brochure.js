// brochure.js — the frontend's thin, read-only client for the Brochure Engine
// (Pillar 2) and its Price History feature (Pillar 3). This is the ONE place the
// frontend learns about the Brochure Engine: its URL and its store ids. Price
// History is catalog-wide and QUERY-driven — any search query may have history.
//
// It mirrors the provider discipline (HANDOFF §7.2): all Brochure-Engine-specific
// knowledge lives here, so the Core, the generic UI, and the search providers
// stay untouched. It only READS the engine's public API — no new backend, no
// change to the existing architecture. Every function is best-effort and never
// throws: an unreachable engine simply means "no data".
//
//   Engine base:  https://brochure-engine.tamamoooo.workers.dev
//   GET /brochures                        -> { count, brochures: [BrochureDoc] }
//   GET /asset/<key>                      -> stored bytes (page images, meta.json, PDFs)
//   GET /prices?q=<query>                 -> { lowest, latest[], variants[], observations,
//                                             weeks, firstSeen, trend } (derived, stage-gated)

import { t } from './i18n.js';
import { getProfile } from './profile.js';
import { engineRead, engineHeld, engineOnce, engineAnew, SEARCHES } from './engineRead.js';
import { noteList } from './knownDeals.js';

const ENGINE_BASE = 'https://brochure-engine.tamamoooo.workers.dev';
const DAY = 24 * 3600000;

// Every store the Brochure Engine covers, in display order for the Brochures
// page. `search` is the corresponding live-search store id where one exists
// (the brochure provider "hyperpanda" ≡ the search provider "panda").
export const ENGINE_STORES = [
  { id: 'hyperpanda', label: 'Panda', color: '#16a34a', search: 'panda' },
  { id: 'lulu', label: 'Lulu', color: '#6366f1', search: 'lulu' },
  { id: 'tamimi', label: 'Tamimi', color: '#0ea5e9', search: 'tamimi' },
  { id: 'danube', label: 'Danube', color: '#ef4444', search: 'danube' },
  { id: 'othaim', label: 'Othaim', color: '#0d9488', search: null },
  { id: 'carrefour', label: 'Carrefour', color: '#2563eb', search: null },
  { id: 'nesto', label: 'Nesto', color: '#d97706', search: null },
  { id: 'farm', label: 'Farm', color: '#65a30d', search: null },
  { id: 'almadina', label: 'Al Madina', color: '#dc2626', search: null },
  { id: 'ramez', label: 'Ramez', color: '#7c3aed', search: null },
  { id: 'cityflower', label: 'City Flower', color: '#db2777', search: null },
  { id: 'marksave', label: 'Mark & Save', color: '#0891b2', search: null },
  { id: 'amarket', label: 'A Market', color: '#4f46e5', search: null },
  { id: 'mkhazin', label: 'Mkhazin', color: '#ca8a04', search: null },
  { id: 'makkah', label: 'Makkah', color: '#059669', search: null },
  { id: 'prime', label: 'Prime', color: '#e11d48', search: null },
  { id: 'alwafa', label: 'Hyper Al Wafa', color: '#9333ea', search: null },
  { id: 'aljazera', label: 'AlJazera', color: '#b45309', search: null },
  // VIVA (2026-12-04): not on D4D — its weekly flyer is read from its own
  // Saudi site on the owner's PC (engine src/pcFlyer.js), with tap boxes and
  // offers like every other store.
  { id: 'viva', label: 'VIVA', color: '#d7141a', search: null },
  // Manuel was RETIRED (2026-07-03): dead on D4D since Sep 2025 with no
  // official offers page — an uncurrentable store is removed, never shown
  // stale (milestone rule). Its engine history rows remain in D1.
  // Grand Hyper was RETIRED the same way (2026-09-30): only expired flyers on
  // D4D since 23 Aug. Mkhazin (مخازن) took its place.
];
const ENGINE_STORE_BY_ID = Object.fromEntries(ENGINE_STORES.map((s) => [s.id, s]));
const REGION = 'central'; // the personal tool is Riyadh-scoped (HANDOFF §10)

export function storeLabel(id) {
  if (!id) return '';
  const s = ENGINE_STORE_BY_ID[id];
  return s ? s.label : id[0].toUpperCase() + id.slice(1);
}

// The engine store's chip color (for the unified marketplace's store badges);
// a neutral slate for stores without one.
export function storeColor(id) {
  const s = ENGINE_STORE_BY_ID[id];
  return s ? s.color : '#64748b';
}

// --- current brochures (the engine's is_current view) ------------------------
// A store may hold SEVERAL current brochures at once (the main weekly flyer
// plus smaller concurrent promos), so the cache keeps a LIST per store.
// Read through engineRead: the kept list shows at once, and `onFresh` gets the
// newer one when it differs. A store with nothing running keeps its last flyer
// in the list. Never throws; {} when there is no answer at all.
const flyersByStore = (data) => {
  const byStore = {};
  for (const b of data?.brochures || []) (byStore[`${b.store}:${b.region}`] ||= []).push(b);
  return byStore;
};
const flyerSet = (data) => data.brochures.map((b) => `${b.id} ${b.checksum} ${b.validTo}`).sort().join('\n');
const FLYERS = `${ENGINE_BASE}/brochures`;
const hasFlyers = (data) => Boolean(data?.brochures?.length);
export async function loadBrochures({ onFresh = null } = {}) {
  return flyersByStore(await engineRead(FLYERS, {
    valid: hasFlyers,
    heldFor: DAY,
    same: (a, b) => flyerSet(a) === flyerSet(b),
    onFresh: onFresh && ((data) => onFresh(flyersByStore(data))),
  }));
}

// --- validity ---------------------------------------------------------------
// A brochure is ACTIVE when its validity window includes today. Undated
// brochures (e.g. Othaim's PDF carries no dates) count as active while the
// engine marks them current. Dates are plain YYYY-MM-DD strings, so string
// comparison against today's local date is exact.
function todayYMD() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export function isActiveBrochure(b) {
  if (!b) return false;
  const today = todayYMD();
  if (b.validTo) return b.validTo >= today && (!b.validFrom || b.validFrom <= today);
  return !!b.isCurrent;
}

// Is this brochure an EXTERNAL link rather than an in-app viewable page set?
// The engine serves two kinds of current brochure, and the frontend stays
// source-agnostic: it never learns which aggregator or official source produced
// a brochure, only whether it is viewable inline (page images / a stored PDF)
// or a pointer to the store's official offers page (sourceType "link").
export function isExternalBrochure(b) {
  return !!(b && b.sourceType === 'link' && b.sourceUrl);
}

export function isPdfBrochure(b) {
  return !!(b && b.sourceType === 'pdf');
}

// --- assets (always served THROUGH the engine) -------------------------------
// The user never touches the original aggregator/store site. `key` is an object
// key like "brochures/lulu/central/2026-W27/page00.webp".
export function assetUrl(key) {
  return `${ENGINE_BASE}/asset/${key}`;
}

// The engine-served copy of a PDF brochure (stored during ingest, §11).
export function pdfAssetUrl(b) {
  if (!b || !b.storageKey) return null;
  return assetUrl(`brochures/${b.storageKey}/original.pdf`);
}

// The brochure's page images, served through the engine, for the in-app viewer.
// Reads the stored meta.json (which lists pages[]; the /brochures row omits
// them, HANDOFF §12.D.2). Returns { pages, title, validFrom, validTo } or null.
// Cached per brochure; a failed read is asked again. Never throws.
const pagesCache = new Map();
export function loadBrochurePages(b) {
  if (!b || !b.storageKey) return Promise.resolve(null);
  if (!pagesCache.has(b.storageKey)) {
    pagesCache.set(
      b.storageKey,
      fetch(assetUrl(`brochures/${b.storageKey}/meta.json`))
        .then((r) => (r.ok ? r.json() : null))
        .then((meta) => {
          if (!meta) return null;
          const ordered = (meta.pages || []).slice().sort((a, z) => a.index - z.index);
          const pages = ordered.map((p) => assetUrl(p.imageUrl));
          if (!pages.length) return null;
          // Aligned with pages[]: the aggregator page id an offer deep-links to
          // (null when the edition predates page-id capture), so the viewer can
          // open on the offer's own page. See openBrochureViewer.
          const pageIds = ordered.map((p) => (p.pageId != null ? String(p.pageId) : null));
          // Also aligned with pages[]: each page's ORIGINAL source index — the
          // key hotspot pages join on (ordinal position shifts when a source
          // page had no image, the index never does).
          const indices = ordered.map((p) => p.index);
          return { pages, pageIds, indices, title: meta.title, validFrom: meta.validFrom, validTo: meta.validTo };
        })
        .catch(() => null)
        .then((data) => {
          if (!data) pagesCache.delete(b.storageKey);
          return data;
        }),
    );
  }
  return pagesCache.get(b.storageKey);
}

// --- offer display-name cleanup -----------------------------------------------
// Engine offer names are OCR-derived and sometimes lead with flyer banner
// debris ("يوليو july ايام فقط days only برتقال…"). For DISPLAY (and for
// seeding the similar-products search) we trim leading banner/month/number
// tokens until a product-like token appears. Trim-from-the-front only — never
// drop words from inside a name — and fall back to the original when the trim
// would consume everything.
const NAME_DEBRIS = new Set([
  'offer', 'offers', 'deal', 'deals', 'only', 'day', 'days', 'till', 'until', 'weekly',
  'special', 'promo', 'promotion', 'price', 'prices', 'amazing', 'exciting', 'super',
  'mega', 'best', 'buy', 'save', 'free', 'now', 'new', 'sale', 'to', 'from', 'valid',
  'january', 'february', 'march', 'april', 'may', 'june', 'july', 'august',
  'september', 'october', 'november', 'december',
  'عرض', 'عروض', 'فقط', 'ايام', 'أيام', 'يوم', 'حتى', 'حتي', 'خصم', 'وفر', 'توفير',
  'مجانا', 'سعر', 'اسعار', 'أسعار', 'جديد', 'الان', 'الآن', 'تخفيضات',
  'يناير', 'فبراير', 'مارس', 'ابريل', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'اغسطس',
  'أغسطس', 'سبتمبر', 'اكتوبر', 'أكتوبر', 'نوفمبر', 'ديسمبر',
]);
export function cleanOfferName(name) {
  const words = String(name || '').trim().split(/\s+/).filter(Boolean);
  let start = 0;
  while (start < words.length) {
    const w = words[start].toLowerCase();
    if (NAME_DEBRIS.has(w) || /^\d/.test(w)) start += 1;
    else break;
  }
  const cleaned = words.slice(start).join(' ');
  return cleaned || words.join(' ');
}

// --- per-product tap targets (the ClickFlyer-style brochure experience) ------
// GET /brochures/hotspots?id= — for a held aggregator brochure, the engine
// serves each page's product tap-boxes (fractions of the page image) plus ALL
// of that flyer's structured offers keyed by offerId, in one response. The
// viewer overlays the boxes on its pages; tapping one opens the product sheet.
// Geometry is edition-immutable; the OFFERS are not while the flyer settles:
// products D4D sent without a price are priced by Vision over its first
// minutes (the owner's Rabea tea card, 2026-12-16, still had no price 20
// minutes after Claude had priced it). So a copy with a product still pending
// is asked for again after a minute, one with only refused products after ten
// (a reopen can still price them), and a fully priced one is kept for the
// session. `fresh` (a tap on an unpriced product) asks again after 15 s.
// Best-effort like every engine read: null just means "not tappable", and a
// failed second ask keeps the copy already held.
const hotspotsCache = new Map(); // id -> { at, keepMs, promise }
const HOTSPOTS_FRESH_MS = 15000;
export function hotspotsKeepMs(data) {
  const offers = data && data.offers ? Object.values(data.offers) : [];
  if (offers.some((o) => o && o.priceStatus === 'pending')) return 60000;
  if (offers.some((o) => o && !(Number(o.price) > 0))) return 600000;
  return Infinity;
}
export function loadHotspots(b, { fresh = false } = {}) {
  if (!b || !b.id || b.sourceType !== 'images') return Promise.resolve(null);
  const held = hotspotsCache.get(b.id);
  const age = held ? Date.now() - held.at : 0;
  if (!held || age > held.keepMs || (fresh && held.keepMs !== Infinity && age > HOTSPOTS_FRESH_MS)) {
    const entry = { at: Date.now(), keepMs: Infinity, promise: null };
    entry.promise = fetch(`${ENGINE_BASE}/brochures/hotspots?id=${encodeURIComponent(b.id)}`, held ? { cache: 'no-cache' } : undefined)
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        if (!j || !Array.isArray(j.pages) || !j.pages.length) return null;
        // index -> spots[], plus the offers join the product sheet renders.
        const spotsByIndex = new Map(j.pages.map((p) => [p.index, p.spots || []]));
        const data = { spotsByIndex, offers: j.offers || {}, note: j.note || '' };
        entry.keepMs = hotspotsKeepMs(data);
        return data;
      })
      .catch(() => null)
      .then((data) => data || (held ? held.promise : null));
    hotspotsCache.set(b.id, entry);
  }
  return hotspotsCache.get(b.id).promise;
}

// --- structured flyer offers (the price-comparison substrate) -----------------
// GET /offers?q= — per-product deals machine-extracted from the physical
// stores' current flyers (price, was-price, validity, product image crop,
// flyer deep-link). This is how the search page compares ONLINE prices with
// PHYSICAL-store flyer prices. Prices are aggregator-AI-extracted from flyer
// images (the engine's `note` repeats this), so the UI must keep the "from the
// flyer" framing and the click-through to the flyer itself. Held per query for
// the page session, like the two price histories below; a read the engine was
// too busy for is asked again and never remembered (engineRead.js). Never throws.
// With `onFresh` the answer is also kept on the phone for a day: the same search
// starts from it, and onFresh hands over the newer one when it differs.
const forQuery = (path, valid, more) => engineRead(`${ENGINE_BASE}${path}`, { valid, onPhone: false, ...more });
export async function searchOffers(query, limit = 50, { onFresh = null } = {}) {
  const q = (query || '').trim();
  if (!q) return null;
  const j = await forQuery(`/offers?q=${encodeURIComponent(q)}&limit=${limit}`, (doc) => Array.isArray(doc?.offers), onFresh && {
    onPhone: SEARCHES,
    heldFor: 24 * 3600000,
    same: (a, b) => JSON.stringify(a.offers) === JSON.stringify(b.offers),
    onFresh,
  });
  return j?.offers.length ? j : null;
}

// The D4D flyer id embedded in a held brochure's provenance URL. This is data
// lineage only: the URL is never returned as a browsing destination.
export function brochureFlyerRef(b) {
  const m = /\/offers\/[^/]+\/(\d+)(?:\/|$)/.exec(String((b && b.sourceUrl) || ''));
  return m ? m[1] : null;
}

// The held brochure a flyer offer belongs to, so a click can open the in-app
// viewer. A store may publish several concurrent flyers, and the /offers feed
// carries a mix of edition strings — some exact, some null. Resolve only with
// offer-level evidence. A different brochure from the same store is NOT a
// fallback: that was the page-1 bug, because store identity does not prove that
// the selected product is present in that brochure.
export async function brochureForOffer(offer) {
  if (!offer || !offer.store) return null;
  const listOf = (byStore) => byStore[`${offer.store}:${offer.region || REGION}`] || [];
  let list = listOf(await loadBrochures());
  // An offer newer than the list on the phone: its flyer is only in a newer one.
  if (offer.brochureId && !list.some((b) => b.id === offer.brochureId)) {
    const newer = await engineAnew(FLYERS, { valid: hasFlyers });
    if (newer) list = listOf(flyersByStore(newer));
  }
  if (!list.length) return null;

  // 1. Strong database linkage — the exact downloaded brochure id stamped
  //    only after ingest verified the offer's stored page.
  if (offer.brochureId) {
    const exactId = list.find((b) => b.id === offer.brochureId);
    if (exactId) return exactId;
  }

  // 2. Legacy exact edition — retained during the schema rollout.
  if (offer.edition) {
    const exact = list.find((b) => b.edition === offer.edition);
    if (exact) return exact;
  }

  // 3. Same aggregator flyer by provenance. Primary brochures use a plain
  //    weekly edition (e.g. "2026-W30"), so checking only an edition suffix
  //    misses them when an older offer row has no edition stamp.
  if (offer.flyerRef) {
    const ref = String(offer.flyerRef);
    const suffix = `-${ref}`;
    const byFlyer = list.find(
      (b) => brochureFlyerRef(b) === ref || (b.edition && b.edition.endsWith(suffix)),
    );
    if (byFlyer) return byFlyer;
  }

  // 4. The brochure whose page set actually contains the offer's page — the
  //    authoritative page↔brochure link, robust to a null/stale edition.
  if (offer.pageRef != null) {
    const ref = String(offer.pageRef);
    for (const b of list) {
      const data = await loadBrochurePages(b).catch(() => null);
      if (data && Array.isArray(data.pageIds) && data.pageIds.includes(ref)) return b;
    }
  }

  // No exact held flyer. Do not substitute an unrelated local brochure and do
  // not expose the aggregator URL as a browsing fallback.
  return null;
}

// Resolve an offer all the way to a VERIFIED local page before navigation.
// pageRef is the first path; hotspot geometry is the recovery path for held
// editions whose meta.json predates page-id capture. Null means the exact local
// flyer/page is unavailable, so callers must not open page 1 or D4D.
export async function localLandingForOffer(offer) {
  const brochure = await brochureForOffer(offer);
  if (!brochure || brochure.sourceType !== 'images') return null;

  // The places of its products are asked for along with the pages (the viewer
  // draws them), but an offer that names its page need not wait for them.
  const places = loadHotspots(brochure).catch(() => null);
  const pages = await loadBrochurePages(brochure).catch(() => null);
  if (!pages || !pages.pages.length) return null;

  const targetPageId = offer.pageRef != null ? String(offer.pageRef) : null;
  if (Number.isInteger(offer.pageIndex) && pages.indices.includes(offer.pageIndex)) {
    return {
      brochure,
      targetPageId,
      targetPageIndex: offer.pageIndex,
      targetOfferId: offer.offerId,
    };
  }
  if (targetPageId && Array.isArray(pages.pageIds)) {
    const rendered = pages.pageIds.indexOf(targetPageId);
    if (rendered >= 0) {
      return {
        brochure,
        targetPageId,
        targetPageIndex: pages.indices[rendered],
        targetOfferId: offer.offerId,
      };
    }
  }

  const hotspots = await places;
  if (hotspots && offer.offerId != null) {
    const id = String(offer.offerId);
    for (const [pageIndex, spots] of hotspots.spotsByIndex) {
      if ((spots || []).some((spot) => String(spot.offerId) === id)) {
        return {
          brochure,
          targetPageId,
          targetPageIndex: pageIndex,
          targetOfferId: offer.offerId,
        };
      }
    }
  }

  return null;
}

// --- Browse (the product-discovery pillar, BROWSE-DESIGN.md) -------------------
// GET /browse — the market floor in one payload: canonical departments/aisles
// with live-offer counts plus the Biggest Drops rail (the substrate changes
// 3×/week; the engine edge-caches it too). GET /browse/offers — the universal
// listing behind every Browse node. Both go through engineRead.js: a busy
// engine is asked again, a failure is never kept, and the last answer is shown
// at once on the next visit while a newer one loads (`onFresh` tells the page).
// Best-effort like every engine read: null just means "Browse is resting".
// Cache-key bump for the 2026-08-07 brand-count dedupe. The Worker correctly
// serves the new summary, but Cache API entries created by the previous Worker
// version can survive a code deployment until their one-hour TTL expires.
// Versioning this read makes the corrected counts visible immediately while
// preserving the normal edge + session caching behaviour afterwards.
const BROWSE_SUMMARY_CACHE_VERSION = '2026-10-23-price-size-binding-v1';
const SUMMARY = `${ENGINE_BASE}/browse?v=${encodeURIComponent(BROWSE_SUMMARY_CACHE_VERSION)}`;
const isSummary = (j) => Array.isArray(j?.departments);
export function loadBrowseSummary({ onFresh = null } = {}) {
  return engineRead(SUMMARY, {
    valid: isSummary,
    heldFor: 7 * DAY, // counts and names only: last week's still read right
    lastResort: 7 * DAY,
    same: (a, b) => a.asOf === b.asOf,
    onFresh,
  });
}

// params: { dept?, aisle?, brand?, rail?, store?, sort?, limit?, offset? } —
// canonical ids only (the engine owns the provider-category mapping).
// ⚠️ `brand` MUST stay in the whitelist below: its omission was the Browse V1
// bug where every brand page silently showed the GLOBAL listing (V1.1 audit).
const sameOffers = (a, b) => a.offers.length === b.offers.length
  && a.offers.every((o, i) => o.id === b.offers[i].id && o.price === b.offers[i].price && o.oldPrice === b.offers[i].oldPrice);
const isList = (j) => Array.isArray(j?.offers);
function browseUrl(params) {
  const qs = new URLSearchParams();
  for (const k of ['dept', 'aisle', 'brand', 'rail', 'store', 'sort', 'limit', 'offset']) {
    if (params[k] != null && params[k] !== '') qs.set(k, params[k]);
  }
  qs.set('v', BROWSE_SUMMARY_CACHE_VERSION);
  return `${ENGINE_BASE}/browse/offers?${qs}`;
}

// Each list read says what stands at the top of the narrower ones (knownDeals.js).
function noted(params, data) {
  noteList(params, data?.offers);
  return data;
}

// A kept list is shown at once whatever the day it is from (up to three), and
// replaced quietly: the lists leave out what has ended since.
export async function browseOffers(params = {}, { onFresh = null, wanted = undefined } = {}) {
  return noted(params, await engineRead(browseUrl(params), {
    valid: isList, heldFor: 3 * DAY, same: sameOffers, wanted, onFresh: (data) => { noted(params, data); onFresh?.(data); },
  }));
}

// The same lists before anyone opens them (readAhead.js): the one held since at
// most a day, without asking; and the one asked for once. -> null when there is none
export const browseOffersHeld = async (params) => noted(params, await engineHeld(browseUrl(params)));
export const browseOffersOnce = async (params) => noted(params, await engineOnce(browseUrl(params), { valid: isList }));

// --- Price alerts (engine Price Alert v5, /price-alerts) ----------------------
// A watch = "tell me when this exact product (brand, variant, item size) costs
// at most my target PER ITEM, in any pack, at any store or flyer". The engine
// indexes the stores when a watch is made, checks at 07:00/19:00 Riyadh, reads
// new flyer offers within minutes, and keeps the answers the owner gives.
//
// PROFILE-SCOPED: every call carries this browser's profile id; the engine
// never shows or touches another profile's watches. Thin, never-throwing
// clients: null / { error } when the engine is unreachable.

// A local preview (localhost only) may test against the staging engine:
// localStorage 'lsa.dev.priceAlertsEngine' = https://<name>.workers.dev.
// A deployed page always uses the production engine.
function previewEngine() {
  try {
    if (!['localhost', '127.0.0.1'].includes(location.hostname)) return null;
    const v = localStorage.getItem('lsa.dev.priceAlertsEngine');
    return v && /^https:\/\/[a-z0-9-]+\.[a-z0-9-]+\.workers\.dev$/.test(v) ? v : null;
  } catch {
    return null;
  }
}
export const PRICE_ALERTS_ENGINE = previewEngine() || ENGINE_BASE;

const profileId = () => getProfile().id;
const paUrl = (path, params = {}) => {
  const q = new URLSearchParams({ ...params, profile: profileId() });
  return `${PRICE_ALERTS_ENGINE}${path}?${q}`;
};
async function paFetch(path, { method = 'GET', params = {}, body = null } = {}) {
  try {
    const r = await fetch(paUrl(path, params), {
      method,
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
    const j = await r.json().catch(() => ({}));
    return r.ok ? j : { ...j, error: j.error || `HTTP ${r.status}`, status: r.status };
  } catch {
    return { error: t('pa.unreachable'), status: 0 };
  }
}

// { watches, alerts, questions, unseen, max, push } or { error }.
export const priceAlerts = () => paFetch('/price-alerts');
// What the dialog shows first: { item, itemLabel, pack, price, todayEach, suggested, existing }.
export const previewPriceAlert = (body) => paFetch('/price-alerts/preview', { method: 'POST', body });
// body: { listing, provider, targetEach, closePct?, searchExtra?, query? } → { watch } | { error, suggested? }
export const createPriceAlert = (body) => paFetch('/price-alerts', { method: 'POST', body });
// fields: { targetEach?, status?: 'active'|'paused', closePct?, searchExtra? }
export const updatePriceAlert = (id, fields) => paFetch('/price-alerts', { method: 'PATCH', params: { id }, body: fields });
export const deletePriceAlert = (id) => paFetch('/price-alerts', { method: 'DELETE', params: { id } });
// group: match | unsure | reject → { listings, total, counts }
export const priceAlertListings = (id, group = 'match', offset = 0) =>
  paFetch('/price-alerts/listings', { params: { id, group, offset: String(offset) } });
// The owner's answer: "this is it" / "not this" (final, kept by the engine).
export const answerPriceAlert = (id, key, answer, question = null) =>
  paFetch('/price-alerts/answer', { method: 'POST', params: { id }, body: { key, answer, question } });
export const markPriceAlertsSeen = (ids = null) => paFetch('/price-alerts/seen', { method: 'POST', body: { ids } });
export const hidePriceAlert = (eventId) => paFetch('/price-alerts/hide', { method: 'POST', params: { event: eventId } });
export const checkPriceAlert = (id) => paFetch('/price-alerts/check', { method: 'POST', params: { id } });
// Lulu and Carrefour refuse servers; the owner's own Chrome reads them when the
// owner presses Check now (priceAlertBrowser.js). The plan gives each active
// watch's search words: { stores, max, watches: [{ id, queries }] }. A post is
// one store's readings for one watch, body { store, complete, listings }; the
// engine judges them as it judges any store's → { counts, alerted, best }.
export const priceAlertObservePlan = () => paFetch('/price-alerts/observe');
export const observePriceAlert = (id, body) => paFetch('/price-alerts/observe', { method: 'POST', params: { id }, body });
// Web Push (opt-in, payload-free): the engine's public key, then the subscription.
export const priceAlertPushKey = () => paFetch('/price-alerts/push-key');
export const subscribePriceAlerts = (subscription) => paFetch('/price-alerts/push', { method: 'POST', body: { subscription } });
export const unsubscribePriceAlerts = (endpoint) => paFetch('/price-alerts/push', { method: 'DELETE', body: { endpoint } });
// Linking another device: this device makes a code; the other enters it.
export const priceAlertLinkCode = () => paFetch('/price-alerts/link', { method: 'POST' });
export async function joinPriceAlertLink(code, move) {
  try {
    const r = await fetch(`${PRICE_ALERTS_ENGINE}/price-alerts/link/join`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ profileId: profileId(), code, move: Boolean(move) }),
    });
    const j = await r.json().catch(() => ({}));
    return r.ok ? j : { error: j.error || `HTTP ${r.status}` };
  } catch {
    return { error: t('pa.unreachable') };
  }
}

// --- lowest value recorded (brochure card) -----------------------------------
// Every saved flyer price for a query, priced per kg / L / piece by the engine
// (GET /prices/lines). The card keeps the same-product lines and picks the
// lowest (viewer/valueHistory.js). Null when the engine is unreachable: a
// missing history never breaks the card.
export async function valueLinesForQuery(query) {
  const q = (query || '').trim().toLowerCase();
  if (!q) return null;
  return forQuery(`/prices/lines?q=${encodeURIComponent(q)}&limit=2000`, (doc) => Array.isArray(doc?.offers));
}

// --- price history (Pillar 3, read-only) -------------------------------------
// The full price picture for ANY query — the engine derives it from the
// catalog-wide, offers-harvested history (stage-gated to the query's best
// match band, grouped per size/variant). Null when nothing is recorded yet or
// the engine is unreachable (missing history must never break the search).
export async function pricesForQuery(query) {
  const q = (query || '').trim().toLowerCase();
  if (!q) return null;
  const j = await forQuery(`/prices?q=${encodeURIComponent(q)}`, (doc) => doc && typeof doc === 'object');
  if (!(j?.observations > 0)) return null;
  return {
    lowest: j.lowest || null,
    latest: Array.isArray(j.latest) ? j.latest : [],
    variants: Array.isArray(j.variants) ? j.variants : [],
    observations: j.observations,
    weeks: j.weeks || 0,
    firstSeen: j.firstSeen || null,
    trend: j.trend || null,
  };
}
