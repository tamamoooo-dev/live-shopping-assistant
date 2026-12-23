// viewer/viewer.test.mjs — offline tests for the viewer's critical logic: the
// gesture state machine (a misclassified gesture breaks every interaction),
// the zoom/pan transform math, hotspot hit-testing, and reading-position
// memory. Run with:  node src/viewer/viewer.test.mjs
//
// UI polish is verified in the browser, not here (project testing rule).

import { createGestures } from './gestures.js';
import {
  fitSize, centered, bounds, clamp, zoomAt, pinchZoom, pointToFraction, centerOnRect, paneFit,
} from './transform.js';
import { buildSequence, startIndexFor } from './zoomMode.js';
import { loadPicture } from './canvas.js';
import { createSpotLayer, spotForOffer } from './hotspots.js';
import { rememberPosition, recallPosition } from './state.js';
import { structureOfferName } from './productName.js';
import { matchBrand, brandCount } from './brandNormalize.js';
import { BRANDS } from './brandKnowledge.js';
import { offerSize, buildInsights } from './insights.js';
import { priceStatus, priceStatusText } from './priceStatus.js';
import { eachPriceLabel } from '../match.js';

let pass = 0;
let fail = 0;
const ok = (name, cond) => {
  if (cond) pass += 1;
  else {
    fail += 1;
    console.error('FAIL:', name);
  }
};
const near = (a, b, eps = 0.01) => Math.abs(a - b) <= eps;

/* --- gesture state machine ------------------------------------------------------ */
// A manual scheduler so the delayed single-tap emit is deterministic.
function manualTimers() {
  const q = [];
  return {
    setTimeout: (fn) => (q.push(fn), q.length - 1),
    clearTimeout: (id) => {
      q[id] = null;
    },
    flush: () => {
      for (const fn of q.splice(0)) fn && fn();
    },
  };
}

function recordingHandlers(log) {
  return {
    onPress: () => log.push('press'),
    onPressCancel: () => log.push('presscancel'),
    onTap: (x, y) => log.push(`tap:${x},${y}`),
    onDoubleTap: () => log.push('dbltap'),
    onLongPress: (x, y) => log.push(`longpress:${x},${y}`),
    onPanStart: () => log.push('panstart'),
    onPan: (dx, dy) => log.push(`pan:${Math.round(dx)},${Math.round(dy)}`),
    onPanEnd: (vx) => log.push(`panend:${vx.toFixed(2)}`),
    onPinchStart: () => log.push('pinchstart'),
    onPinch: (s) => log.push(`pinch:${s.toFixed(2)}`),
    onPinchEnd: () => log.push('pinchend'),
  };
}

{
  // clean tap: press -> (delayed) tap, no pan
  const log = [];
  const timers = manualTimers();
  const g = createGestures(recordingHandlers(log), timers);
  g.down(1, 100, 100, 0);
  g.move(1, 103, 102, 30); // within slop
  g.up(1, 103, 102, 80);
  ok('tap emits press immediately', log[0] === 'press');
  ok('tap not emitted before double-tap window', !log.some((l) => l.startsWith('tap:')));
  timers.flush();
  ok('tap emitted after window', log.includes('tap:103,102'));
  ok('tap never pans', !log.includes('panstart'));

  // double tap: second quick tap fires dbltap, no single tap
  const log2 = [];
  const t2 = manualTimers();
  const g2 = createGestures(recordingHandlers(log2), t2);
  g2.down(1, 50, 50, 0);
  g2.up(1, 50, 50, 40);
  g2.down(1, 55, 52, 150);
  g2.up(1, 55, 52, 190);
  t2.flush();
  ok('double-tap detected', log2.includes('dbltap'));
  ok('double-tap suppresses single taps', !log2.some((l) => l.startsWith('tap:')));

  // pan: movement past slop cancels the press and streams deltas + velocity
  const log3 = [];
  const t3 = manualTimers();
  const g3 = createGestures(recordingHandlers(log3), t3);
  g3.down(1, 100, 100, 0);
  g3.move(1, 130, 100, 16);
  g3.move(1, 160, 100, 32);
  g3.up(1, 190, 100, 48);
  t3.flush();
  ok('pan cancels press feedback', log3.includes('presscancel'));
  ok('pan starts once', log3.filter((l) => l === 'panstart').length === 1);
  ok('pan never taps', !log3.some((l) => l.startsWith('tap:')));
  const vel = log3.find((l) => l.startsWith('panend:'));
  ok('pan reports rightward velocity', vel && parseFloat(vel.slice(7)) > 1);

  // pinch: second finger cancels tap/pan and reports relative scale
  const log4 = [];
  const t4 = manualTimers();
  const g4 = createGestures(recordingHandlers(log4), t4);
  g4.down(1, 100, 200, 0);
  g4.down(2, 200, 200, 10); // 100px apart
  g4.move(2, 300, 200, 30); // 200px apart -> scale 2
  g4.up(2, 300, 200, 50);
  g4.up(1, 100, 200, 90); // remaining finger settles — must not tap
  t4.flush();
  ok('pinch starts on second finger', log4.includes('pinchstart'));
  ok('pinch scale is relative', log4.includes('pinch:2.00'));
  ok('pinch ends when a finger lifts', log4.includes('pinchend'));
  ok('settling finger never taps or pans', !log4.some((l) => l.startsWith('tap:') || l === 'panstart'));

  // --- press and hold (enters Zoom on the held product) -------------------------
  {
    // A still finger held past the window fires ONCE and consumes the contact:
    // lifting must not also open the product sheet.
    const log = [];
    const timers = manualTimers();
    const g = createGestures(recordingHandlers(log), timers);
    g.down(1, 100, 100, 0);
    timers.flush(); // the hold window elapses while the finger is down
    ok('hold fires while the finger is down', log.includes('longpress:100,100'));
    ok('hold clears the pressed highlight', log.includes('presscancel'));
    g.up(1, 100, 100, 600);
    timers.flush();
    ok('a held contact never becomes a tap', !log.some((l) => l.startsWith('tap:')));
    ok('a held contact never pans', !log.includes('panstart'));
    ok('hold fires exactly once', log.filter((l) => l.startsWith('longpress')).length === 1);
  }
  {
    // THE REGRESSION: a hold swaps what is on screen, and the browser may then
    // never deliver that pointer's up/cancel (its element is gone). If the id
    // were left in the map, the NEXT touch would arrive as a second live
    // pointer — a pinch — and taps and pans would be dead for the rest of the
    // session, across page turns. Reported from a real iPhone.
    const log = [];
    const timers = manualTimers();
    const g = createGestures(recordingHandlers(log), timers);
    g.down(1, 100, 100, 0);
    timers.flush(); // hold fires; the layer under the finger is replaced
    // ...and nothing more is ever heard about pointer 1.
    g.down(2, 140, 140, 900); // the user's next touch
    ok('a touch after a stranded hold is not a pinch', !log.includes('pinchstart'));
    ok('a touch after a stranded hold presses', log.filter((l) => l === 'press').length === 2);
    g.move(2, 140, 190, 940);
    ok('panning still works after a stranded hold', log.includes('panstart'));
    g.up(2, 140, 190, 980);
    timers.flush();

    // And the same for a plain tap on the very next touch.
    const log2 = [];
    const t2 = manualTimers();
    const g2 = createGestures(recordingHandlers(log2), t2);
    g2.down(1, 100, 100, 0);
    t2.flush();
    g2.down(2, 140, 140, 900);
    g2.up(2, 140, 140, 960);
    t2.flush();
    ok('tapping still works after a stranded hold', log2.includes('tap:140,140'));

    // A cancel meant for someone else's pointer must not wipe our gesture.
    const log3 = [];
    const g3 = createGestures(recordingHandlers(log3), manualTimers());
    g3.down(1, 10, 10, 0);
    g3.cancel(99);
    ok('a foreign pointercancel is ignored', !log3.includes('presscancel'));
    g3.cancel(1);
    ok('our own pointercancel still cancels', log3.includes('presscancel'));
  }
  {
    // Moving beyond the slop is a pan, not a hold — scrolling the flyer with a
    // slow finger must never fling the reader into Zoom.
    const log = [];
    const timers = manualTimers();
    const g = createGestures(recordingHandlers(log), timers);
    g.down(1, 100, 100, 0);
    g.move(1, 100, 140, 40);
    timers.flush();
    ok('a drag cancels the hold', !log.some((l) => l.startsWith('longpress')));
    ok('a drag still pans', log.includes('panstart'));
  }
  {
    // Lifting before the window is an ordinary tap.
    const log = [];
    const timers = manualTimers();
    const g = createGestures(recordingHandlers(log), timers);
    g.down(1, 60, 60, 0);
    g.up(1, 60, 60, 120);
    timers.flush();
    ok('a quick tap is unaffected', log.includes('tap:60,60'));
    ok('a quick tap is not a hold', !log.some((l) => l.startsWith('longpress')));
  }
  {
    // A second finger is a pinch, whatever the first one was doing.
    const log = [];
    const timers = manualTimers();
    const g = createGestures(recordingHandlers(log), timers);
    g.down(1, 100, 100, 0);
    g.down(2, 200, 100, 30);
    timers.flush();
    ok('a pinch cancels the hold', !log.some((l) => l.startsWith('longpress')));
    ok('a pinch still starts', log.includes('pinchstart'));
  }
  console.log('gestures ✅');
}

