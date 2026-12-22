// flyerCards.js — how a flyer is drawn on the Brochures pages: its cover with
// the days it has left, how long it is, and a mark when it is new here.

import { el, daysTag } from './marketplace.js';
import { isExternalBrochure, isPdfBrochure, storeLabel, loadBrochurePages } from './brochure.js';
import { openBrochureViewer } from './viewer.js';
import { smallPage, flyerOpened } from './flyerShelf.js';
import { storeIcon } from './storeIdentity.js';
import { t, tn } from './i18n.js';

/* --- covers load when they come into view ------------------------------------------- */

const waiting = new WeakMap(); // cover -> its flyer and page

async function show(cover) {
  const what = waiting.get(cover);
  if (!what) return;
  waiting.delete(cover);
  cover.classList.add('is-loading'); // only these move: a hundred waiting covers would keep the phone busy
  const src = await smallPage(what.flyer, what.page);
  cover.classList.remove('is-waiting', 'is-loading');
  if (!src) return;
  const img = new Image();
  img.alt = '';
  img.decoding = 'async';
  img.addEventListener('load', () => {
    cover.prepend(img);
    if (src.startsWith('blob:')) URL.revokeObjectURL(src);
  }, { once: true });
  img.src = src;
}

const watcher = 'IntersectionObserver' in window
  ? new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      watcher.unobserve(entry.target);
      show(entry.target);
      // In a row, the next covers are out of sight but one swipe away.
      let next = entry.target.closest('.flyer')?.nextElementSibling;
      for (let ahead = 0; next && ahead < 3; ahead += 1, next = next.nextElementSibling) {
        const cover = next.querySelector('.flyer-cover');
        if (cover) show(cover);
      }
    }
  }, { rootMargin: '500px 0px' })
  : null;

function whenSeen(cover, flyer, page = 0) {
  cover.classList.add('is-waiting');
  waiting.set(cover, { flyer, page });
  if (watcher) watcher.observe(cover);
  else show(cover);
}

/* --- the card ------------------------------------------------------------------------ */

export const flyerTitle = (flyer) => String(flyer.title || '').trim()
  // Some titles arrive with an emoji spelled out ("\ud83d\udd25") or a tail of dots.
  .replace(/\\u[0-9a-f]{0,4}/gi, '').replace(/\s*\.{2,}\s*$/, '').replace(/\s*@\s*/g, ' @ ').replace(/\s{2,}/g, ' ').trim()
  || t('brochures.weeklyFlyer', { store: storeLabel(flyer.store) });

export function openFlyer(flyer, options) {
  flyerOpened(flyer);
  openBrochureViewer(flyer, storeLabel(flyer.store), options);
}

// The cover is the button (a link for a store's own offers page).
//   pages  how long the flyer is, when known
//   isNew  first seen here in the last two days
//   ended  a flyer that is over
export function flyerCover(flyer, { pages = 0, isNew = false, ended = false } = {}) {
  const external = isExternalBrochure(flyer);
  const cover = el(external ? 'a' : 'button', `flyer-cover${ended ? ' is-ended' : ''}`);
  if (external) {
    cover.href = flyer.sourceUrl;
    cover.target = '_blank';
    cover.rel = 'noopener noreferrer';
  } else {
    cover.type = 'button';
    cover.addEventListener('click', () => {
      cover.querySelector('.flyer-new')?.remove();
      openFlyer(flyer);
    });
  }
  const facts = [storeLabel(flyer.store), flyerTitle(flyer)];
  if (external || isPdfBrochure(flyer)) {
    const glyph = el('span', 'flyer-glyph', external ? '↗' : '📄');
    glyph.setAttribute('aria-hidden', 'true');
    cover.append(glyph, el('span', 'flyer-kind', t(external ? 'brochures.officialPage' : 'brochures.pdfBrochure')));
  } else {
    whenSeen(cover, flyer);
  }
  const days = daysTag(flyer.validTo);
  if (days) {
    cover.appendChild(days);
    facts.push(days.textContent);
  }
  if (isNew) cover.appendChild(el('span', 'flyer-new', t('flyers.new')));
  if (pages > 1) {
    const text = tn('flyers.pages', pages);
    cover.appendChild(el('span', 'flyer-pages', text));
    facts.push(text);
  }
  cover.setAttribute('aria-label', facts.join(', '));
  return cover;
}

export const storeHref = (id) => `#/brochures/store/${id}`;

export function storeName(store, ...under) {
  const text = el('span', 'flyer-store-text');
  text.append(el('span', 'flyer-store-name', store.label), ...under);
  return text;
}

// Under a cover: whose flyer it is, and the way to all of them.
export function flyerStore(store, ...under) {
  const link = el('a', 'flyer-store');
  link.href = storeHref(store.id);
  link.append(storeIcon(store.id), storeName(store, ...under));
  return link;
}

// One of a store's flyers, by its title.
export function flyerCard(flyer, options) {
  const card = el('article', 'flyer');
  card.append(flyerCover(flyer, options), el('p', 'flyer-title', flyerTitle(flyer)));
  return card;
}

// A look inside a flyer: its next pages, each opening it there. Shown on wide
// screens only (styles.css), and nothing is fetched where it is not shown.
export function flyerPeek(flyer, count = 3) {
  const box = el('div', 'flyer-peek');
  loadBrochurePages(flyer).then((data) => {
    for (const [i, index] of (data?.indices || []).slice(1, count + 1).entries()) {
      const page = el('button', 'flyer-cover');
      page.type = 'button';
      page.setAttribute('aria-label', t('flyers.page', { page: i + 2 }));
      page.addEventListener('click', () => openFlyer(flyer, { targetPageIndex: index }));
      whenSeen(page, flyer, i + 1);
      box.appendChild(page);
    }
  });
  return box;
}

export function flyerSkeletons(count) {
  return Array.from({ length: count }, () => {
    const card = el('div', 'flyer');
    card.append(el('div', 'flyer-cover is-waiting is-loading'), el('div', 'sk sk-line'));
    return card;
  });
}
