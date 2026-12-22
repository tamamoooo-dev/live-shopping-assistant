// still.js — nothing moves under a thumb: a list that wants to change on its own
// waits while the screen is touched or moving.

const QUIET = 250; // ms after the last touch or movement: the tap itself comes in that time
const LOST = 4000; // a finger that was put down and never reported lifted again

let fingers = 0;
let last = -LOST;
export function note(event) {
  if (event.touches) fingers = event.touches.length;
  last = performance.now();
}
if (typeof document !== 'undefined') {
  for (const sign of ['touchstart', 'touchend', 'touchcancel', 'scroll']) {
    document.addEventListener(sign, note, { passive: true, capture: true });
  }
}

export const isStill = () => performance.now() - last >= (fingers ? LOST : QUIET);
export function whenStill(job) {
  if (isStill()) job();
  else setTimeout(() => whenStill(job), 100);
}
