// dealList.js — a running list of deal cards: placeholders first, then batches
// as the shopper scrolls (or on "Show more"), and a way to ask again when a
// read fails. It draws whatever a source hands out:
//   source.next(count) -> { deals, grown, done, failed }
// — a feed (deals.js createFeed) or an already sorted pool (poolSource).

import { el } from './marketplace.js';
import { dealCard, dealSkeletons } from './dealCard.js';
import { cartQuantities } from './cart.js';
import { t } from './i18n.js';

const BATCH = 24;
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
  const cards = new Map(); // deal -> its card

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
    if (shown) {
      const wait = el('div', 'deal-wait');
      wait.innerHTML = '<span class="spinner" aria-hidden="true"></span>';
      tail.replaceChildren(wait);
    }
    const result = await source.next(count);
    if (mine !== run) return;
    busy = false;
    done = result.done;
    if (!shown) grid.replaceChildren(); // the placeholders
    const held = cartQuantities();
    const frag = document.createDocumentFragment();
    for (const deal of result.deals) {
      const card = dealCard(deal, held);
      cards.set(deal, card);
      frag.appendChild(card);
    }
    grid.appendChild(frag);
    for (const deal of result.grown) {
      const card = dealCard(deal, held);
      cards.get(deal)?.replaceWith(card);
      cards.set(deal, card);
    }
    const first = !shown;
    shown += result.deals.length;
    onShown?.(shown);
    if (first) onFirst?.(result.deals);

    if (result.failed) {
      tail.replaceChildren(el('p', 'browse-empty', t(shown ? 'deal.moreFailed' : 'browse.unavailable')));
      const again = el('button', 'browse-more', t('deal.tryAgain'));
      again.type = 'button';
      again.addEventListener('click', () => {
        if (!shown) grid.appendChild(dealSkeletons(6));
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
    // on screen until the new ones are ready.
    show(next, { count = BATCH, quiet = false } = {}) {
      run += 1;
      source = next;
      busy = false;
      done = false;
      shown = 0;
      cards.clear();
      watcher?.unobserve(tail);
      if (!quiet || !grid.childNodes.length) {
        tail.replaceChildren();
        grid.replaceChildren(dealSkeletons(8));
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
