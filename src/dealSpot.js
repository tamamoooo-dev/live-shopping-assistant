// dealSpot.js — the strip of the week's biggest discounts, on the Browse home
// and on the Search page before a search: the best deal of each department, or
// (where the department row is shown) the biggest ones of the one picked.

import { el } from './marketplace.js';
import { loadPool, spotlight } from './deals.js';
import { cardShelf, dealSkeletons } from './dealCard.js';
import { RAIL, scopeSources, loader } from './dealListing.js';
import { knownDeals } from './knownDeals.js';
import { cartQuantities } from './cart.js';
import { noteFirstPictures } from './firstScreen.js';
import { place } from './place.js';
import { departmentRow, myStores } from './browseTools.js';
import { noteSpot } from './pageMemory.js';
import { t } from './i18n.js';

const STRIP = 12; // cards
const FIRST = 4; // placeholders, or known deals and placeholders, while it is read

//   page          { live(), back, onDrawn(until) }: `until` is the last day all of
//                 them are good for, '' when there are none to show
//   departments   whether to show the department row
export function dealSpot(page, { departments = true } = {}) {
  const section = el('section', 'deal-spot');
  section.setAttribute('aria-label', t('browse.rail.drops'));
  const head = el('div', 'deal-spot-head');
  const titles = el('div', 'deal-spot-titles');
  titles.appendChild(el('h2', null, t('browse.rail.drops')));
  const sub = el('p', null, t('deal.heroIdle'));
  titles.appendChild(sub);
  const all = el('a', 'deal-spot-all', t('browse.seeAll'));
  head.append(titles, all);
  const strip = el('div', 'deal-strip');
  let dept = departments ? page.back?.dept || '' : '';
  let turn = 0;
  let rest = 0;
  const shelf = cardShelf();
  const more = el('a', 'deal-strip-all');
  more.append(el('span', 'deal-strip-sign', '%'), el('span', null, t('deal.seeAll')));

  function draw(picks, stores) {
    sub.textContent = [
      t('deal.heroSub', { percent: Math.round(picks[0].percent) }),
      stores.length ? t(stores.length === 1 ? 'deal.atStores.one' : 'deal.atStores.other', { count: stores.length }) : '',
    ].filter(Boolean).join(' · ');
    const held = cartQuantities();
    shelf.anew();
    place(strip, [...picks.map((deal, i) => shelf.card(deal, held, i < 3)), more]);
    if (!dept) noteFirstPictures(picks.slice(0, 3).map(({ lead }) => lead.imageUrl));
    // The others are one swipe away. No browser looks ahead inside a strip.
    clearTimeout(rest);
    rest = setTimeout(() => {
      for (const img of strip.querySelectorAll('img[loading="lazy"]')) img.loading = 'eager';
    }, 1200);
  }
  const waiting = () => strip.querySelectorAll('.is-skeleton');

  async function fill({ quiet = false, anew = false } = {}) {
    const mine = ++turn;
    more.href = `#/browse/rail/${RAIL}${dept ? `/${dept}` : ''}`;
    all.href = more.href;
    const stores = myStores();
    let early = quiet; // cards are up that stand in for the list
    if (!quiet) {
      // A department just picked: what is known to be its best comes at once.
      const known = dept ? knownDeals({ dept, stores }, { discountedOnly: true }).slice(0, STRIP) : [];
      early = known.length > 0;
      if (early) draw(known, stores);
      else strip.replaceChildren();
      strip.insertBefore(dealSkeletons(Math.max(0, FIRST - known.length)), more.parentNode === strip ? more : null);
      if (anew) strip.scrollLeft = 0;
    }
    const here = () => mine === turn && page.live();
    const { deals, failed } = await loadPool({
      load: loader(here, () => { if (here() && strip.scrollLeft < 40) fill({ quiet: true }); }),
      sources: scopeSources({ dept, stores }),
      pages: 1, // the first of each list is plenty for one strip
    });
    if (!here()) return;
    const picks = dept ? deals.slice(0, STRIP) : spotlight(deals, STRIP);
    if (failed && early && !picks.length) {
      for (const card of waiting()) card.remove();
      return;
    }
    if (picks.length) draw(picks, stores);
    page.onDrawn?.(picks.map(({ lead }) => lead.validTo || '').filter(Boolean).sort()[0] || '');
    if (!picks.length) {
      const note = el('div', 'browse-empty', t(failed ? 'browse.unavailable' : stores.length ? 'stores.none' : 'browse.empty'));
      if (failed) {
        const again = el('button', 'browse-more', t('deal.tryAgain'));
        again.type = 'button';
        again.addEventListener('click', () => fill());
        note.appendChild(again);
      }
      strip.replaceChildren(note);
    }
  }

  section.appendChild(head);
  if (departments) {
    section.appendChild(departmentRow({
      active: dept,
      onPick: (id) => { dept = id; noteSpot({ dept }); fill({ anew: true }); },
    }));
  }
  section.appendChild(strip);
  fill();
  return section;
}
