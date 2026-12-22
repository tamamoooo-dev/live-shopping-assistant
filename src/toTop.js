// toTop.js — the way back up a long list: a button that shows when the shopper
// turns round far down the page, and is gone again when they go on down.

import { ICONS } from './uiIcons.js';
import { t } from './i18n.js';

const FAR = 2.5; // screens from the top
const STEP = 12; // points: less is a trembling finger

export function initToTop() {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'to-top';
  btn.innerHTML = ICONS.up;
  btn.title = t('nav.toTop');
  btn.setAttribute('aria-label', btn.title);
  btn.hidden = true;
  btn.addEventListener('click', () => {
    btn.hidden = true;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });
  document.body.appendChild(btn);

  let at = 0;
  window.addEventListener('scroll', () => {
    const y = window.scrollY;
    if (y < window.innerHeight * FAR) btn.hidden = true;
    if (Math.abs(y - at) < STEP) return;
    btn.hidden = y > at || y < window.innerHeight * FAR;
    at = y;
  }, { passive: true });
}
