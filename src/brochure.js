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
//   GET /brochures/history?store=&region= -> all editions, newest first
//   GET /asset/<key>                      -> stored bytes (page images, meta.json, PDFs)
//   GET /prices?q=<query>                 -> { lowest, latest[], variants[], observations,
//                                             weeks, firstSeen, trend } (derived, stage-gated)

import { t } from './i18n.js';
import { getProfile } from './profile.js';

const ENGINE_BASE = 'https://brochure-engine.tamamoooo.workers.dev';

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

// Search-store id -> the brochure provider { store, region } it corresponds to.
// Only stores that exist in BOTH engines map; amazon and noon have no brochure
// provider, so they simply get no flyer link.
const BROCHURE_STORE = {};
for (const s of ENGINE_STORES) {
  if (s.search) BROCHURE_STORE[s.search] = { store: s.id, region: REGION };
}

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
// Fetched once and cached for the page session (they change weekly, so a single
// fetch per visit keeps the engine polled gently). Never throws.
let brochuresPromise = null;
export function loadBrochures() {
  if (!brochuresPromise) {
    brochuresPromise = fetch(`${ENGINE_BASE}/brochures`)
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        const byStore = {};
        for (const b of (j && j.brochures) || []) {
          const key = `${b.store}:${b.region}`;
          (byStore[key] = byStore[key] || []).push(b);
        }
        return byStore;
      })
      .catch(() => ({}));
  }
  return brochuresPromise;
}

// Order brochures for display, MAIN WEEKLY FLYER FIRST — never prefer a 1-page
// promo over the main brochure: active before inactive, in-app viewable before
// external links, then most pages (from the cached meta.json, which the covers
// and viewer need anyway), then the latest validTo. Never throws.
export async function orderBrochures(brochures) {
  const scored = await Promise.all(
    (brochures || []).map(async (b) => {
      let pages = 0;
      if (!isExternalBrochure(b)) {
        const data = await loadBrochurePages(b);
        pages = data ? data.pages.length : 0;
      }
      return { b, pages };
    }),
  );
  scored.sort(
    (a, z) =>
      (isActiveBrochure(z.b) ? 1 : 0) - (isActiveBrochure(a.b) ? 1 : 0) ||
      (isExternalBrochure(a.b) ? 1 : 0) - (isExternalBrochure(z.b) ? 1 : 0) ||
      z.pages - a.pages ||
      (z.b.validTo || '').localeCompare(a.b.validTo || ''),
  );
  return scored.map((s) => s.b);
}

// The BEST current brochure for a SEARCH store id (the one the search page's
// flyer chip shows), or null if that store has none.
export async function brochureForStore(searchStoreId) {
  const map = BROCHURE_STORE[searchStoreId];
  if (!map) return null;
  const byStore = await loadBrochures();
  const list = byStore[`${map.store}:${map.region}`] || [];
  if (!list.length) return null;
  return (await orderBrochures(list))[0];
}

