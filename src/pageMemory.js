// pageMemory.js — Back returns to the place the shopper left.
//
// Every history entry gets a key (kept in history.state); for each key this
// remembers how far down the page was and whatever the page noted, such as how
// many cards a list had drawn. A new visit starts at the top, as before.
//
// What lies over a page (a product card, the flyer viewer) has entries of its
// own without changing the address (layers.js), so closing it never comes
// through here.

const SAVED = 'lsa.spots.v1';
const MAX = 60;
let spots = new Map(); // key -> { y, ...notes }
let current = null;
let serial = 0;
let cancelWait = null;

try {
  spots = new Map(JSON.parse(sessionStorage.getItem(SAVED) || '[]'));
} catch {
  spots = new Map();
}

// Read when the page is left: the address has changed but the old screen is
// still there, at the place the shopper left it.
function markPlace() {
  const spot = spots.get(current);
  if (spot) spot.y = Math.round(window.scrollY);
}

if (typeof window !== 'undefined') {
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  // A reload (the language switch is one) comes back to the same place too.
  window.addEventListener('pagehide', () => {
    markPlace();
    try {
      sessionStorage.setItem(SAVED, JSON.stringify([...spots].slice(-MAX)));
    } catch {
      /* storage blocked: only a reload loses its place */
    }
  });
}

// Called by the router for every address. -> the remembered spot when this
// entry was here before (Back, Forward, reload), or null for a new visit.
export function arrive() {
  markPlace();
  cancelWait?.();
  const key = history.state?.spot;
  if (key && spots.has(key)) {
    current = key;
    return { ...spots.get(key) };
  }
  const inside = current !== null; // reached from another screen of the app
  serial += 1;
  current = `${Date.now().toString(36)}.${serial}`;
  spots.set(current, { y: 0, inside });
  if (spots.size > MAX) spots.delete(spots.keys().next().value);
  history.replaceState({ ...(history.state || {}), spot: current }, '');
  return null;
}

// The entry the shopper is on.
export const spotKey = () => current;

// The same place for a new entry: a tab opens where it was left. Its way out
// is the screen above it, not the tab the shopper came from.
// -> the new entry's key, or null when the place is not known any more
export function samePlace(key) {
  if (!spots.has(key)) return null;
  serial += 1;
  const copy = `${Date.now().toString(36)}.${serial}`;
  spots.set(copy, { ...spots.get(key), inside: false });
  return copy;
}

// Whether Back leads to another screen of the app, and not out of it.
export const canGoBack = () => Boolean(spots.get(current)?.inside);

// Something the page wants back with its place.
export function noteSpot(fields) {
  const spot = spots.get(current);
  if (spot) Object.assign(spot, fields);
}

// Go to `y`, waiting for a page that is still filling (four seconds at most)
// and giving up the moment the shopper moves by themselves.
export function settleAt(y) {
  cancelWait?.();
  const target = Math.max(0, y || 0);
  const there = () => {
    window.scrollTo(0, target);
    return Math.abs(window.scrollY - target) < 2;
  };
  if (there() || typeof ResizeObserver === 'undefined') return;
  const signs = ['wheel', 'touchstart', 'keydown', 'pointerdown'];
  const look = () => { if (there()) stop(); };
  const stop = () => {
    watcher.disconnect();
    clearInterval(looking);
    clearTimeout(timer);
    for (const sign of signs) window.removeEventListener(sign, stop);
    if (cancelWait === stop) cancelWait = null;
  };
  // The observer moves before the next paint, so nothing flashes; the clock
  // is for a tab in the background, which does not paint.
  const watcher = new ResizeObserver(look);
  const looking = setInterval(look, 300);
  const timer = setTimeout(stop, 4000);
  for (const sign of signs) window.addEventListener(sign, stop, { passive: true });
  cancelWait = stop;
  watcher.observe(document.getElementById('main') || document.body);
}
