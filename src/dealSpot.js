// dealSpot.js — the strip of the week's biggest discounts, on the Browse home
// and on the Search page before a search: the best deal of each department, or
// (where the department row is shown) the biggest ones of the one picked.

import { el } from './marketplace.js';
import { createFeed, spotlight } from './deals.js';
import { dealCard, dealSkeletons } from './dealCard.js';
import { RAIL, scopeSources, loader } from './dealListing.js';
import { departmentRow, myStores } from './browseTools.js';
import { noteSpot } from './pageMemory.js';
import { t } from './i18n.js';

const STRIP = 12; // cards

//   page          { live(), back }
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

  async function fill({ quiet = false, anew = false } = {}) {
    const mine = ++turn;
    const href = `#/browse/rail/${RAIL}${dept ? `/${dept}` : ''}`;
    all.href = href;
    if (!quiet) strip.replaceChildren(dealSkeletons(4));
    const stores = myStores();
    const feed = createFeed({
      load: loader(() => { if (page.live() && mine === turn && strip.scrollLeft < 40) fill({ quiet: true }); }),
      sources: scopeSources({ dept, stores }),
      discountedOnly: true,
    });
    const { deals, failed } = await feed.next(dept ? 24 : 100);
    if (!page.live() || mine !== turn) return;
    const picks = dept ? deals.slice(0, STRIP) : spotlight(deals, STRIP);
    if (!picks.length) {
      const note = el('div', 'browse-empty', t(failed ? 'browse.unavailable' : stores.length ? 'stores.none' : 'browse.empty'));
      if (failed) {
        const again = el('button', 'browse-more', t('deal.tryAgain'));
        again.type = 'button';
        again.addEventListener('click', () => fill());
        note.appendChild(again);
      }
      strip.replaceChildren(note);
      return;
    }
    sub.textContent = [
      t('deal.heroSub', { percent: Math.round(picks[0].percent) }),
      stores.length ? t(stores.length === 1 ? 'deal.atStores.one' : 'deal.atStores.other', { count: stores.length }) : '',
    ].filter(Boolean).join(' · ');
    const more = el('a', 'deal-strip-all');
    more.href = href;
    more.append(el('span', 'deal-strip-sign', '%'), el('span', null, t('deal.seeAll')));
    strip.replaceChildren(...picks.map((deal) => dealCard(deal)), more);
    if (anew) strip.scrollLeft = 0;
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
