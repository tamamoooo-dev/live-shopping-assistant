// viewer/nav.js — page navigation chrome: the page indicator, the strip of small
// pages, and the full-screen overview grid (jump-to-page).

import { openLayer } from '../layers.js';
import { t, tn } from '../i18n.js';

// The small pictures are made on the phone from the pages themselves, 180 KB each.
// (With the pages as they are and loading=lazy, Safari fetched every page of a flyer
// when it opened: 99 pages, 18 MB.) So: only those in sight. The ones the phone
// holds come at once; the others a few at a time and after the pages themselves,
// not before the first is there, nor while the reader is turning them.
const AT_ONCE = 3;
const PAUSE = 800; // ms after a page turn
function smallPictures(smallPage) {
  const wanted = new Map(); // a button in sight without its picture -> its page
  let begun = false;
  let ended = false;
  let busy = 0;
  let pause = 0; // the timer, while pages are being turned

  // -> whether there is a picture for it
  async function draw(button, page, options) {
    if (button.querySelector('img')) return true;
    const src = await smallPage(page, options).catch(() => '');
    if (!src) return false;
    const done = () => { if (src.startsWith('blob:')) URL.revokeObjectURL(src); };
    if (ended || button.querySelector('img')) {
      done();
      return true;
    }
    const img = new Image();
    img.alt = '';
    img.decoding = 'async';
    img.draggable = false;
    img.onload = img.onerror = done;
    img.src = src;
    button.prepend(img);
    return true;
  }
  function next() {
    while (begun && !pause && !ended && busy < AT_ONCE && wanted.size) {
      const [button, page] = wanted.entries().next().value;
      wanted.delete(button);
      busy += 1;
      draw(button, page).finally(() => { busy -= 1; next(); });
    }
  }
  const begin = () => { begun = true; next(); };
  const goOn = () => { clearTimeout(pause); pause = 0; next(); };

  return {
    // `buttons` stand in page order in `scroller`. -> stop watching
    watch(scroller, buttons, rootMargin) {
      const pageOf = new Map(buttons.map((button, page) => [button, page]));
      const inSight = new Set();
      const watcher = new IntersectionObserver((entries) => {
        for (const { target, isIntersecting } of entries) {
          if (!isIntersecting) { // passed by: no longer needed
            inSight.delete(target);
            wanted.delete(target);
            continue;
          }
          inSight.add(target);
          draw(target, pageOf.get(target), { heldOnly: true }).then((held) => {
            if (held) watcher.unobserve(target);
            else if (inSight.has(target)) wanted.set(target, pageOf.get(target));
            next();
          });
        }
      }, { root: scroller, rootMargin });
      for (const button of buttons) watcher.observe(button);
      return () => {
        watcher.disconnect();
        inSight.clear();
        for (const button of buttons) wanted.delete(button);
      };
    },
    begin,
    // Asked for: whoever opens the overview is looking at them, not at a page.
    now() { begun = true; goOn(); },
    pageTurned() {
      if (!begun || ended) return; // the first page is not there yet
      clearTimeout(pause);
      pause = setTimeout(goOn, PAUSE);
    },
    end() { ended = true; clearTimeout(pause); wanted.clear(); },
  };
}

// `root` is the whole viewer: the overview covers it.
// `smallPage(i, { heldOnly })` -> the address of page i's small picture, or ''
export function createNav(root, pages, { onJump, smallPage }) {
  const pictures = smallPictures(smallPage);

  /* --- thumbnail strip -------------------------------------------------------- */
  const strip = document.createElement('div');
  strip.className = 'vv-thumbs';
  strip.setAttribute('role', 'tablist');
  strip.setAttribute('aria-label', t('viewer.navPages'));
  const thumbs = pages.map((_, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'vv-thumb';
    b.setAttribute('role', 'tab');
    b.setAttribute('aria-label', t('viewer.navPage', { n: i + 1 }));
    const n = document.createElement('span');
    n.textContent = String(i + 1);
    b.append(n);
    b.addEventListener('click', () => onJump(i));
    strip.appendChild(b);
    return b;
  });
  const leaveStrip = pictures.watch(strip, thumbs, '0px 100px');

  /* --- indicator (opens the overview) ------------------------------------------ */
  const indicator = document.createElement('button');
  indicator.type = 'button';
  indicator.className = 'vv-indicator';
  indicator.setAttribute('aria-label', t('viewer.navOpenOverview'));
  indicator.setAttribute('aria-live', 'polite'); // announces "N / M" page turns

  /* --- overview grid ------------------------------------------------------------ */
  // It lies over the viewer (layers.js): Back and Escape close it, not the flyer.
  let grid = null;
  let gridLayer = null;
  let leaveGrid = null;
  function openGrid(current) {
    if (grid) return;
    grid = document.createElement('div');
    grid.className = 'vv-grid';
    grid.setAttribute('role', 'dialog');
    grid.setAttribute('aria-label', t('viewer.navAllPages'));
    const head = document.createElement('div');
    head.className = 'vv-grid-head';
    const title = document.createElement('span');
    title.dir = 'auto'; // the viewer reads left to right in Arabic too
    title.textContent = tn('viewer.navPageCount', pages.length);
    const close = document.createElement('button');
    close.type = 'button';
    close.className = 'vv-grid-close';
    close.setAttribute('aria-label', t('viewer.navCloseOverview'));
    close.textContent = '✕';
    close.addEventListener('click', () => gridLayer.leave());
    head.append(title, close);
    const cells = document.createElement('div');
    cells.className = 'vv-grid-cells';
    pages.forEach((_, i) => {
      const c = document.createElement('button');
      c.type = 'button';
      c.className = 'vv-cell' + (i === current ? ' is-current' : '');
      c.setAttribute('aria-label', t('viewer.navGoToPage', { n: i + 1 }));
      const n = document.createElement('span');
      n.textContent = String(i + 1);
      c.append(n);
      c.addEventListener('click', () => {
        gridLayer.leave();
        onJump(i);
      });
      cells.appendChild(c);
    });
    grid.append(head, cells);
    root.appendChild(grid);
    gridLayer = openLayer(closeGrid, grid);
    requestAnimationFrame(() => grid && grid.classList.add('is-open'));
    const cur = cells.children[current];
    if (cur) cur.scrollIntoView({ block: 'center' });
    leaveGrid = pictures.watch(cells, [...cells.children], '160px 0px');
    pictures.now();
    close.focus({ preventScroll: true });
  }
  function closeGrid() {
    if (!grid) return;
    const g = grid;
    grid = null;
    leaveGrid();
    g.classList.remove('is-open');
    setTimeout(() => g.remove(), 180);
  }
  indicator.addEventListener('click', () => (grid ? gridLayer.leave() : openGrid(currentIdx)));

  let currentIdx = 0;
  return {
    strip,
    indicator,
    setPage(i) {
      currentIdx = i;
      pictures.pageTurned();
      indicator.textContent = `${i + 1} / ${pages.length}`;
      thumbs.forEach((b, n) => {
        const active = n === i;
        b.classList.toggle('is-current', active);
        b.setAttribute('aria-selected', String(active));
      });
      const cur = thumbs[i];
      if (cur) cur.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    },
    begin: pictures.begin, // the page being read is there: now the small ones
    destroy() {
      closeGrid();
      leaveStrip();
      pictures.end();
      strip.remove();
      indicator.remove();
    },
  };
}
