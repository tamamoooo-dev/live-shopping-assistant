// finder.js — the find box on the Browse home and the brands page. It answers
// as the shopper types: brands by name (either alphabet, typos forgiven,
// brandFinder.js) and aisles, both from the market summary the page has
// anyway. When the typing pauses it asks the engine which brands have such a
// product on offer this week, so "tuna" finds Goody and Rio Mare.

import { el } from './marketplace.js';
import { loadBrowseSummary, searchOffers } from './brochure.js';
import { findBrands, splitBrand, brandsInOffers } from './brandFinder.js';
import { offerHas } from './deals.js';
import { brandRow } from './brandTiles.js';
import { riyals } from './dealCard.js';
import { normalizeText } from './match.js';
import { DEPT_BY_ID, nodeName } from './browseTools.js';
import { ICONS } from './uiIcons.js';
import { t, tn } from './i18n.js';

const PAUSE = 420; // ms without a key before the engine is asked
const SHOWN = 8; // rows of a section before "Show more"
const OFFERS = 200;

// A department or aisle whose name has every word typed so far.
function aislesNamed(text, departments) {
  const typed = normalizeText(text).split(' ').filter(Boolean);
  if (!typed.length || typed.some((w) => w.length < 2)) return [];
  const has = (node) => {
    const words = normalizeText(`${node.en || ''} ${node.ar || ''}`).split(' ');
    return typed.every((w) => words.some((word) => word.startsWith(w) || word.startsWith(`ال${w}`)));
  };
  const found = [];
  for (const dept of departments) {
    const icon = DEPT_BY_ID.get(dept.id)?.icon || '🛒';
    if (has(dept)) found.push({ node: dept, icon, href: `#/browse/dept/${dept.id}` });
    for (const aisle of dept.aisles || []) if (has(aisle)) found.push({ node: aisle, icon, href: `#/browse/aisle/${aisle.id}` });
  }
  return found.sort((a, b) => b.node.offers - a.node.offers).slice(0, 4);
}

function section(title, rows) {
  const box = el('section', 'found-part');
  const h2 = el('h2', null, title);
  h2.dir = 'auto';
  const list = el('div', 'brand-rows');
  list.append(...rows.slice(0, SHOWN));
  box.append(h2, list);
  if (rows.length > SHOWN) {
    const more = el('button', 'browse-more', t('brands.moreRows', { count: rows.length - SHOWN }));
    more.type = 'button';
    more.addEventListener('click', () => { more.remove(); list.append(...rows.slice(SHOWN)); });
    box.appendChild(more);
  }
  return box;
}

function aisleRow({ node, icon, href }) {
  const link = el('a', 'aisle-row');
  link.href = href;
  const glyph = el('span', 'aisle-row-icon', icon);
  glyph.setAttribute('aria-hidden', 'true');
  const name = el('strong', null, nodeName(node));
  name.dir = 'auto';
  link.append(glyph, name, el('span', 'aisle-row-count', tn('brands.offers', node.offers)));
  return link;
}

