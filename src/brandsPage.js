// brandsPage.js — the brands block on the Browse home, and the page that lists
// every brand with live offers: a find box, the shopper's own brands, three
// orders, a department filter, and a letter bar to jump along the alphabet.

import { loadBrowseSummary } from './brochure.js';
import { el } from './marketplace.js';
import { brandPill } from './brandTiles.js';
import { byLetter } from './brandFinder.js';
import { createFinder } from './finder.js';
import { myBrands, brandsLately } from './myBrands.js';
import { DEPT_BY_ID, nodeName, backButton, departmentRow, sortBar } from './browseTools.js';
import { noteSpot } from './pageMemory.js';
import { t, tn, getLang } from './i18n.js';

const HOME_BRANDS = 10; // two clean rows of the 5-across icon grid on a phone
const BRAND_BATCH = 60; // brands added per "More brands" tap on the home page
// The brands page lists the same brands three ways: the most popular (sold in
// the most stores), every brand A–Z (the original page), and the most offers.
export const BRAND_ORDERS = ['popular', 'az', 'offers'];
const BRAND_TOP = 100; // the two ranked lists stop at the top 100
const BAR_FROM = 40; // brands before a letter bar is worth its place

// One of the two ranked lists. Ties keep the summary's own most-offers-first
// order (a stable sort of a copy).
function brandsRanked(brands, order) {
  const [first, second] = order === 'popular' ? ['stores', 'offers'] : ['offers', 'stores'];
  return brands
    .slice()
    .sort((a, b) => b[first] - a[first] || b[second] - a[second])
    .slice(0, BRAND_TOP);
}

function tiles(brands, badge) {
  const row = el('div', 'browse-brand-row');
  row.append(...brands.map((brand) => brandPill(brand, badge)));
  return row;
}

/* --- the shopper's own ------------------------------------------------------------- */

