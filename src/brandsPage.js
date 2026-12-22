// brandsPage.js — brands: the block on the Browse home and the page that lists
// every brand with live offers.

import { BRAND_ASSETS } from './identityAssets.js';
import { loadBrowseSummary } from './brochure.js';
import { el } from './marketplace.js';
import { nodeName, backButton } from './browseTools.js';
import { t, getLang } from './i18n.js';

const HOME_BRANDS = 10; // two clean rows of the 5-across icon grid on a phone
const BRAND_BATCH = 60; // brands added per "More brands" tap on the home page
// The brands page lists the same brands three ways: the most popular (sold in
// the most stores), every brand A–Z (the original page), and the most offers.
export const BRAND_ORDERS = ['popular', 'az', 'offers'];
const BRAND_TOP = 100; // the two ranked lists stop at the top 100

/* --- a brand's mark ------------------------------------------------------------ */

// Without a held logo: a monogram in a hue derived from the slug, so a brand
// looks the same everywhere and on every visit.
function brandHue(slug) {
  let h = 0;
  for (let i = 0; i < slug.length; i++) h = (h * 31 + slug.charCodeAt(i)) % 360;
  return h;
}

function brandMonogram(slug, name, small = false) {
  const m = el('span', 'browse-brand-monogram' + (small ? ' is-small' : ''));
  m.textContent = (name || slug).trim().charAt(0).toUpperCase();
  m.style.background = `hsl(${brandHue(slug)} 62% 42%)`;
  m.setAttribute('aria-hidden', 'true');
  return m;
}

// The generated catalogue includes sourced logos, reconstructed marks and name marks.
export function brandIcon(slug, name, small = false) {
  const asset = BRAND_ASSETS[slug];
  if (!asset) return brandMonogram(slug, name, small);
  const img = el('img', 'browse-brand-logo' + (small ? ' is-small' : ''));
  img.src = new URL('../' + asset.file, import.meta.url).href;
  if (asset.background) img.style.backgroundColor = asset.background;
  if (asset.kind === 'packaging') img.classList.add('is-packaging');
  img.alt = name || slug;
  img.loading = 'lazy';
  img.decoding = 'async';
  img.addEventListener('error', () => img.replaceWith(brandMonogram(slug, name, small)), { once: true });
  return img;
}

// The corner badge shows what the list is ranked by: flyer offers, or (on the
// most-popular list) how many stores carry the brand this week.
export function brandPill(brand, badge = 'offers') {
  const pill = el('a', 'browse-brand-pill');
  pill.href = `#/browse/brand/${brand.slug}`;
  const icon = el('span', 'browse-brand-icon');
  icon.appendChild(brandIcon(brand.slug, nodeName(brand)));
  const byStores = badge === 'stores';
  const count = el('span', 'browse-brand-count', byStores ? `🏪 ${brand.stores}` : `📄 ${brand.offers}`);
  count.title = byStores
    ? t('browse.brandStoreCount', { count: brand.stores })
    : t('browse.brandFlyerCount', { count: brand.offers });
  count.setAttribute('aria-label', count.title);
  icon.appendChild(count);
  pill.appendChild(icon);
  const name = el('span', 'browse-brand-name', nodeName(brand));
  name.dir = 'auto';
  pill.appendChild(name);
  return pill;
}

/* --- orders ---------------------------------------------------------------------- */

// A–Z by the name the shopper actually sees (locale-aware: Arabic collates in
// Arabic, English in English) — a copy, never a sort of the cached summary.
function brandsAtoZ(brands) {
  const lang = getLang();
  return brands.slice().sort((a, b) => nodeName(a).localeCompare(nodeName(b), lang, { sensitivity: 'base' }));
}

// One of the three brand lists (BRAND_ORDERS). Ties keep the summary's own
// most-offers-first order (a stable sort of a copy).
function brandsInOrder(brands, order) {
  if (order === 'az') return brandsAtoZ(brands);
  const [first, second] = order === 'popular' ? ['stores', 'offers'] : ['offers', 'stores'];
  return brands
    .slice()
    .sort((a, b) => b[first] - a[first] || b[second] - a[second])
    .slice(0, BRAND_TOP);
}

/* --- the block on the Browse home ---------------------------------------------------- */

export function homeBrands(brands) {
  const section = el('section', 'browse-depts browse-brands');
  if (!brands.length) return section;
  const head = el('div', 'browse-rail-head');
  head.appendChild(el('h2', null, t('browse.brands')));
  const all = el('a', 'browse-seeall', t('browse.allBrands', { count: brands.length }));
  all.href = '#/browse/brands';
  head.appendChild(all);
  const row = el('div', 'browse-brand-row');
  for (const brand of brands.slice(0, HOME_BRANDS)) row.appendChild(brandPill(brand));
  section.append(head, row);
  // The rest of the list grows in place under the same tiles, in the same
  // most-offers-first order, one batch per tap until every brand is shown.
  if (brands.length > HOME_BRANDS) {
    let shown = HOME_BRANDS;
    const more = el('button', 'browse-more browse-brands-more');
    more.type = 'button';
    const label = () => { more.textContent = t('browse.moreBrands', { count: brands.length - shown }); };
    more.addEventListener('click', () => {
      for (const brand of brands.slice(shown, shown + BRAND_BATCH)) row.appendChild(brandPill(brand));
      shown += BRAND_BATCH;
      if (shown >= brands.length) more.remove();
      else label();
    });
    label();
    section.appendChild(more);
  }
  return section;
}

/* --- the all-brands index ------------------------------------------------------------ */

export async function renderBrandsIndex(host, page, order = 'az') {
  const head = el('div', 'browse-list-head');
  head.append(backButton(), el('h1', null, t('browse.brands')));
  const chips = el('div', 'browse-chiprow');
  for (const id of BRAND_ORDERS) {
    const chip = el('a', 'quick-chip' + (id === order ? ' is-active' : ''), t(`browse.brandOrder.${id}`));
    chip.href = id === 'az' ? '#/browse/brands' : `#/browse/brands/${id}`;
    chip.dir = 'auto';
    if (id === order) chip.setAttribute('aria-current', 'page');
    chips.appendChild(chip);
  }
  const slot = el('div', 'browse-slot');
  host.append(head, chips, slot);

  const summary = await loadBrowseSummary();
  if (!page.live()) return;
  const brands = (summary && summary.brands) || [];
  if (!brands.length) {
    slot.appendChild(el('p', 'browse-empty', t('browse.unavailable')));
    return;
  }
  const lead = el('p', 'browse-brand-order-lead', t(`browse.brandOrderLead.${order}`, { count: brands.length, top: BRAND_TOP }));
  lead.dir = 'auto';
  const row = el('div', 'browse-brand-row browse-brand-grid');
  const badge = order === 'popular' ? 'stores' : 'offers';
  for (const brand of brandsInOrder(brands, order)) row.appendChild(brandPill(brand, badge));
  slot.append(lead, row);
}