// --- edition history (the Brochures page's substrate) ------------------------
// All editions the engine holds for one store, newest first. Cached per store
// per page session. Never throws.
const historyCache = new Map();
export function loadStoreEditions(storeId, region = REGION) {
  const key = `${storeId}:${region}`;
  if (!historyCache.has(key)) {
    historyCache.set(
      key,
      fetch(`${ENGINE_BASE}/brochures/history?store=${storeId}&region=${region}`)
        .then((r) => (r.ok ? r.json() : null))
        .then((j) => ((j && j.brochures) || []))
        .catch(() => []),
    );
  }
  return historyCache.get(key);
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

// Whole days until a brochure expires: 0 = ends today, null = undated.
export function daysLeft(b) {
  if (!b || !b.validTo) return null;
  const ms = new Date(`${b.validTo}T23:59:59`) - new Date();
  if (Number.isNaN(ms)) return null;
  return Math.max(0, Math.floor(ms / 86400000));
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
// Cached per brochure. Never throws.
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
        .catch(() => null),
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

// The first page image (the brochure "cover") for card thumbnails, or null
// (PDF and link brochures have no page images).
export async function loadBrochureCover(b) {
  const data = await loadBrochurePages(b);
  return data && data.pages.length ? data.pages[0] : null;
}

// --- structured flyer offers (the price-comparison substrate) -----------------
// GET /offers?q= — per-product deals machine-extracted from the physical
// stores' current flyers (price, was-price, validity, product image crop,
// flyer deep-link). This is how the search page compares ONLINE prices with
// PHYSICAL-store flyer prices. Prices are aggregator-AI-extracted from flyer
// images (the engine's `note` repeats this), so the UI must keep the "from the
// flyer" framing and the click-through to the flyer itself. Cached per query
// for the page session. Never throws.
const offersCache = new Map();
export function searchOffers(query, limit = 50) {
  const q = (query || '').trim();
  if (!q) return Promise.resolve(null);
  const key = `${q}:${limit}`;
  if (!offersCache.has(key)) {
    if (offersCache.size > 20) offersCache.clear(); // tiny session cache
    offersCache.set(
      key,
      fetch(`${ENGINE_BASE}/offers?q=${encodeURIComponent(q)}&limit=${limit}`)
        .then((r) => (r.ok ? r.json() : null))
        .then((j) => (j && Array.isArray(j.offers) && j.offers.length ? j : null))
        .catch(() => null),
    );
  }
  return offersCache.get(key);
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
  const byStore = await loadBrochures();
  const list = byStore[`${offer.store}:${offer.region || REGION}`] || [];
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

  const [pages, hotspots] = await Promise.all([
    loadBrochurePages(brochure).catch(() => null),
    loadHotspots(brochure).catch(() => null),
  ]);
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
// with live-offer counts plus the Biggest Drops rail. Cached
// for the page session (the substrate changes 3×/week; the engine edge-caches
// it too). GET /browse/offers — the universal listing behind every Browse node.
// Both best-effort like every engine read: null just means "Browse is resting".
let browseSummaryPromise = null;
// Cache-key bump for the 2026-08-07 brand-count dedupe. The Worker correctly
// serves the new summary, but Cache API entries created by the previous Worker
// version can survive a code deployment until their one-hour TTL expires.
// Versioning this read makes the corrected counts visible immediately while
// preserving the normal edge + session caching behaviour afterwards.
const BROWSE_SUMMARY_CACHE_VERSION = '2026-10-23-price-size-binding-v1';
const BROWSE_SUMMARY_STORAGE = `lsa.browse.summary.${BROWSE_SUMMARY_CACHE_VERSION}`;
export function loadBrowseSummary() {
  if (!browseSummaryPromise) {
    try {
      const cached = JSON.parse(sessionStorage.getItem(BROWSE_SUMMARY_STORAGE));
      if (cached && Date.now() - cached.at < 120000 && Array.isArray(cached.data?.departments)) {
        browseSummaryPromise = Promise.resolve(cached.data);
        return browseSummaryPromise;
      }
    } catch { /* storage is optional */ }
    browseSummaryPromise = fetch(
      `${ENGINE_BASE}/browse?v=${encodeURIComponent(BROWSE_SUMMARY_CACHE_VERSION)}`,
    )
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => (j && Array.isArray(j.departments) ? j : null))
      .catch(() => null)
      .then(data => {
        if (!data) browseSummaryPromise = null; // a transient failure can retry
        else try { sessionStorage.setItem(BROWSE_SUMMARY_STORAGE, JSON.stringify({at:Date.now(), data})); } catch {}
        return data;
      });
  }
  return browseSummaryPromise;
}

// params: { dept?, aisle?, brand?, rail?, store?, sort?, limit?, offset? } —
// canonical ids only (the engine owns the provider-category mapping).
// ⚠️ `brand` MUST stay in the whitelist below: its omission was the Browse V1
// bug where every brand page silently showed the GLOBAL listing (V1.1 audit).
const browseOffersCache = new Map();
export function browseOffers(params = {}) {
  const qs = new URLSearchParams();
  for (const k of ['dept', 'aisle', 'brand', 'rail', 'store', 'sort', 'limit', 'offset']) {
    if (params[k] != null && params[k] !== '') qs.set(k, params[k]);
  }
  qs.set('v', BROWSE_SUMMARY_CACHE_VERSION);
  const key = qs.toString();
  if (!browseOffersCache.has(key)) {
    if (browseOffersCache.size > 30) browseOffersCache.clear(); // tiny session cache
    browseOffersCache.set(
      key,
      fetch(`${ENGINE_BASE}/browse/offers?${key}`)
        .then((r) => (r.ok ? r.json() : null))
        .then((j) => (j && Array.isArray(j.offers) ? j : null))
        .catch(() => null),
    );
  }
  return browseOffersCache.get(key);
}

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
// missing history never breaks the card. Session-cached per query.
const linesCache = new Map();
export async function valueLinesForQuery(query) {
  const q = (query || '').trim().toLowerCase();
  if (!q) return null;
  if (!linesCache.has(q)) {
    linesCache.set(
      q,
      fetch(`${ENGINE_BASE}/prices/lines?q=${encodeURIComponent(q)}&limit=2000`)
        .then((r) => (r.ok ? r.json() : null))
        .then((j) => (j && Array.isArray(j.offers) ? j : null))
        .catch(() => null),
    );
  }
  return linesCache.get(q);
}

// --- price history (Pillar 3, read-only) -------------------------------------
// The full price picture for ANY query — the engine derives it from the
// catalog-wide, offers-harvested history (stage-gated to the query's best
// match band, grouped per size/variant). Null when nothing is recorded yet or
// the engine is unreachable (missing history must never break the search).
// Session-cached per query: the summary is the only consumer, one GET per
// distinct search.
const pricesCache = new Map();
export async function pricesForQuery(query) {
  const q = (query || '').trim().toLowerCase();
  if (!q) return null;
  if (!pricesCache.has(q)) {
    pricesCache.set(
      q,
      fetch(`${ENGINE_BASE}/prices?q=${encodeURIComponent(q)}`)
        .then((r) => (r.ok ? r.json() : null))
        .then((j) => {
          if (!j || !(j.observations > 0)) return null;
          return {
            lowest: j.lowest || null,
            latest: Array.isArray(j.latest) ? j.latest : [],
            variants: Array.isArray(j.variants) ? j.variants : [],
            observations: j.observations,
            weeks: j.weeks || 0,
            firstSeen: j.firstSeen || null,
            trend: j.trend || null,
          };
        })
        .catch(() => null),
    );
  }
  return pricesCache.get(q);
}