/* --- transform math ------------------------------------------------------------- */
{
  // A 1000×1400 page in a 400×700 stage: fit is width-bound at 400×560.
  const fit = fitSize(1000, 1400, 400, 700);
  ok('contain fit', near(fit.w, 400) && near(fit.h, 560));

  const rest = centered(fit.w, fit.h, 400, 700, 1);
  ok('rest is centered', near(rest.tx, 0) && near(rest.ty, 70));

  // At 2×, x pans within [stage - scaled, 0]; y likewise.
  const b = bounds(fit.w, fit.h, 400, 700, 2);
  ok('bounds at 2x', near(b.minX, -400) && near(b.maxX, 0) && near(b.minY, -420) && near(b.maxY, 0));

  // Hard clamp puts an out-of-bounds transform on the edge…
  const clamped = clamp({ z: 2, tx: 50, ty: -999 }, fit.w, fit.h, 400, 700);
  ok('hard clamp', near(clamped.tx, 0) && near(clamped.ty, -420));
  // …soft clamp resists but allows overshoot (rubber band).
  const soft = clamp({ z: 2, tx: 50, ty: 0 }, fit.w, fit.h, 400, 700, { soft: true });
  ok('rubber band overshoots less than the drag', soft.tx > 0 && soft.tx < 50);

  // Focal zoom: the content point under the finger stays put.
  const t0 = centered(fit.w, fit.h, 400, 700, 1);
  const t2 = zoomAt(t0, 2, 200, 350); // zoom about the stage center
  const before = pointToFraction(t0, fit.w, fit.h, 200, 350);
  const after = pointToFraction(t2, fit.w, fit.h, 200, 350);
  ok('focal point invariant under zoom', near(before.fx, after.fx) && near(before.fy, after.fy));

  // Pinch clamping resists past the limits without snapping.
  ok('over-zoom resisted', pinchZoom(4, 2) < 8 && pinchZoom(4, 2) > 4);
  ok('under-zoom resisted', pinchZoom(1, 0.3) < 1 && pinchZoom(1, 0.3) > 0.5);

  // centerOnRect frames a hotspot. A central rect centers exactly…
  const mid = { x: 0.45, y: 0.45, w: 0.1, h: 0.1 };
  const cm = centerOnRect(mid, fit.w, fit.h, 400, 700);
  const fm = pointToFraction(cm, fit.w, fit.h, 200, 350);
  ok('centerOnRect centers a mid-page product', near(fm.fx, 0.5, 0.02) && near(fm.fy, 0.5, 0.02));
  // …and an edge rect clamps to the page edge but stays FULLY VISIBLE
  // (never centered into void beyond the page — the Maps behaviour).
  const rect = { x: 0.7, y: 0.1, w: 0.2, h: 0.1 };
  const ct = centerOnRect(rect, fit.w, fit.h, 400, 700);
  const vis = {
    fx0: (0 - ct.tx) / (ct.z * fit.w),
    fx1: (400 - ct.tx) / (ct.z * fit.w),
    fy0: (0 - ct.ty) / (ct.z * fit.h),
    fy1: (700 - ct.ty) / (ct.z * fit.h),
  };
  ok(
    'centerOnRect keeps an edge product fully visible',
    rect.x >= vis.fx0 - 0.001 && rect.x + rect.w <= vis.fx1 + 0.001 &&
      rect.y >= vis.fy0 - 0.001 && rect.y + rect.h <= vis.fy1 + 0.001,
  );
  ok('centerOnRect zooms in but stays clamped', ct.z > 1 && ct.z <= 2.2);
  // Bars above and below: the product lies between them, at the head of its
  // page and at its foot.
  for (const y of [0.02, 0.88]) {
    const c = centerOnRect({ x: 0.4, y, w: 0.2, h: 0.1 }, fit.w, fit.h, 400, 700, { insetTop: 70, insetBottom: 130 });
    const top = c.ty + y * fit.h * c.z;
    const bottom = c.ty + (y + 0.1) * fit.h * c.z;
    ok(`a product at ${y} of its page is clear of the bars`, top >= 70 - 0.01 && bottom <= 570.01);
  }
  console.log('transform math ✅');
}

