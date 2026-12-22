// appShell.js — the page's side of the app kept on this device (sw.js). It turns
// that on, moves an open page to a newer version of the app without getting in
// the way, and says when there is no connection.

import { t } from './i18n.js';
import { toast } from './toast.js';

const MOVED = 'lsa.movedTo'; // sessionStorage: the build this tab already reloaded for
const EARLY = 9000; // a page this fresh, and not touched yet, may still be swapped
const AWAY = 45 * 60000; // back after this long, the app starts fresh by itself

const thisBuild = document.querySelector('meta[name="build"]')?.content || '';
const switchedOff = document.querySelector('meta[name="app-cache"]')?.content === 'off';
// A computer running the app from its folder always reads the files themselves
// (they change between two versions); "?kept" tries the kept app there too.
const onWorkbench = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname) && !/[?&]kept\b/.test(location.search);

let touched = false;
let newer = '';
let leftAt = 0;

function reloadFor(build) {
  try {
    if (sessionStorage.getItem(MOVED) === build) return false;
    sessionStorage.setItem(MOVED, build);
  } catch {
    return false; // nowhere to note it, so nothing stops a second reload
  }
  location.reload();
  return true;
}

function meet(build) {
  if (!build || !thisBuild || build === thisBuild || build === newer) return;
  newer = build;
  if (!touched && performance.now() < EARLY && reloadFor(build)) return;
  toast(t('app.newVersion'), { action: t('app.refresh'), onAction: () => location.reload(), ms: 9000 });
}

const ask = (worker) => worker?.postMessage({ type: 'lsa:check' });

async function turnOn() {
  const { serviceWorker } = navigator;
  serviceWorker.addEventListener('message', (e) => {
    if (e.data?.type === 'lsa:build') meet(e.data.build);
  });
  try {
    // Where notifications are on, the worker is there under its own address
    // (priceAlerts.js) and does both jobs.
    const there = await serviceWorker.getRegistration('./');
    if (!there && !switchedOff) await serviceWorker.register('./sw.js', { scope: './' });
    ask(serviceWorker.controller);
  } catch {
    /* no worker here: the app loads from the network, as it always did */
  }
}

// Coming back after a long while (a home-screen app stays open for days): start
// again on today's lists, at the same place (pageMemory.js).
function watchReturn() {
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      leftAt = Date.now();
      return;
    }
    const away = leftAt ? Date.now() - leftAt : 0;
    if (away > AWAY && navigator.onLine !== false && !document.querySelector('dialog[open], [role="dialog"]')) location.reload();
    else if (away > 60000) ask(navigator.serviceWorker?.controller);
  });
}

export function startAppShell() {
  for (const sign of ['pointerdown', 'keydown', 'wheel', 'touchstart']) {
    window.addEventListener(sign, () => { touched = true; }, { once: true, passive: true, capture: true });
  }
  window.addEventListener('offline', () => toast(t('app.offline')));
  window.addEventListener('online', () => toast(t('app.online')));
  if (navigator.onLine === false) toast(t('app.offline'), { ms: 5000 });
  watchReturn();
  if (!('serviceWorker' in navigator)) return;
  if (onWorkbench) {
    // A worker left from trying "?kept" would go on showing the old files.
    navigator.serviceWorker.getRegistration('./').then((left) => {
      if (left?.active?.scriptURL.endsWith('/sw.js')) left.unregister();
    }).catch(() => {});
    return;
  }
  if (document.readyState === 'complete') turnOn();
  else window.addEventListener('load', turnOn, { once: true });
}
