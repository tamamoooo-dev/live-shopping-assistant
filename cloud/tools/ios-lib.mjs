import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
// `bash cloud/setup.sh` puts Playwright into node_modules.
function playwright() {
  for (const name of ['playwright', 'playwright-core']) try { return require(name); } catch { /* the next one */ }
  throw new Error('Playwright is missing: run  bash cloud/setup.sh');
}
export const { webkit, chromium, devices } = playwright();
// A cloud session reaches the internet through a proxy with a certificate of its own.
const PROXY = process.env.HTTPS_PROXY || process.env.https_proxy;
const NET = PROXY ? { proxy: { server: PROXY, bypass: 'localhost,127.0.0.1' } } : {};
// CHROME=1: Chromium (the cloud's own Chrome) in place of Safari's engine.
const OWN = process.env.CHROME && process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {};
export const LIVE = 'https://tamamoooo-dev.github.io/live-shopping-assistant/';
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Runs in the page from its very start: when did what become visible?
export function watcher() {
  const m = (window.__m = {});
  const mark = (k) => { if (!(k in m)) m[k] = Math.round(performance.now()); };
  const seen = (el) => { const r = el.getBoundingClientRect(); return r.width > 4 && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth; };
  window.__reset = () => { for (const k of Object.keys(m)) delete m[k]; window.__from = performance.now(); };
  const look = () => {
    const body = document.body;
    if (body) {
      const page = [...document.querySelectorAll('.page')].find((p) => !p.hidden);
      if (page) {
        mark('page');
        if (page.querySelector('.sk, .skeleton, [class*=skel]')) mark('grey');
        const names = [...page.querySelectorAll('.deal .deal-name, .mk-card, .card')].filter(seen);
        if (names.length) mark('product');
        const pics = [...page.querySelectorAll('img')].filter((i) => /d4donline|workers\.dev/.test(i.currentSrc || i.src) && seen(i));
        if (pics.length && pics.some((i) => i.complete && i.naturalWidth)) mark('firstPicture');
        if (pics.length > 1 && names.length && pics.every((i) => i.complete && i.naturalWidth)) mark('allPictures');
      }
    }
    requestAnimationFrame(look);
  };
  requestAnimationFrame(look);
}
export async function phone(profile, { base = LIVE, ua, line } = {}) {
  const d = devices['iPhone 14'];
  const engine = process.env.CHROME ? chromium : webkit;
  const ctx = await engine.launchPersistentContext(profile, { ...d, ...NET, ...(line ? { proxy: { ...NET.proxy, server: line } } : {}), ...OWN, ...(process.env.DPR ? { deviceScaleFactor: Number(process.env.DPR) } : {}), ...(ua ? { userAgent: ua } : {}) });
  await ctx.addInitScript(watcher);
  const page = ctx.pages()[0] || await ctx.newPage();
  const log = { errors: [], engine: [], n: 0 };
  page.on('pageerror', (e) => log.errors.push(e.message.slice(0, 140)));
  page.on('request', (r) => { log.n += 1; r.__t = Date.now(); });
  const done = (r, st) => { if (/workers\.dev/.test(r.url())) log.engine.push(`${st} ${Date.now() - r.__t}ms ${new URL(r.url()).pathname}${new URL(r.url()).search.slice(0, 50)}`); };
  page.on('requestfinished', async (r) => { const x = await r.response().catch(() => null); done(r, x ? x.status() : '?'); });
  page.on('requestfailed', (r) => done(r, 'FAIL'));
  return { ctx, page, log, base };
}
export const marks = (page) => page.evaluate(() => { const p = performance.getEntriesByName('first-contentful-paint')[0]; return { ...window.__m, paint: p ? Math.round(p.startTime) : null, build: document.querySelector('meta[name=build]')?.content }; });