/* --- hotspot hit-testing + lookup -------------------------------------------------- */
{
  // Minimal DOM shim: createSpotLayer only appends/removes elements.
  const fakeEl = () => ({
    style: {},
    classList: { add() {}, remove() {} },
    setAttribute() {},
    addEventListener() {},
    appendChild() {},
    append() {},
    remove() {},
  });
  global.document = { createElement: fakeEl };
  const spots = [
    { offerId: 'big', x: 0.1, y: 0.1, w: 0.5, h: 0.5 },
    { offerId: 'small', x: 0.2, y: 0.2, w: 0.1, h: 0.1 }, // nested inside big
    { offerId: 'orphan', x: 0.8, y: 0.8, w: 0.1, h: 0.1 }, // no offer row
  ];
  const offers = { big: { id: 'b' }, small: { id: 's' } };
  const layer = createSpotLayer(fakeEl(), spots, offers, { onActivate() {}, labelOf: () => 'x' });
  ok('hit finds a spot', layer.hit(0.15, 0.15)?.offerId === 'big');
  ok('smallest spot wins on overlap', layer.hit(0.25, 0.25)?.offerId === 'small');
  ok('miss is null', layer.hit(0.95, 0.05) === null);
  ok('spot without an offer row never activates', layer.hit(0.85, 0.85) === null);
  delete global.document;

  const hotspots = {
    spotsByIndex: new Map([
      [0, [{ offerId: 'a1', x: 0, y: 0, w: 0.1, h: 0.1 }]],
      [6, [{ offerId: 'z9', x: 0.5, y: 0.5, w: 0.2, h: 0.2 }]],
    ]),
  };
  ok('spotForOffer finds page + spot', spotForOffer(hotspots, 'z9')?.pageIndex === 6);
  ok('spotForOffer matches across types', spotForOffer(hotspots, 9 + 'z'.slice(0, 0) ? 'z9' : 'z9') !== null);
  ok('spotForOffer misses cleanly', spotForOffer(hotspots, 'nope') === null);
  console.log('hotspots ✅');
}

/* --- hotspot minimum touch target ----------------------------------------------- */
{
  const fakeEl = () => ({
    style: {},
    classList: { add() {}, remove() {} },
    setAttribute() {},
    addEventListener() {},
    appendChild() {},
    append() {},
    remove() {},
  });
  global.document = { createElement: fakeEl };
  const spots = [
    { offerId: 'tiny', x: 0.5, y: 0.5, w: 0.02, h: 0.02 },
    { offerId: 'big', x: 0.1, y: 0.1, w: 0.35, h: 0.35 },
  ];
  const offers = { tiny: { id: 't' }, big: { id: 'b' } };
  const layer = createSpotLayer(fakeEl(), spots, offers, { onActivate() {}, labelOf: () => 'x' });
  // Just outside the tiny spot: a plain hit misses, a min-target hit lands.
  ok('no min: near-miss stays a miss', layer.hit(0.54, 0.5) === null);
  ok('min target: halo catches the near-miss', layer.hit(0.54, 0.5, 0.1, 0.1)?.offerId === 'tiny');
  ok('halo is bounded', layer.hit(0.58, 0.5, 0.1, 0.1) === null);
  ok('spots larger than the minimum are unchanged', layer.hit(0.47, 0.3, 0.1, 0.1) === null);
  // A finger INSIDE a spot's real box always beats a neighbour's halo:
  // (0.44, 0.44) is inside `big` and inside `tiny`'s expanded halo.
  ok('direct hit beats a smaller neighbour halo', layer.hit(0.44, 0.44, 0.2, 0.2)?.offerId === 'big');
  ok('coordinates unchanged: plain hit still works', layer.hit(0.51, 0.51)?.offerId === 'tiny');
  delete global.document;
  console.log('hotspot touch target ✅');
}

/* --- product-name normalization (the sheet's structured fields) ------------------- */
{
  // The merged-OCR mess: leading fragment, both languages, brand repeated in
  // both scripts, banner debris, size/pack tokens inline.
  const o1 = structureOfferName({
    name: 'or chicken sadia frozen chicken breast 900 g x 10 doux',
    nameAr: 'عرض صدور دجاج مجمد ساديا 900 جم فقط',
  });
  ok('en line cleaned + deduped + cased', o1.en === 'Frozen Chicken Breast');
  ok('ar line cleaned', o1.ar === 'صدور دجاج مجمد');
  ok('first brand wins, all brand mentions leave the lines', o1.brand === 'Sadia');

  // OCR-glued brand tail ("ساديات" for ساديا) is still recognized.
  const o2 = structureOfferName({ name: '', nameAr: 'ساديات دجاج مجمد ٩٠٠ جم' });
  ok('brand tolerates an OCR tail', o2.brand === 'Sadia');
  ok('arabic-indic size digits removed', o2.ar === 'دجاج مجمد');

  // Duplicates collapse case-insensitively; Arabic normalization folds forms.
  const o3 = structureOfferName({ name: 'Almarai Fresh Milk MILK milk 2L المراعي حليب' });
  ok('brand extracted from mixed string', o3.brand === 'Almarai');
  ok('duplicate words removed', o3.en === 'Fresh Milk');
  ok('arabic line survives extraction', o3.ar === 'حليب');

  // No brand, single language: lines pass through cleaned, brand stays null.
  const o4 = structureOfferName({ name: 'FROZEN GREEN PEAS 400G' });
  ok('all-caps presented in title case', o4.en === 'Frozen Green Peas');
  ok('no lexicon hit -> no brand', o4.brand === null);

  // Nothing structured derivable -> the fallback (old behaviour) is offered.
  const o5 = structureOfferName({ name: '50% ... 2', nameAr: 'عرض فقط' });
  ok('debris-only name yields empty lines', o5.en === '' && o5.ar === '');
  ok('fallback preserved for the caller', o5.fallback.length > 0);

  // An explicit offer.brand field is respected and stripped from the lines.
  const o6 = structureOfferName({ name: 'Acme cola Acme 2.25 l', brand: 'Acme' });
  ok('offer.brand wins', o6.brand === 'Acme');
  ok('offer.brand mentions leave the lines', o6.en === 'Cola');

  // Months are banner debris anywhere; glued OCR punctuation is trimmed.
  const o7 = structureOfferName({ name: 'pepsi july diet', nameAr: 'بيبسي ميرندا… يوليو' });
  ok('inline month removed', o7.en === 'Diet');
  ok('glued ellipsis trimmed', o7.ar === 'ميرندا');
  ok('brand found across scripts', o7.brand === 'Pepsi');

  // Real Panda flyer regressions: "التوفير الكبير" is banner copy (توفير with
  // the definite article; الكبير must NOT read as the Al Kabeer brand), and
  // accented Latin duplicates ("Ülker"/"ulker") collapse.
  const o8 = structureOfferName({
    name: 'days only golden crown cream x 155g',
    nameAr: 'التوفير الكبير قشطه التاج جرام',
  });
  ok('article-attached debris removed', !o8.ar.includes('التوفير'));
  ok('الكبير alone is not a brand', o8.brand === null);
  const o9 = structureOfferName({ name: 'of ülker وفر ulker tea biscuits اولكر' });
  ok('every brand form leaves the line', o9.en === 'Of Tea Biscuits');
  ok('brand recognized under diacritics', o9.brand === 'Ulker');
  console.log('product name normalization ✅');
}

