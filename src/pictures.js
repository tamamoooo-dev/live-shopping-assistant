// pictures.js — product pictures: at the size a card shows them, and asked for
// before they are scrolled to.

/* --- the size ----------------------------------------------------------------- */

// Some stores' picture servers hand out the original unless a size is asked for:
// HungerStation 1.6 MB each, one of them 10 MB and 4227 pixels wide, for a card of
// 170 points (measured 2026-12-22). Asked for 400 pixels, 1,647 KB become 8.
// Only what is shown changes: the cart, the alerts and the links keep the address
// the store gave.

const WIDE = '400'; // pixels: a card on a phone, or a thumbnail with room to spare
const ASK = {
  'hungerstation.dhmedia.io': { width: WIDE },
  'img.ananinja.com': { w: WIDE },
  'z.nooncdn.com': { format: 'jpg', width: WIDE }, // on white; every phone shows it
  'f.nooncdn.com': { format: 'jpg', width: WIDE },
};

export function smallPicture(address) {
  let url;
  try {
    url = new URL(address);
  } catch {
    return address; // none
  }
  const ask = Object.hasOwn(ASK, url.host) ? ASK[url.host] : null;
  if (!ask) return address;
  for (const [name, value] of Object.entries(ask)) url.searchParams.set(name, value);
  return url.href;
}

// `data-whole` is the way back to the store's own address, below.
export function setPicture(img, address) {
  const small = smallPicture(address);
  if (small !== address) img.dataset.whole = address;
  img.src = small;
}

// A server that will not do it any more: the whole picture, before the card hears
// that the small one failed.
export function wholeInstead(event) {
  const img = event.target;
  const whole = img?.dataset?.whole;
  if (!whole) return;
  delete img.dataset.whole;
  img.src = whole;
  event.stopImmediatePropagation();
}
if (typeof document !== 'undefined') document.addEventListener('error', wholeInstead, true);

/* --- the moment --------------------------------------------------------------- */

// Two screens before it is scrolled to: a phone's connection needs that long.
// (Left to itself Safari starts one screen before.)
const nearing = typeof IntersectionObserver === 'undefined' ? null
  : new IntersectionObserver((entries) => {
    for (const { target, isIntersecting } of entries) {
      if (!isIntersecting) continue;
      nearing.unobserve(target);
      target.loading = 'eager';
    }
  }, { rootMargin: '1500px 0px' });

export function loadAhead(img) {
  img.loading = 'lazy';
  nearing?.observe(img);
}
