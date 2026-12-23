// What moves on the screen after it was drawn, page by page, at iPhone size (Chromium reports each shift).
import { phone, sleep } from './ios-lib.mjs';
const [dir, base, ...pages] = process.argv.slice(2); const { ctx, page, log } = await phone(dir, { base });
await page.addInitScript(() => {
  window.__s = []; const name = (n) => { if (!n) return '?'; if (n.nodeType === 3) n = n.parentElement; return n ? `${n.tagName.toLowerCase()}.${[...n.classList].slice(0, 2).join('.')}` : '?'; };
  new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__s.push({ at: Math.round(e.startTime), v: e.value, input: e.hadRecentInput, from: e.sources.slice(0, 3).map((s) => `${name(s.node)} ${Math.round(s.previousRect.y)}→${Math.round(s.currentRect.y)}`) }); }).observe({ type: 'layout-shift', buffered: true });
});
await page.goto(base, { waitUntil: 'commit' }); await sleep(4500);
const tell = async (what) => { const s = await page.evaluate(() => { const x = window.__s; window.__s = []; return x; }); const sum = s.reduce((a, e) => a + e.v, 0); console.log(`${what.padEnd(26)} ${sum.toFixed(3)}  ${s.length} shifts`); for (const e of s.filter((x) => x.v > 0.004).slice(0, 7)) console.log(`      ${String(e.at).padStart(6)} ms  ${e.v.toFixed(3)}  ${e.from.join(' | ')}`); };
await tell('start');
for (const p of pages) { const [hash, stay = '4500'] = p.split('@'); await page.evaluate((h) => { location.hash = `#/${h}`; }, hash); await sleep(Number(stay)); await tell(hash); }
console.log('errors', log.errors.length); await ctx.close();