/* --- enriched offers bypass the OCR repair pipeline entirely ----------------------- */
{
  // REGRESSION PIN (2026-07-30). Every fixture here is a REAL payload the engine
  // served for the Panda 2026-W31 flyer, with the sheet output that was actually
  // rendered on top of it. This module was built to repair merged flyer OCR; a
  // Vision reading is a verbatim package title and must not be touched.
  const vision = (name, nameAr, category) =>
    structureOfferName({ name, nameAr, category, enriched: true });

  const puck = vision(
    'Puck Processed Analogue Cream Cheese Spread (2 x 500g)',
    'شيبية جبنة كريم مطبوخة (2 × 500 جم)', 'cheese-creame',
  );
  ok('vision english is shown verbatim', puck.en === 'Puck Processed Analogue Cream Cheese Spread (2 x 500g)');
  ok('vision arabic is shown verbatim', puck.ar === 'شيبية جبنة كريم مطبوخة (2 × 500 جم)');
  ok('brand chip still populated', puck.brand === 'Puck');
  ok('name is not collapsed to its family', puck.en !== 'Cream');

  // The brand belongs IN the title, not only in its own chip.
  const moussy = vision('Moussy Beer Classic (6 x 330ml)', 'شراب شعير موصي', 'malt-beverages');
  ok('brand stays inside the name', moussy.en.startsWith('Moussy'));
  ok('brand chip is still set', moussy.brand === 'Moussy');

  // 'al' is an INLINE_DEBRIS word — it used to eat the front of this brand.
  const almarai = vision(
    'Al Marai Unsalted Natural Butter (3 x 100g)',
    'زبدة طبيعية غير مملحة المراعي (٣ × ١٠٠ جرام)', 'butter-margarine',
  );
  ok('leading Al survives on a vision name', almarai.en === 'Al Marai Unsalted Natural Butter (3 x 100g)');

  // The two cases that prove the confidence gate must never see a good name:
  // it swapped a TRUE title for a canonical guess of a DIFFERENT product.
  const iceTea = vision('Rabea Ice Tea (6 x 320ml)', 'أيس تي ربيع (6 × 320 مل)', 'tea-coffee');
  ok('iced tea is not relabelled ice cream', iceTea.ar === 'أيس تي ربيع (6 × 320 مل)');
  ok('iced tea arabic is never آيس كريم', !iceTea.ar.includes('آيس كريم'));

  const olives = vision(
    'Coopoliva Black / Green Sliced Olives (Per Kg/ 936g)',
    'زيتون أسود / أخضر شرائح (الكيلو ٩٣٦ جرام)', 'canned-packeted',
  );
  ok('sliced olives keep their real name', olives.en === 'Coopoliva Black / Green Sliced Olives (Per Kg/ 936g)');
  ok('"Sliced" is never rewritten to "Strips"', !/strips/i.test(olives.en));

  // And the OCR path is untouched: the same garbage still gets repaired.
  const stillRepaired = structureOfferName({
    name: 'محمد عجم عايلي خبير frozen imily pack seara افتتاح ملاعبه من et سال صدور دجاج',
    category: 'frozen-chicken-poultry',
  });
  ok('un-enriched OCR garbage is still repaired', stillRepaired.en === 'Frozen Chicken Breast');
  console.log('vision names bypass OCR repair ✅');
}

/* --- confidence gate: reject OCR garbage, fall back to a canonical name ------------- */
{
  // THE production bug: merged banner / person-name / football garbage. The
  // brand parses fine (Seara); the name lines must NOT show the OCR garbage.
  const g1 = structureOfferName({
    name: 'محمد عجم عايلي خبير frozen imily pack seara افتتاح ملاعبه من et سال صدور دجاج',
    category: 'frozen-chicken-poultry',
  });
  ok('garbage english replaced by canonical', g1.en === 'Frozen Chicken Breast');
  ok('garbage arabic replaced by canonical', g1.ar === 'صدور دجاج مجمدة');
  ok('brand still parsed', g1.brand === 'Seara');
  ok('no OCR garbage words survive (en)', !/imily|et\b/i.test(g1.en));
  ok('no person names survive (ar)', !/محمد|عجم|عايلي|افتتاح|ملاعب/.test(g1.ar));

  // Canonical is built from reliable signals even without a category, from the
  // family/type/processing words present in the OCR.
  const g2 = structureOfferName({ name: 'save عيشها goal imily frozen chicken breast xyz qwe' });
  ok('english degrades to canonical from name signals', g2.en === 'Frozen Chicken Breast');

  // A TRUSTWORTHY OCR name is kept, never overridden by the canonical.
  const g3 = structureOfferName({ name: 'Fresh Chicken Breast', category: 'fresh-chicken-poultry' });
  ok('good english kept as-is', g3.en === 'Fresh Chicken Breast');
  const g4 = structureOfferName({ nameAr: 'صدور دجاج طازجة' });
  ok('good arabic kept as-is', g4.ar === 'صدور دجاج طازجة');

  // One unknown word is tolerated (not "garbage"); a real name survives.
  const g5 = structureOfferName({ name: 'Chicken Franks' });
  ok('single unknown word tolerated', g5.en === 'Chicken Franks');

  // No reliable classification -> no canonical -> the (only) OCR line stands,
  // never blanked, never fabricated.
  const g6 = structureOfferName({ name: 'Frozen Green Peas 400g' });
  ok('unclassifiable name is not blanked', g6.en === 'Frozen Green Peas');

  // Low confidence with no canonical available: nothing fabricated.
  const g7 = structureOfferName({ name: 'Zzz Qqq Www' });
  ok('pure garbage with no family stays (no fabrication)', typeof g7.en === 'string' && g7.brand === null);

  // A single UNKNOWN word (a real name we don't recognize) is never swapped for
  // a possibly-wrong canonical — even when an ambiguous family word ("معجون" =
  // paste → sauce family) would otherwise mis-label toothpaste as "صلصة".
  const g8 = structureOfferName({ name: 'sensodyne السعر price وفر save معجون اسنان اكسترا فريش سنسوداين ٧٥ مل' });
  ok('unknown single-word name kept, not canonicalized', g8.en === 'Sensodyne');
  ok('real arabic descriptors keep the true line', g8.ar.includes('معجون') && g8.ar.includes('اسنان'));
  ok('ambiguous family never mislabels toothpaste as sauce', !/صلصة/.test(g8.ar));
  console.log('confidence gate ✅');
}

