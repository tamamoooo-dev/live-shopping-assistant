// firstLook.js — a start page as it was last seen, up at once while the app starts.
//
// Starting, reading the kept lists and drawing them take a phone a moment. So the
// first screen of Search and of Browse is kept as plain markup, and the script at the
// end of index.html puts it over the page before the app starts. The page is drawn
// beneath it, out of sight; here the look is kept, and taken away once the same things
// are there for real.
//
// It is only a picture: taps go to the page beneath. It is used by the build that drew
// it, in the same language, and until the first of its offers ends.

import { whenStill } from './still.js';

const LOOK = 'lsa.look.'; // + the page: { build, lang, until, html }
const BARS = 'lsa.look.bars'; // the two bars, with their badges
const WAIT = 1500; // ms; a page that is not drawn by then is shown as it is
const OLDEST = 3 * 24 * 3600000;
const MOST = 80000; // characters

const pause = (ms) => new Promise((go) => setTimeout(go, ms));
const frame = () => Promise.race([new Promise((go) => requestAnimationFrame(go)), pause(100)]);

export const liftLook = () => window.lsaLook?.();

// A start page is being drawn.
//   drawn    a promise: what it shows first is there. It gives the last day its offers
//            are good for, or '' when there is nothing worth keeping
//   live()   whether that page is still the one on screen
let turn = 0;
export async function startPage(name, page, drawn, live) {
  const mine = ++turn;
  const whole = drawn.catch(() => '');
  await Promise.race([whole, pause(WAIT)]);
  if (mine !== turn) return;
  // Its pictures are ready to be painted, and what fades in has done so.
  const pictures = [...page.querySelectorAll('img')].filter(inSight);
  await Promise.race([Promise.all(pictures.map((img) => img.decode().catch(() => {}))), pause(600)]);
  await frame();
  const fading = page.getAnimations({ subtree: true }).filter((a) => a.effect.getComputedTiming().endTime < 1000);
  await Promise.race([Promise.allSettled(fading.map((a) => a.finished)), pause(400)]);
  if (mine !== turn) return;
  liftLook();
  const until = await whole;
  await pause(400);
  whenStill(() => {
    if (until && mine === turn && live()) keepLook(name, page, until);
  });
}

const inSight = (node) => {
  const { top, bottom, left, width } = node.getBoundingClientRect();
  return width > 0 && bottom > 0 && top < innerHeight && left < innerWidth;
};

function keepLook(name, page, until) {
  if (window.scrollY > 4 || page.querySelector('.sk') || page.contains(document.activeElement)) return;
  const lastDay = new Date(`${until.slice(0, 10)}T23:59:59`).getTime() || 0;
  save(LOOK + name, {
    build: document.querySelector('meta[name="build"]')?.content,
    lang: localStorage.getItem('lsa.lang'),
    until: Math.min(lastDay, Date.now() + OLDEST),
    html: onScreen(page).outerHTML,
  });
  keepBars();
}

// A copy of the page without what lies below the screen or beside it. A block that
// loses something keeps its height, and what is narrower than the page (a card, a
// tile) stays whole, so that everything in sight is exactly where it was.
function onScreen(page) {
  const copy = page.cloneNode(true);
  const block = page.offsetWidth * 0.6;
  const cut = (from, to) => {
    const copies = [...to.children];
    [...from.children].forEach((child, i) => {
      if (child.hidden) {
        copies[i].replaceChildren();
        return;
      }
      const { top, left, width } = child.getBoundingClientRect();
      if (top > innerHeight || left > innerWidth) {
        copies[i].remove();
        to.style.height = `${from.getBoundingClientRect().height}px`;
        to.style.boxSizing = 'border-box';
        // Fewer rows would spread over that height. (In a plain block this would keep
        // the margins from joining.)
        if (/grid|flex/.test(getComputedStyle(from).display)) to.style.alignContent = 'start';
      } else if (width > block) cut(child, copies[i]);
    });
  };
  cut(page, copy);
  for (const node of [copy, ...copy.querySelectorAll('[id]')]) node.removeAttribute('id');
  for (const img of copy.querySelectorAll('img')) {
    img.loading = 'eager';
    img.decoding = 'sync';
  }
  return copy;
}

// The bars are kept whenever the app is left: their badges change on every page.
export function keepBars() {
  save(BARS, ['.topbar', '.tabbar'].map((bar) => document.querySelector(bar).innerHTML));
}

// One part of a kept look, brought up to date while its page is not on screen.
export function mendLook(name, part, node) {
  try {
    const look = JSON.parse(localStorage.getItem(LOOK + name));
    if (!look) return;
    const box = document.createElement('template');
    box.innerHTML = look.html;
    box.content.querySelector(part)?.replaceWith(node.cloneNode(true));
    save(LOOK + name, { ...look, html: box.innerHTML });
  } catch { /* the look is only a head start */ }
}

function save(key, value) {
  try {
    const text = JSON.stringify(value);
    if (text.length < MOST) localStorage.setItem(key, text);
  } catch { /* no room: the app opens as it did before */ }
}
