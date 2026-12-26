# Super Search — Milestone History (archive)

> **This is the archived milestone log.** It preserves, verbatim, the full
> phase-by-phase handoff narrative (designs, decisions, verification runs,
> deployment records) that used to live in `HANDOFF.md`, up to and including
> §25 (2026-07-03). **Do not read this file to get up to speed** — read
> `HANDOFF.md`, which holds the distilled current state. Come here only when
> you need the history of a specific decision or the details of a past
> verification. New milestones are appended at the end of this file.

---

# Project Handoff — Super Search (Live Shopping Assistant)

> **Branding note:** the app was renamed **Souq → Super Search** in §24. Older
> sections below still say "Souq" (historical); the product, repos, and Worker
> names are unchanged — only the user-facing brand and theme changed.

> **Purpose:** This document lets a brand-new session pick up the project cold,
> without reading any prior conversation. It is the source of truth for the
> current state. Keep it updated at the end of each phase.
>
> **Last updated:** 2026-07-03 (latest) · **Phase just completed:**
> **Polishing — Ranking Control, Product Types, Panda Navigation & Super Search
> Rebrand (see §24) — DEPLOYED & VERIFIED IN PRODUCTION.** Four focused
> improvements, no architectural change. (1) **Ranking control:** the results
> grid gained a "Lowest price / Best value" segmented toggle (`src/marketplace.js`);
> Best value ranks by price per comparable unit within the pool's dominant unit
> family, and the choice persists (`lsa.app.rank`). (2) **Product types (the FORM
> attribute):** a new bilingual `productType`/`queryType` classifier (mirrored in
> frontend `src/match.js` and engine `src/matching.js`) gives the same-product
> decision a third attribute alongside brand + family — "Herfy chicken nuggets"
> is no longer treated as, or driven by, "Herfy minced chicken roll" (same brand
> AND chicken family, different form). The comparison excludes known-different
> forms (counted + shown in the summary), equivalence grouping refuses to merge
> them, and the watch monitor got the same `typeMismatch` gate; similar products
> still render in the grid. **Verified live:** a "herfy chicken nuggets" search
> excluded "9 products of a different type" while the headline stayed a nuggets
> product. (3) **Panda navigation restored:** panda.sa's product page is keyed by
> the VARIETY id, but `products-v3` emitted the catalogue `product.id` — so a
> Panda result reached Panda and then rendered "No products found". The
> connector's `normalizeProduct` now emits the variety id for the result `id` AND
> the link (aligning with the suggestions strategy, which already did). **Verified
> against live Panda:** variety id `/v3/products/28874` → 200, old product id
> `18499` → 412; `panda.test.mjs` locks it. (4) **Super Search rebrand:** renamed
> Souq → Super Search (title, wordmark, meta, internal event) with a lighter-blue
> primary theme (CSS `--brand`/`--grad` + theme-color), preserving the clean
> design language. Suites green (frontend match 65/65, compare 45/45, connector
> panda 9/9 + amazon 12/12, engine matching+watches OK); both Workers redeployed
> and verified; frontend pushed to GitHub Pages. **Before this**, the prior phase
> was
> **Polishing — Amazon Reliability, Navigation & Product Understanding (see §23) —
> DEPLOYED & VERIFIED IN PRODUCTION.** Three real-world trust regressions were
> fixed without any new feature or redesign. (1) **Amazon reliability restored:**
> amazon.sa's search layout now renders a compact BRAND `<h2>` before the
> product-title `<h2>`, and the connector's parser took the FIRST `<h2>` — so
> English results were named "Almarai"/"Saudia" (no product words) and the §21
> honest relevance filter then dropped them, which read as "Amazon is broken".
> The parser now extracts title and brand SEPARATELY (brand-led display name,
> like every other store), plus the strike-through list price → `oldPrice` +
> discount; **46/48 English "milk" results now contain the query word (was ~2)**
> and survive filtering. A fixture test (`serverless-connector/src/providers/
> amazon.test.mjs`) locks the regression. (2) **Navigation:** flyer offers now
> open the in-app viewer ON THE OFFER'S OWN PAGE — the engine captures D4D's
> `data-page-id` per page (adapter → collector → pipeline → `meta.json`), the
> viewer accepts a `targetPageId` and the offer's `pageRef` drives it (graceful
> page-1 fallback; converges as flyers refresh weekly). Online cards also guard
> against a missing/relative link. (3) **Product understanding:** the
> aggregator's OWN product category (D4D taxonomy) is now a corroborating
> **family** signal — `offerFamily(offer)` = name-derived family, falling back to
> category when the OCR name is debris (recovering e.g. an "a wwww amm … nada
> greek" offer into yogurt). Only unambiguous categories are mapped and the name
> always wins, so precision is unchanged. Both matching mirrors gained
> `categoryFamily`/`offerFamily`; suites green (frontend match 56/56, compare
> 39/39, connector amazon 12/12, engine selftest incl. live D4D `17/36` lulu
> pages carrying a deep-link pageId). **Before this**, the prior phase was
> **Flyer Coverage — Investigation, Fixes & Per-Retailer Baseline (see §22) —
> DEPLOYED & VERIFIED IN PRODUCTION.** Weekly flyer coverage felt far lower
> than expected; the pipeline was measured stage by stage and the upstream
> (D4D) was proven NOT to be the limit — the frontend was discarding most of
> the engine's relevant offers (a single-language name gate + a 40-offer
> fetch cap), compounded by synonym gaps (colloquial "مويه" returned zero)
> and a weekend freshness hole (no ingest between Wed and Tue while ~21% of
> offers expire Fri–Mon). Fixes: bilingual flyer-offer gating + query-script
> display names (`src/compare.js`), fetch limit 40→120, synonym +
> brand-transliteration additions in BOTH matching mirrors, an OCR-debris
> name guard in the engine's `deriveNames`, and a third weekly ingest cron
> (Tue+Wed+**Fri**). Measured result: **2.75× more flyer offers surfaced**
> on a 40-query bilingual battery, Arabic ≡ English results, and a
> per-retailer extraction/matching baseline recorded in §22.D. **Before
> this**, the prior phase was **Unified Marketplace + Product Understanding +
> Price Monitoring LIVE (see
> §21) — DEPLOYED & VERIFIED IN PRODUCTION.** The search page is now ONE
> unified marketplace: online results and flyer offers render in a single
> ranked grid (source = a store badge + a small "flyer · until <date>" tag),
> per-store state lives in a compact sources strip, and the old per-store
> sections + separate flyer panel are gone. Product understanding gained a
> bilingual **product-family layer** (`productFamily`/`queryFamily`, mirrored
> in frontend `src/match.js` and engine `src/matching.js`): products from
> different families never compete ("كيري مربعات" no longer recommends puff
> pastry; "نادك منزوع الدسم" no longer offers yogurt as the milk alternative),
> full-token-coverage gating keeps look-alikes out of the comparison, and a
> shared best price is attributed to EVERY store that offers it. The §20
> engine deployment that was blocked-on-user is DONE: **Price Monitoring is
> live and verified in production** (watch create → daily check → alert →
> delete, plus the Alerts page end-to-end; a `/offers` search-starvation bug
> and a missing CORS DELETE were found and fixed on the way). **Manuel was
> retired** (dead on D4D since 2025-09; 18 stores remain, all current).
> Amazon's perceived instability was fixed (honest irrelevance filtering +
> client-side retry); Danube's 422 on multi-word Arabic queries was fixed in
> the connector. **Before this**, the prior phase was **Intelligent
> Shopping — Price Comparison Engine + Unified Search + Price Monitoring (see
> §20).** The search page now runs a value-aware **Price Comparison Engine**
> (`src/compare.js`): the "Best buy" is decided by **per-unit value across BOTH
> worlds** — live online results AND this week's flyer offers — with the lowest
> total price kept as its own honest line, a median outlier guard against
> size-parse errors, and the same confidence ladder as before. **Price
> Monitoring (Personal Alerts, Roadmap priority 4) is BUILT**: watches with a
> target price (product-specific by stable id — e.g. Amazon ASIN — or grocery
> across all sources), a daily cron check with strict relevance + size trust
> gates, in-app alerts + optional free ntfy.sh push, and a new **Alerts page**
> (`#/alerts`). Offer search relevance was rebuilt on word boundaries + a
> bilingual synonym bridge (the "eggs returns white-onion flyer offers" class
> of bug is gone), shared by a new engine module (`src/matching.js`).
> **⚠️ DEPLOYMENT STATUS: see §20.H — both repos are pushed and the FRONTEND
> IS LIVE on GitHub Pages (byte-verified, degrades gracefully). Only the two
> engine steps remain — the D1 migration + `wrangler deploy` — blocked by the
> session's permission gate; the user must run/allow them, then verify per
> §20.H.** **Before this**, the prior phase was **Brochure
> Intelligence — Structured Offers + Coverage Expansion + Retention — DEPLOYED &
> VERIFIED IN PRODUCTION (see §19).** The Brochure Engine is now a source of
> STRUCTURED shopping data: it extracts **per-product offers** (price, was-price,
> validity, product image, flyer deep-link, bilingual OCR text) from every
> covered store's current flyers via D4D's `/products/search` JSON API — **no
> OCR of our own, $0** — and serves them at **`GET /offers?q=`** (15,800+
> current offers at deploy). Coverage grew **8 → 19 stores** (Farm, Al Madina,
> Ramez, City Flower, Mark & Save, A Market, Grand Hyper, Makkah, Prime, Hyper
> Al Wafa, AlJazera — all Riyadh, all with current flyers). A **retention
> policy** (metadata forever, bytes a rolling window) now keeps the KV
> namespace inside the Free plan permanently. The frontend search page gained
> an **"In this week's flyers" panel** that puts physical-store flyer prices
> next to the live online results (in-app viewer click-through). **Before
> this**, the prior phase was **Search Intelligence & Reliability (§18).** An **intelligent
> shopping summary** now sits ABOVE the results (cheapest option, best value per
> unit, a **confidence indicator**, and Price History woven in) — and it **only**
> claims a strong "Lowest price" for a **confidently-equivalent product** (same
> brand + size at ≥2 stores), never across different pack sizes/variants. Search
> accuracy was rebuilt in a new pure, unit-tested `src/match.js` (Arabic+English
> normalization, decimal-safe size/pack parsing, relevance + compound-noun
> demotion, irrelevance filtering, equivalent-product grouping). A **7th live
> store, Ninja (نينجا) Market**, was added; **Amazon** reliability rose from ~25%
> to ~80% (retry + UA rotation) and **Danube** was further hardened. HungerStation
> Market and Keeta Market were investigated but are **not addable from a Worker**
> (Cloudflare-gated / signed API) — see §18. **Before this**, the prior phase was
> the **Brochures Page Bug Fixes (multi-flyer engine + page ordering) — DEPLOYED &
> VERIFIED IN PRODUCTION (see §17).** The Brochure Engine now holds **every current
> flyer** a store runs (not one), ranked **main-weekly-flyer-first** (a 1-page
> promo can never displace the main brochure), and the Brochures page shows all of
> them per store with an honest empty state when none is current. **Before this**,
> the prior phase was the **Frontend Redesign (Unified Frontend, full pass) —
> DEPLOYED & VERIFIED IN PRODUCTION (see §16).**
> The frontend is now a two-experience app — **Live Search** (`#/search`) and
> **Brochures** (`#/brochures`) — under one hash-routed shell with desktop top
> nav + mobile bottom tab bar, a rewritten design system (dark mode, skeletons,
> reduced-motion), a price-intelligence panel (lowest recorded + latest per
> store), a dedicated Brochures page (every engine store, every active flyer,
> current/expired clearly distinguished), and an upgraded in-app viewer (swipe,
> preload, focus trap, PDF branch for Othaim). **Frontend-only:** the Core,
> providers, result contract, connector, and Brochure Engine are untouched; no
> API changed; Alerts NOT built (still next). **Before this**, the prior phase
> was the **Brochure Source Migration — deployed & verified (§15).** OffersInMe is
> **removed entirely** as a brochure source and
> replaced by **D4D Online** as the primary aggregator, with a new
> **official-offers-page fallback** when D4D has no current flyer (never a second
> aggregator). The change is confined to the **provider/adapter layer** (a new
> `d4d` adapter + a new `officialLink` collector + 7 rewritten provider configs +
> a small additive pipeline branch and one frontend branch); the Brochure Engine
> architecture, collectors' contract, pipeline, storage, read APIs, and the search
> path are otherwise unchanged. Verified end-to-end against the **live D4D site**
> (§15): all covered stores resolve **current** brochures (e.g. Danube now valid
> to 2026-07-14, vs the stale 2025-W37 OffersInMe held), the in-app viewer serves
> D4D pages through the engine, the currency gate rejects expired flyers, and the
> fallback produces a link brochure. **Before this**, the prior phase was the
> **Unified Interface (Integration) — COMPLETE (first pass).** The three built
> pillars are now wired
> into the **existing search page** (no redesign, no new backend): each all-stores
> search now shows, inline, (a) the **historical lowest price** (price + store +
> date) for tracked products via the Brochure Engine's `/lowest`, and (b) a
> per-store **"Weekly flyer"** button (Brochure Engine `/brochures`) that opens
> that store's current brochure in an **in-app viewer** — the page images are
> served **through the Brochure Engine** (`/asset`), so the user never leaves Souq
> for an external aggregator site. The viewer does prev/next, page counter, zoom,
> store name, and brochure date. Frontend-only change: one new client module
> (`src/brochure.js`) plus additive rendering in `src/app.js`/`styles.css`; the
> Core, providers, and result contract are untouched. Verified end-to-end against
> the live engine (see §14). **Done ahead of Alerts by explicit direction** — the
> user chose to integrate-and-evaluate the existing capabilities before building
> Alerts. · **Next phase:** **Personal Alerts (Pillar 3 cont.)** — NOT started;
> see the **Roadmap (§0)** and TODOs (§9). `StoreSessionCollector` remains
> **deferred** (§0). Discovery is §10; M1 is §11; M2 is §12; **Price History is
> §13; Unified Interface integration is §14**.
>
> **Project vision:** Souq is a **personal Saudi shopping assistant** — a private
> tool for one user, **not a commercial platform**. Three pillars:
> (1) Live online search — *built* (§1–§8); (2) **Weekly brochures for physical
> stores** — *built (M1+M2), §10–§12*; (3) **Price intelligence** — *price history
> built (§13)*, personal alerts *next*. This is the reason the Brochure Engine
> keeps **history**. The current, authoritative build order is the **Roadmap (§0)**.

---

## 0. Roadmap & priorities (authoritative)

> **This is the source of truth for what to build next.** It overrides any
> ordering implied elsewhere in this document or in `brochure-engine/ARCHITECTURE.md`
> (e.g. older "M3 = StoreSessionCollector next" notes). Souq is a **personal
> shopping assistant for one user — not a commercial platform**; scope decisions
> favor a simple, private, low-cost tool over breadth or productization.

**Priorities, highest to lowest:**

1. **Online Search** — ✅ **done** (§1–§8), **upgraded in §18.** Now **seven
   stores** (Ninja added), live multi-store search, an **intelligent shopping
   summary** before results, rebuilt matching/ranking + equivalent-product
   grouping (`src/match.js`), "Show all", Arabic+English, all routed through the
   connector.
2. **Brochure Engine** — ✅ **done, upgraded to structured intelligence (§19).**
   M1 `PdfIndexCollector` (Othaim PDF) + `AggregatorCollector`, weekly Tue+Wed
   fan-out scheduler on the Free plan; aggregator = D4D + official-offers-page
   fallback (§15). **Now 19 stores** (§19: +11 Riyadh groceries), ~49 current
   brochures held, **plus structured per-product OFFERS** (15,800+ current)
   served at `GET /offers?q=` — the price-comparison substrate for physical
   retailers — and a storage **retention policy** that keeps KV inside the
   Free plan forever.
3. **Price History** — ✅ **done** (§13). A **feature of the Brochure Engine**:
   price points **anchored to brochure editions** (the *when*/*where*), price
   *number* from the search connector, lowest-ever (price + where + when) derived
   on read. Deployed & verified; M1/M2 intact. Free plan, D1-only, $0.
4. **Personal Alerts** — ✅ **done (as Price Monitoring, §20).** Watches with a
   user-set target price, checked daily across ALL sources (live online stores
   + current flyer offers): product-specific watches re-find the exact product
   by its stable result id (e.g. an Amazon ASIN); grocery watches sweep every
   source behind relevance + size trust gates. In-app alerts (badge + Alerts
   page) plus optional free push via ntfy.sh (`NTFY_TOPIC` secret). Personal,
   single-user, $0. (It monitors live prices rather than only §13's weekly
   capture — a strict superset of the originally-planned alert.)
5. **Unified Frontend** — ✅ **done (redesigned, §16;** first integration pass
   was §14). The frontend is now a two-experience app: **Live Search** and a
   dedicated **Brochures** page, with Price History woven into search as a
   price-intelligence panel and the UI pre-shaped for Alerts (a disabled
   target-price affordance marks where the control will live). Frontend-only —
   no backend/API change. **Note on ordering:** both the §14 integration and the
   §16 redesign were done *before* Alerts by explicit user direction; Alerts
   (priority 4) is still the next build.

**Explicitly deferred (do NOT build until the above are done and only if still
warranted):**

- **`StoreSessionCollector`** (the former "M3") — reusing search sessions for
  structured promos. Deferred; Price History takes precedence.
- **OCR** / price extraction from brochure images.
- **AI extraction** (LLM-based parsing of brochures/pages into structured data).
- **Advanced analytics** (dashboards, aggregate/market analysis, trend modeling
  beyond a single product's own history).
- **Any paid Cloudflare features** — stay on the **Free plan**. No R2 (KV is the
  approved store), no paid Queues/Workflows, no paid Workers plan. Cost target: **$0**.

Deferred items are not cancelled — they may return once priorities 3–5 are met,
but only if they still serve the personal-assistant goal. Keep future milestones
aligned to this order.

---

## 1. What this is

**Souq** is a personal, live shopping-search web app for Saudi stores. You type a
product (Arabic or English) and it searches multiple stores' live catalogues in
parallel and shows current price, previous price (on offer), image, brand, size,
discount label, and a link. No accounts, no ads, no cached prices — every search
hits the stores live.

Two pieces:
1. A **static frontend** (this repo) hosted on GitHub Pages.
2. A **stateless serverless connector** (separate repo) — a Cloudflare Worker
   that does the store fetch + normalization server-side.

---

## 2. Current architecture

```
Browser (static Souq frontend, GitHub Pages)
   │  Core → Provider → Strategy(ies) → Normalized Result
   │        (Core is store-agnostic; adaptiveSearch remembers the last
   │         working strategy per provider in localStorage)
   ▼  fetch  https://shopping-connector.tamamoooo.workers.dev/search?provider=<id>&q=<query>
Cloudflare Worker (Shopping Connector — stateless)
   │  entry (src/index.js) → registry → connector framework (src/connector.js:
   │  routing, CORS, dispatch) → provider (src/providers/<id>.js) → strategies
   ▼  live fetch to the store's public endpoint
Store (Panda / Tamimi / Danube / Lulu / Amazon / Noon)
```

> **Integration note (§14):** the frontend now *also* reads the **Brochure Engine**
> (`https://brochure-engine.tamamoooo.workers.dev`) for the weekly-flyer link and
> the historical-lowest-price banner. That is a **second, read-only** upstream
> alongside the search connector — it does not change the search path above, and
> all of it is isolated in `src/brochure.js`. No new backend was added; the
> Brochure Engine already existed (§11–§13).

Key architectural facts:

- **All six frontend providers now route through the connector** (`CONNECTOR_BASE`
  in each `src/providers/*.js`). The browser never calls a store directly anymore
  — the connector exists so stores with no CORS / bot protection can still be
  supported without changing the Core or the result contract.
- **The connector mirrors the frontend one layer down** — same provider contract
  `{ id, label, strategies: [{ name, run(query) -> Promise<NormalizedResult[]> }] }`.
- **Normalized Result contract (10 keys) — identical on both sides. This is a
  hard contract; do not change it casually:**
  `{ id, name, image, price, oldPrice, currency, link, size, brand, discountLabel }`
- **Connector is stateless & thin by requirement:** no DB, auth, sessions, or
  cache. Each request does a live fetch. Providers declare strategies best-first,
  so ordering is preserved with zero stored state (the frontend's localStorage
  strategy-memory is a frontend-only optimization).
- **Connector API:**
  - `GET /` → health + provider list.
  - `GET /search?provider=<id>&q=<query>` → `{ provider, query, strategy, count, results: [...NormalizedResult] }`.
  - Errors: `400` missing param, `404` unknown provider/route, `502` all
    strategies failed (with `failures` list). CORS on every response;
    `OPTIONS` preflight → `204`.

---

## 3. Repositories

| Role | GitHub | Local path | HEAD at handoff |
|---|---|---|---|
| Frontend (this repo) | `tamamoooo-dev/live-shopping-assistant` | `C:\Users\majed\Desktop\claude\live-shopping-assistant` | the §23 polishing push (page-accurate flyer viewer, category family, this handoff update) |
| Connector | `tamamoooo-dev/shopping-connector` | `C:\Users\majed\Desktop\claude\serverless-connector` | the §23 polishing push (Amazon title/brand parser, page-id capture, offer category family) |

> Note: the connector's **local folder** is `serverless-connector` but its GitHub
> **repo name** is `shopping-connector`. Both `origin` remotes are under the
> `tamamoooo-dev` org.
>
> **Brochure Engine lives in the connector repo** (decision, §11.E): it is a
> **second, self-contained Worker** at `serverless-connector/brochure-engine/`
> with its own `wrangler.toml`, D1/KV bindings and weekly Cron. The stateless
> search Worker at the repo root is **untouched** — the two share a repo, not a
> deployment or state (this is ARCHITECTURE.md §12.2's in-repo alternative).

---

## 4. Live URLs

- **Frontend (production):** https://tamamoooo-dev.github.io/live-shopping-assistant/
- **Connector (production):** https://shopping-connector.tamamoooo.workers.dev
  - Health/list: `GET https://shopping-connector.tamamoooo.workers.dev/`
  - Search: `GET https://shopping-connector.tamamoooo.workers.dev/search?provider=panda&q=milk`

---

## 5. Implemented stores & status

All six exist as providers on **both** the frontend and the connector, and are
wired into the UI (dropdown + checkbox chips).

| Store | id | Source / method | Status |
|---|---|---|---|
| Panda | `panda` | Public JSON API (`api.panda.sa`), strategies `products-v3` → `suggestions-v3` | **Stable** — production-grade, clean contract |
| Tamimi | `tamimi` | ZopSmart JSON API (`shop.tamimimarkets.com/api/layout/search`) | **Stable (experimental)** — clean JSON, no auth, EN/AR |
| Danube | `danube` | Spree JSON API (`danube.sa/api/products.json?q[name_cont]=`) | **Stable (experimental)** — EN/AR, sale prices. Connector retries transient upstream failures once (see note below) |
| Lulu | `lulu` | Akinon list JSON (`gcc.luluhypermarket.com/{en-sa\|ar-sa}/list?...&format=json`) | **Stable (experimental)** — EN/AR, SAR via pz-locale/pz-currency cookies |
| Amazon | `amazon` | PA-API 5.0 strategy (`pa-api`, tried first, **unconfigured→skips**) then search-HTML parse (`amazon.sa/s`) | **Best-effort** — see caveat below |
| Noon | `noon` | Noon Minutes search-page RSC flight (`minutes.noon.com/{saudi-en\|saudi-ar}/search`) | **Best-effort (experimental)** — parses server-rendered JSON; main noon.com blocks datacenter IPs, Minutes does not |
| Ninja | `ninja` | Ninja Market public "fahras" search (`public.ananinja.com/fahras/search/products`) after bootstrapping a **guest `DeviceToken`** from the storefront | **Stable (experimental)** — EN/AR, Riyadh store (`storeId=1`), prices in cents. Added §18. Token cached in-isolate, refetched on 401 |

> **All seven stores exist on both the frontend and the connector.** The seventh,
> **Ninja Market**, was added in the Search Intelligence milestone (§18). Two more
> markets were investigated and **rejected** (§18.E): **HungerStation Market** (its
> product-search / menu API is Cloudflare-gated to datacenter IPs — the darkstore
> vendor resolves but its catalogue does not) and **Keeta Market** (a Meituan
> "Sailor" signed mobile API, geo-gated) — neither offers a clean free-text search
> from a Cloudflare Worker.

- The frontend marks `amazon` and `noon` as **best-effort** (`BEST_EFFORT` set in
  `src/app.js`), giving them a friendlier "temporarily unavailable" message on
  failure instead of a hard error.
- **Amazon caveat (improved §18):** no credential-free product API exists, so the
  active path scrapes public search HTML and hits Amazon's anti-bot interstitial on
  a share of requests. As of §18 the `search-html` strategy **retries up to 5×
  with a rotating User-Agent + browser-like headers**, because the interstitial
  clears on retry — measured Worker success rose from **~25% to ~80%**. It still
  isn't guaranteed (Amazon stays **best-effort**). The durable fix remains
  **PA-API 5.0**, already implemented as the `pa-api` strategy and tried first; it
  skips instantly while unconfigured. To activate (no code change): set Worker
  secrets `PAAPI_ACCESS_KEY`, `PAAPI_SECRET_KEY`, `PAAPI_PARTNER_TAG` (optional:
  `PAAPI_HOST`, `PAAPI_REGION`, `PAAPI_MARKETPLACE`) and redeploy.
- **Danube resilience note:** Danube's Spree origin occasionally drops a single
  request from Cloudflare's edge (transient 5xx / reset), which surfaced as an
  intermittent "Could not reach Danube". The connector's Danube provider
  (`serverless-connector/src/providers/danube.js`) now retries once on transient
  failures (5xx / 429 / network error) with a short backoff; a 4xx (except 429)
  stays final. This was preventive hardening — no reproducible code fault was
  found; the origin was healthy when investigated. If Danube "breaks" again,
  first check the origin directly:
  `curl -A Mozilla "https://danube.sa/api/products.json?q%5Bname_cont%5D=milk&per_page=20"`.
  **Further hardened §18:** now **3 tries** (was 2), it guards a 200-response with
  a non-JSON body (an HTML error/challenge page) as a retryable blip instead of a
  hard throw, and it presents as a same-origin XHR (`X-Requested-With`, `Referer`)
  to reduce edge drops.

---

## 6. Current UI / features

> **Redesigned 2026-07-02 — the authoritative description is §16.** Summary:

- **Branding:** "Souq — personal shopping assistant". Single-page app:
  `index.html` + `styles.css` + ES modules in `src/`. No build step.
- **Two primary experiences under one hash-routed shell** (`#/search`,
  `#/brochures`): desktop top nav, mobile bottom tab bar.
- **One search model** (same Core, providers, and result contract underneath):
  the store chips are the single scope control — every selected store is
  searched in **parallel**, results **grouped by store** with a colored dot +
  count badge per section (one store selected behaves the same, just one
  section). The old All/Single mode toggle is gone. Selection persists in
  localStorage. Recent searches + tracked-product hints on the home state.
- **Smart Ranking:** client-side re-ranking of each store's results by relevance
  to the query; the top `DEFAULT_LIMIT = 4` are shown up front.
  - Tiering per field: exact (100) > prefix (80) > whole-word (70) > partial (60)
    > multi-token all-present (45) / some-present (20+hits). Name match dominates;
    brand match counts ×0.7. Stable sort (ties keep store order).
  - Implemented entirely in `src/app.js` (`tierScore` / `relevance` / `rankItems`,
    wired into `runSearch`). Result objects are untouched — only
    order and count shown.
- **"Show all" expansion:** each store keeps its **full ranked list** (all
  already-fetched results, typically up to 20–60) and shows a **"Show all N" /
  "Show fewer"** toggle below its top 4. Expanding renders the rest from memory —
  **no new search / network call**. Each store section expands independently.
  Implemented as `resultsBlock(items, limit)` in `src/app.js`; button style
  `.show-all` in `styles.css`. Store count badges show the **true total found**
  (e.g. "30").
- **Arabic + English:** input language auto-detected; Arabic input searches the
  Arabic catalogue and links to Arabic product pages. Product names render RTL.
- **Adaptive search:** the Core tries a provider's strategies in order, remembers
  the one that worked in `localStorage`, tries it first next time, and rediscovers
  another if it stops working.
- **Mobile-first:** 16px inputs (avoids iOS Safari zoom), safe-area insets,
  spinner/loading states, per-store loading and failure notes. No login/settings.
- **Brochure + Price History integration (§14, redesigned in §16):** search
  results carry read-only Brochure-Engine capabilities. A **price-intelligence
  panel** (lowest recorded + latest capture per store with delta vs the low)
  appears above results when the query is a tracked product (milk/eggs, from
  `/prices`). Each store section shows a **flyer chip with the validity date**
  (stale-marked when expired) that opens the brochure in the **in-app viewer**
  (`src/viewer.js`; pages served through the engine's `/asset`). Covers Panda,
  Tamimi, Danube, Lulu (Amazon/Noon have no brochure). The dedicated
  **Brochures page** (`src/brochures.js`, §16) shows all 8 engine stores. All
  Brochure-Engine knowledge is isolated in `src/brochure.js`; every feature is
  best-effort (engine down → nothing shown) and never blocks the live search.

---

## 7. Important project rules

1. **The normalized result shape is a contract.** Same 10 keys on frontend and
   connector. Changing it means touching every provider on both sides — avoid.
2. **Core / framework stay store-agnostic.** Store-specific logic lives only in
   `src/providers/<store>.js`. Adding a store = add a provider file on **both**
   repos (and register it in the connector's `src/index.js` and the frontend's
   `src/app.js` STORES list + `index.html` controls). The Core never changes.
3. **Connector stays stateless & thin.** No DB, auth, cache, or sessions.
   Providers list their most reliable strategy first.
4. **Trunk-based development.** Work commits directly to `main`; pushing `main`
   deploys. No feature-branch/PR flow is in use for this project.
5. **Commit trailer:** end commit messages with a `Co-Authored-By:` line naming
   the current Claude model (currently
   `Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>`).
6. **Docs are partially stale.** `README.md` and `CHANGELOG.md` still describe the
   original single-store "Panda Live Search v1.0.0". The app has since been
   renamed **Souq**, grown to **6 stores**, routed everything through the
   **connector**, and added **Smart Ranking** — none of which is reflected there.
   Treat **this HANDOFF.md** as current; the README/CHANGELOG refresh is a TODO.
7. **It's a personal tool reading public store endpoints.** Not affiliated with
   any store; be considerate with request volume.

---

## 8. Deployment workflow

### Frontend (this repo) — GitHub Pages
- **No build step.** Pure static ES modules with relative paths; `.nojekyll`
  present so `src/` is served untouched.
- **Deploy = commit to `main` + `git push origin main`.** GitHub Pages rebuilds
  from `main` / root automatically (~1–2 min + CDN propagation).
- **Verify a deploy:** poll the live bundle until it reflects the commit, e.g.
  `curl "https://tamamoooo-dev.github.io/live-shopping-assistant/src/app.js?cb=$RANDOM"`
  and grep for the change. The Pages metadata API (`/repos/.../pages`) returns 404
  unauthenticated even though Pages is enabled — that's expected, not a failure.
- **Local dev:** `node server.js` → http://localhost:5173 (zero-dependency static
  server; honors the `PORT` env var). ES modules won't load over `file://`, so a
  server is required. A preview `launch.json` lives at
  `C:\Users\majed\Desktop\claude\.claude\launch.json` with `panda` (5173,
  `autoPort` on) and `connector` (8787) entries.

### Connector — Cloudflare Worker
- **Deploy:** `npx wrangler login` then `npx wrangler deploy` →
  `https://shopping-connector.<subdomain>.workers.dev`. No bindings/secrets/services
  required — pure compute. Config in `wrangler.toml` (`name = "shopping-connector"`,
  `main = "src/index.js"`).
- **Local dev:** `node dev.mjs` → http://localhost:8787 (tiny Node adapter; Workers
  run on Web APIs global in Node 18+). Or `npx wrangler dev`.
- **Amazon PA-API:** activate via `npx wrangler secret put PAAPI_ACCESS_KEY` /
  `PAAPI_SECRET_KEY` / `PAAPI_PARTNER_TAG`, then redeploy. No code change.

> **Environment notes (verified this session):** Node lives at
> `C:\Program Files\nodejs` but is **not on PATH** for the default shells — add it
> (`export PATH="$PATH:/c/Program Files/nodejs"`) or use the full path. Wrangler is
> **already authenticated** (OAuth, `tamamoooo@gmail.com`, `workers:write`), so
> `npx --no-install wrangler deploy` works without an interactive login. The
> browser-preview tool serves the frontend locally but stays pinned to
> `localhost` (cross-origin navigation to the Pages URL doesn't stick); the local
> bundle equals the committed code, so verify locally then confirm the deployed
> bundle with `curl`. Preview **screenshots time out** on the external product
> images — rely on `preview_eval` DOM inspection for verification instead.

---

## 9. Remaining TODOs (priority order)

> Ordered to match the **Roadmap (§0)**. Priorities 1–3 (Online Search, Brochure
> Engine, Price History) are complete, and the **Unified Interface first pass**
> (§14) is now integrated; the next milestone is **Personal Alerts**.

1. ~~**Finish the §20 engine deployment**~~ — **DONE (§21, 2026-07-03):** the
   D1 migration + engine deploy ran, Price Monitoring is live and verified in
   production. Only the optional phone-push step remains:
   `npx wrangler secret put NTFY_TOPIC` (topic name = the shared secret; pick
   something unguessable and subscribe to it in the ntfy app — no account
   needed).
2. **Usability gaps found integrating the Unified Interface (§14.D) — mostly
   closed by the §16 redesign.** Status:
   (a) **partially addressed** — the home state now advertises which products
   have history ("Price history available" chips), but the watchlist is still
   only milk/eggs; growing `products.js` remains the real fix (the UI picks new
   products up automatically via `trackedProducts()`).
   (b) **still open** — the viewer opens the whole brochure, not the searched
   product within it (per-product location needs OCR — out of scope, §0).
   (c) **fixed (§16)** — flyer chips now show the validity date and a visible
   stale marker when the newest held flyer has expired.
   (d) **fixed (§16)** — the price-intelligence panel shows the latest captured
   price per store next to the lowest ever, with the delta.
3. **Amazon durability.** Configure PA-API secrets on the Worker (Amazon Associate
   account with PA-API access) so `pa-api` becomes the active path and results stop
   depending on the fragile HTML scraper — or formally accept Amazon as best-effort.
4. **Refresh README.md & CHANGELOG.md.** Bring them up to date with Souq branding,
   the 6-store multi-store architecture, connector routing, and Smart Ranking.
   (They still describe single-store "Panda Live Search v1.0.0".)
5. **Best-effort store monitoring.** Amazon (anti-bot) and Noon (RSC-flight
   parsing) are fragile to upstream markup changes; add a lightweight way to notice
   when they silently stop returning results.
6. **Price-match quality (Price History follow-up, §13).** The weekly capture uses
   the connector's best-ranked result for a query, which can mis-match loosely
   (e.g. "milk" → a milk *chocolate* biscuit at some stores). Tighten with a
   per-product `match` rule or explicit per-store product ids when it matters.
   **New option since §19:** the structured flyer offers are themselves a
   candidate price source for the capture (the §13.G seam takes any source) —
   a flyer-offer price IS a brochure price, but its OCR-derived matching needs
   the same care before wiring it in.
7. **Offer display-name quality (§19 follow-up).** `name`/`name_ar` are derived
   heuristically from the aggregator's OCR text; most are good, some are noisy
   and some English names land in `name_ar` (mixed-script OCR lines). The UI
   fallback chain (name → nameAr → category) plus the product image crop keeps
   cards usable. Improving the deriver is engine-side only (`offers/contract.js`
   `deriveNames`); names self-refresh on every weekly ingest (upsert).
8. ~~**Manuel is effectively dead on D4D**~~ — **RETIRED (§21, 2026-07-03):**
   provider removed from the engine + frontend, stale D1 row marked
   non-current (history rows kept). Re-add as a one-line provider config if
   D4D ever republishes it.

**Deferred (per §0 — not TODOs now):** `StoreSessionCollector` (former M3), OCR /
brochure price extraction, AI/LLM extraction, advanced analytics, and any paid
Cloudflare features (R2, paid Queues/Workflows/Workers).

_Done recently (no longer TODO): **Unified Interface integration (§14)** —
Brochure Engine + Price History wired into the search page, verified live;
**Price History (Pillar 3)** (§13) — deployed & verified; **Brochure Engine
M1 + M2** (§11, §12); **Brochure Engine Discovery (§10)**, Smart Ranking,
per-store "Show all" expansion, Danube transient retry._

---

## 10. Brochure Engine — Discovery Report (Pillar 2)

> **Status:** Discovery **complete** (2026-07-01). No code written, no repo
> modified except this handoff. This section is the source of truth for the
> Brochure Engine's architecture before implementation begins.

### 10.A Executive summary
Ten candidate retailers investigated. They collapse into **three delivery
realities**, not ten bespoke integrations:
- **Official clean PDFs (region-tagged):** Othaim, Farm — a *stable HTML index
  page* whose per-week PDF link rotates.
- **Official but hard:** Carrefour + Lulu web brochures are **bot-protected**
  (Carrefour digital leaflet timed out / Akamai; Lulu `instore-promotions` →
  **HTTP 403**, Akinon). Panda/HyperPanda/Danube/Tamimi have e-commerce/app
  backends but **no clean official web PDF** brochure.
- **Aggregator-carried (all 10, incl. Riyadh):** ClicFlyer, D4D Online,
  Tiendeo/getcata, OffersInMe normalize every retailer into per-city
  **page-image sets**. Only channel covering **Manuel** (which has no official
  brochure) and the protected/app-only stores.

**Two headline decisions:** (1) build **reusable collectors by pattern, not one
per store**; (2) the Brochure Engine is **stateful** (remember current week,
dedupe, keep history for Pillar 3) → it is a **separate subsystem**, deliberately
**not** bound by the search connector's stateless-&-thin rule.

### 10.B Per-retailer findings

| Store | Weekly? | Where / format | Riyadh/Central? | Auto-detect | Auto-download w/o bypass | Stable URL | Difficulty | Strategy |
|---|---|---|---|---|---|---|---|---|
| **Panda** | Yes | E-commerce + **app**; no clean web PDF. Aggregators carry it | via aggregator | aggregator yes / app hard | aggregator yes | index stable; app opaque | Med-High / **Low** (aggr) | aggregator now; later Panda API session |
| **HyperPanda** | Yes | Same parent (Panda Retail Co.) — shares/parallels Panda promo | via aggregator | same as Panda | same as Panda | same | Med-High / **Low** | **same collector as Panda** |
| **Othaim** | Yes | **Official PDF**: `othaimmarkets.com/othaim-promotions/?pid=18` → `/api/pdfOffers/<id>.pdf` | **Yes — "Central Region" pid=18** | **Yes** (scrape index) | **Yes** (public PDF) | index stable; **PDF name rotates weekly** | **Low** | **`PdfIndexCollector`** (reference) |
| **Carrefour** (MAF) | Yes | **Bot-protected** web-app digital leaflet (timeout/Akamai); not a plain PDF | Yes | official **hard** | official: needs headless/bypass → avoid | opaque | High / **Low-Med** (aggr) | **`AggregatorCollector`** |
| **Lulu** | Yes | Official `instore-promotions` → **HTTP 403** (Akinon). Region PDFs exist | Yes | official med-hard | naive no (403); **reuse search session** | region PDFs | **Medium** | reuse Lulu Akinon session OR aggregator |
| **Danube** | Yes | Official Spree (in search); "Riyadh Weekly Promotion" flyer exists | Yes | medium | likely yes | medium | **Medium** | aggregator now; later Danube session |
| **Tamimi** | Yes | Official ZopSmart (in search); "Super Weekly" flyer | Yes | medium | likely yes | medium | **Medium** | aggregator now; later Tamimi session |
| **Farm** | Yes | **Official PDF**: `farm.com.sa/en/Offers_Regions/2` → `/PDF/Offers/Ar/<num><region>.pdf` | **Yes — Riyadh bundled in a multi-region PDF** | **Yes** (scrape index) | **Yes** (public PDF) | index stable; **PDF name rotates weekly** | **Low** | **`PdfIndexCollector`** (same as Othaim) |
| **Manuel** | Yes | **No official brochure site found** — aggregator-only | via aggregator (Riyadh present) | aggregator only | aggregator yes | aggregator | **N/A official / Low-Med** | **`AggregatorCollector` only** |
| **Nesto** | Yes | Official nesto.sa; heavy aggregator coverage. KSA skews Western/Eastern | limited Riyadh | aggregator yes | aggregator yes | aggregator | **Med / Low** | **`AggregatorCollector`** |

### 10.C Pattern groups
- **A — Official "stable index → weekly PDF" (region-param):** **Othaim, Farm** → **one** `PdfIndexCollector`, config-driven `{ indexUrl, regionSelector, pdfLinkPattern }`.
- **B — Bot-protected official web-app:** **Carrefour, Lulu** → avoid bypass; use aggregator or (Lulu) the session we already own.
- **C — E-commerce + app, no clean web brochure:** **Panda, HyperPanda**, partly Danube/Tamimi/Nesto → app API or reuse existing search backend.
- **D — Third-party aggregator (covers ALL 10):** ClicFlyer / D4D / Tiendeo/getcata / OffersInMe → **one** `AggregatorCollector` (one adapter per aggregator).

### 10.D Recommended architecture
Reuse the proven **Provider → Strategy → normalized-contract** discipline, as a
**new stateful subsystem** (not inside the search connector):
1. **Three reusable collectors, not ten:**
   - **`PdfIndexCollector`** (Pattern A) — ships covering Othaim + Farm; new
     PDF-index stores are **config additions, not code**.
   - **`AggregatorCollector`** (Pattern D) — start with **one** aggregator;
     instantly covers Panda, HyperPanda, Carrefour, Lulu, Danube, Tamimi,
     Manuel, Nesto for Riyadh.
   - **`StoreSessionCollector`** (Patterns B/C, later) — **reuses the live-search
     connector's existing sessions** (Panda API, Lulu Akinon, Danube Spree,
     Tamimi ZopSmart) for **structured** promo items: already normalized, feeds
     Pillar 3, and **sidesteps OCR**.
2. **Per-store Brochure Provider = ordered collector strategies (best-first)**,
   just like search (e.g. Othaim `[pdfIndex]`; Carrefour `[aggregator]`;
   Panda `[storeSession?, aggregator]`). Core stays store-agnostic.
3. **Proposed normalized Brochure contract** (same discipline as the 10-key
   result shape): `{ store, region, title, validFrom, validTo, detectedAt,
   sourceType: pdf|images|flipbook|api, sourceUrl, pdfUrl,
   pages: [{ index, imageUrl }], checksum }`.
4. **Stateful storage (new):** object store for PDFs/images (e.g. Cloudflare R2)
   + metadata store (KV/D1) + a **weekly Cron trigger** that polls providers,
   dedupes by `checksum`, keeps history (the basis for Pillar 3).

### 10.E Implementation order
1. **`PdfIndexCollector` → Othaim + Farm (Central/Riyadh).** Cleanest/official;
   proves the pipeline: **detect → download → store → dedupe → expose**.
2. **`AggregatorCollector` → one aggregator.** Unlocks the other 8 stores for
   Riyadh in one collector — max coverage per unit of code.
3. **`StoreSessionCollector`** reusing the 4 existing search sessions (Panda,
   Lulu, Danube, Tamimi) → structured promo → direct Pillar 3 input.
4. Upgrade individual stores from aggregator → official where it's worthwhile.

### 10.F Risks (maintainability-first)
- **Aggregator dependency (biggest):** third-party ToS + retailer copyright, can
  restructure/block, freshness lag, watermarks, app-gated detail. → treat as a
  *strategy* never the sole one; keep official PDFs primary; don't hard-depend on
  one aggregator.
- **Bot-protection churn (Carrefour, Lulu):** do **not** build bypass; prefer the
  session we own (Lulu) or the aggregator.
- **Weekly PDF URL churn (Othaim, Farm):** **always discover from the stable
  index; never hardcode a PDF URL.**
- **Region bundling:** "Central/Riyadh" isn't uniform (Farm bundles Riyadh +
  Eastern + Western in one PDF; Othaim has a discrete Central `pid`). Needs a
  per-store region map.
- **Price extraction is OCR-hard:** flyer PDFs are graphical; structured prices
  for Pillar 3 are a separate hard problem — `StoreSessionCollector` avoids it.
- **Storage growth & dedupe:** checksum-dedupe from day one.
- **Legal posture:** personal tool over public endpoints — keep snapshots
  private, poll gently (weekly Cron, not aggressive).

---

## 11. Brochure Engine — M1 Implementation (PdfIndexCollector, Othaim)

> **Status:** M1 **deployed & verified in production** (2026-07-01) at
> `https://brochure-engine.tamamoooo.workers.dev`, against the live Othaim site.
> Lives in the connector repo as a second Worker. Source of truth for the design
> is `brochure-engine/ARCHITECTURE.md`; this section records what was actually
> implemented, how it refines that design, and the production deployment (§11.E).

### 11.A What M1 delivers
The reference vertical slice proving the architecture: **detect → download →
dedupe → store → index → expose** for Othaim's Central (= Riyadh) weekly brochure,
via a **fully generic `PdfIndexCollector`**. Only M1 was built — **no** OCR, price
intelligence, frontend, `AggregatorCollector`, or `StoreSessionCollector`.

### 11.B Layout (all under `serverless-connector/brochure-engine/`)
```
src/
  contract.js              normalized BrochureDoc + edition/id/row helpers (§4/§5.2)
  engine.js                Core: CORS, routing, best-first collector dispatch, ingestAll, cron (§3/§6/§8)
  pipeline.js              checksum → dedupe → store → index, idempotent (§6.1)
  collectors/pdfIndex.js   the GENERIC PdfIndexCollector factory (§7.1)
  providers/othaim.js      PURE CONFIG: region map + Othaim-specific resolve (§5.3)
  storage/objectStore.js   ObjectStore interface: R2 impl + KV impl (§5)
  storage/metadataStore.js MetadataStore interface: D1 impl (§5.2)
  storage/local.js         fs + in-memory impls (dev/verify only)
  index.js                 Worker entry: registry + binding wiring + scheduled()
schema.sql                 D1 schema (§5.2) with ux_checksum unique index
dev.mjs                    local harness; `node dev.mjs selftest` runs the full E2E proof
wrangler.toml              second Worker: D1 + KV bindings + weekly cron
```
- **Discipline preserved exactly:** store-specific knowledge lives ONLY in
  `providers/othaim.js`. Core, collector, pipeline and storage never learn a
  store name. Provider→Strategy→normalized-contract mirrors the search connector.
- **Generic collector, Farm-ready:** adding Farm = a new `providers/farm.js`
  (its own `resolve`) + one registry line. **Zero** collector changes (§10.D.1).

### 11.C Verified behaviour (`node dev.mjs selftest`)
Run 1: detects `central-region-offers-corner`, downloads a real 908 KB `%PDF-`,
stores + indexes it as edition `2026-W27`. Run 2 (same week): **`deduped: 1,
new: 0`** — the checksum gate + `ux_checksum` unique index prevent a re-store.
`GET /brochures?store=othaim&region=central` returns the BrochureDoc;
`GET /asset/brochures/othaim/central/2026-W27/original.pdf` streams the PDF.

### 11.D Architectural refinements discovered during implementation
1. **Othaim's index moved.** The Discovery URL `…/othaim-promotions/?pid=18` is
   gone (404). The promotions index is now **`othaimmarkets.com/offers`**, a
   **Next.js App-Router** page backed by **Contentful**. The region→brochure map
   is delivered in the page's **RSC "flight" payload**; the weekly PDF is at
   `/api/pdfOffers/<brochureId>-<version>.pdf`. **Both** the id and version
   rotate weekly. Othaim's `resolve` therefore, every run: decodes the flight →
   finds the region by its **stable human slug** (`central-region-offers-corner`)
   → reads the current brochure id → locates the full weekly PDF filename. This
   is the §10.F "never hardcode the PDF URL" rule, realized. The old
   `pid`/`(\d+)\.pdf` regex from the design is obsolete; the slug is the durable
   key. (This churn is exactly why the collector resolves fresh each run.)
2. **Storage backend for M1 = D1 + KV, not R2.** R2 is **not enabled** on the
   Cloudflare account (`code: 10042`, dashboard action required) and the OAuth
   token lacks R2 scope. Per the storage-interface design (§5) and the
   architecture's own KV fallback (§5.2/§12), M1 uses **D1 for metadata + KV for
   bytes**. A ~1 MB brochure fits KV's 25 MiB limit comfortably. **Swapping to R2
   later is a one-line binding change + swapping `createKvObjectStore` for
   `createR2ObjectStore`** in `index.js` — nothing upstream changes. R2 /
   long-term storage is deferred to a later milestone (per direction).
3. **Repo placement = inside the connector repo** (no third repo), as a second
   self-contained Worker. Search Worker at root is untouched.
4. **Transient-retry hardening.** Othaim's origin occasionally returns a
   transient 502 (observed during verification) — same behaviour the connector
   already hardens for Danube (§5). The collector's fetch now retries **once** on
   5xx/429/network with a short backoff; 4xx (except 429) is final.

### 11.E Deployment — LIVE IN PRODUCTION (verified 2026-07-01)
**Production URL:** `https://brochure-engine.tamamoooo.workers.dev`
(separate Worker from the search connector at
`https://shopping-connector.tamamoooo.workers.dev` — different deployment, same
repo, same Cloudflare account `tamamoooo@gmail.com`).

**Cloudflare resources (M1):**
- **Worker:** `brochure-engine` · weekly Cron `0 6 * * 1` (Mon 06:00 UTC).
- **D1 database:** `brochure-engine`, id `50bbe1ea-aca0-4f1d-abfd-c586335d82ba`
  (region EEUR). Schema (`schema.sql`) applied `--remote`; `ux_checksum` unique
  index present.
- **KV namespace (object store):** `BROCHURES_KV`,
  id `38b0639256a34d1ebd7d96dcb55d0a9b`. Holds the PDF bytes + `meta.json`
  (R2 still not enabled; KV is the approved M1 fallback, one-line swap later).
- **Secret:** `INGEST_SECRET` (Worker secret, guards `POST /ingest`). Not
  committed; rotate with `npx wrangler secret put INGEST_SECRET`.

**How it was deployed (repeatable, from `brochure-engine/`):**
```
npx wrangler d1 execute brochure-engine --remote --file=./schema.sql
printf '%s' "<secret>" | npx wrangler secret put INGEST_SECRET
npx wrangler deploy
```
Redeploys are just `npx wrangler deploy` (idempotent; the ingest dedupes).
Local dev still needs no cloud: `node dev.mjs` / `node dev.mjs selftest`.

**Production end-to-end verification (all ✅):** Worker reachable (`GET /` 200);
Othaim collector `detected:1` for Central/Riyadh; PDF downloaded (929,931 bytes,
`%PDF-`); **duplicate detection post-deploy** (2nd `POST /ingest` →
`deduped:1, new:0`); metadata written (D1 row + `meta.json`); read API returns
the expected BrochureDoc (`othaim:central:2026-W27`); asset retrieval streams the
PDF with a **byte-exact sha256 match** to the recorded checksum
(`3ec0bce0…3528f607`); **no regression** to the search Worker (healthy, 6
providers, live search returns results).

**Production-specific findings / notes:**
- **First-request `error code: 1042`** immediately after the first deploy — the
  workers.dev route was still propagating. Resolved itself within ~seconds
  (retry with backoff). Expected for a brand-new workers.dev subdomain; not a
  code fault. Retry-on-deploy if you see it.
- **`workers.dev` + Preview URLs enabled by default** (wrangler warned, because
  neither is pinned in `wrangler.toml`). Fine for M1 (we *want* the public
  read API). To lock down later, set `workers_dev`/`preview_urls` explicitly.
- `wrangler secret put` on a not-yet-deployed Worker **created the Worker first**
  (non-interactive fallback "yes"), then `deploy` uploaded the code — harmless
  ordering, noted so it isn't mistaken for a stray Worker.
- The public read endpoints are intentionally CORS-open (frontend will call
  them); `POST /ingest` is the only guarded route.

### 11.F API surface implemented (§8)
- `GET /` — health + `held` (current store/region/edition list).
- `GET /brochures?store=&region=` — current BrochureDoc(s); omit `store` → all current.
- `GET /brochures/history?store=&region=` — prior editions (Pillar 3 substrate).
- `GET /asset/<key>` — streams stored PDF/meta bytes.
- `POST /ingest?store=` — guarded by `X-Ingest-Secret`; cron calls `ingestAll` directly.

### 11.G M2 roadmap — `AggregatorCollector` (next)
Per ARCHITECTURE.md §7.2 / §9. One new collector + one adapter unlocks the other
8 stores for Riyadh in one unit of code.
1. **Add `collectors/aggregator.js`** — a second collector factory emitting the
   same `Candidate[]` (`{ doc, bytes, contentType }`), `sourceType: "images"`,
   checksum over concatenated page-image bytes. Adapter interface:
   `{ name, listBrochures(storeKey, city) → { pages:[imageUrl], validFrom, validTo, sourceUrl } }`.
2. **Pick one aggregator** — recommend **ClicFlyer** (broadest KSA coverage,
   Discovery §10.B); confirm before building. One adapter first.
3. **Wire as a fallback, never sole** — for stores that also have an official
   collector, the aggregator sits *after* it in the provider's `strategies`
   (best-first dispatch already supports this: `collectBestFirst` in engine.js
   tries the next collector only if the prior yields nothing). New aggregator-only
   stores (e.g. Manuel) get a provider with `strategies: [aggregator]`.
4. **`pages[]` now populated** — the contract already carries `pages:[{index,
   imageUrl}]`; store each page image in the object store under the edition prefix.
5. **No collector/pipeline/Core changes needed** beyond the new collector +
   provider configs — that's the payoff of the M1 abstractions.

Deferred beyond M2 (unchanged from §9/§10.E): `StoreSessionCollector` (M3, feeds
Pillar 3, OCR-free), Farm as a second `PdfIndexCollector` config, R2/long-term
storage, and PDF→page-image rendering for PDF sources.

---

## 12. Brochure Engine — M2 Implementation (AggregatorCollector, OffersInMe)

> **Status:** M2 **deployed & verified in production** (2026-07-02) at
> `https://brochure-engine.tamamoooo.workers.dev`, against the live aggregator.
> One reusable `AggregatorCollector` + one adapter covers 7 additional stores for
> Central/Riyadh. Source of truth for the design is `brochure-engine/ARCHITECTURE.md`
> §7.2/§9; this section records what was actually built and how it refines the plan.
>
> **⚠️ SUPERSEDED (2026-07-02) — see §15.** The **OffersInMe** adapter this section
> describes has been **removed**. The reusable `AggregatorCollector` remains; only
> its adapter changed to **D4D Online**, plus a new official-offers-page fallback.
> Read §12 for the collector/pipeline design that still holds; read **§15** for the
> current aggregator and fallback behaviour. Any OffersInMe specifics below (slug
> maps, `central-province` include matchers, the OffersInMe URL scheme) are history.

### 12.A What M2 delivers
The second reusable collector, proving the aggregator pattern end-to-end:
**detect → download page images → dedupe → store → index → expose** for 7 stores
that have no reliable official web brochure, via a **fully generic
`AggregatorCollector`** driven by an **adapter** (one per aggregator) and
**per-store region config**. Only M2 was built — **no** OCR, Price Intelligence,
`StoreSessionCollector`, or frontend. M1 (Othaim PDF) was not modified.

**Stores now covered (all Central/Riyadh):** Othaim (M1, official PDF) + **Hyper
Panda, Carrefour, LuLu, Danube, Tamimi, Manuel, Nesto** (M2, aggregator images).
= **8 providers held in production.**

### 12.B Aggregator chosen: OffersInMe (not the Discovery's ClicFlyer)
ARCHITECTURE §12.3 *recommended* ClicFlyer "confirm before building." On
inspection **ClicFlyer's web frontend returns HTTP 503 to every datacenter
request** (WAF-blocks non-residential IPs) — unusable from a Cloudflare Worker.
**OffersInMe** (`ksa.offersinme.com`) server-renders clean, fetchable pages for
all target stores and was reachable, so it is the M2 adapter. The collector is
adapter-driven precisely so this is a **one-line swap** (§10.F risk #1: "don't
hard-depend on one aggregator"); adding ClicFlyer/Tiendeo later = a new adapter,
zero collector change.

**OffersInMe shape (verified live):** store page
`ksa.offersinme.com/hypermarkets/<slug>-offers` → links to
`/leaflet/<slug>-<leafletId>`; each leaflet page carries `Valid from/to` dates and
page images at `offersin.me/leaflet/Y/M/D/<leafletId>/<leafletId>-<n>-<slug>.<ext>`
(`<ext>` = webp or jpeg; `<n>` = 0-based page index).

### 12.C New/changed files (all under `brochure-engine/`)
```
src/collectors/aggregator.js          NEW  generic AggregatorCollector factory (§7.2)
src/collectors/adapters/offersinme.js NEW  the OffersInMe adapter (aggregator-generic)
src/providers/{hyperpanda,carrefour,lulu,danube,tamimi,manuel,nesto}.js  NEW  PURE CONFIG
src/scheduler.js                      NEW  Architecture C: runFanOut + SELF dispatcher (§12.E/§12.H)
src/pipeline.js                       EDIT additive image-set path (PDF path byte-unchanged)
src/engine.js                         EDIT register-agnostic Core (pickStalestStore removed — no longer needed)
src/index.js                          EDIT register 7 providers; fan-out scheduled() via SELF binding
dev.mjs                               EDIT register providers; selftest now M1 + M2
wrangler.toml                         EDIT cron Tue+Wed all-stores fan-out; + SELF service binding (§12.E)
```
- **Discipline preserved:** store knowledge lives ONLY in the 7 provider files
  (each ~15 lines: OffersInMe slug + region matcher). The collector is
  aggregator-agnostic; the adapter is store-agnostic; Core/pipeline/storage never
  learn a store name. Adding an aggregator store = one provider file + one
  registry line (§10.D.1).
- **Region map (§5.3) is per-provider and non-uniform, by necessity:** LuLu tags
  leaflets `central-province` (provider sets `include:/central-province/`); Manuel
  publishes per-city `riyadh-…`/`jeddah-…` (`include:/riyadh/`); Hyper Panda /
  Carrefour / Danube / Tamimi are national (default other-region `exclude`); Nesto
  mixes national + Dammam (default `exclude` drops the Eastern flyers). This is
  exactly the "region bundling not uniform" risk (§10.F) that the region map answers.

### 12.D Architectural refinements discovered during implementation
1. **Image-set pipeline path (additive).** A collector may now emit
   `{ doc, pages:[{index,bytes,contentType,url}] }` (images) as well as the M1
   `{ doc, bytes, contentType }` (PDF). The pipeline stores each page as
   `…/<edition>/pageNN.<ext>`, sets `doc.pages=[{index,imageUrl}]`, and computes the
   **checksum over the page bytes concatenated in page order** (§4/§7.2). The PDF
   branch is byte-for-byte unchanged (M1 intact). Realizes §5.1 "original.pdf … or
   /pageNN.jpg for image sets."
2. **`pages[]` live in `meta.json`, not the D1 row.** The `brochures` table has no
   pages column (M1 schema, unchanged — no migration). So `GET /brochures` returns
   `pages:[]` (the row projection), and the populated `pages[]` (with object keys)
   is in the stored **`meta.json`**: fetch `GET /asset/brochures/<storageKey>/meta.json`,
   then stream any page via `GET /asset/<imageUrl>`. Verified in production.
3. **One brochure per store+region+edition (§4).** A store may run several
   concurrent leaflets; the collector selects the single **most current** one
   (validity window contains today → else latest `validTo` → else newest id), which
   keeps the contract's one-per-store+region identity and avoids `id` collisions.
4. **Panda ≡ Hyper Panda on the aggregator.** OffersInMe merges Panda into a single
   `hyper-panda-offers` listing (plain `panda-offers` redirects away), and Discovery
   §10.B records they share promos. Modeled as **one** `hyperpanda` provider (also
   required by the global `ux_checksum` dedupe: two providers ingesting identical
   bytes could not both be stored). Panda is covered *through* Hyper Panda.
5. **Bounded work per run:** collector caps `maxCandidates=4` leaflet fetches +
   `maxPages=40` image downloads (≈45 subrequests/store) — gentle (§10.F legal
   posture) and within the Worker subrequest budget (see §12.E).

### 12.E Scheduler — Architecture C: Self Service-Binding Fan-out (FINAL)
The account is on the **Workers Free plan (50 external subrequests / *invocation*)**.
An image-set store pulls ~45 subrequests, so ingesting all 8 stores in **one**
invocation overflows the budget (`Too many subrequests`). The **key platform
fact** the final design exploits: the 50-limit is **per invocation**, and every
Worker invocation gets its **own fresh budget**.

**An interim design** (now replaced) ran a **daily** cron refreshing **one
stalest store per fire** (`pickStalestStore()`), which kept each invocation in
budget but **spread the 8 stores across ~8 days**. That is **unacceptable**:
Saudi brochures drop on a single publication day (Tue/Wed), so all stores must
refresh **together**, not staggered. A full architecture comparison (independent
invocations, queues, workflows, service bindings, cron fan-out) was done and
**Architecture C was approved** — it is the only option that refreshes all stores
together **on the Free plan at $0**, with the smallest change and a replaceable
mechanism.

**Architecture C — how it works (see `src/scheduler.js`, `src/index.js`):**
- The cron fires **Tue + Wed at 06:00 UTC** (`0 6 * * 2,3` = 09:00 AST). Each
  fire refreshes **all 8 stores together**.
- `scheduled()` **fans out** to one **independent child Worker invocation per
  store** via a **`SELF` service binding** (`wrangler.toml [[services]] binding =
  "SELF"`). Each child runs the existing, already-budget-safe single-store ingest
  (`POST /ingest?store=<id>`, ~45 subrequests) and carries its **own fresh
  50-subrequest budget** — so the all-stores refresh fits Free. The coordinator
  itself makes only **8 service-binding calls** (≪ 50) and touches no storage, so
  it stays trivially within its own budget/CPU (1 coordinator + 8 children = 9
  invocations, well under the 32-per-request cap).
- **Running both Tue AND Wed** catches whichever day the brochures actually drop;
  the pipeline's **checksum dedupe** makes the second fire (and any re-fire) free
  of extra writes.
- **Replaceable by design (a requirement):** the fan-out *mechanism* is isolated
  behind a single `dispatchStore(storeId)` function. `runFanOut` (the
  store-agnostic "refresh every registered store concurrently" policy) never
  learns *how* a store is dispatched. Migrating to another Cloudflare-native
  scheduler (e.g. a **Queue** producer+consumer, if the project ever moves to a
  paid plan for stronger delivery guarantees) is a swap of the dispatcher factory
  in `scheduler.js` — the collectors, pipeline, storage, and Core stay unchanged.
- **On-demand refresh** is unchanged: `POST /ingest?store=<id>` (single store, the
  same path the fan-out invokes). `POST /ingest` (all stores in one invocation)
  remains best-effort / paid-plan-only and is **not** how the cron works.

### 12.F Production verification (all ✅, 2026-07-02)
- **Deployed:** `npx wrangler deploy` (D1 + KV bindings unchanged; no schema
  migration). Health `GET /` → 200, 8 providers listed.
- **All 7 aggregator stores ingested** via `POST /ingest?store=<id>`: each
  `detected:1, new:1, failed:0`. `GET /brochures` → **8 current brochures held**
  (7 `sourceType:images` + Othaim `pdf`), each with a distinct `sha256:` checksum.
- **Dedupe:** re-ingesting LuLu → `deduped:1, new:0` (checksum gate + `ux_checksum`).
- **Expose:** an image brochure's `meta.json` lists 40 page keys; `GET /asset/…/page00.webp`
  streams `image/webp` (168 KB).
- **M1 intact:** Othaim still `sourceType:pdf`, edition `2026-W27`, PDF streams
  929,931 bytes `%PDF-` with the **same checksum `3ec0bce0…`** recorded in §11.E.
- **No search-connector regression:** `GET /` ok (6 providers), `panda` "milk"
  search returns 30 live results.
- **Local proof:** `node dev.mjs selftest` runs M1 (Othaim PDF) **and** M2 (LuLu
  images) end-to-end (dedupe, read, page-asset). `node dev.mjs selftest <store>`
  targets any aggregator store.

### 12.G Notes, caveats & M3 roadmap
- **INGEST_SECRET was rotated this session** to run the production verification
  ingests (the prior value was unknown/uncommitted). It remains a Worker secret
  (not committed); rotate again with `npx wrangler secret put INGEST_SECRET`.
- **Aggregator data freshness (expected, not a bug):** as of 2026-07-02 OffersInMe's
  freshest Central flyers pre-date today (marked internally by `validTo`); **Danube
  and Manuel lag notably** (~2025-09 on the aggregator). The engine faithfully stores
  the **latest available** flyer and records `validFrom/validTo`, so staleness is
  visible. A **freshness monitor** (ARCHITECTURE §11) — alert when a store hasn't
  refreshed in N weeks — is the natural follow-up.
- **Price History (Pillar 3) is now BUILT as a Brochure Engine feature — see §13.**
  Per the Roadmap (§0), the former "M3" `StoreSessionCollector` is **deferred**;
  Price History was built instead, *inside* this same Worker (not a separate
  service), anchoring price points to brochure editions. The **next build is
  Personal Alerts** (§0/§9). (`StoreSessionCollector` remains a *possible later*
  Pillar 3 input, only after Alerts + the Unified Frontend, and only if still
  warranted.)
- **Deferred (per §0):** `StoreSessionCollector`, OCR / brochure price extraction,
  AI/LLM extraction, advanced analytics, and any paid Cloudflare features (R2 /
  long-term storage, paid Queues/Workflows). Also deferred: Farm as a second
  `PdfIndexCollector` config, PDF→page-image rendering, and a second aggregator
  adapter (e.g. Tiendeo) for cross-checking freshness.

### 12.H Scheduler finalization — Architecture C, deployed & verified (2026-07-02)
The last piece of M2: replacing the interim one-store-per-day rotation (§12.E)
with **Architecture C (Self Service-Binding Fan-out)** so all 8 stores refresh
**together** on the Tue+Wed publication days, still on the **Free plan**. Design
approved after a full comparison of Cloudflare-native options (independent
invocations, queues, workflows, service bindings, cron fan-out); C won on **$0
cost + smallest change + replaceable mechanism**.

**What changed (scheduler only; collectors/providers/pipeline/storage untouched):**
`src/scheduler.js` (new: `runFanOut` + `createServiceBindingDispatcher`),
`src/index.js` (`scheduled()` now fans out via `env.SELF`), `src/engine.js`
(dead `pickStalestStore` removed), `wrangler.toml` (cron `0 6 * * 2,3` + `SELF`
service binding). Deployed version `686f6bfe`.

**Production verification (all ✅, 2026-07-02):**
- **Deploy:** `npx wrangler deploy` — bindings now `DB` (D1) + `BROCHURES_KV` (KV)
  + **`SELF` (Worker, the fan-out target)**; schedule `0 6 * * 2,3`.
- **Fan-out orchestration** unit-checked (isolated `runFanOut` + dispatcher):
  a failing store does not block others; the dispatcher hits
  `POST /ingest?store=<id>` on `SELF` with the ingest secret; missing `SELF`
  fails fast.
- **`scheduled()` runs on the edge:** triggered the real handler via
  `wrangler dev --remote --test-scheduled` → `Ran scheduled event` HTTP 200, no
  throw. *(Caveat: that test harness cancels `ctx.waitUntil` after the handler
  returns — a harness limitation, not real-cron behaviour. Real Cron Triggers
  await the I/O-bound `waitUntil`; the coordinator is almost pure I/O-wait so it
  stays within the CPU budget.)*
- **All 8 stores refresh together, in budget (the substantive proof):** fired the
  exact per-store work the fan-out dispatches — **8 concurrent `POST /ingest?store=<id>`
  against production** — **all completed in 28 s wall-clock**, each
  `detected:1, failed:0`, **no `Too many subrequests` anywhere** (each child had
  its own 50-budget), and **all `deduped:1`** (checksum gate recognised the
  unchanged M2 content → idempotent, zero extra writes).
- **M2 intact:** `GET /brochures` → **8 held** (7 `images` + Othaim `pdf`).
- **M1 no regression:** Othaim PDF streams **929,931 bytes `%PDF-`** with the
  **same sha256 `3ec0bce0…3528f607`** recorded in §11.E.
- **No search-connector regression:** `GET /` ok (6 providers); `panda` "milk"
  → 30 live results.
- **Local proof unchanged:** `node dev.mjs selftest` still runs M1 (Othaim PDF) +
  M2 (LuLu images) end-to-end green.

**Notes / caveats:**
- **`INGEST_SECRET` was rotated this session** to run the production fan-out
  verification (prior value uncommitted/unknown, per §12.G). Still a Worker secret
  (not committed); rotate with `npx wrangler secret put INGEST_SECRET`.
- **Post-rotation propagation race (expected):** immediately after rotating the
  secret, one of the 8 concurrent ingests (`tamimi`) hit an edge isolate still
  holding the pre-rotation secret → a one-off `403`; it succeeded on retry seconds
  later once propagation settled. Not a code fault — allow a few seconds after
  rotating before hammering `/ingest`.
- **Cron day/time are tunable** in `wrangler.toml`; Tue+Wed 06:00 UTC (09:00 AST)
  is the current best guess for Saudi publication timing — adjust if observed
  drops differ.

---

## 13. Price History — Implementation (Pillar 3, a Brochure Engine feature)

> **Status:** **deployed & verified in production** (2026-07-02) at
> `https://brochure-engine.tamamoooo.workers.dev`. Built **inside the existing
> Brochure Engine Worker** (approved direction: "Price History is a feature of the
> Brochure Engine, not an independent service"). No new Worker, no new database —
> one new D1 table + one service binding. M1 and M2 are **byte-for-byte intact**.

### 13.A The model (why it's brochure-anchored)
Price History records, per tracked product, **the lowest historical price, where
it occurred, and when** — the milestone's exact requirement. The design decisions,
forced by the constraints (Free plan; **no OCR, no `StoreSessionCollector`, no AI
extraction, no paid services, no frontend**):
- **Brochures are the backbone of the history.** Each price point is **anchored to
  a store's current brochure edition**: the **edition is the *when*** (the weekly
  bucket), the **store is the *where***. The Brochure Engine already retains
  editions as history (§11/§12), so those editions *are* the price-history
  skeleton — a product only accrues history for a store during weeks that store
  has a brochure. This is what makes brochure prices (not a daily poller) the
  primary source of the lows.
- **The search connector supplies only the price *number*.** Brochure images would
  need OCR (out of scope), so the one automated price source is the live search
  connector. Its **current** price is sampled **once per brochure edition** (weekly,
  on the existing brochure cron) — **not** a daily search-driven time-series. Live
  "current market price" display remains the connector's existing job.
- **Lowest-ever is derived, not stored** (kept simple for a personal tool):
  `MIN(price)` over the edition-anchored points, carrying that point's store
  (*where*) and edition/`observedAt` (*when*). Ties keep the **earliest**
  occurrence.

### 13.B What was built (all additive, inside `brochure-engine/`)
```
schema.sql                     EDIT  + price_points table + ux_price_point unique index (brochures table untouched)
src/storage/priceStore.js      NEW   D1 PriceStore: record (idempotent) / getHistory / getLowest / listProducts
src/storage/local.js           EDIT  + in-memory PriceStore (dev/selftest parity)
src/priceHistory.js            NEW   contract (PricePoint), recordPrices (edition-anchored capture), read shaping, CONNECTOR search clients
src/products.js                NEW   PURE CONFIG watchlist (milk, eggs) — the only place a store name appears
src/engine.js                  EDIT  + GET /lowest, /prices, /prices/history; + guarded POST /prices/record; health lists products
src/index.js                   EDIT  build priceStore + CONNECTOR search client into ctx; scheduled() captures prices AFTER the brochure fan-out
wrangler.toml                  EDIT  + [[services]] CONNECTOR = shopping-connector (reach the search engine)
dev.mjs                        EDIT  + offline deterministic Price History selftest (node dev.mjs pricetest | selftest)
```
- **Discipline preserved:** store knowledge lives ONLY in `products.js`. The Core,
  `priceHistory`, pipeline and storage never learn a store name. A product only
  gets points at stores present in **both** engines (LuLu, Tamimi, Danube, and
  Panda via brochure id `hyperpanda` ≡ search id `panda`).
- **No regression by construction:** M1/M2 code paths are unedited; Price History
  is new files + additive routes/wiring sharing the same D1 binding.

### 13.C API surface (added)
- `GET /lowest?product=<id>` → `{ product, lowest: { price, store, edition, observedAt, … } }` — the headline (price + where + when).
- `GET /prices?product=<id>` → lowest-ever + latest price per store.
- `GET /prices/history?product=<id>` → the full time series (Pillar 3 substrate).
- `POST /prices/record` → guarded by `X-Ingest-Secret`; runs the capture now. The
  cron calls `recordPrices` directly (no HTTP) after the brochure fan-out.
- `GET /` health now lists `priceHistory: { products, tracked }`.

### 13.D Scheduling & budget (reuses the existing weekly cron)
No new cron. The existing Tue+Wed fan-out (`scheduled()`, §12.H) now, **after** the
brochure fan-out completes (so the current editions it anchors to are committed),
runs `recordPrices` in the **coordinator** invocation. Capture makes only a handful
of cheap `CONNECTOR` search calls (no image downloads), so it stays far inside the
Free-plan 50-subrequest budget. If the watchlist ever grows large, the same
Architecture-C `SELF` fan-out (one child per product) applies — the capture is
already isolated behind `recordPrices`.

### 13.E Production verification (all ✅, 2026-07-02, version `500a773c`)
- **Schema applied** `--remote` (now 2 tables; `brochures` untouched). **Deployed**
  with bindings `DB` (D1) + `BROCHURES_KV` (KV) + `SELF` + **`CONNECTOR`
  (shopping-connector)**.
- **Live capture** (`POST /prices/record`): **8 points recorded** (`milk`+`eggs` ×
  lulu/tamimi/danube/hyperpanda), each anchored to that store's **real** current
  edition (lulu `2026-W26`, tamimi `2026-W26`, danube `2025-W37`, hyperpanda
  `2026-W20`), price from the live connector (e.g. LuLu milk **7 SAR**, Almarai).
- **Idempotent:** re-record → **`deduped: 8, recorded: 0`** (the `ux_price_point`
  unique index).
- **Reads:** `GET /lowest?product=milk` → 7 SAR @ lulu @ `2026-W26`;
  `/lowest?product=eggs` → 13.95 @ lulu @ `2026-W26`; `/prices/history?product=milk`
  → 4 points; health `tracked: [milk, eggs]`.
- **M1 no regression:** Othaim still edition `2026-W27`, `sourceType:pdf`, PDF
  streams **929,931 bytes `%PDF-`** with the **same sha256 `3ec0bce0…3528f607`**
  (§11.E). **M2 no regression:** `GET /brochures` → **8 held**. **Search connector
  no regression:** `GET /` ok (6 providers), `panda` "milk" → 30 live results.
- **Local proof:** `node dev.mjs pricetest` (offline, deterministic) proves
  edition-anchoring, dedupe, lowest (price/where/when), lows-only-drop, and
  brochure-less stores are skipped. `node dev.mjs selftest` runs **M1 + M2 + Price
  History** end-to-end green.

### 13.F Notes, caveats & next (Personal Alerts)
- **`INGEST_SECRET` rotated this session** to run the guarded `/prices/record`
  verification (prior value uncommitted, per §12.G). Still a Worker secret (not
  committed); rotate with `npx wrangler secret put INGEST_SECRET`. Same
  post-rotation propagation race applies — allow a few seconds (the verification
  succeeded on attempt 1 after a short wait).
- **Match quality is best-effort (TODO §9.6).** Capture takes the connector's
  **best-ranked** result for the query, which can mis-match loosely (observed:
  "milk" → "Choco Leibniz Milk Chocolate Biscuit" at Danube). The mechanism is
  correct; sharpen with a per-product `match` rule or explicit per-store product
  ids where it matters. Keep watchlist queries specific.
- **Watchlist is intentionally tiny** (`milk`, `eggs`) — a personal tool. Add
  products by editing `src/products.js` only.
- **Next milestone — Personal Alerts (§0/§9):** set a target price per tracked
  product; notify when a captured point drops below it. Builds directly on these
  edition-anchored points and the same weekly capture. Still Free plan, $0.

### 13.G Replaceable price source (by design)
The **price *source* is a swappable seam**, so it can be replaced later (e.g. by
**brochure parsing**) **without redesigning the feature**. Everything that defines
Price History — the `PricePoint` contract, the **brochure-edition anchoring**
(store = *where*, edition = *when*), idempotent capture + `ux_price_point` dedupe,
the derived lowest-ever, the D1 `price_points` table, and the read API
(`/lowest`, `/prices`, `/prices/history`) — is **source-agnostic** and stays
unchanged. Only the price *number* comes from an injectable source:
- `recordPrices(ctx, { products, searchClient })` takes the source as a
  **parameter**; it is never hard-wired. The source contract is tiny —
  `search(provider, query) → results[]` — and the price is extracted by the
  isolated `pickPricedResult(results)` helper in `src/priceHistory.js`.
- Today that source is the **search connector** via the `CONNECTOR` service
  binding (`createServiceBindingSearchClient`), with an HTTP variant for dev
  (`createHttpSearchClient`). The `dev.mjs` selftest already swaps in a scripted
  in-memory source — proof the seam is real.
- **To change the source later** (e.g. a brochure-price parser once OCR/structured
  extraction is in scope, or a `StoreSessionCollector`), write one new
  source object honoring that contract (returning a price for the anchored
  product/store) and pass it to `recordPrices`. **No change** to the contract,
  anchoring, storage, dedupe, lows, scheduling, or read API. This keeps the
  approved model — *brochures are the history backbone; the price number is
  pluggable* — future-proof.

---

## 14. Unified Interface — Integration (Pillars 1+2+3 on the search page)

> **Status:** **first pass complete & verified** (2026-07-02). A **frontend-only**
> integration of the three already-built pillars into the **existing** Souq search
> page. No redesign, no new backend service, no architecture change, and **Alerts
> deliberately NOT built** (per direction). The goal was **usability, not visual
> polish** — get the system into real daily use so gaps surface (they did, §14.D).

### 14.A What this milestone delivers
The search page (Pillar 1, unchanged) now also shows, inline and read-only:
1. **Historical lowest price (Pillar 3).** A **"Lowest recorded" banner** above the
   results — **price + store (where) + date (when)** + the matched product name
   (linked to the store page) — shown when the query is a **tracked product**
   (milk/eggs). Sourced from the Brochure Engine `GET /lowest?product=<id>`.
2. **Brochure availability + in-app viewer (Pillar 2).** Each store section carries
   a **"📖 Weekly flyer"** button that opens that store's **current brochure in an
   in-app viewer** (§14.F). The page images are served **through the Brochure
   Engine** (`/asset/…`), so the user **never leaves Souq** for the external
   aggregator. Availability comes from `GET /brochures`; the page list from the
   stored `meta.json`. Shown for the stores present in both engines — **Panda**
   (brochure id `hyperpanda`), **Tamimi, Danube, Lulu**; **Amazon/Noon** have no
   brochure, so no button.

Both work in **All-stores** and **Single-store** modes.

### 14.B How it was built (files, all in the frontend repo)
```
src/brochure.js   NEW  the ONLY place the frontend knows the Brochure Engine: its
                       URL, the search-id→brochure-{store,region} map (panda→
                       hyperpanda/central, lulu/tamimi/danube→central), the tiny
                       query→product matcher (milk/eggs, mirrors §13 products.js),
                       and thin readers loadBrochures()/brochureForStore()/
                       lowestForProduct()/storeLabel() + assetUrl()/
                       loadBrochurePages() (page images served THROUGH the engine).
                       Never throws.
src/app.js        EDIT additive rendering only: prependLowestBanner(), fillFlyer()
                       (opens the viewer), openBrochureViewer() + brochureDateLabel()
                       (the in-app viewer, §14.F), a flyer slot in storeSection(),
                       calls in runSingle/runMulti, loadBrochures() warmed at
                       startup. Core/providers/result contract UNTOUCHED.
styles.css        EDIT additive: .price-history/.ph-* banner, .store-flyer button,
                       .store-flyer-slot, .store-meta, and the .bv-* viewer (overlay,
                       panel, stage, controls). Reuses the existing palette
                       (var(--brand)/--grad/--brand-soft) — no redesign.
```
- **Discipline preserved (project rule 2):** every Brochure-Engine specific fact
  (URL, store-id mapping, tracked products) lives in `src/brochure.js`. The Core,
  the search providers, and the 10-key result contract are unchanged.
- **Read-only & best-effort:** the page only *reads* the Brochure Engine's public
  API. Every call is wrapped so an unreachable/erroring engine simply renders
  **nothing extra** — the live search is never blocked or altered. Calls are also
  **token-guarded** (the same `inFlight` token search uses), so a newer search
  cancels a stale banner/flyer render. `/brochures` is fetched **once per page
  visit** and cached (flyers change weekly — gentle polling, per §10.F).

### 14.C Verification (live, via the local dev server + real engines)
Ran the real page (`node server.js` / preview) against the **production** search
connector and Brochure Engine:
- **All-stores "milk":** banner → **"Lowest recorded · 7.00 SAR · at Lulu ·
  Jul 2, 2026"**, product name linked; flyer buttons present on Panda/Tamimi/Danube/
  Lulu, **absent** on Amazon/Noon; base search unaffected (168 results / 6 stores).
- **In-app viewer (Lulu flyer):** opens an overlay titled **"Lulu"** with date
  **"Jun 24, 2026 – Jun 30, 2026"**, counter **"1 / 40"**, first image loaded from
  **`brochure-engine…/asset/brochures/lulu/central/2026-W26/page00.webp`** (served
  through the engine, `naturalWidth` 709 — **not** an aggregator URL). Verified:
  **Next** advances (3/40, page02.webp) and enables **Prev**; **zoom-in** ×2 sets
  the image to 200% and enables **zoom-out**; paging resets zoom; **Next** disables
  at **40/40**; background scroll is locked while open; **Esc** (and the ✕ / backdrop)
  closes and restores scroll.
- **Single-store Lulu "milk":** banner + a `.store-meta` flyer bar render above the
  grid in the right order (`price-history`, `store-meta`, results).
- **Untracked "chocolate":** **no** price banner (correct); flyer still shown for a
  brochure store (Danube), and the empty flyer bar is removed for Amazon.
- **No console errors.** (Preview **screenshots time out on the external product
  images** in the results grid — a known constraint, §8 — so verification was
  DOM-based via `preview_eval`, the documented approach. The *viewer's* images load
  fine; they are engine-served, not external.)

### 14.D Usability issues & missing features found through real use
Captured as TODO §9.2; summarized here as the milestone's evaluation output:
- **History covers only 2 products, with no discoverability cue.** The banner only
  appears for milk/eggs (the §13 watchlist), and nothing tells the user which
  queries have history. Biggest felt gap. → grow `products.js` and/or hint tracked
  terms.
- **Flyer is store-level, not product-level.** The viewer opens the whole brochure;
  it doesn't jump to the searched product (needs OCR — out of scope, §0).
- **Flyer staleness is invisible.** Some current flyers are old (Danube `2025-W37`,
  Hyper Panda `2026-W20`) but look as fresh as a current one. Surfacing `validTo`
  would help (ties into the §12.G freshness monitor).
- **Lowest-ever shown without today's price.** The user can't tell at a glance if
  *now* is a good deal. A **current-vs-lowest** comparison is the obvious next
  step — and is Alerts-adjacent (the banner is the natural place for an Alerts
  target control, §9.1).

### 14.E What was intentionally NOT done
- **No Alerts** (the next milestone, §0/§9.1) — not started, by direction.
- **No new backend / no architecture change** — pure frontend integration reading
  existing public APIs; the connector and Brochure Engine were not modified. The
  engine *already* downloads and serves brochure page images (§12.D.1), so the
  in-app viewer needed **zero** engine change — it just reads `meta.json` + `/asset`.
- **No redesign** — existing components, layout, and palette reused; additions are
  a banner, a flyer button, and a modal viewer, all in the existing style.
- **No OCR, no product detection** in the viewer — it is a plain page flipper.

### 14.F In-app brochure viewer (v1)
A simple full-screen modal (`openBrochureViewer` in `src/app.js`, `.bv-*` in
`styles.css`) that flips through the brochure's page images. **The user never
leaves the app**, and no page ever loads from the external aggregator — every
image streams from the Brochure Engine's `/asset/<key>` (the engine downloaded
and stored them during ingest, §12.D.1). v1 scope exactly as requested:
- **Prev / Next** page navigation (buttons + ◀/▶ arrow keys; disabled at the ends).
- **Page counter** (`n / total`).
- **Zoom** in/out (1×–3×, buttons + `+`/`-` keys; resets on page change; when
  zoomed the stage scrolls/pans).
- **Store name** and **brochure date** (the validity window `validFrom – validTo`,
  else the edition) in the header.
- **Close** via ✕, the backdrop, or `Esc`; background scroll is locked while open.

How pages are found: `/brochures` returns the current BrochureDoc but with an
empty `pages:[]` (the D1 row omits them, §12.D.2). The viewer therefore reads the
stored **`meta.json`** at `/asset/brochures/<storageKey>/meta.json`, which lists
`pages:[{ index, imageUrl }]`, and streams each `imageUrl` via `/asset`. All the
overlapping search stores are `sourceType:images` (LuLu/Tamimi/Danube/Hyper Panda),
so every flyer the search page can show is viewable. (Othaim is a PDF but is not a
search store, so it never surfaces here; a PDF branch is a future addition if an
official-PDF store ever becomes searchable.)

**Follow-ups (nice-to-have, not v1):** thumbnail strip / jump-to-page, pinch-zoom
and swipe on touch, next-page image preloading, and a PDF branch for PDF sources.

---

## 15. Brochure Source Migration — OffersInMe → D4D + official fallback

> **Status:** **DEPLOYED & VERIFIED IN PRODUCTION** (2026-07-02) at
> `https://brochure-engine.tamamoooo.workers.dev` (version `788db568`). The Worker
> was deployed and all stores re-ingested from D4D on explicit follow-up
> instruction; production now holds **current `2026-W27` D4D editions** for every
> covered store (§15.F). The old OffersInMe rows are superseded (retained as
> is_current=0 history).

### 15.A Goal & rules (as given)
Replace OffersInMe **completely**. Make **D4D** the primary brochure provider.
Keep the Brochure Engine architecture unchanged; reuse the existing collectors,
pipeline, storage, APIs, and frontend; keep changes in the **provider/adapter
layer**. Rules honoured:
- **D4D current flyer → download, store, serve exactly as today** (image-set path,
  in-app viewer, engine-served pages — unchanged).
- **D4D expired or unavailable → do NOT fall back to OffersInMe.** Instead expose
  the store's **official offers page** as the fallback destination.
- **Frontend stays source-agnostic** — it never learns D4D-vs-official; it only
  distinguishes *inline-viewable* (page images) from *external link*.

### 15.B Why D4D (and how it beats OffersInMe here)
D4D Online (`d4donline.com`) **server-renders** clean, fetchable KSA pages (HTTP
200 from a plain Worker `fetch`, incl. the engine's default UA), **scopes offers
by city in the URL path** (so Riyadh = Central is selected by the URL, not a slug
matcher), and carries **current** Riyadh flyers with **machine-readable validity
dates** (JSON-LD `datePublished`/`expires`). OffersInMe had grown stale (Danube
lagging to ~2025-09; §12.G). Verified live, every covered store now resolves a
**current** flyer (e.g. Danube valid **to 2026-07-14**, Hyper Panda/LuLu/Carrefour/
Tamimi/Nesto valid into the current week).

### 15.C D4D shape (verified live)
- **Store page:** `…/en/saudi-arabia/<city>/offers/<slug>-<id>` → offer cards
  `<a href="…/<slug>-<id>/<offerId>/<offerSlug>" class="book-cover" title="… . <expiresISO>">`.
  The **raw HTML lists only current offers** (the expired archive is client-side
  loaded and never fetched).
- **Leaflet page:** `…/offers/<slug>-<id>/<offerId>/<offerSlug>` → **JSON-LD
  `CreativeWork`** with `name`/`datePublished`/`expires`, and page images as
  `<picture class="offer-page" data-index="<n>"><img src="https://cdn.d4donline.com/u/d/YY/MM/DD/<hash>.webp">`
  (`data-index` is the 0-based page order; the hashed filename carries no index).

### 15.D What changed (all in the provider/adapter layer + minimal edges)
```
brochure-engine/
  src/collectors/adapters/d4d.js        NEW  the D4D adapter (aggregator-generic; reads the shape in §15.C)
  src/collectors/adapters/offersinme.js DELETED
  src/collectors/officialLink.js        NEW  fallback collector: emits a "link" brochure (sourceType:"link", sourceUrl=official offers page, no pages)
  src/collectors/aggregator.js          EDIT (small) currency gate: never serve an expired pick → yield nothing so best-first falls through
  src/pipeline.js                       EDIT (small, additive) link-candidate branch: checksum over sourceUrl, index the D1 row, write NO object bytes
  src/providers/{hyperpanda,carrefour,lulu,danube,tamimi,manuel,nesto}.js  REWRITTEN pure config: D4D store slug+id + city + officialUrl; strategies [d4d, officialLink]
  src/index.js / dev.mjs                EDIT comments; dev.mjs gains an offline fallback selftest
live-shopping-assistant/
  src/brochure.js                       EDIT +isExternalBrochure(b) (sourceType==="link" && sourceUrl)
  src/app.js                            EDIT fillFlyer: link brochure → open sourceUrl in a new tab; else → in-app viewer (unchanged)
```
- **Discipline preserved (project rule 2):** all store knowledge is the 7 provider
  configs (D4D `<slug>-<id>`, `city`, `officialUrl`); the adapter is store-agnostic,
  the collector aggregator-agnostic, the pipeline/Core/storage store-agnostic. The
  `AggregatorCollector`, the `BrochureDoc` contract, storage, read APIs, scheduler,
  and Price History are **unchanged**. `sourceType:"link"` is an existing contract
  value (pdf|images|flipbook|api|link) needing **no schema migration**.
- **Best-first realises the fallback rule:** each aggregator provider is
  `strategies: [d4d, officialLink]`. D4D wins when it has a current flyer;
  otherwise (expired via the currency gate, or unavailable → empty) best-first
  runs `officialLink`, which yields the store's official offers page. This is the
  engine's existing `collectBestFirst` dispatch — no Core change.

### 15.E Store map (Central = Riyadh) & official fallback URLs
| Provider (engine id) | D4D store (Riyadh) | Official-page fallback |
|---|---|---|
| hyperpanda (search `panda`) | `hyper-panda-70` | https://www.panda.com.sa/ |
| lulu | `lulu-hypermarket-63` | https://www.luluhypermarket.com/en-sa |
| tamimi | `tamimi-market-68` | https://shop.tamimimarkets.com/ |
| danube | `danube-74` | https://www.danube.sa/ |
| carrefour | `carrefour-62` | https://www.carrefourksa.com/mafsau/en/ |
| nesto | `nesto-73` | https://nesto.sa/ |
| manuel | `manuel-market-223` | *(none — Manuel has no official offers page; no fallback)* |
| othaim | *(unchanged — official PDF via `PdfIndexCollector`, §11)* | n/a |

- **Othaim was NOT touched** — it is an official PDF, not OffersInMe; it stays
  current (edition `2026-W27`) and out of scope for this migration.
- **Manuel** currently has **no current D4D offer** (its D4D store page is empty /
  "coming up") **and no official offers page**, so it resolves to **no brochure** —
  the correct "unavailable, no fallback" outcome. Manuel is engine-only (not one of
  the frontend's brochure stores), so this does not affect the UI. It self-heals if
  D4D republishes Manuel.

### 15.F Verification (all ✅, 2026-07-02) & how to finish (deploy)
**Verified without deploying** (code + live D4D + local dev harness + prod read APIs):
- **`node dev.mjs selftest`** (in `brochure-engine/`) — green end-to-end:
  **M1** Othaim PDF intact (929,931 bytes, sha256 `3ec0bce0…`); **M2/D4D** LuLu
  ingested live from D4D (edition `2026-W27`, valid `2026-06-30 → 2026-07-07`,
  **40 pages** stored + served through `/asset`, dedupes on re-run); **Fallback**
  currency gate rejects an expired flyer, and an empty aggregator → `officialLink`
  link brochure (`sourceType:"link"`, correct `sourceUrl`, **no** pages, **no**
  object bytes written, dedupes on re-run); **Price History** unchanged.
- **All 7 aggregator providers probed against live D4D (HTML-only):** 6 resolve a
  **current** brochure (hyperpanda/carrefour/lulu/danube/tamimi/nesto); manuel has
  none (§15.E). Dates confirmed current.
- **Frontend (local preview against the *current* prod engine):** search works
  (26 results / 6 stores), the Price-History "Lowest recorded" banner works
  (7.00 SAR @ Lulu), **the in-app viewer opens and streams engine-served pages**
  (regression check on the viewer path), **no console errors**. The link-fallback
  UI branch is verified by the engine selftest + code (it can't surface in the UI
  until a store actually lacks a current D4D flyer).
- **Prod read APIs healthy (no regression):** search connector `GET /` (6
  providers) + `panda` "milk" (29 results); brochure engine `GET /` (8 providers)
  + Price History `/lowest?product=milk`.

**Production deploy + ingest (DONE 2026-07-02):**
```
cd serverless-connector/brochure-engine
npx wrangler deploy                         # version 788db568 (no schema migration)
# INGEST_SECRET was rotated this session (per §12.G/§13.F) then all stores ingested:
for id in othaim hyperpanda carrefour lulu danube tamimi manuel nesto; do
  curl -X POST -H "X-Ingest-Secret: <secret>" \
    "https://brochure-engine.tamamoooo.workers.dev/ingest?store=$id"; done
```
**Result (all ✅):** hyperpanda / carrefour / lulu / danube / tamimi / nesto each
ingested **new** and now current at **`2026-W27`** (`sourceType:images`), with live
D4D validity windows (e.g. LuLu "Saudi Summer Surprises" 06‑30→07‑07, **Danube
"Summer is yours…" 07‑01→07‑14** — vs the old stale `2025-W37`). Othaim **deduped**
(official PDF unchanged, `2026-W27`, sha256 `3ec0bce0…`). **Manuel** produced no
brochure (`d4d: no brochure` — its D4D store page is currently empty and it has no
official fallback), so it keeps its prior `2025-W37` row; Manuel is engine-only,
not a frontend brochure store, so the UI is unaffected. **Frontend end-to-end
(live prod engine):** the in-app viewer opened the Panda flyer at
`…/hyperpanda/central/2026-W27/page00.webp`, header **"Jul 1, 2026 – Jul 7, 2026"**,
counter **1/40**, engine-served — no console errors. **No regression:** search
connector `lulu` "milk" 20 results; Price History `/lowest?product=milk` intact
(7 SAR @ lulu; it re-anchors to W27 on the next weekly capture).
- **`INGEST_SECRET` was rotated this session** (prior value uncommitted, per
  §12.G). Still a Worker secret (not committed); rotate with
  `npx wrangler secret put INGEST_SECRET`.

### 15.G Notes & follow-ups
- **D4D returns multiple concurrent promos per store** — ~~the collector's
  `pickCurrent` selects one current flyer~~ **superseded by §17 (2026-07-02):**
  the collector now keeps **all** current flyers, ranked main-flyer-first
  (page count beats recency), so the "Tamimi 1-page banner" problem is fixed.
- **Aggregator dependency risk is unchanged (§10.F #1):** D4D is still one
  third-party source. The `AggregatorCollector` stays adapter-driven, so a second
  adapter (e.g. Tiendeo) for cross-checking/failover is a new file, zero collector
  change. The official-offers-page fallback already removes the single-aggregator
  hard dependency for the "no current flyer" case.
- **Freshness monitor (§12.G) is still the natural follow-up** — now cheaper to
  reason about since D4D exposes `expires` per flyer.

---

## 16. Frontend Redesign — the two-experience app (Unified Frontend, full pass)

> **Status:** **DEPLOYED & VERIFIED IN PRODUCTION** (2026-07-02) at
> https://tamamoooo-dev.github.io/live-shopping-assistant/ (commit `c97945e`).
> A complete frontend/UI/UX redesign from first principles, replacing the §14
> "integration only" pass. **Frontend-only by explicit rule:** the backend was
> not touched — no API changed, no new backend service, Search Engine / Brochure
> Engine / Price History logic unchanged, Alerts NOT implemented. The connector
> repo has no changes from this milestone.

### 16.A Information architecture (the design)
Souq is a **personal shopping assistant**, not an e-commerce site — the design
treats it as a daily-use app with **two primary experiences** under one shell:

1. **Live Search (`#/search`, default)** — the daily loop: search, compare, done.
2. **Brochures (`#/brochures`)** — the weekly loop: browse what every store's
   flyer says this week.

Navigation is a **hash router** (works on GitHub Pages with zero server config,
deep-linkable, back-button friendly): a **top segmented nav** on desktop and an
app-like **bottom tab bar** on mobile (safe-area aware). Route state drives
`aria-current`, per-page titles, and page visibility; the Brochures page renders
lazily on first visit.

**Key design decisions (and why):**
- **The All/Single mode toggle is gone.** One mental model: the **store chips
  are the single scope control**. Selecting one store or six is the same flow —
  results are always store-grouped sections (one section when one store). This
  removed a whole control (the dropdown) without losing any capability.
  Selection persists in localStorage (a daily tool should remember its scope).
- **Daily-use accelerators on the home state:** recent searches (localStorage,
  last 8) and **"Price history available" chips** for the tracked watchlist —
  the discoverability cue §14.D.a said was missing. Both are one-tap searches.
- **Price History is woven in, not bolted on.** A tracked query renders a
  **price-intelligence panel**: the lowest recorded price (price + store + date
  + product link) *plus the latest captured price per store, cheapest first,
  each with its delta vs the low* (`/prices`). "Is today a good deal?" is now
  answerable at a glance (§14.D.d). A **disabled bell affordance ("Alerts
  soon")** sits in the panel header — the exact slot where the Personal Alerts
  target-price control will live, so Alerts lands without another redesign.
- **Flyer staleness is visible (§14.D.c).** The per-store flyer chip carries the
  validity date ("until Jul 7") and switches to a warn-styled "expired …" state
  when the newest held flyer is out of window.
- **Brochures got their own page** (not attached to search): every engine store
  (all 8 — Panda, Lulu, Tamimi, Danube, **plus Othaim/Carrefour/Nesto/Manuel,
  which search never showed**) is its own section, and **every currently ACTIVE
  brochure** the engine holds for that store is displayed under it (a store may
  run several at once; active = validity window contains today, sourced from
  `/brochures/history`, so a still-valid prior edition shows alongside a new
  one). Cards show a real **cover** (first page image, engine-served), title,
  validity dates, page count, and a status badge (**Current / Ends today /
  Ends tomorrow / Expired**). A store with no active flyer says **"No current
  flyer"** and shows its newest expired brochure greyed + badged — unavailable
  is a legible state, not an empty hole. External `link` brochures (official
  offers pages) render as marked `↗` cards opening a new tab. Search-capable
  stores get a **"Search this store"** shortcut that jumps to `#/search`
  pre-scoped to that store.
- **The viewer stays and improves.** Extracted to `src/viewer.js` (shared by
  both pages): prev/next + arrow keys, **touch swipe**, page counter, zoom with
  pan, **next/prev page preloading**, store + title + validity in the header,
  Esc/backdrop/✕ close, scroll lock, **focus trap + focus restore**. New **PDF
  branch**: Othaim's official PDF opens in-app in an embedded frame streaming
  the **engine-stored** `original.pdf`, with an "Open PDF ↗" fallback.
- **Design system rewrite** (`styles.css`): refined violet identity, **dark
  mode** via `prefers-color-scheme` (with matching `theme-color` metas),
  skeleton loaders for search + brochure cards, subtle fade-up motion with a
  global `prefers-reduced-motion` kill switch, `focus-visible` rings, skip
  link, tabular numerals for prices, product `dir="auto"`/RTL handling.

### 16.B Files (frontend repo only)
```
index.html         REWRITTEN  app shell: topbar nav, two <section> pages, bottom tab bar, skip link
styles.css         REWRITTEN  the design system (light+dark, skeletons, viewer, brochures page)
src/app.js         REWRITTEN  router + Live Search page (Core usage, ranking, Show-all, cards kept)
src/brochures.js   NEW        the Brochures page (per-store sections, active/expired cards, covers)
src/viewer.js      NEW        the shared in-app viewer (extracted from app.js; + swipe/preload/trap/PDF)
src/brochure.js    EXTENDED   the one Brochure-Engine client: + /brochures/history reader, active/
                              validity helpers, cover/pages cache, /prices reader, ENGINE_STORES map
src/core.js, src/providers/*  UNTOUCHED (Core, providers, 10-key result contract — project rule 1/2)
```
Cross-page coupling is one `souq:search-store` CustomEvent (Brochures → Search
scope), so `brochures.js` never imports `app.js`. All engine knowledge stays in
`brochure.js` (project rule 2 discipline held). Everything remains best-effort:
engine down → search still works, Brochures page shows honest empty states.

### 16.C Verification (local against production backends, then production)
- **Local (preview + real prod connector/engine):** all-stores "milk" → 120
  results across 6 stores; price panel (7.00 SAR @ Lulu lowest; Panda +8.99,
  Danube +16.50, Tamimi +54.90 latest); dated flyer chips on the 4 brochure
  stores, none on Amazon/Noon; Amazon best-effort failure message (expected,
  §5); Arabic "حليب" single-store Lulu → 20 results, RTL names, panel present.
  Viewer: Lulu 1/40 → Next→3/40 (engine-served `page02.webp`), zoom 150%, Esc
  closes + scroll restores. Brochures page: 8 store sections; 7 with a current
  flyer (correct badges/dates/covers/page counts); **Manuel correctly "No
  current flyer" + greyed Expired card (Sep 2025)**; Othaim PDF card opens the
  in-app PDF frame streaming `/asset/...original.pdf`; "Search this store"
  jumps to search scoped to Lulu with input focused. Mobile 375px: bottom tab
  bar on, top nav hidden; dark mode: full dark palette. Desktop 1280px: top
  nav on, tab bar off. **No console errors** (only the known Amazon warn).
- **Production:** deployed via push (`c97945e`); **every served file
  byte-matches the committed source** (curl + diff on index.html, styles.css,
  and all 5 src modules). Services healthy: connector `GET /` ok (6 providers)
  + live `panda` "milk" → 30 results (strategy `products-v3`); engine `GET /`
  ok (8 providers, 8 held, tracked eggs/milk); `/prices?product=milk` intact;
  `/asset` streams (lulu `page00.webp`, 198 KB). **No Worker deploy needed**
  (frontend-only milestone — connector repo untouched and clean).

### 16.D UX findings from this pass (candidate follow-ups, not started)
- ~~**Tamimi's current pick is a 1-page banner**~~ — **FIXED in §17** (the engine
  now holds all current flyers, main weekly flyer first).
- **iOS Safari renders embedded PDFs first-page-only**; the viewer's
  "Open PDF ↗" link is the fallback. A future PDF→page-image path (deferred,
  §0) would make Othaim first-class in the flipper.
- **Brochures page cost:** first visit makes 8 `/brochures/history` + up to 8
  `meta.json` reads (then session-cached) — gentle, but if the engine ever grows
  a "current + pages in one call" read, the page gets cheaper for free. Do NOT
  build that now (read APIs are frozen by rule).
- **The Alerts slot is ready:** the disabled bell in the price panel is where
  the target-price control goes; the panel already has per-store latest prices
  to anchor the "notify me below X" UX. Alerts (§9.1) remains the next milestone.
- **Watchlist growth is now purely engine config:** add products to the engine's
  `products.js` and the frontend's `PRODUCTS` mirror in `src/brochure.js` — the
  home-state chips and the price panel pick them up automatically.

---

## 17. Brochures Page Bug Fixes — multi-flyer engine + intelligent ordering

> **Status:** **DEPLOYED & VERIFIED IN PRODUCTION** (2026-07-02). Engine Worker
> version `b0bdf978` (connector repo commit `53fd525`); frontend on `main`.
> A **bug-fix milestone only**: no redesign, no new features, no backend
> architecture change, no schema migration. Changes live in the engine's
> collector/Core seam and the frontend's brochure client.

### 17.A The bugs (as found in production)
1. **Only ONE brochure held per store.** D4D lists several concurrent flyers per
   store (LuLu had 7), but `pickCurrent` kept a single candidate and
   `metadataStore.upsert` flipped `is_current=0` on every sibling — so the
   Brochures page could never show more than one flyer per store.
2. **A 1-page promo could displace the main weekly brochure.** The old pick
   preferred the *newest offer id*: Tamimi held the 1-page "Double Your
   Savings!" banner while the 48-page "Summer Goals" existed; Carrefour held a
   9-pager over the 63-page "Summer Hot Deals"; Nesto a 5-pager over the
   34-page "Real 50".
3. **Same-week concurrent flyers would collide** on the identity
   `store:region:edition` (edition = ISO week), so multiples couldn't even be
   stored.

### 17.B Engine fixes (`serverless-connector/brochure-engine`, commit `53fd525`)
- **`collectors/aggregator.js`** — `rankCurrent` replaces `pickCurrent`: apply
  the currency gate (drop expired), **dedupe same-campaign duplicates** (same
  title+validity → keep the fullest; D4D lists branch/language variants), then
  rank **valid-now → MOST PAGES → latest `validTo` → newest id**. The collector
  emits **one candidate per current flyer**, main first.
- **Identity (`contract.js`):** the primary flyer keeps the plain weekly edition
  (back-compatible with existing rows); concurrent siblings append the D4D
  offer id as a **variant** (e.g. `2026-W27-738849`), giving each its own
  id/storage prefix.
- **Free-plan budget & convergence:** page downloads are capped per run
  (`maxTotalPages=40`, `maxCandidates=6` leaflet fetches — ≤ ~47 subrequests of
  the 50/invocation budget). Flyers the engine **already holds are matched by
  `source_url`** (new `metadataStore.getBySourceUrl`, surfaced to collectors as
  the store-agnostic `findHeld` hook) and emitted as `existing` candidates with
  **zero downloads** — so consecutive runs converge on the full current set
  (the cron already fires Tue+Wed; live convergence took 3 runs).
- **Current-set semantics:** `upsert` no longer supersedes siblings; after each
  ingest run, `ingestTarget` calls the new **`metadataStore.setCurrent(store,
  region, checksums, { supersedeOthers })`** with everything the run confirmed
  (new + deduped + existing). Supersede is skipped when anything failed, so a
  partial run never un-currents brochures it couldn't confirm. Both the D1 and
  in-memory stores implement the same interface.
- **Price History:** with several current rows possible, `recordPrices` anchors
  to the **primary weekly edition** (plain `YYYY-Wnn` rows win, newest first).
- **Untouched:** pipeline PDF/link paths, schema (no migration — `source_url`
  already existed), read APIs, scheduler/fan-out, providers' configs, Othaim
  (`pdfIndex`) and the `officialLink` fallback.

### 17.C Frontend fixes (this repo)
- **`src/brochure.js`** — `loadBrochures()` keeps a **list** per store (the
  engine's `/brochures` now returns several rows per store); new
  **`orderBrochures()`** orders for display: active → in-app viewable before
  external link → **most pages** (from the already-needed cached `meta.json`) →
  latest `validTo`. `brochureForStore()` returns the **best** one, so the
  search page's flyer chip always opens the main weekly flyer.
- **`src/brochures.js`** — the Brochures page renders **all active flyers per
  store** through `orderBrochures` (main first), and the "no current flyer"
  fallback now shows the **most recently expired** flyer (latest `validTo`)
  instead of whatever sorted first.

### 17.D Verification (all ✅, 2026-07-02)
- **Engine selftests** (`node dev.mjs selftest [store]`): LuLu converges to
  **6 current flyers** (primary = 40-page "Saudi Summer Surprises"); Tamimi to
  **3** (primary = "Summer Goals"; the 1-page banner is a sibling). M1 Othaim
  PDF (929,931 bytes, sha256 `3ec0bce0…` unchanged), the officialLink fallback,
  and Price History selftests all green.
- **Production ingest:** deployed `b0bdf978`, rotated `INGEST_SECRET`, ingested
  all 8 stores ×4 paced runs → converged (`new:0`, `deduped==detected`).
  `/brochures` now holds **18 current brochures**: carrefour 2 (main "Summer
  Hot Deals" 40pp), danube 1, hyperpanda 1, lulu 6, nesto 3 (main "Real 50"
  31pp), othaim 1 (PDF), tamimi 3 (main "Summer Goals" 40pp), manuel stale
  (expected — no D4D flyer, no official page; ingest reports `failed`, prior
  row kept).
- **Frontend (preview against prod engine):** Brochures page shows **all 8
  stores**; per-store tags ("Current flyer" / "N current flyers" / "No current
  flyer"); every active flyer rendered main-first with correct covers, titles,
  dates, page pills, and badges (Current / Ends today / Ends tomorrow /
  Expired); **Manuel** correctly shows "No current flyer" + greyed Expired card
  (Sep 2025). **Viewer:** a variant-edition brochure streams engine-served
  pages (`…/tamimi/central/2026-W27-738849/page00.webp`, counter 1/1, Esc
  closes); **Othaim PDF card** opens the in-app frame streaming
  `…/othaim/central/2026-W27/original.pdf`. **Search page:** "milk" → 6
  sections, results render, flyer chips dated ("until Jul 7/14") and
  `brochureForStore` picks the mains (Tamimi → "Summer Goals", Lulu → "Saudi
  Summer Surprises", Panda → "Moments we live with you"). **No console
  errors.** Price History reads intact (`/prices?product=milk` → 7 SAR @ lulu).

### 17.E Notes & caveats
- **`INGEST_SECRET` was rotated this session** (prior value unknown, per
  §12.G). Still a Worker secret; rotate with `npx wrangler secret put
  INGEST_SECRET`.
- **Back-to-back live ingests can rate-limit on D4D** (transient, silent
  per-flyer skips); the selftest paces runs 2.5 s apart. Real cron fires are
  days apart, and held flyers cost zero downloads, so this only affects rapid
  manual re-ingests.
- **Manuel's stale row is still `is_current=1` in D1** (its ingest fails before
  `setCurrent`); the frontend's activity check is validity-based, so the UI is
  correct ("No current flyer" + greyed card). Self-heals when D4D republishes
  Manuel.
- **A 1-page brochure card shows no page pill** (the pill renders only for
  >1 pages) — cosmetic, by design.

---

## 18. Search Intelligence & Reliability

> **Status:** **DEPLOYED & VERIFIED IN PRODUCTION** (2026-07-02). Frontend on
> `main` `7ff4c28` (GitHub Pages, served bundle byte-matches source); connector
> Worker redeployed, version `dc1472b6` (commit `43bd753`). **No redesign, no
> Brochure Engine change, no Price History architecture change** — the existing
> system was improved in place. The Core, the 10-key result contract, the
> connector framework, and the Brochure Engine / Price History were untouched.

### 18.A What this milestone delivers
1. **An intelligent shopping summary shown BEFORE the results** (`src/summary.js`).
2. **Greatly improved search accuracy** — a new pure, unit-tested matching module
   (`src/match.js`): better ranking, matching, equivalent-product grouping, fewer
   irrelevant results, and much better Arabic/English handling.
3. **Honesty guarantees** — a strong "Lowest price" is claimed **only** for
   confidently-equivalent products; different pack sizes/variants are never
   treated as the same product; low confidence is shown explicitly.
4. **Price History woven into the summary** — today's cheapest vs the record low.
5. **Provider reliability** — Amazon ~25%→~80%, Danube further hardened.
6. **A 7th live store: Ninja (نينجا) Market.** (HungerStation/Keeta investigated,
   not feasible — §18.E.)

### 18.B The shopping summary (`src/summary.js`, rendered by `src/app.js`)
A single panel prepended to `#results` (with a skeleton placeholder while stores
answer; filled once **all** stores respond, since it compares every offer):
- **Overview:** N offers across M stores, and the SAR price range.
- **Headline claim — two honest modes:**
  - **"Lowest price · <size>"** (high confidence) when the cheapest offer belongs
    to an **equivalence group** spanning **≥2 stores** (same brand + same size).
    Shows the price, store, product name (linked), and "Same product elsewhere:
    store price · …". This is the ONLY strong lowest-price claim.
  - **"Cheapest option"** (otherwise) — the single cheapest relevant item, with a
    **low-confidence note** ("Results are different sizes or variants — compare
    carefully") when results are too heterogeneous to compare. Never a false
    apples-to-apples claim.
- **"Best value · SAR X/L|kg|pc"** — the lowest **per-unit** price within the most
  common unit family, so a 6×200 ml pack and a 2 L bottle are compared fairly.
- **Confidence indicator** — a coloured dot + label (High = same product compared;
  Medium = compared by unit price; Low = different sizes/variants) plus a left
  accent on the panel keyed to confidence.
- **Price History section** (tracked products only, via the engine's `/prices`):
  a verdict — *"Today's best matches the lowest ever recorded"* / *"Close to the
  record low (+X)"* / *"Above the record low (+X)"* — the record low (price +
  where + when), and the per-store latest weekly capture (cheapest first, each vs
  the low). This replaces the old standalone price-intelligence panel (`.pp-*`),
  which was folded into the summary.
- **Best-effort & token-guarded:** if there are no priced relevant results the
  slot is removed; a newer search cancels a stale summary render (`inFlight`).

### 18.C The matching module (`src/match.js`, pure — tested by `src/match.test.mjs`)
All "what does the query mean and which results actually match" logic lives here,
so the same logic drives per-store lists AND the summary (Core/providers/contract
untouched). **23 offline tests** (`node src/match.test.mjs`) guard it.
- **`normalizeText`** — matching-only fold: lowercase, strip Arabic diacritics +
  tatweel, unify alef/hamza/taa-marbuta/alef-maqsura, drop punctuation. A tiny
  **bilingual synonym bridge** (milk↔حليب/لبن, eggs↔بيض, …) lets an Arabic query
  recognise an English name and vice-versa in the equivalence/summary layer.
- **`parseSize(name, sizeField)`** — extracts a comparable quantity. Uses a
  **separate `normSize`** that **preserves the decimal point** (critical bug found
  & fixed in verification: Panda's `"2.85 ML"`/`"2.85L"` was parsing as **85 L**
  once the "." became a space → a bogus "0.19 SAR/L best value"; `normSize` keeps
  decimals and folds **Arabic-Indic digits** ٠-٩). Handles volume→ml, weight→g,
  counts→pcs, and **packs** ("6 × 200 ml", "12x1l"). Arabic units (لتر، كجم، مل،
  جم…) parse too (JS `\b` is ASCII-only, so a **unicode lookahead boundary** is
  used, not `\b`).
- **`unitPrice`** — SAR per litre / kg / piece, for fair cross-size comparison.
- **`relevance` + `isRelevant`** — tiered token scoring (whole-word > prefix >
  substring) over normalized text with synonym expansion; a **compound-noun
  penalty** demotes look-alikes ("milk chocolate/biscuit/powder" rank **below**
  plain milk); off-topic items (e.g. "coffee" for a "milk" query) are dropped.
- **`groupEquivalents`** — groups tagged results into the SAME product: same unit
  family + total within **3%** AND (same brand OR ≥60% content-token overlap).
  Items with **no parseable size are never merged** — the engine refuses to guess
  equivalence, which is what keeps the "lowest price" claim honest.

`src/app.js` now imports `rankItems`/`relevance`/`isRelevant` from `match.js`
(the old inline `tierScore`/`relevance`/`rankItems` were removed), ranks each
store's results and drops zero-relevance noise, collects the relevant priced
items across stores, and builds the summary when the last store answers.

### 18.D New store — Ninja (نينجا) Market
- **Connector** `serverless-connector/src/providers/ninja.js`: bootstraps a
  **guest `DeviceToken`** (a ~90-day JWT) by fetching any storefront 404 on
  `ananinja.com` (the cheapest response that still sets the cookie), then queries
  `GET https://public.ananinja.com/fahras/search/products?storeId=1&q=…&includes=…`
  with `Authorization: Bearer <token>`. `storeId=1` = Riyadh/Central. Prices are
  in cents (÷100). Search is broad/fuzzy (up to ~400 hits for "milk"), so results
  are capped at 40 and the client ranking narrows them. Token cached in-isolate,
  refetched once on 401/403. Registered in `src/index.js`.
- **Frontend** `src/providers/ninja.js`: the usual thin connector strategy;
  registered in `src/app.js` STORES (`ninja`, colour `#ec4899`). Chips are
  rendered from STORES, so no `index.html` change was needed.
- **Newly-added stores default ON for returning users** (discoverability): a
  `known-stores` localStorage key records which stores the user has seen; a store
  absent from it is auto-selected once, then explicit toggles are respected. This
  is why Ninja appears for the existing user without wiping their saved scope.

### 18.E Investigated but NOT added (honest scope)
- **HungerStation Market** — Delivery Hero platform. The darkstore vendor resolves
  (`GET hungerstation.com/cw-api/hmarket-vendor?latitude=…&longitude=…` → vendor
  id 36843, "HungerStation Market"), but **free-text product search needs the
  menuxp menu API**, which returns a **Cloudflare challenge page to datacenter
  IPs**; `/cw-api/category-products` returns the right envelope but always empty
  without menuxp-derived category IDs. **Not addable from a Worker.**
- **Keeta Market (Keemart)** — Meituan **"Sailor"** platform (`mykeeta.com`), a
  **signed** mobile-style API, geo-gated. Not reachable without reverse-
  engineering request signing. **Not addable from a Worker.**
- Adding perpetually-failing store chips would violate the "never mislead" rule
  (goal #3) and add noise, so they were deliberately left out. A future session
  with a residential egress or the mobile-app signing scheme could revisit them.

### 18.F Reliability changes (connector)
- **Amazon** (`src/providers/amazon.js`): the `search-html` strategy now
  **retries up to 5×** with a **rotating User-Agent** (4-UA pool) and full
  browser-like headers (`sec-ch-ua`, `Sec-Fetch-*`, `Accept-Language`, etc.),
  because the anti-bot interstitial clears on a rotated retry. **Measured: ~25%
  → ~80%** success from the deployed Worker (5 prod runs: 4 × count=48, 1 × 502).
  Still best-effort; PA-API remains the durable path (tried first, skips
  unconfigured).
- **Danube** (`src/providers/danube.js`): **3 tries** (was 2), guards a
  200-with-non-JSON body as retryable, and sends `X-Requested-With` + `Referer`
  so it looks like the storefront's own XHR. (Danube was healthy when tested —
  all 200s — so this is preventive, matching the existing posture.)

### 18.G Verification (all ✅, 2026-07-02)
- **Local matching tests:** `node src/match.test.mjs` → **23 passed, 0 failed**
  (size parsing EN+AR incl. decimals & packs, unit price, relevance/irrelevance,
  equivalence grouping, normalization).
- **Connector (deployed `dc1472b6`):** `GET /` lists **7 providers**; live
  `milk` searches — ninja 40 (`fahras-market`), panda 30, lulu 20, tamimi 20,
  danube 20; ninja Arabic `حليب` → 40 (RTL names). Amazon 5 prod runs → 4 ok / 1
  interstitial (best-effort, as expected).
- **Frontend (local preview against the *production* connector + engine — the
  documented approach, since the preview stays pinned to localhost, §8):**
  all-stores "milk" → summary **High confidence**, "Lowest price · 200 ml" 1.95
  SAR at Noon with "Same product elsewhere" across 3 stores, **Best value 4.92
  SAR/L** (12×1 L multipack — realistic after the decimal fix), Price-History
  verdict "Today's best matches the lowest ever recorded" + per-store table; a
  legacy-selection user gets **Ninja auto-enabled** and Arabic `حليب` → **160
  results across 7 stores** incl. Ninja (RTL); an untracked query ("shampoo")
  → summary with no history; a nonsense query removes the summary slot cleanly.
  **No console errors.**
- **Production frontend:** GitHub Pages serving the new bundle — `src/app.js`,
  `src/summary.js`, `src/match.js`, `src/providers/ninja.js`, `styles.css`,
  `index.html` all **byte-match** the committed sources.
- **No regression:** connector 7 providers all live; **Brochure Engine `GET /`
  → 8 providers, 18 held, tracked [eggs, milk]; `/prices?product=milk` → 7 SAR
  @ lulu** — Brochure Engine / Price History untouched and intact.

### 18.H Notes, caveats & follow-ups
- **Ninja token** is anonymous/guest and cached in the Worker isolate; a cold
  isolate re-bootstraps (one extra cheap fetch). If Ninja ever changes the cookie
  name or the fahras path, the provider fails cleanly (best-effort). The catalogue
  is Riyadh (`storeId=1`); other cities would be a config addition.
- **Amazon** is still best-effort — the honest durable fix is PA-API secrets
  (TODO §9.3), unchanged.
- **Flavoured/variant edge:** the summary's "Lowest price" can lead with a
  legitimately-cheaper variant (e.g. a 125 ml strawberry milk) when it forms a
  real ≥2-store equivalence group; the product **name and size are always shown**,
  so it stays transparent. Tightening "plain vs flavoured" intent would need
  semantic categories (out of scope; not misleading as-is).
- **Watchlist unchanged** (`milk`, `eggs`) — the summary's Price-History section
  only appears for tracked products (grow via the engine's `products.js` + the
  frontend `PRODUCTS` mirror in `src/brochure.js`, as before).
- **Personal Alerts (Roadmap §0 priority 4) is still the next milestone** — this
  milestone did not build it. The summary is a natural future home for a target-
  price control (the old disabled "Alerts soon" affordance was removed with the
  price panel; re-add it in the summary header when Alerts lands).

---

## 19. Brochure Intelligence — Structured Offers, Coverage 8→19, Retention

> **Status:** **DEPLOYED & VERIFIED IN PRODUCTION** (2026-07-02 evening).
> Engine Worker version `4bb6dbbf`; frontend pushed to `main` (GitHub Pages).
> This is the milestone that turns the Brochure Engine from "images of flyers"
> into a **source of structured shopping data**: per-product prices from
> physical stores' flyers, queryable next to the live online prices — with
> **no OCR of our own, no paid APIs, $0**.

### 19.A The discovery that unlocked it
D4D Online doesn't just host flyer page images — it also machine-extracts
(its own AI/OCR) **per-product offer records** from every flyer and serves
them from a JSON endpoint, **`POST /products/search`**:
`{ price, was_price, valid_from/valid_to, idproduct_category, product image
crop (CDN), flyer deep-link (…?page=…), bilingual OCR description, idoffer_company
(the flyer id) }`. The endpoint needs a CSRF token + session cookie, both
minted by a plain GET of any store page — **verified working from a Cloudflare
Worker (datacenter IP) on the real edge** before anything was built. Volumes:
300–1,500 current offers per store, ~500 per POST, so a full store costs
**~4 subrequests**. D4D's own UI marks these prices "AI-generated — official
flyer prices prevail"; the engine carries that disclaimer through (§19.D).

### 19.B What was built (engine, all in `brochure-engine/`)
```
src/offers/contract.js     NEW  PURE: Offer contract, OCR name derivation (EN+AR),
                                price sanity gates, normalizeText (AR fold +
                                Arabic-Indic digits), search relevance, row mapping
src/offers/d4dOffers.js    NEW  the D4D offers SOURCE adapter (CSRF flow, paging,
                                D4D_CATEGORIES id→slug map harvested live)
src/offers/ingest.js       NEW  store-agnostic ingest: source → normalize → gate →
                                link offers to held brochure editions → upsert
src/storage/offerStore.js  NEW  D1 store: batch upsert, token-AND LIKE search,
                                counts, pruneExpiredBefore (in-memory twin in local.js)
src/retention.js           NEW  pruneStoredBytes: METADATA FOREVER, BYTES A ROLLING
                                WINDOW (see §19.E)
src/providers/d4dStores.js NEW  PURE CONFIG: the 11 coverage-expansion providers
src/providers/othaim.js    EDIT + offers:{company:72} (brochure stays official PDF)
src/collectors/aggregator.js EDIT maxPages/maxTotalPages 40→36 (budget headroom for
                                offers in the same child; oversize flyers TRUNCATE
                                to 36 pages rather than starve — see note below)
src/engine.js              EDIT + GET /offers, POST /prune, offers in /ingest +
                                health; storage backends gain delete/listPrunable/
                                markPruned
src/index.js               EDIT registry 8→19; offerStore+offersSource in ctx;
                                cron: fan-out → price capture → prune
schema.sql                 EDIT + offers table (+ux_offer, validity indexes) +
                                brochures.pruned_at (canonical, fresh installs)
migrate-2026-07-offers.sql NEW  the one-time delta applied to the LIVE D1 (done)
dev.mjs                    EDIT + selftestOffers/selftestRetention (offline) +
                                selftestOffersLive; `node dev.mjs offerstest`
```
**Discipline preserved:** store knowledge is provider config only (the offers
`company` id is parsed from the existing D4D store key, e.g.
`lulu-hypermarket-63` → 63; Othaim's is explicit config). The offers source is
an **adapter** like the brochure adapters — a second aggregator would be a new
file, zero ingest change. The Offer contract is source-agnostic.

### 19.C How ingest runs (Free-plan budget, unchanged architecture)
The existing Architecture-C fan-out is untouched: each per-store child
invocation (`POST /ingest?store=<id>`) now runs **brochures first, then that
store's offers** (offers link to the freshly committed editions). Budget per
child: 1 store page + ≤6 leaflets + ≤36 page images (~43) + offers (~4) ≤ 47
of 50. Offers are **upserted** (unique `store:region:source:offer_id`), so
re-ingest is idempotent and names/prices refresh weekly. "Current" is derived
from `valid_to` at read time — no flag maintenance. Coordinator: 19 SELF calls
+ 8 price-capture calls + prune ≈ 28 invocations total (cap 32). ⚠️ **KV write
budget:** a worst-case drop-day (every store publishing a full new flyer set
in one day) is ~700–900 KV writes vs the 1,000/day Free cap; a partial failure
self-heals on the Wednesday fire. Adding many more image stores needs this
math re-done first.

### 19.D Read API (the price-comparison substrate)
- **`GET /offers?q=<query>&store=&region=&limit=`** → `{ query, count, note,
  offers:[Offer] }` — current offers only (validity contains today), token-AND
  search over normalized OCR text (Arabic+English, Arabic-Indic digits folded),
  name-matched offers ranked before text-only matches, cheapest first within
  each tier. `note` is the extraction disclaimer; every Offer carries
  `sourceUrl` (flyer deep-link) + `imageUrl` (the product's own flyer crop) +
  `edition` (the held brochure it came from, when linkable via flyer id ↔
  brochure source_url).
- Health (`GET /`) now reports `offers: { total, current, stores }`.
- Guarded: `POST /ingest?store=` (now also offers; `&offers=0` skips),
  `POST /prune`.

### 19.E Retention (production stability — REQUIRED at 19 stores)
KV Free = 1 GB total; 19 stores × ~30 pages × ~150 KB ≈ 85 MB/week of new
bytes — unpruned, the namespace dies in weeks. Policy: **metadata is forever,
bytes are a rolling window.** A brochure that is non-current AND expired
>28 days has its object bytes deleted (pages, meta.json, original.pdf) and its
row marked `pruned_at` — the row (edition, validity, checksum, source URL)
stays forever, so history, dedupe and Price-History anchoring are untouched.
Caps: ≤250 KV deletes + ≤12 rows per run (KV allows 1,000 deletes/day; cron
fires 2×/week; a backlog drains across fires). Offers rows expire after ~180
days (D1 delete). Runs in the cron coordinator after price capture; manual via
`POST /prune`. Verified in production: first run pruned 2 stale editions
(41 KV deletes); re-run is a no-op.

### 19.F Coverage expansion (priority 1): 8 → 19 stores
All of D4D's Riyadh grocery directory was probed live; every store below has
≥1 current flyer AND structured offers. Added (engine id → D4D key):
farm→`farm-101` (official-site fallback), almadina→`al-madina-hypermarket-212`,
ramez→`aswaq-ramez-88`, cityflower→`city-flower-556`, marksave→`mark-save-3179`,
amarket→`a-market-3351`, grandhyper→`grand-hyper-3181`,
makkah→`makkah-hypermarket-796`, prime→`prime-supermarket-471`,
alwafa→`hyper-al-wafa-3041`, aljazera→`aljazera-shopping-center-210`.
Not added (still available as one-line configs): sanam, supermarket-stor,
family-corner, family-discount, elite-10, danah, nasim, ala-kaifak — micro
marts; adding them must re-check the §19.C KV write budget. **Farm** rides
D4D (68-page flyer, truncated to 36); its official-PDF `PdfIndexCollector`
upgrade stays deferred. **Othaim** brochure stays the official PDF; only its
offers come from D4D. **Manuel** vanished from D4D's Riyadh directory —
honest-failure state persists (TODO §9.8).

### 19.G Frontend (this repo)
```
src/brochure.js     EDIT ENGINE_STORES 8→19 (labels/colors); searchOffers(q)
                         (session-cached, never throws); brochureForOffer(o)
                         (held edition ↔ offer, for in-app click-through)
src/flyerOffers.js  NEW  the "In this week's flyers" panel: top 8 offer cards
                         (flyer crop image, name dir=auto with name→nameAr→
                         category fallback, price + was-price strike, store,
                         "until <date>"), extraction disclaimer, click → in-app
                         viewer when the edition is held, else the flyer page
src/app.js          EDIT offers slot between summary and store sections; fills
                         independently of the live searches (token-guarded)
styles.css          EDIT .flyer-offers / .fo-* (design-system tokens, dark-mode
                         safe, horizontal scroll row)
```
**Honesty rule kept:** flyer offers NEVER take over the summary's "Lowest
price" headline — they are a separate, clearly-labelled "physical stores"
group with the extraction disclaimer. The Brochures page picks the 11 new
stores up automatically from ENGINE_STORES.

### 19.H Production verification (all ✅, 2026-07-02)
- **Local:** `node dev.mjs offerstest` (offline: gates, bilingual name
  derivation, edition linking, idempotence, search, disclaimer; retention:
  bytes pruned / metadata kept / current untouched / no-op re-run) and full
  `node dev.mjs selftest` (M1 PDF sha256 `3ec0bce0…` intact, M2 lulu converges
  to 6 flyers with the 40-page main as plain `2026-W27`, fallback, Price
  History, live offers lulu: 1,309 fetched / 1,293 stored / 1,271 linked) —
  plus `selftest farm` for a new store (flyer truncation + 937 offers).
- **Migration applied** to live D1 (additive only); deployed `4bb6dbbf`;
  `INGEST_SECRET` rotated (again — still uncommitted, rotate with
  `npx wrangler secret put INGEST_SECRET`).
- **All 19 stores ingested in production, zero failures** (manuel's honest
  `d4d: no brochure` expected). Convergence passes ran for multi-flyer stores.
  End state: health `19 providers`, **49 current brochures across 19 stores**,
  **offers `{ total: 15,823+, current: 15,823+, stores: 18 }`**.
- **Reads verified:** `/offers?q=milk` (cheapest 2.75 SAR @ Othaim, was 4.25,
  with image+flyer link), Arabic `/offers?q=حليب` matches, store filter works,
  new-store assets stream (farm `page00.webp` 200 KB), `POST /prune` pruned 2
  stale editions.
- **No regression:** connector 7 providers + panda milk 30 live results;
  `/prices?product=milk` intact; weekly capture re-anchored to `2026-W27`
  (8 points recorded); Othaim PDF byte-exact (`3ec0bce0…3528f607`).
- **Frontend (preview vs prod engine):** "milk" search → summary unchanged
  (High confidence, 1.25 SAR headline) + **flyer panel: 24 offers, 8 cards**
  with images/strike-through/store/validity; card click opened the **in-app
  viewer** on A Market's held brochure (`…/amarket/central/2026-W27/page00.webp`,
  counter 1/27); Brochures page renders **all 19 stores** with correct flyer
  counts; **no console errors**.

### 19.I Notes & caveats
- **Offer prices are the aggregator's AI extraction** — same data D4D shows its
  own users, but not gospel. The disclaimer + flyer deep-link + product crop
  keep it honest. Never promote a flyer offer into the summary's
  equivalence-based "Lowest price" claim without a human-verifiable size/brand
  parse.
- **`maxPages` must never exceed `maxTotalPages`** (aggregator collector): a
  flyer longer than the per-run budget would never fit any run and starve
  forever. Oversize flyers (Farm 68pp, family-discount 226pp) truncate to 36.
- **CSRF flow fragility:** if D4D changes the `_csrf-frontend` input or the
  endpoint, offers ingest fails cleanly per store (brochures unaffected).
  The next session's fix lives entirely in `src/offers/d4dOffers.js`.
- **Nesto/alwafa hit the 1,500-offers cap** (`maxOffers`) — deliberate bound;
  raise it only with the subrequest math (each +500 = +1 POST).
- **Manuel** (§9.8) remains the one dead store; everything else was current at
  ingest time.

---

## 20. Intelligent Shopping — Price Comparison Engine, Unified Search, Price Monitoring

> **Status (2026-07-03): CODE COMPLETE & FULLY VERIFIED LOCALLY; PRODUCTION
> DEPLOYMENT BLOCKED-ON-USER (§20.H).** All engine selftests (including live
> D4D legs) and all frontend unit suites are green; the full search flow was
> verified in a live browser against the production connector + engine. The
> four production actions (D1 migration, engine Worker deploy, both git
> pushes) were denied by the session's permission gate and are listed in
> §20.H exactly as they must be run.

### 20.A What this milestone delivers
1. **A value-aware Price Comparison Engine** (`src/compare.js`, pure +
   unit-tested): the "Best buy" is decided by **per-unit value**, not the
   smallest total — a 30-egg tray at 0.33 SAR/pc now beats a 6-pack at 0.75
   SAR/pc even though 4.50 < 9.95 (the milestone's flagship example, verified
   live). The lowest TOTAL price is never hidden: it renders as its own
   "Lowest price · if you need less" line when it differs from the best buy.
2. **Unified search across sources**: flyer offers are **first-class
   comparison candidates** — the best buy can (and does) come from a physical
   store's flyer, clearly badged "this week's flyer" with the machine-
   extraction caveat and a click-through to verify. The flyer panel and the
   summary share one relevance pipeline, so they always agree.
3. **Price Monitoring (Keepa-inspired)**: target-price watches, checked daily
   across every source, with strict trust gates; alerts in-app (badge +
   `#/alerts` page) and optionally pushed to the phone via free ntfy.sh.
4. **Search relevance quality**: the engine's `/offers` search was rebuilt on
   word-boundary scoring + a bilingual synonym bridge; short-stem substring
   false-positives (Arabic "بيض" eggs → "بيضاء" white; English "egg" →
   "eggplant") are gone on BOTH sides (engine `matching.js`, frontend
   `match.js` got matching ≥4-char prefix guards). Per-unit prices now render
   on every result card and flyer card.

### 20.B The comparison model (frontend `src/compare.js` + `summary.js`)
`computeComparison(query, tagged, flyerOffers, prices, storeLabel)` returns a
plain model rendered by `summary.js` (now rendering-only):
- **Listings** — one normalized shape for both worlds. Online results and
  flyer offers each pass `isRelevant` + a relevance floor; flyer offers also
  need a display name. Sizes parse from names (`parseSize`), giving `SAR/L`,
  `SAR/kg`, `SAR/pc`.
- **Best-value analysis** — within the DOMINANT unit family only (never
  SAR/L vs SAR/kg), with a **median outlier guard** (unit prices >6× off the
  family median are size-parse noise, dropped — one bad parse must never
  become the recommendation).
- **Headline decision** — value first, price as tiebreak: value pick ≡
  cheapest → one "Best buy"; value pick beats the cheapest's unit price by
  >10% (or the cheapest is unsized/other-family) → value pick leads and the
  cheapest keeps its own honest line; within 10% → cheapest wins ("equal
  value, less money").
- **Confidence ladder unchanged in spirit**: high = the headline sits in a
  confident same-brand+size ≥2-store equivalence group (flyer offers NEVER
  join those groups — OCR names carry no reliable brand, so a flyer headline
  caps at medium); medium = unit-value comparison; low = neither (with the
  explicit "different sizes/variants" note).
- **Price History verdict** unchanged, computed vs today's best total price.
- **Parser fixes found by live verification:** "24 قطعة × 125مل" no longer
  parses as pack=125 (count-word pack form added; the trailing ×N multiplier
  now refuses digits followed by a unit token); taa-marbuta count words
  (قطعة/حبة/عبوة) parse. Fixed identically in BOTH `src/match.js` and the
  engine's `src/matching.js` — **keep these two in sync**.

### 20.C Engine matching module (`brochure-engine/src/matching.js`, NEW)
One PURE home for "does this text match the query", shared by the `/offers`
read API and the watch monitor so server relevance ≡ client relevance:
normalization (now the single source; `offers/contract.js` re-exports it),
bilingual synonyms, tiered token scoring (whole word 100 > word-start prefix
70, ≥4 chars only > long substring 40, ≥5 chars), compound-noun demotion
(×0.45), `nameRelevance`/`isRelevantName`, plus the ported `parseSize` +
`sizeComparable` (±25%) for the monitor's size gate. `offerRelevance` now
returns `{ score, nameMatch }`; `/offers` ranks fully-name-matched offers
above text-only matches, strongest first, then cheapest
(`isNameMatch`/`relevanceScore` helpers). The D1 offer store's SQL LIKE
prefilter ORs each token's synonym variants so an English query reaches
Arabic-only OCR rows (final word-boundary filtering happens in JS).

### 20.D Price Monitoring (engine: `monitor.js`, `storage/watchStore.js`, routes)
- **Model:** `watches` + `alerts` D1 tables (same database; schema.sql updated,
  one-time delta in `migrate-2026-07-watches.sql`). A watch is
  `{ kind: 'product'|'grocery', query, targetPrice, … }`:
  - **product** — provider + stable `productId` (e.g. Amazon ASIN): evaluation
    re-finds THAT product in the provider's live results (id match, then
    link-contains-id); vanished/priceless → honest `no-data`, state untouched.
  - **grocery** — sweeps ALL sources: every `MONITOR_PROVIDERS` connector
    search (7 stores, per-store failures non-fatal) + the current flyer
    offers already in D1 (zero subrequests). Best trustworthy price wins.
- **Trust gates:** candidates must pass `isRelevantName` at floor 50 (a
  compound look-alike "milk chocolate" scores 45 — below the gate); grocery
  watches remember a **reference size** parsed at creation (from the watched
  product's name) and only accept size-comparable candidates (±25%, same
  family) — a 200 ml milk can never trigger a 2 L milk watch; flyer candidates
  must be NAME-tier matches and alerts carry `source: 'flyer'` + a verify
  note.
- **Crossing semantics:** an alert fires when the price crosses DOWN to ≤
  target (`is_below` arms/re-arms); still-below re-checks don't re-alert; a
  no-data run never re-arms.
- **Scheduling:** a second cron `45 5 * * *` (daily 08:45 AST) checks all
  active watches via the same SELF fan-out in batches of 3 (each batch gets
  its own Free-plan subrequest budget; a grocery watch ≈ 7 subrequests).
  Kept OUT of the weekly Tue/Wed fire so invocation caps never compound.
  `scheduled()` branches on `event.cron`.
- **Notifications:** in-app always (unseen count on health + `/watches`;
  badge in the UI). **ntfy.sh push optional**: set secret `NTFY_TOPIC`
  (+ optional `NTFY_SERVER`) and each alert POSTs to the topic (free, no
  account; the topic name is the only secret — pick something unguessable).
  Non-ASCII titles are folded into the body (HTTP headers are Latin-1).
- **API:** `GET /watches` (list + unseenAlerts + max), `POST /watches`
  (validated: kind/query/target bounds, product needs provider∈providers +
  id; capped at 24 active), `DELETE /watches?id=`, `GET /alerts[?unseen=1]`,
  `POST /alerts/seen`, and the secret-guarded `POST /watches/check[?ids=…]`
  (the cron's fan-out target; bare = check everything, for manual runs).
  User-facing watch writes are deliberately **open like the rest of this
  personal tool's API but strictly validated + capped** — acceptable for a
  single-user tool; revisit if the URL ever becomes shared.

### 20.E Frontend Price Monitoring UI
- **Alerts page** (`src/alertsPage.js`, route `#/alerts`, nav + tab added in
  `index.html`): watch list (target vs last-seen price with hit/above state,
  store + source, checked-at, delete), alerts feed (unseen highlighted,
  flyer-verify note, link out), honest empty/unreachable states. Viewing the
  page marks alerts seen; an **unseen badge** renders on the Alerts nav/tab
  (polled once at boot via `refreshAlertsBadge`).
- **Watch creation:** "🔔 Watch price" in the summary header (grocery watch,
  prefilled with the headline's price + name as the size reference) and a
  bell on every priced result card (product watch: provider + result id +
  first-6-words query). Both open the shared `<dialog>` (`openWatchDialog`).
- **API clients** live in `src/brochure.js` (project rule 2 — the one place
  the frontend knows the engine): `listWatches/createWatch/deleteWatch/
  listAlerts/markAlertsSeen`. All never-throwing.

### 20.F Files changed
```
serverless-connector/brochure-engine/
  src/matching.js                 NEW   shared bilingual matching + size parsing (§20.C)
  src/monitor.js                  NEW   Price Monitoring (§20.D)
  src/storage/watchStore.js       NEW   D1 watches+alerts store (memory twin in local.js)
  src/offers/contract.js          EDIT  normalization moved to matching.js; offerRelevance rebuilt
  src/storage/offerStore.js       EDIT  synonym-expanded SQL prefilter
  src/storage/local.js            EDIT  + createMemoryWatchStore; relevanceScore usage
  src/engine.js                   EDIT  + /watches, /alerts routes; /offers re-rank; health.watches
  src/scheduler.js                EDIT  + runWatchFanOut + createWatchCheckDispatcher
  src/index.js                    EDIT  watchStore+notifier in ctx; scheduled() branches on event.cron
  schema.sql                      EDIT  + watches + alerts (canonical)
  migrate-2026-07-watches.sql     NEW   the one-time delta for the LIVE D1 (NOT YET APPLIED)
  wrangler.toml                   EDIT  crons: + "45 5 * * *" (daily watch check)
  dev.mjs                         EDIT  + selftestMatching + selftestWatches (`node dev.mjs watchtest`);
                                        POST bodies now pass through the local dev server
live-shopping-assistant/
  src/compare.js                  NEW   the Price Comparison Engine (§20.B)
  src/compare.test.mjs            NEW   22 tests (`node src/compare.test.mjs`)
  src/summary.js                  REWRITTEN  renders the comparison model (rendering only)
  src/match.js                    EDIT  ≥4-char prefix guards; pack-parse fixes (§20.B)
  src/match.test.mjs              EDIT  30 tests now (eggplant/بيضاء guards, pack forms)
  src/alertsPage.js               NEW   Alerts page + watch dialog + badge (§20.E)
  src/brochure.js                 EDIT  + watch/alert API clients
  src/app.js                      EDIT  3rd route; summary feeds on flyer offers; card unit
                                        prices + watch bells; alerts badge at boot
  src/flyerOffers.js              EDIT  client-side relevance via flyerListing; fo-unit
  index.html                      EDIT  Alerts nav/tab + page section; hero copy 6→7 stores
  styles.css                      EDIT  summary v2, unit prices, bell, dialog, badge, Alerts page
```

### 20.G Validation performed (all ✅)
- **Engine offline:** `node dev.mjs watchtest` (matching: word boundaries,
  synonyms both directions, compound gate at floor 50, size gate, name/text
  tiering; monitoring: validation, cross-source best price, flyer-vs-online,
  crossing semantics incl. re-arm, product-id matching + not-found, all API
  routes + guard + cap), `offerstest`, `pricetest`.
- **Engine full (`node dev.mjs selftest`):** M1 Othaim PDF byte-exact, M2
  lulu live from D4D, fallback, Price History, offers live (1,176 stored /
  1,176 linked), retention, matching, monitoring — end-to-end green.
- **Frontend unit:** `node src/match.test.mjs` (30) + `node src/compare.test.mjs`
  (22) — all green.
- **Live browser (local bundle vs PRODUCTION connector+engine):** "eggs" →
  Best buy **30 pcs 9.95 SAR (0.33 SAR/pc) from Makkah's flyer**, badge +
  caveat shown, secondary "Lowest price · if you need less: 4.50 SAR · 6 pcs ·
  Ninja" (an eggplant surfaced here pre-fix — the prefix guard killed it);
  "milk" → 12×1 L multipack 58.99 (4.92 SAR/L) with the 125 ml 1.25 SAR as
  secondary (a bogus "125-pack" parse surfaced here pre-fix — the pack-form
  fix killed it); Arabic "حليب" works; history verdict renders; unit prices
  on cards; 28 watch bells; watch dialog opens prefilled and shows a clean
  error while the prod engine lacks /watches; Alerts page shows the honest
  unreachable note; Brochures page regression-checked (19 sections, 47
  covers); **zero console errors/warnings**.

### 20.H Production deployment — engine steps REQUIRED NEXT (blocked-on-user)
**Already done:** both repos pushed (`shopping-connector` `a8b1707`,
`live-shopping-assistant` `398b95b`); GitHub Pages serves the new frontend
(all files byte-verified against source). Until the engine deploys, the live
Alerts page shows its honest "unreachable" state and watch creation shows a
clean error; search/summary/flyers are fully functional.

**Remaining (run in this order; Node PATH note §8):**
```
cd serverless-connector/brochure-engine
npx wrangler d1 execute brochure-engine --remote --file=./migrate-2026-07-watches.sql
npx wrangler deploy
# optional phone push:  printf '%s' "<unguessable-topic>" | npx wrangler secret put NTFY_TOPIC
```
**Then verify:** engine `GET /` health lists `watches:{active,unseenAlerts}`
and both crons; `GET /offers?q=بيض` returns egg offers (no "white" noise);
create a test watch (`POST /watches` with a high target), run the guarded
`POST /watches/check` (INGEST_SECRET — rotate first, prior value uncommitted,
§12.G), confirm the alert row + `unseenAlerts`, delete the watch; frontend:
Pages bundle byte-matches, Alerts page lists/creates/deletes watches, badge
appears, eggs/milk summaries as in §20.G. The daily cron's first real fire is
the next 05:45 UTC.

### 20.I Notes, caveats & follow-ups
- **The two matching modules are mirrors** (frontend `src/match.js` ↔ engine
  `src/matching.js`): same synonyms, same prefix guards, same size parsing.
  Any change to one belongs in both.
- **Flyer OCR names remain noisy** (TODO §9-old.7): relevance now gates on
  word boundaries so noise rarely SURFACES, but derived names like "july فقط
  ايام days only wow best price fresh eggs white large 30s" still read rough.
  Improving `deriveNames` stays engine-side follow-up.
- **Watch caps:** 24 active watches, checked in batches of 3 (≈9 invocations
  ≤ the 32/event cap; each batch ≪ 50 subrequests). Raising the cap needs
  that math re-done first.
- **Product watches at non-Amazon stores** work by result-id match; grocery
  store ids are stable in practice but unproven long-term — a vanished id
  degrades to honest `no-data`, never a wrong alert.
- **The summary's old "flyer offers never take the headline" rule was
  deliberately superseded** by this milestone's unification directive; the
  honesty is preserved by the flyer badge + caveat + medium-confidence cap
  instead of exclusion.

---

## 21. Unified Marketplace + Product Understanding + Price Monitoring LIVE

> **Status (2026-07-03): DEPLOYED & VERIFIED IN PRODUCTION.** Engine Worker
> redeployed (final version `c750ac05`), search connector redeployed
> (`e81538cd`), frontend pushed to `main` (GitHub Pages). All offline suites
> green (engine `node dev.mjs selftest` incl. live D4D legs; frontend
> `match.test` 44/44, `compare.test` 33/33); full search/watch/brochure flows
> verified in a live browser against production backends.

### 21.A What this milestone delivers
1. **§20's blocked engine deployment is DONE — Price Monitoring is LIVE.**
   The D1 watches migration was applied and the engine deployed with both
   crons (`0 6 * * 2,3` ingest, `45 5 * * *` watch check). Verified in
   production end-to-end: watch create → guarded check → alert row + unseen
   count → mark-seen → delete; the Alerts page lists/creates/deletes watches
   against the live engine. `INGEST_SECRET` was rotated (uncommitted, as
   always). `NTFY_TOPIC` is still unset (in-app alerts only) — optional.
2. **ONE unified marketplace (the milestone's centerpiece).** The search page
   no longer renders per-store sections plus a separate flyer panel. Every
   result is an OFFER in a single ranked grid (`src/marketplace.js`): online
   results and flyer offers together, ranked relevance-band-first then price,
   each card carrying a **store badge** (colored dot + name) and flyer cards
   a small **"flyer · until <date>"** tag. Flyer cards click through to the
   in-app viewer when the engine holds that edition (now including the PDF
   branch), else the flyer page. D4D branch/language duplicates of the same
   offer collapse to one card (≥70% token overlap within store+price). A
   compact **sources strip** keeps per-store state honest (result count /
   "no matches" with hidden-count tooltip / "temporarily unavailable") and
   hosts the weekly-flyer chips. `src/flyerOffers.js` was deleted.
3. **Product-family understanding.** A bilingual two-tier family classifier
   (BASE families like milk/laban/yogurt/cheese/eggs…; DERIVED families like
   chocolate/pastry/prepared-dishes that OUTRANK base keywords — "milk
   chocolate" is chocolate, "egg spring roll pastry" is pastry, "egg curry
   chappati" is a prepared dish) lives in BOTH mirrors: frontend
   `src/match.js` (`productFamily`/`queryFamily`/`tokenCoverage`) and engine
   `src/matching.js`. Arabic definite articles (ال/وال) are stripped for
   classification; ingredient markers (بال "with") deliberately are NOT.
   Where it acts:
   - **compare.js:** listings of a KNOWN different family than the target
     family (query's own family, else the dominant family of the matches)
     are excluded from the comparison — with a visible "N similar-name
     products from a different category excluded" note. **Fixes "نادك منزوع
     الدسم → yogurt".**
   - **compare.js coverage gate:** a listing may only compete when it matches
     (nearly) every query token — 2-token queries demand both. **Fixes "كيري
     مربعات → puff pastry".** New synonym groups: skimmed/منزوع/خالي,
     squares/مربعات (both mirrors).
   - **marketplace grid:** family-mismatched entries drop to the bottom band.
   - **engine `/offers`:** family-tier ranking (query family > family-less >
     mismatched) — "بيض" now returns egg trays above egg-pastry.
   - **engine monitor:** a watch whose query names a family never alerts on a
     KNOWN different family (a 2 L laban can no longer satisfy a milk watch —
     the selftest traps exactly this).
4. **Shared best price.** `computeComparison` now reports `sharedWith`: every
   other store selling the same thing (same price AND size within 3% / same
   normalized name) — the summary renders "at Lulu · Panda" plus a "Best
   price shared by N stores" line instead of crediting one store.
5. **Amazon stability regression — root-caused and fixed.** The connector was
   NOT the regression (measured 9/10 success, same as §18). The frontend was:
   `rankAndFilter` fell back to showing a store's ENTIRE result list when
   nothing was relevant — Amazon's fuzzy matches ("كيري مربعات" → 48 office
   chairs) rendered as-is and fed the comparison. Now irrelevant results are
   dropped and honestly counted ("52 unrelated results hidden" tooltip), and
   the amazon/noon providers retry once client-side (a fresh Worker
   invocation = new egress IP + fresh in-Worker retry budget), lifting
   effective availability to ~99%.
6. **Production bugs found & fixed along the way:**
   - **`/offers` search starvation (critical):** the D1 prefilter window
     (`ORDER BY price LIMIT n`) filled with substring noise — "rice" lives
     inside "price" (2,568 rows), "بيض" inside "بيضاء/ابيض" — so the JS
     word-boundary filter dropped everything and real queries returned ZERO
     offers. The prefilter now fills the window word-boundary-matches-first
     (exact-word band > word-start band > substring, price within each) and
     the read route over-fetches with a floor of 120. "eggs"/"بيض"/"rice"
     all return correct offers in production now.
   - **CORS DELETE missing:** `Access-Control-Allow-Methods` lacked DELETE,
     so deleting a watch from the browser was preflight-blocked. Fixed.
   - **Danube 422 on multi-word Arabic queries** (connector): Danube's Spree
     origin 422s any multi-word query starting with Arabic ("كيري مربعات");
     single Arabic words and English multi-word are fine. The provider now
     falls back to the longest single token and lets client ranking narrow.
7. **Manuel retired (brochure-source consistency).** Dead on D4D since
   2025-09 (its store page holds zero flyers) with no official offers page.
   Removed from the engine registry (19→18 providers) and the frontend's
   ENGINE_STORES; its stale D1 row marked `is_current=0` (metadata/history
   kept forever, per the retention model). All 18 remaining stores verified
   current at deploy (validTo 2026-07-03…07-14). D4D remains the single
   primary source + officialLink fallback (§15 model unchanged).

### 21.B Files changed
```
live-shopping-assistant/
  src/marketplace.js   NEW   unified grid + sources strip + cards (both worlds)
  src/flyerOffers.js   DELETED (separate flyer panel retired)
  src/match.js         EDIT  + product families, tokenCoverage, new synonyms
  src/compare.js       EDIT  + family gate, coverage gate, sharedWith
  src/summary.js       EDIT  renders shared stores + family-excluded note
  src/app.js           EDIT  runSearch feeds the marketplace; honest filtering
  src/brochure.js      EDIT  + storeColor(); Manuel removed from ENGINE_STORES
  src/providers/amazon.js, noon.js  EDIT  one client-side retry
  src/match.test.mjs   EDIT  44 tests (families, coverage, synonyms)
  src/compare.test.mjs EDIT  33 tests (family/coverage/shared-price cases)
  styles.css           EDIT  marketplace styles replace the flyer-panel styles
  HANDOFF.md           EDIT  this section
serverless-connector/
  src/providers/danube.js               EDIT  422 multi-word-Arabic fallback
  brochure-engine/src/matching.js       EDIT  + families (mirror), synonyms
  brochure-engine/src/monitor.js        EDIT  + family gate in evaluateGrocery
  brochure-engine/src/engine.js         EDIT  /offers family ranking + overfetch
                                              floor; CORS + DELETE
  brochure-engine/src/storage/offerStore.js EDIT word-boundary-banded prefilter
  brochure-engine/src/providers/manuel.js   DELETED
  brochure-engine/src/index.js, dev.mjs     EDIT  registry 19→18; family+laban
                                              trap tests added
```

### 21.C Production verification (all ✅, 2026-07-03)
- **Engine:** health `18 providers`, `watches:{active:0}`, both crons; watch
  lifecycle (create → check → alert 1.25 SAR @ tamimi → seen → delete) run
  against production; `/offers?q=بيض` → real egg offers (trays, no
  white-noise, no pastry first), `q=rice`/`q=eggs`/`q=milk` all correct;
  Manuel absent from providers and `held`.
- **Connector:** `danube` "كيري مربعات" → 20 results (was HTTP 502); amazon
  10-run probe 9/10 (unchanged §18 baseline) + client retry on top.
- **Frontend (live browser vs production backends):** "eggs" → Best buy
  **9.95 SAR Makkah 30 pcs (0.33 SAR/pc)** from the flyer, grid leads with
  real eggs; **"كيري مربعات"** → all-Kiri grid, Kiri headline, "52 unrelated
  results hidden" on Amazon's chip, no pastry anywhere; **"نادك منزوع الدسم"**
  → milk headline + milk cheapest-alternative, "47 … different category
  excluded"; "milk"/"حليب" → 165–193 results, history verdict, watch dialog
  prefilled; Alerts page create/list/delete against production; Brochures
  page 18 stores / 46 covers / no Manuel; flyer card click → in-app viewer
  (`makkah/central/2026-W27/page00.webp`); **zero console errors**.
- **GitHub Pages:** served bundle byte-verified against `main` after push.

### 21.D Notes, caveats & follow-ups
- **The two matching modules are mirrors** — now including the FAMILY lexicon
  and synonyms. Any change to one belongs in both (`src/match.js` ↔
  `brochure-engine/src/matching.js`).
- **The family lexicon is a curated keyword list**, not a taxonomy: names
  with no family keyword ("Kinder Joy Egg") classify by their base word and
  can still slip into a family they only borrow a word from. The comparison
  only ever EXCLUDES on a provable mismatch, so the failure mode is "not
  excluded", never "wrongly excluded". Grow the lexicon as real queries
  surface gaps.
- **Coverage tolerance:** 2-token queries demand both tokens; ≥3-token
  queries tolerate one unmatched descriptor (so "قليل الدسم" low-fat can
  stand in for "منزوع الدسم" skimmed in a 12×1L headline — name is always
  shown). Tighten per-token if real confusion appears.
- **Othaim flyer offers never open in-app**: its brochure is the official
  PDF while offers come from D4D, so the edition link can't exist — those
  cards open the flyer page externally (by design; all-image stores open
  in-app).
- **NTFY_TOPIC remains unset** — alerts are in-app only until the user runs
  `npx wrangler secret put NTFY_TOPIC` (TODO §9.1).
- **The daily watch cron's first real fire** is the next 05:45 UTC; the
  guarded manual `POST /watches/check` path is verified.

---

## 22. Flyer Coverage — Investigation, Fixes & Per-Retailer Baseline

> **Status (2026-07-03 night): DEPLOYED & VERIFIED IN PRODUCTION.** Engine
> Worker redeployed (version `7a54b3e7`, now with a **Friday ingest cron**),
> frontend pushed to `main` (GitHub Pages). All suites green (engine
> `node dev.mjs selftest` incl. the live D4D leg; frontend `match.test` 50/50,
> `compare.test` 37/37); coverage measured before/after with a 40-query
> bilingual battery against production. **Result: 2.75× more flyer offers
> surfaced for the same queries, and Arabic/English queries now return
> symmetric results.**

### 22.A The investigation (what was actually limiting flyer coverage)
The complaint: flyer results appear far fewer than expected despite current
brochures being available. The whole pipeline was measured stage by stage:

1. **Upstream (D4D) — NOT the problem.** Live probes of the 6 majors compared
   D4D's current offers with our D1: hyperpanda 1105 vs 1077 held, tamimi
   849/847, carrefour 673/671, danube 1367/1362, lulu 1176/1176, othaim
   523/523 — in sync. Extraction density is healthy: **10–37 offers per flyer
   page** (see baseline, §22.D).
2. **Ingest gates / name derivation — NOT the problem.** 15,706 current
   offers across 18 stores; only 486 (~3%) had no derived name at all.
3. **Engine `/offers` search — NOT the problem.** For staple queries the
   engine returns abundant relevant offers (most queries filled the 200 cap).
4. **THE PROBLEM — the frontend threw most of it away, twice:**
   - **`flyerListing` gated relevance on ONE derived name** (`name ||
     nameAr`). Flyer OCR names are bilingual and the product-type word often
     lands in only one language ("guava raspberry pomegranate 3ltr" EN + "ندى
     عصير كوكتيل" AR) — the single-name probe dropped **30–60% of the
     engine's genuinely-relevant offers** (measured: juice 200→96, tissue
     200→59, coffee 200→108, sugar 196→113). Sampled drops were real
     products, not noise.
   - **The app fetched only 40 offers per query** while the engine held 200+
     relevant ones.
5. **Secondary losses:** missing synonym bridges (colloquial **مويه** (water)
   returned **ZERO** offers; no tuna/تونه, shampoo/شامبو, tissue/مناديل,
   chocolate/شوكولاته bridge; no brand transliterations بيبسي/تايد/نوتيلا) —
   and a **weekend freshness hole**: ingest fired only Tue+Wed while ~21% of
   offers (3,263 of 15,706 measured) expire Fri–Mon and weekend flyers
   publish Thu/Fri — the marketplace thinned exactly when the user shops.

### 22.B What changed
```
live-shopping-assistant/
  src/compare.js       flyerListing now (a) judges relevance/coverage over BOTH
                       derived names concatenated, (b) picks the DISPLAY name in
                       the query's script (Arabic query -> Arabic card name)
  src/app.js           OFFERS_FETCH_LIMIT = 120 (was 40) for grid + summary
  src/match.js         SYNONYMS += مويه (water), tuna/تونه/تن, shampoo/شامبو,
                       tissue/مناديل/محارم, chocolate/شوكولاته/شوكولا,
                       diapers/حفاضات/حفايض, pepsi/بيبسي, cola/كولا,
                       tide/تايد, nutella/نوتيلا
  src/match.test.mjs   50 tests (new synonym + transliteration cases)
  src/compare.test.mjs 37 tests (bilingual flyer gate, display-language pick)
serverless-connector/brochure-engine/
  src/matching.js      the SAME synonym additions (the two mirrors stay in sync)
  src/offers/contract.js deriveNames: a lone <5-char fragment ("casc") is OCR
                       debris -> null, so the other language's name carries the
                       card (names refresh at next ingest upsert)
  wrangler.toml        ingest cron "0 6 * * 2,3" -> "0 6 * * 2,3,5" (Friday
                       fire closes the weekend hole; same per-fire budget,
                       unchanged flyers dedupe to zero KV writes)
  dev.mjs              selftestMatching + selftestOffers extended (synonyms,
                       transliterations, debris guard)
```
No schema change; no API change; the Offer contract and both repos' provider
layers untouched.

### 22.C Validation (all ✅)
- **Engine:** `node dev.mjs selftest` end-to-end green incl. the live D4D
  lulu leg (1,176 fetched/stored/linked); deployed `7a54b3e7`; health shows
  both crons (`0 6 * * 2,3,5`, `45 5 * * *`), 18 providers, 15,706 current
  offers. Production reads: `مويه` → 200 offers (was 0), `بيض` → real egg
  trays cheapest-first (no pastry/white noise), rice/milk/eggs correct.
- **Frontend:** 50 + 37 unit tests green. Live preview against production
  backends: "juice" → flyer chip **96 offers** (was ~34), "مناديل" → **103
  offers** (was ~15) with Arabic card names, summary "263 offers across 23
  stores · 119 from this week's flyers"; zero console errors (only the known
  Amazon best-effort warnings).
- **Before/after battery** (40 bilingual staple+brand queries, production
  data, old gates vs new): **1,466 → 4,034 offers surfaced (2.75×)**; every
  Arabic query now returns exactly what its English twin returns.
- **Pages propagation note (at handoff time):** the new build IS deployed —
  `src/match.js` from commit `efaf12f` serves live and remote `main`
  byte-matches local HEAD — but the CDN edge still held pre-push copies of
  `app.js`/`compare.js` (`Cache-Control: max-age=600`; they roll over within
  minutes of their TTL). If a spot-check ever looks stale, re-fetch with a
  cache-buster after 10 minutes before suspecting the deploy (§8).

### 22.D Per-retailer coverage baseline (measure future work against this)
Current offers in D1 (2026-07-03) · D4D extraction density · offers surfaced
by the 40-query battery through the frontend gates (old → new):

| Store | Current offers | Offers/page | Battery: old → new |
|---|---|---|---|
| Panda (hyperpanda) | 1,077 | 26.9 (40pp) | 82 → 328 |
| Tamimi | 847 | 19.7 (43pp, 3 flyers) | 102 → 260 |
| Carrefour | 671 | 14.9 (45pp, 2 flyers) | 64 → 192 |
| Danube | 1,362 | 34.0 (40pp) | 114 → 414 |
| Lulu | 1,176 | 10.3 (114pp, 6 flyers) | 50 → 154 |
| Othaim | 523 | n/a (official PDF) | 58 → 190 |
| Nesto | 1,451 | 37.2 (39pp, 3 flyers) | 112 → 286 |

(Remaining 11 stores: 323–1,498 current offers each; battery totals in the
same run: danube/farm/hyperpanda/prime/alwafa top the surfaced counts.)
**Ceiling note:** the upstream bound is D4D's own AI extraction — it is dense
(10–37 offers/page) and matches what D4D shows its own users; anything beyond
that would need our own OCR (explicitly deferred, §0).

### 22.E Notes, caveats & follow-ups
- **The two matching mirrors** (`src/match.js` ↔ engine `src/matching.js`)
  now share the enlarged synonym table — any future entry belongs in BOTH.
- **The synonym/transliteration table is curated, not generative.** Grow it
  as real queries surface gaps (the مويه-class of miss is one line to fix).
- **yogurt/زبادي stays conservative** (42 of 120 engine hits pass the name
  gate): many engine matches are text-only (روب/زبادي in OCR but not in the
  derived name) — honest, but a future deriveNames improvement could recover
  them.
- **The debris-name guard takes effect per store at its next ingest** (names
  refresh on upsert) — fully in effect after the Tue+Wed+Fri cycle.
- **First Friday cron fire** is the next Friday 06:00 UTC; watch the KV
  write budget only if many more stores are added (§19.C math unchanged).

---

## 23. Polishing — Amazon Reliability, Navigation & Product Understanding

> **Status (2026-07-03 late): DEPLOYED & VERIFIED IN PRODUCTION.** Connector
> redeployed (version `360f5210`), engine redeployed (version `79e3fa3c`, both
> crons intact `0 6 * * 2,3,5` + `45 5 * * *`), frontend pushed to `main`
> (GitHub Pages). All suites green: frontend `match.test` **56/56**,
> `compare.test` **39/39**; connector `amazon.test` **12/12**; engine
> `node dev.mjs selftest` end-to-end incl. the live D4D lulu leg (1,176
> offers) and **17/36 lulu pages carrying a deep-link pageId**. A "polishing"
> milestone by explicit direction: no new feature, no redesign — three
> real-world trust regressions fixed and one keyword-complementing
> product-understanding improvement.

### 23.A Amazon reliability — root cause & fix (the headline)
**Symptom:** Amazon felt far less reliable after the §21 unification.
**Root cause (measured, not guessed):** the connector's Amazon success rate was
unchanged (~9–10/10 in probes) — the regression was in RESULT IDENTITY, exposed
by §21's honest relevance filter. amazon.sa's current English search layout
renders TWO `<h2>`s per result: a compact **brand** line
(`a-size-mini s-line-clamp`, e.g. "Almarai") FOLLOWED by the **product title**
(`a-text-normal`, usually with the full name in `aria-label`). The old parser
matched the FIRST `<h2>`'s span → English results were named bare brands
("Almarai", "Saudia", "Nadec"). Before §21 the frontend *dumped everything*, so
those still showed; §21 replaced that with an honest filter that DROPS results
whose name doesn't match the query — and "Almarai" contains no "milk", so almost
every English Amazon result was filtered out. Arabic was unaffected (its layout
leads with the title `<h2>`, no brand line) — which is why the bug looked
intermittent/English-only.

**Fix (`serverless-connector/src/providers/amazon.js`):** `parseProducts` now
parses ALL `<h2>` blocks per result, extracts the **title** from the non-brand
h2 (preferring its `aria-label`, stripping a "Sponsored Ad – " prefix) and the
**brand** from the `s-line-clamp` h2, and composes the display name brand-led
(`"Almarai Full Fat Fresh Milk, 2.85 Liter"`) exactly like Panda/Lulu name their
products — so results are both correctly identified AND matchable. It also reads
the strike-through list price (`a-price a-text-price`) into `oldPrice` + a
`-NN%` discount label, and decodes the few HTML entities Amazon titles carry.
A legacy fallback keeps a single-`<h2>` or reverted markup working.
**Measured:** English "milk" went from ~2/48 → **46/48** results containing the
query word; "nutella"/"كيري" likewise now full, matchable names. This is the
"dedicated retrieval/parse strategy that differs from other retailers" the
milestone explicitly allowed. `amazon.test.mjs` (new, fixture-based, 12 asserts)
locks it so the brand-as-name regression can't silently return.

### 23.B Navigation — flyer offers open the right page; safe online links
1. **Flyer offer → the offer's own brochure page (the "expected location").**
   A tapped flyer offer previously opened the in-app viewer at page 1. Offers
   carry `pageRef` (D4D's `data-page-id`, also the `?page=` value on the external
   flyer). The engine now captures that id per page and the viewer uses it:
   - engine `collectors/adapters/d4d.js` — `parseLeaflet` merges D4D's two
     `<picture class="offer-page">` renders (one carries the image URL, the other
     the `data-page-id`) by `data-index`, emitting an aligned `pageIds[]`;
   - engine `collectors/aggregator.js` + `pipeline.js` — thread `pageId` onto
     each downloaded page and into the `meta.json` `pages[]` entries (no D1
     schema change; the read-API `/brochures` rows are untouched);
   - frontend `brochure.js` `loadBrochurePages` returns an aligned `pageIds[]`;
   - frontend `viewer.js` `openBrochureViewer(b, name, { targetPageId })` opens
     on the page whose id matches (page-1 fallback when unknown);
   - frontend `marketplace.js` `flyerCard` passes `{ targetPageId: offer.pageRef }`.
   **Rollout:** new/changed flyers get pageIds on ingest immediately (proven live
   — 17/36 lulu pages); editions already held keep opening at page 1 until their
   next weekly refresh (Tue+Wed+Fri) re-downloads them. Zero-risk: the fallback
   IS the prior behaviour. Offers whose edition isn't held in-app still open the
   external flyer at the right page via the `?page=` deep-link (unchanged).
2. **Online cards never navigate anywhere unexpected.** `marketplace.js`
   `onlineCard` now only sets `href` when the result carries a real absolute
   `http(s)` URL; a missing/relative link renders a non-navigating card instead
   of sending the user to a broken path. (Audit found all seven providers'
   links resolve correctly — panda/tamimi/danube/ninja 200, lulu/noon are
   bot-gated to datacenter curls but structurally correct; this is a safety net.)

### 23.C Product understanding — category as a corroborating family signal
The keyword family classifier reads only the OCR-derived name. Flyer offers ALSO
carry the aggregator's own product **category** (D4D's global taxonomy, e.g.
`eggs`, `yogurt-labneh`, `chocolates-candies`) — a structured, human-curated
semantic signal we already store for free. New in both matching mirrors
(`src/match.js` ↔ engine `src/matching.js`):
- `CATEGORY_FAMILY` — maps only the categories that resolve to exactly ONE of our
  families (ambiguous ones like `milk-laban`, `tea-coffee`, `cheese-creame` are
  deliberately left out).
- `categoryFamily(slug)` and `offerFamily(offer)` = name-derived family, FALLING
  BACK to the category only when the name yields none.
**Where it acts:** the engine `/offers` family tier, the engine monitor's
grocery family gate, and the frontend `flyerListing`/marketplace family. The name
always wins (so "milk chocolate" in the chocolates category is still chocolate,
an "egg curry" is still a prepared dish), so precision is unchanged — the payoff
is recovering **debris-named** offers into their true family. Verified live: a
`بيض`/`yogurt` read now keeps OCR-garbled offers whose category is `eggs`/
`yogurt-labneh` in-family, and demotes an off-category `canned-packeted` text
match — directly relieving the §22.E "yogurt/زبادي stays conservative" note.
This is the "semantic understanding that complements the keyword approach without
sacrificing precision, transparency, performance or maintainability" the
milestone asked for: it is a lookup, not a model — $0, synchronous, auditable.

### 23.D Files changed
```
serverless-connector/
  src/providers/amazon.js            title/brand split, oldPrice+discount, entity
                                     decode, export parseProducts (for the test)
  src/providers/amazon.test.mjs      NEW — 12 fixture asserts locking the fix
  brochure-engine/src/matching.js    + CATEGORY_FAMILY, categoryFamily, offerFamily
  brochure-engine/src/engine.js      /offers family tier uses offerFamily
  brochure-engine/src/monitor.js     grocery flyer gate uses offerFamily
  brochure-engine/src/collectors/adapters/d4d.js   capture data-page-id -> pageIds[]
  brochure-engine/src/collectors/aggregator.js     thread pageId onto page objects
  brochure-engine/src/pipeline.js    write pageId into meta.json pages[]
  brochure-engine/dev.mjs            + category-family + pageId-capture assertions
live-shopping-assistant/
  src/match.js        + CATEGORY_FAMILY, categoryFamily, offerFamily
  src/compare.js      flyerListing family via offerFamily (category fallback)
  src/viewer.js       openBrochureViewer accepts { targetPageId }, opens there
  src/brochure.js     loadBrochurePages returns aligned pageIds[]
  src/marketplace.js  flyerCard passes targetPageId; onlineCard link guard
  src/match.test.mjs  56 tests (+ category/offer family)
  src/compare.test.mjs 39 tests (+ category-fallback flyer listings)
  HANDOFF.md          this section + header
```
No result-contract change, no Offer-contract change, no D1 schema change, no API
change. The two matching mirrors stay in lock-step (any family/synonym edit
belongs in BOTH).

### 23.E Production verification (all ✅)
- **Connector `360f5210`:** live Amazon `q=milk` → "Saudia Full Cream Milk…",
  "Almarai Full Fat Fresh Milk…", "Nadec Full Fat Long Life Milk…" (brand-led,
  matchable); `q=nutella` → "Nutella Hazelnut Chocolate Spread…"; `q=حليب` →
  full Arabic names — all with prices; 48–60 results/query.
- **Engine `79e3fa3c`:** health `18 providers`, `15,823` current offers, both
  crons, watches active; `/offers?q=بيض` → egg offers incl. category-recovered
  debris names, off-category text match demoted; `/offers?q=yogurt` → all
  `yogurt-labneh` offers incl. OCR-garbled ones now kept in-family.
- **Frontend:** pushed to `main`; GitHub Pages serves the new bundle (verify per
  §8 with a cache-buster if a spot-check looks stale — CDN `max-age=600`).
- **Suites:** frontend match 56/56 + compare 39/39; connector amazon 12/12;
  engine selftest end-to-end green incl. live D4D + the 17/36 pageId assertion.

### 23.F Notes, caveats & follow-ups
- **pageId backfill is lazy, by design.** In-app page-accurate jumps light up
  per edition on its next weekly ingest (unchanged flyers dedupe and are NOT
  re-downloaded, so their `meta.json` isn't rewritten). Full coverage after one
  Tue+Wed+Fri cycle; until then those offers open at page 1 (or externally at the
  right page). No forced backfill was run (it would require re-downloading held
  flyers, spending the Free-plan subrequest budget for a cosmetic gain).
- **D4D page-ids sit on ~half the pages** (even `data-index`, stepping by 6 —
  D4D groups a 2-page spread under one id). An offer's `pageRef` always matches
  one of them, so the jump is exact; odd interstitial pages simply have no id.
- **Category map is curated, conservative.** Grow `CATEGORY_FAMILY` only with
  categories that map to exactly one family; ambiguous ones must stay unmapped
  (the failure mode is "no family", never "wrong family"). D4D category ids →
  slugs live in `offers/d4dOffers.js` `D4D_CATEGORIES`.
- **Amazon stays best-effort.** The parse fix restores identity+matchability; the
  underlying anti-bot interstitial (retry + client retry, ~99% effective) is
  unchanged. PA-API remains the durable path (set the secrets to activate).
- **The Amazon `oldPrice`/discount are new** and flow into the comparison/value
  logic like any other store's — a nice side benefit (Amazon deals now show
  their savings).

---

## 24. Polishing — Ranking Control, Product Types, Panda Navigation & Super Search Rebrand

**Status: DEPLOYED & VERIFIED IN PRODUCTION.** A focused polish milestone — four
targeted improvements, zero architectural change. Every prior contract (Core,
providers, the 10-key normalized result, the connector/engine split, the
comparison model shape) is untouched; these changes are additive.

### 24.A Ranking control — "Lowest price" vs "Best value" (objective 1)

The unified results grid always ranked by relevance band then **lowest total
price**. The comparison summary already reasons about **per-unit value**, so the
two perspectives existed but only one was exposed in the grid. Now the user
chooses.

- **UI:** a segmented control in the market head (`.sort-toggle`, a
  `role="radiogroup"` with two `role="radio"` options — "Lowest price" /
  "Best value"), styled to match the design system (`styles.css`
  `.sort-toggle`/`.sort-opt`).
- **Logic (`src/marketplace.js`):** `makeComparator(qFam, sort, domUnit)`.
  Relevance bands still come first in BOTH modes (a cheap look-alike never
  outranks the real product). Within a band:
  - `price` (default, unchanged) → lowest total price.
  - `value` → lowest price **per comparable unit**, but only compared **within
    the pool's dominant unit family** (`dominantUnit(pool)` — the unit shared by
    the most sized entries, mirroring `compare.js`'s value analysis). Entries
    without a unit price in that family fall back to price, *after* the
    unit-ranked block. This keeps the value ranking apples-to-apples (SAR/L never
    races SAR/kg) instead of comparing raw unit numbers across families.
  - `entryUnit(e)` caches each entry's `{value, unit}` (online → `unitPrice(it)`,
    flyer → `listing.up`).
- **Persistence:** the choice is a remembered daily-use preference —
  `memory.get('rank')` / `memory.set('rank', mode)` in `app.js` (localStorage key
  `lsa.app.rank`), passed to `createMarketplace(root, stores, q, { sort, onSort })`.
- **Verified live** (production connector, "milk"): price mode → 1.25/1.25/1.45…
  SAR total; toggling to value mode reordered to 3.92/4.33/4.33… SAR/L (higher
  totals, best value per litre), and the preference persisted across searches.

### 24.B Product types — the FORM attribute (objective 2)

The milestone's example: **"Herfy chicken nuggets"** vs **"Herfy minced chicken
roll"** share **brand** (Herfy) AND **family** (chicken) yet are different
products. Family (§21) is the *ingredient/category* attribute and is too coarse
to separate them; token coverage let the roll through (a 3-token query tolerates
one missing token). So a third, orthogonal attribute was needed: the product's
**FORM/type**.

- **New classifier** (`src/match.js`, mirrored in engine `src/matching.js`):
  `productType(name)` / `queryType(query)` over a narrow bilingual dictionary
  (`PRODUCT_TYPES`: nuggets, burger, sausage, roll, mince, fillet, breast,
  strips, wings, kofta, luncheon). Whole-word match, Arabic definite article
  stripped, earliest keyword wins. A name with no form keyword → `null` (nothing
  is gated — we never guess a difference we can't see).
- **Three attributes now decide "same product":** brand (equivalence), family
  (the ingredient/category gate, §21), and **type** (this):
  - **Comparison type gate (`compare.js` `computeComparison`)** — parallel to the
    family gate: when the query names a form, listings of a **KNOWN different
    form** are excluded from the comparison (`typeExcluded`, surfaced in the
    summary as "N products of a different type excluded from this comparison").
    Type-less listings stay. The gate never empties the comparison. Listings
    carry a cached `type` (online: `productType(name)`; flyer: over both OCR
    names).
  - **Equivalence grouping (`match.js` `sameProduct`)** — two items with a KNOWN
    different form never group as the same product, even at the same brand+size
    (so no false high-confidence "same product" claim).
  - **Watch monitor (`engine/src/monitor.js`)** — a `typeMismatch` gate on the
    grocery sweep (online + flyer), parallel to `familyMismatch`, so a "chicken
    nuggets" watch is not satisfied by a "chicken roll".
- **Grid unchanged:** similar-type products still appear in the results grid
  (the milestone's "similar products may still appear, but must not drive the
  summary/same-product comparison"). Only the comparison/summary/equivalence and
  the watch gate enforce type.
- **Tests:** `match.test.mjs` (65, +9) — form classification, nuggets vs
  chicken-roll never group, identical nuggets still group; `compare.test.mjs`
  (45, +6) — the roll is excluded and never becomes the headline, `typeExcluded`
  counted, a bare "chicken" query gates nothing; engine `dev.mjs` matching
  selftest — form classification + `queryType`.
- **Verified live:** a "herfy chicken nuggets" search excluded **9 products of a
  different type** from the comparison while the headline stayed a nuggets
  product and Herfy nuggets still filled the grid.

### 24.C Panda navigation restored (objective 3)

**Symptom:** opening a Panda result reached panda.sa and then displayed **"No
products found."** **Root cause:** panda.sa's product page (and its backing
`GET /v3/products/<id>` detail call) resolve **only by the VARIETY id**, but the
`products-v3` strategy built the result `id` + link from the catalogue
`product.id`. For "Almarai Long Life Milk" the list returns `product.id 18499`
while the variety is `28874`; the storefront looked up 18499, found nothing, and
rendered the empty state. (The `suggestions-v3` strategy already emitted the
variety id — the two strategies were inconsistent.)

- **Fix (`serverless-connector/src/providers/panda.js` `normalizeProduct`):**
  emit `variety.id` for BOTH the result `id` and the `productLink` (fallback to
  `product.id` only if a product has no variety). One-line-of-intent change,
  navigation architecture preserved (still a plain absolute product URL the card
  opens). `normalizeProduct` is now exported for testing.
- **Verified against LIVE Panda:** new variety ids resolve —
  `/v3/products/28874` → **200**, `/v3/products/25945` → 200, `/v3/products/33332`
  → 200; the old catalogue id `/v3/products/18499` → **412 "Product not found"**
  (exactly the bug). Production connector now returns variety-id links.
- **Regression test:** `serverless-connector/src/providers/panda.test.mjs` (9)
  — a fixture whose `product.id` (18499) ≠ `variety.id` (28874) asserts the
  result id/link use the variety id and never contain 18499, plus the
  no-variety fallback.
- **Watch note:** `monitor.js` re-finds a product watch by `String(r.id) === id`
  (or `link.includes(id)`). New Panda product watches store the variety id and
  match cleanly; any pre-existing Panda product watch keyed on the old
  `product.id` would need re-creating — acceptable for a personal tool, and
  grocery watches (query-based) are unaffected.

### 24.D Super Search rebrand + lighter-blue theme (objective 4)

- **Name:** Souq → **Super Search** everywhere user-facing — `index.html`
  `<title>`, meta description, the brand wordmark + `aria-label`; `app.js`
  `document.title` for all three routes; the internal custom event
  `souq:search-store` → `supersearch:search-store` (both dispatcher in
  `brochures.js` and listener in `app.js`); code-comment brand references. No
  "Souq" remains in shipped files (HANDOFF keeps historical mentions with a
  branding note at the top).
- **Theme (lighter blue, `styles.css`):** the design system is fully driven by
  CSS custom properties, so the refresh is centralized on `--brand`/`--brand-2`/
  `--grad`/`--brand-soft`/`--brand-ring` (light: `#2563eb` + a sky→blue gradient
  `#38bdf8→#2563eb`; dark: `#7cc0fb`/`#60a5fa`), plus the two hard-coded brand
  shadows (search button, brand mark) and the shadow tint, and the `theme-color`
  meta tags. Layout, spacing, typography, motion, and store colors are
  unchanged — the clean design language is preserved.
- **Verified live:** the wordmark, blue search button/chip, gradient brand mark,
  and blue segmented toggle all render correctly in the preview; no console
  errors.

### 24.E Deployment

- **Connector** (`shopping-connector`) redeployed (`npx wrangler deploy`) — the
  Panda variety-id fix. Version `a8979b24`. Production verified (variety-id
  links).
- **Brochure Engine** (`brochure-engine`) redeployed — the mirrored
  `productType`/`queryType` + the watch `typeMismatch` gate. Version `bde45555`.
  Health verified (18 stores, 15,706 current offers, 5 active watches). No schema
  migration (additive code only).
- **Frontend** pushed to `main` → GitHub Pages (static; ranking toggle, product
  types in the comparison, rebrand + theme).

### 24.F Files touched

- Frontend: `src/match.js` (productType/queryType + sameProduct form guard),
  `src/compare.js` (type gate + `type` on listings + `typeExcluded`),
  `src/summary.js` (type-excluded note), `src/marketplace.js` (ranking toggle +
  value comparator), `src/app.js` (persisted rank pref + titles + event),
  `src/brochures.js` (event rename), `index.html` (brand + theme-color),
  `styles.css` (theme vars + `.sort-toggle`), `src/match.test.mjs`,
  `src/compare.test.mjs`, `HANDOFF.md`.
- Connector: `src/providers/panda.js` (variety-id fix + export),
  `src/providers/panda.test.mjs` (new).
- Engine: `src/matching.js` (productType/queryType mirror), `src/monitor.js`
  (typeMismatch gate), `dev.mjs` (selftest asserts).

### 24.G Remaining limitations

- **`PRODUCT_TYPES` is deliberately narrow** (processed/prepared-protein forms,
  where family is too coarse and the milestone's example lives). Other type
  distinctions (e.g. juice *flavour*, yogurt *style*) are still handled only by
  token coverage — extensible by adding to the dictionary in BOTH mirrors when a
  real case appears. A name with no form keyword is intentionally un-gated.
- **Best-value grid ranking is within the dominant unit family only.** Entries
  in other unit families (or with no parseable size) fall back to price after the
  unit-ranked block — there is no universal cross-unit "value", by design.
- **Panda product watches** created before this fix (keyed on the old
  `product.id`) won't re-find; re-create them. Grocery/other-store watches
  unaffected.
- **Amazon stays best-effort** (unchanged); PA-API remains the durable path.

---

## 25. Shopping Summary — Product-Identity Lock & Per-Variant Price History

**Status: DEPLOYED & VERIFIED IN PRODUCTION.** A focused, Summary-only milestone.
Explicit scope guard from the brief: **do not touch the Grid ranking, matching
logic, product discovery, or qualification rules** — only the Shopping Summary.
Both changes are additive; every prior contract (Core, providers, 10-key result,
connector/engine split, the comparison model shape, the Grid comparator) is
untouched. The Grid (`marketplace.js`) was **not modified**.

### 25.A The two problems

**Task 1 — the Summary sometimes changed the product identity the Grid had
already established.** The Grid ranks the intended product to the top by
relevance, but `computeComparison` (the Summary's engine) only applied the
family + type gates and then picked the cheapest / best-value survivor. Two
real failure modes:
- *"Sadia chicken breast"* → the Summary could pick **chicken liver** because it
  was cheaper (liver carries no `PRODUCT_TYPES` keyword, so the type gate — which
  only drops *known-different* forms — let it through; family is `chicken` for
  both).
- *"Herfy chicken nuggets"* → the Summary picked **Sadia** nuggets because they
  were cheaper (same family `chicken`, same type `nuggets`; there was **no brand
  gate**). Best Buy and Lowest Price both became Sadia.

**Task 2 — the Lowest Price history stored one lowest for the whole product
family.** `getLowest(product)` is `MIN(price)` over every edition-anchored point,
mixing sizes and even mismatched products. Live `/prices?product=milk` returned a
single "lowest" of 7 SAR (1 L Almarai) sitting in the same bucket as a 61.90 feta
cheese and a 23.50 choco biscuit; `/prices?product=eggs` returned 13.95 (an
18-pc quail pack) as *the* low — misleading for anyone buying a 30-pc tray.

### 25.B Task 1 — the product-identity lock (`src/compare.js`)

After the family + type gates produce the comparison pool, `computeComparison`
now **locks onto the Grid's product identity** before choosing any headline:

1. **Anchor** = the highest-relevance listing in the pool (ties → prefer an
   online result over flyer OCR, then the lower price). This mirrors what the
   Grid ranks to the top, so the anchor *is* the product the Grid identified.
2. **`coveredQueryTokens(name, brand, query)`** (new pure helper) returns the set
   of query tokens a listing matches over its name **and** brand, using the exact
   primitives `match.js` already exposes (whole-word / long word-start prefix /
   long substring, bilingual synonyms via `expandToken`). No change to `match.js`.
3. **Keep only listings whose matched-token set is a superset of the anchor's.**
   A cheaper different-cut ("liver" misses `breast`) or different-brand ("Sadia"
   misses `herfy`) look-alike matches *fewer* of the query's tokens, so it can no
   longer displace the headline. The excluded count is surfaced as
   `identityExcluded` and rendered as an honest note in the Summary.

**No over-gating.** A bare family query ("chicken", "chicken nuggets") has an
anchor that matches only the shared token(s), so every brand/variant still
qualifies — the lock is a no-op exactly when the user hasn't named a
discriminator. Guarded by `listings.length > 1 && tokens(query).length` and by
requiring a non-empty anchor set and non-empty locked result (the lock never
empties the comparison).

### 25.C Task 2 — per-size/variant Lowest Price history

**Engine (`src/priceHistory.js`) — read-time variant grouping, no schema change,
no migration, works on all existing data.** `getPricesDoc` now also returns a
`variants[]` array: `groupVariants(history)` buckets the edition-anchored points
by their **parsed size** (`parseSize` from `matching.js`), and for each size
derives an *independent* lowest-ever (price / where / when) plus latest-per-store.
Points whose name carries no parseable size fall into a separate `unsized`
bucket (kept last, never merged with a real size) — this is what quarantines the
feta/biscuit pollution out of every real size's record. `lowest` and `latest`
(product-wide) are unchanged, so the endpoint stays backward-compatible.

Live after deploy:
- `milk` → `1 L → 7 @ lulu`, `18 × 150 ml → 15.99 @ hyperpanda`, `unsized → 23.50`.
- `eggs` → `18 pcs → 13.95 @ lulu`, `30 pcs → 14.99 @ hyperpanda`, `unsized → 21.95`.

**Frontend (`src/compare.js`, `src/brochure.js`, `src/summary.js`).**
`pricesForProduct` passes `variants` through (optional — an older engine simply
omits it and the Summary falls back). The history verdict is now **always
apples-to-apples**: it locks to a size for which we have **both** a historical
record **and** a live price today — the recommended product's own size when
today's results carry it, otherwise the best-tracked size present in today's
results — and compares that size's today's-best against *its own* record low.
Only when no per-size record is comparable does it fall back to the product-wide
low vs today's cheapest (legacy behaviour, so nothing regresses). The Summary
renders the matched size in the "Lowest recorded (**1 L**): …" line and lists the
other tracked sizes ("Other sizes: 18 × 150 ml 15.99 SAR"), each its own record.

This also fixes a *pre-existing* latent bug: the old verdict compared
`cheapest.price` — for "milk" that was a **125 ml strawberry milk at 1.25 SAR** —
against the 1 L low of 7, falsely reporting "record low". The verdict now
compares like sizes.

### 25.D Validation

- **Frontend** `node src/compare.test.mjs` → **63 passed, 0 failed**
  (10 new: identity lock for the two brief examples + no-over-gating, and
  per-variant history incl. the 30-pack-not-6-pack case, at-low for a matched
  size, and backward-compat fallback). `node src/match.test.mjs` → **65/65**
  (untouched — proves the matching layer was not modified).
- **Engine** `node dev.mjs selftest` → **ALL VERIFIED** end-to-end (incl. live
  D4D), with a new `groupVariants` assertion (Philadelphia 180g/280g/500g each
  keeping their own low; 500g picks 30 @ lulu not the pricier 34; unsized bucket
  last).

### 25.E Deployment & production verification

- **Engine** `wrangler deploy` → `brochure-engine` version
  `b203fc4b-639b-4c91-a542-435cbb85fd8a`. Verified live: `/prices?product=milk`
  and `?product=eggs` now return per-variant records (see 25.C).
- **Connector** — **unchanged**, not redeployed.
- **Frontend** — GitHub Pages (static ES modules; deploy = push to `main`).
  Verified via the local static server against the **live** workers:
  - *"milk"* → history box reads **"Today's best matches the lowest ever
    recorded / Lowest recorded (1 L): 7.00 SAR at Lulu · Jul 2, 2026 / Other
    sizes: 18 × 150 ml 15.99 SAR"** — no feta/biscuit pollution.
  - *"sadia chicken breast"* → Best Buy = **Sadia Tender Chicken Breast 2Kg**,
    "Same product elsewhere" lists Sadia breast at Tamimi/Amazon/Lulu, and
    **"84 cheaper look-alikes from a different brand or variant excluded"** — no
    liver, no other brand hijacking the recommendation. No console errors.

### 25.F Files touched

- Frontend: `src/compare.js` (identity-lock + `coveredQueryTokens` +
  `identityExcluded`; per-variant history verdict), `src/summary.js`
  (identity-excluded note, size label on the "Lowest recorded" line, "Other
  sizes" row), `src/brochure.js` (`variants` pass-through), `styles.css`
  (`.sh-variants`), `src/compare.test.mjs` (10 new tests), `HANDOFF.md`.
- Engine: `src/priceHistory.js` (`groupVariants` + `variants` in `getPricesDoc`,
  `parseSize` import), `dev.mjs` (import + `groupVariants` selftest assertions).

### 25.G Remaining limitations & future considerations

- **History capture quality is unchanged (out of scope).** `recordPrices` still
  stores the connector's *best-ranked* result per store/edition with no family/
  relevance gate, which is why a feta cheese / choco biscuit can enter the milk
  series at all. Per-variant grouping *quarantines* those into the `unsized`
  bucket so they never corrupt a sized headline's verdict, but the capture-side
  cleanup (gating `pickPricedResult` by family/relevance, or recording several
  distinct sizes per run) is a separate, future engine change — deliberately not
  done here to honour the "don't touch matching/qualification" guard.
- **Variant identity is keyed by total base quantity** (`${unit}:${round(total)}`),
  so a `6 × 200 ml` and a single `1200 ml` share a bucket. Fine for the tracked
  staples; refine to `each×pack` if a real case needs pack-level separation.
- **Only `milk` and `eggs` are tracked** (`products.js`), so per-variant history
  is exercised for those today; the mechanism is product-agnostic and needs no
  code change to cover a new tracked product.
- **The identity lock trusts the anchor.** If the Grid's top relevance pick were
  itself wrong the lock would inherit that — but that is precisely the Grid's job
  (unchanged by directive), and the anchor is chosen the same way the Grid ranks.

---

## 26. Tappable Brochures (ClickFlyer-style) + Local Cart

**Date:** 2026-07-04 · **Commits:** engine `b31f96e`, frontend `b01c2dd`

**Goal (user directive):** make the Brochures section browse like ClickFlyer —
tap any product inside a flyer page, see it zoomed with a clear "Add to Cart",
similar products below, seamless return to the brochure — at $0, fully
automatic (no manual tagging), scalable to thousands of brochures.

**The discovery that made it free:** D4D's leaflet viewer HTML — the SAME page
the brochure adapter already reads during ingest — embeds per-product tap
polygons: `data-coords-json` on the carousel copy's
`figure.image-container` (owning each spread's FIRST page) and
`data-next-page-coords` on the plain copy's `picture` (owning the FOLLOWING
page), in the page's `data-width`/`data-height` pixel frame. Crucially the
polygons' `id_product` is the same id (`idoffer_special`) the structured-offers
ingest already stores as `offers.offer_id` — so tap geometry joins the product
data (price, was-price, bilingual OCR name, product crop image, validity) we
already hold in D1, with zero OCR, zero LLM, zero manual mapping. Verified
live: the current Lulu flyer parsed to 752 tap boxes across 76 pages against
756 D1 offer rows, all bboxes in bounds.

**Engine (`GET /brochures/hotspots?id=<brochureId>`):**
- `src/hotspots.js`: pure `parseHotspots(html)` (both blob locations, malformed
  blobs lose one page never the request, polygons → normalized bboxes rounded
  to 4dp, sub-0.5% slivers dropped) + `getHotspotsDoc` orchestrator.
- Served ON DEMAND with a **permanent KV cache** under the edition prefix
  (`<storage_key>/hotspots.json`): geometry is edition-immutable, so the first
  request per brochure costs 1 external subrequest + 1 KV write, every later
  one is a KV read. Already-held brochures got hotspots immediately — no
  re-ingest, no ingest-pipeline or budget changes. Retention prunes the blob
  with the edition bytes automatically (same prefix). Transient D4D failures
  return empty WITHOUT caching (heals on retry); an empty parse IS cached.
- Join: `offerStore.byFlyer(store, region, flyer_ref)` (flyer id parsed from
  the brochure's `source_url`) returns the whole flyer's offer rows keyed by
  `offer_id` in the response — one call powers the whole experience.
- Page alignment invariant: hotspot pages are keyed by the source
  `data-index`, which is exactly the `index` the pipeline stores per page in
  `meta.json` — the frontend joins on that, never ordinal position.
- New `metadataStore.getById`; pure tests in `src/hotspots.test.mjs` (8 checks).

**Frontend:**
- `viewer.js`: the page `<img>` moved into a `.bv-imgwrap` sized in JS from
  natural dimensions × (fit-to-stage × zoom) — deterministic, and the overlay's
  percent-positioned tap boxes stay glued to products at any zoom (verified:
  340px → 680px at 2×, spot styles unchanged). Each spot carries a small blue
  "+" dot; first page with spots flashes the boxes once + shows a transient
  "N products on this page" hint. Tap → product sheet (bottom sheet inside the
  viewer overlay): flyer crop zoomed, bilingual names, price/was-price/−N%
  chip, honest validity ("ended <date>" in red when an in-flyer promo expires
  before the flyer — they exist, e.g. 3-day promos), Add to Cart with inline
  "Added ✓" feedback, the machine-extraction disclaimer + flyer verify link,
  and a similar-offers strip (existing `/offers?q=` search seeded from the
  cleaned name; tapping a card re-renders the sheet for it, ‹ back retraces,
  Esc peels sheet-then-viewer). Closing the sheet touches nothing — page,
  zoom, scroll all preserved.
- `brochure.js`: `loadHotspots` client (session-cached per brochure),
  `indices` exposed from `loadBrochurePages` (the hotspot join key), and
  `cleanOfferName` — OCR names sometimes lead with flyer banner debris
  ("يوليو july ايام فقط days only برتقال…"); trimming leading
  banner/month/number tokens (bilingual stoplist, trim-from-front ONLY, full
  fallback if everything would go) fixed both display titles and the
  similar-search seed.
- Cart: `cart.js` (localStorage `lsa.cart.v1`, qty bump on re-add,
  `CART_EVENT` CustomEvent — the app's one coupling pattern) + `cartPage.js`
  (#/cart: per-store groups with subtotals, grand total, qty steppers,
  remove/clear, "View flyer" re-opens the in-app viewer ON the item's own page
  via the snapshotted `brochureId`+`pageIndex`, falling back to the offer's
  flyer deep-link when the edition is gone). Nav + tabbar carry a live count
  badge painted at boot.

**Verified:** engine pure tests 8/8; frontend match/compare 65+65 unchanged;
live endpoint 76 pages / 756 offers joined, second call KV-cached; full flow
in the local preview (open brochure → spots render → tap → sheet → add →
badge 1 → related tap-through + back → close lands on same page → cart page
totals/qty/View flyer all working, zero console errors); production frontend
verified with a cache-buster after Pages deploy.

**Deliberately NOT done:** no hotspots for Othaim (official PDF — no D4D
geometry, viewer just shows no spots, exactly the graceful degradation rule);
no ingest-time hotspot extraction (would re-touch budgets for zero UX gain);
no server-side cart (single-user tool, localStorage is the right cost);
deriveNames quality is still the known engine TODO — `cleanOfferName` is a
display-side mitigation, improving the deriver still self-heals weekly.

---

## 27. Produce Intelligence — the third family tier (fresh vs derived/flavoured)

**The problem (reported 2026-07-04):** ranking quality was inconsistent by
query *specificity*. Specific queries ("صدور ساديا") were excellent, but bare
produce queries degenerated: "طماطم" surfaced tomato paste/ketchup above fresh
tomatoes; "فراولة" mixed fresh strawberries under strawberry-flavoured milk,
jam and cakes.

**Root cause (not a bug — a coverage gap):** relevance is *lexical*. For a
one-word produce query, everything containing the word scores the identical
whole-word 100, so the whole set lands in one relevance band and the grid's
within-band **price-ascending** sort takes over — and processed derivatives
(paste sachets, flavoured milk boxes) are systematically cheaper than fresh
produce, so they float to the top. The intended countermeasure — the family
system (marketplace band demotion, compare gates, engine famRank, watch
gates) — had **zero produce coverage**: `queryFamily("طماطم")` was null, so
every family gate was inert for exactly the query class that needed it.

**The fix (both matching mirrors, rule 2):**
- **A third, LOWEST family tier: PRODUCE** (derived > base > produce), ~39
  bilingual produce families. The insight that makes it general: produce nouns
  are the prototypical flavour/ingredient *modifiers* in both word orders —
  "حليب فراولة" and "Strawberry Milk" are milk, "معجون طماطم" and "Tomato
  Paste" are sauce — so any non-produce family keyword anywhere in the name
  outranks a produce keyword regardless of position (no fragile head-noun
  order heuristics). Only a name whose sole family signal is the produce noun
  IS the produce. Ambiguous English colour/flavour words ("orange", "cherry")
  are Arabic-only entries so "Tide Orange"/"Cherry Tomatoes" never classify
  as fruit.
- **The missing derived families** that turn produce into shelf products:
  soup, jam, syrup-drinks, soda (incl. فانتا/ميرندا/غازي…), pickle, care
  (soap/shampoo/dishwashing — scented look-alikes), plus paste/معجون/puree
  into sauce and كيكه into cake; vinegar/خل as a new base family (apple-cider
  vinegar is not apples).
- **Flavour-marker guard:** a produce word adjacent to بنكهة/بطعم/برائحة/
  flavored/scented names a flavour, not the product — debris names like
  "بنكهة الفراولة" classify as nothing rather than as strawberries.
- **Produce synonym bridges** (طماطم↔tomatoes etc.) so Arabic produce queries
  reach English-named catalogue items and flyer OCR.
- **Marketplace top band:** when the query names a family, entries CONFIRMED
  to be that family now take a new band 3 above lexical band 2 (mirrors the
  engine /offers famRank, which already tiered same-family > family-less >
  different-family and got produce coverage for free). Different-family still
  → band 0, family-less still ranks by lexical strength — "we refuse to guess"
  is preserved, nothing is dropped, look-alikes are demoted not hidden.

**Why the strong cases can't regress:** relevance/isRelevant are untouched;
multi-token queries ("صدور ساديا") still gate on coverage and types; staple
queries were already family-covered, so their band-3 set is the same set that
was band-2 (within-band price order unchanged — verified in simulation);
compare/monitor gates only get *more* signal, in the same "known-different
only" posture.

**Verified:** frontend match 87/87 + compare 65/65; engine watchtest (matching
+ monitoring gates) and offerstest green; before/after grid simulation over
realistic fixtures — "طماطم" now ranks canned/fresh/cherry tomatoes 1-4 with
paste/soup/ketchup/juice demoted below, "فراولة" ranks fresh strawberries 1-2
above all flavoured products, "حليب" ordering byte-identical to before.

**Refinement (same day, user feedback + live-search iteration):** the first
live run surfaced what fixtures couldn't. (1) "Frozen strawberries ranked
first and the best-buy was a lollipop bag" → **a bare produce query means
FRESH** (`freshProduceIntent`): same-family entries with a FORM word ("رول
فراولة" — a cake roll the family lexicon can't see) drop to the bottom band,
processed ones (frozen/canned/peeled/coated/dried) to the middle, and the
Shopping Summary gets a FRESH-PRODUCE GATE (freshExcluded count + note) so
"lowest price" is a fresh-produce claim; naming the processing in the query
("فراولة مجمدة") disables all of it. (2) The lollipop bag ("مصاصات
بالفراولة") was family-less because every one of its head words escaped the
lexicon and its strawberry mention was بال-attached — that's now a
first-class signal: `producePresence` reads a بال/لل-attached or
flavour-marked produce word as 'flavored' (a flavoured product by
construction), gating the comparison, the grid band, and the engine famRank.
It also fixed the value pool: flavoured junk's high SAR/kg had made the
median outlier guard reject genuine fresh bargains as "implausible".
(3) Live-data lexicon growth: frozen-food BRANDS whose bags never say frozen
(مونتانا/داري/الكبير/سنبلة/ساديا/سيارا — consulted only under fresh intent),
confectionery brands that ARE the shelf name (جالكسي/كيندر/اوريو/شوبا شوبس…),
spelling variants (شيكولاته/شكولاته/شوكلاته), مشروب → syrup family, مسحوق →
powder, مصاصات/لولي → candy, سردين → fish, toy family for produce-shaped
toys. A waw-strip in familyKey was tried and REVERTED: "سردين وصلصة الطماطم"
is sardines WITH sauce — stripping و lets the derived keyword hijack the
family (the بال lesson again). Verified live in the preview: "فراولة" top-8
all fresh strawberries (best buy 12.99 مستوردة, high confidence), "طماطم"
top-8 all fresh tomatoes (best buy 5.99/kg greenhouse kilo). Final suites:
match 123/123, compare 65/65, engine watchtest green.

---

## §26 — The Search Roadmap: deterministic match stages (2026-07-04)

**What / why.** The user issued a Search Roadmap making the ranking philosophy
explicit: this is a price COMPARISON engine, not a discovery engine — the
first results must be the products the user most likely wants to compare
prices for, deterministically. Five rules: (1) respect the query before any
assumption; (2) single word → products whose PRIMARY name matches the word
first (weight/size/origin/color variants are valid primary matches); products
where the word is only a flavour/ingredient/scent/secondary descriptor rank
after ALL primary matches; (3) multi word → exact multi-word matches always
first, every term MANDATORY in the first stage, never ignore a term because
other terms score highly; (4) relax gradually only after exact matches are
exhausted; (5) never infer intent when the query is explicit.

**The violation this fixed.** The grid sorted family band → price, with
relevance only a tie-break: for "حليب المراعي", every milk-family item landed
in the top band regardless of matching المراعي, so a cheap Nadec/Barista milk
outranked actual Almarai milk — exactly rule 3's "term ignored because the
other term scored highly".

**Design.** A new deterministic STAGE became the primary sort key everywhere,
implemented in both matching mirrors (`src/match.js` ↔ engine
`src/matching.js`): `matchStage(item, query)` → multi word: 5 exact in-order
phrase in the name (synonyms allowed, ال stripped) · 4 all terms whole-word
(the brand field counts for coverage, the phrase lives in the name) · 3 all
terms word-start tier · 2 all terms matched (substring tier) · 1 exactly one
term missing · 0 more missing; single word: 5 primary name/brand match ·
2 weak substring-only · 1 secondary — the word is a flavour/ingredient/scent
(`queryTokenPresence`: بال/لل-attached, a directional flavour marker, or a
compound shifter following) or modifies a KNOWN different family ("حليب
فراولة" for فراولة) · 0 none. Flavour markers are DIRECTIONAL (unlike the
produce-only symmetric FLAVOR_MARKERS): Arabic بنكهة/بطعم/برائحة precede the
flavour word, English flavoured/scented follow it — a symmetric check would
wrongly demote the head noun of "حليب بنكهة الفراولة" for حليب. Conservative
per HANDOFF §10: unknown family / no marker never demotes.

**Consumers.** Frontend grid: `marketplace.js` comparator = stage → family
band → price/value (bands and the fresh-produce logic unchanged, now scoped
WITHIN a stage). Engine `/offers`: sort = stage → famRank → score → price;
the stage subsumes the old name-tier key (any stage ≥1 is a name match,
OCR-text-only matches stay last). `isNameMatch` is no longer used by the read
API (still exported for the offers contract tests).

**Verification.** Frontend `match.test.mjs` 145/145 (new: primary-vs-flavour
ordering, directional markers, phrase/coverage/relaxation ladder, brand-field
coverage), `compare.test.mjs` 65/65; engine `dev.mjs watchtest` +
`offerstest` green (selftestMatching gained the mirrored stage cases). Live
preview ("حليب المراعي"): all 8 full matches ranked first (Almarai milk; the
two milk-POWDER offers correctly last within the block via the family band),
and the 5.75 SAR Barista milk — previously a top result — ranked below every
full match at stage 1. No console errors.

**Deploy status at time of writing:** engine `wrangler deploy` and the two
`git push`es were pending user approval (production-deploy permission).
(Later approved and deployed the same day; verified live — /offers "حليب
المراعي" all-full-matches-first, Pages serving matchStage.)

---

## §27 — Search Roadmap follow-up: head-first single word + Summary stage gate (2026-07-04)

**What / why.** Two user follow-ups to §26. (1) The Shopping Summary must obey
the SAME match stages as the grid — it must never summarize or recommend a
product that would rank below a better match stage. (2) Single-word queries
must rank products whose primary product name STARTS with the query token
("ليمون", "ليمون أصفر", "ليمون كيلو") before matches where the token trails a
different head word ("كلوروكس ليمون") — a general positional rule, not a
lexicon special case.

**Single-word ladder (both matching mirrors).** matchStage single word became:
5 primary match whose name is HEADED by the token — `headWord` takes the first
name word after skipping pure numbers and a tiny HEAD_SKIP set of generic
lead-ins (fresh/new/organic/طازج/جديد/عضوي), so "Fresh Lemon 1kg" is
lemon-headed while "كلوروكس ليمون" is not · 4 other primary matches (trailing
token, or brand-field-only hit — "Almarai Fresh Milk" is brand-led → 4) ·
2 weak substring-only · 1 secondary (flavour/scent marker, compound shifter,
بال/لل-attached, or KNOWN different family — "عصير ليمون" is juice) · 0 none.
Two design notes, learned while building: (a) family agreement must NEVER
promote to 5 — productFamily keys off the query token itself, so "كلوروكس
ليمون" is circularly "lemon family"; only the head word is independent
evidence the product IS the token. (b) a 'primary' queryTokenPresence role now
counts as a word-level hit even when the raw tiers miss the ال-attached form
("الليمون الاخضر" → stage 5; the tiers don't strip ال, the role detector
does).

**Summary stage gate (compare.js).** Listings now carry `stage`; a STAGE GATE
runs BEFORE the family/type/fresh/identity gates and keeps only the best band
present, with an honest `stageExcluded` count (rendered by summary.js).
Banding, deliberately asymmetric: single word gates on the EXACT stage (a
trailing-token "كلوروكس ليمون" must never sit in a ليمون comparison while
real lemons exist); multi word treats all FULL-coverage stages (5..2) as ONE
band — they are name-layout refinements of "every term matched", and strict
max-stage gating demonstrably broke the summary (a "نادك منزوع الدسم" test:
the scattered-word-order milk got stage-gated out, the family-dominance signal
starved, and a yogurt became the headline). Relaxation stages (1, 0) never
enter a comparison a full match exists for — which also means the old
type/identity test look-alikes (roll, liver) are now caught by the stage gate
first (their exclusion counters moved to stageExcluded).

**Verification.** match.test 163/163 (head rule: the full ليمون example
verbatim), compare.test 71/71 (stage-gate blocks: Clorox excluded + cheaper
look-alike never headlines; brand-field full match still wins on price),
engine watchtest + offerstest green (mirrored cases). Browser preview: unit
check (stages 5/4/1/1 for the ليمون quartet; summary excludes Clorox,
headline a real lemon) AND a live "ليمون" search — top 10 all ليمون-headed
stage-5 products, price-ordered, summary best-buy a fresh lemon kilo.

**Deploy status at time of writing:** committed to both repos, NOT pushed and
NOT deployed — explicitly awaiting user approval.


---

## §28 · Catalog-wide Price History (2026-07-04)

**The problem (Price History Roadmap).** Price History only existed for a
hard-coded 2-product watchlist (engine `products.js`: milk, eggs — 16 total
price points), and the frontend gated the verdict on a 2-entry regex
(`PRODUCTS` in `brochure.js`). Every other product had none. The watchlist
capture was also the known junk source: it sampled whichever result the
connector ranked first, ungated. Meanwhile the offers table already held
15,823 machine-extracted flyer prices across 18 stores, refreshed weekly —
the catalog-wide price source, unused.

**Key finding.** D4D's `offer_id` is a per-flyer-extraction id, NOT a stable
product id — verified in production: the same product (same name+price) in
two concurrent flyers of one store carries two different offer_ids. So (a)
cross-week identity must be DERIVED, and (b) history must be captured at
ingest time (offers rows can't be trusted to accumulate, and they're pruned
at 180 days anyway).

**The redesign (engine).** Price History is harvested from the offers ingest
itself — no watchlist, no manual tagging, no extra subrequests:

- **Identity:** `ph_` + fnv64(store|region|normalized bilingual name|parsed
  size key). Conservative by rule 5: nameless / single-token OCR names are
  skipped (never mix two products); an identity split (OCR drift) only
  shortens a series because the read merges identities per size variant.
- **Storage (incremental, rule 6):** `price_identities` (one row per product,
  refreshed in place, `weeks_seen` depth counter) + `price_history` (a point
  only on first sighting or a price CHANGE, keyed `(identity, valid_from)` —
  idempotent re-ingests, same-window corrections replace in place).
- **Read (`GET /prices?q=`, legacy `product=` maps to q):** all statistics
  derived at read time (rule 7): banded LIKE prefilter over the normalized
  names → matching-mirror relevance → the rule-9 gate (single word = the
  PRIMARY band, stages ≥4, since stage 5 vs 4 is only word position and
  famRank already excludes the "كلوروكس ليمون" class; multi word =
  full-coverage ≥2) → best famRank → per-size-variant records: lowest ever
  (price/where/when), highest, latest per store, weeks depth, firstSeen,
  trend. First cut gated on the EXACT stage and kept only 17 milk
  observations (most milk names are brand-led stage 4); the primary-band gate
  fixed it: 184 observations, 1 L milk 6.99 across 4 stores, and `milk` ≡
  `حليب` return identical docs.
- **Backfill:** guarded `POST /prices/backfill?store=` re-seeds from offers
  rows already in D1. Run once per store: 15,823 offers → 13,602 identities +
  13,602 points, ~3% skipped as untrustworthy debris names. The concurrent-
  flyer convergence is visible (nesto 1,451 offers → 984 identities).
- **Retired:** `products.js`, `priceStore.js`, the connector price sampling
  and `/prices/record` (the `price_points` table stays in D1, unused).
  Search-client factories moved to `searchClient.js` (monitor still uses
  them). Retention prunes identities unseen >365 days with their points.

**Frontend.** `pricesForQuery(query)` (session-cached) replaces the regex
mapping — every search asks for history. compare.js adds observation depth to
the verdict: under 2 weeks it says **"History is still building"** with
"lowest so far" + "recording since" instead of claiming a record (rule 8);
`trend` renders on real verdicts. The home "tracked products" chips block is
gone (history is universal now).

**Verification.** Engine: pricetest (identity gates, change-only points, lows
survive rises, band merge, routes, backfill), offerstest (ingest-hook
harvest + idempotence), watchtest, hotspots — all green. Frontend:
compare.test 73/73 (incl. new building-verdict cases), match.test 163/163.
Production: migration applied, engine deployed, 17 stores backfilled, live
`/prices?q=` verified for milk/حليب/بيض/مويه/فراولة. Browser preview against
the live engine: a real "milk" search renders the building verdict
("Lowest so far (370 g): 6.50 SAR at Lulu · recording since Jul 2, 2026"),
zero console errors.

**Deploy status at time of writing:** engine deployed + backfilled (the
wrangler deploy necessarily also shipped §27's engine matching half from the
local commits). Frontend committed, NOT pushed — awaiting the user approval
already pending on §27; one push aligns the mirrors.

## §29 · Regression root-cause: the half-rolled-out redesign + D4D's mid-week re-render (2026-07-05)

**The report.** Five production regressions after the §26–§28 redesign: Price
History only for milk/eggs; the home page still advertising only milk/eggs;
flyer thumbnails often missing from search results; flyer clicks sometimes
opening a blank D4D page; other times opening the in-app viewer on the wrong
page. Instruction: find the common root cause, don't patch symptoms.

**Root cause — one state, not five bugs.** Production was a mix of THREE
generations, frozen mid-transition:

1. **Frontend = pre-redesign** (§27+§28 commits unpushed): the `PRODUCTS`
   milk/eggs regex still gated Price History and the home page still rendered
   the tracked-chips block → symptoms 1+2 exactly (the new engine's legacy
   `product=` → `q` compat is why milk/eggs kept working).
2. **Engine = redesigned** (deployed Jul 3–4, repeatedly).
3. **Data = a Jul 1–2 snapshot ingested by PRE-§23 code** — and no ingest ever
   ran on newer code: every cron fire (Tue/Wed/Fri 06:00 UTC) predated the
   deploys; the next was Tue Jul 7. Verified: all 48 held brochures' meta.json
   carry ZERO `pageId`s → every flyer deep-jump took the page-1 fallback
   (symptom 5). Offers referenced flyer VARIANTS the brochure side didn't keep
   (e.g. grandhyper offers from flyer 739128, brochure held 739137) →
   `edition: null` on 15–55% of offers → external D4D opens instead of in-app.
4. **D4D re-rendered its flyers mid-week under the SAME URLs** (lulu W27:
   40 → 80 pages between our Jul-2 capture and Jul-5). Old `?page=` refs died
   (verified: page id 9397395 no longer in flyer 739128's markup) → blank D4D
   pages (symptom 4); crop-image churn during the re-render window is the best
   explanation for the transient missing thumbnails (symptom 3 — all sampled
   crop URLs resolved again by Jul 5); and the permanently-cached
   `hotspots.json` for lulu W27 indexes pages 0–79 against 40 stored page
   images — parsed from the NEW rendering, joined to the OLD one.

**The structural defect** exposed by (4): `findHeld` matches held flyers by
`source_url` alone and skips downloading, and the §23 "lazy pageId backfill"
assumed unchanged URL ⇒ unchanged flyer. A same-URL re-render was therefore
INVISIBLE — the held edition could never heal within its own week.

**Fixes (engine, deployed 2026-07-05):**

- `pipeline.js` — drop `brochures/<key>/hotspots.json` whenever an edition's
  bytes are re-stored (geometry is immutable per rendering, not per edition).
- `engine.js` + `collectors/aggregator.js` — re-render detection: a
  `readHeldPages` hook exposes the held meta.json page set (KV-only, zero
  external subrequests); the collector re-downloads a held flyer when the
  source's page count drifts from the stored one OR the source now exposes
  deep-link page ids the held copy lacks. Unreadable meta stays conservative
  (zero-download convergence preserved).
- `pipeline.js` — byte-identical dedupe now refreshes `meta.json` (no byte
  writes) when the candidate carries page ids, so the staleness trigger goes
  quiet instead of re-downloading every run.
- `src/reingest.test.mjs` — offline coverage: unchanged→existing,
  re-paginated→re-download, ids-newly-exposed→re-download (and quiet after),
  unreadable-meta→conservative, hotspots dropped on re-store, dedupe
  meta-refresh without byte writes.

**Verification.** Frontend match 163/163 + compare 73/73; engine reingest
11/11 + hotspots + offerstest + pricetest all green. Deployed engine verified
live: `/prices?q=juice` → 75 observations / 20 size variants;
`/prices?product=milk` legacy compat → 184 observations. Local frontend (the
unpushed commits) against the live engine: home page shows the generic Price
History copy (no tracked chips); searching "juice" renders the full history
verdict ("history is still building", lowest-so-far per store/size) and all
flyer thumbnails loaded, zero console errors.

**Rollout state at close.** Engine fixes deployed; data converges on the next
ingest (Tue Jul 7 cron — also when W27 expires — or a manual re-ingest with a
rotated `INGEST_SECRET` sooner). The frontend push and the secret rotation
were blocked by the session's permission mode, so symptoms 1+2 persist in
production until the pending `git push` in each repo (which also publishes
the engine commits GitHub never saw).

## §30 · Snapshot-at-ingest: runtime independence from D4D (2026-07-05)

**Why.** The §29 regression exposed a structural weakness, not just a bug:
the app still depended on D4D AFTER ingestion. Hotspot geometry was fetched
from D4D's leaflet page on the first `/brochures/hotspots` call (a different
fetch, at a different time, of a mutable resource than the one that stored
the pages), and the product sheet / cart rendered D4D-CDN crop images at
browse time. Any post-ingestion D4D change — re-rendered flyers under the same
URL, changed page counts/pageIds, changed markup, dead crop assets — could
invalidate previously working brochure data. §29's drift detection healed the
symptom reactively; this milestone removes the dependency by construction.

**The principle.** Everything the runtime needs is captured at ingest, from
ONE fetch of the D4D rendering, into our own storage (KV + D1). After ingest,
D4D URLs remain only as best-effort "Verify ↗" enhancements whose failure is
cosmetic, never functional.

**Engine (snapshot capture + storage-only serving).**
- `collectors/adapters/d4d.js` — `parseLeaflet` now also runs
  `parseHotspots` on the SAME leaflet HTML that lists the page images, and
  remaps source `data-index` → stored ordinal page index
  (`hotspots.js remapHotspotPages`), fixing the latent join skew when a
  source page has no image. Zero extra subrequests — that HTML was already
  fetched every run.
- `collectors/aggregator.js` — every candidate carries the geometry:
  re-downloads carry it alongside the page bytes; `existing` (held) flyers
  carry it only when the held meta was readable and confirmed to match the
  source (never resurrects pruned keys).
- `pipeline.js` — image-set ingest WRITES `hotspots.json` with the pages
  (before `meta.json`, the commit point) instead of deleting it; an empty
  parse still writes `{pages: []}` so stale geometry can never outlive its
  pages. Byte-identical dedupe and a new `ensureHotspots` reconcile held
  editions: write only when missing/unreadable/different — legacy on-demand
  caches converge to ingest-derived truth, steady state costs no KV writes.
- `engine.js` — the `existing` ingest branch heals held editions via
  `pipeline.ensureHotspots` (heal failure logs into the report line, never
  blocks supersede).
- `hotspots.js` — `getHotspotsDoc` is STORAGE-ONLY: KV snapshot + D1 offers
  join; the on-demand D4D fetch, its UA, and its "cache empty parses" logic
  are gone. Missing snapshot ⇒ no spots until the next ingest heals it.
- `retention.js` — prunes `hotspots.json` with the edition (was a KV leak:
  the old on-demand cache key was never in the prune list).

**Frontend (self-hosted product imagery).**
- `viewer.js` — sheet entries are `{ offer, spot, pageSrc }`. The product
  sheet hero is cropped out of the STORED page image via the tapped spot's
  bbox (`cropFromPage`: canvas + `crossOrigin` — /asset already sends CORS
  `*` — 2% context padding, 640px cap, data-URL; renders instantly with the
  fallback and swaps on the warm decode). Add-to-Cart snapshots a 220px crop
  data-URL into the cart item, so the cart renders offline and survives both
  D4D asset churn and the engine's 28-day byte retention. `offer.imageUrl`
  (D4D CDN) remains only as fallback where no geometry exists (similar-offers
  strip, marketplace cards) — cosmetic degradation only.

**Budgets.** Subrequests: −0 at ingest (HTML already fetched), −1 per
brochure at runtime (the on-demand fetch is gone). KV: +1 write per stored
flyer (~20–40/week) + one-time heal writes on the first post-deploy ingest;
steady-state heals are compare-only reads. Well inside 1,000 writes/day.

**Verification.** Offline: hotspots 13/13 (parser + remap + storage-only doc
builder) and reingest 21/21 (geometry rides new/existing candidates, written
with pages, overwritten on re-render, healed on dedupe, ensureHotspots
missing/kept/differing). Live: `node dev.mjs selftest farm` end-to-end green,
and the local farm ingest captured 434 spots across 36 pages into
`hotspots.json` from the real leaflet. Frontend verified in the local preview
against the production engine: tap → sheet hero = `data:image/jpeg` crop of
the stored page (ICEE float, 24.99 SAR, −17%), Add to Cart stored a ~19.7 KB
data-URL thumb, zero console errors.

**Rollout state at close.** Both repos committed; `npx wrangler deploy` and
`git push` were permission-gated in this session — ship with one deploy (in
`serverless-connector/brochure-engine/`) + one push per repo. Convergence:
current editions gain their ingest-written snapshot on the next ingest (Tue
Jul 7 cron, or a paced manual per-store `POST /ingest` sooner); until the
engine deploys, the old on-demand path keeps serving. The pipeline change is
backward-compatible with existing cached `hotspots.json` blobs (same
`{pages}` shape, same read key).

**Follow-up — parser-break safeguard (2026-07-05).** A review flagged that
snapshot-at-ingest, while robust to D4D *content* changes, was newly sensitive
to D4D *markup* changes AND failed destructively: because every cron re-parses
the leaflet and `ensureHotspots` writes on any difference, a broken
`parseHotspots` (returning `[]`) would OVERWRITE every current edition's good
snapshot with empty on the very next fire. Fixed in `pipeline.js`: on the
same-rendering paths (dedupe + held-flyer heal — bytes identical, so the
stored geometry is still correct) `ensureHotspots` now REFUSES an empty parse
over a non-empty stored snapshot, returning `'refused-empty'`, keeping the
good geometry, and logging `brochure-engine hotspots parse-suspect` (with the
stored spot count) as the early parser-failure signal; `engine.js` counts it
as `hotspotsSuspect` in the ingest report. The changed-bytes re-store path is
deliberately left unconditional — there the old geometry would misalign with
the new pages, so writing the fresh parse (even empty) stays correct. A
genuinely coord-less flyer (empty stored, empty parse) writes normally, no
false alarm. Tests: reingest.test.mjs gains empty-over-non-empty refusal (both
the `ensureHotspots` and dedupe paths) + the no-false-alarm case. Remaining
review items (orphan-spot metric, `/asset` CORS guard test, health coverage,
markup canary) deferred to a future task.

---

_End of handoff._

## §31 · The Browse pillar: walk this week's market (2026-07-15)

**What.** Browse (`#/browse`) — the product-discovery experience beside
Search: the whole ~8k-live-offer substrate reorganized as a navigable market
(BROWSE-DESIGN.md, Rev 2). One session took it design → review refinements →
engine (M1) → frontend (M2) → brands (M3).

**Design (Rev 2 refinements, per review).** Provider independence became the
architecture's spine: Provider category → per-source mapping → CANONICAL
Super Search knowledge → Browse; D4D is one mapped source, never the
foundation. Knowledge stays deliberately small: a canonical taxonomy (11
departments, ~70 bilingual aisles), per-provider category mappings (95 D4D
slugs; unmapped ⇒ visible `other`, read-time so fixes apply retroactively),
a canonical brand KB (~95 entries + OCR repair, ported from the viewer's
brandKnowledge/brandNormalize split), and the existing family lexicons as
future shelves. **Exceptional Deals** is the flagship: a transparent score
(lowest-ever +50 · drop ≥40% +30 / ≥25% +15 · rarely-promoted +20 ·
return-to-low +15 · multi-buy +10; qualify ≥50) where history-backed signals
outweigh anything the flyer merely claims — an advertised discount alone can
NEVER qualify. Honest signals only; "Popular" does not exist (nothing
measures popularity).

**Engine (M1+M3).** `src/browse/{taxonomy,mapping,brands,deals,api}.js` +
`storage/browseStore.js` (read-only view over offers + price history — no
new tables). The offers ingest stamps two derived columns: `identity` (the
SAME deriveIdentity the price-history harvest uses — one indexed join from
an offer to its history) and `brand_slug` (detectBrand; failure mode "no
brand", never "wrong brand"); the weekly upsert refreshes both, so knowledge
additions reach every current offer on the next ingest with no backfill.
`/prices/backfill` extended to heal pre-column rows once. New reads:
`GET /browse` (market floor: departments, brands, rails; edge-cached 1h) and
`GET /browse/offers` (universal listing: dept/aisle/brand/rail/store filters,
4 sorts, paging) — canonical ids only, D1-only, zero new subrequests or KV
writes (§8 budgets untouched). Cross-flyer duplicate deals collapse via the
identity key.

**Frontend (M2+M3).** New tab + `browsePage.js`: market floor (Exceptional
Deals first; department tiles and brand pills as EQUAL peers; drops /
lowest-ever / ending-soon / new-this-week rails), dept/aisle/brand/brands/
rail listings with aisle chips, sort chips, store filter, paging. Pure
reuse: marketplace's card primitives were EXPORTED (el/cardImage/priceRow/
storeBadge) and its flyer tap-through extracted as `openFlyerOffer` — Browse
cards are the same card, and a tap runs the same viewer deep-link
(land → fly to hotspot → pulse → product sheet). Engine reads live only in
`brochure.js` (rule 7), best-effort: engine down ⇒ calm empty state. Full
EN/AR: canonical nodes carry their own bilingual names; UI strings in i18n.

**Verified.** 41 engine browse tests (taxonomy integrity, mapping coverage
of every production slug, scoring table, brand detection incl. OCR repairs
and ambiguous-word guards, API docs over a stub store, route statuses) +
all existing suites (163 match / 73 compare / 100 viewer / reingest /
hotspots) green; UI exercised in the browser against fixtures in both
languages (market floor, dept listing, paging, brand page, A–Z index).

**Not deployed in this session** (permission-gated): D1 migration
(`migrate-2026-07-browse.sql`), `wrangler deploy`, backfill, pushes — exact
sequence in HANDOFF §11 TODO #1.

**Production rollout (2026-07-16, user-approved).** In order: ① D1 migration
(`migrate-2026-07-browse.sql`) — verified 2 new columns + 3 indexes, 36,043
offers rows intact; ② `wrangler deploy` — bindings + both crons intact;
③ `GET /browse` live (200 in ~0.6s, all 12 departments folded through the
canonical mapping; brands/history rails empty pre-backfill, exactly as
expected); ④ `INGEST_SECRET` rotated + per-store backfill over all 18 stores
(7 transiently failed with HTML error pages on the first back-to-back pass,
all succeeded on a paced retry — idempotent by design) → 34,200/36,043 rows
carry an identity, 8,756 a brand; ⑤ end-to-end verification — 93 brands live
(Sadia 102 offers/9 stores, Almarai 72/10, …), all five rails populated,
Exceptional Deals leading with verifiable badges (e.g. −52% + lowest-in-4-
weeks), every `/browse/offers` filter combination spot-checked (aisle+sort,
brand, dept+store, rail, the derived `other` aisle, explicit 400s on bad
ids), and the deployed GitHub Pages frontend driven in-browser: market
floor → Dairy & Eggs (real aisle counts) → card tap → AlJazera flyer opened
in the viewer (48 pages) with the product sheet — zero console errors.

**Rollout lesson → fix shipped same day:** the backfill reshaped the summary
but `/browse` stayed edge-cached for 1h with no invalidation. The guarded
write paths (ingest, backfill) now purge the cached summary (per-colo,
best-effort); browser-side `max-age` staleness (≤1h) remains by design.
Sharp-edge notes added to HANDOFF §10.

## §32 · Browse V1.1: quality refinement from real production usage (2026-07-16)

**The brief (user, day one of production):** Browse V1's architecture stays;
this is NOT a redesign. (1) Simplify — remove Exceptional Deals, Ending Soon,
New This Week ("I prefer fewer, stronger browsing experiences over many
average ones… Trust is more important than feature count"); keep Departments,
Brands, Biggest Drops, Lowest Price. (2) Brand experience — audit correctness
first (precision/recall on real data), then make brand pages feel like
visiting a brand. (3) Frozen products were appearing inside Fresh Food.

**Audit method:** exported all 7,947 current offers from production D1,
re-derived brands with the live `brands.js` instrumented per match path
(exact vs repair), folded categories through the mapping, and scanned
fresh-aisle rows for frozen name markers. Scripts in the session scratchpad;
findings below are counted, not estimated.

**Finding 1 — the brand pages were never filtered at all.** The V1 frontend's
`browseOffers()` whitelist in `brochure.js` omitted `brand`, so every
`#/browse/brand/<slug>` page silently requested the GLOBAL discount-sorted
listing. This — not detection quality — was the main "products that clearly
do not belong to that brand" experience. One-word fix, now locked by a ⚠️
comment naming the failure.

**Finding 2 — detection precision (1,911 branded rows, ~110 provably wrong):**
- 2-char keys from split names: "كي دي دي" (KDD) indexed كي and دي → every
  LED-screen name ("ال اي دي") became KDD (13/22 wrong); "اب" from كلوس اب
  claimed 7up rows. Fix: minimum key length 3.
- The fuzzy trailing-junk prefix repair was measured NET HARMFUL (~40 wrong
  vs ~16 right): comforter→Comfort, فيريرو (Ferrero)→Fairy, برينس (Royal
  Prince)→Berain, اوريون (Orion)→Oreo, هناء (Hanaa — a different company)→
  Hana. Removed entirely; exact/article/doubled-letter repair stay.
- Same-word-different-world: Galaxy (Samsung phones, Galaxy rice), بوك
  (MacBook), Himalayan (salt/rice), Nova (mandarin variety), Rainbow
  (UK lollies), Montana, Comfort (bedding), فاين (Jade Vine fashion).
  Fix: optional per-brand `depts` allowlist checked against the offer's
  canonical department; unknown context (`more`) = stay silent.
- Ordinary-language collisions: "الوزن الصافي" (net weight) → Al Safi;
  "كيري جولد" (Kerrygold) → Kiri; شاي ربيع (Rabea tea) + "زهور الربيع"
  scents → Al Rabie. Fix: `noStrip` (never index bare صافي/ربيع) +
  VETO_PREV/VETO_NEXT neighbor-word guards.
- KB corrections/additions: hana→hanaa (هناء canned foods; the water brand
  entry only ever mis-tagged), dari, samsung, bestway (+ واي/بيست added to
  GENERIC so the split Arabic name can't tag wifi rows).
Re-derivation impact on production rows: 1,750 kept · 130 wrong stamps
dropped · 31 corrected (galaxy→samsung, hana→hanaa, →dari) · 130 gained —
same 1,911 total, far more precise. Detection now takes the offer's
source/category for context; ingest and the backfill healer pass them.

**Finding 3 — Frozen-in-Fresh:** 49 current rows in fresh aisles carry
frozen markers, 48 of them frozen chicken D4D files under
`fresh-chicken-poultry`. Fix: read-time fresh→frozen refinement
(`mapping.FRESH_TO_FROZEN` + مجمد/frozen marker) applied consistently in
THREE places that must never disagree: cards (`refineAisle`), tile counts
(categoryCounts gains a `frozen_marked` split), and the dept/aisle SQL
prefilters (include-groups gain a `frozen: exclude|only` mode) — so a
frozen-marked "fresh" row lists under Frozen, counts under Frozen, and is
excluded from Fresh, with exact pagination. The reverse direction is
deliberately not applied ("freshly frozen" is marketing, not a category).

**Simplification:** engine RAIL_IDS → `['drops','lowest-ever']`; the three
removed rails also 400 on `/browse/offers?rail=` (explicit, never silent).
`deals.js` stays pure+tested — Exceptional Deals returns as the flagship
when the history substrate is deep enough to score it honestly. Frontend
rails/sorts reduced to match (sorts: Biggest discount / Lowest price).

**Brand experience:** brand pages open on the BRAND, not a filter — identity
hero (deterministic monogram avatar, hue hashed from the slug, zero hosted
assets; bilingual name; "{offers} offers · {stores} stores this week"), then
engine-computed **product families** (the brand's live offers folded per
canonical aisle, `families` on the first `/browse/offers?brand=` page)
as one-tap filter chips, then the discount-first grid. Families surface the
user's "Kiri → Spread/Triangles/Slices" idea at the honest granularity the
data supports today (canonical aisles); finer families are Phase 4.

**Verified:** 57 browse tests (taxonomy/mapping/deals/brands/API incl. the
new guards, frozen SQL modes, families facet); all engine + frontend suites
green; UI verified in-browser against the production engine (simplified
floor; Kiri brand page = hero + only Kiri cards). Production re-stamp =
`POST /prices/backfill` after engine deploy (heals identity+brand in place).

## §33 · Packaging Intelligence V1: one package, one interpretation (2026-07-16)

**Why.** Packaging is part of a product's identity: "Uno Kitchen Towels
10 + 2 Free · 39.95" and "Uno Kitchen Towels 12 Rolls · 39.95" are the SAME
package, and every feature (unit price, comparison, summary, best buy, price
history, watches, matching) must reach that conclusion identically. Two gaps
broke this:

1. **Mirror drift (the worst kind — HANDOFF rule 2):** the frontend
   `match.js` had bonus-pack parsing ("10+2" → 12 units; `+` preserved in
   `normSize`) since the earlier bonus milestone, but the engine
   `matching.js` never got it — its `normSize` stripped `+`, so the engine
   parsed the same offer text to a DIFFERENT package than the frontend
   showed. Engine-side consumers (price-history `deriveIdentity` sizeKey,
   `/prices` variant buckets, watch `sizeComparable` gates) were all blind
   to bonus packs.
2. **Missing count vocabulary in BOTH mirrors:** "12 Rolls"/"١٢ رول" parsed
   to nothing (unit null) — rolls, علب, قرص, ظرف, كبسولة, bags, cans,
   bottles, tablets, sachets, diapers weren't count words. So Store B's "12
   Rolls" had no size, no unit price, and could never group with Store A's
   "10+2".

**What changed (both mirrors, identical blocks):**
- Engine `matching.js` gains the full bonus-pack port: `+` survives
  `normSize`, `bonusPack()` (a+b plausibility: b ≤ a, a+b ≤ 99, so "Omega
  3+6+9" stays untouched), bonus wins over stray OCR count debris, bonus ×
  unit-size ("9+3" beside "1 لتر" = 12 L), unitless bonus → pcs.
- NEW in both: `PACK_BONUS_RE` — a bonus pack with an ADJACENT explicit size
  ("9+3 × 200 مل") previously fell into the plain pack regex which read only
  the free part ("3 × 200 مل" → pack 3); now parses as pack 12.
- NEW in both: curated packaging COUNT WORDS — EN rolls/roll, bags/bag,
  cans, bottles, tablets/tabs, capsules, sachets, diapers; AR رولات/رول،
  لفات/لفه، علبه/علب، قوارير/قاروره، اقراص/قرص، كبسولات/كبسوله، اظرف/ظرف،
  حفاضات/حفاض. Curation rule: only nouns that name the WHOLE sellable unit;
  per-sheet/inner counts (ورقة، منديل, sheets, wipes) deliberately stay OUT
  — stores count those inconsistently and a wrong count is worse than no
  parse (§10 conservatism). Count words also multiply sizes now ("6 cans ×
  330ml" = 1980 ml, previously 330 ml).
- `normSize` folds hamza (أ→ا) and taa-marbuta (ة→ه) — "أكياس"/"قطعة" now
  hit the lexicon — and the engine copy gains the Persian-digit fold (۰-۹)
  the frontend already had. No unit token contains either letter.

**Effect.** Both notations of a package now produce one `parseSize` result
(`pcs:12` for the Uno example) everywhere: identical unit price, equivalence
grouping (brand+size, type gate unaffected — a missing type never blocks),
same `/prices` variant bucket (`unit:total`), and watch comparability.
Identity note: engine sizeKeys change for bonus/count-word offers, so those
D1 identities re-derive at the next ingest (Fri 2026-07-17 cron re-stamps
`offers.identity`; old rows age out via the 365-day prune). By design this
only SPLITS series (fresh start under the correct package), never mixes two
products' histories.

**Verified:** frontend `match.test.mjs` 186 ✅ (17 new packaging tests incl.
the two-store Uno equivalence + unit-price parity), `compare.test.mjs` 73 ✅,
viewer 100 ✅; engine `watchtest` (matching+monitor) ✅ with 14 mirrored
packaging assertions, `pricetest` ✅, `offerstest` ✅, browse 57 ✅,
reingest ✅, hotspots ✅. Engine deployed + frontend pushed 2026-07-16.

## §34 · Journey Coherence V1: one interpretation, declared policy (2026-07-16)

**The problem (as the user framed it).** Super Search is becoming a Shopping
Intelligence platform, and its features — Search, Shopping Summary, Lowest
Price, Price History, Watch Price — are one shopping journey, not five
products. Yet they could disagree about the same product: a product visible
in Search vanished from the Summary for reasons no other feature shared; a
watch could alert on a product the Summary would refuse to recommend; a store
present in the Summary was missing from Price History. Root cause analysis
(this session) found the divergence was ARCHITECTURAL, not incidental: the
system has no product entity (identity is a judgment recomputed from text at
read time — correctly so, see below), and each feature had grown its own
hand-rolled gate stack at its own birth date: compare.js (rel≥30, exact-stage
single-word band, keeps family-less listings), priceHistory.js (stage band
≥4, DROPPED family-less identities below the best famRank), monitor.js
(rel≥50, NO stage gate, NO fresh-produce gate). Four stacks over identical
mirror primitives; nobody could tell which differences were policy and which
were drift.

**The decision.** The separation that matters is INTERPRETATION vs POLICY,
not feature vs feature. We explicitly REJECTED introducing a materialized
product entity / catalog: with per-flyer-extraction ids and drifting OCR
names, a stored entity is a cached guess needing lifecycle management
(split/merge/heal — the brand_slug re-stamp pain in miniature, §32), while
the existing derive-at-read model heals retroactively by construction. The
coherence fix is to evolve the derived model: share the interpretive
judgment, declare the policy differences.

**What was built (both matching mirrors, rule 2).**
- `JOURNEY_POLICY` — the declared per-feature policy table. Three tiers:
  `summary` (exact single-word stage band, dominant-family fallback for
  brand-only queries, neverEmpty), `alert` (same as summary except an emptied
  pool means SILENCE — an unattended alert prefers no answer over a wrong
  product), `history` (single-word stages 5+4 are ONE band — word position
  must never split a price series; NO family inference for brand-only
  queries — statistics don't guess; neverEmpty).
- `resolveJourneyPool(candidates, query, tier)` — the ONE gate ladder: stage
  band → family (known-different drops, family-less STAYS) → type →
  fresh-produce, with per-gate excluded COUNTS (honesty rule 6). Candidates
  carry `{ stage, family, type, text }` — the interpretation over the same
  text that admitted them.
- compare.js: the four inline gate blocks became one `resolveJourneyPool`
  call at the 'summary' tier. Behavior byte-identical (compare.test.mjs 73
  passed unchanged); the product-identity lock stays as declared
  Summary-only policy.
- monitor.js: evaluateGrocery now pools ALL passing candidates (online +
  flyer) and resolves at the 'alert' tier — the watch GAINED the stage gate
  and the fresh-produce gate it had accidentally never received (it predates
  the Search Roadmap §26). A ليمون watch can no longer alert on "كلوروكس
  ليمون" while true lemons exist; a bare فراولة watch is a FRESH-strawberry
  watch and stays silent over a frozen-only pool. Alert-only extras (floor
  50, size ±25%, flyer name-tier) are declared in monitor.js and only narrow.
- priceHistory.js: rankIdentity's famRank collapse replaced by the ladder at
  the 'history' tier. FIX: family-less identities are now KEPT in the
  statistics exactly as the Summary keeps family-less listings — dropping
  them was the "store visible in the Summary, missing from Price History"
  bug. The type gate now applies to history too. /offers ranking and the
  grid are display tiers (rank, never drop) — unchanged.

**The invariant (tested in both repos).** For the same candidates, the alert
tier's pool is a SUBSET of the summary tier's pool — a watch may only ever
act on something the Summary would recommend. Cross-feature agreement is now
a testable property, not a discipline.

**Deliberately NOT done (scoped follow-ups, HANDOFF §11):** harvesting
online price observations into history via the daily watch sweep (closes
"a Search lowest never becomes the historical lowest" — zero extra
subrequests); carrying the Summary's anchor identity into watches at
creation; surfacing OFFERS_FETCH_LIMIT truncation in the Summary.

**Verified:** frontend `match.test.mjs` 206 ✅ (20 new ladder tests incl.
the subset invariant), `compare.test.mjs` 73 ✅ unchanged, viewer 100 ✅;
engine `watchtest` ✅ (mirrored ladder block + 2 end-to-end watch gap tests:
stage gate picks the lemon at 6 over Clorox at 3, frozen-only فراولة pool →
no-data), `pricetest` ✅, `offerstest` ✅, browse 57 ✅, reingest ✅,
hotspots ✅, ops ✅. Engine deployed + frontend pushed 2026-07-16.

## §35 · Search Experience Refinement: the polish milestone (2026-07-16)

**Why.** With matching, ranking, Summary, Price History, Lowest Price, Watch
and Journey Coherence all mature, users stopped reporting matching problems
and started noticing EXPERIENCE problems: history that vanished when a query
got more specific, a Shopping Summary that read like a debugger, no images,
no cart action from search, a "Lowest price" view that switched to related
products at an arbitrary count. Nine refinement tasks, no architecture change.

**1 · Size-aware queries (the root-cause fix of the milestone).** "Water"
showed price history; "Arwa Water 1.5L" showed none — although the exact
product was tracked. Root cause: a query-named size is destroyed by
normalization ("1.5L" → tokens `1` + `5l`) and then required as literal
AND-words by every gate (offerRelevance, nameRelevance, the /offers +
/prices SQL prefilters, coversQuery, the Summary identity lock) — any size
spelling difference ("1.5 Ltr", "١٫٥ لتر") killed the match. Fix, in BOTH
matching mirrors: the size expression is read as a STRUCTURED filter, never
as lexical tokens — new `querySize(q)` (parseSize over the query) +
size-stripping `queryTokens(q)` (falls back to raw tokens for size-only
queries), and a SIZE CAP in `matchStage`: a result whose parsed size
CONTRADICTS the query's (same-unit >3% apart, or different unit family) can
never sit above stage 1; results with no parseable size are never demoted
(refuse to guess). The engine's `getQueryPricesDoc` additionally filters
sized identities that contradict the query size (unsized stay), so a size
query yields the PRECISE variant's history — or an honest empty doc, never a
different package's record. Bonus finding: water-brand transliterations were
missing entirely (Arabic flyer names could never match "arwa") — added
arwa/nova/berain to the synonym bridge, both mirrors.

**2 · Other Sizes.** Each tracked size's record now carries its date
("6 × 1.5L 26.99 SAR · Jul 9") in the Summary's history box, and the
fallback branch (no tracked size present in today's results) now SURFACES
the per-size records as Other Sizes instead of dropping them — history the
engine holds is never invisible again.

**3+4 · Shopping Summary simplification + density.** The card now speaks to
a shopper: kicker + product IMAGE beside ONE dense scannable line (price ·
unit price · store · size · flyer badge), name, trust notes. The five
verbose exclusion paragraphs are gone — replaced by one muted footer line
(offers · stores · flyers · price range · "N look-alikes set aside") whose
tooltip carries the per-gate breakdown (stage/family/type/fresh/identity ×
counts). Honesty preserved (nothing silently dropped), developer voice gone.

**5 · Product images.** compare.js listings now carry `image` (online
catalogue image / flyer D4D crop); the Summary hero shows a 72px thumb
(no placeholder when a listing has none — nothing fake).

**6 · Add to Cart.** The Summary header gains "🛒 Add to cart" beside Watch
price, and every online grid card gains a cart button below its watch bell.
Cart ids follow the sheet's scheme (flyer: `offer.id`; online:
`store:productId`), so repeated adds merge into quantities; the cart page's
label/color fallbacks cover online-only stores (Amazon/Noon/Ninja).

**7 · Unit-price trust ladder.** parseSize now records HOW a count was
derived (`src`: measure / count / count-weak): a per-piece price is shown
only for explicit packaging counts ("30 حبة", "12 rolls", bonus packs) —
bare "6's"/"12x"/"ct" suffixes still parse for size comparability but never
advertise a SAR/pc. And the grid now applies the comparison engine's own
median outlier guard (>6× off the unit family's pool median, ≥3 sized
entries) to CARD unit-price labels — a size-parse error can rank oddly but
can no longer display a false rate.

**8 · Lowest Price by match quality.** The `PRICE_SORT_WINDOW = 20`
presentation transform is gone. 'price' is now a first-class comparator
perspective: stage → family band → price ascending — strong matches stay
together and related products begin exactly where match quality drops,
never at an arbitrary index. The match badge no longer special-cases price
mode (bands group in every sort, so the badge never contradicts the order).

**9 · Most Discounted.** Browse's flagship perspective joins the search
grid as a third sort ("Most discounted"): stage → band → discount fraction
(honest: only a real strike-through counts, the Offer contract's gate) →
price. Persisted like the other modes (`lsa.app.rank`).

**Verified.** Frontend match.test 237 ✅ (+24: query-size stripping, size
cap, trust ladder), compare.test 80 ✅ (+7: images, fallback Other Sizes,
size-spelling competition), viewer 100 ✅; engine watchtest ✅ (mirrored
size-query block), pricetest ✅, offerstest ✅, browse 57 ✅, reingest ✅,
hotspots ✅. Browser-verified on localhost: dense Summary w/ image + footer
meta + tooltip, cart flow end-to-end (summary flyer pick + online card →
badge 2 → cart page groups Noon/Carrefour), three sorts re-rank correctly
(price ascending in top band; discount 40%→27% descending). ⚠️ Engine
deploy was permission-blocked in the build session — `npx wrangler deploy`
from `brochure-engine/` is required before size queries fix /prices +
/offers in production (frontend is engine-compatible either way).

**Production polish addendum (same day).** Three user notes after first use:
(1) the non-headline "Same product · N stores" row was a truncated teaser —
now a DISCLOSURE: tap expands every store with its price, cheapest tagged,
each row linking to that store's product page; (2) Add to Cart was
online-only — flyer cards now carry the same cart button (same `offer.id`
as the viewer sheet, so adds merge; the card root became a
`div[role=button]` because buttons cannot nest); (3) the third sort option
overflowed narrow screens — `.market-head` wraps and ≤560px the sort
toggle becomes a full-width three-segment row (verified at 375×812: no
horizontal overflow, flyer-cart adds without opening the viewer, card tap
still opens it, disclosure expands 4 linked store rows).

## §36 · Search Intelligence: the Featured perspective (2026-07-16)

**Why.** The three grid perspectives were all mechanical sorts (price / unit
value / discount depth). The milestone directive: keep exactly three modes,
make one of them INTELLIGENT — replace "Most discounted" with **Featured**,
ranking what a shopper naturally expects to see first — while preserving
everything that already works (Best Value untouched; Browse untouched; brand
precision untouched; the matching engine never replaced, only built upon).

**1 · Featured (new `src/featured.js`, frontend-only).** A lightweight
intelligence layer ABOVE the engine: the stage → family-band backbone still
decides quality groups (an intelligent pick can never outrank a better
match), and a bounded `featuredScore` orders WITHIN a group from four signal
sources: **(a) curated positive signals** — a category-aware bilingual KB
(organic/local/imported/fresh/premium/origin words, explicit fat content on
dairy, sugar-free on beverages, named varieties, well-known produce brands:
Sharbatly/Del Monte/Driscoll's/Chiquita/Dole) where each signal carries
per-category weights and contributes nothing in categories it's meaningless
for (curated boost capped at 2); **(b) expected market behaviour** — the
median price of the PRIMARY matches defines what the product typically
costs, and prices outside 0.5×–2× take a soft log-scaled penalty (capped
2.5) — a ranking nudge, never a filter; **(c) a small honest deal signal**
(advertised discount fraction, capped +0.6); **(d) learning** — every real
card engagement (open / add-to-cart / watch) increments the query's
family-keyed signal+brand counts in localStorage (`lsa.featured.learn.v1`,
counts/ids/keys all capped, saturating boost ≤1.5), so "strawberry → local"
strengthens gradually across BOTH languages (family-keyed) and arbitrary
brands learn through the explicit brand field (`b:<brand>` dynamic ids).
Learning is ranking-only and never touches canonical product data. Not
mirrored on purpose: Featured is a grid perspective, not matching.

**2 · Lowest price is price-first.** The §35 order (stage → band → price)
still let word position beat price: a brand-led "المراعي حليب" (stage 4) sat
under every milk-led name (stage 5) however cheap, and flyer OCR names led
by banner debris ("wow july موز اكوادور كيلو") could never reach the top.
Now the price perspective compares stages at the **'primary' band**
granularity (`stageBand(stage, multi, 'primary')` — the same collapse the
JOURNEY history tier already declares for "word position never splits a
series"): 5+4 are one band single-word, all full-coverage stages one band
multi-word; family bands and the fresh-produce demotions hold unchanged, so
a look-alike family still can't headline on price. Featured and Best value
keep exact stages.

**3 · Live-verified, with three lexicon catches.** Verified against the real
grid ("موز", 74 offers): Featured led with Chiquita-named + Chiquita-branded
discounted bananas, then origin-signal bananas by price, generic after,
look-alikes last; price-first led 4.75/4.95/5.75/5.95 including the
banner-led flyer names the old order buried. Live data exposed and fixed:
(a) تشيكيتا — the actual Chiquita transliteration — missing from the KB;
(b) محلى (sweetened) normalizes to محلي (local) via the ى→ي fold — the raw
alif-maqsura spelling is now dropped pre-normalization so a sweetened
product can never earn 'local' (conservative failure: a local product
written with ى just goes unboosted); (c) two produce-shaped accessories
ranking as produce — banana hair clips ("مشابك شعر موز") and a banana
keychain ("سلسلة مفاتيح … موز") — fixed in the FAMILY lexicons (mirror
change, both repos + both test suites: مشبك/مشابك → care, مفاتيح/keychain/
keyring/ميداليه → toy).

**Migration & UI.** The persisted rank pref maps 'discount' → 'featured'
(a remembered Most-discounted choice lands on the tab that replaced it);
sort labels/subnotes updated EN+AR ("Featured"/"المختارة"). Tests:
`src/featured.test.mjs` (48 assertions, hermetic storage) + one new family
assertion per mirror suite; all suites green (frontend 239/80/48, engine
watchtest/offerstest/pricetest).

**Post-ship regression fix (same day): the "ماء أروى 1.5 food steamer".**
A multi-function food steamer ranked as a nearby match for "ماء أروى 1.5".
Root cause was TWO gate holes, not Featured (which only reordered what the
gates admitted): (a) appliances/vessels had NO family — "غلاية ماء",
"ابريق ماء", "قربة ماء ساخن" and the steamer's "خزان ماء" all classified as
family WATER (the purpose word was the only lexicon hit), placing hardware
in the query family's TOP band; (b) the steamer reached stage 3 because
token coverage was accidental — brand ارويك prefix-matches اروي, ماء is its
purpose word, and the bare "1.5" (unparseable as a size, no unit) shreds
into mandatory tokens 1+5 that match its capacity — and the multi-word
stage path had no known-different-family demotion, while the single-word
path has had one all along ("عصير ليمون" → stage 1). Fixes, in BOTH
mirrors: a new **houseware** DERIVED family (steamer/blender/jug/غلايه/
قلايه/ابريق/قربه/جهاز/ماكينه/قدر/مقلاه/… — curated to words that never
name a consumable; deliberately excluded: زجاجه/bottle — genuine bottled
water is sold as "زجاجة مياه من اروى" — kettle (Kettle Chips), فلتر/filter
(قهوة فلتر), mixer, microwave, ترمس (lupin)), and the **multi-word
known-different-family cap** in rawMatchStage — full token coverage over a
KNOWN different family caps at stage 1, exactly like the single-word rule;
unknown families are never demoted. Live-verified: the steamer fell stage
3 → 1 + bottom band and out of the Featured median pool; all three
perspectives lead with genuine Arwa 1.5L; jugs/kettles/hot-water bags all
classify houseware while every real water (incl. "زجاجة مياه من اروى")
keeps its family. Tests: 4 new frontend assertions + 4 engine (steamer cap,
genuine-water non-demotion, زجاجة/Kettle-Chips false-positive locks).

*Same-day follow-ups from production /offers*: the houseware lexicon gained
مضخه/مضخات (rechargeable water pumps in flyer data) and ترمس — reversing the
addendum's initial exclusion: water-thermos offers were live pollution, and
the lupin-beans homograph is self-neutralizing (a lupin query containing
ترمس classifies to the SAME family as the lupin products, and same-family
never gates; tested in both mirrors).

**Lowest price LOCKED (same day, explicit user directive).** "Lowest price
should always prioritize lowest price that match the basic ranking — milk
1 riyal should come before milk 3 riyals no matter how identical the
3-riyal milk is to the search criteria. Fix it and never change it again
unless I say explicitly otherwise." The perspective is now exactly TWO
tiers (`isPrimaryPriceTier`, featured.js): genuine matches — 'primary'
stage-band top AND, under a family query, family band ≥2 (confirmed /
processed-variant / strong family-less; known-different-family and
typed/flavour look-alikes stay tail) — ordered by PRICE ALONE, then the
related tail (which keeps the quality backbone so look-alikes still sit
last). Live-verified on "حليب": 229 genuine matches in one strictly
price-ascending run (1.25 → …), brand-led and milk-led names interleaved
purely by price. Locked tests in featured.test.mjs; rule 9 records the
directive. Future sessions: do NOT reorder this perspective as part of any
search improvement.

## §37 · Local Profile: the app remembers this browser (2026-07-17)

**The milestone:** every browser gets one silent local profile so the app
always remembers the same user on return. Not an account, not auth, not
cloud — a stable local identity that all user-specific data belongs to.

**Implementation (deliberately tiny):** new `src/profile.js` +
one boot line in `app.js` (`initProfile()`).
- `lsa.profile.v1` in localStorage (the app's existing persistence layer,
  same key family as everything else): `{ v, id, createdAt, lastSeenAt }`.
  Created automatically on first open (`crypto.randomUUID`, fallback for
  old WebViews); reloaded and visit-stamped on every return. Never shown,
  no UI.
- **Adoption, not migration:** one browser = one profile, so the profile
  simply owns every user `lsa.*` key already there — cart (`lsa.cart.v1`),
  Featured learning (`lsa.featured.learn.v1`), language (`lsa.lang`),
  store scope / rank / recents (`lsa.app.*`), strategy winners. No key
  renames, no data movement, zero behaviour change for existing users.
  Price watches persist in the engine and re-appear on their own; viewer
  position stays sessionStorage per-tab by design (paper-flyer UX, not
  profile data).
- **Future personalization** goes through `profileGet/profileSet` —
  one JSON value per name under `lsa.profile.data.*` — instead of new
  ad-hoc keys.
- Degrades like `createMemory`: storage blocked (Safari private mode) →
  session-only in-memory profile, corrupt record → healed with a fresh
  one; the app never breaks over storage.

**Verified:** `node src/profile.test.mjs` (15 hermetic tests: creation,
same-id-on-return, corrupt-record healing, blocked-storage degradation,
data-slot round-trips) + live in the browser: first load created the
profile beside the untouched existing `lsa.*` keys; reload returned the
SAME id with an updated `lastSeenAt`; console clean.

**Part 2 — profile-scoped Price Watches (same day):** the isolation audit
found the one leak: the engine's `/watches` API was global — a brand-new
browser (fresh profile) immediately saw all 19 existing watches and could
delete them. Fixed as an API evolution on the profile id:
- **Engine:** `watches.profile_id` column (`migrate-2026-07-profiles.sql` +
  `ix_watches_profile`); `buildWatch` requires a validated `profileId`
  (8–64 chars); GET/DELETE `/watches`, GET `/alerts`, POST `/alerts/seen`
  all require `?profile=` and answer ONLY that profile's rows (alerts scope
  through their watch — join, no denormalized column); DELETE is
  ownership-guarded (cross-profile delete = 404 no-op). The cap became
  per-profile (`MAX_WATCHES` 24) with a NEW global backstop
  (`MAX_WATCHES_TOTAL` 90) protecting the daily cron fan-out
  (1 + ⌈90/3⌉ = 31 ≤ 32 invocations). The cron's check path stays unscoped
  (checks every profile's watches). Legacy pre-profile rows: the FIRST
  profile to call GET /watches adopts them (`adoptOrphans`, idempotent
  one-time) — deploy note: open the app on the main browser first.
- **Frontend:** brochure.js's five watch/alert clients all carry
  `getProfile().id` (query param / POST body). Graceful mismatch window
  verified: the new client against the OLD deployed engine still works
  (unknown param ignored) until the engine deploy lands.
- **Verified:** new `brochure-engine/src/watches.test.mjs` — 32 tests
  end-to-end through `handleRequest` over the in-memory store twin
  (isolation matrix, cross-profile delete 404, per-profile caps, global
  backstop 409, alerts/badge/seen scoping, legacy adoption one-time);
  `node dev.mjs watchtest` green after updating its selftest to the new
  contract; all other engine suites (reingest, hotspots, console, status,
  browse) green.
- **Deployed + production-verified 2026-07-17** (migration then deploy):
  GET /watches without profile → 400; a throwaway profile created a watch,
  listed it (adopting the 19 legacy watches — count 20), a second profile
  saw 0, its cross-delete answered 404, the owner's delete 200. The
  adoption was then RESET via D1 (`profile_id = NULL`, 19 rows verified)
  so the user's main browser claims the legacy watches on its first real
  visit — the one remaining step (HANDOFF §11 TODO -1).

## §38 · Fresh Food heals: the produce-vanishing SQL bug + the processed-frozen leak (2026-07-17)

**The complaint:** open Browse → Fresh Food and you meet frozen nuggets,
hotdogs and breaded burgers — not a single fruit or vegetable, though the
tiles promised 104 + 56. Two independent engine bugs, one visible symptom.

**Root cause 1 — SQL three-valued logic ate all the produce.** The fresh-
aisle prefilter appended `AND NOT (o.name LIKE '%frozen%' OR o.name_ar
LIKE …)`. With a NULL name column that expression is NULL, `NOT NULL` is
NULL, and SQLite drops the row silently. Every produce row has a NULL name
side (flyer tiles OCR one language), so listings showed 0 fruits, 0
vegetables, 3/48 fish, 9/116 meat — while the JS tile fold (`${name||''}`)
counted them all. The tiles and listings were built to "classify
identically"; NULL was the one input where the twins disagreed.

**Root cause 2 — frozen food that never says frozen.** D4D files nuggets,
franks, strips, breaded burgers and popcorn chicken under its FRESH
categories, and the §32 refinement only matched literal مجمد/frozen — which
industrial packs never print. 242 of 486 fresh-chicken rows were frozen
products wearing a fresh badge; they were also exactly the name-rich rows
that SURVIVED bug 1. The department was, by construction, a frozen-food
shelf labeled الطازج.

**The fix (engine-only, frontend untouched):**
- `mapping.js` now defines the mark as TERM LISTS — `FROZEN_MARK_TERMS` +
  `PROCESSED_MARK_TERMS` (ناجت، نقانق، برجر، ستربس، بوب كورن، بقسماط،
  تمبورا، زينج، بروست، فرايز، كرات لحم، سيخ كباب…) gated by
  `FRESH_GUARD_TERMS` (طازج/بوتشر — a butcher's fresh patties stay fresh;
  the guard never overrides a literal مجمد). Ambiguous butcher terms stayed
  OUT by discipline: فيليه، تندر، شرايح، مسحب، اسكالوب (production FP:
  fresh beef stroganoff per kilo), bare كباب (fresh كفته kebab is real).
- `browseStore.js` GENERATES the SQL twin from those same exported lists
  over `(ifnull(o.name,'') || ' ' || ifnull(o.name_ar,''))` — NULL-safe and
  drift-proof by construction: one source of truth, two renderings.

**Verified before deploy (the user's condition):** 65 browse tests incl.
new NULL/processed/guard/e2e cases; a 1,136-row production simulation (all
11 fresh+frozen categories via read-only D1): 188 movers, every one an
industrial frozen brand (Sadia/Seara/Americana/Al Kabeer/Doux/Sunbulah/
Herfy…), 0 produce movers, deli/meat/fish and every frozen aisle
byte-identical; and the generated SQL ran against production D1 classified
all 1,136 rows EXACTLY as the JS did. Two false positives found by eyeball
in the first term draft (اسكالوب stroganoff, بوتشر burger) were fixed by
narrowing terms/widening the guard — that eyeball pass is the step that
earned the deploy.

**Production after deploy:** fruits aisle 0 → 91 cards, vegetables 0 → 47;
chicken-poultry tile 432 → 244, frozen-poultry 86 → 274; dept=fresh's first
page is lemons, mandarins, gourds, garlic — every other department's tile
count unchanged to the digit. (`/browse` is edge-cached 1h, so tiles lag
listings by up to an hour after any such deploy.)

## §39 · Vision + Product Registry: identity by assignment (2026-07-18)

**The arc.** Three sessions, one through-line: flyer OCR names are too weak
to carry product identity. (1) **Vision enrichment** shipped + deployed
(v72ab539b): each offer's own flyer crop read by Mistral vision into the
`offer_enrichments` side-car; gate on `corroboration()` ONLY — model
self-confidence measured useless (0.98 on a hallucination); user adjudication
on 20 cases: vision right 20/20, OCR 4/20. (2) **IDENTITY-V2 falsified
itself honestly:** the stability experiment measured 60.5% cross-week
agreement for ANY exact hash over free text (determinism ceiling 92.8% —
model variance at temp 0; flyers reprint different facts weekly). NEVER
re-attempt exact-hash identity from free text. The decomposition showed
tolerant containment ≥0.6 recovers 86.9–99.0% at 0.00% measured false
matches — wobble must be absorbed at MATCH time. (3) **REGISTRY-DESIGN:**
identity by ASSIGNMENT — an opaque `pr_` row minted once; sightings match
INTO it with tolerance. P1 (prefer false splits over false merges) biases
every threshold.

**Implementation (phases 1–7, one milestone, all offline suites green;
engine repo, NOT yet deployed — HANDOFF §11 TODO 0 is the runbook):**

- **Phases 1–4** (data model + resolver + learning + pipeline flag): tables
  `products`/`product_tokens`/`product_sightings`; source-agnostic resolver
  (blocking on distinctive tokens, containment workhorse, size veto, brand
  penalty-never-veto, sticky incumbency); attach/review/create bands —
  review attaches but NEVER teaches; §3.1 verdicts stamped on every
  enrichment row, never silent. `SEARCH_PIPELINE` var + `?pipeline=` flips
  `/offers` between byte-identical OCR and Vision+Registry substrates —
  the user's chosen validation method (personal comparative evaluation,
  supersedes shadow-first).
- **Phase 5 — lifecycle (`registry/lifecycle.js`):** §5.1 dormancy sweep
  (6 weeks unseen → dormant, index kept so seasonal returns REACTIVATE
  instead of duplicating); §5.4 conservative auto-merge — the loser's
  profile replays through the REAL scoreCandidate against the survivor, bar
  strictly above tAttach (0.85), brand conflict vetoes (live matching only
  penalizes), plus a requirement no live match has (shared store or same
  size read on both); tombstones single-hop, sightings never rewritten
  (reversible), merges logged as ops-audit rows; dangling-sighting healing
  closes the apply-crash containment loop (delete + verdict un-stamp →
  next drain re-resolves). Weekly Monday duty on the daily cron (D1-only,
  zero new scheduling) + guarded `POST /registry/maintain`.
- **Phase 6 — consumers:** **Price History V2** (`registry/history.js`):
  points = SIGHTINGS — market-wide by construction, no second bookkeeping
  path; same doc shape as V1 behind `/prices|/lowest?pipeline=vision`;
  merged losers fold into survivors at read time; §4.3 confidence
  (sightings/stores/weeks) on every variant. **Product watches:** kind
  `registry` binds a stable `pr_` id — sighting-precision alerting, D1-only
  checks, no name matching to get wrong unattended. **Review surface**
  (`GET/POST /registry/review`, guarded): the human side of the §5.4
  asymmetry — clear_flag / reassign (band review: a human fix must not
  poison a profile either) / split (re-mint from the sighting's own
  enrichment).
- **Phase 7 — calibration (`calibrate-registry.mjs` + `registry/calibrate.js`):**
  read-only corpus export → boundary-stratified pair sampling (through the
  production scorer, deterministic seed) → self-contained labeling page →
  REPLAY through the real drain in ingest order → §8 ship gate: attach
  ≥95%, false-attach ≤0.5%; sweep ranks threshold grids. The labeled corpus
  is the permanent regression harness for every resolver/model change. The
  test suite already demonstrates the harness EARNING ITS KEEP: at the
  priors, a brand-conflicting 0.67-containment pair binds in the review
  band — surfaced as a false attach, fixed by a swept tReview.
- **Also closed:** the deferred IDENTITY-V2 §3 gate 2b — bare او/or
  OR-deal tiles (true two-product choices) defer with verdict `or_deal`;
  detection reads VISION names only (the OCR pattern measured 20.7% noise)
  and demands ≥2 substantial sides; the recorded verdict makes the
  before-lock re-measurement a `/registry/stats` read once the catalog is
  enriched.

**Deliberately NOT in this milestone:** frontend adoption (product-watch UI,
Browse-on-registry badges) waits for the user's A/B verdict — building
consumers on a substrate that might lose the evaluation would be waste; the
engine carries everything either verdict needs. Locked lowest-price ordering
untouched throughout (ranking logic byte-identical in both modes).

**Verification:** 13 offline suites green (6 registry suites incl. new
lifecycle/history/calibrate + watches/enrich/ops/hotspots/reingest) plus
dev.mjs pricetest/offerstest/watchtest; the only failure anywhere is the
pre-existing live-Othaim fixture rot (chip filed 2026-07-18). Shared
in-memory registry twin extracted to `registry/memstore.js` — one twin,
same semantics, consumed by tests AND the calibration replay.

**Addendum (2026-07-19) — steady-state autonomy, and a principle made
explicit.** Pre-deploy review caught a zero-manual-intervention violation:
the enrich drain rode the daily watch fire at 4×15 = 60 offers/day — sized
for the old debris-only scope, hopeless against the full-catalog scope's
Tuesday burst (the whole catalog re-keys weekly; D4D ids are never stable),
which would have made the weekly `backfill-enrich.mjs` run a standing human
duty. Two candidate fixes; the user rejected the reuse-gate one and
ARCHITECTURALLY LOCKED the alternative: **Vision is an ingestion step and
authoritative for every new offer — nothing may gate, cache, or reuse in
front of it.** The shipped fix is throughput, not avoidance: the drain moved
to its own `10,30,50 * * * *` schedule (each fire its own Free-plan budget;
~4.3k offers/day ceiling; empty fire = one D1 count; minutes chosen clear of
05:45/06:00 for the registry's single-writer discipline), and the daily fire
kept watches + Monday maintenance. `backfill-enrich.mjs` is thereby demoted
to one-time seeding (it alone reaches expired offers for history depth) and
disaster recovery — never weekly ops.
One developer convenience rides along (user request, explicitly NOT part of
normal operations): an Ops Console **Vision Drain** button
(`POST /__ops/api/enrich`) that fires the identical cron drain on demand —
same `runEnrichDrain` + `/enrich` children, `ops`-origin audit rows — for
development, testing, and exceptional catch-up.

**Deployed 2026-07-19 (version fbe294e6).** The two `offer_enrichments`
column ALTERs + the registry-tables migration ran against production D1;
`wrangler deploy` registered all three crons (incl. the new `10,30,50`
enrich drain). Verified live: `/registry/stats` serves, and `/offers`,
`/prices`, `/lowest` honor `?pipeline=vision`. A standing backlog of 2000
already-stored enrichments resolves into the registry AUTONOMOUSLY through
the enrich cron's D1-only resolution post-step — no manual `/resolve`.
One follow-up surfaced at deploy: `.ingest.secret` doesn't match the
deployed `INGEST_SECRET` (external guarded calls 403), which does not affect
the crons (self-consistent internal secret) or the local backfill (writes
via wrangler d1) — noted in §11 TODO 0.

Alongside the deploy, **Mistral key failover** shipped (user request):
`src/offers/mistralKeys.js` is one shared cold-standby primitive
(`createKeyChain` + `classifyMistralError` + `withFailover`) that every
vision caller composes — the Worker drain (cron + Ops "Vision Drain" button,
`MISTRAL_API_KEY`→`MISTRAL_API_KEY_BACKUP`) and the local backfill
(`.mistral.key`→`.mistral.key.backup` via `local-secrets.mjs`). Policy: the
standby serves ONLY when the primary is unusable — auth failure retires it at
once; a lone 429 is waited out on the same key and only a PERSISTENT 429
promotes the standby (never parallel quota); 5xx/crop errors never retire a
key; every switch logs. Single-key config is byte-identical to prior
behavior. 9 new offline checks (`src/offers/mistralKeys.test.mjs`); full
suite green.

## §40 · Vision Milestone 2: English-first, background drain, resilient limits (2026-07-19)

Three targeted upgrades to the stable Vision pipeline, **no architecture change**.

**1 · English-first extraction (prompt only).** Per user directive Vision stays a
LITERAL EXTRACTION engine — the Registry keeps all normalization/identity/matching.
The `PROMPT` in `src/offers/enrich.js` was rewritten to a strict contract: English is
the canonical identity, copied VERBATIM (no rewrite/normalize/translate/reorder/
expand/spell-fix/infer); Arabic is an INDEPENDENT literal extraction that never
modifies English and is never translated to fill a gap; product-boundary isolation
(never borrow words from adjacent tiles). The JSON output schema is unchanged
(`name_en, name_ar, brand, size, confidence`), so nothing downstream moved — the
registry was already EN-canonical (`read.js` name preference), so it was left
untouched by design.

**2 · Background Manual Vision (`§2`).** A new Ops Center "Run Vision (background)"
control drains the queue to EMPTY server-side and survives the browser closing.
Mechanism: a durable `vision_jobs` D1 row (`storage/visionJobStore.js`,
`migrate-2026-07-vision-jobs.sql`) + a self-continuing chain — `POST /enrich/step`
runs one batch then, while work remains and the operator hasn't stopped it,
dispatches the NEXT hop via SELF inside `execCtx.waitUntil` (fresh subrequest budget
per hop; `fetch(request, env, execCtx)` gained the third arg, threaded as
`ctx.execCtx`). Terminal states: `done` (queue empty / 500-hop cap), `stopped`
(operator), `error` (a zero-progress batch = provider wall). Routes `vision/start`
(confirm-gated), `vision/stop`, `vision/job` (polled for live progress); the cron
drain is unchanged and autonomous.

**3 · "~15 batches" investigated + relaxed (`§3`).** No hard cap existed — every
drain path aborted the whole run on the FIRST error, so a single Mistral free-tier
429 (one Worker key, `maxRateRetries` was 1) stopped everything after ~225 calls.
Fixes, all Free-plan-safe: the drain now CONTINUES past an isolated per-offer error
(bad crop/parse) and only stops on a real wall (auth/rate/transient); `maxRateRetries`
1→3 and `withFailover` honors the provider `Retry-After`; the 429 rate-limit headers
(unpublished, account-specific) are captured (`readRateLimit`) into `report.providerLimit`,
the `vision_jobs` row, and the audit, and surfaced in the Ops Center (limit / remaining /
reset / auto-resume time, plus a pointer to Mistral Admin Console → Limits). Cron
`maxBatches` 4→6 (~90 offers/fire). New/updated offline checks in
`src/enrich.test.mjs` (resilient skip, 429 capture) and `src/ops/console.test.mjs`
(job start→step→done, stop, non-running no-op); full suite green; Ops UI smoke-tested
in the local console. Deploy: apply `migrate-2026-07-vision-jobs.sql`, `wrangler deploy`.

**Follow-up (same day) — ACTIVE key failover + DEPLOY.** Per user request the
failover policy in `mistralKeys.js` changed from cold-standby ("wait out a 429 on
the same key; only a persistent 429 promotes the standby") to ACTIVE failover: a
429 now PARKS the key for its Retry-After window and the backup is tried
IMMEDIATELY, before any wait; the runner sleeps only when EVERY key is
dead/parked, then resumes at the soonest window; primary-preferred once a window
elapses; single-key config stays backward compatible. `createKeyChain` reworked to
per-key slots (`pick`/`markDead`/`markRateLimited`/`nextResumeAt`, injectable
clock); `mistralKeys.test.mjs` rewritten to the new contract (all green).
**Deployed** (version `3f0729ec`): `MISTRAL_API_KEY_BACKUP` secret set from
`.mistral.key.backup`, `vision_jobs` migration applied, Worker deployed; health +
both-secrets + tables verified; a live `/enrich` enriched an offer (18:38:40),
confirming the new chain serves the primary. NOTE (pre-existing, NOT from this
change): the `/enrich` REQUEST hits the free-plan "Worker exceeded CPU time limit"
(1101) on the resolution-heavy path — visible in `cron:enrich` rows from before the
deploy — so the live `failedOver`/`providerLimit` JSON can't be read from an
`/enrich` response; the 429→backup switch itself is proven by the deterministic
tests. Enrichment coverage is 10,092/10,115 regardless.

**Follow-up (2026-07-20) — the `/enrich` 1101 was the RESOLUTION post-step, not
Vision.** Investigation (audit trail + standalone `/resolve` binary search)
found: the enrich handler runs `drainEnrichment(15)` + `drainResolution(200)`;
resolution issues ~6 fresh D1 queries PER offer (no cross-offer caching), so a
200-offer pass needs ~1200 subrequests. Measured per-invocation ceiling ≈ **150
offers / 1000 subrequests** (standalone `/resolve`: 150 completes, 160 dies) —
so the account is on the **paid 1000-subrequest plan, NOT Free/50** (correcting
the repo's long-standing assumption). Because 200 > 150, the post-step always
died before its final `setVerdicts`, committing NOTHING durable; the audit shows
this began as a **threshold failure at 2026-07-19 13:53** (not a regression — no
deploy/re-ingest then; a concurrent manual Run-Drain + cron load spike crossed
the ceiling, and the die-before-`setVerdicts` mode is non-recovering, so a
transient overload became a permanent 4,272-row stuck backlog). Fix (deployed,
version `5b03a1b6`): `/enrich` + `/enrich/step` post-step limit **200→100**
(< ceiling ⇒ completes every call ⇒ recovering), plus `resolver.js` memoizes the
batch-invariant `productCount` once per drain and reuses the resolver-fetched
product on attach (was a 2nd `getProducts`) — ~1 fewer subrequest/offer. A
`?reslimit` override is the measurement knob. Verified live: `/enrich?limit=15`
now returns 200 with `resolved.scanned:100`, backlog drops ~85/call, and
`action='enrich' ok=1` rows resumed. 3 new memoization checks in
`registry/pipeline.test.mjs`; full suite green.

**Follow-up (2026-07-20) — Background Manual Vision rebuilt as a continuous
cron-driven drain.** The Milestone-2 self-continuing `/enrich/step` chain was
found unsound: each hop is ~30s (15 Mistral calls), but a fetch-invocation's
post-response `waitUntil` budget can't keep a 30s child alive, so every hop→hop
handoff was cancelled — the job sat at 0 hops (only a client-awaited hop
completed). The cron path works precisely because its coordinator runs children
inside one `scheduled()` invocation's generous (~15-min) `waitUntil`. Rebuilt:
`vision/start` now just ARMS a `running` job; a new **1-minute `visionDrain`
cron** (`* * * * *`) drains it to empty, paced by Mistral, updating the job each
fire. **Single-writer** is guaranteed by a D1 lease (`vision_jobs.lease_until`,
atomic CAS `tryLease`): no two fires overlap, and the steady `10,30,50` drain +
Monday maintenance both YIELD to a running job. Throughput knob
`VISION_DRAIN_BATCHES=4` (60 offers/fire; children self-throttle on 429s) sized
to the ~67/min the operator demonstrated manually (~8k in 2h); lease 5 min
(> worst-case fire). The `/enrich/step` route, `kickVisionStep`, and the
`execCtx` plumbing were removed. New `storage/visionJobStore.test.mjs` guards the
lease CAS; `ops/console.test.mjs` updated (start arms, no chain); migration
`migrate-2026-07-vision-lease.sql`; full suite green (16). Deployed.

## §41 · Vision-canonical identity: one gate, every feature (2026-07-21)

The user's directive ended the A/B evaluation: **Vision is the canonical
product-understanding pipeline; OCR is only an extraction fallback**, and every
user-facing feature must consume the SAME vision-derived identity through one
definition of "servable". Implemented by deleting the parallel-path machinery,
not by adding a layer.

**One gate, two twins, defined once.** `offers/enrich.js servable()` (JS) and
`storage/enrichStore.js SERVABLE_SQL` + `CANON_NAME_SQL`/`CANON_NAME_AR_SQL`/
`CANON_HAYSTACK_SQL`/`ENRICH_JOIN`/`ENRICH_ROW_COLS` (SQL), both derived from
`CORROBORATION_FLOOR`. New `applyEnrichment(offer, row)` (offers/enrich.js) is
the ONLY display overlay: reads the row's aliased `e_*` columns, overlays
vision names when servable (`enriched: true`), returns the match haystack.

**Per feature.** Search: `offerStore.search()` lost its `pipeline` argument —
one query LEFT JOINs enrichments, prefilters/ranks over the canonical haystack,
and returns `e_*` columns, so engine.js `/offers` dropped its `getForIds`
second fetch (one fewer D1 round-trip), always applies `applyEnrichment`, and
always annotates registry `productId`/`matchBand`. Watches: `monitor.js
evaluateGrocery` now runs relevance over `applyEnrichment`'s haystack — a
debris offer OCR can't name alerts through its vision read (new test proves a
vision-only match alerts with the vision name). Browse: `browseStore.js`
CARD_COLS, FROZEN_MARK_SQL and both facet counts select/classify over the
canonical name expressions (side-car discipline intact: offers rows never
mutated; `brand_slug` rails unchanged — follow-up §11 TODO (8)). Price
History: `/prices` + `/lowest` are registry-first; the V1 OCR-identity doc
serves only when the registry doc is empty (temporary depth bridge, marked
`TODO: remove V1 fallback`).

**Removed** (one source of truth, no compat layers): `SEARCH_PIPELINE` var
(wrangler.toml + index.js), `?pipeline=` on all three routes, `?compare=1`,
`/compare` + `/__compare` + `registry/compare.js`, `/registry/stats
.pipelineDefault`, frontend `devCompare.js` + `visionCompareEnabled` wiring +
`.dev-compare` CSS.

**Local dev finally has the substrate**: `createMemoryEnrichStore` (full D1
interface twin incl. verdict bookkeeping) + `createMemoryOfferStore({
enrichStore })` whose `search()` decorates rows with `e_*` and matches through
`applyEnrichment` — dev.mjs wires both, so the canonical path runs end-to-end
offline (verified: a `garbled zz` OCR row is retrieved and named via its
vision read).

Tests rewritten for the new world (`pipeline.test.mjs`, `history.test.mjs`,
`enrich.test.mjs` + new `applyEnrichment` unit block, `watches.test.mjs` +2);
full engine suite (16 files) + frontend suite green. Payloads stay
backward-compatible (vision shape was a superset; frontend reads only
`offers`/`lowest`/`variants`/…).

## §42 · Resolver brand-conflict veto + size-band demotion (2026-07-21)

Production Registry showed cross-brand sighting pollution: pr_b01c5a6e2f8f
(founded by an Al Safi "12x1Lt" UHT offer) carried review-band sightings for
NADEC (and other) offers — generic-token containment (milk/uht/full/fat = 4/5)
scored 0.674 while the brand conflict was only a −0.1 weight nudge, landing in
the review band, which still binds a sighting consumers see (/offers canonical
siblings). Pack mixing (4×1L vs 12×1L) came from dual-size strings
("12 * 1LTR / 4 * 1LTR") that parseSize silently resolved to one size.

Resolver tightened (brochure-engine, deployed 603f41c6):
- **P2 revised — brand conflict is a veto.** `scoreCandidate` vetoes when both
  sides read a brand and they truly conflict; missing brand stays neutral (the
  −4.4-pt requirement trap is untouched). `brandRelation` now compares
  brand-repaired, space-stripped canonical forms ("al safi" ≡ "alsafi",
  المراعي ≡ almarai) so misread/spacing variants don't fragment.
- **Size-unknown demotion.** An attach-score match where exactly one side
  carries a size lands in the review band (attaches, never teaches);
  both-nosize still auto-attaches.
- **Dual-size alternation → nosize.** `readSize` treats "12 x 1L / 4 x 1L" as
  ambiguous, like ranges.

Tests: resolver.test.mjs + calibrate.test.mjs updated (the Afia-onto-Halah
demo pair now splits at the priors; the reckless-threshold trap re-based on a
same-brand pair); all 7 registry suites green.

Data repair PREPARED but not yet run (classifier blocked the production
DELETE): 1481 cross-brand sightings (1443 review, 38 auto) identified with the
resolver's own brandRelation; repair SQL (delete sighting + NULL mint_verdict
so the drain re-resolves) at %TMP%\..\scratch_repair.sql — run
`npx wrangler d1 execute brochure-engine --remote --yes --file <file>` from
brochure-engine/. Until it runs, /offers?q=nadec uht milk still shows the
polluted bindings (frontend brandSlug guards from earlier today mask display).

§42 addendum (same day): the data repair RAN (user-authorized; 1481 sightings
deleted + mint_verdict re-queued; pr_b01c5a6e2f8f now 9 Al Safi-only
sightings, /offers?q=nadec uht milk shows zero Al Safi rows). Found + fixed a
second gap while verifying: the 10,30,50 steady-state cron returned early on
an empty VISION queue before its drainResolution post-step, so a resolution
backlog with no vision work (exactly the repair's state) never drained —
src/index.js now runs a D1-only resolution pass in that branch (deployed
51d79c46). Backlog drains ~100/fire; the old-week Nadec offers re-bind last
(newest-first feed).

## §43 · Extraction prompt frozen: Mistral Medium + the Verbatim Prompt (2026-07-25)

A 50-crop final validation of **Mistral Medium (Expanded JSON, no OCR, reasoning
off)** was run on an entirely new sample — 17 retailers, 50 distinct categories,
every image excluded from all prior benchmarks (exclusion built from the 1,613
images actually PROCESSED by earlier runs, deliberately NOT from the
`candidate-snapshot.json` pool files, which would have wrongly eliminated two
whole retailers). Artifacts:
`brochure-engine/benchmarks/mistral-medium-production-validation-50-2026-07-25/`.

The baseline prompt scored English name 24.0%, brand 93.9%, current price 92.0%,
previous price 75.5%, quantity 94.0%. The name figure was misleading: 24 of 38
misses were pure DECOMPOSITION — the model split the caption into
name + brand + package_size, so every printed token survived somewhere in its own
output and ~74% of captions were reconstructible by fusion.

Three prompt variants were then tested on frozen bytes with only the `name_en`
instruction changed:

- **Verbatim** ("copy the complete title… do not remove the brand… do not remove
  the size"): 6/10 then 9/10 on two disjoint failure subsets.
- **Brochure-title** ("extract only the title shown in the brochure, ignore
  package text"): 5/10 — a REGRESSION. It restores the brand reliably but reads
  "return only the title" as *title minus size*, cutting the size clause out of
  captions that contain it. The two directives fix different halves and neither
  is complete alone.

Full frozen-50 re-run under Verbatim (same bytes, model, temperature, schema,
scorer, truth): **English name 24.0% → 86.0%**, brand 93.9% → 95.9%, current
price 92.0% (unchanged), previous price 75.5% → 77.6%, quantity 94.0% → 96.0%.
31 crops gained on the name, **zero regressed**; exact McNemar p ≈ 9.3 × 10⁻¹⁰.
Exactly one crop-level reversal in the whole benchmark (crop 32 brand
`LuLu FRESH` → null). Cost $0.00186 → $0.00205/crop (+10%), latency 1.78 → 1.83 s.

**Decision (user, 2026-07-25): adopted and FROZEN as the production baseline** —
`mistral-medium-latest` + Verbatim Prompt (sha256 `e643b2a1…`) + Expanded JSON +
reasoning `none`. Manual review established that nearly all remaining scored
failures are not extraction failures but ENRICHMENT — brand placed ahead of the
title, extra on-pack information carried, an obvious brochure misprint corrected,
or simply more identity than the ground truth expected. For Super Search those
are acceptable or preferable, so the benchmark's exact-caption metric is a FLOOR.
The only genuine failure class is failing to detect the English title at all
(crop 37 `Balasham` → null). Prompt optimization is CLOSED; further prompt
experiments require an explicit request, and replacement requires a larger
production validation. Focus moves downstream: brand lexicon, phrase lexicon,
canonicalization, product identity, search quality.

Three constraints survive the prompt change because they are model properties,
not prompt properties:
- **Current-price role inversion, 2/50 (4%)** — the crossed-out price returned as
  the selling price, at 0.99+ self-confidence, identical under both prompts. A
  deterministic price guard remains MANDATORY before extracted prices reach
  shoppers.
- **Self-confidence is uncalibrated** — 0.997 mean on wrong names vs 1.000 on
  correct. Never gate acceptance on it (consistent with §40/§41).
- **Temperature 0 is not deterministic** — re-running the identical prompt over 20
  already-run crops produced 2 different outputs, one of which flipped its score.
  Treat 86% as ±2 points of run-to-run noise.

⚠️ This is a DOCUMENTATION decision, not a deployment. `src/offers/enrich.js`
still runs `mistral-small-latest` with the older 6-field `VISION_PROMPT`. Wiring
the frozen config in is a separate, explicitly-approved change: swap the model and
prompt constants, map Expanded JSON onto the stored schema (`package_size` →
`size`, `quantity` → `pack_count`, decide whether price/unit/package_type/
attributes persist), and review cost — Medium is ~10× Small per crop, so
re-enriching the 54k-offer corpus is on the order of $110 with steady-state
ingestion rising by the same multiple. See `PRODUCTION-PROMPT.md`.

**→ That wiring was done the next day: see §44.** The paragraph above describes
the state on 2026-07-25 before integration, and is kept as the record of it.

## §44 · The frozen baseline wired into the pipeline (2026-07-25)

§43's decision became the running configuration. Scope was deliberately narrow:
adopt the validated configuration exactly as tested, change nothing else. No
lexicon, canonicalization, identity or search work rode along.

**What changed.** `src/offers/enrich.js` now runs `DEFAULT_MODEL =
'mistral-medium-latest'` and a `VISION_PROMPT` that is byte-identical to
`benchmarks/…-2026-07-25/production-prompt.txt` (sha256 `e643b2a1…`). The prompt
is built as an array joined with an explicit `'\n'`, so the frozen hash cannot
drift when a tool rewrites this CRLF file's line endings. `buildVisionRequest`
sends the validated settings — temperature 0, **top_p 1**, **reasoning_effort
'none'**, `json_object` — and passes the crop as a bare `data:` URL string,
which is the form the 50-crop run actually used (the OpenAI-style `{ url }`
object is equivalent for Mistral but was not the measured one). A new
`PRODUCTION_EXTRACTION_BASELINE` object keeps the configuration in one place
instead of scattered literals.

**Expanded JSON → stored schema.** The adopted prompt returns 11 fields where the
old one returned 6. Rather than rewrite the validators, `smartExtraction.js`
gained an ordered alias reader (`OBSERVATION_FIELD_ALIASES` /
`readObservationField`): `size` ← `size`, `package_size`; `pack_count` ←
`pack_count`, `packCount`, `quantity`. Legacy key first, so stored observations
and the OCR path validate exactly as before — **not one validation rule changed**.

**Nothing the model returns is discarded.** `unit`, `package_type`, `attributes`
(plus the model's verbatim names/size, useful because they show what it said
before validation) are preserved in a new nullable `offer_enrichments.
extraction_json` column — `migrate-2026-07-25-expanded-extraction.sql`, additive,
apply BEFORE deploying. Nothing reads it yet; downstream identity work is
expected to.

**Prices are observed but QUARANTINED.** The side-car has never held a price and
still does not: `preservedObservation()` strips `current_price`/`old_price` (and
near-miss keys) from every write any read path can serve, because §43's measured
**current-price role inversion** (2/50, at 0.99+ self-confidence, under both
prompts) means a deterministic price guard is mandatory first — and it does not
exist yet. The complete unedited reply, prices included, is still journaled per
offer in `offer_extraction_attempts.output`, so the information is kept, just not
reachable. `enrich.test.mjs` asserts both halves: no price in the row, both prices
in the journal.

**Verification.** 20/20 test files pass; `wrangler deploy --dry-run` builds.
`enrich.test.mjs` now compares the live prompt against the benchmark's own frozen
file (not a restated copy), so a reworded prompt fails even if someone updates
both. A live 3-crop run through the real `enrichOffer` path on real flyer crops
returned valid 11-field JSON on 3/3, correct `package_size`→`size` mapping,
corroboration 1, and no price leak — e.g. `NAJJAR INSTANT COFFEE RED / GOLD 190G`
with `package_type: "jar"`, `attributes: ["INSTANT COFFEE","RED","GOLD"]`.

**Known, not fixed here** (all downstream work): the deterministic price guard is
still owed before any extracted price may be used; `unit` is unreliable (one live
crop returned `"SAR"`, i.e. the currency, not `ml`); Medium is ~10× Small per
crop, so a full 54k re-enrichment is ~$110 and steady-state ingestion cost rises
by the same multiple — no re-enrichment was triggered, new offers simply pick the
baseline up as the drain reaches them.

## §45 · Brand Lexicon: one canonical brand identity (2026-07-25)

§44 froze extraction and moved quality work downstream. This is the first
downstream layer, and its scope was deliberately one field: `brand`. No phrase
lexicon, no package parser, no canonicalization, no product identity, no search
or ranking change, no prompt change, no migration.

**The problem.** The extractor returns whatever the crop prints, verbatim and by
design: `Lurpak`, `LURPAK`, `lurpak`, `لورباك`, `لورباك®` are five strings for
one company. Every phase after extraction — canonicalization, product identity,
price history, search — needs them to be one thing, and needs that mapping to be
boringly deterministic rather than a second model call.

**The module.** `src/lexicon/brands.js`, pure and dependency-light. A brand
string resolves through a pre-built `Map` (299 keys over 98 brands, built once at
module load — no consumer ever scans the brand list) to a block:

```
observed_brand · brand_id · canonical_brand · display_en · display_ar
matched_alias · status · lexicon_version
```

`status` is `resolved` | `unknown` | `empty`. There is no LLM call, no embedding,
no similarity score, and no fuzzy repair anywhere in it.

**`brand_id` IS the Browse slug.** The canonical bilingual names are read from
`browse/brands.js` `BRANDS`, which stays the single truth for "which brands
exist and what are they called"; the lexicon owns only the VARIANTS of those
names. So the project has one brand identifier — Browse rails, the Registry and
the lexicon all say `lurpak` — instead of a second namespace that a later phase
would have to reconcile. `LEXICON_ONLY_BRANDS` is the documented escape hatch for
a brand that belongs in a brand-typed FIELD but must never enter Browse's
name-scanning index; it is empty today.

**Most variants need no alias at all**, because the fold does the work: NFKC,
the engine's bilingual `normalizeText` (lowercase, Arabic alef/hamza/taa-marbuta/
alef-maqsura unification, Farsi glyph folding, punctuation → space), then NFKD +
combining-mark removal. That collapses `LURPAK`/`Lurpak®`/`Nestlé`/`Ülker` on its
own, and a second lookup pass over the space-free key adds `Al Marai`↔`Almarai`,
`Kit Kat`↔`KitKat`, `Lay's`↔`Lays` — still an exact hit on a pre-built key, never
an edit distance. `BRAND_ALIASES` therefore stays small and holds only what the
fold genuinely cannot reach: different word order, a dropped conjunction, a
different transliteration, a company suffix.

**One ordering bug worth remembering:** trademark marks must be stripped BEFORE
NFKC, because NFKC compatibility-decomposes `™` into the letters `TM` (and `℠`
into `SM`) — folding first turned `Lurpak™` into the key `lurpaktm` and lost the
brand. Caught by a test, fixed by ordering; the test stays.

**The Arabic definite article is grammar, not identity.** Production observations
print both `سنبلة` and `السنبلة` for one company, so the index also carries the
article-carrying form of every single-word Arabic name — the Arabic counterpart
of case-insensitivity, the same name with one more spelling. The REVERSE is
deliberately not done: `browse/brands.js` measured that bare forms are frequently
ordinary words (`صافي` = net, `ربيع` = spring, `الكبير` = the big one), so
stripping would trade a safe miss for a possible wrong brand.

**Unknown brands are never guessed** — `brand_id: null`, `canonical_brand` = the
observation unchanged. `Lurpakk` does not become Lurpak, `Fine Baby` does not
become Fine (sub-brands are out of scope), and `Lurpak Butter` does not resolve
at all. A wrong mapping silently merges two companies' products for every phase
downstream; a miss costs nothing that adding an alias later cannot fix.

**Two ids can never claim one key.** Declaration order wins deterministically and
the clash is RECORDED in `BRAND_ALIAS_COLLISIONS` rather than swallowed;
`brands.test.mjs` asserts it stays empty, so a bad alias fails the tests instead
of shadowing a brand in production. It is empty today.

**Nothing was persisted, and no migration is needed.** `resolveBrand()` is pure,
so `brand_id` is derivable from the stored `brand` column on read at any time —
storing it is a denormalization decision that belongs to whichever later phase
wants to index on it. The resolution rides along additively in memory:
`enrich.js` attaches `brandIdentity` to the observation record and
`brand_identity` to the canonical row, and because `enrichStore` binds columns
explicitly, neither reaches D1. The `brand` column keeps the model's verbatim
string, which remains the source of truth.

**Verification.** 63 assertions in `src/lexicon/brands.test.mjs` (English
aliases, Arabic aliases, case, trademark symbols, near-miss non-resolution,
unknown brands, nulls, empty strings, non-strings, index integrity, contract
stability, idempotency) plus 4 in `enrich.test.mjs` proving the block reaches a
real `enrichOffer` record and never overwrites `brand`. All 29 test files across
both repos pass; `wrangler deploy --dry-run` builds.

**The honest limitation — vocabulary, not machinery.** Measured against real
observations, the lexicon resolves **20% of unique brand strings (17% by volume)**
on the 1000-crop 2026-07-21 production sample and **24% of unique strings** on the
frozen-baseline 50-crop sample. The machinery is not the constraint; the 98-brand
list is. The long tail is real brands simply absent from `BRANDS` — Najjar,
Siniora, Nikai, Clikon, Hershey's, Olay, Listerine, Whiskas, Saudia, Ferrero,
Fujifilm, Zoflora, Rasasi, Babyjoy, Finish, Nongshim. Growing that list is
ordinary, low-risk vocabulary work (HANDOFF §11), but it is Browse-scoped —
every addition also feeds `detectBrand()`, so it inherits the precision-guard
discipline (`depts`, VETO_PREV/VETO_NEXT, `noStrip`) and must not be done in
bulk without checking those.

**Also known, not fixed here:** sub-brands and product lines (`Fine Baby`,
`Nescafe Gold`) resolve to nothing rather than to their parent — a real
hierarchy needs a parent/child model, which is a later phase's decision, not a
silent alias; and a multi-word observation that merely CONTAINS a brand
(`Lurpak Butter`) stays unknown by design, because splitting a brand-typed field
into tokens is detection, and detection already lives in `browse/brands.js`.

## §47 · English-primary structured product + Arabic Builder (2026-07-26)

> §46 is reserved for the small-first routing REJECTION recorded in HANDOFF §5
> (`benchmarks/small-first-routing-30-2026-07-25`); its narrative was never
> written up. This is the next milestone number, not a gap.

§45 moved quality work downstream and normalized ONE field. This phase reads the
whole product: **the English extraction becomes the primary source of truth, and
the Arabic name is GENERATED from it** instead of trusted from OCR.

**The premise was measured first, not assumed.** On both production corpora a
usable English name is present on **99%** of observations (990/1000) and 96% of
the frozen 50 — so "English-primary" is not a trade, it is nearly free. Two
measurements shaped the design more than the brief did:

1. **The existing family lexicon already classifies half the catalog** (50.7% of
   English names via `matching.js productFamily`), which made reusing the
   project's ids obvious rather than minting a third namespace.
2. **`productFamily()` is single-token, and on English names that is measurably
   wrong**: "Ice Cream" resolves to the dairy `cream` family, and the brief's own
   example "Baskin Ice Cream Vanilla with Chocolate" resolves to `chocolate`
   because the derived tier fires on the FLAVOUR word. That is what forced a
   phrase-level lexicon rather than a wrapper around the mirror.

**Four new pure modules**, all in `src/lexicon/`, none of them touching
`matching.js` (a MIRRORED file — rule 2) or the frozen prompt:

| module | answers |
|---|---|
| `shopping.js` | what the product IS (242 categories) and what is said about it (126 descriptors, 8 roles), plus 12 package types |
| `packageSize.js` | the printed sale size, and its Arabic label |
| `structuredProduct.js` | one authoritative English record, assembled |
| `arabicBuilder.js` | that record, composed into an Arabic name |

**THE HEAD-NOUN RULE.** Category resolution is: *longest phrase wins; ties break
RIGHTMOST*. English retail names are head-final noun compounds, so the last noun
is what the product IS — "Chocolate Milk" is milk and "Milk Chocolate" is
chocolate, out of ONE rule, with no scoring and no model. Longest-first is what
makes "Ice Cream" beat "cream" and "Basmati Rice" beat "rice". Brand and size
tokens are removed BEFORE the head noun is chosen, so a brand called "Cream" can
never name the product.

**THE HEAD-FINAL GUARD — found by measuring, not by reasoning.** The first
coverage run built `Deligos Milk/Wheat Rusk` as **حليب** and `Fluffy Chocolate
Pancake` as **شوكولاتة**: when the true head noun is absent from the lexicon, a
MODIFIER wins by default. That is exactly the "wrong category" failure the layer
exists to prevent. A matched category with **two or more unknown content words
still after it** is now refused. Two, not one: a single trailing unknown is
usually a variant word ("Rice Sella", "Diaper (Pants)"), and refusing on one
would discard correct names to avoid a rarer wrong one. It cost 3.4 points of
built-name coverage and is worth every one of them.

**Namespace reuse, exactly as §45 did it.** `brand_id` is still the Browse slug;
now every category entry also carries the matching mirror's `family` id and a
Browse `aisle` id, and a test asserts every declared aisle exists in
`browse/taxonomy.js`. The project keeps ONE set of identifiers.

**The Arabic name is a PRESENTATION layer, by explicit user directive.** The
structured English record stays authoritative for identity, search and matching;
the Arabic name is composed in a fixed order — *category → descriptors → flavour
phrase → brand → size* — so every product of the same kind reads the same way.
Anything with no Arabic term is **DROPPED, never transliterated or left in Latin
script** (the user's decision, weighed against keeping untranslated fragments
inline). Measured result: **100% of built names contain no Latin characters at
all**. What was dropped is always reported in `dropped`, so the lossiness is
measurable rather than silent. Flavours join the way the brief specified —
`فانيليا` + `شوكولاتة` → **`فانيليا بالشوكولاتة`** (two join with بـ, three or
more with و).

**It refuses rather than guesses.** No category ⇒ no built name ⇒ the caller
falls back to the observed Arabic OCR, which is the fallback the brief asks for
and the reason no coverage threshold is needed anywhere.

**Sizes keep the unit the flyer printed.** `parseSize()` answers a COMPARISON
question and converts everything to one base unit, which is the wrong answer for
a label: a shopper reading "١٠٠٠ مل" when the bottle says 1 Ltr is worse off. So
`packageSize.js` reads the printed magnitude for display and carries
`parseSize()`'s output verbatim as `canonical` — there is still exactly ONE size
interpretation in the project. Arabic numeral agreement is real grammar and is
implemented (3–10 plural, otherwise singular: "6 حبات" but "40 حبة"). One
measured trap is locked by a test: `parseSize` marks a bare "…26s" suffix
`count-weak`, and without honouring that ladder the model code **NRF110N26S**
becomes a 26-piece pack on a product card.

**§44's preserved fields finally have a reader.** `package_type` and
`attributes` — stored in `extraction_json` since §44 and consumed by nothing —
now feed the package-type table and a second descriptor pass. That immediately
produced a duplication (`INSTANT COFFEE` as both category and attribute →
"قهوة سريعة التحضير سريع التحضير"), fixed by skipping any attribute descriptor
already inside the category's own phrase.

**Additive, unpersisted, and deliberately not switched on.** `enrich.js` attaches
`structured_product` + `arabic_name` beside §45's `brand_identity`;
`enrichStore` binds columns explicitly, so none of it reaches D1 — **no column,
no migration**. `applyEnrichment()` still serves the observed `name_ar`. Per the
user's directive this additive phase exists ONLY for validation: once quality is
proven on real rows the built name becomes the default display, because it is
generated deterministically from the higher-quality English extraction.

**Measured result** (`node validation/shopping-lexicon-coverage.mjs`, the
standing instrument, re-run after every vocabulary change):

| | frozen 50 | production 1000 |
|---|---|---|
| usable English name | 96.0% | 99.0% |
| **Arabic name BUILT** | 68.0% | **61.1%** |
| …free of Latin script | 100% | **100%** |
| …carrying a size | 79.4% | 85.1% |
| …carrying a brand | 26.5% | 27.5% |
| mean lexical coverage | 0.584 | 0.529 |

The brand figure is low for a known reason, not a new one: it is HANDOFF §11
TODO 0c, the Brand Lexicon's measured 20–26% vocabulary coverage.

**WHY 61.1% AND NOT THE ~90% THE PRE-ESTIMATE SUGGESTED.** The pre-estimate
counted names *containing* one of the top-N frequent words ANYWHERE — an upper
bound, flagged as such at the time, and the wrong metric: a word appearing
anywhere in an English retail name is usually a MODIFIER, and only the HEAD NOUN
can name a product. Measured on the 1000-row corpus: 372 unbuilt names contain a
learnable word somewhere, but only **313** have one in the head-final position.
`node validation/unbuilt-breakdown.mjs` sorts the whole corpus into mutually
exclusive buckets that sum to 100%:

| | share | fix |
|---|---|---|
| BUILT | 61.1% | — |
| missing head noun, nothing understood | 16.4% | vocabulary |
| missing head noun, descriptors understood | 15.1% | vocabulary |
| refused by the head-final guard | 5.7% | none — this is the guard working |
| no usable English name | 1.0% | upstream extraction |
| opaque text (phone SKUs, model codes) | 0.4% | none |
| brand + size only, no product word | 0.3% | none |

So **31.5 of the 38.9 missing points (81%) are vocabulary** — data work, exactly
as scoped. The script projects it honestly by ADDING the top-N missing head
nouns and re-running the resolver rather than counting word occurrences:
top-20 → 68.9%, top-50 → 74.9%, top-100 → 80.1%, top-200 → **90.1%**, all 223 →
92.4%. The ~90% is real; it costs ~200 curated terms. ⚠️ The tail is FLAT, not
steep: **171 of 223 missing head nouns (77%) occur exactly once**, so the last
ten points are ~170 terms at ~1 product each — and the projection still credits
every added term with a CORRECT categorization, which only human adjudication
can confirm.

**The guard also caught a bad term of ours.** `notebook` → دفتر would have built
for "HP Victus Gaming Notebook 15-FA0212NX Core i5"; only the head-final guard
stopped it. Bare `notebook` is a laptop as often as it is stationery in a
hypermarket flyer, so the entry was narrowed to `note book` / `exercise book`
per curation rule 1 (prefer the phrase, drop the ambiguous bare word). The guard
refusals are dominated by exactly this class — `SOUP SET WITH METAL STAND`,
`Ladies Hand Bag + Ladies Wallet` — which is why its 5.7% is a feature.

**Two brands were added to `LEXICON_ONLY_BRANDS`** (empty until now): `arwa` and
`baskin-robbins`, both needed by the brief's own examples and both unsafe for
Browse's NAME scanner — "أروى" is also an ordinary given name and "Baskin" is a
short form `detectBrand()` would have to guess at. In a field the extractor
already labelled "brand" they are unambiguous, which is precisely the case that
escape hatch was documented for.

**Verification.** 25/25 engine test files pass (3 new: shopping, packageSize,
structuredProduct incl. the Arabic Builder, plus new assertions in
`enrich.test.mjs` proving the block reaches a real `enrichOffer` record, is built
from English, and never replaces the observed `name_ar`).
`wrangler deploy --dry-run` builds. The brief's two examples are locked as tests:

```
Arwa Bottled Water 330 ml               -> مياه معبأة أروى 330 مل
Baskin Ice Cream Vanilla with Chocolate -> آيس كريم فانيليا بالشوكولاتة باسكن روبنز
```

---

## §48 · Vision Pipeline: the architecture around extraction (2026-07-26)

§47 finished the *content* work — English-primary structure, a generated Arabic
name. This milestone settles the **pipeline that surrounds Vision extraction**:
where a stage begins and ends, who owns which fact, and what happens when a read
comes back incomplete. Extraction itself is untouched and stays a frozen black
box (§43/§44).

The contract is `brochure-engine/VISION-PIPELINE.md`. It adds exactly four
things to the deployed system — an explicit **Extraction Admission** stage, an
explicit **Business Acceptance Gate**, an ordered **Recovery Ladder** ending in
a human rung, and a named **Developer Review** stage. Everything else in it is a
written contract for behaviour that already ships.

### The four conflicts the review found

The original brief contradicted shipped invariants in three places, and review
surfaced a fourth. None was designed around silently:

**C-1 · "Small is the default extractor" inverted a PERMANENT directive.** The
resolution is to name **roles** — `PRIMARY EXTRACTOR`, `RECOVERY EXTRACTOR` —
and let `visionModel.js` bind them, so a Budget profile (Primary = Small) and a
Quality profile (Primary = Medium) are both supported without touching the
architecture. Recorded explicitly: Budget is a **conscious operator decision,
not the recommended production configuration**. It buys −91.1% inference cost
for a measured 16.7% defect rate, and those defects are *silent* — escalation
fired 0/30, because a presence gate recovers ABSENT fields and cannot recover
WRONG ones. That is this architecture's known ceiling and it is written down
rather than discovered later.

**C-2 · The price mandate could not come from Vision.** Prices are structurally
quarantined (§44), and the guard that would license extracted prices does not
exist (TODO -1.5). Resolved by reading the **authoritative offer row** at S1 —
before any model call — and re-asserting it at S4. Validated rather than
asserted: the exact S1/S4 predicate passes **1000/1000** on the frozen corpus,
with **0 role inversions**, against **2/50 (4%)** inversions in Vision-extracted
prices at 0.99+ confidence. The offer row is not merely adequate; it is
measurably the better source. Strictly cheaper too — a priceless offer never
costs a model call.

**C-3 · The stated stage order was not executable.** `Builder Score → Commerce
Score → Arabic Builder` is not a sequence. S8e, S8f and S8g are **siblings**
under the Structured Product, in any order or in parallel.

**C-4 · Builder Score does not measure what its name claimed.** The sharpest
finding of the review, and it came from reading the code rather than the
document. `calculateBuilderScore` accepts the built name as a parameter and
**never reads `built.name`, `built.parts` or `built.lines`**. Even the
dropped-fragment deduction is a pure function of the Structured Product —
`arabicBuilder.js` builds `dropped` from `residual_en` + `brand` *before*
composition runs, and returns it even on the no-category path. Its position
after the builder was a call-graph accident.

So the score was renamed to what it has always computed: an **Identity
Readiness** metric — *"does the Structured Product hold enough deterministic
information to build a high-quality Arabic identity?"* — explicitly **not** a
rendering-quality metric. `QUALITY-SCORES.md` was amended to match. **No formula
changed, so no new score version**: rule 7 binds versioning to formula changes,
and `builder-score-v1` stands.

Deliberately *not* done: a second Render Fidelity score. The Arabic Builder is
today a filter-and-join that is lossy by **drop**, never by **guess**, so such a
score would return the same value on every row — which rule 8 rightly forbids.
It is recorded as a future possibility only, for the day the builder acquires
real linguistic decisions. Naming the first score honestly now means that gap
will appear as a *visibly missing* score rather than a silently wrong one.

### Three decisions taken to close the design

**C-5 · The mandatory set is exactly three conditions** — price, comparable
quantity, English name. Each earns its place by a different argument, which is
the test for whether a set is right. Brand is the load-bearing exclusion: at 20%
lexicon coverage a mandatory brand would reject ~80% of the catalogue for a
vocabulary gap. A fourth condition is `v2`, never an edit of v1.

**C-6 · OCR is retained as recovery rung R1**, by explicit act rather than
omission. Retiring it would leave Mode A with no automated rung and send every
rejection straight to human review — the one rung that does not scale.

**C-7 · Accepted-field immutability binds MACHINE rungs only.** The invariant as
written said "every rung, human included" — but the defects that matter most
*are* accepted fields (the `10 KG` hallucination against a printed `5kg` was
accepted at 0.98 confidence). Taken literally, the review tool could fill blanks
and never correct a lie. P6's real purpose is stopping a weaker automated source
from clobbering a stronger one; the human is not a competing source but the
authority the ladder escalates *to*. Bounded by three constraints: the override
is additive, it is recorded (previous value + previous provenance), and machine
immutability is untouched.

### Increment 1 — code

Four modules, all pure, additive and **inert in production**:

| Module | What |
|---|---|
| `lexicon/comparableQuantity.js` | `comparable-quantity-v1`. A projection over existing parser outputs, never a third interpretation of a size. `unitPriceComparable` stays a separate bit from `status`, so a `container` basis can be admitted without anything computing a price per "1 bag" |
| `offers/businessAcceptance.js` | `business-acceptance-v1` (S4) + `isExtractionCandidate` (S1). A conjunction, never a score — a weighted threshold would be compensatory *and* circular |
| `src/usableEnglish.js` | One definition of the ≥2-Latin-letter bar, closing a duplication that lived in two modules with comments promising to match. A dependency-free leaf on purpose |
| R1 · `Human` provenance | `EXTRACTION_PROVENANCE`, `applyHumanReview`, and the corroboration fix. **This was a real correctness bug**: `accepted.Human` did not exist, so a developer-approved row was written NON-SERVABLE and the review tool would have silently accomplished nothing |

30 suites / 935 assertions green. Two tests pin things future readers will want
to "fix": a `container`-basis product passes S4 *and* scores 0 on Commerce
Score's `package_size` (acceptance is a floor, the score is a measurement), and
`HONOR 5G` projects as a well-formed **5 g** because `parseSize` reads the model
designator as a measure. The second documents a measured ceiling, not desired
behaviour — M2 answers *resolved*, never *correct*.

### One recommendation withdrawn on evidence

**R7 (add `oz` to the package parser) was withdrawn — its premise was false.**
It claimed `matching.js SIZE_PATTERN` accepts `oz` while `packageSize` does not.
There is no `SIZE_PATTERN` identifier, and `matching.js` has no ounce support
anywhere: `parseSize('', '12 oz')` returns `{unit: null}`. So there was no
inconsistency to close — `oz` is uniformly unsupported, which is coherent, and
yields "no size", the documented failure mode. Measured before deciding:
`oz`/`ounce` appears in **0 of 1,000** production rows. Adding it would mean
editing the comparison path that watch matching and unit-price ranking depend
on, and resolving `oz`(weight) vs `fl oz`(volume), for a unit that does not
occur in a metric market.

### Deferred, deliberately

R4 (S1 predicate into SQL), R5/R6 (persist verdicts with per-condition reasons),
S6 (`source` CHECK widening), S5 (one durable rung-agnostic recovery queue), and
S7 (the Developer Review surface). Order and rationale in HANDOFF §11 TODO -1.7;
live status in `VISION-PIPELINE.md` §12.

> **Superseded by §49 (2026-07-26):** R4 and R5/R6 are built. S5's automatic
> ladder was **withdrawn** by the C-8 user decision — recovery is queue-driven,
> not pipeline-driven.

## §49 · The gate starts measuring: S1 in SQL, S4 verdicts on the record (2026-07-26)

§48 settled the architecture around extraction and built the pieces as pure
functions — a gate that computed verdicts nothing consumed. This increment wires
two of them to production reality: the admission predicate moves into SQL, and
every acceptance verdict is written down, rejections included. It also records a
**user decision that redraws the recovery boundary** (C-8) before any of it was
built.

### R4 · The S1 price predicate moves into SQL

`hasUsableCommercePrice` now has a SQL twin, `enrichStore.USABLE_PRICE_SQL`,
applied by `listDebris`, `countDebris` **and** `coverage`. A priceless offer can
never pass S4, so paying a model call to discover that is pure waste; filtering
in the WHERE clause both cuts spend and makes queue depth an honest number.

**All three queries had to move together**, which was the non-obvious part.
`coverage`'s comment already asserted `remaining == countDebris('all')`.
Filtering the work queue alone would have left priceless offers sitting in the
denominator forever — permanently uncovered, capping coverage% below 100 and
turning an Ops number into a slow lie.

**The real risk was translation fidelity, and it was not theoretical.** A hand
translation of a JS predicate into SQL rots silently, and no test that mocks D1
can catch SQLite disagreeing with JavaScript about what a number is. So the
predicate is pinned by a differential test that executes the real fragment
against real SQLite (`node:sqlite`) over 21 adversarial rows and asserts
row-for-row agreement. It caught two divergences before they shipped:

- **NBSP-padded currency** (`'SAR '`). JS `String.trim()` strips U+00A0;
  SQLite's bare `TRIM` strips ASCII space only. SQL was **stricter** than JS —
  the dangerous direction, silently starving an extractable offer of its one
  model call. Fixed by spelling out the trim character set.
- **`Infinity`**. `typeof(price)` is `'real'` but `Number.isFinite` is false, so
  SQL was more permissive. Unreachable through the sanity-gated ingest path, and
  excluded anyway so the twin stays exact rather than approximately exact.

The fragment therefore uses `typeof(price) IN ('integer','real')` and **not**
`CAST(price AS REAL) > 0`: SQLite columns are dynamically typed, so a non-numeric
string can sit in a REAL column, and `CAST('12abc' AS REAL)` is `12.0` while
`Number('12abc')` is `NaN`. CAST would have admitted offers JS calls priceless.

### R5/R6 · Every verdict on the record, rejections included

New table `offer_acceptance_verdicts` (one additive migration), written from
inside `saveVisionOutcome`'s existing atomic batch, so no offer can carry a
verdict describing an extraction that was rolled back — nor an extraction with no
verdict.

**Rejections are the point.** A stored reject with its per-condition `missing`
list is the only thing that can calibrate the mandatory set against real traffic;
without it the sole signal is queue depth, which cannot distinguish a well-tuned
gate from one rejecting everything for a single reason. There is deliberately no
`if (accepted)` in the write path, and a test asserts its absence.

**S4 runs on both drain branches.** The gate judges Quality-Gate rejects too, not
only passes — and a Quality-Gate reject is the *likeliest* S4 reject, so scoring
only the passes would have blinded the data to the population that matters most.
The branches differ only in where Comparable Quantity comes from: a passed row
has a Structured Product, a rejected one has none, so the gate falls back to the
preserved observation. That fallback existed already; this is what it was for.

**Per-condition, never aggregated (R6).** `acceptanceSummary()` reports
`missingByCondition` (overlapping — one offer short of two conditions counts in
both) plus an `onlyCondition` view isolating offers a *single* condition is
keeping out, which is the actionable number: it is what would change if that
condition were dropped. The condition list is imported from the gate, so a future
`v2` cannot be silently missing from reports, and verdicts carry their version so
v1 and v2 are never averaged together.

**Migration-tolerant on purpose.** The store probes once per instance for the
table and omits the statement when absent. Because the write rides inside the
atomic batch, a hard dependency there would have turned a missing migration into
*lost extraction work* — so a calibration record is never allowed to fail an
extraction. `report.acceptance.persisted` staying 0 while `judged` climbs is the
intended signal that the migration has not been applied.

### C-8 · Recovery becomes queue-driven, not pipeline-driven (user decision)

Taken mid-implementation, before S5 existed, and it **withdraws the automatic
recovery ladder** the brief originally specified (the `RUN | TERMINATE | HOLD`
router and the automatic Mode A / Mode B progression).

**Business Acceptance now ends the extraction pipeline.** A rejected product is
written to a Recovery Queue with its verdict and `missing` conditions, and the
pipeline stops. Nothing is invoked as a consequence. The queue is the permanent
architectural boundary; **Vision Medium and OCR are recovery processors attached
to it, not mandatory stages.** Two execution modes, both operator-owned: Manual
(default — items wait) and Auto (self-drains when the operator judges the budget
allows).

**The reasoning is about who commits money.** Recovery is the expensive half of
the system — Vision Medium and OCR both cost materially more per offer than a
Vision Small read. An automatic ladder commits spend as a side effect of an
extraction verdict, which puts the pipeline in charge of the budget. C-8 inverts
it: the pipeline decides *what needs recovery*, the operator decides *whether to
pay*. Queue depth becomes a budget forecast instead of an invoice already
incurred — and R5/R6, built in this same increment, is exactly the queue's input
contract.

**It does not reopen the small-first rejection**, but it does change one premise
behind it, and that is recorded rather than left to be inferred. Small-first was
rejected partly on a measured **0/30** escalation rate — no validator had the
coverage to trigger a re-read. Under C-8 the escalation trigger is an operator
working a queue, not a validator, which is a real answer to that failure. The
ceiling is still unchanged: the §46 defects *pass* S4, so they are never queued,
and no operator diligence at the queue surfaces an error the gate did not catch.
Medium remains the baseline; Budget remains a conscious act under C-1.

### State

33 test suites / 970 assertions green, plus the full `dev.mjs selftest` including
a live 1,057-offer D4D ingest. **NOT committed, NOT deployed.** R4 is the first
item in this whole arc with a live production effect — priceless offers leave the
extraction queue, so both queue depth and spend drop the moment it ships.
Everything else is additive.

⚠️ `migrate-2026-07-26-acceptance-verdicts.sql` must be applied **before** the
deploy, or verdicts are silently discarded until it lands. Runbook in HANDOFF §11
TODO -2(a); remaining pipeline work (S6, then S5's Recovery Queue per C-8, then
S7) in TODO -1.7; live status in `VISION-PIPELINE.md` §12.

## §50 · Comparable Quantity v4: one denominator, three orthogonal facts (2026-08-02)

### The report

> "Many products are missing the unit price even though the flyer clearly
> provides it. For example, products in the Fresh section with prices expressed
> as **SAR/kg** are not being recognized as unit prices."

With one constraint attached, and it is the important part: *use Fresh as a case
study, do not build a Fresh fix.* Everything below is category-blind.

### The root cause

**The system had no representation for a price that states its own
denominator.** It modelled a price as a scalar and a size as a property of the
package, then computed the unit price as a DIVISION — `price ÷ package size` —
in two mirrored places (`priceWatch.unitPriceFor`, the frontend's `match.js
unitPrice`).

Saudi flyers price in two modes:

| mode | flyer prints | what the price means |
|---|---|---|
| PACK pricing | `ALMARAI HALLOUMI 200 g — 12.95` | the price **of** the package |
| BASIS pricing | `APPLE ROYAL GALA — PER KG — 7.99` | the price **per** unit |

In basis pricing there is no package. The printed price already *is* the unit
price. The pipeline asked "what size is this package?", was told "none", and
returned null — for the field the flyer had stated **more** explicitly than in
the pack case.

Extraction was never the problem. The model reads the basis correctly and the
pipeline then routes it into a field that cannot hold it. Production row
`nesto:central:d4d:93210819`:

```
offers.price           = 7.99
offers.name_ar         = "…تفاح رويال جالا برازيلي للكيلو apple royal gala brazil per kg"
offer_enrichments.name = "Apple Royal Gala Brazil"
offer_enrichments.size = "Per Kg"      ← the BASIS, stored in the SIZE field
```

`package_size → size` (enrich.js) hands `"Per Kg"` to `parsePackageSize()`, which
searches for `NUM + UNIT`, finds no number, and reports no size. The Expanded
JSON `unit` field — populated on 4,844 production rows with exactly `"KG"`,
`"Per Kg"`, `"KILO"` — was preserved and, as §44 said in as many words,
*"consumed by nothing"*.

The damage then cascaded through four more layers: `projectComparableQuantity`
had four bases and all four were *package* bases, so it returned ABSENT; the
Business Acceptance Gate makes `comparable_quantity` mandatory, so the offer was
**rejected outright, not merely unpriced**; Commerce Score deducted the full
25/25 `package_size` component; and `rowToOffer` carried no size at all, so even
the basis text that survived into D1 could not reach a client.

Fresh is not a category bug. Fresh is where basis pricing is the norm — deli,
butchery, fish, nuts, dates and loose confectionery fail identically.

### Measured before touching anything (production D1, 43,854 enriched offers)

| | |
|---|---|
| offers with no unit price | **12,011 (27.4%)** |
| …of those, carrying a legible basis marker | **1,701** |
| offers hard-REJECTED on `comparable_quantity` ABSENT | **4,747** |
| offers served a unit price wrong by 30–320× | **144** |

The last row mattered most. `Sea Bream 200-300 /Kg` is a fish grade;
`CASHEW W320/KG` is a kernel grade; `FRESH SHRIMPS 40 / 60 (KG)` is pieces per
kilo. `parseSize` read each second number as a package mass and served
`0.09 SAR/kg` for a 26.99 SAR/kg sea bream. A wrong unit price is worse than an
absent one.

### v3, and why it was replaced before it ever shipped

The first design introduced a **price basis as a second PRICING MODE**, with a
`pricing` bit (`per_pack` | `per_unit`) telling consumers which arithmetic to
apply. It worked, it was tested, and it was wrong — the user's review caught it:

> "Could the same objective be achieved by treating the printed reference
> quantity (1 kg, 1 pc, 100 g, 1 L, etc.) as a unified comparable quantity
> instead of introducing a separate pricing concept?"

Yes. Measured on the corpus, both branches reduce to ONE division once the
quantity is expressed in the unit a shopper compares in; the bit existed only
because `parseSize` stores grams/millilitres while a basis stores
kilograms/litres. Seven of eight sample cases were byte-identical under
`price / reference`.

**And the mode framing had already produced a real defect.** `quantityForOffer`
scaled the price by a multi-buy while refusing to scale a "stated denominator",
so `buy 2 get 1` on a per-kilo product reported **8.00 SAR/kg against an
undiscounted 4.00** — a promotion that doubled the advertised unit price. Under
a unified reference the bug is unrepresentable: pay 8, receive 3 kg, 2.67/kg.

A second objection of the first design — that "priced per kg" must stay distinct
from "contains 1 kg" for the cart, the Registry and price history — was also
wrong, and the user named why: that conflates the DENOMINATOR with the SELLING
MODE. A 1.7 kg bag has a 1.7 kg reference *and* a discrete selling mode; loose
potatoes have a 1 kg reference *and* a continuous one. Neither says how much the
shopper buys. The cart's problem was a missing concept, not a reason to split
the denominator.

### v4 · the model

Three facts that vary independently, and nothing encoded twice:

```js
reference:   { quantity, unit } | null   // THE DENOMINATOR — the only input to a unit price
sellingMode: 'discrete' | 'continuous' | null
evidence:    'measure' | 'count' | 'price_basis' | 'container' | 'unit' | 'contradicted'
```

**Reference quantity** is how much of the comparison unit one printed price
buys. `unitPrice = price / reference.quantity`, for every product, with no
branch. It is null whenever arithmetic would be dishonest — a container word, a
television, a weak count, a contradiction — and `unitPriceComparable` is now
DERIVED from `reference != null`, so it can no longer contradict the thing it
describes. It used to: a `40's` pack reported `unitPriceComparable: true` while
the pricing function refused the same product as a weak count. Two layers, two
answers, one product.

It reads `canonical` (`parseSize` output), not the printed magnitude beside it,
for two measured reasons: it keeps the arithmetic identical to what the engine
already served, and canonical is simply more correct on a whole class — a bonus
pack `10 + 2 rolls` prints as 2 and canonicalises to 12, and 661 rows (2.1%)
differ that way. Printed stays what the shopper SEES; canonical stays what the
shopper COMPARES on.

**Selling mode** is discrete (you buy whole things) or continuous (you buy an
amount you choose) — what a cart needs to know: count stepper or measure input.
Deliberately NOT four values. The user proposed
`package | weight | volume | piece`; the cross-tab settled it:

| mode | kg | L | piece | none |
|---|---|---|---|---|
| weight | **1880** | 0 | 0 | 0 |
| volume | 0 | **2** | 0 | 0 |
| piece | 0 | 0 | **120** | 0 |
| package | 18954 | 10147 | 2958 | 623 |

`weight` and `volume` are one-to-one with `reference.unit` — the measurement
dimension spelled a second time. Only the discrete/continuous split spreads
across every unit. Whether a discrete thing is a bag, a carton or a bare lettuce
is `package_type`'s question, already answered elsewhere: **"Garlic Bag Small
/Pc" is a live offer that is a BAG priced PER PIECE**, and a mode value of
`piece` would have mis-stated it.

**Evidence** is where the reference came from. Renamed from `basis` because it
was answering a provenance question all along, and calling it a "basis" beside a
"price basis" made two ideas share a word. The values are unchanged, so
`offer_acceptance_verdicts.quantity_basis` keeps its meaning and needs no
migration.

### REFUSE RATHER THAN GUESS

The sixth evidence value, `contradicted`, is the rule the user asked for by
name:

> "A missing unit price is recoverable. A fabricated unit price damages trust."

When a stated basis and a printed package magnitude come from different fields
**and disagree**, the product is admitted and **no reference is emitted**.
Measured on the 65 live offers where the two rules give different answers,
preferring the package is right 40 times and wrong 22; preferring the basis
inverts that. Both ship a confidently wrong SAR/kg on about a third of the
population — `Pears Rosemary Per KG` at 1.00 SAR/kg because the `10 KG` in its
size field is a **purchase limit**, or `Sea Bream 200-300 /Kg` at 0.09 because
`٣٠٠ كيلو` is OCR debris.

**Agreement is not contradiction.** The first cut of this rule refused all 261
non-same-field pairs. Measurement showed **204 of them agree**: `BLACK CHANA
/KG` beside `size: "1 kg"` is one fact stated twice, both readings giving 5.99
SAR/kg. Refusing those is loss, not caution. The rule fires only on genuine
disagreement, at the 3% tolerance `matching.js sizeContradicts()` already uses —
one tolerance for "these agree", not a second one invented here.

`contradicted` is recorded as its own value rather than as a silent null so the
population stays countable in `acceptanceSummary` and `quantity_basis`. It is
the measurable backlog for whatever eventually adjudicates it: a purchase-limit
reader, a second extraction, or the human rung.

Two guards ship on the same argument. The **same-field rule**: a basis displaces
a magnitude only when both came out of one expression — `CASHEW W 320 /KG` with
`size: "320 /KG"` cannot both weigh 320 kg and be priced per kilo. And the
classifier is an **ALLOW-LIST**, because the production `unit` field also holds
`SAR` (32), `AED`, `watts` (13), `mah`, `oz`, `btu`, `sqft` and `inch`; a
permissive reader emits `SAR/SAR` and `SAR/watt` on shopper cards. Bare `g`,
`ml`, `gm`, `l` are size units, never a per-gram price.

### Parser consistency fixes

Four objective defects, isolated from the precedence work at the user's request
so their impact could be attributed separately. `parsePackageSize` was refusing
spellings `matching.js unitFor()` has always accepted, so the PRINTED reader and
the COMPARISON reader disagreed about whether a size **exists**:

| spelling | before | after |
|---|---|---|
| `450 غ` | none | 450 g |
| `700 GRM` | none | 700 g |
| `360ml×24` | none | 24 × 360 ml |
| `٤٠٠ جرام*٢` | none | 2 × 400 g |

The multiplier cases were a `(?![a-z])` guard on `MEASURE_PACK_RE`:
`foldSizeText` turns `×`/`*` into the ASCII letter `x`, which the guard read as
the start of a longer unit word. Removed there only — the required `x<digits>`
suffix already provides that boundary — and kept on the plain measure, where it
still stops `g` matching inside `gram`. A test now pins the invariant directly:
the two readers must never disagree about whether a size exists.

### What was built and withdrawn

A **grade-range guard** (`N-N UNIT` is not a magnitude) was written, measured,
and withdrawn: it corrected 2 offers and broke 2, because `Ethiopian Lamb Whole
(7 - 9 Kg)` and `Alyoum Fresh Chicken (1100/1200g)` use identical notation for
the true weight of a single item sold as an item. Structurally
indistinguishable; the residual is written into `packageSize.js` rather than
hidden. Most of the class is already handled without a parser change, because
wherever the grade sits beside an explicit marker the basis outranks the
fabricated magnitude.

### Measured after

Against what a shopper actually saw before any of this work:

| | before | after |
|---|---|---|
| unit price on the wire | 46.2% | **~76%** |
| corrected values | — | **186** |
| rejected offers flipping to accepted on a basis | — | **808 (17.0%)** |

The 808 span 12+ categories — meat 115, fresh fruit 113, fish 96, cheese 89,
vegetables 75, canned 45, dates 44, pulses 33, deli 26 — which is the evidence
that the fix is system-level and not the Fresh patch that was explicitly not
wanted.

The two final changes, attributed independently as requested:

```
                       unit price | RESOLVED
v4 refactor only            32958 | 39830
+ refuse-when-contradicted  32901 | 39830    57 withdrawn, 0 gained, 0 changed, 0 acceptance
+ parser consistency        32927 | 39934    0 withdrawn, 26 gained, 0 changed, +104 acceptance
```

All 104 acceptance changes are `ABSENT → RESOLVED (null → measure)` — monotonic
in the safe direction, no offer loses admission. The refusal rule changes
admission by zero rows, by design: the gate and the ranker answer different
questions, and withholding a denominator must never un-admit a product that has
a price and a name.

### The last mile

`applyEnrichment` — the ONE canonical-identity gate — now also derives
`offer.unitPrice { value, unit, source: 'printed'|'derived' }`,
`offer.priceBasis`, `offer.sellingMode` and `offer.size`, from the SAME
projection the gate uses. Derived on read, not stored, following `brand_id` and
the Arabic builder: the reader is pure, so **no column and no migration**.

`src/priceBasis.js` mirrors the reader into the frontend (rule 2), because
online listings never pass through the engine. `match.js unitPrice` is a
three-rung ladder — the engine's answer, a locally-read basis, the size division
— all three now ending in the same single division.

⚠️ ONE DELIBERATE DIVERGENCE between the mirrors, asserted in both test files
rather than left to be discovered: the client refuses `Sea Bream 200-300 /Kg`
where the engine resolves it. The engine knows the basis and the bogus 300 kg
came from the same expression; `parseSize` records no field provenance, so the
client cannot tell that from a deli line genuinely sold in a 500 g tub. It
refuses — the safe direction — and for flyer offers the shopper still sees
26.99 SAR/kg because the engine's answer wins at rung 1.

### State

Engine 62/63 test suites green (`src/ops/recoveryOps.test.mjs` fails on the
pre-existing tree, unrelated — verified by stashing); frontend 8/8. 40
assertions in `comparableQuantity.test`, 296 in `match.test`, 21 in
`priceBasis.test`, plus the new invariant block in `packageSize.test`.

Gate at `business-acceptance-v3`, projection at `comparable-quantity-v4` — both
bumped per R3, because the same apple is v2-ABSENT and v3-RESOLVED and the two
verdicts must stay distinguishable forever.
`enrichStore.reconcilePriceBasisAcceptance()` re-judges stale Recovery rows at
zero model cost and resolves ONLY rows whose comparable quantity is a price
basis, so no row is retired under a justification that does not explain it.

**No migration required.**

---

## §51 · Zoom: reading the flyer one product at a time (2026-08-02)

### The report

> "The current brochure viewer is hard to read on a phone. Remove the blue +,
> it adds no value and covers the price. And I want a Zoom mode."

Two requests, one shipped as asked and one that took three attempts to
understand.

### The blue +

Every hotspot carried a 26px brand-blue disc pinned to its bottom-right corner.
Flyers print the price in the bottom-right corner. The badge therefore covered
the single most important number on the page, on every product, on every page.

It was also redundant: the tap layer is already taught by the one-time flash and
hint on page entry, and confirmed by the pressed state on touch. Deleted, with
nothing put in its place.

### Zoom, and two wrong turns

The first build split each page into halves and stacked two of them. That is
**1.0× magnification** — on a phone the page is width-bound, so magnification is
`page width ÷ crop width`, and a full-width crop is no larger than the page.
Crop height plays no part. Halves cannot magnify.

The second build cropped per product but clipped each crop to the *pane*
rectangle. Whenever a product's proportions did not match the pane's, the
surrounding page bled into the gap — neighbouring products sliced in half at the
edges. The product sheet's enlarged image never had this problem because it is a
true crop.

The third build is the one that shipped, and it is what was asked for all along:
**one product per screen, cropped exactly like the product sheet's enlarged
image.** The frame is sized to the crop's own shape, never the screen's, so
nothing outside the product can appear. On a 375×812 phone a product renders
351×374 at **2.67×** — marginally larger than the popup the reader already found
readable.

Crops cost nothing. A frame holds the *same* page `<img>` the viewer already
fetched, sized and offset by `paneFit()`. No canvas, no second download,
compositor-only movement — the same discipline as `canvas.js`.

Products appear in the brochure's own order; nothing is re-sorted. Reading rolls
seamlessly into the next page. A page with no hotspot geometry disables the
button rather than opening an empty mode.

### Press and hold

Entering at the top of a page and swiping to the product you already wanted is
wasted work, so a press-and-hold on a product opens Zoom **at that product**, and
a press-and-hold inside Zoom leaves. The gesture reverses itself; the reader
never has to find the button again.

### The bug that mattered

Reported from a real iPhone: after exiting Zoom, the flyer stopped responding.
Buttons worked, swipe and hotspots did not, and it survived page changes.

That combination is the whole diagnosis. Buttons are DOM clicks; swipe and
hotspots are the *only* two things driven by the gesture arbiter. So the arbiter
was wedged, globally.

`down()` classifies by live pointer count — one is a press, **two is a pinch**.
The hold fired with the finger still down and replaced what was under it, and
iOS then never delivered that pointer's `up` or `cancel`. Its id stayed in the
map forever, so the next touch arrived as a second live pointer and was read as
a pinch. Every tap and every pan, dead, for the rest of the session. The damage
was done on *entry*; it only became visible on exit, which is why it looked like
the exit's fault.

A hold now **ends its contact immediately** instead of parking it in `settled`
waiting for a release that may never come. Releases are additionally taken from
`window` rather than the element, so a contact can end even when its element has
been removed, and `cancel` became id-aware so a foreign pointercancel cannot
wipe the viewer's gesture.

The regression test was confirmed to **fail without the fix** — four failures
covering not-a-pinch, press, pan and tap. A test that passed either way would
have proved nothing.

### Also fixed in passing

`spotLayers` was never released when a page left the render window, leaving a
detached layer that was never rebuilt on remount — no press feedback, no hint
flash, and a leak. Zoom made it far easier to hit because it drives page changes
as the reader crosses pages. `canvas.js` now reports unmounts.

`-webkit-touch-callout: none` across the stage and the Zoom layer: press-and-hold
belongs to the viewer, so iOS must not raise its own Save Image sheet over it.

That turned out to be only half of it. iOS **Live Text** is a separate mechanism
— it reads the text printed inside the flyer image and offers Copy / Look Up /
Translate — and suppressing the callout does not disable it. It presented as the
hold working "usually", because it only fires when the finger lands on
recognised text: over a product photo the hold zoomed, over the price iOS took
the gesture.

The tell was that it never happened *inside* Zoom, where the image sits in a
`pointer-events: none` pane and is therefore not an image target at all. The
page image now matches: the image must not be a touch target, not merely have
its menu suppressed. Nothing needed it to be one — the arbiter listens on
`.vv-stage` and hotspots hit-test in page fractions, so the target simply
resolves to the ancestor.

### What the measurements settled

- Flyer pages are a uniform **1060–1142 × 1500**, and `data-width`/`data-height`
  on the source confirm there is no larger variant upstream. Zoom buys
  legibility, not sharpness, and cannot buy more without a new source.
- Hotspot coverage is **226/226 pages** across the current brochures, so
  crop-per-product is viable nearly everywhere.

---

> **Backfill note (2026-10-08).** §52–§56 were written on 2026-10-08 from the
> session records, commit messages and production measurements of the work
> they describe. Nothing was appended between §51 (2026-08-02) and that date.
> §57–§58 are July sections recovered from the never-merged
> `docs/feasibility-roadmap` branch. They were numbered §31/§32 there, which
> main had since used for Browse.

## §52 · Noon's payload moved to TanStack; the parser followed (2026-08-01)

### The symptom

Noon returned zero results for every query. The page itself served fine all
along.

### The cause

minutes.noon.com had left Next.js, whose RSC flight sat in
`self.__next_f.push(...)`, for **TanStack Start**. TanStack streams a
**seroval** payload inside `<script class="$tsr">`. In that payload:
- keys are unquoted;
- repeated values are hoisted into `$R[n]=` back-references.

So `JSON.parse` can never apply. The old parser found no marker, rebuilt 0
bytes, and reported `no products parsed (flight 0b)`.

### The fix

`serverless-connector/src/providers/noon.js` now reads the seroval stream
directly. `noon.test.mjs` (21 assertions) pins:
- the format;
- the multi-buy nesting that reuses `sku` + `title`;
- the parse-break error.

Verified on 7 live pages, EN/AR, grocery and non-grocery (88 products for
`milk`, prices matching the rendered grid).

### What not to re-derive

- **Cookies and location are not needed.** The cookieless page carries the
  whole catalogue. An early "needs `x-whoami-*` cookies" reading was a
  measurement error: it grepped a quoted `"sku"` against an unquoted
  payload.
- **The `/_svc/catalog/*` JSON API is not an alternative.** It answers
  `Area not serviceable` without zone headers that exist only in Noon's own
  server tier.
- **Testing gotcha:** Node's `fetch` gets a Cloudflare challenge from Noon;
  curl and the deployed Worker do not. Fetch fixtures with curl, then run
  them through the module with a stubbed `fetch`.

### Lineage lesson

The first deploy (`dcca4785`) came from an uncommitted tree, and the file was
edited again that evening, so its source was unrecoverable. Alignment came
from REDEPLOYING from committed source (`4f65415` → `f4f5eb7a`, bundle
verified byte-identical), not from claiming a match. An uncommitted deploy is
reproducible only until the next edit.

## §53 · The per-item "each" price (2026-08-03)

### What it is

`offer.eachPrice = { value, pack }`, for example "0.85 SAR each" for a
12 × 23 g pack. It answers "what does one cost", where `unitPrice` answers
"which is better value". It is display-only: it never ranks, groups, sorts or
alerts.

### The one rule

`each = unitPrice.value × (reference.quantity / pack)`. **Never
`price / pack`.** The two are numerically identical, and that is exactly why
the value must route through the v4 `reference` (§50):
- every existing refusal propagates for free;
- the two figures on a card cannot disagree;
- no new denominator enters the model.

### Seven gates

`lexicon/comparableQuantity.js eachPriceFrom` requires all of:
1. a reference;
2. discrete selling;
3. pack > 1;
4. measure or count evidence;
5. not heterogeneous;
6. printed ≡ canonical;
7. not a set.

Measured twice on all 74,173 priced offers, at design time and on the shipped
code: **6,507 offers** (16.1% of unit-priced).

### Three findings that changed the design

1. **A multi-buy veto is the wrong instrument.** It both over-reaches and
   under-reaches:
   - Over: `2 + 1 FREE` → pack 3 is correct.
   - Under: 270 winners carry the bonus in the SIZE field.

   What genuinely breaks is the heterogeneous bonus, `2 x 650ml + 400ml
   FREE`. So `packageSize.js` gained a `heterogeneous` flag. The connector
   is the whole rule: `+` adds, `/` alternates.
2. **`package_type` is null on 67% of qualifying offers.** A name-token
   fallback (`set|kit|طقم`) backs it up. This is admissible only because it
   is a REFUSAL: being wrong withholds a price and never invents one. Use
   Unicode lookarounds, not `\b`, which is ASCII-only.
3. **Do not pass `packageType` into `resolveComparableQuantity` on the read
   path.** Doing so flips `sellingMode` on bagged offers, a real change
   hidden behind an additive one.

### Four card paths

The app had three card renderers that drifted:
- summary;
- results grid;
- brochure sheet. The viewer deliberately does not import `compare.js`.

The formatter moved into `match.js`, the one module all three reach. Browse
is a fourth path with its own engine projection. It now serves `eachPrice`
but deliberately NOT `unitPrice`: its queries omit `search_text`, which
changes 0 each-prices but 1,488 unit prices. A test pins that divergence.

### Shipped

- Engine `713556e` + `4bf6f91` (Worker `8d62ba8c`).
- Frontend `700f932` + `9401d77` + `001f236`, verified live on the Palmolive
  6 × 120 g offer: `22.21 SAR/kg` + `2.67 SAR each`.

### The free QA oracle

A fabricated pack is invisible in SAR/kg and glaring in SAR/each. The
feature exposed three already-wrong unit prices. One was the
truncated-size bug in `parseSize` (name + sizeHint concatenation fabricates
a pack); it was filed separately.

## §54 · One model, one key pool, and the unpriced flyer products (2026-09-24)

### Unpriced D4D records

From 2026-09-16, and in bulk from 09-22, D4D published new flyers' records
with `price` = `"0.000"`. A raw-payload probe proved the price is absent
from:
- the item fields;
- the embedded JSON;
- the top-level HTML;
- the leaflet coordinates;
- the product-page JSON-LD.

It is not hidden anywhere; do not hunt for it again.

The design shipped that day:
1. D4D product + crop → a `price_pending` row at ingest.
2. `/brochures/hotspots` serves it at once, with a null price.
3. A Ministral 14B price fallback reads the crop. Acceptance needs two
   agreeing readings, plus a check that the D4D description prints that
   price.
4. An accepted price becomes a normal `offers` row (same id,
   `price_source='vision'`).

Clickable spots went from ~446 to 13,733 / 13,755 (99.8%). The frontend shows
a blank price row until a price exists (`c421785`); Add is disabled without a
price.

### One model

User directive: "we have one model mistral 14 all old models are retired".
Every chat-model path now sends `ministral-14b-2512` (`8985bc9`):
- `DEFAULT_MODEL`;
- both selector tiers;
- the pool labels.

The prompt is still the frozen Verbatim Prompt (sha256 `e643b2a1…`). Ministral
requests omit `reasoning_effort`, which returns 400.

All Mistral secrets now feed ONE shared pool (`3821a23`).

### One reading publishes

A Stage 1 read is served at once if it passes three checks:
- a name;
- a verdict that is not rejected;
- corroboration ≥ the floor.

Stage 2 became a later RE-CHECK, not a gate (`9d69c7f`). It fills a missing
brand, size or Arabic name when the English name agrees, and removes nothing
(`8e6e789`).

The price fallback's agreeing reading is committed through the normal
Stage 1 path, so a crop is never read twice (`53d9757`).

### The minute window

Measured live: Mistral's limit is **30 requests per key per FIXED wall-clock
minute**. The window resets at hh:mm:00, with no Retry-After header. The old
code parked a 429'd key for 1.5–3 s and knocked on a closed window again.

Now a 429 parks the key until the next :00 (`2ec539c`). A key whose reply
shows the window nearly spent parks early. A 402 key stays retired for 6 h.

### "The key works, then stops"

This was never a key fault. Three local price-drain loops ate the whole
60 requests a minute. The drain moved INTO the engine, as
`PRICE_FALLBACK_LANES` = 3 lanes on the minute tick, each leaving
`PRICE_FALLBACK_RESERVE` = 6 requests per key per minute for the other
callers. A 429 there costs no attempt. 76 items had been rejected for
`transient: mistral 429`; they were reopened.

### Lineage

Production version `1c2b2889` (2026-09-10) had been deployed from an
uncommitted tree. It was committed byte-for-byte as
`production/2026-09-10-snapshot` (`4f82610`), and the work went onto
`claude/unpriced-hotspots-deploy`. `main` stayed stale until §56.

## §55 · Workers Paid, Run All hand-off, and the local OCR track parked (2026-09-26 → 09-30)

### Workers Paid

The user upgraded to Workers Paid, so the engine stopped being shaped around
Free-plan limits. Paid gives:
- 30 s CPU by default, up to 5 min via `[limits] cpu_ms`;
- **10,000 subrequests per invocation, D1/R2 calls included.**

Cloudflare documents 32 service-binding calls per request, but 36 and 48 SELF
calls both worked.

**CPU, measured by live tail (~250 invocations, 0 over the limit):**

| Path | CPU per invocation |
|---|---|
| Verification offer | 15–23 ms |
| Price lane | 80–150 ms |
| Resolve 25 | 89 ms |
| Store ingest child | p50 551 ms, max 2.06 s |

Everything is I/O-bound.

**Changed in `bb777a7a`:**
- `cpu_ms = 300000`;
- `collectD4dStore` loops checkpointed 60-page hops within a 45 s budget;
- the background drain batch went 1 → 4 (112 offers a fire);
- `RESOLVE_LIMIT` went 25 → 200;
- `computeStoreRows` reads flyers concurrently (overview 12.5 s → 1.65 s).

### Run All false failures

Ops "Run All Stores" returned 17 × "did not complete within 2 invocations",
although every child succeeded. The cause: `dispatchIngest` split the 48-call
SELF budget evenly (2 per store), and an unchanged 137-page flyer needs ~18
hops.

The fix (`c7fe858a`):
- the budget is shared;
- a store still advancing when the budget runs out is HANDED OFF to the
  `*/2` resume cron, instead of throwing;
- PUBLISHING counts as in progress.

After the Paid changes, Run All published all 18 stores in 111 s with 0
hand-offs.

A second bug sat in the same code. The price drain writes 3 store-less
`ops_runs` rows a minute, which pushed every store's last OK and FAIL out of
the newest-300 window. Ops now reads per store and per action
(`latestByStore`, `list({ action })`, two indexes, migration applied).

### Grand Hyper → Mkhazin

At the user's request, Grand Hyper was retired: D4D had listed only its
expired flyers since late August. Mkhazin (`mkhazin-supermarket-2872`)
replaced it (frontend `6139c95`). Its D4D record is in
`docs/FEASIBILITY-VALIDATION.md`.

### Key audit (09-30)

- Alive: two keys.
- `402 billing_api_budget_exhausted`: three keys. That is a spending cap the
  user can raise.

ANY error now fails over to the next key at once: 5xx, capacity, network, or
an unusable reply. The failing key rests 15 s and is never retired. Crop
errors are excluded.

### PaddleOCR-VL, local (09-25 → 09-26) — PARKED

The local OCR track (PaddleOCR-VL 1.6 Q4 on llama.cpp Vulkan, laptop iGPU and
AMD WX 2100) reached its accuracy goal. "Rule F" is a strict 7-read vote that
abstains on two-offer tiles. It scored:
- 95/0 fresh;
- 95/0 hold;
- 98/0 on a held-out 100.

That is 288/300 right and 0 wrong, at ~26 s per crop with early stopping.

It also corrected five Mistral "truth" labels, where Mistral had taken the
struck price over a giant-digit price.

It is **parked**, not adopted:
- 26 s per crop on one laptop cannot carry the weekly catalogue;
- the WX 2100's driver kept crashing on work→idle→work power transitions,
  and that was still unresolved;
- it has no path into production.

The 2026-10-08 plan (G9) found that since Oct 1, D4D prices more than 99% of
its records itself, and what remains is a validator question, not a reading
problem. Reopen this track only if D4D stops pricing again.

### Lineage, again

Live `bb777a7a` was deployed from the `engine-deploy` worktree with 19
uncommitted files plus the unpushed `2ec539c`. §56 committed it.

## §56 · The 2026-10-08 executive plan: sound base, then throughput (2026-10-08)

### The audit

A whole-project read produced `EXECUTIVE-PLAN-2026-10-08.md` (desktop,
outside both repos). The user's instruction was: "work according to your
recommendation .. dont ask my approval handle it yourself".

Three limits were held deliberately:
- no spend changes (Mistral caps untouched);
- no irreversible deletions (secrets, backups, desktop data);
- no local benchmark data pushed to GitHub.

### Phase 0: production you can name

- **The tree production runs, committed.** `2c3317a` is engine `bb777a7a`;
  `5968d44` is connector `d0e80681`. Main was merged into the production
  lineage keeping production's tree (`8af6523`). Engine `main` now IS
  production.
- **`deploy.mjs` (`665a0d4`)** refuses:
  - a dirty `brochure-engine/`, untracked files included;
  - anything that is not pushed main;
  - a failing suite;
  - a borrowed wrangler.

  It stamps `--message "<sha> <subject>"`. `package-lock.json` pins
  wrangler 4.124.0. `.gitattributes` keeps the frozen prompt record LF, so
  `enrich.test.mjs` passes on a Windows checkout.
- **Watches broken since 2026-09-21, fixed.** Two causes:
  1. The connector answered "no match" with **HTTP 502** ("No strategy
     returned results."). Now any strategy that completes with `[]` is a 200
     `{ count: 0, empty: true }` (`a8a1b2e`).
  2. A market round would not finish until all 7 stores answered, so 5
     watches retried every minute for the whole 6-hour slot: 360 attempts,
     ~25k needless searches a day. Now the round accepts the stores that
     answered after 15 attempts, marked `partialCoverage` (`83a1945`). A
     partial answer may alert but never re-arms a watch. The frontend
     now shows "no matches" instead of "unreachable" (`24b08d4`).

### Phase 1: Vision throughput (G3)

**Measured before:**
- every Stage 1 and Stage 2 fire read 50 offers one after another
  (240–660 s), three fires an hour each;
- that used about 5% of the two keys' 60 requests a minute;
- 5,919 current offers had never been read, and only 46% were served.

**The caps:**
- The candidate queries clamped at 50, so the Paid capacity of 4 × 28 = 112
  never took effect. The clamp is now 200.
- `runDrainLanes` (scheduler.js) deals one fire's batches round-robin into
  concurrent sequential drains: 3 lanes for Stage 1, 2 for Stage 2 and the
  background jobs. Expiry-first order is kept. A lane that meets a spent
  minute window stops alone (`2adec9c`).
- Stage 1 also fires on the minute tick at :00/:20/:40, giving 6 fires an
  hour.

**Measured after.** Stage 1 reads per 10 minutes went from about 25
(15:00–16:50, ≈150/h) to 101–109 (17:00–17:40, ≈620/h). The ceiling is
670/h. Each fire took 112 offers in 3 lanes and ran ~575 s.

**Duplicate cron deliveries are real.** Two verification fires started 59 s
apart (16:45:05 and 16:46:04) and both selected the same 50 queue rows. The
cron path had no lease; it now takes `steady-verification` (`125c463`).
Every new periodic job since takes its own lease.

**The 21% "read but not served", explained.** Most of these offers fail
`business-acceptance-v4` for a missing `english_name`. Serving them means
generating a name, which is a guess. Left to the user (HANDOFF §11 D1).

### Danube's blank prices (G4)

The audit had found that 586 of 592 Danube rejections were
`current_not_in_description`. D4D's Danube descriptions carry no numbers
("danube الدانوب"), so the description check vetoed instead of abstaining.

Looking at the crops changed the conclusion. On single-tag crops the readings
are excellent. But many Danube crops hold several price tags, and nothing in
D4D's data tells the two kinds apart. "Abstain, then accept two agreeing
readings" would therefore misprice the multi-tag crops with confidence. The
rule was **not shipped**. Two options are left to the user (HANDOFF §11 D2):
- a validated "one price tag?" check;
- "price on flyer".

### Phase 2: CI, mirror parity, health digest

- **CI** (`d3952c0`, `80a849a`). Both repos run every unit test on push and
  pull request. Green on the first run.
- **Matcher parity** (`9ea8dcf`). `matcherParity.vectors.json` holds 7,207
  cases built from 394 real current flyer names and 130 queries, across all
  22 shared exports of `matching.js` ↔ `match.js`. It is byte-identical in
  both repos. Generating it found four drifts:
  1. The frontend's `parseSize` read the `x` in "Impex 6.5Ltr" as a pack
     multiplier (a 39 L six-pack). Fixed in the frontend (`307535b`, a pack
     multiplier must directly follow the size).
  2. Arabic-Indic digit folding in `normalizeText` and
     `canonicalMatchText`. Pinned as a known divergence.
  3. Single-letter tokens in `queryTokens` / `matchStage`. Pinned as a
     known divergence.

  Items 2 and 3 change which products match a search, so they wait for a
  decision.
- **Daily health digest** (`5fdb399`). At 05:00 UTC, under a
  `daily-digest` lease, `ops/digest.js` sends one ntfy message. It names:
  - stores that are not OK/PUBLISHING, with their errors;
  - Vision served below 95%, with an unread ETA at the measured rate;
  - incomplete watch rounds;
  - fewer than 2 usable keys.

  Missing inputs never invent problems. `GET /__ops/api/digest` previews it;
  `POST` with `confirm` sends one now. `NTFY_TOPIC` was set the same day.

### Phase 3 (part): weekly D1 export (G8)

The only database copies were two hand-made desktop dumps from August, and
D1 Time Travel reaches back only 30 days. `backup.js` (`2b340ca`) now
exports the database to R2 every Sunday from 02:00 UTC:
- every table, paged by rowid into 2,000-row JSONL parts, 12 parts a minute
  under a `d1-backup` lease;
- the derived FTS tables skipped;
- each CREATE statement and every index kept in the manifest;
- the newest 8 complete sets kept. Rotation never touches an unfinished
  set or another prefix.

`restore-d1-backup.mjs <date> <dir>` rebuilds `restore.sql`, rowids
preserved, for an empty database. A missing `active.json` also starts an
export, so the first one ran at deploy.

### Deferred, on purpose

- **The G8 removal pass** (retired Recovery code, OCR escalation, legacy
  pools, `price_points`, the `/prices` V1 fallback, superseded docs) is
  planned for month 2. It was too risky to stack on the same day's
  deploys.
- **Desktop data (~3.5 GB)** was not deleted. The user can archive it.
- **Mkhazin** is on probation, 1 of 4 weeks (HANDOFF §11 D3).
- **`docs/FEASIBILITY-VALIDATION.md`** had lived only on an unmerged branch.
  It moved onto main with that measurement.

## §57 · ClicFlyer feasibility study — CLOSED, not adopted (2026-07-05)

> **Status:** Investigation complete. **Decision: do NOT adopt ClicFlyer** as an
> ingestion source under the current architecture ($0, Cloudflare-Worker-only,
> low-maintenance personal tool). No code written; D4D remains the foundation.
> This section supersedes the old ClicFlyer rejection reason in §12.B (which was
> based on a wrong diagnosis). Read this before ever reconsidering ClicFlyer.

### 57.A What was investigated
Whether ClicFlyer (`clicflyer.com` / `api.clicflyer.com`, GCC offers aggregator,
Android app `main.ClicFlyer`) can **independently** power Super Search — i.e.
fully replace the D4D ingestion path (brochure discovery + page images +
structured offers + prices + retailer metadata + validity), executed from a real
Cloudflare Worker at $0. Three fronts examined, each with live evidence:
(1) the previous report's rejection reason; (2) the HTML/web-app path;
(3) the official mobile API (via APK reverse-engineering + live requests).

### 57.B What was proven (evidence-based)
- **The old rejection reason was wrong.** The 503 was NOT an IP/WAF block: a bare
  request 503s, but the SAME residential IP with normal `Accept`/`Accept-Language`
  headers → 200; Googlebot/Bingbot UAs → 200; a US datacenter fetch → 200. The 503
  is a crude missing-header load-shed (`Server: Kestrel`, "backend overloaded"),
  trivially defeated with browser headers.
- **The HTML path's data is real and complete.** With correct headers the web app
  serves, via an ASP.NET anti-forgery (`__RequestVerificationToken`) flow that
  mirrors D4D's CSRF pattern: `POST …/Retailers/GetFlyerOffersNew` (per-product
  offers w/ `real-price`+`grey-cross-text` old price + `% off` + validity;
  Lulu `totalpageoffer=1275`), `GetFlyers` + the flyer viewer (full page-image set
  `cdn.clicflyer.net/appimages/flyerpages/flyerprocessing_<id>_<N>_compressed.webp`,
  ~80 pages), absolute dates ("Valid Till Jul 07, 2026"), bilingual EN/AR by URL
  segment, and stable numeric retailer ids (lulu=8, panda=2, carrefour=1, othaim=5,
  tamimi=6, danube=12…). Coverage is broader than D4D (adds al-sadhan, bindawood,
  alraya, pharmacies). Offer names are cleaner brand+product titles than D4D OCR.
  No tap-polygons (only an offer→page number encoded in the crop id).
- **The HTML path is CLOSED from a Cloudflare Worker.** A throwaway probe Worker
  was deployed to `*.tamamoooo.workers.dev`, ran the full flow from Cloudflare's
  edge, and was deleted. Every `www.clicflyer.com` / apex request (all paths incl.
  static `robots.txt`/`sitemapen.xml`, both FR and GB egress colos) → **302 loop to
  `/Home/Error`** at a Cloudflare edge. Residential and generic datacenter get 200;
  only Cloudflare-Worker egress is trapped (the app zone is a Cloudflare zone whose
  redirect rule fires on Worker subrequests, which are forced through that edge;
  ordinary users resolve straight to the Azure origin and never hit it).
  `cdn.clicflyer.net` (images) and `api.clicflyer.com` ARE Worker-reachable (200).
  Headers/sec-fetch/UA variation does not help — it is IP/ASN-scoped, not header-based.
- **The mobile API is a data superset — behind a bespoke encrypted-credential gate.**
  From the APK (v10.5.3, 8 DEX, no app-native crypto `.so`): base
  `https://api.clicflyer.com/api/v2/ClicFlyerAPI/<Action>` (+ `Account`, `UserAPI`).
  All ingestion needs exist as endpoints: `GetFlyersWithBanner`/`GetHomeRetailers`
  (discovery), `GetFlyerPages` (page list), `GetFlyerOffersSort`/`GetOfferDetail`
  (products+prices), `GetRetailerStores`/`GetRetailerDetailsById`/`GetStoresByFlyerId`
  (retailer metadata), `GetCountries`/`GetCitiesByCountry` (geo). The host is
  Worker-reachable and returns JSON to anonymous clients on at least one endpoint
  (`AddDeviceToken` → 200 JSON). BUT data endpoints require a **JWT** from
  `POST api/v2/Account/Token` (the `GuestLogin`→`GenerateJWToken` path — anonymous,
  no user credentials). That token requires an RSA/AES-GCM **encrypted credential
  blob** carrying `DeviceId`+`UniqueId`(+shared `ApiKey`): a shotgun of every
  plaintext header/query/body name for DeviceId/UniqueId returned a byte-identical
  `{"code":400,"message":"Device Id and Unique Id not found."}`, proving those live
  inside the encrypted payload. Confirmed app-owned crypto:
  `AsymmetricEncryptionUtil.encryptWithPublicKey` (embedded RSA public key
  `MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEA2S5Dp65m…`), `AesGcmUtil`/`AESEncryption`,
  `KVConstants`, validated server-side via Azure Key Vault
  `kv-liveclicflyerapp.vault.azure.net/keys/LiveApiKey/decrypt` (versioned
  `api-version=2025-07-01`). No per-request HMAC interceptor
  (only `DynamicBaseUrlInterceptor`+`RetryInterceptor`); Play Integrity strings are
  ads/Play-Core library artifacts with **no** binding to the ClicFlyer API.
- **Device identity vs login (settled).** DeviceId/UniqueId is a device/guest layer
  BENEATH user auth (`GuestLogin` interactor is distinct from `Login`/`SocialLogin`/
  `Register`/`UpGradeUserInfo`; identity generated client-side via `randomUUID`/
  Firebase `InstallationId`). Login does NOT satisfy it and cannot bypass it — every
  authenticated session rides on the same device-scoped, encrypted-credential JWT.

### 57.C Assumptions disproven from the previous investigation
1. "ClicFlyer WAF-blocks non-residential/datacenter IPs (503)." → FALSE. 503 = a
   missing-header load-shed; datacenter and residential both get 200 with headers.
2. Implicitly, "there is no machine-readable path." → FALSE. Both a CSRF-style HTML
   API and a full mobile JSON API exist and were mapped.
3. The bottom line ("not usable from a Worker") happened to hold, but for a
   **completely different, now-precisely-identified reason** (a Worker-egress 302
   trap on the web zone; an encrypted-credential gate on the mobile API), and it
   was too broad — it missed that the CDN and mobile-API hosts ARE Worker-reachable.

### 57.D Why the project is NOT adopting ClicFlyer (under current constraints)
- **HTML path:** closed from Cloudflare Workers (302 trap, IP/ASN-scoped, not
  header-fixable). The only workarounds — a non-Cloudflare egress/proxy — break both
  the $0 rule and the Worker-only architecture.
- **Mobile API path:** data is reachable in principle, but the **sole** access door
  is a deliberately-engineered client-side encrypted-credential handshake (RSA +
  AES-GCM, server-validated via a rotatable Azure Key Vault key). Using it requires
  extracting the vendor's shared secret and reimplementing that cipher to **forge**
  the app's credentials — an adversarial, brittle, maintained anti-abuse control that
  can be rotated at will (one Key-Vault rotation kills ingestion with no notice).
  That is the opposite of a simple, honest, low-maintenance personal tool.
- **The investigation stopped INTENTIONALLY at the authentication layer.** No attempt
  was made to reproduce, forge, or bypass the credential-encryption mechanism. The
  stop was a deliberate boundary (do not build a circumvention of an access-control /
  anti-abuse measure), not merely a tooling limit.

### 57.E Do-not-reopen guidance
Do **not** re-investigate ClicFlyer unless there is genuinely NEW external evidence:
(a) ClicFlyer publishes an **official/partner API** (documented auth, ToS-permitted);
(b) the **project constraints change** (a paid non-Cloudflare egress/proxy becomes
acceptable, i.e. the $0 + Worker-only rules are relaxed); or (c) ClicFlyer removes the
web-zone Worker-egress block AND the mobile encrypted-credential gate. Absent one of
those, the answer is settled: **not viable; D4D stays the foundation.** All raw
evidence (APK, DEX strings, request/response captures, probe-Worker outputs) lived in
the session scratchpad and is not committed.

---

## §58 · Expansion roadmap + evidence-based feasibility investigation (2026-07-06)

> **Status:** Complete. Produced two **living** engineering docs, now preserved in
> [docs/](docs/) (`docs/EXPANSION-ROADMAP.md`,
> `docs/FEASIBILITY-VALIDATION.md`, indexed by `docs/README.md`). No connector code
> written — this is planning + validation. Establishes the rule that future
> retailer decisions cite FEASIBILITY-VALIDATION.md, not assumptions, and that
> future investigations update these files in place rather than forking new reports.

### 58.A What was produced
1. **EXPANSION-ROADMAP.md** — a 12-month plan covering ~29 candidate retailers/
   platforms with the full attribute set (category, coverage, catalog size, search
   capability, PDP, pricing/image/promo/brochure availability, auth, bot protection,
   API, complexity, connector strategy, maintenance, feasibility + user-value
   scores), Tier 1/2/3 classification, an effort×impact roadmap, the platform
   multipliers, explicit "not worth integrating" rejections, and a "Future
   Opportunities" feature backlog (loyalty, coupons, cashback, price guarantees,
   wishlist sync, stock, location-aware pricing, barcode/voice search, AI assistant,
   recommendations, basket optimization, cheapest-complete-basket, price
   intelligence, deal detection, flyer-OCR/`deriveNames`, notifications, seasonal
   prediction).
2. **FEASIBILITY-VALIDATION.md** — replaced the roadmap's *theoretical* scores with
   *measured* evidence for every Tier 1/2 candidate.

### 58.B How feasibility was actually tested (the method that matters)
The decisive question is **Worker-egress reachability** — does a source behave the
same from a Cloudflare datacenter IP as from a browser? Residential `curl` cannot
answer it (the ClicFlyer trap: residential 200, Worker 302-loop). So a throwaway
probe Worker was run via `wrangler dev --remote` (egress from real Cloudflare
edge, verified egress IP `2a06:98c0:3600::103`; `redirect: manual` to catch
302-loops), and every candidate was probed from **three vantages**: CF edge,
residential `curl` (KSA IP), and `WebFetch` (third network). The probe was
**validated against controls first**: ClicFlyer reproduced its documented
`302→/Home/Error` Worker-block exactly, and Panda returned JSON — so its verdicts
are trustworthy. The wrangler session was stopped afterward; the probe scripts and
captures lived in the session scratchpad and are not committed.

### 58.C Evidence-based results (superseding the roadmap's guesses)
- **✅ Build (measured product data from the edge):** **Jarir** (897 KB SSR search,
  SAR+price fields), **Nahdi** (421 KB SSR, JSON-LD products; opens pharmacy),
  **Spinneys** (994 KB SSR, 41 price / 327 image hits), **Mumzworld** (Next SSR,
  prices+images; opens baby), **Salla platform** (live store `store.alshifahoney.com`
  edge-200, 168 product refs + JSON-LD on a uniform theme — the SME multiplier
  validated).
- **🟡 Investigate (reachable; one browser network trace away):** Othaim online,
  eXtra (Unbxd), GoldenScent (Algolia), Nana (Frappe `/api/method/*`,
  delivery-marked-up price caveat), Nesto (Angular API lazy-loaded), and **Zid**
  (platform NOT independently probed — repeat the Salla probe before committing).
- **🔴 Skip (high-confidence blockers):**
  - **Carrefour online (6→4):** every path incl. every `/api/…` returns an identical
    53-byte `<p></p>` shell (residential too) — a JS-minted-token gate, no clean
    endpoint. Stay flyer-only (D4D coverage already exists).
  - **Al Dawaa (6→3):** connection refused/failed from all three vantages (edge 523,
    residential 000, WebFetch ECONNREFUSED) — TLS/JA3 bot protection a Worker can't
    forge.
  - **Landmark / Home Centre + Babyshop (6→2):** Cloudflare managed-challenge 403
    from the edge vs 200 + full HTML residentially — a confirmed ClicFlyer-class
    Worker-egress block.
  - **Bindawood (6→3):** web origin dead (CF 1016), `bindawood.com` on a GoDaddy
    parking IP — app-only; Danube (same holding) already covers it.
  - **Al Sadhan (5→2):** `alsadhan.com` 301-redirects to Gmail — no storefront.

### 58.D Findings that reshape the plan
- **Two roadmap assumptions were broken by evidence:** pharmacy cannot launch as a
  Nahdi+Al Dawaa comparison (Al Dawaa blocked → Nahdi launches solo, validate
  Whites/United as the partner), and the "Home+Baby in one Landmark connector" idea
  fails at egress (Mumzworld now carries Baby alone).
- **A second platform multiplier emerged:** a **hosted-search cluster** — Nahdi,
  Mumzworld, Spinneys, GoldenScent all run **Algolia** and eXtra runs **Unbxd**
  (public CDN search APIs, unconditionally Worker-reachable, clean JSON). A
  "scrape app-id/key → query the index" helper amortizes across five+ retailers,
  alongside the Salla parser and the existing D4D flyer multiplier.

### 58.E Governance established
- **Authority:** FEASIBILITY-VALIDATION.md is the source of truth for build/defer/
  skip decisions; where it and the roadmap disagree, the validation file wins.
- **Maintenance:** future investigations **update the two docs in place** (edit the
  row, bump the score, add a dated line to the validation revision log §8) and never
  fork new disconnected reports; a prior conclusion is **not overwritten without new
  evidence** — it is superseded with a record of what changed. HANDOFF §12 points at
  all of this.

## §59 · Performance, reliability and optimization brief (2026-10-09)

### The brief

The user's brief (Priority High) asked for, in order: price monitoring and
alert reliability; efficient use of all five Mistral keys with no duplicate or
idle work; Vision that never re-reads a validated product; store policies
(Danube **preserve**, Arabic-only **allow**, Mkhazin **keep evaluating**);
lightweight Cloudflare logging; ntfy push **off** with every internal record
kept. "Use your recommendation as my choice for this task." Engine
`be36a03` (version `5239e508`), `877412b` (`c82fb6b9`), `4a13c29`
(`e8740ac5`) and `fba1144` (`48a50a79`), all deployed 2026-10-09 through
`deploy.mjs`, between drain runs.

### Measured before (24 h to 14:47 UTC)

- **Stage 2** ran 71 fires and 1,844 SELF children: **7,239 paid re-reads**
  (3,942 verified + 3,297 unmatched), ~302 an hour. Of the queued rows,
  **2,911 were already served** — their re-reads could change nothing.
  Failed rows looped up to 10 reads (an Arabic-only read had a null
  fingerprint, so two reads never matched).
- **Coverage:** 14,386 current offers with a crop; 11,235 served (**78.1%**);
  3,150 read but unserved, 1,344 of them past any re-read.
- **Stage 1:** 60 fires, 4,652 reads; the queue is now empty between drops.
- **Watch rounds:** 2026-10-09-AM 7/7 and 2026-10-08-PM 7/7 complete
  (after the 10-08 fixes); 2 alerts in 24 h.
- **Keys:** all five live, independent (each its own 30 a minute) = 150 a
  minute. Only the `medium` pool balanced, by stale percentages; the others
  were primary-preferred, so every concurrent child started on key #1.
- **Schedule:** `0 6 * * 2,3,5` fired **Mon/Tue/Thu** in `ops_runs`
  (Cloudflare counts Sunday = 1), not the documented Tue/Wed/Fri. The
  2026-10-06 (Tue) editions were first seen Thursday 10-08.
- **Load:** `wrangler tail`, 14 minutes idle: ~1.6 invocations a minute,
  0 log lines, 0 exceptions, 0.9 s CPU in total.

### What changed

**Monitoring (priority 1).** A scheduled round's alert id is
`a_<watch_run id>_<target|close>`; `insertAlert` is `INSERT OR IGNORE` and
reports whether a row landed, and only a landed alert is pushed. A round that
re-runs — lease expired mid-check, retried child — records nothing twice; a
different type in the same round still lands; manual checks keep random ids.
The watch-run dispatcher is NOT time-capped on purpose: its 2-minute D1 lease
already re-claims a hung round, and a cap could cut a slow market-wide sweep
short. (`watchAlertIdempotency.test.mjs`, 13 checks.)

**Push off.** `NTFY_PUSH = "off"` (wrangler.toml `[vars]`) builds no
notifier; the secret stays, so re-enabling is deleting one line. The 05:00
digest is recorded every day as a `cron:digest` ops row
(`runDailyDigest`); `/__ops` shows Notifier **DISABLED** (excluded from the
health score); the manual digest send answers 409 with the reason.

**Arabic-only (D1 → allow).** `business-acceptance-v5`: the mandatory
condition is `product_name` = an English name OR a validated `name_ar`.
Nothing is generated. `validatedExtractionCorroboration` admits an S3-accepted
`name_ar`; the Stage 2 fingerprint and identity comparison handle a nameless
English side; the human review processor knows `product_name`. The serving
gate and every frontend path already fell back to `nameAr`.

**Stage 2 only when due.** `STAGE_TWO_DUE_SQL`: not served, or served from a
crop the offer no longer shows, AND fewer than 3 reads. A flag
(`verification/flag`) resets a row for a fresh read and quarantines the served
read; a flagged read is never re-judged back. A real bug found by the tests:
a quarantined row (corroboration NULL) evaluated `NOT PUBLISHED` to NULL and
was never due — fixed with `COALESCE`.

**Re-judge stored evidence.** Before any model call, the newest stored R2
read of the current crop is judged under the current rule
(`rejudgeStoredAttempt`) and committed with zero model calls. The backlog runs
automatically, once per acceptance version (`runRejudgeSweep`, cursor in
`ops/vision-rejudge-sweep.json`, every page audited `cron:vision-rejudge`),
including rows past the read cap since a re-judge is free. The ops
`verification/rejudge` action does the same on demand. (The local
`opskey.key` turned out not to be the production `OPS_TOKEN` — 401 — which is
why the sweep became automatic instead of a console call; no credential was
rotated.)

The first version ran one 200-row page inline in the Stage 2 coordinator.
Production measured it at once: 182 of 200 published, but ~3 s a row, so the
page held the coordinator 9.5 minutes before its paid drain, and the page
was never audited (the sweep's result spread the page report's numeric
`skipped` count, so `!sweep.skipped` read false). `4a13c29` moved it to the
`*/2` trigger, which is its own invocation and so shares no connections with
the minute tick. It runs under its own `rejudge-sweep` lease, 90 s and 4 rows
at a time a fire, with `status` instead of `skipped`. A deadline stops
*starting* rows, and the cursor is the last row started, so nothing between
pages is skipped. `exhausted` is the only end signal. It stands aside for a
watch round's first half-hour.

**Nothing waits forever.** Mistral calls (60 s) and crop fetches (30 s) are
time-boxed; a timeout is `transient` and fails over. Stage 1, Stage 2 and
resolution SELF children are capped at 5 minutes (`fetchSelfChild`): 8 min of
dispatching + 5 = 13 < the 15-minute cron limit, so the coordinator always
records its run and releases the lease — the 2026-10-08 dead runs. The test
caught an ordering bug: `abort()` rejects the fetch synchronously, so the
timeout error must be raised first.

**Balanced keys.** Every pool balances. A chain ranks keys by what is left in
the current minute (an earlier minute's window reset; only the monthly
allowance carries over, `longHorizonPercentage`) and starts at a random key
among equals; inside a chain it round-robins. Exhausted keys are re-probed
after 1 h (was 6 h).

**Schedule and logs.** `0 6 * * MON,TUE,WED,THU` (names, never numbers);
`cronNext` reads names; WED catches Tuesday drops a day sooner. Workers Logs
on at full sampling — the measured volume is far inside the 20M a month Paid
includes.

**Not changed, by decision:** Danube's price recognition (D2 → preserve);
Mkhazin (D3, probation continues); Stage 1 lanes stay 3 (the per-fire cap of
112 × 6 fires/h = 672/h binds, 620 measured, and the minute tick's 6
simultaneous connections are shared with the price lanes and watch dispatch).

### Measured after

Measured 16:44 UTC, after the sweep finished (16:43, 17 pages):

| | Before (24 h to 14:47) | After |
|---|---|---|
| Current offers with a crop served | 11,235 / 14,386 = **78.1%** | 14,236 / 14,386 = **99.0%** |
| Served Arabic-only | 0 | **2,917** |
| Read but unserved | 3,150 (1,804 due, 1,344 capped) | **150** (18 due, 131 capped, 1 claimed) |
| Already-served rows still queued for a paid re-read | 2,911 | **0** (never due by construction) |
| Stage 2 paid reads | ~302 an hour | **62 in 53 min (~70 an hour)** while the backlog drained; 18 due rows left, so ~0 until new offers |
| Model calls behind the sweep's publishes | — | **0** for 2,371 publishes |
| Stage 2 fire with the sweep inline | — | 11.6 min (9.5 sweep + 2.1 drain); now **2.0–4.1 min**, drain only |
| Sweep throughput | 0.35 rows/s inline | **1.0–2.2 rows/s** on `*/2` (90 s, 4 rows at a time) |
| Watch rounds | AM 7/7, prior PM 7/7 | **2026-10-09-PM 7/7 by 16:02:06**, 2 one-minute retries, 0 duplicates |
| Stage 2 provider limits / errors | — | 0 / 0 in 5 fires on the new code |

Paid reads are counted by `SUM(attempts)` on the queue: a paid read increments
it, a re-judge does not, and Stage 1 added no rows in the window (its queue
has been empty since 02:20). The PM round wrote no alert, correctly: alerts
are edge-triggered (`watch.isBelow`), and the one below-target watch (Nadec
milk at Panda, 4.17 vs 4.17) already alerted on 2026-10-08 and has stayed
below; its run line reads `below-target, alerted:false, notes:[]`.

Two production surprises, both handled:

- **A swallowed state read.** The 15:05 page left its state in R2
  (`startedAt 15:05`, cursor `alwafa:central:d4d:98029980`), yet the 15:25
  fire began a fresh sweep. The read had been caught as "absent". No row was
  skipped or judged twice, since settled rows are never listed again, but the
  totals lost 182 publishes. `fba1144`: a failed read now throws, and the fire
  answers `unavailable` and writes nothing.
- **A deploy mid-fire.** The 15:48 sweep fire was cut off by the 15:48:36
  deploy. Its lease kept the 15:50 fire out, and the 15:52 fire resumed from
  the 15:46 cursor: an interrupted run recovered exactly as designed.

**Search compatibility** (live `/offers`, 16:50): Arabic-only rows are found
by their Vision Arabic name, their English brand and generic words (`مايونيز
نور` → Noor 946 ml; `rana`, `مخلل` → the Rana pickle; `nadec`, `حليب` → the
Nadec 12×1 L). A spelling variant is not: `نادك` 36 offers, `ناديك` 28, `nadec`
88, and English-named rows show the same split. That is the existing
brand-alias vocabulary gap (Brand Lexicon, HANDOFF §11 TODO 0c), not a new one;
an alias set such as نادك/ناديك → NADEC is the fix, in both matcher mirrors.

Not measurable yet:
- the first `cron:digest` row with `push: 'disabled'` (05:00 UTC, 2026-10-10);
- Stage 1 admitting a new Arabic-only read at ingestion (needs new offers);
- per-key spread, because key snapshots stay in child reports, not in ops rows.

### Validation

- Suite: 90 test files green (new: `watchAlertIdempotency`, `drainTimeouts`,
  `visionRejudge`, `rejudgeSweepTick` — the last drives the real `scheduled()`
  handler; extended: key balancing, digest, status, store, acceptance).
- Recovery scenarios under test: re-run round (no duplicate alert), hung child
  (lane stops, report written), hung provider (timeout → next key), re-judge
  paging past the cap, flagged read never revived, sweep once per version,
  a sweep page cut short by its deadline (resumes, nothing skipped), a fire
  that starts nothing (never marked done).
- Production: both deploys stamped; schedule accepted by Cloudflare;
  `NTFY_PUSH=off` bound.

## §60 · Resource use and unit-price safeguards (2026-10-18; published)

The live audit found useful source text omitted from enriched-offer retrieval,
wording splits and unsafe quantity interpretations. The engine release retains
source and accepted response fields, threads stored size into ranking, uses the
Saudi validity date, rejects literal-null names and protects arithmetic for
body-weight ranges, alternatives and additive packs. Its production base is
`fba1144`; no database migration, new service or changed extraction prompt is
needed. Existing production already skips re-reading published current crops,
caps failed reads at three attempts and rejudges stored evidence for free. A D1
capture found zero current offers due, despite historical queued rows.

This frontend mirrors the tested wording and product-family changes. It also
preserves an explicitly withheld engine unit price in comparison, the product
sheet and reference-quantity calculations; older responses that omit the field
retain their fallback. The engine applies the same boundary to flyer watches.
The normal and canonical flyer comparison paths both carry the decision.

Validation: original diagnostic unit errors 7→2, with uncertain values withheld;
separate 32-image holdout 18/18 scored values preserved (14 exclusions), and
authored EN/AR query hits 35/64→51/64 through actual D1 store SQL in SQLite.
All 32 holdout shelf prices matched the images. References were assistant
annotations; this is not a catalogue-wide accuracy or precision estimate.
Matcher vectors agree on 7,207 cases, with the same 46 known divergences.
See the engine release report for raw fixtures, live SQL resource costs and
remaining measurement errors. Engine `87ebe3e` and frontend `54b7abd` were
published to main with passing CI. GitHub Pages deployment succeeded; live
HTML and the three changed frontend modules matched their source hashes.
Cloudflare version `09281311-fcd9-4a29-86a5-d348ae362df5` served the initial
engine release; live health, brochures, English/Arabic search and Browse
checks returned HTTP 200. Inspecting those responses found a further
slash-separated alternative-size denominator. The first fix (`f38e6fe`) was
blocked by a preservation test and never deployed. Engine `8fe94ac` fixes it
while preserving the proven per-packet count for `5 x 83g / 90g`; its 91-file
suite and CI passed. Final Cloudflare version:
`cceddc34-d611-44ee-8951-23649be342ab`. The existing frontend honors the
withheld value without another code change.

## §61 · Product identity in search and final offer admission (2026-10-18)

Searching strawberry previously ranked jelly, waffle and yoghurt as fruit.
Other offers matched engine source text but vanished in the frontend. The
matcher mirrors now recognize the measured product-head failures and narrow
Arabic/English wording and brand variations. Existing category evidence can
disambiguate a fruit-only transcription, and the exact baby-diaper aisle can
fill a missing diaper noun without asserting a count. A shared matching-only
projection carries existing names, brand slug, category and size into engine
staging, frontend admission and grid staging. Comparison identity checks keep
that same evidence. Display names, prices and the public payload shape stay
unchanged; the lowest-price contract still orders genuine matches by price.

The replay uses a frozen 12,972-row production catalogue with real store SQL,
engine handler, frontend admission, deduplication and comparators. Across 48
Arabic/English queries, no admitted/deduplicated count decreased. In the
targeted strawberry check, fruit in the first ten price-sorted flyer results
improved 7→10 (frozen fruit included); exact final target hits improved
32/60→53/60 available probes, with no previous success lost. References are
assistant annotations and development checks, not a blind global accuracy
estimate. Twenty-five original crops and a compressed reproducible catalogue
are stored with the engine's `benchmarks/search-quality-2026-10-18/REPORT.md`.

Validation: 92 engine test files, 15 frontend, 4 connector; 7,207 shared matcher
vectors with the same 46 pinned divergences. Opposite-intent and wrong-brand
checks protect explicit searches for the related products. No inference,
production data write, migration, architecture change or model switch was
needed. Five reference queries still miss their target; two further exact-id
misses are duplicate representatives. The report names these limitations.

Versioned imports keep the three changed matching modules coherent for cached
visitors; an isolated real Chrome check passed with old unversioned modules.
Engine SQL grouping also passed 118 exact result/order comparisons and live
read-only D1 probes, avoiding statement-size and repeated-synonym memory limits.
The measured SQL samples do not demonstrate a latency saving.

## 62. Search follow-up: observed brand reaches the client (2026-10-18)

The five residual reference failures were checked against their original flyer
crops. Exact script/wording bridges recover Gloria fruit cocktail, Langnese
honey and Panda hazelnut spread. The named spread remains distinct from dairy
and cosmetic cream. Compound wording keeps separate lexical words so a shorter
existing Nutella listing remains visible. Both matcher copies stay aligned.

The TRANDS mouse had its brand in the engine's accepted observation but no
client brand. The existing brand lexicon now resolves TRANDS. Servable enrichment
fills a missing existing brandSlug only from an exact known brand, preserving
existing values and leaving unknown strings unresolved. No field, product ID,
schema, stored observation or displayed name is added or rewritten.

Against deployed engine e0670b5/frontend aa2addc on the same 12,972-row snapshot,
exact final target hits improve 53/60 to 57/60. All 60 diagnostic queries retain
all previous final offer IDs. Names/prices/sizes/unit prices match across 2,331
common comparisons. The watch reference says سويز but its crop says Swiszone;
that unverified equivalence is not forced. Two remaining exact-ID misses are
duplicate representatives. These are development checks, not global accuracy.

Validation: 92 engine and 15 frontend test files; 7,207 unchanged shared vectors;
real Chrome stale-cache/module-graph check. Index import versions advance as a
unit. Evidence and reproduction: engine
benchmarks/search-followup-2026-10-18/REPORT.md. Model stays 14B; no inference,
production data write, migration or architecture change.

## 63. Preserve real variants during flyer deduplication (2026-10-18)

The 70% store/price/name overlap rule hid real equal-price variants. Eighteen
original flyer crops confirmed seven distinct pairs: coffee flavours, olive
colours, cotton-bud materials, Nutty Bites nuts, dishwash volumes, turkey forms
and knife-set counts. Each pair now keeps both cards; actual Oks scrubber and
assorted slipper copies still collapse. Differing Registry IDs alone were
rejected as a distinction: the verified slipper copies have fragmented IDs.

Deduplication now protects known brands and explicit stored item/pack sizes,
and keeps names with words replaced on both sides. Identical names and
compatible subset abbreviations still use the existing overlap threshold.
Some unresolved OCR variants can remain as extra cards; counts are not precision.

Baseline 4c8eee6 versus candidate: 71 frozen actual engine-response query sets,
no lost previously visible IDs, all nine inspected pair checks pass. All 16
frontend test files pass; matching vectors are unchanged. Real Chrome rendered
two flavours while collapsing a third copy, with stale-module simulation.
Index import versions advance together. Engine/API/schema/model/prompt remain
unchanged, with no inference or data writes. Reproduction and limits:
benchmarks/dedupe-2026-10-18/REPORT.md.

## 64. Arabic multipack denominator and package consistency (2026-10-18)

Six live offers printed Arabic ml multipacks but the engine pack grammar omitted
مل and used a single item as the denominator. Adding that exact unit fixes all
six observed prices: Saudia 18×200ml goes 149.95→8.33 SAR/L, Luna 99.75→5.54;
shelf prices stay unchanged. All six changed offers were visually checked.

Summary and product-sheet quantities now share an explicit-size-first projection
over the existing parser. Names can add counts only at the same item magnitude.
Ambiguous ranges, alternatives and compound sums have no invented single-size
label; accepted engine unit prices remain authoritative. A legacy compound with
no engine unit price is withheld. The index versions viewer/insights.js too.

Same 12,972-row catalogue: six unit-price changes, zero shelf-price changes;
532 package projection changes (339 withheld), not individually annotated.
Same 71-query comparison replay: no admitted-ID losses, only the two strawberry
milk language queries change their headline ID to the corrected cheaper offer.
93 engine / 17 frontend test files and 7,207 unchanged vectors pass. Real Chrome
verifies stale-module loading, summary/sheet package sizes and the prior grid
variant/copy control. Model/prompt/schema/architecture stay unchanged; no model
call, reindex or data write. Evidence: benchmarks/comparison-2026-10-18/REPORT.md.
# 2026-10-22 — Brochure evidence index

Read all 44,851 existing brochure offer records (44,069 Vision + 782 awaiting
Vision), and generated 29,374 observed brand/category/variety/package
combinations with source provenance. Added bilingual Space completion,
independent size/variety suggestion controls, an index explorer and a
reading-check helper. Assortments, unknown fields and conflicting readings do
not create precise combinations. Registry identities and stored Vision reads
remain unchanged. The compressed index runs in a dedicated browser Worker.
See BROCHURE-INDEX.md for coverage, tests and refresh instructions.

# 2026-10-23 — Keep package sizes bound to their selling price

The engine now rejects an unbound carton size when a different, cheaper pack
price is selected. Browse cache keys were refreshed so previous responses do
not retain the wrong quantity. Client regression coverage confirms that an
explicitly withheld size stays unknown in comparisons and product details even
if an old caption contains the carton size. All frontend unit files pass;
engine evidence is in benchmarks/price-size-association-2026-10-23/REPORT.md
in the shopping-connector repository.

## 2026-10-30 — Store and brand identity images

Replaced colored store indicators with local store logos in search, source cards and brochure headers. Browse now uses a generated local identity index instead of the small hardcoded logo set and product-photo avatars. The registry covers 873 brand entries: 513 sourced logos, 349 reconstructed marks and 11 explicitly created catalogue-name marks, with zero product-image fallbacks. Source URLs, product references, methods and prompts remain in the asset catalogue. DAVA and Pyary use their manufacturer marks; ambiguous catalogue names use neutral wordmarks. The release retains the current three brand ordering tabs.

Validation: all 23 test modules passed. Browser checks loaded all 873 brand images at widths 320, 390 and 1280 without JavaScript errors, broken images or horizontal overflow; all 21 store files were validated. Live Browse contained 869 active brands and none were missing from the identity index at release verification.

## 65. Value Watch — price monitoring v4 (2026-11-03)

**Asked:** "Price watch never works as expected." The user wants the alert on
time, for the same brand and the specific product, with value as the hunt
("12 cans at 50 is better than one can at 5"). They suggested that picking a
watch should start a background task that indexes and verifies, so there is
no false alert and no missed deal.

**What was wrong (measured on the 6 production watches):**
- **Size was not identity.** The 80 g and 185 g Tendrina tins matched each
  other, and the milk watch alerted at 1.25.
- **Pack count was not value.** A 12 × 1 L listing was compared per pack.
- **The v3 judge was cut off.** 12 of 22 replies ended at the token cap
  (236 of 369 answers lost), and the prompt found 41/60 true listings with
  10–12 false matches.
- **Retrieval missed whole stores.** Danube spells "مياه" where users type
  "مياة". Tamimi files the regular Pepsi can as "علبة" (English search only).
  Tamimi sometimes returns a blank page.

**Built (engine `fd218a4`, connector, frontend):**
- **Value Watch (`watch_track = 'indexed_value'`, the default).** The picked
  listing defines brand, line, type, variant and size per item. Any pack at
  any store or flyer counts, priced per item.
- **A background index pass.** It runs at creation via the minute tick, then
  weekly. It keeps a verdict per listing in `watch_listings`. Rounds at
  07:00/19:00 judge only new listings.
- **Deterministic rules first:**
  - size per item;
  - barcodes settled only by the reference, the anchor or the user;
  - conflicts: another brand, a two-product bundle, fat / freshness / dairy
    type / oil-vs-brine / oil, and a flavour on a plain tuna or milk-type
    reference;
  - each conflict also applies to same-barcode twins.
- **The judge (ministral-14b):**
  - a few-shot prompt;
  - the reference without its pack count;
  - one judgement per product;
  - **two votes per product**, where a match needs both yeses;
  - an **unsure is kept and never re-asked**.
  The last rule closes a real hole: a listing answered "unsure" was re-asked
  every round, and on the second ask it became a false "yes".
- **Size reading:**
  - size-first packs and "12×1 ل";
  - Tamimi's "330-355 مل" ranges;
  - cut-off replies salvaged.
- **Connector:** barcodes on listings, Danube's medial alef, Tamimi variants
  and stock.
- **Frontend:** the Alerts page lists every indexed listing (Verified / Not
  decided yet / Not this product). The owner overrules any of them, and an
  out-of-stock listing says so.

**Measured** (`benchmarks/value-watch-judge-2026-11-03`; 8 references, 2,505
candidates, 60 hand-labelled true listings, 1,060 same-barcode pairs):

| Method | Found | False matches |
|---|---|---|
| Rules only | 25/60 | 0 |
| v3 prompt, cap fixed | 41/60 | 10–12 |
| Few-shot, one vote | 59/60 | 1–2 |
| **Shipped path, 3 runs** | **58/60** | **0** |

The other 2 are kept as unsure, never rejected. Rejected after measurement:
- a one-sided diet/light marker (52 twin vetoes);
- holding "fresh" when the other side is silent (58 twin holds);
- line-word holds (232);
- the flavour rule on drinks (stores title plain Sprite "بنكهة الليمون");
- Mistral Medium ("retries exhausted").

**Shipped:**
- migration applied (additive);
- connector `5e4deb8b`;
- engine `120ec77d`;
- the 6 production watches rebuilt as Value Watches with guarded UPDATEs
  that keep id, owner, label, query, target and creation date. The 80 g
  watch dropped its v3 workaround wording "تندرينا 185", which searched for
  the other tin.

**First production index (2026-11-03, 03:14–03:16 UTC).** All 6 watches
reached "ready" on the minute tick:

| Watch | Verified | Not decided yet | Not this |
|---|---|---|---|
| Almarai full-fat milk 1 L | 18 | 0 | 62 |
| Tendrina soft 185 g | 4 | 2 | 74 |
| Tendrina 80 g | 6 | 1 | 73 |
| Tendrina sunflower 185 g | 3 | 5 | 72 |
| Nadec skimmed milk 1 L | 8 | 3 | 69 |
| Nova water 330 ml | 23 | 0 | 57 |

It fired four alerts, one per deal, each on a real per-item price under the
owner's target:
- milk at Prime: 49.95 for 12 = 4.1625/L (target 4.1667);
- Tendrina 80 g at Panda: 3.66 (target 6);
- skimmed milk at Amazon: 49.99 for 12 = 4.1658/L;
- Nova at Panda: 14.99 for 40 = 0.3748 (target 0.375).

**The assortment rule (engine `8d70fa8`, version `9705ea59`).** Checking the
index found one false match the benchmark could not see, because it is a
flyer offer: Tamimi's "GOODY TUNA, ASSORTED ITEMS, 80 - 95 GRAMS" was judged
"yes" twice for the 80 g watch. One price for a range of products does not
say the watched one is in it. The rule:
- **Triggers on** "assorted", "selected", "all types", "or", "متنوعة",
  "تشكيلة", "أصناف", "بأنواعها", "أو", or a choice slash such as "skimmed / low
  fat".
- **Verdict:** "Not decided yet" (`by: 'assortment'`). It is never a veto and
  never an alert; the owner confirms it in one tap.
- **Precedence:** it outranks a kept judge verdict, like the other
  deterministic rules.
- **Exception:** a reference that is itself an assortment ("Mixed Nuts",
  "مكسرات مشكلة") is left alone.
- **Measured:** it hits 11 online candidates, none of them a true listing,
  and 0 same-barcode twin pairs.

Tests: watchValue 104, watchIndex 89, full engine suite green at deploy.

**First scheduled round (07:00 Riyadh, 04:00–04:06 UTC), checked:**
- All 6 watches ran.
- Each judged at most one new listing (1 product × 2 votes); there are no repeated judgements.
- The Tamimi assortment row became "Not decided yet" (`assortment`), and so did two other assortment flyer rows (full-fat milk, skimmed milk).
- No alert fired again: each deal still points at the same deal key it alerted on.
- **Amazon failed once.** It answered HTTP 502 on the first pass for skimmed milk and Nova, and both have a verified Amazon listing. The round therefore recorded `provider-error` and re-asked only Amazon a few minutes later, instead of judging those deals on partial coverage. That retry's `counts.seen` (57–70) covers only the retry; every other store's rows still carry this round's `last_seen_at`.
- Lulu answers 502 to the Worker in every pass, as before.

## 66. Lulu blocked, not down + compact watch card (2026-11-03)

**Asked:** "find out what is wrong with lulu then fix it .. the product card
full of useless info .. make it as compact as possible extra info should only
appear if i hit the arrow".

**Lulu, diagnosed.** From the user's PC, Lulu's Akinon list JSON answers 200.
From a Cloudflare Worker it answers 403. A temporary edge probe (`wrangler dev
--remote`, deleted afterwards) read the body: Cloudflare's "Attention
Required" block page. That page came back for every path tried (`robots.txt`,
`/en-sa/`, the API), with or without our headers, while `example.com` loaded
from the same Worker. The API also answers 403 to cross-origin browser calls,
so the app cannot call it directly. Lulu's firewall turns away automated
traffic from Workers. That is the store's bot protection, and we do not work
around it (no proxies, no residential relays).

**What changed:**
- **Connector:** a provider refused by every strategy answers 403 with
  `blocked: true` instead of 502.
- **Engine:**
  - A blocked store is recorded as `blocked`. It is asked with one query, is
    not retried within the round, and never holds a round back.
  - It is asked again next round, so it returns by itself.
  - The watch list carries `storesBlocked`.
- **Search and Browse:** Lulu's chip reads "blocks online checks" in muted
  grey, not an error, and the app does not ask Lulu again for 6 hours.
- **Found in the 07:00 round:** a retry pass's counts had replaced the whole
  index's ("Tracking 1 verified listing" for 23). The counts now cover the
  whole index.

**The compact watch card.**
- **Closed, it is two lines:**
  - the product name, up to 2 lines (a one-line ellipsis had cut "185 جم");
  - the best price per item, the store, the target, and "N to confirm" when
    listings wait for the owner.
- **The arrow opens everything else:**
  - the status and what "the same product" means;
  - the pack price and what is tracked;
  - stores that failed or block us, and the settings line;
  - the "What is tracked?" and "Check all stores now" buttons, and Advanced.
- **Behaviour:** a card that needs a size answer opens by itself, and open
  cards stay open while the page repaints. The listings panel now opens below
  the buttons, not between them.
- **Measured:** on a 375 px phone the card is 92 px closed, down from 229 px,
  with no sideways scroll.

**Shipped:**
- connector `4a79987` (version `08f33966`, rollback `5e4deb8b`);
- engine `4a79987` (`8cdf6f12`, rollback `9705ea59`);
- frontend on Pages.

**Tests:** watchIndex 98, full engine suite 105 files, all frontend unit tests
green.

## 67. Browser checks for Lulu and Carrefour (2026-11-03)

**Asked:** after the Lulu diagnosis (§66) and a study of what a
Claude-controlled browser could reach: "Build it". That meant an on-demand
"check with my browser" for Lulu and Carrefour.

**What the browser can read (measured in the owner's Chrome):**
- **Lulu.** The Akinon list JSON (`/ar-sa/list?format=json&page_size=50`)
  answers 200 in the owner's session. One call gives Arabic and English names,
  brand, barcodes, size ("185 g"), price, regular price, stock and the link.
  It takes about 0.2–1.2 s.
- **Carrefour.** No connector exists. The search page carries 60 product cards
  in its Next.js payload. Each card has a product id, name, selling and marked
  price, and stock, but no barcode and no brand field. The Arabic and English
  pages share product ids. One page takes about 1.2–1.8 s and weighs about 940 KB.
- **ClicFlyer.** Prices exist only inside images. Not built.

**Design:**
- **Engine.** `watchObserve.js` reads the posted listings as untrusted input:
  - the two stores only;
  - at most 300 listings;
  - SAR prices between 0 and 100,000;
  - links on the store's own host;
  - barcodes re-keyed exactly like the connector's `gtin.js`.

  The sweep then judges them like any store (rules, two votes, the size check).
  Rows are `source = 'browser'` with their own state key, so the connector's
  Lulu stays `blocked`. `checkValueWatch` mode `observe` evaluates the round
  as the last round left it, plus the browser's store: one deal, one alert.
- **A browser price stands 12 hours.**
  - After that, a deal it held ends quietly. The same deal found again is not
    news; a real drop alerts as `lower`.
  - A complete check that misses a listing works as in a round: one miss
    leaves the deal unknown, two end it.
- **Lulu's page policy.** Its `connect-src` and `frame-src` allow only Lulu and
  its partners, so a Lulu tab cannot post to the engine:
  - a script-opened window is blocked as a popup;
  - a window opened by a real click is allowed.

  So the script adds a "Send to Price Watch" button. Its click opens the
  engine's `/watches/observe/relay` page, which forwards the two observe calls
  by postMessage. An allowed partner host is never used as a way through.
- **Runs on request only.** It never runs on a timer. A 403, a 429 or a
  challenge page stops the check. A server error (5xx) is asked once more, then
  that phrase counts as unanswered. Carrefour answered one phrase 500 and 200 a
  minute later.

**Live run (2026-11-03, all 5 Value Watches at both stores):**

| Watch | Lulu | Carrefour | Effect |
|---|---|---|---|
| Tenderina sandwich 185 g (main profile) | 9.50 verified | 9.50 verified | best stays Amazon 7.50 |
| Uno kitchen towels | not sold (1 power bank held unsure) | 16.99 for 8 = 2.12/roll | best stays Panda 1.42 |
| Nadec long-life milk 1 L | 6.20 | 2 verified | best stays a flyer at 4.16 |
| Tenderina soft 185 g | 9.50 | 9.50 | Lulu 9.50 is now this watch's best (target 6) |
| Tenderina 80 g | 5.90 | 6.25 | best stays Panda 3.66 |

The run produced no alerts, because no store beat a watch's current best.

**The app:**
- A listing reads "checked in your browser".
- The watch details read "Checked in your browser: Carrefour 03:32 PM, Lulu
  03:33 PM".
- While a browser check is fresh, its store is no longer listed as "did not
  answer" or "blocks".

**Weak spots found** (HANDOFF §11):
- The "N to confirm" badge counts the judge backlog.
- The assortment rule holds a cross-category listing (a Ugreen "Uno" power
  bank).

**Shipped:**
- engine `85e9ce8` (Worker `d72a8cce`, rollback `8cdf6f12`);
- the script's retry fix and the docs, in the commit after;
- frontend on Pages.

**Tests:** watchIndex 138 (37 new), full engine suite 105 files.

## 68. "N to confirm" is the owner's questions; the checker backlog drains (2026-11-03)

**Problem:** the Uno kitchen-towel watch read "137 to confirm". Measured in
D1, 144 of its 157 undecided listings had `verdict_by` null: nobody had judged
them yet. Only 7 were the checker's unsure and 6 assortments, which are the
owner's to settle. A broad watch's first index pass meets far more products
than its judge budget (60), and each round judges only 20 more, so the backlog
took days to drain while the badge asked the owner about it.

**What changed:**
- **Engine.** `index_json.counts` now splits `pending` into
  - `unsure`: verdict pending and `verdict_by` set ('ai' or 'assortment');
  - `waiting`: verdict pending, `verdict_by` null, and still returned by
    the search (`missing_rounds` < `MISSING_ROUNDS_GONE`). A listing gone from
    the results is judged only if it comes back, so it is not waiting.

  `valueWatchSummary` serves both, and `pending` stays for older readers.
- **The drain.** A sweep can return listings it could not judge within its
  budget. When that happens and the checker answered with no errors, the next
  index pass comes after `BACKLOG_RETRY_MS` (5 min) instead of a week. Limits:
  - at most `BACKLOG_MAX_PASSES` (8) in a row (`index_json.backlogPasses`);
  - never while the checker fails;
  - never from a browser check.

  A round that leaves such a backlog brings the index pass forward the same
  way, but never into a pass that is running.
- **The app.**
  - The badge shows `unsure`; an index written before this change falls back
    to `pending`.
  - The details read "N to confirm · N waiting to be checked".

**Tests:**
- watchIndex 151 (13 new): the split, the 5-minute pass, the drain back to
  weekly, a round bringing the pass forward, the 8-pass cap, no pass while
  the checker fails, and a listing gone from the search not counted waiting;
- full engine suite 105 files;
- frontend 22.

**Shipped:**
- engine `193628d` (Worker `40911bd8`), then `4ebcc21` (Worker `cd0f1b42`,
  the gone-listing count; rollback `40911bd8`, or `d72a8cce` before both);
- frontend `2683e43` on Pages.

**Live (Uno kitchen towels, `w_544b752632`, 2026-11-03):**

| Pass (UTC) | Judged | To confirm | Waiting | Next pass |
|---|---|---|---|---|
| before | 60 | 137, later 157, shown (13 real) | 144 | in a week |
| 13:46 | 60 | 15 | 92 | 13:51 |
| 13:52 | 60 | 17 | 45 | 13:57 |
| 13:58 | 37 | 18 | 10 | weekly |
| 14:05 (gone-listing fix) | 5 | 18 | 0 | weekly |

The 10 left after 13:58 were listings the search had stopped returning (Amazon
UNO card games, an Arduino board, missing 1-3 sweeps), which led to the
gone-listing fix. The app was checked in the preview with stand-in watch data
under its own test profile: "15 to confirm" where 107 had shown, no badge when
only checker work is left, and the old count for an index from before the
split. The other watches get the split at their next sweep. Still open
(HANDOFF §11): 7 of Uno's 18 are assortment holds, among them the Ugreen power
bank.

## 69. Mini marts: shops' Snapchat story offers on the Brochures page (2026-11-04)

**The request.** The owner follows 4–5 small shops whose best offers appear
only on their Snapchat story, a few times a month. They asked for a "leech"
that finds those offers and saves them in a mini mart section, with an
emulator or a Snapchat account as fallbacks if needed.

**The route chosen (measured 2026-11-04).**
- A shop's **public profile page** (`snapchat.com/add/<user>`) carries its
  live story in `__NEXT_DATA__`, one media URL per snap. No account, login,
  app or emulator is involved. It is the same page anyone's browser gets.
- A personal account (not a Public Profile) shows no story there and cannot
  be followed (`not_public`).
- Snapchat's web search (`/explore`) answered 403 and was left alone.
- **Rejected:** a followed account, an emulator, or the private API. Each
  needs a login and breaks Snap's terms outright.
- **Terms, stated plainly:** automated reading of public pages is also
  outside Snap's terms (§8). The risk is lower because no account exists to
  lose. A 403/429 or challenge is recorded as `blocked`, the shop waits 6 h,
  and it is never worked around (the Lulu rule).

**Reading.** All reads use `ministral-14b-2512` on the shared key pool,
leaving 2 requests per key per minute for everyone else.
- **Photo:** read twice at T=0.3; a price both readings show is a candidate.
- **Video:** one frame per second, cut by Media Transformations (the
  `MEDIA` binding, 480×854), each frame read once. A price two frames show
  is a candidate; a price one frame shows is read once more.
- **Confirmation:** every candidate gets a narrower question ("is <price>
  printed here as a current price?"). The reply must say yes AND quote
  printed words that contain the price and are not app text.
  - Measured on 19 cases, 16 right: all 13 real prices kept.
  - It refused the mozzarella photo's made-up 6.9 (both reads agreed on it).
  - The two prices it wrongly accepted ("منذ ٢٣", and words without the
    price) are caught by the word rules.
- **No confirmed price = an ad.** It leaves nothing (the owner: "no price no
  offer just an ad"). An empty first reading costs one call.
- **Cleanup rules:**
  - an old price must be higher than the price;
  - a price that is another offer's old price in the same snap is dropped;
  - a pack word (كرتون…) with a count of 12+ is pieces (7up: 24 cans in one
    carton, `a6e00f9`).
- Frames are capped at 5,000 a month (the free allowance). Past it, or
  without the binding, a video is read from its cover picture.

**Repeats (the owner: shops post the same offer again, after the 24 h).**
- The same file (SHA-256) is not read at all; the offers its first posting
  showed are re-posted.
- The same shop + price + count + similar name, looked back over 90 days,
  live or expired, is re-posted instead of added.
- A re-post moves `last_posted_at` and `expires_at` (7 days from the latest
  post) on and counts `reposts`. `created_at`, the "new" badge, never
  changes. The card says "Posted again".
- The same product (same name words, count and size) at a new price replaces
  the older offer.

**Shipped.**
- **Engine:**
  - files: `src/minimarts.js`, `src/storage/minimartStore.js`;
  - migration `migrate-2026-11-04-minimarts.sql`, applied before the deploy;
  - the `*/2` hook `runMinimartsTick` (lease `minimarts`, 80 s deadline,
    shops due every 2 h, 4 snaps a fire);
  - routes: `GET /minimarts`, `POST`/`DELETE /minimarts/shops`,
    `GET /minimarts/image?key=` (R2 `minimarts/<user>/<snap>-<ref>.jpg`).
  - Commits: `0ff1794` (Worker `201a8b5b`), then `a6e00f9` (Worker
    `27f84672`, the carton fix). Rollback: `201a8b5b`, or `cd0f1b42` before
    Mini marts.
- **App:** `src/minimartsSection.js` at the top of the Brochures page:
  - offer cards with the picture each price was read from (tap = full view);
  - price, old price, "N pieces for this price · X each", shop and post age;
  - "New" (per browser) and "Posted again" marks, and a badge on the
    Brochures tab;
  - a Shops panel: add by Snapchat link or username, remove, and status;
  - Arabic plural forms for 1 / 2 / 3–10 / 11+.

**Tests:**
- engine: `minimarts.test.mjs` (links, page parsing, frames, readings,
  confirmation, names, and a full tick over the real schema: ad, made-up
  price, video, same-file repost after 24 h, re-photographed repost after
  expiry, new price replacing old, rate limit, 403, gone media) and
  `minimartsRoutes.test.mjs`;
- full engine suite 107 files;
- app 22.

**Live (t.sshoco, وقت التحليهـ, 2026-11-04).** Shops added:
- `t.sshoco`: 7 photo snaps;
- `albarakaoffers`, `sweet-st`, `mazaya.t`: public, but no live story at
  the check.

Of t.sshoco's 7 snaps, all 5 priced posters were read right and the 2
unpriced photos left nothing:

| Poster | Read |
|---|---|
| لبنة أوليانا 3 حبات بـ 11.5 | 11.5 · 3 حبات · 3.83 each |
| جبنة شيدر 400 جرام 2 كراتين بـ 15 | 15 · 2 كراتين · 7.5 each |
| جبنة بيضا فيتا 3 حبات بـ 11.5 | 11.5 · 3 حبات · 3.83 each |
| موفور طماطم 4 كيلو 11.50 | 11.5 · 4 كيلو (named "مربى الطماطم") |
| 7up الكرتون 24 حبة 20.70 | 20.7 · 24 pieces · 0.86 each (after `a6e00f9`) |
| 3 Forsana mozzarella bags, no price | refused by the confirmation |
| 2 mozzarella bags, no price | ad: one reading, nothing kept |

The app was checked in the preview (English and Arabic, phone width) with
every non-GET call to the engine blocked.

**Open** (HANDOFF §11):
- بشائر العروض's username is not known yet. Scan its Snapcode in Snapchat
  or paste its link into the Shops panel.
- Names come from the poster, or from the package when none is printed, and
  can be off ("مربى" for a tomato paste). The picture beside each price is
  the check.
- `sweet-st` posts mostly Spotlight videos. Those are not its story, so they
  are not read.

**Addendum, 2026-11-05: one provider, a tile per shop.** The owner asked
for Mini marts to work like a flyer store ("treated as if it was Panda ..
each shop should have its own flyer .. i hit then i see all offers"), then
for no flyer look ("the card should be presented as they are .. no flyer
style no categorization .. nothing"). What shipped:
- The Mini marts section holds one tile per shop, Browse's brand tile:
  the shop's Snapchat picture, its live offer count in the corner (accent
  when some are new to this browser), the name under it. A shop with
  nothing live stays, dimmed.
- A tap opens `#/brochures/minimarts/<username>`: a back link, the shop's
  name, then its offer cards, unchanged.
- The Shops panel (add, remove) shows only in owner mode, a per-browser
  switch: open `#/brochures?minimarts=manage` once; the panel's last
  button turns it off. Other users never see it.
- "New" is now per shop: opening a shop clears its offers from the
  Brochures-tab badge.

`bshaaral` (بشائر العروض) was added the same day; its first check queued 48
photo snaps, all read within the hour. A hand-checked bench of all 55
current snaps (both shops, 47 printed prices): 42 right, 1 wrong count, 3
false prices, 4 missed. Two false 20.7 prices come from the example
"20.70" in the reading prompt (the "printed here?" check is told the number,
so it agrees); every "1 ريال" price is missed. Open in HANDOFF §11.

**Addendum 2, 2026-11-05: a logo, or the shop's name.** The owner: "if you
dont have a logo write the name of the shop dont show the snapchat logo".
Of the 5 shops' Snapchat pictures, only وقت التحليه's is a logo; عروض البركة
uses its Snapcode, سعر التخفيض Snapchat's default silhouette, and the other
two photos (shelves, a storefront). Snapchat's data has no flag for this,
and the pictures carry no CORS header, so the app cannot look at them.
The engine does instead:
- It looks at each shop's picture once, and again only when the picture
  changes: `logo | photo | snapchat` (`PICTURE_PROMPT`, engine `9c2edd6`
  = Worker `6da8a76f`, migration `migrate-2026-11-05-minimart-logo.sql`).
- Measured, 3 runs each: at Snapchat's 90 px it was wrong on 2 of 5 (it
  called the logo "snapchat" for its small Snap icon, and the storefront
  photo a "logo"). At 400 px (`_RS0,400_`) with a sharper prompt it was
  15/15 right.
- `GET /minimarts` gives each shop `logo` (its picture when it is a logo,
  else null). The tile then writes the first two words of the shop's name,
  emoji left out, on a colour fixed by the username.

**Addendum 3, 2026-11-05: reading v4, and the live rows repaired.** The
owner: "Yes, fix them" (the false and missed prices of the bench above).
What was wrong, measured on the 55-snap bench and the live rows:
- The reading prompt ended with "copy the digits exactly as printed (6.90,
  11.5, 20.70)". The reader put 20.7 on a LOYD tea poster that prints only
  "3 كرتون ب 10" (three false offers), and the check, told the number,
  agreed.
- A weight became an offer: "استربس المراعي وزن 2,5 كجم ب 37,5" gave a
  second offer at 2.5.
- "فقط ب 1 ريال" was read as 0 or 3, so those posters left nothing.
- Two readings named after the shop's slogan ("عروض للحلويات والمواد
  الغذائية") made the next poster at 11.5 ×3 a "repeat" of a Pillsbury one.
What v4 changed (engine `f07d02f` = Worker `c519921c`):
- The price list is gone from the prompt, and a one-digit price is named.
  Everything else in the prompt is the 2026-11-04 text: two rewrites (v2,
  v3) that also reworded the count and size rules made pack counts worse
  (v2 25/6/2/16, v3 41/4/1/2 right/count/false/missed).
- The check is blind: `PRICES_PROMPT` lists the selling prices it sees,
  with no number in the prompt, and a reading's price stands only when the
  check lists it (not as app text, not only as a weight). It often answers
  "15 ريال" or "6,90" as text; those are read.
- A price equal to another offer's printed weight is dropped. A weight or
  money word given as the unit makes the count a size.
- Name matching leaves out the shop's own name and slogan words, and names
  with no product word left are never "the same deal".
- Bench, two runs: 43/1/0/3 and 43/2/1/2 (was 42/1/3/4).
The live rows were repaired the same night: the three 20.7 offers and the
2.5 one retired, LOYD set to 3 cartons, the chicken strips and Pillsbury
renamed, Pillsbury's false repost undone. Six snaps were read again by v4:
Cadbury 1 and Ruffles 6.90 came back right, the "TUC" poster became its own
offer, and three slips were corrected by hand (Takis read 1.5 for "1",
Hunter's "الحبه ب 5" read as 5 items, and the reader's name for the TUC
poster, whose caption actually says "علكة تريدا الأصلية"). The Cheetos "1
ريال" poster is still missed. Still open in HANDOFF §11.

**Addendum 4, 2026-11-05: a name is shown only as printed words.** The
owner: "strips المراعي changed to مربى فراوله if the system is not sure it
must not guess". The live row already said "استربس المراعي" (the repair
above); the owner had seen an older copy. The cause was general: when a
caption is hard to read, the reader names the product from the package, or
guesses. Measured: Almarai chicken strips as strawberry jam, gum as washing
cubes, onion rings as "candy", a weight ("الحلوى 45 جرام") as a name.
What changed (engine `9ea6ef5` = Worker `9634fd6c`, app `2530f6a`):
- `TEXT_PROMPT` copies the text printed in the picture, word for word, at
  T=0, twice per picture. A name shows only its words that both copies have
  (each copy plus the words the price check quoted). Under half of its words
  printed = a guess: `shown_name = ''`, the API sends `name: null`, and the
  card says عرض / Offer with the picture. The guess stays in `name`, which
  still tells repeats apart.
- Why two copies: one copy in five added "مربى الطماطم" under a poster that
  prints "معجون الطماطم"; real words were in 5 copies of 5.
- Words match across copying slips (a 4+ letter prefix, a small edit
  distance) and across scripts by sound (شيتوس = Cheetos, دافيدوف =
  Davidoff). The shop's own name, bare numbers, and weight and joining
  words never count.
- A size shows only when its numbers are printed (`size_printed`).
- Migration `migrate-2026-11-05-minimart-printed.sql` (applied before the
  deploy). Readings without the check (`shown_name` NULL) show as before.
Bench, 55 snaps (no shop names passed, so a little harder than
production): prices 43/2/0/2; 40 names shown, 5 hidden (the slogan, "شوكولا
حبة", washing cubes, the rotated LOYD caption, a paste whose copy was
misspelt). Live: the 49 offers were backfilled with the same two copies,
and 6 are hidden. The 4 names checked by eye the night before (strips,
LOYD, Hunter's, Pillsbury) were kept whole, and one slip was fixed by hand:
"كابري" for Cadbury, where both copies print "Cadbury Selections". Left: a
shown name can be a fragment ("الطماطم") or keep the reader's spelling
("ماجون"), and a caption the model cannot copy leaves "عرض".

**Addendum 5, 2026-11-05: add to cart, and Claude Haiku 5.5 as the reader
(a study).** The owner: "add ( add to basket ) .. investigate using Claude
haiku 5.5 as an alternative vision reader for only mini mart .. measure the
accuracy and the cost .. study how it charge and make it as cheaper as
possible", then "No Anthropic API .. use sdk instead" and "why dont you try
batch pics one call".
- Add to cart (app `acdd7b4`): every offer card has "🛒 أضف إلى السلة". The
  cart groups it under the shop's name, and the item is the card's name,
  size and deal ("عرض · 3 كرتون", 11.50 × 3) with the snap picture.
- Haiku ran through the Claude Agent SDK on the owner's Claude login, with no
  API key. Runner: `brochure-engine/benchmarks/minimart-reading-2026-11-05/run-haiku.mjs`
  (the SDK is installed with `--no-save`, not a dependency). Claude Code's own
  prompt, tools, MCP servers (8 tools, ~3.4K tokens a call) and prompt
  caching (a 1-hour cache write costs 2× input, never read back) are turned
  off. Thinking can't be turned off through the SDK: ~300 thinking tokens a
  picture come back at effort "low", about 60% of the output.
- How Haiku 5.5 charges: $0.10 per million input tokens and $0.50 per
  million output while a prompt is ≤100K tokens, 5× both above that. Thinking
  is output. A picture is about (width/28)×(height/28) tokens: a snap as
  saved ~2,700, at 1092 px on the long edge ~970. The Batch API halves the
  price (answers within 24 h). The prompt cache saves nothing here: the
  prompt is ~900 tokens and the pictures change every call. Through the SDK
  no money is charged: the calls count against the plan's limits, and the
  SDK's `total_cost_usd` is the list-price equivalent.
- Bench, the same 55 snaps / 47 printed prices, right/count/false/missed,
  cost a picture at list price:
  - Mistral (production pipeline, ~5 calls): 43/2/0/2, names 40 shown 5
    hidden, ~$0.0021 (actually $0: the Mistral keys are on the free tier).
  - Haiku in the engine's pipeline unchanged (4.4 calls): 47/0/0/0, names
    44/3, $0.0029.
  - Haiku, one call a picture that copies the printed lines and lists the
    offers: 47/0/2/0, $0.00099.
  - Several pictures in one call ("Picture 1", "Picture 2", …): 5 a call
    47/0/3/0 $0.00066; 11 a call 47/0/0/0 $0.00058; 11 a call at 1568 px
    47/0/1/0 $0.00048; 11 a call at 1092 px 47/0/0/0 $0.00039; 28 a call at
    1092 px, three runs, 47/0/0/0, 47/0/0/0, 47/0/1/0, $0.00035–0.00037.
    No offer or text moved between pictures.
  - The pick, 28 a call at 1092 px read TWICE, the second copy in reverse
    order: an offer stands when both copies list it (one to one), a name or
    size shows only when its words are printed in both copies of the text.
    47/0/1/0, 48 names shown, 0 hidden, $0.00063–0.00073 a picture.
  - Every "false" above is a second flavour at the one printed price
    (Loacker Cremkakao and Napolitaner "الحبة بـ 2.5", Bony Fruit Summer
    and Berry "الكيس بـ 5.75", Hunter's flavours "الحبه ب 5"): the price is
    right, but the answer key counts one card per printed price. Haiku read
    every "1 ريال", the LOYD "3 كرتون ب 10" and Hunter's "الحبه ب 5", which
    Mistral gets wrong. Names checked by eye are printed as shown ("Tagliatelle
    Verdi 91b", "ليز كاتشب الحجم العائلي"; Pillsbury's packs really print
    "Oranon"/"Oraon", so only "Cake Mix" is kept).
- Volume: 2026-11-05 had 132 snaps (84 photos, 48 videos cut to 356
  frames), about 440 pictures and 909 Mistral calls. The pick would be ~32
  calls a day, about $0.31 a day ($9 a month) at list price; Mistral's
  calls that day were about $0.42 at list price.
- Not shipped. The Agent SDK starts the Claude Code program, so it cannot
  run inside the Worker: a Haiku reader on the owner's login has to run on
  the PC and send its readings to the engine. The SDK docs also say: "Unless
  previously approved, Anthropic does not allow third party developers to
  offer claude.ai login or rate limits for their products". With an API key
  the Worker could call Haiku itself (thinking off and the Batch API would
  cut the price further). Not measured: video frames (the bench is photos)
  and thinking turned off. Open in HANDOFF §11.

**Addendum 6, 2026-11-05: the PC reader (Claude Haiku 5.5) ships, and a
one-time re-read.** The owner: "Build PC reader", "do not ask for permission
.. your recommendations is approved already", and then "for one time only re
read the mini mart offers using haiku because the current reading of mistral
has tribbles mistakes".
- Engine `9dd4069` (Worker `71a9ce6e`, after
  `migrate-2026-11-05-minimart-reader.sql`: `pictures`, `prepared_at`,
  `reader`, `claimed_at`, `reread` on `minimart_snaps`, table
  `minimart_reader`), then `60393b6` (Worker `12f47a7f`). Rollback
  `9634fd6c`.
- The split: the Agent SDK starts Claude Code, so it can't run in the
  Worker. The engine keeps everything it already did well (fetching the
  story, repeats by file hash, cutting a video into frames with the MEDIA
  binding, saving and showing offers); only the reading moves to the PC.
  While the reader has asked for work in the last 25 min, the */2 tick
  PREPARES up to 12 new snaps (status `prepared`, pictures in R2 at
  `minimarts/<shop>/<snap>-<ref>.jpg`) instead of reading them. The reader
  (`brochure-engine/pc-reader/reader.mjs`) claims up to 112 pictures
  (`GET /minimarts/reader/queue`, an atomic claim), shrinks them to 1092 px,
  reads 28 a call ("Picture n", the engine's `BATCH_READ_PROMPT`), reads
  everything twice (the second copy in reverse order) and posts both copies
  (`POST /minimarts/reader/readings`). The engine's `offersFromCopies` keeps
  an offer only when both copies list it one to one and the copy's lines
  print its price; a name or size shows only when printed in both copies;
  a video's frames go through the same frame grouping as before.
- Mistral stays as the fallback: it reads every new snap while the reader
  is off (no heartbeat for 25 min), and any prepared snap the reader left
  claimed for 20 min or that waited an hour. The status moves prepared →
  saving → read under guards, so a late reader post gets `conflict` and
  nothing is saved twice. Unused prepared pictures are deleted after the
  save.
- On the PC: Task Scheduler `\SuperSearch\MiniMartsReader` every 15 min,
  logged-on user, no window (`run-hidden.vbs`), overlapping runs skipped,
  45-min limit; up to 10 rounds a run; a log line per round that read
  (`pc-reader/logs/reader.log`, rotated at 1 MB). Claude Code's own prompt,
  tools, MCP servers, settings and prompt cache are off.
- The bench, now run with the engine's own prompt and rules (`run-haiku.mjs`
  uses `BATCH_READ_PROMPT` + `offersFromCopies`): 47/0/0/0, 47 of 47 names
  shown, 4 calls, $0.000625 a picture at list price (plan usage, not
  billed). Mistral: 43/2/0/2.
- The one-time re-read: `POST /minimarts/reader/reread {"all":true}` set
  the 189 read, non-repeat snaps (141 photos, 48 videos) back to `new` with
  `reread = 1`. Mistral never reads them; preparing skips the repeat check;
  saving rewrites the snap's own offers IN PLACE (matched by price and
  count, then by price: same id, first-seen date and postings, so no false
  "new" badges), adds offers the first reading missed (ids `<snap>:101`+),
  and retires old offers the reader doesn't confirm. A snap whose file is
  gone, or that has nothing to read again, keeps its reading (`60393b6`).
- Results (all 189 snaps, 0 failures; 26 reader rounds, 72 calls, 576
  pictures, $0.28 at list price, plan usage): live offers 150 → 155. 127
  corrected in place, 7 unchanged, 16 retired, 21 added. Names shown 136 →
  154 (hidden 14 → 1); same-price twin cards in one snap 5 → 0; 1-riyal
  offers 3 → 8. By kind: 112 a name or size only (now the printed words:
  "موفور معجون الطماطم · 4 كجم" for "الطماطم", "جبنة بيضاء فيتا · 250 جرام"
  for "بيضا فيتا"), 15 a count, and every price fix as a retire + add pair.
  Mistral misread the Arabic digit ٥ at albarakaoffers: Tide "٣ عبوات ٥.٧٥"
  had been 3 × 0.75, Snickers ice cream "الحبتين ٥.٧٥" 0.75, Cho Cho, Cake
  Art and Cola Zero "٥.٩٠" 9.9, smoked turkey "الكيس ٣٥.٩٠" 2 × 30.9;
  sweet-st's chicken had its weight (800) as the price, now "10 × 89".
  Checked by eye: those six, Gardena ("الشريط ب 11,5": one strip of 5 bars
  for 11.5, not "5 for 11.5"), Hunter's ("الحبه ب 5"), the cereal ("3
  كراتين بـ 11.5": one product, Mistral had two cards). The Cheetos "1
  ريال" poster missing since addendum 3 is back.
- Two fixes found by checking the results by eye, each re-read on its snap:
  - `d0c356d` (Worker `aea5f9bf`): a Cho Cho video became two 5.90 cards
    ("شو شو عصار" from the caption, "Chocolate Paste" from the jar). In a
    video, clusters at one price now merge when the other copy of a frame
    named that offer with the other cluster's name; two products at one
    price with their own names stay two.
  - `01ebae3` (Worker `de89c7c2`): albarakaoffers writes "العبوة بريااال"
    (the can for one riyal) with no digit, so the price check dropped it
    (Mistral had read 20). The batch prompt now says a price written as a
    word counts, and `pricePrinted` takes "بريال" (drawn out, or "ب ريال")
    for 1 only. Bench unchanged (47/0/0/0, 47/47 names). The 21 read snaps
    that showed no offer were read again: 3 more one-riyal deals (Shahad
    sparkling water, 7UP Zero, English cake, "الحبة بريااال"), plus the oats.

**Addendum 7, 2026-11-06: video frames paced to last the month.** The owner
asked whether the 5,000 free frames would last at this pace; they would not.
On 2026-11-05 one shop (albarakaoffers) posted 48 videos in 24 minutes, cut
into 356 frames (~7.4 a video); with the re-read the month's counter stood at
789, so ~4,211 were left for 25 days that need ~8,900: the cap would hit
around Nov 17, and after it a video is read from its cover picture only.
Cloudflare (Images and Stream pricing pages): 5,000 unique transformations a
calendar month free, shared by Media and Image Transformations; a still
frame is one; a repeat of the same input and flags counts once a month; on
the Free plan new ones then fail with 9422, Images Paid is $0.50 per 1,000.
The owner picked pacing (free) over paying (~$2.50 a month at this pace).
- Engine `51970e2` (Worker `dfed53cc`): `pacedFrames` gives a video what is
  left shared over the videos expected before the month ends: the last
  week's new (non-repeat) videos a day, counted from the first snap seen
  when that is later (`videoPace`), × the days left; never more than 15 or
  than is left, never fewer than 3. Only videos look it up.
- Why 3: the 35 live video offers record in how many frames their price was
  agreed: 33 in every frame, one in 90%, the least in 5 of 9. Three spread
  frames (1/6, 1/2, 5/6 of the video) always put one inside any stretch
  longer than a third of it, and one frame read the same by both copies
  stands.
- Live: 47.3 videos a day, 25.1 days left → 3 frames a video, ~4,355 for the
  month. Few videos → back up to 15.

**Addendum 8, 2026-11-06: the offer card's text in three lines.** The owner
found the card text messy and proposed: the price with what it buys next to
it ("11.5   4 bags / 256 g / each"), the name alone on line two, then the
price a piece with the time on the right ("2.44 a bag     1 day"), with
minimum change. Done in `minimartsSection.js` (`offerCard`), `styles.css`
and `i18n.js`, no engine change:
- Line 1: price, then the count, unit and size the engine already sends,
  as the shop printed them ("3 عبوات · 260 جم", "الشريط"); "each" / "للحبة"
  when nothing says how much. The size moved here from the name line.
- Line 2: the name only (or "عرض" when none was printed).
- Line 3: "X each" / "X للحبة" only for a deal of several (for one piece
  it is the price again), and the time at the line's end. Start/end are
  logical, so Arabic mirrors: price on the right, time on the left.
- The currency word left the card (kept in the price's `aria-label`).
  Measured on the phone width (card text 142 px): with "ريال" line 1 wrapped
  on 26 of 155 cards, without it on 3 (long printed sizes: "23 g x 12
  Packs", "24 PACKS", "40 PREMIUM MINIATURES"); desktop 0.
- Same day, two more owner rules:
  - "if there is two info pieces and sizes .. the priority is for the
    pieces .. the size can be transfer to product name line if there is a
    space if not keep it out". Line 1 now shows the pieces alone, or the
    size when there are no pieces. The size goes to the name's line only
    when the name and size fit on one line together. This is CSS only: the
    name row wraps, and a size that wraps lands on a zero-height row that
    `overflow: hidden` cuts away. So it follows the screen width and needs
    no script.
  - "start from the corner .. dont let the two info come close to each
    other if it is unnecessary". Each line's two pieces now sit in opposite
    corners: price on the left, pieces on the right; name in its own
    language's corner, size in the other; price per piece on the left, time
    on the right.
- The app's layout stays left-to-right in Arabic (`html` dir is ltr), so
  the left/right placement is the same in both languages. Line 3 had come
  out mirrored in Arabic because `line()` gave it `dir=auto`, and that
  Arabic text then took it right-to-left. Only the per-piece text keeps
  `dir=auto`, so "7.5 للحبة" still reads right.
- Measured on a phone (155 cards):
  - 59 cards have both a count and a size. On 31 the size fits beside the
    name; on 28 the name needs the whole line, so the size is left out.
  - No name row grew taller, and every piece sits in its own corner.
  - Line 1 wraps on 1 card ("40 PREMIUM MINIATURES", a size with no
    count).
- Later the same day, the owner: "one line in the product name then an
  arrow". The name is one line with "…". When it's cut short, the arrow
  the search cards already use (`.card-more-toggle`, ▸, pointing the way
  the name reads) follows it. Tapping the arrow opens the whole name, with
  the size under it in the far corner, and tapping again closes it.
  - Only cut names get the arrow. One `ResizeObserver` looks at each name
    when it's attached, when the screen turns, or when the fonts load.
  - A name looked at before it was attached gets looked at again later; a
    name whose page has gone is let go.
  - The browser pane draws no frames while it's hidden, so the observer
    waited there until a screenshot drew one.
  - Measured on a phone: 41 of 154 names are cut, and each gets its arrow
    on the name's line. No name row is taller than one line, and the page
    is no wider than the screen. Opened, a long name takes 3 lines with the
    size under it; closed, it's back to 1 line. Desktop (224 px cards):
    5 arrows on t.sshoco.

**Addendum 9, 2026-11-12: the first week's review, two Claude accounts and
a 2-hour wait before Mistral.** The owner asked, a week in: "are we doing
well within the limits .. report and list you recommendations for
improvement", then: "go with your recommendations since i have two claude
accounts i want it to use the back up account if the waiting period for
both accounts + 2 hours it could use mistral instead".
- The week, measured (2026-11-04 → 11-11):
  - 1,148 snaps became 467 offers. Frames: 1,427 of the month's 5,000.
  - The reader hit its session limit once: 2026-11-06 23:19 → 11-07 00:22
    UTC. 468 calls were refused over 12 rounds, and Mistral read 163 snaps
    about 2.5 hours late.
  - sweet-st's videos: 31 of 172 gave a price, for 39% of the frames.
  - mazaya.t never posted. Expired offers' pictures were never removed.
    Only each shop's last check was kept.
- The two-account rule, as built (my reading of the owner's sentence; the
  owner has not corrected it):
  - The main account reads. At its limit, the backup account reads.
  - With both at their limit, the reader tells the engine when the first
    one resets (`POST /minimarts/reader/limit`). 2 hours or less away: the
    snaps wait for Haiku. Further away: Mistral reads at once.
  - Mistral also takes over if the reader has not come back 30 minutes
    after the reset it promised.
  - The limit message read: "You've hit your session limit · resets 4:10am
    (Asia/Riyadh)". `src/readerLimits.js` reads the time from it. A message
    with no time means "try again in 1 hour"; "Not logged in" means the
    account is left alone for 6 hours.
  - The backup account is a second Claude config folder
    (`%USERPROFILE%\.claude-backup`). It counts only once the owner has
    signed it in with `pc-reader\login-backup.cmd`. Until then the reader
    works on the main account alone.
- The other fixes:
  - A shop with no post for 3 days is checked every 6 hours, not every 2.
  - Every shop check is kept for 90 days (`minimart_checks`), and the
    reader status route lists the checks that went wrong.
  - A shop whose videos rarely give a price (under 25% of 20 or more) gets
    the fewest frames per video.
  - Pictures of offers that ended more than 7 days ago are removed from
    storage, 50 a tick.
  - A re-posted offer that had lost its picture takes the new one.
  - The reader's log line says which account read (`"by":{"main":2}`).
- Not built: skipping a re-uploaded photo by its look. A same-looking
  poster with a new price would keep the old price.
- Shipped: engine `496d312`, Worker `997635f4` (before it: `dfed53cc` =
  `51970e2`). `migrate-2026-11-11-minimart-limits.sql` was applied first.
  - Another session had uncommitted ops edits in the engine checkout, so
    the deploy ran from a fresh clone of pushed main. Those edits are not
    in this commit and not in production.
  - Tests: 110 files pass. The hold test was checked by removing the hold
    from the SQL: it then fails.
- The 163 snaps Mistral had read were read again by Haiku, once (all 163
  now "read by haiku"). Their offers: 2 unchanged, 26 corrected, 33
  retired, 35 added; live offers 59 → 62.
  - Corrected, for example: Ariel Basic 10 kg 67 → 39.80 (67 is the wash
    count on the bag), beef kebab 15 → 5.75 (15 is "15 or more" pieces),
    butter 19 for 4 kg → 189 for 5 kg.
  - Seven of the new readings were checked against their pictures by eye
    (butter, Juhayna milk 27 × 200 ml at 12.90, Ariel, kebab, Nabhan tea
    100 bags, Cerelac 2 cans, Hero Baby 12 jars): price, count and size
    are right on all seven. The Hero Baby offer has no name, though "Hero
    Baby" is printed on the jar: a missed name, not a wrong one.
- Not yet seen in production when this was written (05:56 UTC, the next
  shop checks were due at 07:06): the 6-hour interval, the first
  `minimart_checks` rows, the picture clean-up (first due 7 days after an
  offer ends), and the backup account.

**Addendum 10, 2026-11-14: عروض البركة closed, Q added as a "presenter"
shop, and its cards show a product crop.** The owner: "عروض البركة is closed
now ... we are going to replace it with q .. q is not mini market but their
marketing style is similar to them so we will include it with mini mart",
then, giving Q's account ("m7@omar1"): "since there is a person grabbing the
products .. i want you to find a solution for it either you eliminate him
from the photo or find another way".
- `albarakaoffers` was switched off (`DELETE /minimarts/shops`, soft:
  `active = 0`; it had no live offers). Q is `m7.omar1` ("محمد عمر /
  كيو🛒", Jeddah; Snapchat usernames have no "@", the public page answered
  for `m7.omar1`).
- What Q posts (its 26 story snaps, 25 of them videos, 3–11 s): a
  presenter holds one product per video; captions name it, and the price
  appears near the end in big yellow digits with the decimals tiny
  ("19" + ".80").
- **A new shop style, `presenter`** (`minimart_shops.style`, set with
  `POST /minimarts/shops {link, style: "presenter"}`, `style: null` turns it
  off). Two rules follow from it:
  1. **The last price revealed is the offer** (`lastRevealed`, both the
     Haiku and the Mistral path). Q's videos first show other shops'
     prices in red ("الي يوصل سعره ٢٢ ريال", "الي توصل سعرها ل ٦٥ ريال",
     "الي ينباع ب ٨٠٠ ريال", once a screenshot of another app's prices), and
     the price is drawn in ("49" → "499.80", "58" → "58.80", "5599" →
     "5599.80"). Read as usual (5 frames a video, two Haiku copies), Q's 25
     videos gave 33 offers from 23 priced videos; with the rule, 23 offers,
     one per priced video, the revealed price (Comfort 9.80, goat 499.80, rice 58.80, iPhone
     5599.80, Rufoof 8 for 3.80 …).
  2. **The card shows a crop of the product, never the frame with the
     person** (`src/minimartCrop.js`, `pc-reader/crop.mjs`). Painting him
     out was not done: he holds the product, so removing him means inventing
     the pixels behind his hands. The PC reader, after its reading rounds,
     takes the presenter offers whose picture has no crop yet
     (`GET /minimarts/reader/crops`), and per offer:
     - Haiku boxes each package of the product in the offer's frame;
     - crops are cut around all packages together, then each one alone (two
       packs held apart with his face between them): a 3:4 window with room,
       a closer 3:4 window, then the box itself on a 3:4 card filled with
       its own blurred copy;
     - Haiku checks every crop twice (the second copy in reverse order); a
       crop stands only when BOTH copies see no part of a head or face
       (hair, eyes, mouth, chin, beard, ear, however small or blurred; a
       face on a poster counts) and see the product. The widest crop that
       stands is used. A box refused for a chin or mouth at one edge is
       tried again with that edge cut by 15%, then 30%.
     - It posts the JPEG (`POST /minimarts/reader/crops`); the engine keeps
       it next to the frame (`<frame>.crop.<offer>.jpg`) only while that
       frame is still the offer's picture. No crop yet, or none stood: the
       card has no picture. Crops leave R2 with their offers' pictures.
- **Measured, 2026-11-14** (`brochure-engine/benchmarks/minimart-crop-2026-11-14/`,
  frames and results kept out of the repository):
  - First, boxes alone on 25 frames: product boxes mostly right, FACE
    boxes not (one on a bottle, one on the price caption, two above the
    face). So nothing relies on a face box; the yes/no check on the crop
    itself is what keeps him out.
  - All 113 frames of Q's videos, each treated as an offer's frame: v1 (one
    box) 67 cropped; v2 (each package alone too) 69; v4 (edge trim, and a
    bug fixed that left refused frames "unanswered") **88 cropped, no face
    in any (every crop eye-checked, four borderline ones at full size)**;
    24 of 25 videos have a crop (the 25th is an intro with no product). The
    refused tight crops really did show a mouth, chin or beard at an edge.
  - Cost: 37 Haiku calls for the 113 frames (~0.33 a frame).
- Known misses on Q: Nutella's tiny ".80" was copied as "١٩.٠٠" by both
  copies (19 instead of 19.80, 1 of 23 priced videos); KitKat's price is on
  screen for about a second and fell between 5 test frames.
- Shipped: engine `da52e01`, Worker `1164af74` (before it: `8ed398b3` =
  `6987eaf`). `migrate-2026-11-14-minimart-presenter.sql` was applied
  first. Deployed from a fresh clone of pushed main, because the local
  `main` held another session's unpushed connector commit (Carrefour through
  the browser relay); only `da52e01` was pushed. Tests: 114 files pass.
- **Live, the same evening.** Q's story (25 videos) went through the PC
  reader at 19:42 UTC (an earlier run had hit the main account's 5-hour
  limit, partly the bench's calls on the same account) and gave 19 offers
  (repeat posts stay one offer). The crop step took 7 Haiku calls and 97 s:
  **19 of 19 cropped, none refused, no face in any** (each one eye-checked;
  the goat's crop shows his neck under the collar, not his face). KitKat
  was caught live (1.80 for 4). Wrong prices live:
  - **Corn (ذرة حلوه) shows 4; Q's price is 1.80.** The video is 5.9 s, frames
    are cut one a second (0.5 … 4.5 s), and the 1.80 appears in the last
    partial second, so no frame showed it; the last priced frame was the
    red "الي يوصل سعرها ب ٤ ريال" (other shops' price). The bench had
    frames to the end and read 1.80. Q's videos ran at 6 frames each:
    one of 6 s or less is cut at every second and loses up to 1.4 s at its
    end, and a longer one is spread and loses about a twelfth.
  - Goat 499 (499.80) and Nutella 19 (19.80): the tiny decimals.
- **The owner's name for a shop.** The owner: "the mini mart name in
  arabic is كيو in english is Q". The tile showed the Snapchat profile name
  ("محمد عمر / كيو🛒"), which every story check refreshes, so the owner's
  name is kept apart: `minimart_shops.name_ar` / `name_en`, set with `POST
  /minimarts/shops {link, nameAr, nameEn}` (null or empty clears it, left
  out is unchanged), served as `shop.nameAr` / `nameEn`. The app shows the
  name in the page's language (the other one if only that is set, else the
  profile name) on the tile, the shop's page, its cards and the shop list.
  Engine `78b4845` = Worker `c84bb5c2` (migration
  `migrate-2026-11-14-minimart-shop-names.sql` first); app `d9a885c`. Q set
  to كيو / Q; checked live (English "Q") and in a local preview against
  production (Arabic "كيو").

**Addendum 11, 2026-11-15: each shop's offers in the owner's four groups.**
The owner: "under each mini market add for main categories frozen food ..
food ( all food except frozen and snacks ) drinks , and snacks". This
reverses the 2026-11-05 "no categorization"; the cards stay as they are.
- **The page.** Over a shop's cards, a row of buttons: الكل (All, chosen
  when the page opens) · مجمدات · مواد غذائية · مشروبات · سناكات, and أخرى
  (Other) only when the shop has offers that are not food or drink
  (Comfort, Fairy, tissues, plates, the iPhone). A group with no offers is
  dimmed and says so; an offer not sorted yet is under All only; no row
  until the shop has a sorted offer.
- **Chosen where the owner's words leave room:** liquid milk, laban, tea and
  coffee are drinks; powdered milk, cheese and labneh food; ice cream frozen;
  fresh or chilled meat and chicken (مبرد, طازج, a butcher's tray) food.
- **Sorting.** `minimart_offers.category` (frozen | food | drinks | snacks
  | other | unknown), set once per offer by the PC reader after its crop
  step: Haiku looks at the offer's picture (512 px) and the name it was
  read as, 15 offers a call, and names the product it sees in each answer
  (`src/minimartCategory.js`; `GET/POST /minimarts/reader/categories`; a
  re-read that changes the name sorts it again).
- **Measured** on the 391 live offers
  (`brochure-engine/benchmarks/minimart-category-2026-11-15/`):
  - Word lists first: the Browse classifier
    (`knowledge/classification.js`) left 90 unplaced, put Ruffles chips in
    vegetables and frozen nuggets and spring rolls in fresh chicken (their
    names don't say مجمد); 14 offers have no name at all. Not used.
  - Haiku v1 (25 a call): chilled chicken, Q's meat trays, smoked slices
    and mascarpone in frozen. v2 (chilled/fresh named as food) fixed those,
    but a few answers slid onto the next picture (jalapeño pickles
    "drinks", a strawberry syrup "snacks"). v3 (the product named in each
    answer, 15 a call): all 391 answered, every frozen offer a freezer
    product, 27 calls (150k tokens in).
- Shipped: engine `dd0837d` = Worker `ff28d996`
  (`migrate-2026-11-15-minimart-categories.sql` first); app `1a52498`.
- **Live, 2026-11-14 22:28–22:33 UTC** (the reader's first run after the
  deploy): all 394 live offers sorted in 27 calls, none unanswered: 58
  frozen, 161 food, 55 drinks, 114 snacks, 6 other. Against the checked
  bench, 377 of 391 the same; the 14 others are mostly calls either way
  (marinated chicken and shawarma frozen or chilled, Kako pies, pizza
  dough). "صحون" is 10 trays of vegetables for 9.95: food live, which the
  bench had wrong; boxed caramel popcorn went to food. Nothing was changed
  by hand.

**Addendum 12, 2026-12-04: VIVA, a "flyer" shop read from its Spotlight.**
The owner sent a Snapchat link (then a QR code from a VIVA flyer, which holds
the same link): "add it to mini mart viva with its logo".
- **The shop.** The link, `snapchat.com/t/AefpmESn`, is dead (Snapchat
  answers "This content was not found"). VIVA's Saudi page (myviva.com/ksa/)
  links `myvivasaudi`: "VIVAstores Saudi", Riyadh, 13.5k followers, a public
  business profile. Added with the owner's names VIVA / ڤيفا (the brand's own
  spelling on its flyer). Its picture is the red VIVA logo; the tile shows it
  once the engine has judged it at the shop's next check.
- **Why a new style.** VIVA posts no story. Its offers are Spotlight videos,
  one every 1–3 days, each a slideshow of 4–8 flyer pages (~3 s a page,
  12–20 products a page, each price in a drawn box), plus unpriced brand
  ads. Unlike مزايا التخفيض, the profile page lists them
  (`pageProps.spotlightHighlights`, 31 videos). The owner said "Yes" to
  reading them.
- **Measured on 41 frames of 3 videos** (Haiku, read twice as the PC reader
  does): the story rules kept 1 offer of ~150. The reader copies the product
  names into "lines" but not the boxed prices, so "a price counts only when a
  line prints it" dropped them. One product's old price is often another's
  price (Mersin 4.99 was 9.99, Sadia griller 9.99), and many products share a
  price, which the story rules merge.
- **The flyer rules** (`style: 'flyer'`, engine `220f674`):
  - its Spotlight videos of the last week are queued with its story;
  - every allowed frame (≤15) is cut at 540×960, the video's own size. At
    480 px "Milba" read "Milka", "Mersin" "Merlin";
  - an offer stands when both copies of a frame list it with the same name
    and price (no "only one at that price" pairing: it put the waffles' name
    on the fries' 5.99), in at least two frames;
  - an old price drops only its own product's twin;
  - a name shows the words both copies wrote;
  - the snaps wait for the PC reader, which reads 8 frames a call (11 frames
    = 20.6k answer tokens); Mistral never reads them;
  - offers end on the flyer's printed last day ("4 - 5 Dec 2026") when two
    texts print it, else a week after posting as before.
  Result on the bench: 110 offers from the two priced videos, 0 from the
  ad; page 1 18/18, page 2 13 of 14 at 540 px.
- **Known limits.** The cards show the whole flyer page the price was read
  from (product crops are built for a presenter's video only). A page shown
  in only one frame leaves nothing. Brand names can still be misread.
- Shipped: engine `220f674` = Worker `7893fa72` (rollback `b056c491`), no
  migration (the style column exists since addendum 10).
- Live (2026-12-04 09:02 UTC): the PC reader read VIVA's 4 Spotlight videos of
  the week: 56 frames, 117 offers, 14 calls.
- **Removed the same day.** Each card showed a whole flyer page. Owner: "do
  not repost a flyer in mini mart .. mini mart is for offers not flyers".
  VIVA's style was set to none, then the shop was removed
  (`DELETE /minimarts/shops?username=myvivasaudi`, soft). Its 50 live cards
  left the page at once. VIVA is now only a Brochures store (§74). The rule
  stands: a Mini marts shop never gets the `flyer` style, and a flyer page is
  never a Mini marts card. The style's code is still in the engine, unused.

**Addendum 13, 2026-12-07: Snapchat's new profile page.** Owner: "it seems
like the minimarket update jammed .. find the root cause and fix".
- **What happened.** No offer after 2026-12-04 18:28 UTC. The PC reader ran
  every 15 min as it should, but the queue was empty: every shop check since
  ~18:30 UTC that day said "no page data (HTTP 200)". Snapchat had moved its
  profile pages. `snapchat.com/add/<user>` answers 308 → `/@<user>`, a Next.js
  App Router page with no `__NEXT_DATA__`. Not a block: the page is the
  same for every browser, only built differently.
- **Where the story is now.** In the strings the page pushes with
  `self.__next_f.push([1,"…"])` (React flight rows):
  - ProfileView's props `{ username, variant, publicProfile }`;
    `publicProfile` has the title, address, picture and `activeStory`
    (`lastSnapId`, `snapCount`, `postedAtMs`);
  - the story = the `playback` (kind `story`) whose items hold `lastSnapId`;
    items `{ kind: image | video, id, src, posterSrc? }`, a video's `src`
    being its mp4. The other story playbacks are saved Highlights, never
    read (as before);
  - snap ids are the same as on the old page, so nothing already read is
    queued again;
  - an item has no time, but its id ends in two millisecond stamps; the
    second, rounded down to the second, equalled the old `timestampInSec`
    on the 3 stored offers checked;
  - text rows (`T<hex length>,…`) have no line end after them, so the rows
    are read by byte length: split on lines, mazaya.t's profile row stuck to
    a picture row;
  - mazaya.t comes as "public" with no profile data (Snapchat's simplified
    view): no story, as the old page said; another variant without profile
    data = a personal account (`not_public`); none = not found.
- **Cut pages.** Snapchat sometimes ends this page before the story arrives
  (seen from the PC once in ~10 fetches, from the Worker 3 times in its
  first 6, then whole). A page that names a story but does not carry it is
  an `error`: the shop is checked again in 30 min, and a story lasts 24 h.
- Shipped: engine `a305928` = Worker `82833acd` (rollback `470eaee9`), no
  migration; the profile is fetched from `/@<user>`. 128 test files passed.
- Live (2026-12-07 03:19 UTC): all five shops `ok`; t.sshoco 163 snaps,
  bshaaral 52, sweet-st 14 queued; the reader's first runs read 21 snaps,
  0 failures, 5 new offers. Snaps posted between 2026-12-04 ~18:00 and the
  oldest snap still on each story (~2026-12-06 10:00 for t.sshoco and
  bshaaral) are gone and cannot be read.

## 70. Ops console revision (2026-11-12)

Owner: "revise the engine ops .. find mistakes / error .. fix them .. study
it and list your recommendations", then "go with your recommendations ..
skip 5" (5 = tighten sign-in; not done).

- What was wrong. The console reported things that were not so.
  - Cron Monitor: `watches`, `maintenance` and `visionDrain` mapped to
    audit actions nothing writes, so they read "no runs" forever.
  - Status readers shared one "newest N rows" window of `ops_runs`. The
    price lanes write 3 rows a minute and filled it, so the weekly pipeline,
    the enrich rate and the latency figures fell out of view.
  - The Scheduler badge only asked "did any cron write a row lately". It
    stayed green through the weeks the pipeline fired on the wrong days.
  - Registry maintenance wrote no audit row while merges were frozen.
  - The digest and the price queue used the UTC date, not Riyadh's.
  - A POST body of `null` or a list answered 500 instead of 401 / 428.
- Fixes.
  - Every reader asks for its own action (indexed reads). Each schedule
    reads the rows it really writes; watch rounds come from `watch_runs`.
  - Scheduler also fails when the pipeline's `cron:fanout` row is missing
    30 minutes after a scheduled fire. Nothing automated acts on the badge.
  - Maintenance is always audited, with its origin.
- Added.
  - `src/crons.js`: one cron list for `scheduled()`, the console and the
    dev server. `crons.test.mjs` compares it with `wrangler.toml`.
  - `cron:retention` and `cron:backup` audit rows (both only logged to
    the Worker log before). Both are in the Cron Monitor and the digest.
    The digest also carries the Scheduler verdict.
  - Watch rounds older than 30 days are pruned daily. A watch keeps its
    newest round whatever its age.
  - Mistral key health in a durable record
    (`ops/mistral-key-health.json`), merged with the audit rows. A retired
    key now stays retired when no recent row carries usage. Written at most
    every 10 minutes per key, or at once when a key's standing changes.
  - `OPS_READ_TOKEN`: GET-only console access for automated checks.
  - Home shows the newest daily digest.
  - One store sweep per page load and per heal phase. The Pipeline card no
    longer rebuilds the whole health grid; heal shares one sweep across
    three steps (it ran four).
- Removed from the console page: the hidden Recovery Queue card, its Human
  review screen, and the one-button model selector (~450 lines). The server
  routes (`/api/recovery*`, `/api/vision/model`) are unchanged. The
  "Approve always renders" test now holds that the page carries the whole
  review screen or none of it.
- Shipped: engine `6987eaf`, Worker `8ed398b3`. Tests: 113 files pass.
- Seen live after the deploy, read with the read-only token:
  - Cron Monitor: pipeline, watches, enrich, verification, visionDrain,
    brochureResume, priceFallback, minimarts and digest all show real runs.
  - Home: 100% confidence, 18/18 stores fresh, Scheduler PASS, digest shown.
  - The read token gets 403 on a POST; no token gets 401.
- Not yet seen live: a `cron:retention` row (first due 2026-11-13 03:00
  UTC), a `cron:backup` row (Sunday 2026-11-15), a `registry:maintain`
  row (Monday 2026-11-16 05:45 UTC), and the key-health record being used
  (it matters only when no recent audit row carries key usage).
- Found, not fixed: several console reads in a row trip D1's overload guard
  ("Too many resources consumed within a 10 second window"). Home takes
  ~4.5 s and Queue ~5.5 s on their own.

## 71. Browse: Fresh and Frozen answer again, Lowest Ever removed, faster (2026-11-15)

Owner: "find out why i do have a warning message wait for 1 minute in browse
.. why is it slow .. i want to delete the lowest price section .. fresh
section is not working".

- The warning and the Fresh fault were one fault.
  - Every listing of the Fresh and Frozen departments, and of each aisle
    with a fresh/frozen counterpart (fruits, vegetables, chicken, meat, fish
    and the frozen aisles), answered 500 (`error code: 1101`) in 0.4 s. The
    app shows its one failure line for that: "Browse is unavailable right
    now — try again in a minute". Other departments answered.
  - Cause: the frozen-mark SQL wrote the offer's name pair out once per term
    (41 terms, about 70 KB). A Fresh or Frozen listing carries the mark
    twice, so its statement was 163 KB. D1 refuses a statement over 100 KB.
    The name pair grew with the 2026-10-23 names work; no test measured the
    statement.
  - Fix (`storage/browseStore.js`): the name pair is written once and tested
    as one column, `mark_names`. Same term lists, same test. Largest Browse
    statement: 31 KB.
- Slow. A cold `/browse` took 14.4 s live (15.3 s in the browser). D1 runs
  one query at a time, so the Biggest Drops row waited the same 15 s.
  - The tile-count query used the same oversized mark on every current
    offer: about 3 s of the summary's 3.8 s on a local copy of the database.
  - The 10,000-row candidates read served only the Lowest Ever rail.
- Lowest Ever removed, at the owner's word. Engine `RAIL_IDS` is
  `['drops']`; `rail=lowest-ever` answers 400 like the other retired rails.
  App: one row on the Browse home page, one request for it; an old link to
  the removed page opens the home page. A card keeps its "lowest in N
  weeks" note. The "Lowest price" sort and the Search tab were not touched.
  `browseStore.candidates` stays, with no reader.
- Checked before the deploy, on a local copy of the database (8,731 current
  offers, 2026-08): all 352 department and aisle listings (11,586 cards),
  the tile counts, brand counts and brand facets identical before and
  after. New test `storage/browseFrozenMark.test.mjs`: the listings on real
  SQLite, the SQL mark against its JS twin (NULL names included), every
  Browse statement under 50 KB; it fails on the old store at 166 KB.
  Tests: 116 files pass.
- Shipped: engine `f3d0065`, Worker `c2529f08` (rollback `ff28d996`); app
  `33623d8`. No migration.
- Seen live after the deploy:
  - `dept=fresh` 200, 56 cards in 2.9 s; `dept=frozen` 200, 58 cards in
    2.2 s; `aisle=fruits`, `aisle=chicken-poultry`, `aisle=frozen-poultry`
    200, each card in its own aisle.
  - Cold `/browse`: 2.05 s alone, 2.3 s sent together with the Biggest
    Drops row (was 14.4 s). Tile counts unchanged (Fresh 721, Frozen 835).
  - `rail=lowest-ever`: 400.
- Not done: `wrangler d1 execute --remote` was refused in this session, so
  no query was timed on the production database directly; the per-query
  times are from the local copy.
- Found, not fixed: `purgeBrowseCache` deletes the key `/browse`, but the
  app reads `/browse?v=…`, a different key. After an ingest the app's
  summary is not purged and ages out within the hour.

## 72. Browse: More answers, flavour words leave Fresh, the summary refreshes (2026-11-15)

The owner: "fix the two things you noticed" (a strawberry toothpaste under
Fresh Food; the home page not refreshing after new flyers). Measuring the
first found a third. Engine `a5605c1` (Worker `993f1bab`) then `7793202`
(Worker `d809b728`); no app change.

- **More was down.** The More department answered 500 on every visit: its
  listing bound 175 parameters (every mapped category of every source) and
  D1 refuses over 100; so since the saved-classification source was added on
  2026-10-23. Category lists are our own constants and are now written into
  the statement; the most any Browse statement binds is 9. On the local
  database copy all 352 listings are identical before and after. Live: More
  answers 200 with 60 cards.
- **Fresh by a name word.** With no retailer category the classifier places
  a product by a word in its name, and the words for fresh food are also
  flavours and ingredients. Of the 688 live Fresh cards 110 were placed that
  way and about 60 were not fresh food (Tic Tac, a toothpaste, meat
  grinders, noodles, cat food, canned tomatoes). A fresh guess is now
  challenged (`freshGuessChallenge`; the rule is in HANDOFF §10). Measured
  on 11,172 live cards: 63 leave Fresh, none enters by the rule, nothing
  outside Fresh moves by it.
- **Re-filing.** `POST /enrich/refile-fresh` rewrites one saved field
  (the classification) of current offers the rule moves, nothing else. The
  first dry run on production showed canned chopped tomatoes heading to
  Juices (the Arabic reading says "in tomato juice"); what the challenge
  itself names now outranks every later name-word step (`7793202`).
  Applied: 140 scanned, 65 written: 29 to review (More), 11 canned food,
  4 appliances, 4 noodles, 4 kitchen, 3 snacks, 2 pets, 2 bread, and one
  each to dental, candies, bath, dried fruits, sauces, frozen. A second run
  moves 0. The first apply call answered 500 with nothing written (the
  database was busy straight after the dry run); the retry went through.
  Each row's field as it was is kept in
  `Desktop/claude/backups/refile-fresh-2026-11-15-before.json`
  (`savedBefore`), enough to put any row back.
- **Summary cache.** The write paths deleted the cache entry `/browse`, but
  the app reads `/browse?v=…`, stored under that URL, so nothing was ever
  cleared; and a Cache API delete reaches one location only. The summary is
  now cached under its shape and a data generation kept in the object
  store, which each such write replaces (`markBrowseChanged`). Browser
  2 minutes, edge an hour.
- Checked live: the Biorepair Kids toothpaste is under Dental and gone from
  Fruits; Tic Tac is gone from Fruits; `/browse` 200 in 2.9 s cold.
- Tests: 117 files pass (new `knowledge/freshGuess.test.mjs`, 51
  assertions; `browseFrozenMark.test.mjs` also holds binds to 40).
- Left in More on purpose (refused, not guessed): Urussa Chicken, Al Abeer
  beef bone-in, Morning Delight smoked beef slices, Dari squash cubes,
  Herfy chicken rings. Still wrong under Fresh, not touched: Penne Chicken
  Marinara, a fish hand grill, canned luncheon under deli, a breaded
  Tanmiah fillet. "DAC" dish liquid lemon went to Kitchen & dining, not
  cleaning.

**Addendum 1 (2026-11-15, "Fix the rest").** Engine `4428247` + `673ba9e`
(Worker `db7ac285`). The products the pass above left: explicit phrases
for penne (pasta), a BBQ / hand grill (tools), "luncheon" (the can), DWL /
dishwashing liquid, degreaser (cleaning); "breded", the misspelling on a
live Tanmiah card, joins the processed-form frozen marks. Branded meat
keeps its fresh aisle when the name has a butcher's cut or is nothing but
the brand and the meat; smoked meat beside a brand goes to the deli.
Measured on 11,172 live cards: exactly the intended cards move, nothing
else. The re-filing route now also lists rows the rule already moved, so a
row can leave review. Applied: 13 written (3 luncheon cans deli to canned
food, Jif x2 to cleaning, Morning Delight x2 to deli, Al Abeer beef to
meat, Urussa Chicken to chicken, DAC to dishwashing, the Tanmiah fillet to
frozen chicken, Penne to pasta, the grill to tools); a second run moves 0;
seen live on the Tools, Dishwashing and Prime Chicken pages. Prior values:
`backups/refile-fresh-2026-11-15-pass2-before.json`. `4428247` was pushed
with one stale assertion (it still expected Jif refused); deploy.mjs
refused it and `673ba9e` corrected the test before anything was deployed.
Still in More, refused: Herfy chicken rings, Bess Mix chicken in gravy,
Al Kabeer kebabs, Dari squash cubes. Not judged: "Tomato Cherry Glass",
"Garlic Fish", "Chicken Tikka 500g" (no brand, kept under Fresh).

## 73. Flyer price archive: every old flyer price kept before pages go (2026-11-17)

**Ask (owner).** R2 holds 3.55 GB, mostly brochure pages. Before deleting old
brochures, make sure their data is indexed — e.g. "تندرينا تونا 185": every
price since the beginning, with its date and store. Then the old brochures may
be deleted. The school buckets are not to be touched (they were not).

**Measured.** Bucket `brochure-engine`: 459,638 objects, 3.55 GB — page images
2.03 GB (11,849 files, 760 editions), Vision evidence 0.94 GB, weekly D1
backups 0.36 GB, Mini marts 0.15 GB, August archives 0.04 GB. Only 4
`brochure-data/` snapshots existed: the 706 editions pruned in July–September
lost their pages without one. `offers` rows are deleted 14 days after expiry
with no copy, and `price_history` keeps only first sightings and price
changes under identities that split on OCR text — live `/prices` showed
Tenderina 185 g twice.

**Recovered** (scratch analysis, then `backups/price-archive-2026-11-17/`):
offers from the 7 weekly D1 backups (2026-10-08 → 11-15), the three August
`d1-retention` archives, the 2026-08-26 desktop dump and the 4 snapshots
(202,264 priced offers); then the gap weeks (W29, W34–W37) from
`product_sightings` (14,380 exact offers), `price_history` points no archived
offer explains (26,081 matched to an offer by crop URL, 24,646 kept as
history rows) and Vision evidence names (46,099 records fetched through
`/asset/`, since the Cloudflare API allows ~4 reads/s). Check: in October and
November, where every offer survives, only 36 of ~70k history points were
unmatched. Total 267,371 dated prices, every week from W25 to W45 at
10k–17k. Tenderina 185 g: 23 flyer prices in 6 stores, 2026-07-14 →
2026-10-27 (was 2).

**Per brochure** (hotspot products with a saved price): of 659 expired
editions with pages, 538 (1.41 GB) are complete; 99 (0.37 GB) are not —
about 4,000 products whose price exists only in the page image (1,800 lost
with pruned offers, ~2,400 never in D4D's priced feed); 22 have no hotspot
products. Those keep their pages.

**Built** (engine `ea41f57`, app `7072775`, both pushed): `offer_archive` +
FTS trigram index (self-creating), the archive copy inside
`pruneExpiredOffers`' batch, `GET /prices/archive` and `/stats`, guarded
`POST /prices/archive/import`, a retention pass deleting pages 15 days after
expiry once every hotspot product is archived (snapshot first), and تونا =
tuna in both matcher mirrors. 119 test files pass. **Not deployed**:
`node deploy.mjs` was refused by Claude's auto-mode check; steps in
HANDOFF §11. A cold copy of the rows is in R2 `price-archive/2026-11-17/`.

**Found on the way.** `GET /asset/<key>` serves any key in the bucket,
including `backups/d1/…` (watches, alerts, every table) to anyone who
guesses a path.

**Deployed and run (2026-11-17, owner's go-ahead).** `node deploy.mjs` →
Worker `337a14c5` (rollback `db7ac285`). `import.mjs` loaded 267,318 rows; 53
were refused because they carry nothing searchable (no name in either
language, no size, no category — only a price and a crop link). Live
`/prices/archive?q=تندرينا تونا 185` and `Tenderina tuna 185g` both return the
23 prices of the dry run. `prune-pages.mjs` ran the engine's retention 9
times: 260 brochures lost their pages (2,847 images; page images 2.03 →
1.55 GB). The first run's later steps (price pending, history, watch runs)
hit "D1 DB is overloaded" and were skipped for that run; no errors after,
and live `/prices` answered 200 throughout. 207 brochures keep their pages,
not 99 as estimated: the local estimate excused any product ever marked
rejected, pending or superseded in a weekly backup, the engine excuses only
`rejected` rows still in `price_pending`. Re-run with the engine's rule the
estimate gives 268 (close to the 260 pruned); the 127 extra keepers hold
~3,100 products rejected by the price fallback whose rows have since been
pruned — their price exists only on the page, so keeping them is right.
The import's `inserted` (2,538,058) and the prune's `archived` count include
the FTS trigger's writes; they are not row counts.

## 74. VIVA: a store whose flyer is read from its own website (2026-12-04)

Owner: "Add the viva flyer to the app as a new shop since it is not going to
use the d4d pipeline we should extract its flyer from its Saudi site .. cut
the flyer into crops and let haiku read it .. If the offers already in the
flyer .. we should not extract them again".

**The source.** VIVA is on no aggregator. `myviva.com/ksa/promotions/` shows
its weekly flyer in a dFlip flipbook. The PDF is in the page script
(`window.option_df_<id> = {…"source":"…/WK492026_KSA_LEAFLET_BSD_A4_8PP_Final.pdf"…}`),
and the file name changes every week. Week 49 ("2 - 8 Dec 2026") has 8 A4
pages, each one picture (1613×2281) with no text layer. The site is behind
Cloudflare's bot check, so the Worker never fetches it.

**How it is read (engine `7c7f462`).** On the owner's PC, after the Mini
marts reader's rounds and at most once an hour, `pc-reader/flyer.mjs` does
the following:
- finds the PDF with the provider's resolver (`src/providers/viva.js`);
- asks the engine whether that flyer is read already (a flyer is read once,
  and a stopped run resumes at the next page);
- renders the pages with PyMuPDF;
- reads each page with Haiku:
  1. Haiku lists every offer on the page with a rough box;
  2. it boxes each offer again inside a zoomed piece of the page around it.
     A page-wide box is off by 15–25 px, which cut the price line off small
     second products such as Beef Mince and Blueberry;
  3. each crop is read again on its own, with no hint. An offer stands only
     when the crop shows the price, count and name the page reading gave.
     Otherwise its wider piece is read, and then nothing is kept: missing,
     never wrong. Old prices are kept only when both readings give the same
     one.

The PC then posts each page and "done". The engine writes the flyer's
package under R2 `flyers/pc/` and ingests VIVA at once:
- an images brochure with its pages and tap boxes;
- one offer row per crop: the price comes from the two agreeing readings, and
  the crop is served publicly as the offer's picture;
- Stage-1 Vision then reads the crop like any D4D crop. Inside the Worker
  the crops are read from the bucket (`ownAssets.js`); a Worker cannot fetch
  its own URL.

With no valid flyer read, VIVA shows its promotions page as a link. Rules:
`src/pcFlyer.js`. Tests: `src/pcFlyer.test.mjs`.

**Measured on week 49:**
- 128 offers found and 123 kept (96%);
- the printed dates were read from every page;
- 50 Haiku calls, ~9 min with two pages at once, ~$0.09 list-equivalent.

The 5 left out were offers whose crop never showed the same price under
that name.

**Not extracted again.** VIVA's Snapchat (Mini marts `myvivasaudi`, §69
addendum 12) shows the same flyers' pages. A Mini marts offer that the
website flyer already has is not saved; "the same" means the same price,
the same count, and a name match of at least 0.5 (Jaccard). Publishing a
website flyer also retires the same deals saved earlier. The weekend flyer
(4–5 Dec) and older weeks are only on Snapchat, so those still come through
Mini marts.

**Known limits.**
- A two-product panel can give a crop that shows both products. Stage-1
  Vision's second read (told the price) settles one with two prices. One
  with two products at the same price (Cherry / Blueberry 7.99) can still
  get the other's name.
- Crops under `flyers/pc/` are not pruned yet (~6 MB a week).

**Addendum 1, 2026-12-04: Brochures only.** VIVA's Mini marts shop showed
whole flyer pages as cards and was removed the same day (§69 addendum 12;
owner: "mini mart is for offers not flyers"). VIVA is now in the app only as
its own store under Brochures, like the D4D stores. "Not extracted again"
above has nothing to do while the shop is removed.

The first scheduled flyer check (09:27 UTC) ran before the deploy and got
404. It still stamped the hourly check, so the next run skipped. The check
is now stamped when a run starts, and that first flyer was read with
`node reader.mjs --once --flyers`.

Owner, the same day: "the flyer should be identical to the rest of the
flyers .. it should be clickable with a card that follow the same rules".
It was built that way (pages, tap boxes, offers linked to their boxes), but
`/brochures/hotspots` found a flyer's offers only through D4D's leaflet URL.
VIVA's flyer is a PDF, so its boxes would have come with no products, and the
viewer leaves such a box untappable. The route now also looks the flyer up by
the PDF's file name, the id its offers are stored under. Engine `1a1db73` =
Worker `470eaee9` (rollback `39e10ce2`): 124 of 124 VIVA spots open their product.


## 75. Price Alert v5: the price alert rebuilt from scratch (2026-12-07/08)

Owner, 2026-12-07: "fix the price alert .. get the idea from the existing
tool then rebuild it from the scratch .. i want it to be useful not a tab full
of bugs and gaps .. investigates its weakness build a solid one". Deploy
approved the same day ("Yes, deploy it"), only once every check passed.

**The audit of Value Watch v4.** It covered 5 watches, 17 alerts, 305 rounds
and 0 owner verdicts in 5 weeks, and found 11 weaknesses:
1. Real deals were lost in the "Not decided yet" pile. The checks' unsure
   answers were never asked about.
2. Nobody was told: no push, and 7 of 17 alerts were never seen.
3. A size parser of its own misread flyer sizes, with no plausibility check.
4. Verdicts were keyed by the shop's listing id, so a flyer re-render or a
   site move judged everything again.
5. A new watch alerted on itself: the target was pre-filled from the price.
6. Flyer deals waited for the 07:00/19:00 rounds.
7. Coverage gaps: a hard-coded store list, and no Mini marts.
8. Tab actions were missing (target, pause) or dangerous (delete).
9. Arabic and RTL were half done.
10. The same product could be watched twice and alert twice.
11. Old false alerts still showed as real.

**v5** (engine `src/priceAlert/`; design `brochure-engine/PRICE-ALERT.md`;
app `src/priceAlerts.js`):
- Tables of its own; v4's are untouched.
- A verdict per listing key, so it survives re-renders.
- A 10-rung identity ladder ending in a two-vote judge.
- A value per item with a plausibility check.
- Episodes with "target" and "lower" alerts, a seed so a new watch never
  alerts on itself, and alerts that end when the offer does.
- Questions, asked once.
- Durable 07:00/19:00 rounds that retry only the failed stores; index
  passes; a flyer pass on new offers.
- Profile-scoped routes, a link code for a second device, opt-in Web Push.

**Proof:**
- Engine tests: all files pass (`priceAlert.test.mjs` 142 checks at deploy,
  168 after the 2026-12-08 fix). App tests: 30 files pass.
- Labelled benchmark (`benchmarks/price-alert-2026-12-07/`): six runs found
  54, 59, 59, 56, 60 and 60 of 60, with 0 false matches in every run (v4:
  56/60 that day).
- `conflicts.mjs`: 0 on SAME, 0 on 1,060 twin pairs.
- Flyers f1: 19 of 23 found, 0 false.
- Staging end to end, on a Worker with its own D1 and the real minute tick
  under a clock override:
  - create, index (seed held until complete, a failed store retried), a
    question answered no;
  - an alert from `/watches/observe`, hide, empty state;
  - target edit (re-seeds), pause and resume, Check now (429 within 10 min);
  - link code and join (single use), profile isolation;
  - delete (its listings, events and runs go too);
  - rounds: claim, retry only the failed store, complete;
  - the old routes answer 410.

**Fixed on the way:**
- An alert ended when the target changed while its offer was still on: it is
  now judged against its own target.
- Link codes were never pruned.
- The badge counted ended alerts.
- App polish: the dialog per litre, thumbnails, the empty state after hiding
  the last alert, the browser-store chip, a paused watch's actions,
  "out of stock".

**Migration:**
- The first production attempt was refused atomically: v4's `watches` has
  no `updated_at`.
- Rehearsed on a backup copy with the real store code. The rehearsal found
  two more fixes: doubtful alert ids carry a `_target` suffix, and v4's
  barcodes are comma-joined, not JSON.
- Applied: 5 watches kept their ids, owners and per-item targets. 17 alerts
  were moved, all ended, 3 marked doubtful, seen flags kept.
- ⚠️ Never run it again: it would bring back, from v4's table, watches
  deleted in v5.

**Deploys:**
- Engine `c0e20c5` = Worker `1f222570` (rollback `82833acd`); app `4e2c35e`
  (before: `b2b8581`).
- The first live sweeps raised no alert and 10 questions, 6 of them noise.

**The 2026-12-08 question fix** (engine `3e01a44` = Worker `b20eeb42`,
rollback `1f222570`):
- An unsure listing is asked about only when it names the watched brand.
  The judge had said "same brand" for Amazon titles that name none.
- A value under a quarter of the target is never asked about and never
  alerts. Example: Tamimi table napkins at 0.05 "a piece" on a kitchen-roll
  watch.
- A value within 15% under the target is never "too low". On the Uno watch
  the median per roll (2.63) put the 1.25 target itself below the "too low"
  line, so no deal at the target could ever alert.
- The owner's yes now lets a too-low value alert, as §7.5 said;
  `eligible()` still refused it.
- Paper and wipes by use (kitchen, toilet, facial, table, wet) became a
  conflict group. Measured on the 2,280 live listings: 53 tissue listings
  rejected, 45 of them already rejected by the judge, 0 matches vetoed.
- Open questions now end on their own once they no longer apply. A sweep
  that did not look at the listing holds it to the value it was asked with.
- The replay predicted that 5 of the 10 questions would end, all of them
  noise. The 4 useful ones and one borderline variant (Panda Goody light
  tuna on a Tenderina watch) stay. Live, the first pass ended 4 at once. The
  fifth (Amazon) waits for Amazon, which was answering HTTP 502.

**Known limits:**
- The judge can accept a name that leaves out the variant, and its verdicts
  vary between runs.
- The 8-pass index cap can clear the seed with listings still waiting. A
  listing judged later, at or below the target, could then alert although it
  was already on sale.
- The connector answers 502 at times for Danube and Amazon; rounds retry
  those stores.
- Store names stay in English in the Arabic UI, as everywhere in the app.
- Push waited for the `VAPID_PRIVATE_JWK` secret. It was set on
  2026-12-08 at the owner's "Yes": a new P-256 key, checked first against the
  engine's own `push.js` (a valid ES256 signature, the 65-byte public key,
  the push service as `aud`, `exp` 12 h, the public app URL as `sub`, no
  body). Engine version `ec52e3eb` (`3e01a44` plus the key) serves the
  matching key at `/price-alerts/push-key`. `/price-alerts/ops` reports
  push on, and the live Alerts tab shows "Tell me on this device".

**The 2026-12-08 ended-alerts fix** (the owner: greyed alerts, and their
links show another price):
- The greyed cards were the old v4 alerts, carried over as ended history
  (11–25 Nov). They still wore "At your target" with Open the deal and Add
  to cart, so the link opened today's price. Live D1 then: Tamimi tuna 8.50
  (card 6.00), Panda Uno 6+2 13.99 = 1.75 a roll (card 10.00 = 1.25), Amazon
  tuna with no price. The cards also said "pays 10.00 for one piece": v4
  never kept the pack.
- App: only alerts still on are listed. Ended ones (v4's and v5's) fold
  under "Ended alerts (N)", closed, as "was {value} at {store} · {date}",
  with a line that the deal is over and today's prices sit under each
  watch. Their only action is Hide. With nothing on, the tab says "No deal
  is on right now".
- The same symptom could reach a live alert: it kept the price it was
  raised at while its listing moved within the target, a second "lower" on
  one listing reused the first one's id (dropped, push too), and a "close"
  alert never ended on price. The engine part answers each: `GET
  /price-alerts` sends `now` (price, per item, pack, check time) for every
  live alert; a newer alert on the same listing ends the older one; a
  "lower" alert id carries its value; a close alert ends above the close
  line. The app shows `now` when it is there.
- Deploys: app `105fe38` (version pa6) first; then, at the owner's "Yes",
  engine `d4f794c` = Worker `729390e4` (rollback `ec52e3eb`; the push key
  carried over). 181 alert checks and all 127 engine test files passed. Live
  read of the phone's profile afterwards: the Lulu flyer Uno card carries
  `now` = 9.99 for 12, last checked 02:39 on 8 Dec; its 5 old alerts are
  ended and folded.

**The 2026-12-08 Lulu, Carrefour and Open fixes** (the owner: "Lulu = can't
look and other missing engines like Carfoure find out why and fix / Add
look again for old alerts / I mean the online website"; then "When I hit
open it landed me on brochure not the product in the brochure"):
- Why the two stores were missing: re-probed, Lulu's firewall still answers
  every Cloudflare Worker 403, and Carrefour sends a server a 53-byte empty
  page. The engine searches the other 7 online stores (all answering); it
  marked Lulu "blocks checks" and never asked Carrefour. Both answer the
  owner's Chrome, which "use my browser" (the relay, 2026-11-12) already
  uses for the owner's own searches.
- App `af0dcdf` (pa7): with the relay code set on the device, Check now on a
  watch reads Lulu and Carrefour in that Chrome with the watch's search words
  (the owner's extra words, then the engine's plan, three at most per
  store) and posts what came back to `POST /price-alerts/observe`, which
  judges it like any store's listings and may alert. Only the button starts
  it (the owner's rule: no timer, no engine round). The two stores are read
  side by side, but posted one at a time and before the engine's own check
  is queued: that check runs within a minute, and two judgings of one watch
  at once write over each other's state. A refusal stops that store (the
  extension waits an hour by itself); its line says why.
- Chips: "Lulu ✓ {time} (your browser)", "last checked {date}" after 12
  hours, "press Check now", or, without the code, "needs your browser" with
  a "Use my browser" button. A live alert last read over 13 hours ago says
  "last checked", not "still on" (a browser reading is not refreshed by the
  rounds). No engine change.
- Ended alerts with an online store's link got "Look again" (today's page).
- Open on a flyer deal: the engine links one as `#/brochures?brochure=…
  &page=…&offer=…`, but nothing read those links, so Open showed the list
  of flyers. App `7d173ab` (pa8): `flyerLink.js` resolves the link with
  `localLandingForOffer` (exact brochure id only, never another flyer) and
  opens the viewer on the page with the offer's card; on the Alerts tab it
  opens over the tab, and the Brochures route does the same for the
  address, then drops it. Checked in the preview on the live link of the
  owner's alert: Lulu "Grand 17th Anniversary", the Uno kitchen towel card
  at 9.99 (was 17.75), 0.83 a piece; Back twice returns to Alerts.

**The 2026-12-08 Watch again and pictures** (the owner: "old alerts ,, you
add show the shop .. i want add it to watch again fix it", then "try to add
pic to all watch do not give it a gray box"). App `48f426f` (pa9):
- "Look again" became "Watch again". Live data: all 5 watches active, 15
  ended alerts, each on an existing watch (deleting a watch deletes its
  alerts). So it checks the stores again now (Lulu and Carrefour in the
  owner's browser first, with the code), or resumes a paused watch; the
  row says "Watching" and when a new alert comes. The engine already
  alerts again when a deal comes back after going above the target.
- All 5 watches had no picture: v4 kept none. Each has matched listings
  with photos (3 to 22) and a best listing with one. The card takes its
  own picture, else store photos (best, alerts), else flyer crops, else
  the first matched listings (one fetch per session); a picture that fails
  tries the next; none left → the product's icon (`productIcon`: the
  longest quick-add item the name names), never a grey box.
- Checked in the preview with copies of the owner's watches (fetch stubbed,
  nothing sent): 4 of 4 cards with pictures, one icon; Watch again on an
  active and a paused watch. Tests 33 files, 0 failed.

**The 2026-12-08 value per kg, litre or piece, with ticks** (the owner:
"the watch is stricktly looking for the same size .. what i do care about is
the value 1000 g for 30 sr is better than 800 at 28", then "add ticks …
the default is the value + the brand … full fat .. sub categories … then
a tick if it does not matter .. the the size .. the value should be our
priority"). Engine branch `price-alert-value-basis` @ `4b3e00c` (not
deployed yet), app `059485e` (pa10, live):
- A watch compares every size of its product by the price per kg (grams),
  litre (millilitres) or piece: `product.basis`, `basisOf`. Grams never
  against litres. Ticks (`product.match`): the brand and each variant the
  name states (fat, freshness, medium, oil) on, the size off.
- Measured before the rules were fixed: asked about other sizes, the judge
  said "yes" to other brands and other products (9 false deals on the live
  watches, then 5 of 5 wrong). So with the brand ticked another size counts
  only by a rule (the same title apart from the size, the same brand saying
  the same thing, a barcode) or the owner's yes; with any brand the judge
  decides. A reference with no readable brand (Nature Land on Amazon)
  rejects listings naming a known brand it does not name.
- Proof (engine `benchmarks/price-alert-value-2026-12-08/REPORT.md`):
  online 60/60, the 43 new matches all the same product in another size;
  flyers 0 false as stored, 1 other-size match (not a deal) as migrated;
  rule conflicts 0 on 1,060 twin pairs; the 8 live watches: 20 new
  other-size matches, all right, none under target, no alert on a judge
  yes. Migration rehearsed both ways on a local copy, 0 problems.
- Targets move by one factor per watch: tuna 6 a 185 g can → 32.43 a kg,
  6 an 80 g can → 75 a kg, mozzarella 28.58 a 900 g bag → 31.76 a kg;
  milk per litre and kitchen rolls per roll stay as they are. Every watch
  starts fresh (seeds), so nothing already there alerts.
- App: the dialog and the watch details ask per kg / litre / piece with
  the pack equivalent ("= 6.00 for 185 g"), show the ticks, and every value
  says what it is per and what the listing sells ("pays 2.49 for 80 g").
  Alerts raised before keep their own unit ("was 5.50 per 185 g").
  Checked in the preview at 375 px, English and Arabic, with stubbed engine
  answers (nothing sent): ticks saved as `{match}`, create sends the
  target per kg, the old engine's answers draw exactly as before. App tests
  all pass.


## 76. noon.com in the browser check, next to Lulu and Carrefour (2026-12-10)

- Why: the owner saw a Noon price of 24.95 that no alert caught. The
  engine's "noon" is Noon Minutes (`minutes.noon.com`); noon.com, the
  marketplace, is another catalogue with other sellers, and it refuses
  servers (Akamai). Which product was 24.95 was not identified: no watched
  product showed it on noon.com from a Riyadh location.
- noon.com's search page carries a TanStack Start payload (`$tsr-stream-barrier`);
  a product is an object with `catalog_sku`, `sku`, `brand`, `name`,
  `price` (list), `sale_price` (now), `url`, `image_url`, `is_buyable`,
  `stock`, `key_highlights` (the size). 50 a search, under 1.3 s.
- Connector `eda186bb` (`4b0b8c3`): `/search?provider=noon&via=browser`
  goes straight to the owner's browser through the relay; a plain Noon
  search stays Noon Minutes. Relay extension 1.3.0 reads noon.com
  (`readNoon`); 401/403/429 or a challenge page stops, never retried.
- Engine `f69a94ca` (`4b0b8c3`): noon is a browser store, host
  `www.noon.com`, rows `br:noon:<sku>` (12 h, judged like any listing);
  `check.js` reads noon.com for the Claude-in-Chrome skill and its report
  reads the v5 answer.
- App `0b4a7a0`: Check now asks Lulu, Carrefour and noon.com; the online
  "Noon ✓" chip stays and the browser chip says "noon.com". An answer that
  did not come through the browser is refused.
- Proof: one real noon.com fixture (3 products) drives both readers'
  tests; connector, engine (128 files) and app (34 files) tests pass; the
  watch card checked in the preview in English and Arabic; live: the
  engine lists noon among browser stores, the connector asks for the
  browser code, plain Noon still answers from Minutes. The extension's own
  noon.com read waits for the owner to reload it (1.3.0).
- **Search too (same day).** The 24.95 was Baja mixed nuts 450 g
  (`N33004755A` and three twins, was 42.78–52.44), a product nobody
  watched, so the owner had seen it in search, where Noon is Noon Minutes
  (49.60–54.10). The search now has a store **noon.com** right after Noon
  (id `noonweb`, so its chip, filter and remembered choice stay apart from
  Noon Minutes'), read by the owner's Chrome like Lulu and Carrefour
  (`RELAY_STORES`); no code → "tap to use your own browser". Icon
  `icons/stores/noonweb.webp` = Noon's logo with a browser-window badge,
  drawn locally. One search now asks the PC three times (the extension
  allows 30 a 10 min). Checked in the preview with stubbed browser answers.
  Known: Noon spells the brand باجا, so a search for "باجة" puts both Noons'
  Baja listings under "Related products" (it did before noon.com too).
- **باجة = باجا (same day, owner: "yes make باجة match باجا"):** one
  wording pair in both matcher mirrors (`SEARCH_WORDINGS`; engine
  `f86cf06` = Worker `dae269ca`, rollback `f69a94ca`; parity vectors 0
  cases changed). "باجة مكسرات مشكلة" now puts noon.com's 24.95 listings
  in the main list (9th and 10th, cheapest first), "باجة" all four; the
  wrong brand مهباج stays wrong. Flyer search answers both spellings alike.
- **مشوي = محمص (2026-12-11):** the owner searched "باجا مشوية" (the tin
  says مشوي BBQ) and still did not see the 24.95. noon.com names that tin
  "مكسرات مشكلة ومحمصة", and the matcher took مشوية ≠ مشوي ≠ محمصة, so
  every Baja tin in every store was half a match (Related, behind Baja
  coffee and tea). Found from Chrome's own cache of the extension's Lulu
  reads (the queries) plus a replay of noon.com's answer (the tin is
  noon.com's first hit). One synonym group in both mirrors (`SYNONYMS`:
  مشوي, مشويه, محمص, محمصه; parity vectors 0 cases changed). "باجا مشوية",
  "باجة مشوية" and "باجة مكسرات مشكلة مشوية 450 جرام" now put the tin in
  the main list; unsalted (غير مملحة) stays out.
- **…and noon.com turns the owner's Chrome away (same day).** A connector
  watch during a Check now showed the noon.com ask answered in 0.4 s, not
  the 1.3–2.5 s of a real search page. Replayed without noon.com's cookies,
  noon.com answers HTTP 200 with Akamai's 2.6 KB "Powered and protected by
  Akamai" puzzle page (sec-if-cpt-container); the extension called that "a
  new page format" (chip: "your browser could not read the store") and
  kept asking. Extension 1.3.1 (connector repo `f37f4d2`) takes it as a
  refusal: noon.com stops for an hour and the chip says so. Never worked
  around. So noon.com in search answers only when noon.com lets this
  Chrome read; the مشوي fix above still helps Noon Minutes and every store.

- **An open flyer re-asks for prices that were still coming (2026-12-16):**
  the owner tapped Othaim's Rabea tea and saw a bare "شاي" with no price and
  empty facts, 20 minutes after Claude had priced it (10.00, was 18.99). The
  viewer kept its first copy of the flyer's offers for the whole session and
  the engine let phones keep it an hour, while Vision prices a new flyer's
  unpriced products over its first minutes. Now `loadHotspots` asks again
  after a minute while a product is pending (ten while only refused ones
  remain, never once all are priced), past the browser copy; a tap on an
  unpriced product asks after 15 s, and the open card and the page's spots
  redraw when its price has arrived (`sheet.refresh`). Engine 8fc4e152 serves
  the doc for 1 min / 10 min / 1 h to match. brochure.js, sheet.js,
  viewer/index.js v=20261216.settle1; `hotspotsRefresh.test.mjs`.

## 77. The app uplift: discounts, brands, speed, Search, cart (2026-12-22)

Asked for: a better app with every feature kept, "biggest discounts" and
finding brands first, a restore point per milestone. Frontend only; the engine
was not changed. Each milestone is a tag on `main`:

| Tag | Commit | What |
|---|---|---|
| `restore/2026-12-22-0-start` | ebe8521 | before any of it |
| `restore/2026-12-22-1-biggest-discounts` | 596f2ac | Biggest discounts rebuilt |
| `restore/2026-12-22-2-brands` | 690462f | find box, A-Z bar, starred brands |
| `restore/2026-12-22-3-speed` | e52dae8 | kept app (`sw.js`), Brochures page |
| `restore/2026-12-22-4-search-cart` | efc5a8e | Search start page, sizes, Best value, cart, logos |
| `restore/2026-12-22-5-smooth` | 2fd5ea7 | lighter on slow phones |
| `restore/2026-12-22-6-card-and-instant-browse` | 3941adb | §78 |
| `restore/2026-12-22-7-iphone` | 0407702 | §79 |
| `restore/2026-12-22-8-steady` | b6c0e1f | §79, steady |
| `restore/2026-12-23-9-searches` | d8bd13e | §79, searches |
| `restore/2026-12-23-10-opening` | 56a2f84 | §79, the opening |
| `restore/2026-12-24-11-flyers` (until the PC makes it: branch `restore-11-flyers`) | ab4b0fd | §79, flyers |

Measured in headless Edge with the CPU slowed 4x, on a busy PC (noisy): search
"milk" blocked 7.7-11.8 s in all, now 4.6-4.9 s; longest block of All brands
4.2-5.7 s, now about 0.6-1 s. Matcher 1.9-2.1 s, now 0.22 s on 200 offers x 10
queries with identical answers. First paint on a return visit 0.27 s.
Not verified: a real iPhone, a real push notification through the new `sw.js`.

## 78. The product card first, and Browse at once (2026-12-22)

Owner: Browse "loads up to 4 secs", and a product in Search or
Browse "loads the flyer unnecessarily; make the flyer an option in the product
card".

**Card.** A tap opened the whole flyer and laid the product sheet on it. The
sheet now opens by itself over the page (`productCard.js`), 20-40 ms after the
tap in a warm app, with the flyer as a button; closing the flyer comes back to
the card. An unpriced product leads with "See the price in the <store> flyer".
A long brand name (Philadelphia) is set smaller in its box, never broken
(`fitWords` in sheet.js), and sizes written by the engine say their units in
Arabic (`sizeWords` in sizeChips.js: to show, never to compare).

**Why Browse waited.** Not the network: the live log says `D1 DB is overloaded.
Too many resources consumed within a 10 second window`. Asked calmly one after
the other, 5 to 7 of 8 lists were refused. Each list read 570,000-600,000 rows
(0.6-0.8 s): it joined a GROUP BY over all of `price_history` for the 120 cards of
a page, and read each offer's 3 KB classification once per mention in the filter.

**App (live).** Kept lists show whatever their age up to three days and are
refreshed behind; a new list starts with its known top; reading ahead is calm;
a list the shopper has left is not asked again. Live site, headless Edge: the
next day home 0.24 s, departments 0-70 ms. A first visit still depends on the
engine: 2-3 s, or 5-8 s while it refuses.

**Engine (ready, not deployed).** `browse-fast` = `abf1e7f`: history only for the
picked page, the classification once per offer, lists cached at the edge like
the summary, the last copy when D1 refuses. 28,426 real offers with 527,000
history rows: every column of 15 lists, the summary and 4 brand pages identical;
same PC, drops 2.4 -> 0.4 s, a store 2.0 -> 0.1 s, a department 7-10 -> 3-4 s.
What is left of a department is loading that JSON once per offer; a stored aisle
column would remove it, at the price of a migration.

## 79. Made for the iPhone (2026-12-22)

Owner: "I used the iPhone almost all the time so the pc version is not
important. I tried it now in iPhone and found it slow." Everything before this
had been timed in a PC browser. So this round was measured in Safari's own engine
(Playwright's WebKit at iPhone size, §9 of HANDOFF). It has no fast JavaScript
compiler, so the numbers are for comparing, not a real phone's.

**What was slow, largest first.**
- The app was 92 files. WebKit needed 2.6 to 3.7 s to read and start them at
  every opening. Packed into one (`dist/app.js`, by `scripts/stamp.mjs`) it needs
  about half a second.
- The first products waited for the app, then for the kept list, then for their
  pictures. The list and the first three pictures are now fetched by a small
  script in `index.html` while the app loads (`firstScreen.js`).
- HungerStation hands out original pictures: 1.6 MB each, one 4227 pixels wide and
  10 MB. Two searches loaded 14.4 MB of them, now 0.5 MB (`pictures.js`).
- Cart and Search answered a tap after 2.3 and 1.3 s, because flyer covers were
  being shrunk on the page at that moment. A worker does it now, one at a time.
- Each search card carried two blurred buttons, 27 blurs for 12 cards, and every
  grey placeholder was a moving gradient. None are left.
- `:hover` looks stuck after a tap, two quick taps on "+" zoomed the page, three
  fields zoomed it, and a pressed button showed nothing. All four are fixed.

**Measured on the same PC, local copies, live version before / after:**

| | before | after |
|---|---|---|
| opened again: first products with their pictures | 1.8-3.1 s | 0.8-1.5 s |
| a new phone: the same | 5.7 s | 3.0 s |
| tap on Cart | 2.3 s | 0.1 s |
| tap on Search | 1.3 s | 0.1 s |
| other taps, content on the screen | | 0.15-0.46 s |

Also: the all-brands page measures before it changes anything (half the work) and
comes back exactly as it was left; pictures are asked for two screens ahead; the
product card asks the engine one question less.

**Then: steady (tag 8).**
- A brand opened for the first time waited 1.5-3 s for the engine. Its top is now
  taken from the lists of the departments it sells in, which the phone holds: first
  products after 0.1-0.4 s for 214 of 814 brands (46 of the 60 largest). Compared
  with the real lists of eleven brands: 73 offers known, all where they belong
  (one pair with the same discount swapped).
- The row "inside the brand" came with the answer and pushed the offers down 74
  points. It has its room from the start (brands with 7 or more offers).
- In Search the first cards changed up to four times while stores answered, also
  under the thumb. And a browser that holds on to the card in view carried the
  shopper away from the cheaper offers arriving above it (scrolled from 620 to 1731
  in one search). Now: in place while the first row is in sight, otherwise nothing
  moves and one message leads there.

**Then: searches (tag 9).**
- The flyer offers came last, 1-2 s after the stores (one database question of
  about a second for each search). The answers of the last day's searches are kept
  on the phone (`lsa-searches-v1`, 30 of them, gone with "Clear"): the same search
  starts from them after 0.15-0.33 s, without what has ended since, and the newer
  answer takes their place; an offer that did not change keeps its card.
- Back to the search before asked every store again. The last three searches now
  stay as they were left, with order, filters and "Show all": 0.1-0.2 s in
  Safari's engine, at the same place, nothing asked.
- Tried and left out: opening the connections to the stores' search and to their
  picture servers ahead of a search. No gain in turns against the old version
  (cards 0.60 -> 0.54 s, pictures 0.88 -> 0.88 s): the store search shares the
  engine's connection, and the pictures' servers answer within 0.1 s.
- Tried and left out: showing the matching flyer offers of the lists on the phone
  at once. They hold only the biggest discounts (11 of 120 for "milk"), so the
  cheapest would nearly always come later and push them away.

**Then: the opening (tag 10).** The app is opened many times a day, and starts again
by itself after 45 minutes away.
- The first screen is up before the app has started (`firstLook.js`): its markup is
  kept, 13 KB, and the last script of `index.html` puts it over the page. The app
  draws the real page beneath and takes the look away. Products with their pictures
  are there after 0.44 s instead of 1.07 s (Safari's engine, in turns, middle of
  five), the real ones as before (1.02 s). Compared pixel by pixel, both languages,
  light and dark: the swap changes nothing. Traps on the way: cutting inside a card
  changes its height; `align-content` on a plain block stops margins from joining;
  pictures that were still fading in were kept invisible.
- The script itself starts in 0.14 s instead of 0.29 s: word and brand tables are
  built with the first word looked up, clean words skip the twelve replacements of
  `normalizeText` (486,016 texts, no difference), and dates and plurals come from our
  own small tables: the browser's language library costs 60-75 ms the first time
  (an Arabic date in Safari's engine, an English one in Chrome's).
- Grey boxes wait a quarter of a second, so nothing flickers grey any more when the
  products are on the phone. On a new phone Browse no longer moves up a line when
  its totals arrive.

**Then: flyers (tag 11).** The strip of small pages and the overview showed the
full-size pages, 180 KB each, with `loading=lazy`. Safari fetched all of them when a
flyer opened (99 pages, 18 MB), and the next flyer waited behind them.
- Only what is in sight is drawn, from small copies made on the phone: at most three
  at a time, after the page itself, and not until 0.8 s after a page turn. They have
  a shelf of their own, so a long flyer does not push the covers out.
- The cover that was tapped stands in until the page is there. It lies in the page's
  own place: it can be swiped past and pulled down at once.
- The first page is asked for by its name, without waiting for the flyer's list.

Safari's engine on a phone's line (8 Mbit/s, 50 ms), from the cloud, live version
before / after in turns:

| | before | after |
|---|---|---|
| something to look at (middle of 8) | 0.86 s | 0.26 s |
| the page itself | 0.86 s | 0.71 s |
| products to tap | 3.0 s | 2.5 s |
| the first page turn | 0.55 s | 0.33 s |
| the next flyers, one after the other | 9.9-15.9 s | 0.5-0.7 s |
| fetched for four flyers, two turns each | 43 MB | 7 MB |

Old faults found on the way, there since the viewer was rebuilt, now fixed:
- The overview of all pages (a tap on "1 / 114") could not be used. It lay inside the
  bottom bar, 78 points high, and its rows were pressed into each other. Back closed
  the whole flyer. It covers the viewer now, with a layer of its own, and has a plain
  background instead of a blur.
- A page whose download broke off stayed empty for good and could not be swiped past.
  It is asked for again, for about a minute. Safari does not fetch the same broken
  address again unless its `src` is taken off first; Chromium does.
- The marks of a page that was not there yet lay in a heap in its corner, under
  "12 products on this page". They wait for the page.
- "99 pages" and "8 products on this page" had the number on the wrong side in Arabic.

Traps on the way: the cover standing in was counted as the page being readable; the
cloud's own line is so fast that both versions look alike; a slow line made with one
timer for each piece of data lets two pieces change places, and the connection hangs.

Not verified: a real iPhone, and a real PDF flyer (none this week; one was made up
for the check). The database fix of §78 is still not deployed, so a
list nobody has opened yet can wait 2-3 s, and longer while D1 refuses.

## 80. Search by brand, brand pages, fresh or frozen (2026-12-25)

Three requests of the owner in one day, answered on one branch in both repositories,
`claude/brands-and-frozen-2026-12-25`, merged to `main` the same day. The app half went
live with the merge, the engine half at 00:30 on 26 December (Riyadh), deployed by the
owner from the PC. What was measured on the live site afterwards is at the end.

### "in search the langnese honey show only two while we have many"

Two separate causes.

- **The app judged every result by its name.** Tamimi and Danube send { name: "Pure Bee
  Honey", brand: "Langnese" }, so a search for a brand threw most of the brand away as
  unrelated. Measured with 35 brand searches: Tamimi 8 of 1,215 products of the brand
  shown, Danube 4 of 319. A flyer offer has the same trouble in the other language:
  1,977 offers searched by their own brand, 1,770 shown in English and 523 in Arabic
  (ساديا: 9 of 200).
- Now a search that IS a brand's name is answered by the brand field (`match.js`
  `namesBrand`): the whole name however it is spaced, or the words it begins with, never
  part of a word, never a product word. The same searches: all 1,215 and 319, nothing of
  another brand; flyers 1,900 and 1,899 (the rest carry a wrong brand in the flyer's
  own text). "langnese" 43 -> 72 results, "langnese honey" 64, "ساديا" 170 -> 344.
- **Everyday words.** The dictionary writes one Arabic word for a product, and shoppers
  type another: 43 live flour offers said دقيق and a search for طحين reached 2 of them;
  مكرونة, مشروم, منقا, بازيلا and كيكة reached none. They are in the mirrored list now.
  27 of 7,207 pinned vectors changed, each one looked at. طحين is a `WHOLE_WORDS` entry,
  because as a plain synonym it would also find طحينة. A search sends at most 55 of the
  100 values D1 takes. Left: "منعم ملابس" finds none of 35, "سائل صحون" 69 of 101.

### "othim is flyer which is the cheapest and it doesnot show"

The brand card above the results counts the brand's flyer offers and opens a page of
flyers only. Othaim's honey, 53.99 for a kilo, was not on it.

- The picture reader had typed "Langanese", one letter too many, and Browse files an
  offer under the typed brand alone, although the Arabic name and the flyer's own text
  both said Langnese. An hourly job (`brandLinks.js`, minute 36) links such offers when
  two of the three readings of the brand agree (`lexicon/brandEvidence.js`): 107 of 2,492
  live offers. It also reaches offers read before their brand was on our list.
- A tile that shows several brands ("Mars / Snickers minis") was on no brand's page.
  Now it is on the page of each: Twix 1 -> 16 offers, Snickers 6 -> 28, Montana 10 -> 28,
  Dari 71 -> 99.
- Run on the three live Langnese offers, with "honey" typed as the card does it: before
  the job Danube and Tamimi, after it Othaim's 53.99 first, then the two.
- The card says that its number counts flyer offers, and beside a product ("langnese
  honey") it no longer shows the number of the whole brand.

### "in browser the fresh are mixed with frozen .. fix all mistakes you found there"

**Measured** on the 2,509 live offers filed under Fresh, Frozen or nowhere, and by
looking at all 199 pictures under Chicken & Poultry: 61 of the 199 were frozen. Five
butcher's burgers stood under Frozen Meat, some counter goods and chilled packs under
Frozen, tortillas under Other Frozen Food.

**Causes.**
1. The stores file the same product both ways: 36 names in December were fresh chicken
   in one flyer and frozen in another.
2. Our check on top of that read the product's name, where frozen food does not say so.
   "Seara Tender Chicken Breast" carries a blue "مجمد Frozen" badge on its tile, and both
   the reader's notes and the store's text had caught it.
3. Any "burger" was sent to the freezer, the butcher's own included.
4. A better rule never reached the cards it was written for: the filing is saved when an
   offer is read.

**The rule** (`browse/freshOrFrozen.js`) uses everything known about the offer: the word
frozen or chilled anywhere on the tile, a price per kilo with no brand, houses that sell
only frozen, forms no fresh counter sells (a 400 g roll of mince, "tender" fillets, a
carton of ten chickens, a 2.5 kg bag). Each carries its count. Where the evidence is
silent or speaks both ways, the store's filing stands. Three commits: the rule
(`eb0416c`), the saved filing made final for counts and lists too (`658957b`; before, a
burger filed under Meat would have been counted under Frozen Meat), and the hourly
re-filing (`a973677`, minute 56).

**Without a store category** (`04649c8`). One offer in six since July, three in four on
21-31 October. One word then decided: chicken burgers went under beef, okra and molokhia
by the kilo under Frozen, a tomato tray under kitchenware, lady fingers under biscuits.
Whole phrases are read first now, each counted against the stores that did name a
category. With December's categories hidden, 2,009 of 2,192 offers land on the same
shelf, 1,688 before; the wrong shelves fell from 364 to 74, the rest is left unfiled.

**Checked.** 198 of the 199 pictures right (138 before). October's 12,969 offers and the
names of the archive replayed, every move read. On today's 2,505 read offers the job
moves 101, a second run moves none, and tiles, lists and cards agree on every offer.

| of these offers | live | after |
|---|---|---|
| Chicken & Poultry | 218 | 155 |
| Meat | 185 | 192 |
| Fish | 133 | 135 |
| Vegetables | 197 | 198 |
| Frozen Chicken & Poultry | 722 | 787 |
| Frozen Meat | 101 | 93 |
| Frozen Fish | 60 | 59 |
| Frozen Fruits & Vegetables | 205 | 203 |
| Other Frozen Food | 212 | 209 |
| Bread | 3 | 10 |

The Fresh page is also cheaper to ask for: 112 -> 65 ms on SQLite, 32 -> 24 KB of SQL.

**Left as they are, on purpose.** Danube's "Chicken Fillet 420g" stays under Fresh though
its picture looks frozen: nothing written proves it. Al Madina's "Nasriya Chicken 1KG" stays
under Frozen: the same bag is sold both ways. Smoked salmon and herring stay where each
store files them. Tanmiah's breaded nuggets print "مبردة" at Tamimi and stay under Frozen,
like every breaded nugget.

**Traps on the way.**
- The source filed practically all chicken as fresh until 1 December 2026: old filings
  prove nothing about chicken. Pictures and badges do.
- `search_text` ends with the store category's words, so everything filed as frozen
  "says frozen" unless they are cut off (`printedText`).
- "محمده" looks like a misread مجمدة, and on Prime's veal the badge says مبردة, chilled.
- Entaj's chicken hearts print "chilled" on the tray and "مجمدة" under it: the shop froze
  them. They stay under Frozen.
- "Made from fresh Saudi chicken" is about the meat, not about the nuggets.
- "Green Peas /Kg" are dry peas, and "Mango molokhia" is Mark & Save's Egyptian mango.
- **The live engine was overloaded for about half a minute** while this was measured: 94
  searches sent three at a time, D1 refused, 61 of them got an error. It recovered by
  itself. Measure searches one at a time with pauses, or on a local copy (SQLite with
  the real schema does everything needed here).

Tests: engine 137 files, app 54, all pass. The suite had been failing since 23 December
because `tapboxRecheck.test.mjs` compared flyers that ended on the 22nd with the real
clock, and `deploy.mjs` refuses a failing suite; it now runs in its own week (`db5e4ba`).

### On the live site, the night of 26 December

Deployed by the owner at 00:30 (Riyadh). In the working folder on the PC `git pull` opened
a merge: its `main` holds commits that were never pushed. Nothing there was touched; the
deploy was made from a clean clone, `engine-live` (HANDOFF §9).

- Twix: 1 offer on its page before, 16 right after the deploy.
- First run of the brand job (00:36): 2,499 offers with an unknown brand, 107 linked, 3.1 s,
  no error. The pairs in its log were compared with the product names, no wrong one. Where
  no second reading agrees ("Walima" at Danube) the offer stays as it was.
- "langnese honey": 64 results; its brand page has 3 offers in 3 stores, Othaim's 53.99 first.
- First run of the re-filing job (00:56): 2,441 offers read, 101 moved, 8.3 s, no error,
  exactly the number of the rehearsal. The total stayed at 14,792.
- Fresh chicken list against the pictures: 199 cards with 61 frozen before, 143 cards with 1
  frozen after (Danube's "Chicken Fillet 420g", see above). All 137 fresh ones stayed. The 17
  cards that came into Fresh were looked at one by one, all right.
- Tiles: Chicken & Poultry 215 -> 152, Meat 177 -> 184, Fish 127 -> 129, Vegetables 185 ->
  186, Bread 61 -> 68, Frozen Chicken 690 -> 755, Frozen Meat 100 -> 92.

**Found on the way: one id for different products** (fixed in §81). `deriveIdentity()`
(`priceHistory.js`) makes an offer's `ph_` id from the flyer's own OCR name, before anybody
reads the picture. Tamimi's counter tiles all begin with the same words ("حسب اختيارك your
choice, themari price, 100 grams"), so its mortadella, cheddar, olives and turkey have one
id. Today 48 of 14,792 offers share an id with a different product, 25 of them at
Tamimi. Two effects: the "Lowest in N wks" badge can come from another product's prices, and
two offers with the same id AND the same price become one card (Tamimi's New Zealand lamb
hides its Brazilian beef, both 49.99; so do two cheddars at 4.80). `deriveIdentity` already
refuses names too weak to trust; these names are weak too, made of price-tile words only.

## 81. One price id per product (2026-12-26)

The owner: "Prepare the fix", for the gap at the end of §80. Engine branch
`claude/one-id-per-product-2026-12-26` = `f71253a` on `04649c8`, live since the same day (§82).

**The cause.** The source sends a tile as one long line: words from the package, the shop's
labels and notices, the prices, and at the end the printed name, in Arabic and then in
English. The short name is the first 80 characters, and the `ph_` id is made of it. Where the
shop's words come first they were the whole name: Tamimi's price labels ("سعر ثماري themari
price الكيلو kilo السعر العادي reg price"), or a notice about who may buy, how many, for how
long, how to pay ("1 piece per customer", "tabby tamara monthly payment"). A second cause was
not in §80's count: a short name without the pack size gives all sizes one id. Othaim's
mozzarella 180 g was "lowest in 6 wks" at 9.99 (regular 12.99) over the kilo's 34.99.

**The fix.**
- `offers/printedName.js`: a tile with Tamimi's labels, or whose 80 characters hold a notice
  and are at least half shop words, is named by the last words of each language that name
  something. A line of only the shop's words is no name while another line has a product.
- **Every other name stays exactly as it was**, so its id and its price history go on.
- `deriveIdentity`: a name of only the shop's words has no id ("assorted per kg", "gb ram").
- `browse/deals.js`: no "lowest" when the history was more than 10% dearer than the shop's own
  regular price. Fruit and vegetables excepted, their regular price moves with the season.
- The row fields, the search text, the prices and the readings are untouched, and a changed
  name never causes a paid reading.

**Measured** on the source's own lists of all 16 stores (14,742 offers) and three weeks of
older flyers. The old code gives back every stored id, so the comparison is sound.

| | before | after |
|---|---|---|
| ids held by different products, Tamimi, three weeks | 14 (48 offers) | 0 |
| the same, other stores, among names with a notice | 9 (27 offers) | 0 |
| changed names that hold the name read from the picture | 410 of 1,591 | 1,576 of 1,591 |
| Tamimi's current tiles recognised from an earlier flyer | 36 of 1,089 | 259 |

Every store went through the real ingest into a local database, first with the live code, then
with the new: 2 hidden products come back (Tamimi's beef or lamb at 49.99, one of two cheddars
at 4.80), 73 second cards of one product disappear (Nesto 53), and 10 products that had one
card get two (branch flyers read differently, "a7 pro 5g" and "a7 pro 5g i"). At the reading of
Monday 28 December 53 of the 73 are still valid; the two Tamimi offers end on the 29th.

"Lowest" labels, 185 now: 10 go at the deploy (9 wrong, one right: a Vileda dryer), 13 start
again at the store's next reading, 10 of them Tamimi's, and need four new weeks. 153 stay (the
other 9 had already left the source's lists).

**Tried and dropped.** The printed name for every tile (restarts thousands of right histories;
it would recognise more products from week to week, measured only at Tamimi, a possible later
step). "The short name shares no word with the end of the text" (397 offers, 81 worse).
Counting shop words without looking for a notice (17 Lulu phones would lose up to 16 weeks).
Cutting shop words from the start of a printed name: it took the brand from Tamara dates, Best
Mix, 7 Days, St Dalfour and Al Youm. Moving old histories to the new ids: they are the mixed ones.

**Still open, rare.** Two products whose names differ only after 80 characters (Nesto's Geepas
trimmer and clipper), or by a brand on a line of its own (Almadina's blanket sets); sizes whose
number the short name drops (blankets of 5 and 8 kg, a heater of 11 and 13 fins). For these only
the guard on the label helps, and not always: Lulu's Gtab Kids P8 (399, regular 579) stays "lowest
in 5 wks" over the 569 of another Gtab, the T13.

Tests: engine 138 files, all pass, also with the clock six days ahead.

**The two unsent commits on the PC**, explained at last: `b9cf52c` (the engine half of مشوي =
محمص; "مشوي" finds 36 current offers and "محمص" 54 without it) and `f37f4d2` (relay extension
1.3.1, §76), both of 11 December. Sent and merged: §82.

## 82. Everything that waited, in one engine branch (2026-12-26)

The owner sent the PC's two branches to GitHub (`pc-main-2026-12-26` = `f37f4d2`,
`browse-fast` = `0efaa04`) and asked: "can you do this directly next time".

**One branch:** `claude/one-deploy-2026-12-26` = `e2d85d8` = §81's price ids + the PC's main +
`browse-fast`, by real merges, so all three can fast-forward to it. On `main`, and live, since
2026-12-26 (the owner: "Merge and deploy").
- The PC's main merged cleanly; the app has had the same word group since `cdfb377`.
- `browse-fast` and "every brand of the title counts" (§80) had changed the same three queries in
  `storage/browseStore.js`. Now the title's own brand list is a column of the materialized
  offers: counted with `json_each`, and tested once per offer for a brand's list and families.
  The row keeps `category`, `old_price` and `max_price`, which §81's guard reads.
- Four deliberate faults (list, families, counts, dearest price) are each caught by a test.

**Compared with the engine without the merge**, on the 14,792 offers of 25 December with their
readings filed by the engine's own code, 530,000 history rows and the live indexes:
- 354 lists and brand pages, and the summary: the same offers with the same content, only equal
  deals trade places. 534 searches: 528 identical, the other 6 are the roasted words (here مشوي
  30 -> 72 offers, محمص 45 -> 72, "باجا مشوية" 0 -> 1; nothing found before is lost).
- In Cloudflare's own runtime (`wrangler dev --local`): 111 finished answers agree. All first reads
  together 36 -> 19 s, the slowest 866 -> 430 ms, and 7 ms from the edge copy.
- Limits: 73 values at most (of 100) over 52,049 real names, longest statement 25 KB (of 100).
- 138 test files pass, also with the clock 6 and 40 days ahead.

**Deployed from the cloud session**, at 15:37 Riyadh, version `a772cbb7`. No computer was connected
to the session, but the deploy needs nothing from the PC except the Cloudflare login. A rehearsal
of the real `wrangler deploy` against a local stand-in for Cloudflare's API showed which rights it
uses; the owner made a key with those and saved it on the environment "Super Search" (HANDOFF §9).
Every live setting (schedules, queue, bindings, variables) matched `wrangler.toml` before.

**Live, before and after:**
- Counts of all 12 departments and 829 brands: the same. Milk, Langnese honey, Snickers: the same
  offers. In a list of 108 cheeses nine cards now come from another flyer of the same shop: same
  product, same price.
- In the app: مشوي 20 -> 58 flyer offers, محمص 47 -> 58 (the engine's answers 39 -> 98, 69 -> 98).
- The wrong "lowest" is gone from both Americana offers at Lulu and from Othaim's 180 g mozzarella.
- Ten Browse and search answers in a row at iPhone size, none refused. From the session, network
  included: Browse home 2.3 -> 1.6 s, the search for milk 3.6 -> 2.4 s (one try each).

**To look at after Monday's ingest** (28 December, 09:00 Riyadh): the two hidden Tamimi offers (both
end on the 29th), the double cards, the 13 labels that start again (§81).