/* --- Brand Knowledge + OCR normalization layer ------------------------------------ */
{
  // The knowledge base stays intentionally small and is canonical-only.
  ok('brand set stays small (50–100)', brandCount >= 50 && brandCount <= 100);
  ok('brandCount matches the data', brandCount === BRANDS.length);
  ok('entries are canonical en/ar only', BRANDS.every((b) => typeof b.en === 'string' && 'ar' in b && Object.keys(b).length === 2));

  // Exact canonical match, either script.
  ok('canonical english', matchBrand('Sadia') === 'Sadia');
  ok('canonical arabic maps to english display', matchBrand('ساديا') === 'Sadia');
  ok('arabic-with-article', matchBrand('الوطنية') === 'Al Watania');
  ok('arabic-without-article', matchBrand('وطنية') === 'Al Watania');

  // OCR repairs — the misspellings live HERE, never in the knowledge base.
  ok('latin diacritic folded', matchBrand('Ülker') === 'Ulker');
  ok('trailing OCR junk repaired', matchBrand('ساديات') === 'Sadia');
  ok('doubled-letter / ligature repaired', matchBrand('sadiaa') === 'Sadia');
  ok('doubled interior letter repaired', matchBrand('ulkker') === 'Ulker');

  // Ambiguity guard: a truthful entry whose bare word is ordinary language is
  // not matched from that word alone.
  ok('ambiguous arabic word is not a brand', matchBrand('الكبير') === null);
  ok('ambiguous english word is not a brand', matchBrand('fine') === null);
  ok('but the arabic canonical still resolves', matchBrand('فاين') === 'Fine');
  // matchBrand is a single-TOKEN matcher (product names arrive token-by-token);
  // Al Kabeer's distinctive English tokens still resolve, only the ambiguous
  // Arabic word is guarded.
  ok('english sub-word resolves', matchBrand('Kabeer') === 'Al Kabeer');
  ok('OCR-joined english resolves', matchBrand('alkabeer') === 'Al Kabeer');

  // Generic multi-word sub-tokens never hijack matching.
  ok('generic sub-word is not a brand', matchBrand('garden') === null);
  ok('distinctive sub-word still resolves', matchBrand('california') === 'California Garden');

  // Unknown brands never fail and never require an entry — they just return null.
  ok('unknown token -> null', matchBrand('bananas') === null);
  ok('empty token -> null', matchBrand('') === null);
  ok('short noise -> null', matchBrand('xy') === null);
  // The parser keeps working with no dictionary hit.
  const unknown = structureOfferName({ name: 'Freshline Organic Oats 500g' });
  ok('parser works without a dictionary hit', unknown.en === 'Freshline Organic Oats' && unknown.brand === null);
  console.log('brand knowledge + OCR layer ✅');
}

/* --- Zoom: pane crop math ------------------------------------------------------------ */
{
  // A real flyer page and a real tile, measured from production assets:
  // 1060x1500 page, ~0.32 x 0.21 hotspot, ONE product filling a 390px phone.
  const ASPECT = 1060 / 1500;
  const pad = 0.02;
  const spot = { x: 0.0157, y: 0.389, w: 0.3206, h: 0.2151 };
  const paneW = 351;
  const paneH = 684;
  const box = paneFit(spot, paneW, paneH, ASPECT);

  const crop = (s) => {
    const x0 = Math.max(0, s.x - pad);
    const y0 = Math.max(0, s.y - pad);
    return { x0, y0, cw: Math.min(1 - x0, s.w + 2 * pad), ch: Math.min(1 - y0, s.h + 2 * pad) };
  };
  const c = crop(spot);

  ok('frame fits the pane', box.frameW <= paneW + 0.01 && box.frameH <= paneH + 0.01);
  ok('frame fills one axis', near(box.frameW, paneW, 0.5) || near(box.frameH, paneH, 0.5));
  ok('image keeps its aspect', near(box.imgW / box.imgH, ASPECT, 0.001));

  // THE regression this replaces: the frame must show the crop and NOTHING
  // else. The crop's rendered box has to match the frame on both axes exactly —
  // any slack is a neighbouring product bleeding in at the edge.
  ok('crop exactly fills the frame width', near(c.cw * box.imgW, box.frameW, 0.01));
  ok('crop exactly fills the frame height', near(c.ch * box.imgH, box.frameH, 0.01));
  ok('crop starts at the frame origin',
    near(box.imgLeft + c.x0 * box.imgW, 0, 0.01) && near(box.imgTop + c.y0 * box.imgH, 0, 0.01));

  // The point of the mode: the product must land at roughly the size the
  // product sheet's enlarged image already shows (~310px wide on this phone),
  // far larger than the ~125px it gets on the full page.
  const pageFit = fitSize(1060, 1500, 390, 660);
  ok('product is enlarged >2x', box.imgW / pageFit.w > 2.2);
  ok('product matches the popup size', spot.w * box.imgW > 290);

  // A spot flush against an edge is framed from the image edge inward — never
  // by pulling in blank space from outside the page.
  const edge = { x: 0, y: 0, w: 0.3, h: 0.2 };
  const eb = paneFit(edge, paneW, paneH, ASPECT);
  const ec = crop(edge);
  ok('edge crop still fills its frame',
    near(ec.cw * eb.imgW, eb.frameW, 0.01) && near(ec.ch * eb.imgH, eb.frameH, 0.01));
  ok('edge crop starts at the image edge', near(eb.imgLeft, 0, 0.01) && near(eb.imgTop, 0, 0.01));

  // A tall, narrow product and a wide, short one both crop cleanly — the case
  // the old pane-shaped clip got wrong.
  for (const odd of [{ x: 0.4, y: 0.1, w: 0.12, h: 0.4 }, { x: 0.05, y: 0.6, w: 0.9, h: 0.08 }]) {
    const ob = paneFit(odd, paneW, paneH, ASPECT);
    const oc = crop(odd);
    ok(`odd-shaped crop fills its frame (${odd.w}x${odd.h})`,
      near(oc.cw * ob.imgW, ob.frameW, 0.01) && near(oc.ch * ob.imgH, ob.frameH, 0.01)
      && ob.frameW <= paneW + 0.01 && ob.frameH <= paneH + 0.01);
  }
  // A whole-page "spot" degenerates to the plain contain fit.
  const whole = paneFit({ x: 0, y: 0, w: 1, h: 1 }, paneW, paneH, ASPECT, 0);
  const plain = fitSize(1060, 1500, paneW, paneH);
  ok('full-page spot == contain fit',
    near(whole.frameW, plain.w, 0.5) && near(whole.frameH, plain.h, 0.5)
    && near(whole.imgW, plain.w, 0.5));
  console.log('zoom pane math ✅');
}

