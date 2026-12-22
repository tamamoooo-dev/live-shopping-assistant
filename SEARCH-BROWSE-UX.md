# Search and Browse, 2026-10-23

Card assets: `20261023.cards1`; autocomplete UI: `20261023.mobile1`;
archive/autocomplete data: `20261023.search2`. Publishing uses the existing
GitHub Pages deployment from `main`.

Mobile follow-up: autocomplete UI asset `20261023.mobile1`. WebKit suppresses
the compatibility click after cancelled touch pointerdown, so a completed tap
is accepted on `touchend` instead. Scrolls, cancelled/multitouch gestures and
late worker responses cannot change the pressed choice. Mouse and keyboard
selection keep their existing behavior. Input focus is restored without
scrolling. `scripts/test-autocomplete-mobile.cjs` covers this using iPhone
WebKit and Android Chromium, including blur during a tap and source scope.

- Empty input hides autocomplete, including when recent searches exist.
- A product prefix (including one Arabic letter) completes a product category.
  Choosing it opens brands; choosing a brand opens varieties and sizes.
  Free typing and normal form submission continue to work.
- Selection consumes the completed click, preserves input focus and refreshes
  suggestions. It never changes the source scope. Keyboard and touch use the
  same path.
- Local frequency and recency rank complete canonical suggestions. Compound
  brands and varieties remain complete. The worker returns a wider candidate
  pool so favourites can outrank the default popular brands.
- Autocomplete downloads `data/brochure-suggestions.json.gz` (556 KB), derived
  from the full archive (3.7 MB). Inspection/identity tools retain the full
  archive. No new per-keystroke server or model calls.
- Browse home rails and listing grids request offers independently of the
  summary. A short, versioned session-storage cache survives page reloads;
  failed summaries can retry. Listing revisions reject obsolete filter results.
- Following the user's request to restore the first design, cards again use
  one name, without the added brand row, expandable details or per-size price
  breakdown. Browse uses the browsing language; Search retains its original
  display name. Rails again stretch cards to the same height. Full bilingual
  identity and brand/size details remain in the product sheet. Correct size,
  offer quantity and per-item price disclosures remain on the card.
- 2026-10-29, at the user's request, the brands UI is back to the first design:
  the home section is titled "Brands" with its ten icon tiles and the "All N
  brands" link to one alphabetical page (`#/browse/brands`; the old
  `#/browse/brands/all` link opens the same page, with no tabs). Below the ten
  tiles a "More brands (N)" button adds the next 60 brands in place, in the same
  most-offers-first order, until the full list is shown.
- 2026-10-29, also at the user's request, the brands page lists the brands
  three ways, as chips: Most popular (`#/browse/brands/popular`, the top 100
  by how many stores carry the brand this week, then offers; the badge shows
  the store count), A–Z (`#/browse/brands`, every brand, the original page and
  the default) and Most offers (`#/browse/brands/offers`, the top 100 by live
  flyer offers). All three come from the cached `/browse` summary.

## Since 2026-12-22

- Addresses: `#/search?q=`, `#/browse/rail/drops[/<dept>]` (Biggest discounts),
  `#/browse/dept/<id>`, `#/browse/aisle/<id>`, `#/browse/brands[/<order>[/<dept>]]`,
  `#/browse/brand/<slug>[?q=]`, `#/brochures/store/<id>`. Filters replace the
  address in place; Back leaves the list and returns to the same spot.
- A product opens its product card; the flyer is a button in it. Back and Escape
  close the top layer first: enlarged picture, flyer, card.
- A list shows the kept copy at once, or its known top with empty places for the
  rest, and never moves a card that is already on screen when more arrives. When
  the engine stays silent the cards on screen stay; only a list with nothing to
  show says so and offers to try again.
- Search: size buttons under the box, the Best value order (price per kg, litre or
  piece), the start page with the discounts strip. "Lowest price" is unchanged.
- The app is kept on the phone and opens without a connection.

## Refresh

After replacing the full archive, run from the frontend root:

```powershell
node scripts/build-suggestion-index.mjs
node src/suggestionProjection.test.mjs
```

The projection test verifies the source hash, size budget and canonical query
parity, including Arabic prefixes, brands, varieties and explicit multipacks.

## Validation

23 frontend test files pass. Local Chromium tests with saved public API
responses verify empty input, history and clean-browser first letters, staged
selection, preserved selected/excluded sources, keyboard, touch, normal free
text submission, compact details and both brand tabs.

For a controlled comparison with a 2-second summary delay and 120-ms offers
delay, cards appeared in about 0.7–0.8 seconds rather than 2.8 seconds. A clean
first-letter query took about 1.5–2 seconds rather than 3.5–4.1 seconds. These are
local browser measurements, not a production performance guarantee.
