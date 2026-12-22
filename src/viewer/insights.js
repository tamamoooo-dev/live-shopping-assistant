import { offerSizeLabel } from '../salePresentation.js';
// viewer/insights.js — "viewer intelligence": the short, human lines the
// product sheet shows ("This is the lowest recorded price", "Offer ends
// tomorrow", "Historical low reached 3 weeks ago"). Everything is DERIVED
// from data the backend already serves — the offer row itself and the Price
// History doc (/prices via pricesForQuery) — no new endpoints, no duplicated
// backend logic. Pure functions; missing data just means fewer lines.

import { offerPackageSize, sizeLabel, unitPrice } from '../match.js';
import { cleanOfferName } from '../brochure.js';
import { priceStatus } from './priceStatus.js';
import { t, tn } from '../i18n.js';
import { sizeWords } from '../sizeChips.js';

// The Price History query seed for an offer: its most name-like tokens
// (sizes/numbers dropped), same recipe the similar-products strip uses.
export function historyQuery(offer) {
  const base = cleanOfferName(offer.name) || cleanOfferName(offer.nameAr) || '';
  const tokens = base
    .split(/\s+/)
    .filter((t) => t && !/^\d/.test(t) && t.length > 2)
    .slice(0, 3);
  if (tokens.length) return tokens.join(' ');
  return offer.category ? offer.category.replace(/-/g, ' ') : null;
}

// The offer's parsed package size + per-unit price, for the meta line.
//
// A per-kilo product has a unit price and NO package size, so the two are asked
// for separately: returning early on a missing size used to drop the unit price
// of every loose item in the flyer, which is the whole of fresh produce, deli,
// butchery and fish.
export function offerSize(offer) {
  const sz = offerPackageSize(offer);
  const sized = !!(sz && sz.unit && sz.total);
  const up = unitPrice({
    _size: sized ? sz : null,
    price: offer.price,
    name: offer.name,
    nameAr: offer.nameAr,
    size: offer.size || '',
    unitPrice: offer.unitPrice || null,
    unitPriceResolved: Object.hasOwn(offer, 'unitPrice') || sz === null,
  });
  // The engine's per-item price, carried through UNPARSED. It travels beside
  // the unit price because the sheet shows them together, and it is adopted
  // rather than derived for the same reason everywhere else: the size parsed
  // above is this client's reading, and dividing by it would let the sheet
  // contradict the unit price the engine sent.
  const each = offer.eachPrice || null;
  if (!sized) return { size: null, label: offer.sizeReading ? offerSizeLabel(offer) : '', unit: up, each };
  return { size: sz, label: offer.sizeReading ? offerSizeLabel(offer) : sizeWords(offer.saleQuantity ? offer.size : sizeLabel(sz)), unit: up, each };
}

// The history variant that actually matches THIS product's size. Prices are
// compared as they are, so only the SAME size may be compared: exact key
// first, then within 6% (stores round: 1.5 L vs 1500 ml, 185 g vs 180 g — the
// engine's Value Watch tolerance). ±25% let a 400 g history judge a 500 g
// price (owner, 2026-11-20). An unsized product only meets the unsized record.
export function matchVariant(prices, size) {
  if (!prices || !Array.isArray(prices.variants) || !prices.variants.length) return null;
  if (size && size.unit && size.total) {
    const exact = prices.variants.find((v) => v.key === `${size.unit}:${size.total}`);
    if (exact) return exact;
    const close = prices.variants.find((v) => {
      const m = /^(\w+):([\d.]+)$/.exec(v.key || '');
      if (!m || m[1] !== size.unit) return false;
      const total = Number(m[2]);
      return total > 0 && Math.abs(total - size.total) / size.total <= 0.06;
    });
    if (close) return close;
    return null; // sized product + no sized match: showing another size would lie
  }
  return prices.variants.find((v) => v.key === 'unsized' || !v.sizeUnit) || null;
}

const daysUntil = (ymd) => {
  if (!ymd) return null;
  const ms = new Date(`${ymd}T23:59:59`) - new Date();
  if (Number.isNaN(ms)) return null;
  return Math.max(0, Math.floor(ms / 86400000));
};

const weeksAgo = (week) => {
  if (!week) return null;
  const ms = Date.now() - new Date(`${week}T00:00:00`).getTime();
  if (Number.isNaN(ms) || ms < 0) return null;
  return Math.round(ms / (7 * 86400000));
};

// buildInsights({ offer, prices, storeLabel }) ->
//   { lines: [{ icon, text, tone }], history: {…} | null }
// `history` powers the sheet's Price History block; `lines` are the badges.
export function buildInsights({ offer, prices, storeLabel = (s) => s }) {
  const lines = [];
  const { size } = offerSize(offer);
  const variant = matchVariant(prices, size);
  // Never the whole doc's lowest: that is the cheapest SIZE, not this one
  // (the Kiri 500 g card showed the 200 g jar's 11.99 as "lowest recorded").
  let low = variant ? variant.lowest : null;

  // Historical position — the headline intelligence.
  let history = null;
  if (low && low.price > 0) {
    const weeks = (variant && variant.weeks) || (prices && prices.weeks) || 0;
    const trend = (variant && variant.trend) || (prices && prices.trend) || null;
    // An unpriced flyer product (price pending / unavailable) still has a
    // history, but no price of its own to position against it — so none of
    // the "this price" lines below apply to it.
    const priced = priceStatus(offer) === 'priced';
    // This week's price below every recorded one IS the lowest recorded: the
    // block must not say "lowest 11.99" beside "this offer 7.99".
    if (priced && offer.price < low.price) {
      low = { ...low, price: offer.price, oldPrice: offer.oldPrice ?? null, store: offer.store, week: null };
    }
    const delta = priced ? offer.price - low.price : null;
    const pct = priced ? Math.round((delta / low.price) * 100) : null;
    history = {
      lowest: low,
      weeks,
      trend,
      delta,
      pct,
      atLowest: priced && delta <= 0.01,
      label: sizeWords(variant?.label),
    };
    if (history.atLowest) {
      lines.push({ icon: '🏆', tone: 'good', text: t('insights.lowestPrice') });
    } else if (priced && pct >= 3) {
      const ago = weeksAgo(low.week);
      lines.push({
        icon: '📉',
        tone: 'info',
        text: t('insights.historicalLow', {
          price: fmtMoney(low.price),
          at: low.store ? t('insights.atStore', { store: storeLabel(low.store) }) : '',
          ago: ago != null && ago > 0 ? tn('insights.weeksAgo', ago) : '',
          pct,
        }),
      });
    }
    if (priced && trend === 'down' && !history.atLowest) {
      lines.push({ icon: '↘', tone: 'good', text: t('insights.trendingDown') });
    }
  }

  // Validity urgency.
  const left = daysUntil(offer.validTo);
  if (left === 0) lines.push({ icon: '⏳', tone: 'warn', text: t('insights.endsToday') });
  else if (left === 1) lines.push({ icon: '⏳', tone: 'warn', text: t('insights.endsTomorrow') });

  // (The printed discount is not repeated here: the card's own % box shows it.)

  return { lines: lines.slice(0, 3), history };
}

export const fmtMoney = (n) =>
  `${Number.isInteger(n) ? n : Number(n).toFixed(2)} ${t('deal.sar')}`;