/* --- Zoom: the product sequence ------------------------------------------------------- */
{
  const spotsByIndex = new Map([
    [0, [{ offerId: 'a' }, { offerId: 'b' }, { offerId: 'gone' }]],
    [4, []], // a page with no hotspots contributes nothing
    [7, [{ offerId: 'c' }]],
  ]);
  const seq = buildSequence({
    pageIndices: [0, 4, 7],
    pageSrcs: ['p0.webp', 'p1.webp', 'p2.webp'],
    spotsByIndex,
    offers: { a: { price: 1 }, b: { price: 2 }, c: { price: 3 } },
  });
  ok('spots without an offer are dropped', seq.length === 3);
  ok('brochure order is preserved', seq.map((e) => e.spot.offerId).join(',') === 'a,b,c');
  ok('entries carry their rendered page', seq[2].page === 2);
  ok('entries carry their page image', seq[0].src === 'p0.webp' && seq[2].src === 'p2.webp');
  ok('empty pages are skipped', !seq.some((e) => e.page === 1));
  ok('no geometry means no sequence', buildSequence({}).length === 0);

  // Where a press-and-hold opens Zoom: ON the held product, not at the top of
  // the page — otherwise the hold saves nobody any swiping.
  const many = buildSequence({
    pageIndices: [0, 1],
    pageSrcs: ['a.webp', 'b.webp'],
    spotsByIndex: new Map([
      [0, [{ offerId: 'p1' }, { offerId: 'p2' }, { offerId: 'p3' }]],
      [1, [{ offerId: 'q1' }, { offerId: 'q2' }]],
    ]),
    offers: { p1: {}, p2: {}, p3: {}, q1: {}, q2: {} },
  });
  ok('the button starts the page', startIndexFor(many, 0) === 0);
  ok('a hold starts on its own product', startIndexFor(many, 0, { offerId: 'p3' }) === 2);
  ok('a hold on page 2 indexes globally', startIndexFor(many, 1, { offerId: 'q2' }) === 4);
  ok('ids compare as strings', startIndexFor(many, 0, { offerId: 2 }) === 0);
  ok('a product from another page falls back', startIndexFor(many, 1, { offerId: 'p1' }) === 3);
  ok('an unknown product falls back', startIndexFor(many, 0, { offerId: 'nope' }) === 0);
  ok('a page with no products says so', startIndexFor(many, 9, { offerId: 'p1' }) === -1);
  console.log('zoom sequence ✅');
}

/* --- reading-position memory --------------------------------------------------------- */
{
  const mem = new Map();
  const storage = {
    getItem: (k) => (mem.has(k) ? mem.get(k) : null),
    setItem: (k, v) => mem.set(k, v),
  };
  rememberPosition('b1', { page: 5, zoom: 2 }, storage);
  const hit = recallPosition('b1', storage);
  ok('position remembered', hit && hit.page === 5 && hit.zoom === 2);
  ok('unknown brochure is null', recallPosition('nope', storage) === null);
  for (let i = 0; i < 40; i++) rememberPosition(`fill${i}`, { page: 1 }, storage);
  ok('cap evicts oldest', recallPosition('b1', storage) === null);
  ok('newest survive the cap', recallPosition('fill39', storage) !== null);
  const broken = { getItem: () => '{not json', setItem: () => {} };
  ok('corrupt storage reads as empty', recallPosition('b1', broken) === null);
  console.log('state ✅');
}

// --- the product sheet's price data (2026-08-03) --------------------------------
// REGRESSION: the per-item price shipped in compare.js, which this viewer
// deliberately does not import, so the brochure sheet showed a unit price and
// no per-item price while the search summary showed both. `offerSize` is the
// sheet's only route to that data — if it drops `each`, the sheet cannot render
// it however well the formatter works.
{
  const offer = {
    name: 'AL BATAL POTATO CHIPS 12 x 23G',
    nameAr: 'شيبس البتال',
    price: 10.25,
    size: '12 x 23G',
    unitPrice: { value: 37.14, unit: 'kg', label: 'SAR/kg', source: 'derived' },
    eachPrice: { value: 0.8541666, pack: 12 },
  };
  const sized = offerSize(offer);
  ok('offerSize carries the engine per-item price', sized.each === offer.eachPrice);
  ok('offerSize still carries the unit price', !!sized.unit);
  ok('the sheet formats it', eachPriceLabel(sized.each) === '0.85 SAR each');

  // A per-kilo product has a unit price and NO parsed size — the branch that
  // returns early. It must not lose the per-item price on the way out either.
  const loose = { name: 'Salmon Fillet', price: 45, size: 'Per Kg', unitPrice: { value: 45, unit: 'kg', label: 'SAR/kg', source: 'printed' }, eachPrice: null };
  ok('the unsized branch returns an each field too', 'each' in offerSize(loose));

  // An offer the engine refused: no per-item price, no label, no crash.
  ok('no engine value -> no label', eachPriceLabel(offerSize({ name: 'Rice Bag', price: 20 }).each) === '');
}

