// priceAlertWatch.test.mjs — a watch's picture (never an empty grey box) and
// its icon when no picture loads. Pure: no DOM, no engine.
import assert from 'node:assert/strict';
import { watchPictures, productIcon } from './priceAlerts.js';

let passed = 0;
const eq = (a, b, m) => { assert.deepEqual(a, b, m); passed += 1; };

// --- pictures, best first ------------------------------------------------------------
const w = {
  id: 'w_1',
  product: { name: 'أونو مناديل مطبخ 12×28', image: null },
  best: { source: 'flyer', image: 'https://cdn.test/flyer-crop.jpg' },
};
const alerts = [
  { watchId: 'w_1', source: 'flyer', image: 'https://cdn.test/old-flyer.jpg' },
  { watchId: 'w_2', source: 'online', image: 'https://cdn.test/other-watch.jpg' },
  { watchId: 'w_1', source: 'online', image: 'https://shop.test/uno.png' },
  { watchId: 'w_1', source: 'online', image: null },
];
eq(watchPictures(w, alerts), ['https://shop.test/uno.png', 'https://cdn.test/flyer-crop.jpg', 'https://cdn.test/old-flyer.jpg'],
  'no picture of its own: store photos from its alerts, then the best flyer crop, then the rest; never another watch\'s');
eq(watchPictures({ ...w, product: { ...w.product, image: 'https://shop.test/own.jpg' } }, alerts)[0], 'https://shop.test/own.jpg',
  'its own picture first');
eq(watchPictures({ ...w, best: { source: 'online', image: 'https://shop.test/best.jpg' } }, [])[0], 'https://shop.test/best.jpg',
  'a store photo of today\'s best before anything else');
eq(watchPictures({ id: 'w_3', product: { image: '' }, best: null }, []), [], 'nothing to show: the icon');
eq(watchPictures({ id: 'w_1', product: { image: 'javascript:alert(1)' }, best: { source: 'online', image: '  ' } }, []), [],
  'no script links, no blank pictures');
eq(watchPictures(null, alerts), [], 'no watch: nothing');
eq(watchPictures({ ...w, best: { source: 'online', image: 'https://shop.test/uno.png' } }, alerts),
  ['https://shop.test/uno.png', 'https://cdn.test/old-flyer.jpg'], 'the same picture once');

// --- the icon: the longest everyday item the name names ------------------------------------
eq(productIcon('نادك حليب طويل الأجل كامل الدسم 12*1لتر'), 'svg:long-life-milk', 'long-life milk, not just milk');
eq(productIcon('أونو مناديل مطبخ 12×28 عبوة 10+2 مجانًا 12 قطعة'), 'svg:kitchen-towels', 'kitchen towels, not tissues');
eq(productIcon('قودي تونة تندرينا في زيت دوار الشمس 80غرام'), 'svg:tuna', 'tuna');
eq(productIcon('Goody Tuna Tenderina 185g'), 'svg:tuna', 'English names too');
eq(productIcon('شيء لا يعرفه أحد'), '🏷️', 'nothing known: a tag, not an empty box');
eq(productIcon(null), '🏷️', 'no name');

console.log(`priceAlertWatch: ${passed} checks passed`);