//   hint    the placeholder
//   start   text to begin with (the shopper came back to it)
//   onText  (text) => void, so the page can step aside while something is typed
export function createFinder({ hint, start = '', onText = null }) {
  const box = el('div', 'find');
  const input = el('input', 'find-input');
  Object.assign(input, { type: 'search', placeholder: hint, enterKeyHint: 'search', autocomplete: 'off', spellcheck: false, dir: 'auto' });
  input.setAttribute('autocapitalize', 'off');
  input.setAttribute('autocorrect', 'off');
  input.setAttribute('aria-label', hint);
  const clear = el('button', 'find-clear');
  clear.type = 'button';
  clear.innerHTML = ICONS.close;
  clear.title = t('brands.clear');
  clear.setAttribute('aria-label', clear.title);
  const lens = el('span', 'find-lens');
  lens.innerHTML = ICONS.search;
  box.append(lens, input, clear);
  const found = el('div', 'found');
  found.setAttribute('aria-live', 'polite');

  let turn = 0;
  let timer = 0;
  let first = null; // where Enter goes

  async function answer() {
    const text = input.value.trim();
    const mine = ++turn;
    clearTimeout(timer);
    clear.hidden = !input.value;
    found.hidden = !text;
    onText?.(text);
    first = null;
    if (!text) {
      found.replaceChildren();
      return;
    }
    const summary = await loadBrowseSummary();
    if (mine !== turn) return;
    const brands = summary?.brands || [];
    const hits = findBrands(text, brands);
    const both = splitBrand(text, brands); // "almarai milk": a brand and its product
    const sure = hits.filter((hit) => hit.step < 4).map((hit) => hit.brand);
    const guesses = hits.filter((hit) => hit.step >= 4).map((hit) => hit.brand);
    const parts = [];
    if (both?.rest) parts.push(section(t('browse.brands'), [brandRow(both.brand, { note: t('brands.insideProduct', { q: both.rest }), query: both.rest })]));
    if (sure.length) parts.push(section(t('browse.brands'), sure.map((brand) => brandRow(brand))));
    const maybe = guesses.length && !sure.length ? section(t('brands.guess'), guesses.map((brand) => brandRow(brand))) : null;
    if (maybe) parts.push(maybe);
    const aisles = aislesNamed(text, summary?.departments || []);
    if (aisles.length) parts.push(section(t('brands.aisles'), aisles.map(aisleRow)));
    const likely = sure[0] || guesses[0];
    first = both ? `#/browse/brand/${both.brand.slug}${both.rest ? `?q=${encodeURIComponent(both.rest)}` : ''}`
      : likely ? `#/browse/brand/${likely.slug}` : aisles[0]?.href || null;

    const wait = el('p', 'found-wait');
    const everywhere = el('button', 'found-everywhere');
    everywhere.type = 'button';
    everywhere.innerHTML = ICONS.search;
    const label = el('span', null, t('brands.everywhere', { q: text }));
    label.dir = 'auto';
    everywhere.appendChild(label);
    everywhere.addEventListener('click', () => searchEverywhere(text));
    found.replaceChildren(...parts, wait, everywhere);

    // The brand itself was typed out: nothing more to look for.
    if (both || normalizeText(text).length < 2) {
      wait.remove();
      return;
    }
    wait.hidden = Boolean(sure.length || aisles.length);
    wait.innerHTML = '<span class="spinner" aria-hidden="true"></span>';
    const words = el('span', null, t('brands.looking', { q: text }));
    words.dir = 'auto';
    wait.appendChild(words);
    timer = setTimeout(async () => {
      const data = await searchOffers(text, OFFERS);
      if (mine !== turn) return;
      const offers = (data?.offers || []).filter((offer) => offerHas(offer, text));
      const listed = new Set(sure);
      const sellers = brandsInOffers(offers, brands).filter(({ brand }) => !listed.has(brand));
      wait.remove();
      if (sellers.length) {
        // A real product: a brand that only sounds like it was a wrong guess.
        if (sellers.length > 1) maybe?.remove();
        const part = section(t('brands.sells', { q: text }), sellers.map(({ brand, count, from }) => brandRow(brand, {
          note: [tn('brands.offers', count), from ? t('brands.from', { price: riyals(from) }) : ''].filter(Boolean).join(' · '),
          query: text,
        })));
        found.insertBefore(part, everywhere);
        first ||= `#/browse/brand/${sellers[0].brand.slug}?q=${encodeURIComponent(text)}`;
      } else if (!parts.length) {
        const none = el('p', 'found-none', t('brands.none', { q: text }));
        none.dir = 'auto';
        found.insertBefore(none, everywhere);
      }
    }, PAUSE);
  }

  function searchEverywhere(text) {
    window.dispatchEvent(new CustomEvent('supersearch:search-query', { detail: { query: text } }));
  }

  input.addEventListener('input', answer);
  input.addEventListener('keydown', (e) => {
    if (e.isComposing) return;
    if (e.key === 'Escape' && input.value) {
      e.preventDefault();
      input.value = '';
      answer();
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (first) location.hash = first;
      else input.blur(); // the keyboard goes, the answers stay
    }
  });
  clear.addEventListener('click', () => {
    input.value = '';
    answer();
    input.focus();
  });
  input.value = start;
  clear.hidden = !start;
  found.hidden = !start;
  if (start) answer();
  return { box, found, input };
}