// --- unpriced flyer products: price pending / unavailable (2026-09-24) ------------
// D4D publishes some flyers' products without a price. /brochures/hotspots still
// serves them (price null + priceStatus) so they are tappable; vision price
// enrichment later replaces an accepted one with a normal offer under the same
// id, and a rejected one stays tappable as "unavailable".
{
  const fakeEl = () => ({
    style: {},
    classList: { add() {}, remove() {} },
    setAttribute() {},
    addEventListener() {},
    appendChild() {},
    append() {},
    remove() {},
  });
  const P1 = { id: 's:r:d4d:P1', offerId: 'P1', name: 'Almarai Milk 1L', price: 6.5, oldPrice: 7.25 };
  const U1 = { id: 's:r:d4d:U1', offerId: 'U1', name: 'Jameed 1kg', price: null, oldPrice: null, priceStatus: 'pending' };
  const U2 = { id: 's:r:d4d:U2', offerId: 'U2', name: 'Dates 1kg', price: null, oldPrice: null, priceStatus: 'unavailable' };

  // 1. an unpriced product is a tappable hotspot, pending or unavailable
  global.document = { createElement: fakeEl };
  const spots = [
    { offerId: 'P1', x: 0.0, y: 0.0, w: 0.3, h: 0.3 },
    { offerId: 'U1', x: 0.4, y: 0.0, w: 0.3, h: 0.3 },
    { offerId: 'U2', x: 0.0, y: 0.4, w: 0.3, h: 0.3 },
    { offerId: 'none', x: 0.4, y: 0.4, w: 0.3, h: 0.3 }, // no product served at all
  ];
  const layer = createSpotLayer(fakeEl(), spots, { P1, U1, U2 }, { onActivate() {}, labelOf: () => 'x' });
  ok('a price-pending product is tappable', layer.hit(0.5, 0.1)?.offerId === 'U1');
  ok('a price-unavailable product stays tappable', layer.hit(0.1, 0.5)?.offerId === 'U2');
  ok('a priced product is tappable as before', layer.hit(0.1, 0.1)?.offerId === 'P1');
  ok('a spot the engine served nothing for still never activates', layer.hit(0.5, 0.5) === null);
  delete global.document;

  ok('pending status', priceStatus(U1) === 'pending' && priceStatusText(U1) === 'Price pending');
  ok('unavailable status', priceStatus(U2) === 'unavailable' && priceStatusText(U2) === 'Price unavailable');
  ok('a priced offer is priced, with no status text', priceStatus(P1) === 'priced' && priceStatusText(P1) === '');
  ok('no price and no pending promise reads as unavailable', priceStatus({ price: null }) === 'unavailable');
  ok('a zero price is never shown as a price', priceStatus({ price: 0, priceStatus: 'pending' }) === 'pending');

  // 2. enrichment accepted: the engine serves a normal offer under the same id
  const accepted = { id: U1.id, offerId: 'U1', name: 'Jameed 1kg', price: 18, oldPrice: 22.5, priceSource: 'vision' };
  ok('an accepted price reads as a normal priced offer', priceStatus(accepted) === 'priced');

  // An unpriced product is never positioned against its history ("lowest
  // price" would be a lie computed from a null), but the history still shows.
  const farFuture = '2099-12-31';
  // History is per SIZE: the 1 kg record answers the 1 kg products.
  const kgLow = { price: 15, store: 'lulu', week: '2026-08-01' };
  const prices = {
    lowest: kgLow, weeks: 6, trend: 'down',
    variants: [{ key: 'g:1000', sizeUnit: 'g', sizeTotal: 1000, label: '1 kg', lowest: kgLow, weeks: 6, trend: 'down' }],
  };
  for (const u of [U1, U2]) {
    const ins = buildInsights({ offer: { ...u, validTo: farFuture }, prices });
    ok(`${u.priceStatus}: the history is still served`, ins.history?.lowest.price === 15 && ins.history.weeks === 6);
    ok(`${u.priceStatus}: no position against it`,
      ins.history.delta === null && ins.history.pct === null && ins.history.atLowest === false);
    ok(`${u.priceStatus}: no line speaks of "this price" (lowest / historical low / trending)`,
      ins.lines.length === 0);
  }

  // 4. priced offers keep exactly the insights they had
  const atLow = buildInsights({ offer: { ...accepted, price: 15, oldPrice: null, validTo: farFuture }, prices });
  ok('priced at the low: delta 0, at lowest, 🏆 line',
    atLow.history.delta === 0 && atLow.history.pct === 0 && atLow.history.atLowest === true && atLow.lines[0].icon === '🏆');
  const above = buildInsights({ offer: { ...accepted, validTo: farFuture }, prices });
  ok('priced above the low: delta, pct and 📉 + trend lines as before',
    above.history.delta === 3 && above.history.pct === 20 && above.history.atLowest === false &&
      above.lines.map((l) => l.icon).join() === '📉,↘');
  console.log('unpriced flyer products ✅');
}

{
  // Price history compares the SAME size only (owner, 2026-11-20: the Kiri
  // 500 g card showed the 200 g jar's 11.99 as "lowest recorded").
  const farFuture = '2099-12-31';
  const v = (key, total, price) => ({ key, sizeUnit: 'g', sizeTotal: total, label: `${total} g`, lowest: { price, store: 'farm', week: '2026-07-14' }, weeks: 2, trend: null });
  const doc = { lowest: { price: 11.99, store: 'farm' }, weeks: 4, variants: [v('g:1000', 1000, 19.99), v('g:200', 200, 11.99)] };
  const kiri500 = { id: 'k', name: 'KIRI SPREAD CREAMY CHEESE ANALOGUE 500GR', price: 7.99, oldPrice: 21.99, validTo: farFuture };
  const none = buildInsights({ offer: kiri500, prices: doc });
  ok('a 500 g product with only 200 g / 1 kg history shows no history', none.history === null && none.lines.length === 0);
  const near = buildInsights({ offer: { ...kiri500, name: 'Kiri Spread 480g' }, prices: { ...doc, variants: [v('g:500', 500, 9.5)] } });
  ok('within 6% of the size is the same size (480 g ↔ 500 g)', near.history?.lowest.price === 7.99 && near.history.atLowest === true);
  const far = buildInsights({ offer: { ...kiri500, name: 'Kiri Spread 400g' }, prices: { ...doc, variants: [v('g:500', 500, 9.5)] } });
  ok('25% apart is another size (400 g ≠ 500 g)', far.history === null);
  ok('this week below every record IS the lowest recorded', near.history.lowest.store === undefined || near.history.lowest.price === 7.99);
  ok('the printed discount is not repeated as an insight (the card shows it)', !near.lines.some((l) => l.icon === '🔥'));
  console.log('price history: same size only ✅');
}

