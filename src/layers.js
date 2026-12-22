// layers.js — what lies over a page (a product's card, the flyer viewer and its
// own parts) and the ways out of it: the phone's Back button and Escape. Every
// open layer is one history entry, so Back closes the top one instead of leaving
// the page.
//
// Layers can lie on each other: a flyer opened from a product's card closes back
// to that card. Whoever closes a layer goes through here (a button, a swipe,
// Escape, Back), and each entry says how many layers belong to it, so what is
// open and what the browser remembers always meet again.

const open = []; // { close(all), root }, bottom to top
const waiting = [];
let settling = 0; // the timer of a step back of our own, while it is on its way

const depth = () => history.state?.layer || 0;
// The entry keeps the page's own place (pageMemory.js), so a reload finds it.
const entry = () => ({ ...(history.state || {}), layer: open.length });

// The page under a layer keeps still (styles.css), and keeps the width its
// scrollbar took, so nothing jumps sideways.
function paint() {
  const page = document.documentElement;
  if (open.length && !page.classList.contains('has-layer')) {
    page.style.setProperty('--scrollbar', `${window.innerWidth - page.clientWidth}px`);
  }
  page.classList.toggle('has-layer', open.length > 0);
}

function closeDownTo(count) {
  if (open.length <= count) return;
  const gone = open.splice(count).reverse();
  paint();
  gone.forEach(({ close }, i) => close(i < gone.length - 1));
}

// One step back at a time: a second one asked for meanwhile could be swallowed.
function settle() {
  const behind = depth() - open.length;
  if (settling || behind <= 0) return;
  settling = setTimeout(() => {
    history.replaceState(entry(), ''); // the browser said nothing: nowhere to go back to
    arrived();
  }, 900);
  history.go(-behind);
}

function arrived() {
  clearTimeout(settling);
  settling = 0;
  if (depth() > open.length) return settle();
  if (depth() < open.length) history.pushState(entry(), ''); // opened meanwhile
  for (const go of waiting.splice(0)) go();
}

function leave(layer) {
  const at = open.indexOf(layer);
  if (at >= 0) closeDownTo(at);
  settle();
  return settling ? new Promise((done) => waiting.push(done)) : Promise.resolve();
}

// `close(all)` takes the layer off the screen; it is called once, however it
// ends. `all` says that what lies under it goes as well. `root` holds the Tab key
// while the layer is on top.
//
// leave() closes the layer and whatever lies on it. Going back takes the browser
// a moment: whoever moves on to another address waits for the answer, or the
// step back would undo that move.
export function openLayer(close, root = null) {
  const layer = { close, root };
  open.push(layer);
  paint();
  history.pushState(entry(), '');
  return { leave: () => leave(layer), isTop: () => open.at(-1) === layer };
}

// Off to another screen: everything goes.
export const leaveAll = () => (open.length ? leave(open[0]) : Promise.resolve());

function keepTabIn(root, e) {
  const stops = [...root.querySelectorAll('button, a[href], [tabindex="0"]')]
    .filter((node) => !node.disabled && !node.hidden && node.offsetParent !== null);
  if (!stops.length) return;
  const [first, last] = [stops[0], stops.at(-1)];
  const here = document.activeElement;
  if (root.contains(here) && here !== (e.shiftKey ? first : last)) return;
  e.preventDefault();
  (e.shiftKey ? last : first).focus();
}

if (typeof window !== 'undefined') {
  window.addEventListener('popstate', () => {
    if (settling) arrived();
    else closeDownTo(depth()); // Back, or off to another address
  });
  document.addEventListener('keydown', (e) => {
    const top = open.at(-1);
    // A native dialog on top (the price alert's) sees to its own keys.
    if (!top || e.defaultPrevented || document.querySelector('dialog[open]')) return;
    if (e.key === 'Escape') leave(top);
    else if (e.key === 'Tab' && top.root) keepTabIn(top.root, e);
  });
  settle(); // reloaded with something open: its entries are left over
}
