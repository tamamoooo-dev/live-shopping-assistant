// dealList.js — a running list of deal cards: placeholders first, then batches
// as the shopper scrolls (or on "Show more"), and a way to ask again when a
// read fails. It draws whatever a source hands out:
//   source.next(count) -> { deals, grown, done, failed }
// — a feed (deals.js createFeed) or an already sorted pool (poolSource).

import { el } from './marketplace.js';
import { cardShelf, dealSkeletons } from './dealCard.js';
import { cartQuantities } from './cart.js';
import { place } from './place.js';
import { t } from './i18n.js';

const BATCH = 24;
const FIRST = 8; // placeholders, or known deals and placeholders, while a list is read
const AHEAD = '1100px 0px'; // start the next batch well before the end is in view

export function poolSource(deals) {
  let at = 0;
  return {
    async next(count) {
      const part = deals.slice(at, at + count);
      at += part.length;
      return { deals: part, grown: [], done: at >= deals.length, failed: false };
    },
  };
}

//   auto     load on scroll; false shows a "Show more" button instead
//   empty    () => node, shown when the list has nothing
//   onShown  (count) => void, how many cards are up (the page remembers it)
//   onFirst  (deals) => void, the first batch, for headings that quote it
export function createDealList(host, { view = 'grid', auto = true, empty = null, onShown = null, onFirst = null } = {}) {
  const grid = el('div', 'deals');
  const tail = el('div', 'deal-tail');
  tail.setAttribute('aria-live', 'polite');
  host.append(grid, tail);

  let run = 0;
  let source = null;
  let busy = false;
  let done = false;
  let shown = 0;
  let early = false; // the cards up stand in for a list that has not answered yet
  const cards = new Map(); // deal -> its card
  const shelf = cardShelf();

  function draw(deals, soon = 0) {
    const held = cartQuantities();
    return deals.map((deal, i) => {
      const card = shelf.card(deal, held, i < soon);
      cards.set(deal, card);
      return card;
    });
  }
  const waiting = () => grid.querySelectorAll('.is-skeleton');
  // The first cards of a list, in the place of whatever is up.
  function drawFirst(deals) {
    shelf.anew();
    cards.clear();
    place(grid, draw(deals, window.scrollY < 200 ? 6 : 0));
  }

  const watcher = auto && 'IntersectionObserver' in window
    ? new IntersectionObserver((entries) => {
      if (!grid.isConnected) return watcher.disconnect();
      if (entries.some((entry) => entry.isIntersecting)) more();
    }, { rootMargin: AHEAD })
    : null;
  // The observer only speaks when something changes, so look again after each
  // batch: a short one can leave the end still in view.
  const lookAgain = () => {
    if (!watcher) return;
    watcher.unobserve(tail);
    if (!done) watcher.observe(tail);
  };

  function setView(next) {
    grid.classList.toggle('is-list', next === 'list');
  }
  setView(view);

  function tailButton(label, onClick) {
    const btn = el('button', 'browse-more', label);
    btn.type = 'button';
    btn.addEventListener('click', onClick);
    tail.replaceChildren(btn);
  }

  async function more(count = BATCH) {
    if (busy || done || !source) return;
    busy = true;
    const mine = run;
    if (shown || (early && !waiting().length)) {
      const wait = el('div', 'deal-wait');
      wait.innerHTML = '<span class="spinner" aria-hidden="true"></span>';
      tail.replaceChildren(wait);
    }
    const result = await source.next(count);
    if (mine !== run) return;
    busy = false;
    done = result.done;
    const first = !shown;
    if (!first) grid.append(...draw(result.deals));
    else if (result.deals.length || !result.failed || !early) {
      drawFirst(result.deals); // placeholders, a head start or an older list go
      early = false;
    }
    for (const deal of result.grown) {
      const was = cards.get(deal);
      was?.replaceWith(...draw([deal]));
    }
    shown += result.deals.length;
    onShown?.(shown);
    if (first && !early) onFirst?.(result.deals);

    if (result.failed) {
      for (const card of waiting()) card.remove();
      tail.replaceChildren(el('p', 'browse-empty', t(shown || early ? 'deal.moreFailed' : 'browse.unavailable')));
      const again = el('button', 'browse-more', t('deal.tryAgain'));
      again.type = 'button';
      again.addEventListener('click', () => {
        if (!shown && !early) grid.appendChild(dealSkeletons(6));
        tail.replaceChildren();
        more(count);
      });
      tail.appendChild(again);
      return;
    }
    if (!shown) {
      tail.replaceChildren(empty ? empty() : el('p', 'browse-empty', t('browse.empty')));
      return;
    }
    if (done) tail.replaceChildren(el('p', 'deal-end', t('deal.end', { count: shown })));
    else if (watcher) { tail.replaceChildren(); lookAgain(); }
    else tailButton(t('browse.loadMore'), () => more());
  }

  return {
    // Start over with another source. `count` cards are drawn at once when the
    // shopper comes back to a list they had scrolled; `quiet` keeps the cards
    // on screen until the new ones are ready; `head` are the deals known to stand
    // at its top (knownDeals.js), shown while the list itself is read.
    show(next, { count = BATCH, quiet = false, head = [] } = {}) {
      run += 1;
      source = next;
      busy = false;
      done = false;
      shown = 0;
      watcher?.unobserve(tail);
      early = quiet && cards.size > 0;
      if (!early) {
        tail.replaceChildren();
        early = head.length > 0;
        drawFirst(head);
        if (early) onFirst?.(head);
        if (head.length < FIRST) grid.appendChild(dealSkeletons(FIRST - head.length));
      }
      return more(Math.max(BATCH, count));
    },
    // Keep the cards that are up and carry on from another source.
    carryOn(next) {
      source = next;
      done = false;
      tail.replaceChildren();
      if (watcher) lookAgain();
      else tailButton(t('browse.loadMore'), () => more());
    },
    setView,
    get shown() { return shown; },
    get deals() { return [...cards.keys()]; },
  };
}
