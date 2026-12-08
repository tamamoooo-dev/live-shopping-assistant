// flyerLink.test.mjs — a price alert's link to one flyer offer is read back
// into the offer the flyer viewer lands on (2026-12-08: Open showed the list
// of flyers, not the product).
import assert from 'node:assert/strict';
import { flyerLinkOffer, openFlyerLink } from './flyerLink.js';

let passed = 0;
const eq = (a, b, m) => { assert.deepEqual(a, b, m); passed += 1; };

const engineLink = '#/brochures?brochure=lulu%3Acentral%3A2026-W49-810884&page=56&offer=102469961';
eq(flyerLinkOffer(engineLink), {
  store: 'lulu', region: 'central', brochureId: 'lulu:central:2026-W49-810884', pageIndex: 56, offerId: '102469961',
}, 'the engine\'s link: store and region from the brochure id, the page, the offer');
eq(flyerLinkOffer(`https://example.test/app/${engineLink}`)?.pageIndex, 56, 'a full address with the same hash');
eq(flyerLinkOffer('#/brochures?brochure=othaim%3Acentral%3Aw49&page=0&offer=1').pageIndex, 0, 'page 0 is a page');
eq(flyerLinkOffer('#/brochures?brochure=othaim%3Acentral%3Aw49&offer=1').pageIndex, null, 'no page: found by the offer');
eq(flyerLinkOffer('#/brochures?brochure=othaim%3Acentral%3Aw49&page=x').pageIndex, null, 'a page that is not a number');
eq(flyerLinkOffer('#/brochures?brochure=othaim%3Acentral%3Aw49&page=-1').pageIndex, null, 'a negative page');
eq(flyerLinkOffer('#/brochures?brochure=othaim%3Acentral%3Aw49&page=3').offerId, null, 'no offer: the page alone');
eq(
  [
    flyerLinkOffer('#/brochures'),
    flyerLinkOffer('#/brochures?minimarts=manage'),
    flyerLinkOffer('#/brochures/minimarts/someshop'),
    flyerLinkOffer('#/brochures?brochure=lulu&page=2'),
    flyerLinkOffer('https://panda.sa/ar/p/25200'),
    flyerLinkOffer(null),
  ],
  [null, null, null, null, null, null],
  'anything else is not a flyer offer link',
);

eq(await openFlyerLink('https://panda.sa/ar/p/25200'), false, 'a store page is not opened as a flyer');
eq(await openFlyerLink('#/alerts'), false, 'nor is another route');

console.log(`flyerLink.test: ${passed} passed, 0 failed`);
