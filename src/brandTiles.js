// brandTiles.js — how a brand is drawn: its mark, the icon tile of the brand
// lists, the row the find box answers with, and the star that keeps it.

import { BRAND_ASSETS } from './identityAssets.js';
import { el } from './marketplace.js';
import { nodeName } from './browseTools.js';
import { isMyBrand, toggleMyBrand } from './myBrands.js';
import { toast } from './toast.js';
import { ICONS } from './uiIcons.js';
import { t, tn, getLang } from './i18n.js';

/* --- the mark ------------------------------------------------------------------ */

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

const ROOT = new URL('../', import.meta.url).href;

// The generated catalogue includes sourced logos, reconstructed marks and name marks.
export function brandIcon(slug, name, small = false) {
  const asset = BRAND_ASSETS[slug];
  if (!asset) return brandMonogram(slug, name, small);
  const img = el('img', 'browse-brand-logo' + (small ? ' is-small' : ''));
  img.src = ROOT + asset.file;
  if (asset.background) img.style.backgroundColor = asset.background;
  if (asset.kind === 'packaging') img.classList.add('is-packaging');
  img.alt = name || slug;
  img.loading = 'lazy';
  img.decoding = 'async';
  img.addEventListener('error', () => img.replaceWith(brandMonogram(slug, name, small)), { once: true });
  return img;
}

/* --- the tile -------------------------------------------------------------------- */

// The corner badge shows what the list is ranked by: flyer offers, or (on the
// most-popular list) how many stores carry the brand this week. A starred
// brand in the shopper's own strip wears its star.
export function brandPill(brand, badge = 'offers') {
  const pill = el('a', 'browse-brand-pill');
  pill.href = `#/browse/brand/${brand.slug}`;
  const icon = el('span', 'browse-brand-icon');
  icon.appendChild(brandIcon(brand.slug, nodeName(brand)));
  const byStores = badge === 'stores';
  const mine = badge === 'mine';
  const count = el('span', `browse-brand-count${mine ? ' is-mine' : ''}`,
    byStores ? `🏪 ${brand.stores}` : `${mine ? '★' : '📄'} ${brand.offers}`);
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

/* --- the star --------------------------------------------------------------------- */

export function starButton(slug, name, onChange = null) {
  const btn = el('button', 'star-btn');
  btn.type = 'button';
  btn.innerHTML = ICONS.star;
  const paint = () => {
    const on = isMyBrand(slug);
    btn.classList.toggle('is-on', on);
    btn.setAttribute('aria-pressed', String(on));
    btn.title = t(on ? 'brands.unstar' : 'brands.star', { name });
    btn.setAttribute('aria-label', btn.title);
  };
  const flip = () => {
    const on = toggleMyBrand(slug);
    paint();
    onChange?.(on);
    return on;
  };
  btn.addEventListener('click', () => {
    const on = flip();
    toast(t(on ? 'brands.starred' : 'brands.unstarred', { name }), { action: t('deal.undo'), onAction: flip });
  });
  paint();
  return btn;
}

/* --- the row ---------------------------------------------------------------------- */

// The engine counts a brand's FLYER offers, and the line says so: it also stands
// above results that come from the online stores.
export const brandStats = (brand) => `${tn('brands.flyerOffers', brand.offers)} · ${tn('brands.stores', brand.stores)}`;

//   note   what to say under the name instead of the brand's offers and stores
//   query  the product the shopper typed: the brand page opens on it
export function brandRow(brand, { note = '', query = '' } = {}) {
  const row = el('div', 'brand-row');
  const link = el('a');
  link.href = `#/browse/brand/${brand.slug}${query ? `?q=${encodeURIComponent(query)}` : ''}`;
  const text = el('span', 'brand-row-text');
  const names = el('span', 'brand-row-names');
  const main = el('strong', null, nodeName(brand));
  main.dir = 'auto';
  names.appendChild(main);
  const other = getLang() === 'ar' ? brand.en : brand.ar;
  if (other && other !== nodeName(brand)) {
    const second = el('span', null, other);
    second.dir = 'auto';
    names.appendChild(second);
  }
  text.append(names, el('span', 'brand-row-note', note || brandStats(brand)));
  link.append(brandIcon(brand.slug, nodeName(brand)), text);
  row.append(link, starButton(brand.slug, nodeName(brand)));
  return row;
}
