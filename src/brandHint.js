// brandHint.js — brands in the Search tab. Typing a brand's name offers its
// page among the suggestions; searching for one shows a link to it above the
// results, on the product when the search names one ("almarai milk").

import { loadBrowseSummary } from './brochure.js';
import { splitBrand, brandShortcuts } from './brandFinder.js';
import { brandIcon, brandStats } from './brandTiles.js';
import { nodeName } from './browseTools.js';
import { el } from './marketplace.js';
import { t } from './i18n.js';

let brands = [];
export async function warmBrands() {
  const summary = await loadBrowseSummary();
  brands = summary?.brands || brands;
  return brands;
}

const pageOf = ({ brand, rest }) => `#/browse/brand/${brand.slug}${rest ? `?q=${encodeURIComponent(rest)}` : ''}`;

function lines({ brand, rest }) {
  const name = nodeName(brand);
  const text = el('span', 'brand-hint-text');
  const title = el('strong', null, rest ? `${name} · ${rest}` : name);
  title.dir = 'auto';
  // The brand's numbers are for the whole brand: beside a product they would
  // read as the number of offers for that product.
  text.append(title, el('span', null, rest ? t('browse.flyerOffers') : brandStats(brand)));
  return [brandIcon(brand.slug, name), text, el('span', 'brand-hint-go', '›')];
}

// Rows for the suggestion list under the search box (knowledgeUI.js).
export function brandSuggestions(text) {
  return brandShortcuts(text, brands).map((found) => ({
    value: nodeName(found.brand),
    draw: (row) => { row.classList.add('is-brand'); row.append(...lines(found)); },
    open: () => { location.hash = pageOf(found); },
  }));
}

// The link above the results. `slot` is emptied when the search names no brand.
// `current` says whether that search is still the one on the page.
export async function showBrandHint(slot, text, current = () => true) {
  slot.replaceChildren();
  const list = brands.length ? brands : await warmBrands();
  const found = current() && splitBrand(text, list);
  if (!found) return;
  const link = el('a', 'brand-hint');
  link.href = pageOf(found);
  link.setAttribute('aria-label', t('deal.brandPage', { brand: nodeName(found.brand) }));
  link.append(...lines(found));
  slot.replaceChildren(link);
}