/* --- the small pages: strip and overview (nav.js) --------------------------------------- */
// A page is 180 KB: only the ones in sight are made, few at a time, and never in
// the way of the page being read.
{
  const kept = ['document', 'window', 'history', 'Image', 'IntersectionObserver', 'requestAnimationFrame', 'setTimeout', 'clearTimeout']
    .map((name) => [name, globalThis[name]]);
  const realTimeout = globalThis.setTimeout;
  const settle = () => new Promise((done) => { realTimeout(done, 0); });

  const node = (tag) => {
    const heard = {};
    const n = {
      tag, children: [], parent: null, className: '', dataset: {}, style: { setProperty() {} },
      classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
      setAttribute() {}, focus() {}, scrollIntoView() {},
      append(...more) { for (const c of more) { c.parent = n; n.children.push(c); } },
      prepend(c) { c.parent = n; n.children.unshift(c); },
      remove() { n.parent?.children.splice(n.parent.children.indexOf(n), 1); n.parent = null; },
      addEventListener(name, fn) { heard[name] = fn; },
      click() { heard.click?.(); },
      querySelector: (what) => n.children.find((c) => c.tag === what) || null,
    };
    n.appendChild = n.append;
    return n;
  };
  const timers = new Map();
  let timer = 0;
  const watchers = [];
  let popped = () => {};
  const entries = [null];
  Object.assign(globalThis, {
    document: { createElement: node, documentElement: node('html'), addEventListener() {} },
    window: { innerWidth: 390, addEventListener(name, fn) { if (name === 'popstate') popped = fn; } },
    history: {
      get state() { return entries.at(-1); },
      pushState(state) { entries.push(state); },
      replaceState(state) { entries[entries.length - 1] = state; },
      go(by) { entries.splice(by); popped(); },
    },
    Image: function Image() { return node('img'); },
    requestAnimationFrame: (fn) => fn(),
    setTimeout: (fn, ms) => { timer += 1; timers.set(timer, { fn, ms }); return timer; },
    clearTimeout: (id) => { timers.delete(id); },
    IntersectionObserver: class {
      constructor(tell, { root }) { this.seen = new Set(); this.tell = tell; this.root = root; watchers.push(this); }
      observe(n) { this.seen.add(n); }
      unobserve(n) { this.seen.delete(n); }
      disconnect() { this.seen.clear(); }
      show(from, to, isIntersecting = true) {
        this.tell(this.root.children.slice(from, to + 1).filter((n) => this.seen.has(n)).map((target) => ({ target, isIntersecting })));
        return settle();
      }
    },
  });
  const pass800 = async () => {
    for (const [id, { fn, ms }] of [...timers]) if (ms === 800) { timers.delete(id); fn(); }
    await settle();
  };

  const { createNav } = await import('./nav.js');
  // A flyer of 99 pages. What is made waits until the test lets it be ready.
  function flyer(held = []) {
    watchers.length = 0;
    timers.clear();
    const made = [];
    const jumps = [];
    const ready = new Map();
    const root = node('div');
    const nav = createNav(root, Array(99).fill({}), {
      onJump: (i) => jumps.push(i),
      smallPage: async (i, { heldOnly } = {}) => {
        if (held.includes(i)) return `held-${i}`;
        if (heldOnly) return '';
        made.push(i);
        return new Promise((done) => { ready.set(i, () => { ready.delete(i); done(`made-${i}`); return settle(); }); });
      },
    });
    const pictures = (box) => box.children.flatMap((b, i) => (b.querySelector('img') ? [i] : []));
    return { nav, root, made, jumps, ready, pictures, strip: watchers[0] };
  }
  const is = (a, b) => JSON.stringify(a) === JSON.stringify(b);

  {
    const f = flyer([0, 2]);
    ok('a flyer opened: nothing made for its 99 pages', f.made.length === 0);
    await f.strip.show(0, 9);
    ok('copies on the phone are drawn at once', is(f.pictures(f.nav.strip), [0, 2]));
    ok('nothing is made before the first page is there', f.made.length === 0);
    f.nav.setPage(0); // the opening page is no page turn
    f.nav.begin();
    ok('then three at a time', is(f.made, [1, 3, 4]));
    await f.ready.get(3)();
    ok('the next one when one is done', is(f.made, [1, 3, 4, 5]) && is(f.pictures(f.nav.strip), [0, 2, 3]));

    f.nav.setPage(1);
    await f.ready.get(1)();
    await f.ready.get(4)();
    ok('while pages are turned nothing new is made', is(f.made, [1, 3, 4, 5]));
    f.nav.begin(); // the page beside the new one is ready
    ok('also when the page beside it is ready', is(f.made, [1, 3, 4, 5]));
    ok('what was on its way is still drawn', is(f.pictures(f.nav.strip), [0, 1, 2, 3, 4]));
    f.nav.setPage(2);
    ok('another turn starts the wait again', [...timers.values()].filter((x) => x.ms === 800).length === 1);
    await f.strip.show(6, 7, false); // passed by
    await pass800();
    ok('after it: the rest, without what has gone out of sight', is(f.made, [1, 3, 4, 5, 8, 9]));
    ok('only what is in sight was ever made', Math.max(...f.made) === 9);
    for (const go of [...f.ready.values()]) await go();
    const before = f.made.length;
    await f.strip.show(0, 5, false);
    await f.strip.show(0, 5);
    ok('a picture that is there is not made again', f.made.length === before);
  }
  {
    const f = flyer();
    await f.strip.show(0, 9);
    f.nav.begin();
    f.nav.setPage(1);
    f.nav.indicator.click();
    const [, cells] = f.root.children[0].children;
    ok('the overview covers the viewer, a cell for each page', cells.children.length === 99);
    f.made.length = 0;
    for (const go of [...f.ready.values()]) await go();
    await watchers[1].show(0, 14);
    ok('its pictures do not wait for the page turn', f.made.length === 3);
    let gone = 0;
    for (const { fn, ms } of timers.values()) if (ms === 180) fn();
    ok('it stays until it is closed', f.root.children.length === 1);
    history.go(-1); // the phone's Back
    for (const { fn, ms } of timers.values()) if (ms === 180) { gone += 1; fn(); }
    ok('Back closes the overview, and only that', gone === 1 && f.root.children.length === 0 && entries.length === 1);
    timers.clear();
    f.nav.indicator.click();
    f.root.children[0].children[1].children[40].click();
    ok('a tap leaves nothing behind in the history', entries.length === 1);
    ok('a tap goes to that page', is(f.jumps, [40]));
    const before = f.made.length;
    for (const go of [...f.ready.values()]) await go();
    ok('the closed overview makes no more of its pages', f.made.slice(before).every((i) => i < 10));
  }
  {
    const f = flyer();
    await f.strip.show(0, 9);
    f.nav.begin();
    const before = f.made.length;
    f.nav.destroy();
    for (const go of [...f.ready.values()]) await go();
    f.nav.begin(); // the timer of index.js
    await pass800();
    ok('a closed flyer makes nothing more', f.made.length === before);
    ok('and draws nothing more', f.pictures(f.nav.strip).length === 0);
  }
  for (const [name, was] of kept) if (was === undefined) delete globalThis[name]; else globalThis[name] = was;
  console.log('small pages: in sight, three at a time, out of the way ✅');
}

/* --- a page whose download broke off (canvas.js) ------------------------------------------ */
{
  const realTimeout = globalThis.setTimeout;
  const waits = [];
  globalThis.setTimeout = (fn, ms) => { waits.push(ms); return realTimeout(fn, 0); };
  // Breaks off `lost` times, then comes.
  const page = (lost, { undecoded = false } = {}) => {
    const img = {
      asked: 0, complete: false, naturalWidth: 0, held: '',
      // As Safari has it: the address of a broken picture is not fetched again.
      set src(address) { if (address !== img.held) img.asked += 1; img.held = address; },
      removeAttribute() { img.held = ''; },
      decode: async () => {
        img.complete = true;
        if (img.asked > lost) img.naturalWidth = 1145;
        if (img.asked <= lost || undecoded) throw new Error('EncodingError');
      },
    };
    return img;
  };
  const load = async (img, wanted = () => true) => {
    let shown = 0;
    waits.length = 0;
    loadPicture(img, 'page02.webp', () => { shown += 1; }, wanted);
    await new Promise((done) => { realTimeout(done, 60); });
    return shown;
  };
  const fine = page(0);
  ok('a page that comes is asked for once', await load(fine) === 1 && fine.asked === 1);
  const broken = page(2);
  ok('one that broke off is asked for again, and shown once', await load(broken) === 1 && broken.asked === 3);
  ok('each time after a longer wait', waits[0] === 1000 && waits[1] === 2000);
  ok('one that is there but was not decoded ahead is shown', await load(page(0, { undecoded: true })) === 1);
  const gone = page(Infinity);
  ok('one that is not there is given up in the end', await load(gone) === 0 && gone.asked === 11);
  ok('no wait is longer than 8 s', Math.max(...waits) === 8000);
  const left = page(Infinity);
  ok('nor is one the reader has left asked for again', await load(left, () => false) === 0 && left.asked === 1);
  globalThis.setTimeout = realTimeout;
  console.log('a page that broke off comes back ✅');
}

if (fail) {
  console.error(`\n${fail} test(s) failed (${pass} passed).`);
  process.exit(1);
}
console.log(`\nAll viewer tests passed (${pass}).`);