// One strip: the starred brands, then (on the brands page) the ones opened
// lately. Brands with nothing on offer this week are left out until they have
// something again.
function ownBrands(brands, lately = []) {
  const box = el('div', 'brand-own');
  const bySlug = new Map(brands.map((brand) => [brand.slug, brand]));
  const starred = myBrands().filter((slug) => bySlug.has(slug));
  const recent = lately.filter((slug) => bySlug.has(slug) && !starred.includes(slug));
  if (!starred.length && !recent.length) return box;
  const row = el('div', 'brand-strip');
  row.append(...starred.map((slug) => brandPill(bySlug.get(slug), 'mine')), ...recent.map((slug) => brandPill(bySlug.get(slug))));
  box.append(el('h2', null, t(starred.length ? 'brands.mine' : 'brands.lately')), row);
  return box;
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
  const row = tiles(brands.slice(0, HOME_BRANDS));
  section.append(ownBrands(brands), head, row);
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

/* --- the letter bar -------------------------------------------------------------------- */

// Slide a finger (or click) along the letters and the list follows, with the
// letter shown large beside the finger. The headings stay in the page for
// everyone who moves by heading, so the bar itself is hidden from them.
function letterBar(letters, goTo) {
  const bar = el('div', 'az-bar');
  bar.setAttribute('aria-hidden', 'true');
  const marks = letters.map((letter) => el('span', null, letter));
  const bubble = el('div', 'az-bubble');
  bar.append(...marks, bubble);
  const show = (index) => marks.forEach((mark, i) => mark.classList.toggle('is-here', i === index));
  let at = -1;
  let box = null;
  const follow = (e) => {
    const share = (e.clientY - box.top) / box.height;
    const next = Math.max(0, Math.min(letters.length - 1, Math.floor(share * letters.length)));
    if (next === at) return;
    at = next;
    bubble.textContent = letters[next];
    bubble.style.top = `${((next + 0.5) / letters.length) * 100}%`;
    show(next);
    goTo(next);
  };
  // Pinned where it is while held: the list moves, the letters must not.
  const pin = () => {
    box = bar.getBoundingClientRect();
    Object.assign(bar.style, { position: 'fixed', top: `${box.top}px`, left: `${box.left}px`, width: `${box.width}px`, height: `${box.height}px` });
  };
  const letGo = () => {
    bar.classList.remove('is-held');
    Object.assign(bar.style, { position: '', top: '', left: '', width: '', height: '' });
  };
  bar.addEventListener('pointerdown', (e) => {
    if (e.button) return;
    e.preventDefault();
    bar.setPointerCapture(e.pointerId);
    bar.classList.add('is-held');
    pin();
    at = -1;
    follow(e);
  });
  bar.addEventListener('pointermove', (e) => { if (bar.classList.contains('is-held')) follow(e); });
  for (const end of ['pointerup', 'pointercancel']) bar.addEventListener(end, letGo);
  bar.show = show;
  return bar;
}

/* --- the letters --------------------------------------------------------------------------- */

// Eight hundred tiles take a phone a second or two. A letter out of sight is its
// heading and exactly the room its tiles will need (every row is equally tall,
// styles.css), so the list has its full length from the first moment: Back and
// the letter bar land where they should. The tiles come when the letter is near.
//   -> { column, parts, drawAll(), measure(), drawNear(spots), start(onSize) }
// start() once it is in the page, drawNear() before each frame of a scroll, with
// where the letters are if that was measured already.
const NEAR = 900;

function letterColumn(groups) {
  const column = el('div', 'brand-letters');
  const rows = groups.map(() => tiles([]));
  const parts = groups.map(({ letter }, i) => {
    const part = el('section', 'brand-letter');
    part.append(el('h2', null, letter), rows[i]);
    return part;
  });
  column.append(...parts);

  const waiting = new Set(groups.keys());
  const drawOne = (i) => {
    waiting.delete(i);
    rows[i].append(...groups[i].brands.map((brand) => brandPill(brand)));
    rows[i].style.minHeight = '';
  };
  const drawAll = () => { for (const i of [...waiting]) drawOne(i); };
  drawOne(0);

  // The first letter is drawn, and tells the others' size.
  let width = 0;
  const makeRoom = () => {
    if (!column.clientWidth || column.clientWidth === width) return;
    width = column.clientWidth;
    const look = getComputedStyle(rows[0]);
    const across = look.gridTemplateColumns.split(' ').length;
    const tall = rows[0].firstElementChild.getBoundingClientRect().height;
    const gap = parseFloat(look.rowGap) || 0;
    const edges = parseFloat(look.paddingTop) + parseFloat(look.paddingBottom);
    for (const i of waiting) {
      const lines = Math.ceil(groups[i].brands.length / across);
      rows[i].style.minHeight = `${lines * (tall + gap) - gap + edges}px`;
    }
  };
  // What is on the screen at once; its neighbours after that, one at a time, so
  // a fast scroll never waits for letters it only passes.
  // Nothing is drawn while another tab is open: every letter would look near.
  let soon = 0;
  const measure = () => parts.map((part) => part.getBoundingClientRect());
  const drawNear = (spots = null) => {
    clearTimeout(soon);
    if (!waiting.size || !column.clientWidth) return;
    const at = spots || measure();
    const far = (i) => Math.max(at[i].top - window.innerHeight, -at[i].bottom);
    const near = [...waiting].map((i) => [i, far(i)]).filter(([, away]) => away < NEAR).sort((a, b) => a[1] - b[1]);
    for (const [i, away] of near) if (away < 0) drawOne(i);
    const next = near.find(([i]) => waiting.has(i));
    if (next) soon = setTimeout(() => {
      if (!column.clientWidth) return;
      drawOne(next[0]);
      drawNear();
    }, 60);
  };
  const start = (onSize) => {
    makeRoom();
    new ResizeObserver(() => { // also once at the start, and when the page is shown again
      makeRoom();
      if (column.isConnected) onSize();
    }).observe(column);
  };
  return { column, parts, drawAll, measure, drawNear, start };
}

/* --- the page ---------------------------------------------------------------------------- */

// `route`: { order, dept }; `follow(hash)` keeps the address in step with the
// filters, without a history step per tap.
export async function renderBrandsIndex(host, page, route, follow) {
  const state = { order: route.order, dept: route.dept };
  const head = el('div', 'browse-list-head');
  const count = el('span', 'brand-total');
  head.append(backButton(), el('h1', null, t('browse.brands')), count);

  const body = el('div', 'brand-index');
  const finder = createFinder({
    hint: t('brands.find'),
    start: page.back?.q || '',
    onText: (text) => { body.hidden = Boolean(text); noteSpot({ q: text }); },
  });
  const top = el('div', 'find-bar is-sticky');
  top.appendChild(finder.box);
  host.append(head, top, finder.found, body);

  const own = el('div');
  const orders = sortBar({
    active: state.order,
    options: BRAND_ORDERS.map((id) => ({ id, text: t(`browse.brandOrder.${id}`) })),
    onPick: (id) => { state.order = id; changed(); },
  });
  const depts = departmentRow({
    active: state.dept, icon: '🏷️', onPick: (id) => { state.dept = id; changed(); },
  });
  const lead = el('p', 'browse-brand-order-lead');
  const list = el('div', 'brand-list');
  body.append(own, el('div', 'brand-orders'), depts, lead, list);
  body.querySelector('.brand-orders').appendChild(orders);

  let all = [];
  let turn = 0;
  function changed() {
    follow(`#/browse/brands${state.dept ? `/${state.order}/${state.dept}` : state.order === 'az' ? '' : `/${state.order}`}`);
    draw();
  }

  async function draw() {
    const mine = ++turn;
    let brands = all;
    if (state.dept) {
      const map = await import('./brandDepts.js').catch(() => null);
      if (mine !== turn || !page.live()) return;
      if (map) brands = all.filter((brand) => map.brandInDept(brand.slug, state.dept));
    }
    lead.textContent = state.order !== 'az' ? t(`browse.brandOrderLead.${state.order}`, { top: Math.min(BRAND_TOP, brands.length) })
      : state.dept ? tn('brands.inDept', brands.length, { dept: nodeName(DEPT_BY_ID.get(state.dept)) })
        : t('browse.brandOrderLead.az', { count: brands.length });
    if (state.order !== 'az') {
      list.className = 'brand-list';
      list.replaceChildren(tiles(brandsRanked(brands, state.order), state.order === 'popular' ? 'stores' : 'offers'));
      return;
    }
    drawLetters(brands);
  }

  function drawLetters(brands) {
    const groups = byLetter(brands, getLang());
    const { column, parts, drawAll, measure, drawNear, start } = letterColumn(groups);
    if (brands.length < BAR_FROM) {
      drawAll();
      list.className = 'brand-list';
      list.replaceChildren(column);
      return;
    }
    // Where a letter starts, below everything that stays at the top.
    const clear = () => top.getBoundingClientRect().height + (document.querySelector('.topbar')?.offsetHeight || 0);
    const bar = letterBar(groups.map((group) => group.letter), (i) => {
      window.scrollTo(0, parts[i].getBoundingClientRect().top + window.scrollY - clear());
      drawNear();
    });
    list.className = 'brand-list has-bar';
    list.replaceChildren(column, bar);
    let queued = false;
    let room = 0;
    const mark = () => {
      queued = false;
      if (!column.clientWidth) return; // another tab is open
      if (bar.classList.contains('is-held')) return; // it shows the letter under the finger
      // All of it is measured before any of it is changed: asked in between, a
      // phone lays the whole list out again for every answer.
      const tabs = document.querySelector('.tabbar')?.offsetHeight || 0;
      const roomNow = Math.round(window.innerHeight - tabs - bar.getBoundingClientRect().top - 8);
      const line = clear() + 24;
      const spots = measure();
      // The bar is whole from the first moment: shorter while the list starts low
      // on the screen, full once it has been scrolled up, and away while there is
      // no room to read it.
      if (roomNow !== room) {
        bar.style.setProperty('--az-room', `${room = roomNow}px`);
        bar.classList.toggle('is-tight', room < groups.length * 8);
      }
      bar.show(Math.max(0, spots.findLastIndex(({ top }) => top <= line)));
      drawNear(spots);
    };
    const onScroll = () => {
      if (!bar.isConnected) return window.removeEventListener('scroll', onScroll);
      if (queued) return;
      queued = true;
      requestAnimationFrame(mark);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    start(mark);
    mark();
  }

  const show = (summary) => {
    all = summary?.brands || [];
    if (!all.length) {
      list.replaceChildren(el('p', 'browse-empty', t('browse.unavailable')));
      return;
    }
    count.textContent = all.length.toLocaleString('en-US');
    // Back finds the row as it was left: a brand opened since then would push the
    // list down under the shopper's thumb. It is there the next time.
    const lately = page.back?.lately || brandsLately();
    noteSpot({ lately });
    own.replaceChildren(ownBrands(all, lately));
    draw();
  };
  const summary = await loadBrowseSummary();
  if (page.live()) show(summary);
}
