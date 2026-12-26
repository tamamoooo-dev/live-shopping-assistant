# Super Search — Project Handoff

2026-12-26 One price id per product, faster Browse and flyer search (HISTORY §81, §82).
**Live:** the engine (`e2d85d8`) since 2026-12-26 15:37 Riyadh, version `a772cbb7`. Go
back: `npx wrangler rollback 47fe60ca-7a43-4a32-a229-c9072d5ce3f6` (= `04649c8`). No schema
change; the app's code did not change. New rules:
- **One `ph_` id per product.** Different products shared one: "Lowest in N wks" came from
  another product's prices, and two Tamimi offers were hidden. A tile whose text begins with
  the shop's own words is now named by the name printed at its end
  (`offers/printedName.js`). It reaches a store at its next offers ingest, first on Monday 28
  December 09:00 Riyadh; 13 labels start counting again then.
- **No "lowest" over a history dearer than the regular price** (`browse/deals.js`, fruit
  and vegetables excepted). Browse rows must keep `category`, `old_price`, `max_price`.
- **Browse reads each offer once** (`offersWith` in `storage/browseStore.js`), and a
  finished answer stays at the edge for an hour (`browseDoc` in `engine.js`): bump
  `BROWSE_SHAPE` when an answer changes shape.
- **مشوي = محمص** in flyer search too, as in the app since `cdfb377`.
- **The engine can be deployed without the owner's PC**, from a cloud session: §9.

2026-12-25 Search by brand, brand pages, fresh or frozen (HISTORY §80).
**Live in both halves:** the app since 2026-12-25 (go back: `4a83ae4`), the engine
(`04649c8`) since 2026-12-26 00:30 Riyadh (go back: `npx wrangler rollback` to the
version stamped `58508a4`). New rules:
- **A search that is a brand's name is answered by the brand field** (`match.js`
  `namesBrand`). Tamimi and Danube write { name: "Pure Bee Honey", brand:
  "Langnese" }: judged by the name alone, most of a brand was thrown away.
- **Fresh or frozen is decided once, when an offer is read** (engine
  `browse/freshOrFrozen.js`), from the name, brand, reader's notes, size and the text
  printed on the tile, and saved with the reason (`movedBecause`). The saved filing
  is final: cards, counts and lists never decide again.
- **Two hourly jobs correct the offers already on the page:** brand links at minute
  36 (`brandLinks.js`), re-filing at minute 56 (`refile.js`). No model is called.
- **A tile that shows several brands is on the page of each of them.**

2026-12-22 App uplift, frontend only (HISTORY §77 to §79, live `ab4b0fd`). Go
back with a `restore/2026-12-22-*` tag. New rules:
- **The owner uses the app almost only on an iPhone** (owner, 2026-12-22: "the pc
  version is not important"). Speed and looks are judged in Safari's engine at
  390 points first (how: §9). Fast in a PC browser says nothing about it.
- **`src/` is packed into `dist/app.js`**, which is what the browser loads. Write
  in `src/`, never in `dist/`, and run **`node scripts/stamp.mjs`** before every
  commit and before looking at a change: it packs (esbuild, found beside the
  engine's tools) and writes the versions in `index.html`. Sources import plain
  paths, never `?v=`. `stamp.test.mjs` fails on a stale pack or version.
- **What costs an iPhone:** a blur on anything that repeats, a moving gradient, a
  `:hover` look outside `@media (hover: hover)` (it sticks after a tap), a field
  under 16 px (the page zooms), work begun in the first two seconds that the first
  screen does not need (`later` in `app.js`).
- **Nothing moves under a thumb.** Rows that come later get their room from the
  start; search results change in place only while the first row is in sight, and
  never while the screen is touched (`still.js`). Measured with Chromium's
  `layout-shift` entries at iPhone size: 0 on every page.
- **Store pictures go through `pictures.js`**, which asks the store's server for the
  size a card shows. HungerStation's originals are 1.6 to 10 MB each.
- **A flyer product opens its product card, never its flyer** (owner,
  2026-12-22): `openProductCard` (`productCard.js`), with "Open the <store>
  flyer" as a button in it. Only Brochures and shared flyer links open the flyer.
- **Whatever lies over a page goes through `openLayer`** (`layers.js`): one
  history entry each, so Back and Escape close the top one.
- **A flyer fetches only what is being read**: the page, the ones beside it, and
  small copies of what is in sight in the strip and the overview (`viewer/nav.js`).
  Never a row of full pages with `loading=lazy`: Safari fetches all of them, and
  the next flyer waits 10-16 s behind them. **Safari does not fetch the same broken
  address again** unless its `src` is taken off first (`loadPicture`, `viewer/canvas.js`).
- **A Browse list is on screen before the engine answers**: the kept copy (up to
  3 days old, ended offers left out), else its top taken from a wider list
  (`knownDeals.js`; a brand's top from its departments' lists). `readAhead.js` reads
  the likely lists while the engine is idle.
- **Its engine half** (`browse-fast`) is live since 2026-12-26, see the top entry. Before
  it, about three Browse lists used up D1's ten-second allowance, and it refused the next.
- **The app is kept on the device** (`sw.js` + `src/appShell.js`); off switch:
  `<meta name="app-cache" content="off">`. On localhost only with `?kept`.
- **All brands draws a letter when it is near** and counts on equally tall rows:
  keep `.brand-letter .browse-brand-name` at two lines.
- **Text on a filled colour uses `var(--on-color)`**; amounts inside a sentence
  are isolated for Arabic (`cartPage.js` `sar()`).


2026-12-08 Price Alert v5 (HISTORY §75) replaced Value Watch v4 on the
Alerts tab, rebuilt from scratch after an audit of v4's gaps:
- **What v4 got wrong:** deals lost in the "Not decided" pile; no way to tell
  the owner; a new watch alerted on itself; verdicts lost on flyer
  re-renders; no ending; dangerous tab actions.
- **Design:** `brochure-engine/PRICE-ALERT.md`, the authority. Its §6.1 and
  §7.5 changed on 2026-12-08: questions only for listings that name the
  brand, the target bounds "too low", and questions end by themselves.
- **Live:** engine `4b0b8c3` = Worker `f69a94ca` (2026-12-10: noon.com is a
  browser store, HISTORY §76; rollback `62ad793e` = `851b1b0`, the ops judge
  card + Home overview fix; then `a7db8616` = `9452240` with the push key),
  connector `eda186bb` (rollback `c2183193`), app `0b4a7a0` (`noon1`).
- **Per kg, litre or piece + ticks: LIVE** (2026-12-08, owner: "Yes,
  deploy"; HISTORY §75 addendum; PRICE-ALERT.md §3.1, §5.2 rungs 8b and 10b,
  §6, §8.4). The 8 watches were moved by
  `migrate-2026-12-08-price-alert-value.mjs` at 16:06:55 UTC (rehearsed on a
  fresh export, 0 problems), so the app now draws per kg and the ticks.
  **Other sizes** are judged by Claude Opus 5.5 (effort high) on the owner's
  PC: task `\SuperSearch\PriceAlertJudge` runs `pc-reader/judge.mjs` every
  minute and pulls the engine's queue (`price_alert_judge_sets`); Qwen on
  Workers AI was measured and dropped (it costs money). PC off → other
  sizes wait, nothing is guessed. Its status is on the engine ops page
  (Vision tab, "Price alert judge" card, `GET /__ops/api/judge`).
- **Rolling back past it:** disable the PriceAlertJudge task, run the data
  migration's `--back` SQL (from a fresh export; the old engine would read
  32.43 a kg as 32.43 a can), then Worker `729390e4` = `d4f794c`.
- **Older rollbacks:** Worker `ec52e3eb` = `3e01a44` plus the push key, before the
  ended-alerts fix. Then `1f222570` = `c0e20c5`, v5 before the question fix.
  Full return to v4: Worker `82833acd` + app `b2b8581`. v4's tables were
  never touched.
- ⚠️ Never re-run `migrate-2026-12-07-price-alert.sql`: it would bring back,
  from v4's table, watches deleted in v5.
- **Push:** ON since 2026-12-08. The `VAPID_PRIVATE_JWK` secret is set:
  engine version `ec52e3eb` is `3e01a44` plus the key. A copy of the key
  is in the owner's git-ignored `brochure-engine/.vapid.secret`; a new key
  would cut off every subscribed device. Deploys keep the key
  (`729390e4` has it). Rolling back to `b20eeb42` or earlier turns push off.
- **iPhone:** push works only with the app opened from the Home Screen.
- **Watches belong to a browser:** a device is told only about its own
  browser's watches. "Link another device" with "Bring this device's
  watches" gathers them in one place.
- **Ended alerts are history** (2026-12-08, HISTORY §75 addendum): the tab
  lists only deals still on. Ended ones fold under "Ended alerts (N)" as "was
  {value}", with only Hide; the 17 old v4 alerts are all there. The owner had
  opened old cards and found other prices (Tamimi tuna 8.50 against the
  card's 6.00, Panda Uno 13.99 against 10.00). A live card shows the price
  its listing has today and when that was checked: the engine's `now`
  (`d4f794c`, Worker `729390e4`), read by `alertNumbers()`. In the engine,
  a newer alert on the same listing ends the older one, a "lower" alert id
  carries its value, and a close alert ends above the close line.
- **Lulu and Carrefour come through the owner's Chrome** (2026-12-08, HISTORY
  §75 addendum; app `af0dcdf`). Both refuse the engine (Lulu 403, Carrefour
  an empty page). With the relay code on the device, Check now reads them
  in the owner's Chrome and posts the readings to `/price-alerts/observe`
  (`priceAlertBrowser.js`): stores read side by side, posted one at a
  time, then the engine's own check. Only the button starts it.
- **Ended alerts have "Watch again"** (app `48f426f`; it replaced "Look
  again"). Its product is still watched (deleting a watch deletes its
  alerts): it checks the stores again now, or resumes a paused watch.
- **Every watch shows a picture**: its own, else a store photo of the best
  listing or of its alerts, else a flyer crop, else its first matched
  listing's (fetched once); none → the product's icon, never a grey box.
  The v4 watches had no picture of their own.
- **Open on a flyer deal shows the product in the flyer** (app `7d173ab`,
  `flyerLink.js`): the viewer opens on the offer's page with its card,
  over the Alerts tab; `#/brochures?brochure=…&page=…&offer=…` by address
  does the same. A flyer no longer held says so.

2026-12-07 Mini marts read Snapchat's new profile page (HISTORY §69
addendum 13). From 2026-12-04 ~18:30 UTC every shop check said "no page
data (HTTP 200)": Snapchat moved profiles to `/@<user>`, a page with no
`__NEXT_DATA__`, so no snap reached the PC reader (which kept running on an
empty queue). `parseProfilePage` now reads the page's React flight rows too.
Engine `a305928` = Worker `82833acd` (rollback `470eaee9`). Snapchat
sometimes cuts this page short before the story: that check is an `error`,
tried again in 30 min.

2026-12-04 VIVA store (HISTORY §74): VIVA's weekly flyer is read from its own
site (myviva.com/ksa/promotions/, a PDF) on the owner's PC by Haiku
(`pc-reader/flyer.mjs`, run by the Mini marts reader at most once an hour).
Each page is boxed, cut into crops, and each crop is read again; an offer
stands only when the two readings agree. The engine publishes the flyer as
an images brochure with tap boxes and offers (`/flyers/reader/*`,
`collectors/pcFlyer.js`); its tap boxes open the same product card as every
other flyer. Engine `1a1db73` = Worker `470eaee9` (rollback `39e10ce2`; before that
`7c7f462` = `39e10ce2`, rollback
`7893fa72`); app: VIVA in `ENGINE_STORES` with its logo.

2026-12-04 Mini marts = OFFERS ONLY (HISTORY §69 addendum 12). Owner: "do
not repost a flyer in mini mart .. mini mart is for offers not flyers".
VIVA's `flyer` shop (`myvivasaudi`) showed whole flyer pages as cards and
was removed the same day. Never give a shop the `flyer` style again. The
code is still in the engine, unused.

2026-11-15 Browse, second pass (HISTORY §72): the More department answers
again (its listing bound 175 parameters, D1 refuses over 100); a fresh aisle
guessed from a word in the name is now challenged, so a strawberry toothpaste
or chicken noodles no longer file under Fresh (65 live products re-filed, a
refused one goes to More); the home summary is cached under a data
generation that every write replaces. A third pass ("Fix the rest") filed
the 13 leftovers. Engine `673ba9e` = Worker `db7ac285` (rollback `d809b728`,
then `993f1bab`, then `c2529f08`).

2026-11-15 Browse (HISTORY §71): the Fresh and Frozen pages answer again
(their SQL statement was 163 KB, D1 refuses over 100 KB), the owner removed
the Lowest Ever rail (Biggest Drops is the one rail), and a cold `/browse`
takes 2 s, not 14 s. Engine `f3d0065` = Worker `c2529f08`, app `33623d8`.

2026-11-14 Mini marts (HISTORY §69 addendum 10): عروض البركة closed and is
switched off; Q (كيو, `m7.omar1`) replaces it as a `presenter` shop: a person
presents one product a video, so only the price shown last counts, and its
cards show a crop of the product (made by the PC reader), never the person.
A shop can carry the owner's own name (`nameAr` / `nameEn`, engine `78b4845`
= Worker `c84bb5c2`); Q shows كيو / Q instead of its Snapchat name.
2026-11-15: each shop's page groups its offers (All · مجمدات · مواد غذائية ·
مشروبات · سناكات, + أخرى), sorted once per offer by the PC reader's Haiku
(engine `dd0837d` = Worker `ff28d996`).

2026-11-12 Mini marts after the first week (HISTORY §69 addendum 9): the PC
reader has two Claude accounts (the backup needs the owner's one-time
sign-in, `pc-reader/login-backup.cmd`); with both at their limit the snaps
wait for Haiku up to 2 h, and Mistral reads when the wait is longer.

2026-11-04 Mini marts (HISTORY §69): offers small shops post on their
PUBLIC Snapchat story, read every 2 h. On the Brochures page, Mini marts is
one provider at the top with a tile per shop; tapping a shop shows its offer
cards, each with the picture its price came from. Ads (no printed price)
leave nothing; a deal posted again on a later day stays one offer.

2026-11-03 Value Watch (price monitoring v4, HISTORY §65; retired by Price
Alert v5 on 2026-12-07): a watch is now
THIS exact product in ANY pack at every store + flyers, compared per item,
over a verified per-listing index (`watch_listings`). Design, measured
results and the rules that must not be weakened:
`brochure-engine/PRICE-WATCH.md` Part A; evidence
`benchmarks/value-watch-judge-2026-11-03/REPORT.md` (58/60 found, 0 false).

2026-10-30 identity refresh: all 873 registered brand entries and 21 stores have local standalone marks; product-photo brand fallbacks are removed. Source/classification and the 11 created name marks are documented in [IDENTITY-ASSETS.md](IDENTITY-ASSETS.md). The three brand ordering tabs are preserved.

2026-10-23 price/size association fix: engine rejects unbound sizes rather than
assigning a carton quantity to a cheaper pack price. Browse reads use cache
version `2026-10-23-price-size-binding-v1`; `packageProjection.test.mjs` verifies
withheld server quantities stay unknown in comparisons and product details.
Engine evidence: `benchmarks/price-size-association-2026-10-23/REPORT.md`.

2026-10-23 Search/Browse revision:
[SEARCH-BROWSE-UX.md](SEARCH-BROWSE-UX.md) documents progressive product → brand
→ refinement suggestions, source preservation, compact rails, brand tabs and
the smaller archive-derived autocomplete projection.

2026-10-22 reading revision: [READING-QUALITY.md](READING-QUALITY.md) covers separate external deal counts, authoritative package quantities, Arabic caption corroboration and image-review states.

2026-10-22 release: [BROCHURE-INDEX.md](BROCHURE-INDEX.md)
describes the source-backed product graph, autocomplete controls, index browser,
reading-check helper, verification, and snapshot refresh procedure.

> **Purpose:** get a brand-new session productive fast, with minimal reading.
> This document holds **current state only** — no milestone narratives.
> **Maintenance rule:** when a phase completes, update the affected sections
> here *in place* (keep it short), and append the milestone's full story
> (what/why/how verified) to [HISTORY.md](HISTORY.md). Never append logs here.
>
> **Last updated:** 2026-11-05. **State at a glance:**
> - **Production:** the engine runs the commit named in its deployment
>   message (`51970e2`, version `dfed53cc` on 2026-11-05; rollback
>   `de89c7c2` = `01ebae3` (before frame pacing), `9634fd6c` = `9ea6ef5` (the last before the PC reader),
>   `201a8b5b` = `0ff1794`, `cd0f1b42` = `4ebcc21` (the last before Mini
>   marts), `40911bd8` = `193628d`, `d72a8cce` = `85e9ce8`, `8cdf6f12` = `4a79987`,
>   or `d08f7b31` = `eb13d23`, the last pre-Value-Watch engine). `wrangler deployments list` names it, because
>   deploys go only through `node deploy.mjs` (§9). Connector `08f33966`
>   (rollback `5e4deb8b`). Frontend: `main` on Pages.
> - **Lulu online is BLOCKED by Lulu (2026-11-03):** its Cloudflare firewall
>   answers every request from a Worker with 403, and the API refuses
>   cross-origin browser calls too. It is reported as `blocked`, never
>   retried within a round, and never worked around. Lulu's prices come
>   through its flyers (HISTORY §66) and, **when the owner asks**, through
>   a browser check.
> - **Browser checks, Lulu + Carrefour (2026-11-03, HISTORY §67):**
>   - Claude in Chrome runs `brochure-engine/browser-check/check.js` in the
>     owner's own store tab and posts to `POST /watches/observe`. The skill is
>     `~/.claude/skills/browser-price-check`.
>   - The listings get the same rules and two-vote judge, and the price
>     stands 12 hours.
>   - It runs on request only, never on a timer, and stops at any challenge.
>   - **noon.com joined on 2026-12-10 (HISTORY §76):** the marketplace, not
>     Noon Minutes; rows `br:noon:<sku>`, apart from the online `on:noon:`.
>     The live search has it too: store `noonweb` "noon.com" after Noon.
> - **Mini marts (2026-11-04, HISTORY §69):**
>   - What: shops' public Snapchat stories (`snapchat.com/add/<user>`, no
>     account), read on the `*/2` tick every 2 h.
>   - Reading: photos twice; videos one frame a second via the `MEDIA`
>     binding (≤5,000 frames a month). Every price must pass a "printed
>     here?" check. A name shows only its words printed in the picture (two
>     copies of the text agree), else the card says "عرض" (owner,
>     2026-11-05: "if the system is not sure it must not guess").
>   - Blocked = wait 6 h, never worked around.
>   - Shops: `t.sshoco`, `sweet-st`, `mazaya.t`, `bshaaral` (بشائر العروض),
>     `m7.omar1` (Q / كيو, a supermarket, style `presenter`, 2026-11-14).
>     `albarakaoffers` (عروض البركة) closed and was switched off 2026-11-14.
>   - A `presenter` shop (`minimart_shops.style`; `POST /minimarts/shops
>     {link, style: "presenter"}`, `style: null` turns it off): a person
>     presents one product a video. Only the price the last priced frame
>     shows is the offer (`lastRevealed`: earlier ones are other shops'
>     prices or the price still drawing in). The card shows a crop of the
>     product, made by the PC reader after its reading rounds
>     (`pc-reader/crop.mjs`, rules `src/minimartCrop.js`): Haiku boxes the
>     packages, crops are cut around them, and a crop is used only when two
>     Haiku checks see no part of a face and do see the product. No crop
>     yet (or none stood): no picture. Never trust Haiku's FACE boxes
>     (measured wrong 4 of 25); the check on the crop itself is the guard.
>   - App: a tile per shop (Browse's brand tile: logo, offer count, name).
>     A tap opens `#/brochures/minimarts/<username>`: the shop's name, then
>     its offer cards exactly as they are, with no flyer look and no
>     categories (owner, 2026-11-05). Each card has "🛒 أضف إلى السلة"; the
>     cart groups it under the shop's name (app `acdd7b4`).
>   - Card text, three lines (owner, 2026-11-06), each line's two pieces
>     from opposite corners, in both languages (the app's layout stays
>     left-to-right in Arabic):
>     1. Price on the left. What it buys, in the shop's words, on the right
>        ("3 عبوات"; a size only when there's no count; else "each").
>     2. The name from its own language's corner. When an offer has both a
>        count and a size, the size goes in the other corner, but only if
>        it fits on the name's line; otherwise it's left out (pure CSS: a
>        wrapped size lands on a zero-height row that is clipped). The name
>        is ONE line; when it's cut short, the search cards' ▸
>        (`.card-more-toggle`) follows it and opens the whole name, with
>        the size under it. A `ResizeObserver` decides "cut short", so it
>        follows screen width and fonts. In a hidden Browser pane it waits
>        for a frame (a screenshot draws one).
>     3. The price per piece (only for a deal of several) on the left, how
>        long ago on the right.
>   - No currency word on the card; screen readers still read it. With it,
>     line one wrapped on 26 of 155 phone cards; without it, on 3.
>   - The tile shows the shop's picture only when it is the shop's own logo.
>     Otherwise (a Snapcode, Snapchat's default silhouette, a photo) it shows
>     the shop's name. The engine decides once per picture (`picture_kind`,
>     `PICTURE_PROMPT` at 400 px: 15/15 on the 5 shops) and serves `logo`.
>   - The shop list (add, remove) shows only in owner mode. Open
>     `#/brochures?minimarts=manage` once to turn it on in a browser; the
>     panel's last button turns it off. The engine's write routes stay open,
>     like the watch routes.
> - **Platform:** Cloudflare **Workers Paid** (R2, Queues, 5-minute CPU in
>   use, §8). Mistral is the only other spend: ONE model,
>   `ministral-14b-2512`, for every read, with **5 live keys × 30 requests
>   per wall-clock minute** (each key its own limit), balanced per minute.
> - **Vision** reads every new offer exactly once. Stage 1 runs 3 parallel
>   lanes of up to 112 offers per fire, 6 fires an hour. Stage 2 reads only
>   rows that are still due (unserved, under 3 reads) and re-judges stored
>   reads first, at zero cost. Arabic-only products are served (§11 D1:
>   allow). Measured 2026-10-09 16:44 UTC: **99.0%** of current offers
>   with a crop are served (14,236 / 14,386; 2,917 of them Arabic-only);
>   150 stay unserved.
> - **Price monitoring** rounds at 07:00/19:00 Riyadh; an alert is recorded
>   once per round (idempotent id), and every Mistral call, crop fetch and
>   drain child is time-boxed so a hung call cannot stall a run (§5, §7).
> - ⚠️ **Cron events arrive at least once.** Duplicates ~1 minute apart were
>   seen on 2026-10-08, so every drain takes a D1 lease first (§7). Cron
>   weekdays are written as NAMES (Cloudflare counts Sunday = 1).
> - **Operations:** ntfy push is **OFF** (`NTFY_PUSH`, §9); the 05:00 UTC
>   health digest is still recorded daily as a `cron:digest` ops row. D1 is
>   exported to R2 every Sunday 02:00 UTC (8 weeks kept, restore script in
>   §9). Workers Logs are on. Both repos run their tests in GitHub CI; the
>   two matcher mirrors are pinned by shared golden vectors (§9).
> - **Narratives:** HISTORY.md (§52–§56 cover 2026-08-01 → 2026-10-08; §59
>   the 2026-10-09 performance and reliability brief). The gap review that
>   drove the October work is
>   `C:\Users\majed\Desktop\claude\EXECUTIVE-PLAN-2026-10-08.md` (outside both
>   repos).

---

## 1. What this is

**Super Search** (renamed from "Souq" — repos, Workers, and internal ids keep
the old names) is a **personal Saudi shopping assistant for one user** — not a
commercial product. You type a product (Arabic or English) and get:

- **Live search** across 7 online stores, merged with **this week's flyer
  offers** from ~18 physical stores, in one ranked marketplace grid.
- **Browse** (`#/browse`, BROWSE-DESIGN.md) — "walk this week's market": the
  whole offers substrate organized by canonical departments/aisles + brands
  (equal entry points) with data-backed rails, flagship **Exceptional Deals**
  (transparent deal-quality score, never advertised discount alone).
- A **comparison summary** (best buy by per-unit value, honest lowest-price
  claims, confidence ladder, price-history verdict).
- **Weekly brochures** browsable in an in-app viewer (`#/brochures`) with
  **tappable products** (ClickFlyer-style): tap a product on a flyer page →
  detail sheet (crop image, price, discount, similar offers) → add to a
  **local cart** (`#/cart`, localStorage, grouped by store with totals).
- **Price alerts** (Price Alert v5): one product in any pack at every store,
  flyer and Mini marts shop, with a target price per item. Checked at
  07:00/19:00 Riyadh and on each new flyer offer. Alerts show in-app
  (`#/alerts`) and, on a device that opts in, by Web Push.

Running cost: **Cloudflare Workers Paid** (the engine needs its CPU,
subrequest and Queue limits) plus pay-per-call **Mistral** for Vision.
Everything else is free: GitHub Pages, D4D and ntfy.sh. Scope decisions still
favor a simple, private, low-cost tool. Never raise a Mistral cap or add a
paid feature without the user's say-so.

Explicitly **deferred** (do not build): `StoreSessionCollector`; a self-hosted
OCR in production (PaddleOCR-VL was measured locally in September and is
PARKED, HISTORY §55); analytics dashboards beyond `/__ops`.

## 2. System map, repos, URLs

```
Browser — static frontend (GitHub Pages; ES modules in src/, packed into dist/app.js by scripts/stamp.mjs)
  │   Core → Provider → Strategy → NormalizedResult   (src/core.js, store-agnostic)
  ├─► shopping-connector Worker — STATELESS: live store fetch + normalize
  │     GET /search?provider=<id>&q=<q>  → { provider, query, strategy, count, results[] }
  └─► brochure-engine Worker — STATEFUL (D1 + R2 + KV + Queues + 5 crons), same repo as connector
        brochures · structured flyer offers · price history · watches/alerts
```

| Piece | GitHub (`tamamoooo-dev/…`) | Local path | Production URL |
|---|---|---|---|
| Frontend | `live-shopping-assistant` | `C:\Users\majed\Desktop\claude\live-shopping-assistant` | https://tamamoooo-dev.github.io/live-shopping-assistant/ |
| Search connector | `shopping-connector` (⚠️ local folder is `serverless-connector`) | `C:\Users\majed\Desktop\claude\serverless-connector` | https://shopping-connector.tamamoooo.workers.dev |
| Brochure engine | same repo, second Worker | `…\serverless-connector\brochure-engine\` | https://brochure-engine.tamamoooo.workers.dev |

Cloudflare account `tamamoooo@gmail.com`. Engine bindings:
- D1 `DB` = `brochure-engine` (`50bbe1ea-aca0-4f1d-abfd-c586335d82ba`), ~430 MB.
- R2 `BROCHURES` = bucket `brochure-engine`: the object store (tiered over KV),
  Vision verification history, and `backups/d1/`.
- KV `BROCHURES_KV` (`38b0639256a34d1ebd7d96dcb55d0a9b`).
- Queue `BACKGROUND_DRAINS` (`brochure-background-drains`).
- `SELF` (fan-out) and `CONNECTOR` (price capture).

A staging twin exists (`brochure-engine-staging`, its own D1/R2/KV, no
crons). Deploy it with `node deploy.mjs --staging`.

Engine design doc: `brochure-engine/ARCHITECTURE.md`. It is older; where it
conflicts with this file, this file wins.

**Permanent engine contracts** (each is the source of truth for its own domain;
where they conflict with this file, *they* win — they are narrower and newer):

| Contract | Governs |
|---|---|
| `brochure-engine/VISION-PIPELINE.md` | Vision ingestion pipeline: stage boundaries S0–S10, admission, the S4 acceptance gate, and the queue-driven recovery boundary (C-8). Decision log in §11, implementation status in §12 |
| `brochure-engine/QUALITY-SCORES.md` | Builder Score (Identity Readiness) and Commerce Score: independent axes, never combined, never user-facing |
| `brochure-engine/IDENTITY-OWNERSHIP.md` | Product identity, `pr_*` minting, what may never be identity evidence |

## 3. Hard rules (each has broken something before — do not bend)

1. **The 10-key result contract is frozen**, identical on frontend and
   connector: `{ id, name, image, price, oldPrice, currency, link, size,
   brand, discountLabel }`.
2. **THE MATCHING MIRRORS.** Frontend `src/match.js` ↔ engine
   `brochure-engine/src/matching.js` duplicate the bilingual matching layer:
   normalization, synonyms, brand transliterations, product families,
   product types (FORM), size/pack parsing, and (since HISTORY §34) the
   shared journey gate ladder (`JOURNEY_POLICY` + `resolveJourneyPool`).
   **Any change to one MUST be made in both**, same for their tests.
   Since HISTORY §50 there is a SECOND mirrored pair under the same rule:
   frontend `src/priceBasis.js` ↔ engine `src/lexicon/priceBasis.js` (the
   PRICE BASIS reader). The client needs its own copy because online listings
   never pass through the engine. Everything below the header is identical
   except `unitPriceFromBasis`'s display units — the engine emits
   `'l'`/`'piece'`, the client `'L'`/`'pc'`, because the unit string is the
   grouping key for unit-price families in `compare.js`.
3. **Core/framework stay store-agnostic.** Store knowledge lives only in
   provider files/config. New online store = provider file in BOTH repos +
   registration (connector `src/index.js`; frontend `src/app.js` STORES).
   New flyer store = one engine provider config (usually a line in
   `providers/d4dStores.js`) — re-check the KV write budget (§8) first.
4. **The connector is stateless & thin** — no DB, auth, cache, sessions.
5. **Low cost, by the user's call.** The plan is Workers Paid, plus
   Mistral pay-per-call. Respect the budgets in §8 before adding stores,
   watches, pages, lanes or subrequests. Never raise a Mistral cap on your
   own.
6. **Honesty rules.** A strong "Lowest price" claim only for a confident
   ≥2-store same-brand+size equivalence group; flyer prices are D4D's AI
   extraction — always carry the disclaimer + flyer deep-link, and flyer
   offers never join equivalence groups (confidence caps at medium);
   irrelevant results are dropped *and counted visibly*, never dumped.
7. **The frontend knows the engine only through `src/brochure.js`**, and all
   engine reads are best-effort — engine down must never block live search.
8. **Trunk-based:** commit to `main`, push = deploy. End commits with the
   `Co-Authored-By:` trailer naming the current Claude model.
9. **The Search Roadmap is ranking law** (this is a price COMPARISON engine,
   not a discovery engine — deterministic and predictable). The grid and
   `/offers` sort by the match STAGE first (`matchStage`, in both matching
   mirrors): single word — products whose name is HEADED by the token ("ليمون
   أصفر"; generic lead-ins like fresh/طازج skipped) first, then other primary
   matches ("كلوروكس ليمون"), and only then flavour/ingredient/scent or
   different-family usages ("عصير ليمون", "حليب بنكهة الليمون"); multi word —
   every query term is mandatory (exact phrase > all whole-word > all matched)
   before gradually relaxing to partial matches. No other signal (family band,
   price, relevance score) may ever promote a result past a better stage, and
   the engine never infers intent beyond the user's explicit words.
   **A query-named size is a STRUCTURED term** (HISTORY §35): `queryTokens`
   strips the size expression from the lexical tokens (its normalized
   fragments must never be AND-words), `querySize` reads it, and matchStage
   CAPS results whose parsed size contradicts it at stage 1 — size-less
   results are never demoted. In both mirrors, like everything here.
   **A KNOWN different family caps the stage at 1 in BOTH query shapes**
   (single-word since the Roadmap; multi-word since HISTORY §36's steamer
   fix): full token coverage can be accidental ("ماء أروى 1.5" fully
   matches a food steamer via brand-prefix ارويك + purpose-word ماء +
   capacity digits) — family evidence beats coverage; unknown families are
   never demoted.
   **Stage GRANULARITY is per-perspective** (HISTORY §36): Featured and Best
   value compare exact stages. **The Lowest-price perspective is LOCKED by
   explicit user directive (2026-07-16)**: exactly TWO tiers — genuine
   matches of the queried product ordered by PRICE ALONE ("milk 1 riyal
   comes before milk 3 riyals no matter how identical the 3-riyal milk is
   to the search criteria"), then the related tail. No exactness signal
   (stage 5 vs 4, phrase order, family-confirmation strength) may ever
   split the genuine tier. The tier gate is `isPrimaryPriceTier`
   (featured.js, locked tests in featured.test.mjs). DO NOT change this
   again unless the user explicitly asks.
10. **INTERPRETATION IS SHARED; ONLY DECLARED POLICY DIFFERS** (HISTORY §34).
   Every comparison-shaped feature — Shopping Summary (compare.js), watch
   alerts (monitor.js), /prices statistics (priceHistory.js) — resolves "which
   candidates ARE the queried product" through the mirrors' ONE gate ladder,
   `resolveJourneyPool` (stage band → family → type → fresh-produce). Feature
   differences live ONLY in the `JOURNEY_POLICY` table (summary/alert/
   history tiers: single-word stage banding, dominant-family fallback,
   neverEmpty) plus alert-only extras declared in monitor.js (floor 50, size
   ±25%, flyer name-tier). Tested invariant: alert pool ⊆ summary pool.
   Never add a gate or tweak a threshold in ONE consumer — extend the ladder
   or the table (in BOTH mirrors), or you are re-creating the pre-§34
   accidental divergence this rule exists to prevent.

## 4. Online search stores (7 providers, both repos)

| id | Method | Notes |
|---|---|---|
| `panda` | Public JSON `api.panda.sa` (`products-v3` → `suggestions-v3`) | Emit the **VARIETY id** for result `id` + link — catalogue `product.id` 412s on the product page |
| `tamimi` | ZopSmart JSON (`shop.tamimimarkets.com/api/layout/search`) | Stable, EN/AR |
| `danube` | Spree JSON (`danube.sa/api/products.json`) | 3 tries on transient failures; multi-word **Arabic** queries 422 → provider falls back to the longest single token |
| `lulu` | Akinon list JSON (`gcc.luluhypermarket.com/{en-sa\|ar-sa}/list?…&format=json`) — ⚠️ **blocked**: Lulu's firewall 403s every Worker request since at least 2026-11-03; the connector answers 403 `blocked`. Price Alert prices come via a browser check on request (§67; `/watches/observe` forwards to `/price-alerts/observe`) | SAR via pz-locale/pz-currency cookies |
| `amazon` | `pa-api` strategy first (skips while unconfigured) → `search-html` parse of `amazon.sa/s` | **Best-effort.** 5× retry w/ rotating UA (~80%); frontend retries once more (~99% effective). Parser splits the brand `<h2>` from the title `<h2>` (brand-led display name) — `amazon.test.mjs` locks it. Durable fix = PA-API secrets (§9) |
| `noon` | Noon **Minutes** SSR-payload parse (`minutes.noon.com`) | Best-effort; main noon.com blocks datacenter IPs. Minutes left Next.js for **TanStack Start** (2026-08-01): the payload is now a seroval **object literal** (unquoted keys, `$R[n]=` back-refs) inside `<script id="$tsr-stream-barrier">`, never JSON — the old RSC-flight parse silently returned 0 results. `noon.test.mjs` locks it |
| `ninja` | `public.ananinja.com/fahras/search/products` after bootstrapping a guest `DeviceToken` (~90-day JWT) from any storefront 404 | `storeId=1` = Riyadh; prices in **cents** (÷100); token cached in-isolate, refetched on 401 |

Frontend `BEST_EFFORT = {amazon, noon}` (friendlier failure message). Newly
added stores auto-enable once for returning users via the `known-stores`
localStorage key.

**Do not re-investigate (settled):** HungerStation Market (menu API is
Cloudflare-gated to datacenter IPs) and Keeta Market (signed Meituan "Sailor"
API, geo-gated) are **not addable from a Worker**. ClicFlyer WAF-blocks
datacenter IPs (503). OffersInMe was the original aggregator — replaced by D4D
(stale data). Manuel was retired (dead on D4D since 2025-09, no official
offers page); its D1 history rows are kept.

## 5. Brochure engine (the stateful Worker)

**Sources, best-first per store:** `pdfIndex` (Othaim only — official weekly
PDF, resolved fresh each run from the RSC flight of `othaimmarkets.com/offers`
by the stable slug `central-region-offers-corner`; never hardcode PDF URLs) →
`aggregator` with the **D4D adapter** (`d4donline.com`, server-rendered, city
in the URL path, JSON-LD validity dates) → `officialLink` fallback (emits a
`sourceType:"link"` brochure pointing at the store's official offers page)
when D4D has nothing **current** (expired flyers are rejected by the currency
gate, never served).

**18 store providers** (all Central/Riyadh): othaim, hyperpanda (≡ search
`panda`), lulu, tamimi, danube, carrefour, nesto, farm, almadina, ramez,
cityflower, marksave, amarket, grandhyper, makkah, prime, alwafa, aljazera.
Config = D4D `<slug>-<id>` + city + optional officialUrl; the offers `company`
id is parsed from the D4D key.

**Brochure identity & multi-flyer:** identity `store:region:edition`, edition
= ISO week `YYYY-Wnn`. A store's **main** current flyer keeps the plain weekly
edition; concurrent siblings append the D4D offer id (`2026-W27-738849`).
`rankCurrent` ranks valid-now → most pages → latest validTo → newest id, and
dedupes same-campaign variants. Dedupe is sha256 checksum (`ux_checksum`);
already-held flyers are matched by `source_url` (`findHeld`) and cost zero
downloads, so runs converge. **Re-render detection** (§29): D4D can re-render
a flyer under the SAME URL (page set re-paginated, or deep-link page ids newly
exposed), which `findHeld` alone can't see — the collector compares the held
`meta.json` page set with what the leaflet advertises now (`readHeldPages`,
KV-only) and re-downloads on drift; byte-identical re-downloads that gained
page ids refresh `meta.json` only. Tests: `node src/reingest.test.mjs`. Bytes live in KV under the edition prefix
(`pageNN.webp` / `original.pdf` / `meta.json`); `GET /brochures` rows carry
`pages:[]` — the real page list (with `pageId`s for viewer deep-jumps) is in
`meta.json`.

**Structured offers:** D4D also machine-extracts per-product offers per flyer.
`offers/d4dOffers.js` POSTs `/products/search` (CSRF token + cookie minted by
a plain GET of any store page; ~4 subrequests/store, `maxOffers` 1500).
Offers upsert into D1 (unique `store:region:source:offer_id`); "current" is
derived from `valid_to` at read time; bilingual names are OCR-derived
(`offers/contract.js deriveNames`, debris-guarded) and refresh on each weekly
upsert. `GET /offers?q=` search: word-boundary banded D1 prefilter (exact word
> word-start > substring) + JS filtering via the matching mirror, ranked by
Search-Roadmap stage (rule 9) → family tier → match strength → cheapest.

**Hotspots (tappable brochures) — SNAPSHOT-AT-INGEST:** D4D leaflet HTML
embeds per-product tap polygons (`data-coords-json` on the carousel copy's
`image-container`; `data-next-page-coords` on the plain copy's `picture` =
the FOLLOWING page) whose `id_product` == `offers.offer_id`, in the page's
`data-width/height` pixel frame. `hotspots.js parseHotspots` reduces them to
normalized bboxes; capture happens AT INGEST: the d4d adapter parses geometry
from the SAME leaflet HTML fetch that lists the page images and remaps source
`data-index` → stored ordinal page index (`remapHotspotPages` — the join with
`meta.json` is identity by construction), the collector carries it on every
candidate, and the pipeline writes `<prefix>/hotspots.json` WITH the page
bytes (before `meta.json`, the commit point) — pages and geometry are two
views of ONE rendering and can never misalign. Held flyers heal a
missing/legacy/differing snapshot every run at zero extra subrequests (the
leaflet HTML is fetched each run anyway; `pipeline.ensureHotspots` writes
only on change). `GET /brochures/hotspots?id=` is STORAGE-ONLY (KV snapshot +
D1 offers join via `offerStore.byFlyer`) — the runtime NEVER fetches D4D, so
nothing D4D changes after ingestion can break a held brochure. A D4D markup
change degrades cleanly at ingest (empty snapshot, no spots) and self-heals
on the next ingest after a parser fix; retention prunes `hotspots.json` with
the edition. **Parser-break SAFEGUARD:** on the same-rendering paths (dedupe /
held-flyer heal) `ensureHotspots` REFUSES to overwrite a non-empty stored
snapshot with an empty parse — bytes are identical there, so an empty parse is
a `parseHotspots` failure, not a flyer that lost its products; it keeps the
good geometry, logs `hotspots parse-suspect` (grep in `wrangler tail`), and
counts `hotspotsSuspect` in the ingest report. The changed-bytes re-store path
still writes unconditionally (old geometry would misalign with new pages).
Tests: `node src/hotspots.test.mjs`, `node src/reingest.test.mjs`.

**Price history** (`priceHistory.js` + `storage/historyStore.js`) —
**CATALOG-WIDE, harvested from the offers ingest** (redesigned 2026-07-04;
the old milk/eggs watchlist + connector sampling is retired — `products.js` /
`priceStore.js` deleted, the `price_points` table left in D1 unused). Every
flyer offer is a price observation. Cross-week identity is DERIVED (D4D
`offer_id` is per-flyer-extraction — verified: the same product in two
concurrent flyers carries two different ids): `ph_` + fnv64 of store | region
| normalized bilingual name | parsed-size key. Conservative by rule: nameless
or single-token OCR names record nothing (never mix two products' histories),
nor, from `f71253a` on, do names of only the shop's words ("assorted per kg");
an identity split (OCR name drift) only shortens a series because the READ is
query-driven and merges identities per size variant. Storage is incremental:
one `price_identities` row per product (refreshed in place; `weeks_seen`
depth counter) + a `price_history` point only on first sighting or a price
CHANGE, keyed `(identity, valid_from)` so re-ingests converge. `GET
/prices?q=` (legacy `product=` accepted as q) derives everything at read
time: matching-mirror relevance, then the SHARED gate ladder (rule 10,
`resolveJourneyPool` at the 'history' tier: single-word stages 5+4 are ONE
band — word position never splits a series — family/type/fresh gates same as
the Summary, family-less identities KEPT, no family inference for brand-only
queries); grouped per size variant, each with lowest-ever
(price/where/when), highest, latest-per-store, `weeks` depth, `firstSeen`,
`trend`. Under 2 weeks of depth the frontend verdict says **"history is
building"** instead of claiming a record. Guarded `POST
/prices/backfill?store=` re-seeds from offers rows already in D1 (run once
2026-07-04: ~13.6k identities+points from 15.8k offers). Retention:
identities unseen >365 days are pruned with their points.

**Price monitoring — Price Alert v5** (2026-12-07, `src/priceAlert/`;
`PRICE-ALERT.md` is the authority; HISTORY §75).
- **A watch:** ONE product (the listing the owner picked, any pack) with a
  target price PER ITEM. It is watched at every online store, flyer and
  Mini marts shop.
- **Tables:** `price_alerts`, `price_alert_listings`, `price_alert_events`
  (alerts and questions), `price_alert_runs`, `price_alert_push`,
  `price_alert_links`, `price_alert_meta`. A listing has one verdict per
  LISTING KEY (`on:`/`fl:`/`mm:`/`br:`), so a flyer re-render or a site move
  reuses its verdict.
- **Identity:** a 10-rung ladder: owner → anchor → size → barcode → other
  product → conflict → assortment → agreement → kept → the two-vote
  `ministral-14b-2512` judge. A match needs both votes.
- **Value:** per item. It is refused when the size can't be read or the pack
  reads two ways. Plausibility compares it with the median of matched values,
  and the target bounds "too low" (§6.1).
- **Alerts:** one "target" alert per episode, then a "lower" one for each
  further 5% drop. A new watch or a target change SEEDS: it never alerts on
  what was already there, until its index is complete. An alert ENDS when its
  offer does, and the tab then folds it away as history: its link would open
  another price.
- **Questions:** asked once about an unsure listing at or below the target
  that names the watched brand. A question ends on its own when it stops
  applying.
- **Schedule** (the minute tick, `priceAlert/schedule.js`):
  - rounds at 07:00/19:00 Riyadh: one durable row per (watch, slot), ≤3
    claimed a minute, and a retry asks only the failed stores;
  - index passes at creation, weekly, on Check now, after a target change and
    on resume (≤2 a minute, ≤8 passes);
  - a flyer pass on new enriched offers (watermark on
    `offer_enrichments.rowid`, ≤500 rows a minute);
  - every job holds a D1 lease, and SELF children carry `X-Ingest-Secret`.
- **Profiles:** every route is profile-scoped. A 6-character link code (10
  min, single use) joins a second device.
- **Web Push:** opt-in and payload-free. The `VAPID_PRIVATE_JWK` secret
  has been set since 2026-12-08.
- **Lulu, Carrefour, noon.com:** a browser check on request (the app's Check
  now through the relay, or `/watches/observe`, which forwards to
  `/price-alerts/observe`).
- ⚠️ **Never weaken:** a re-ask is never a second chance at a yes. A conflict
  rule ships only with 0 vetoes on the live matches. The `use` group
  (2026-12-08) rejected 53 listings and vetoed 0 matches.

**Before v5:** Value Watch v4 and the older tracks (`watchValue.js`,
`watchIndex.js`, `watchSchedule.js`, `monitor.js`; HISTORY §65 and earlier)
are retired since 2026-12-07.
- Their routes `/watches*` and `/alerts*` answer 410, and their crons no
  longer run.
- Their tables (`watches`, `watch_listings`, `watch_runs`, `alerts`) are kept
  untouched as history.
- The code is still in the engine, unused.

**Retention** (`retention.js`, runs after each cron ingest; manual
`POST /prune`): metadata forever; **bytes** deleted once a brochure is
non-current AND expired >28 days (row marked `pruned_at`); ≤250 KV deletes +
≤12 rows per run; offers rows deleted after ~180 days.

**D1 tables:** `brochures`, `price_points`, `offers`, the Price Alert v5 set
`price_alerts`/`price_alert_listings`/`price_alert_events`/`price_alert_runs`/
`price_alert_push`/`price_alert_links`/`price_alert_meta`
(migrate-2026-12-07-price-alert.sql, applied, ⚠️ never again), v4's retired
`watches`, `watch_listings`, `watch_runs`, `alerts`
(canonical `schema.sql`; past deltas in `migrate-*.sql`, already applied),
plus the NOT-YET-MIGRATED registry set: `offer_enrichments`
(migrate-2026-07-enrichments.sql), `products`/`product_tokens`/
`product_sightings` (migrate-2026-07-registry.sql), and `vision_jobs`
(migrate-2026-07-vision-jobs.sql — Background Manual Vision, §40) — §11 TODO 0.
**PENDING (§44, 2026-07-25):** `migrate-2026-07-25-expanded-extraction.sql` adds
the nullable `offer_enrichments.extraction_json` column for the Expanded JSON
observation. Additive; apply BEFORE deploying the new extraction baseline —
§11 TODO -2.

**Browse** (engine `src/browse/`, BROWSE-DESIGN.md Rev 3): read-only views
over the offers+history substrate, speaking ONLY canonical ids. `taxonomy.js`
(11 depts / ~70 aisles, bilingual, OURS) + `mapping.js` (per-source category →
aisle; unmapped ⇒ visible `other`, read-time so fixes apply retroactively;
+ `freshOrFrozen.js`, the one place that says whether a product is sold fresh or
frozen (2026-12-25, HISTORY §80): the classifier asks it when an offer is read and
saves the answer, which is final. Each rule in it carries its count from the
flyers; where the evidence is silent or speaks both ways the store's filing stands.
Only an offer that is **not read yet** still goes by the frozen mark of its name:
`FRESH_TO_FROZEN` + مجمد/frozen words OR a processed-form term
(`PROCESSED_MARK_TERMS`: ناجت/نقانق/برجر/ستربس/بوب كورن/بقسماط/… gated by
`FRESH_GUARD_TERMS` طازج/بوتشر), applied identically in cards, tile counts, and the
SQL prefilters' `frozen: exclude|only` include modes; the SQL twin is GENERATED
from the same exported term lists over a NULL-coalesced name pair — never
hand-write it, and never compare NULLable columns in a NOT-context (the §38
produce-vanishing bug)) + `brands.js` (canonical brand KB ~100 entries + OCR-repair detection;
V1.1 precision guards: per-brand `depts` allowlists, VETO_PREV/VETO_NEXT
neighbor words, `noStrip`, min key length 3, NO fuzzy prefix repair —
detection takes the offer's source/category for context; failure mode is
"no brand", never "wrong brand") + `deals.js` (deal scoring, pure+tested —
kept for Exceptional Deals' future return; since 2026-11-15 Biggest Drops
is the ONE rail — the owner removed Lowest Ever, and `browseStore.candidates`
has no reader — RAIL_IDS is the law). A brand listing's first
page carries `brand` + `families` (live offers per canonical aisle,
`browseStore.brandFacets`). Ingest stamps two derived columns on offers:
`identity` (deriveIdentity — the history join) and `brand_slug` (detectBrand);
`/prices/backfill` heals pre-column rows AND re-stamps after brand-knowledge
changes. Tests: `node src/browse/browse.test.mjs`.

**Vision enrichment + Product Registry** (engine `src/offers/enrich.js`,
`src/registry/`; designs `IDENTITY-V2.md` + `REGISTRY-DESIGN.md`, both in the
engine repo — every change must cite a design section). Enrichment reads each
offer's own flyer crop with Mistral vision (`MISTRAL_API_KEY` secret; absent ⇒
whole feature inert, fail-soft) into the `offer_enrichments` side-car; gate on
`corroboration()` ONLY (model confidence is measured-useless). Vision extracts
literally, the Registry normalizes — extraction never rewrites, translates or
"improves" what the crop prints.
**FROZEN production extraction baseline (§43 decision, §44 integration,
2026-07-25) — this is what the code runs:** `ministral-14b-2512`
(since 2026-09-24; the baseline was validated on `mistral-medium-latest`) +
the **Verbatim Prompt** (`VISION_PROMPT`, sha256 `e643b2a1…`, asserted by
`enrich.test.mjs` against the benchmark's own frozen file) + Expanded JSON (11
fields) + temperature 0 / top_p 1 / reasoning `none` / `json_object`, one request
per crop, no OCR. Frozen record:
`brochure-engine/benchmarks/mistral-medium-production-validation-50-2026-07-25/PRODUCTION-PROMPT.md`;
the code's own copy of the settings is `PRODUCTION_EXTRACTION_BASELINE`.
⚠️ **PROMPT OPTIMIZATION IS CLOSED** — do not edit, reflow, merge or experiment
against that prompt without an explicit request; replacing it needs a larger
production validation plus an explicit decision. **Quality improvements now
belong DOWNSTREAM of extraction** (brand lexicon, phrase lexicon,
canonicalization, product identity, search), never in the prompt.

**Vision model: ONE model, `ministral-14b-2512`, for every Mistral use**
(user directive 2026-09-24, commit `8985bc9`; HISTORY §54). Medium and Small
are retired. Their tier keys in `src/offers/visionModel.js` still resolve, so
stored selections and the Ops Vision Model selector keep working, but every
tier puts the same model on the wire. Every Mistral secret feeds one shared key
pool (§9).

⚠️ **NEVER SWITCH MODELS AUTOMATICALLY.** No size gate, no cost router, no
small-first-then-escalate. That design was measured and REJECTED (§46,
`benchmarks/small-first-routing-30-2026-07-25`):
- 0% escalation, because no validator has coverage;
- a 16.7% defect rate for the 91% saving.

Every stored row and every ops audit row records the model that produced
it. Future model comparisons must use identical prompts, samples, scoring
and methodology.
Tests: `node src/offers/visionModel.test.mjs`.
**Expanded JSON mapping (§44):** `smartExtraction.js`
`OBSERVATION_FIELD_ALIASES`/`readObservationField` read `size` ← `size` |
`package_size` and `pack_count` ← `pack_count` | `packCount` | `quantity`, legacy
key first — no validation rule changed. `unit`, `package_type`, `attributes` (and
the verbatim pre-validation names/size) are preserved in
`offer_enrichments.extraction_json`; nothing reads it yet.

**Brand Lexicon (§45, engine `src/lexicon/brands.js`)** — the first downstream
layer, scoped to ONE field. `resolveBrand(observed)` is a pure alias → canonical
lookup (a `Map` built once at load, 299 keys / 98 brands) returning
`{ observed_brand, brand_id, canonical_brand, display_en, display_ar,
matched_alias, status, lexicon_version }`. **No LLM, no embedding, no fuzzy
repair — exact key or nothing**; an unknown brand returns `brand_id: null` with
`canonical_brand` = the observation unchanged (failure mode: "no brand", never
"wrong brand"). `brand_id` IS the Browse slug and the canonical names come from
`browse/brands.js` `BRANDS` — ONE brand namespace, not two; the lexicon owns only
the variants (`BRAND_ALIASES`). The fold already collapses case, ®/™, Latin
accents, Arabic letter variants and (via a second space-free pass) `Al Marai`↔
`Almarai`, so **add an alias only for what the fold cannot reach** (word order,
dropped conjunction, different transliteration, company suffix). Adding a whole
new BRAND means editing `BRANDS`, which also feeds `detectBrand()` — inherit its
precision guards (`depts`, VETO_PREV/VETO_NEXT, `noStrip`). Two ids claiming one
key are recorded in `BRAND_ALIAS_COLLISIONS` and fail the tests, never silently
shadow. ⚠️ Trademark marks are stripped BEFORE NFKC on purpose (NFKC turns `™`
into the letters `TM`). **Nothing is persisted and no migration exists:**
resolution is pure, so `brand_id` is derivable from the stored `brand` column on
read; `enrich.js` attaches it additively (`brandIdentity` / `brand_identity`) and
`enrichStore` binds columns explicitly, so it never reaches D1. Tests:
`node src/lexicon/brands.test.mjs`.
**Shopping Lexicon + Structured Product + Arabic Builder (§47, engine
`src/lexicon/shopping.js`, `packageSize.js`, `structuredProduct.js`,
`arabicBuilder.js`)** — the second downstream layer, and the phase where
**ENGLISH became the primary source of truth** (measured 2026-07-26: a usable
English name is present on 99% of production observations, 990/1000). The
Arabic product name is now GENERATED from the English structure; the observed
Arabic OCR text is a FALLBACK source only. Pipeline: Vision → English name →
Brand Lexicon → Shopping Lexicon → Package Size Parser → Descriptor Parser →
Structured Product → Arabic Builder.
**The head-noun rule:** category = *longest phrase wins, ties break RIGHTMOST*
("Chocolate Milk" is milk, "Milk Chocolate" is chocolate). Phrase-level ON
PURPOSE — `matching.js productFamily()` is single-token and measurably wrong on
English names ("Ice Cream" → the dairy `cream` family), and it is a MIRRORED
file, so it was left untouched. Brand and size tokens are removed BEFORE the
head noun is chosen. **The head-final guard:** a matched category with ≥2
unknown content words still AFTER it is refused — found by measurement
("Milk/Wheat Rusk" built as حليب), costs 3.4 points of coverage, prevents the
"wrong category" failure the layer exists for. Every category carries the
matching mirror's `family` id and a Browse `aisle` id — ONE namespace, asserted
by test, same discipline as §45's `brand_id` = Browse slug.
**The Arabic name is a PRESENTATION layer (user directive 2026-07-26):** the
structured ENGLISH record stays authoritative for identity/search/matching, and
anything with no Arabic term is DROPPED, never transliterated or left in Latin
(measured: 100% of built names are Latin-free). No category ⇒ NO built name ⇒
caller falls back to the observed Arabic. `packageSize.js` renders the size the
flyer PRINTED (1 لتر, not 1000 مل) while carrying `parseSize()`'s output verbatim
as `canonical` — still exactly one size interpretation project-wide; it honours
parseSize's `count-weak` trust marker, without which the model code NRF110N26S
becomes a 26-piece pack. §44's preserved `package_type`/`attributes` finally
have a reader here.
⚠️ **ADDITIVE, UNPERSISTED, NOT SWITCHED ON.** `enrich.js` attaches
`structured_product`/`arabic_name` beside `brand_identity`; `enrichStore` binds
columns explicitly so none of it reaches D1 (no column, no migration).
`applyEnrichment()` still serves the observed `name_ar`. The built name becomes
the default display only after its quality is validated on real rows (§11 TODO
-2b). Standing measurement: `node validation/shopping-lexicon-coverage.mjs`
(also prints the ranked vocabulary backlog). Tests:
`node src/lexicon/shopping.test.mjs`, `packageSize.test.mjs`,
`structuredProduct.test.mjs`.
**Comparable Quantity v4 + Price Basis (§50, engine
`src/lexicon/comparableQuantity.js` + `priceBasis.js`, frontend mirror
`src/priceBasis.js`)** — the layer that answers **what is this price's
denominator?**, and the fix for the single most valuable missing field. Saudi
flyers price two ways: PACK ("HALLOUMI 200 g — 12.95", the price OF the package)
and BASIS ("APPLE ROYAL GALA — PER KG — 7.99", the price PER unit). Only the
first was modelled, so every unit price was a DIVISION by a package size — and
for a per-kilo product, where the printed price already IS the unit price, the
parser found no magnitude in `"Per Kg"` and the field came back null. Measured
before the fix on 43,854 enriched offers: **12,011 with no unit price, 4,747
REJECTED outright** by the acceptance gate on `comparable_quantity`, and **144
served a unit price wrong by 30–320×** (a fish grade, `Sea Bream 200-300 /Kg`,
parsed as a 300 kg package).

**THREE ORTHOGONAL FACTS, and nothing encoded twice.** The projection returns:

```js
reference:   { quantity, unit } | null   // THE DENOMINATOR — the only input to a unit price
sellingMode: 'discrete' | 'continuous' | null
evidence:    'measure' | 'count' | 'price_basis' | 'container' | 'unit' | 'contradicted'
```

`unitPrice = price / reference.quantity`, for every product, with **no branch**.
A reference quantity asserts nothing about packaging or about how much the
shopper buys: a 1.7 kg bag has a 1.7 kg reference and a DISCRETE selling mode;
loose potatoes at 4 SAR/kg have a 1 kg reference and a CONTINUOUS one. It reads
`canonical` (parseSize) rather than the printed magnitude — same arithmetic the
engine already served, and correct on bonus packs, where `10 + 2 rolls` prints
as 2 and canonicalises to 12 (661 rows differ). `unitPriceComparable` is DERIVED
from `reference != null` and can no longer contradict the pricer, which it used
to: a `40's` pack claimed arithmetic was possible while the pricing function
refused it as a weak count.

⚠️ **An earlier draft modelled this as a second PRICING MODE** (`per_pack` /
`per_unit`) and was replaced before shipping. Both branches reduce to one
division once the quantity is in the comparison unit, and the mode framing had
already produced a defect: `quantityForOffer` scaled the price by a multi-buy
while refusing to scale a stated denominator, so "buy 2 get 1" on a per-kilo
product reported **8.00 SAR/kg against an undiscounted 4.00**. Do not reintroduce
a per-unit arithmetic branch.

⚠️ **`sellingMode` is TWO values, not four.** Measured: `weight` occurred with a
kilogram reference 1,880/1,880 times and `volume` with a litre reference 2/2 —
they ARE `reference.unit` restated. Only discrete/continuous spreads across every
unit. Whether a discrete thing is a bag or a bare piece is `package_type`'s
question: **"Garlic Bag Small /Pc" is a live offer that is a BAG priced PER
PIECE.**

⚠️ **REFUSE RATHER THAN GUESS (user directive 2026-08-02):** *"A missing unit
price is recoverable. A fabricated unit price damages trust."* When a stated
basis and a printed magnitude come from DIFFERENT fields and DISAGREE, the
product is admitted and `evidence` is `contradicted` with **no reference** — 57
live offers. Measured on the 65 where the two rules differ, preferring the
package is right 40 / wrong 22 and preferring the basis inverts that; both ship a
wrong SAR/kg on a third (`Pears Rosemary Per KG` at 1.00 because its `10 KG` is a
PURCHASE LIMIT). **Agreement is not contradiction** — 204 of 261 non-same-field
pairs agree (`BLACK CHANA /KG` + `size: "1 kg"` is one fact stated twice) and
must NOT be refused; the tolerance is the 3% `matching.js sizeContradicts()`
already uses. `contradicted` is a recorded value, not a silent null, so the
backlog stays countable in `acceptanceSummary`.

⚠️ **The classifier is an ALLOW-LIST and must stay one.** The production `unit`
field also holds `SAR`, `AED`, `watts`, `mah`, `oz`, `btu`, `sqft`, `inch`; a
permissive reader emits `SAR/SAR` and `SAR/watt` on shopper cards. Bare `g`,
`ml`, `gm`, `l` are SIZE units, never a per-gram price. A bare unit word
(`SALMON FILLET KG`, `unit: "KG"`) stands down the moment `parsePackageSize()`
reports a magnitude — without that, 19 live offers including `AL OSRA SUGAR
10KG` flip to a per-kilo price they do not have. A basis displaces a magnitude
ONLY when both came from the same expression (`CASHEW W 320 /KG` +
`size: "320 /KG"`).

**Parser consistency (same increment, measured separately):**
`parsePackageSize` was refusing spellings `matching.js unitFor()` has always
accepted — `450 غ`, `700 GRM`, `360ml×24`, `٤٠٠ جرام*٢` — so the PRINTED and
COMPARISON readers disagreed about whether a size EXISTS. The multiplier cases
were a `(?![a-z])` guard on `MEASURE_PACK_RE`: `foldSizeText` turns `×`/`*` into
the ASCII letter `x`. Removed there only; kept on the plain measure. A test pins
the invariant.

**The read contract carries the answer.** `applyEnrichment()` derives
`offer.unitPrice { value, unit, source: 'printed'|'derived' }`,
`offer.priceBasis`, `offer.sellingMode` and `offer.size` from the SAME projection
the gate uses. Derived on read like `brand_id` — **no column, no migration.**
`enrichStore.reconcilePriceBasisAcceptance()` re-judges stale Recovery rows at
zero model cost, resolving ONLY rows whose comparable quantity is a price basis.
Gate `business-acceptance-v3`, projection `comparable-quantity-v4` (R3 bumps;
`quantity_basis` values are unchanged, hence no migration).

Measured: unit price on the wire **46.2% → ~76%**, 186 values corrected, **808
rejected offers flip to accepted** across 12+ categories (meat 115, fruit 113,
fish 96, cheese 89, vegetables 75, canned 45, dates 44, pulses 33, deli 26) —
system-level by construction, not a Fresh patch. The two final changes attributed
independently: refusal = 57 withdrawn / 0 gained / 0 values changed / 0
acceptance changes; parser = 0 withdrawn / 26 gained / 0 changed / +104
acceptance, all `ABSENT → RESOLVED`.

⚠️ **KNOWN RESIDUAL**, documented in `packageSize.js`: a grade range carrying its
own unit with no marker beside it (`SHRIMP 50 / 60 KG`) still parses as a
magnitude. The guard was built, measured at 2 fixes / 2 regressions
(`Ethiopian Lamb Whole (7 - 9 Kg)` is a real item weight) and **withdrawn** — do
not rebuild it without new evidence.

⚠️ **ONE DELIBERATE MIRROR DIVERGENCE**, asserted in both test files: the client
refuses `Sea Bream 200-300 /Kg` where the engine resolves it, because `parseSize`
records no field provenance and cannot apply the same-field rule. Safe direction;
flyer offers are unaffected because the engine's answer wins at rung 1 of
`match.js unitPrice`. Tests: `node src/lexicon/priceBasis.test.mjs`,
`comparableQuantity.test.mjs`, `packageSize.test.mjs`, `src/enrich.test.mjs`;
frontend `node src/match.test.mjs`.
⚠️ **Prices are observed but QUARANTINED:** `preservedObservation()` strips
`current_price`/`old_price` from every servable write, because the measured
current-price ROLE INVERSION (2/50 crops, 0.99+ self-confidence, both prompts)
makes a **deterministic price guard mandatory before any extracted price may
reach a shopper** — and it is not built yet (§11 TODO). The full reply, prices
included, stays auditable per offer in `offer_extraction_attempts.output`.
**Resilient drain** (§40): a per-offer crop/parse error is skipped and the batch
CONTINUES (only an auth/rate/transient WALL stops it); `maxRateRetries` 3 and
`withFailover` honors `Retry-After`; 429 rate-limit headers are captured
(`readRateLimit` → `report.providerLimit`) and surfaced in the Ops Center (the
free-tier quota is account-specific/unpublished — Mistral Admin Console → Limits).
**Background Manual Vision** (§40): Ops "Run Vision (background)" arms a durable
`vision_jobs` row (`storage/visionJobStore.js`) and a self-continuing
`POST /enrich/step` chain (re-dispatches via SELF inside `execCtx.waitUntil`) that
drains to empty server-side — browser can close; routes `vision/start|stop|job`.
**Key failover** (`src/offers/mistralKeys.js`, one shared primitive every caller
composes; policy = ACTIVE failover on rate limit, updated 2026-07-19 per user
request, superseding the old cold-standby "wait on the same key first" rule): a
chain over `MISTRAL_API_KEY` then optional `MISTRAL_API_KEY_BACKUP` in the Worker
(**both set in production 2026-07-19**), `.mistral.key` then `.mistral.key.backup`
locally (`local-secrets.mjs`, walks up dirs; env overrides file). One key at a
time (never parallel quota), primary-preferred. Auth failure retires a key for
the run; a **429 PARKS the key (Retry-After window) and the next usable key is
tried IMMEDIATELY — before any wait**; the runner SLEEPS only when EVERY key is
dead/parked, then resumes at the soonest window (honors `Retry-After`), bounded
by `maxRateRetries` wait-cycles. Single-key config is backward compatible (429 is
waited out then retried). 5xx/crop errors never park/retire a key; every switch
is logged; `drainEnrichment` surfaces
`failedOver`. Single-key config = today's exact behavior. The REGISTRY is
identity by ASSIGNMENT: opaque `pr_` products minted once, sightings
(`product_sightings`, offer-PK idempotent) attach with tolerant token-profile
matching (attach/review/create bands; review attaches but never teaches;
create-on-doubt — P1 prefers false splits). Resolution runs inside the enrich
drain + `POST /resolve`; verdicts stamp `offer_enrichments.mint_verdict`
(incl. `or_deal` — bare او/or two-product tiles, vision-names-only detection;
its live fire rate in `/registry/stats` is the lock measurement). Lifecycle
(`registry/lifecycle.js`, weekly Monday cron duty + `POST /registry/maintain`):
§5.1 dormancy sweep (6 weeks; dormant stays matchable and reactivates),
§5.4 conservative auto-merge (bar strictly above attach + brand-conflict veto
+ shared-store-or-same-size requirement; tombstones single-hop; sightings
never rewritten — reversible; log = ops audit rows), dangling-sighting
healing. Splits are HUMAN-gated: `GET/POST /registry/review` (guarded) with
`clear_flag` / `reassign` / `split` actions. **VISION IS CANONICAL
(2026-07-21, permanent directive):** the old A/B switch (`SEARCH_PIPELINE`
var, `?pipeline=`, `/compare`, `/__compare`, frontend devCompare) is REMOVED.
One path everywhere: the servable gate is defined exactly once —
`offers/enrich.js servable()` (JS) + `storage/enrichStore.js SERVABLE_SQL` /
`CANON_*_SQL` fragments (its SQL twin, both from `CORROBORATION_FLOOR`) — and
every feature consumes it: `/offers` retrieval+overlay (rows carry `e_*` cols;
`applyEnrichment()` is the ONLY overlay), Watches (`monitor.js` uses the same
`applyEnrichment`), Browse (`browseStore.js` canonical-name COALESCE incl.
`FROZEN_MARK_SQL`), `/prices`+`/lowest` registry-first (V1 OCR-history doc
serves only when the registry doc is empty — a temporary depth bridge).
No feature may implement its own corroboration or fallback logic.
Watches gained kind `registry` (`productId: pr_…`, sighting-precision, D1-only
checks). Calibration (`calibrate-registry.mjs` + `src/registry/calibrate.js`):
export → label pairs (`calibration/labeling.html`) → replay/sweep against the
§8 ship gate (attach ≥95%, false-attach ≤0.5%) — the permanent regression
corpus for every resolver/model change. Tests: `node src/registry/*.test.mjs` +
`src/enrich.test.mjs`, all offline.

**API:** public reads `GET /` (health), `/brochures[?store=&region=]`,
`/brochures/history`, `/brochures/hotspots?id=`, `/asset/<key>`,
`/offers?q=` (vision-canonical), `/browse` (market floor, edge-cached 1h),
`/browse/offers?dept=|aisle=|brand=|rail=|store=&sort=`,
`/lowest?q=`, `/prices?q=` (legacy `product=` maps to q; registry-first,
V1 fallback), `/registry/stats`,
Price Alert v5, all `?profile=`-scoped: `GET /price-alerts` (watches, alerts,
questions, badge count), `POST`/`PATCH`/`DELETE /price-alerts`,
`POST /price-alerts/preview`, `GET /price-alerts/listings`,
`POST /price-alerts/answer|seen|hide|check|link`, `POST /price-alerts/link/join`,
`POST|DELETE /price-alerts/push`, `GET /price-alerts/latest|push-key|observe`,
`POST /price-alerts/observe` (`/watches/observe` forwards here); `/watches*` and
`/alerts*` answer 410;
Mini marts `GET /minimarts`, `GET /minimarts/image?key=`, open writes
`POST /minimarts/shops` (`{link, style?, nameAr?, nameEn?}`), `DELETE /minimarts/shops?username=`;
guarded by `X-Ingest-Secret`: `POST /ingest?store=`, `/prices/backfill[?store=]`,
`/price-alerts/run|index`, `GET /price-alerts/ops`, `/prune`, `/enrich`, `/enrich/step` (Background Manual Vision
hop), `/resolve`, `/registry/maintain`, `GET/POST /registry/review`. CORS open
(incl. DELETE).

## 6. Frontend map (`index.html` + `styles.css` + `src/`, packed into `dist/`)

| File | Responsibility |
|---|---|
| `core.js` | Store-agnostic Core; adaptive strategy memory (localStorage) |
| `providers/*.js` | Thin per-store strategies calling the connector (`CONNECTOR_BASE`) |
| `app.js` | The shell since 2026-12-22: router, tabs with memory, badges, start-up |
| `searchPage.js` `searchHome.js` `sizeChips.js` `bestValue.js` `dealSpot.js` | Search: the page and its addresses (the last three searches stay as they were left, for Back), the start page, size buttons, the Best value order, the discounts strip |
| `dealListing.js` `dealList.js` `dealCard.js` `brandsPage.js` `brandFinder.js` `brandTiles.js` | Browse: a list and its filters, its running cards (kept when it is redrawn), a card, the brands page, its find box, the tiles |
| `productCard.js` `layers.js` `viewer/sheet.js` `viewer/measure.js` | The product card over any page (the viewer's own sheet), layers and Back |
| `engineRead.js` `knownDeals.js` `readAhead.js` | Reading the engine: kept copies (lists; the flyer offers of the last day's searches apart from them), two questions at a time, retries only while wanted; a list's top from a wider one; reading ahead |
| `firstScreen.js` (+ a script in `index.html`) | What the app showed first last time is fetched while the app itself still loads |
| `firstLook.js` (+ the script at the end of `index.html`, which starts the app) | The first screen of Search or Browse as it was last seen, over the page until the real one is drawn beneath it. Only a picture; same build, same language, no offer ended |
| `pictures.js` `still.js` | A store's picture at card size, and asked for two screens before it is scrolled to; waiting for the thumb |
| `flyerShelf.js` `flyerCards.js` `storePage.js` | Brochures: which flyer leads, small covers and inner pages (made in a worker, kept on a shelf each: `lsa-covers-v1` 240, `lsa-pages-v1` 400; covers prepared ahead), the cards, a store's page |
| `viewer/index.js` `viewer/canvas.js` `viewer/nav.js` | The flyer viewer: the cover standing in until the page is there; pages, swipes and zoom (a page that broke off is asked for again); the strip and the overview, which draw what is in sight, three at a time and not while pages are turned |
| `appShell.js` (+ `/sw.js`) `pageMemory.js` `place.js` `toTop.js` | Kept app, return to the same place, redraw only what changed, to the top |
| `match.js` | **Matching mirror** (rule 2): normalize, synonyms, families (3 tiers: derived > base > produce — fresh-produce nouns are flavour/ingredient modifiers, so "حليب فراولة"/"Strawberry Milk" stay milk), types, `parseSize` (w/ `src` count-trust marker), **`querySize`/`queryTokens`** (size-aware queries, rule 9), relevance, `namesBrand` (a search that is a brand's name, answered by the brand field), `sameProduct` equivalence, `matchStage`/`queryTokenPresence` (Search-Roadmap stages + SIZE CAP, rule 9 — directional flavour markers: Arabic بنكهة/بطعم/برائحة precede the flavour word, English flavoured/scented follow it), **`JOURNEY_POLICY` + `resolveJourneyPool`** (rule 10 — the shared gate ladder every comparison-shaped feature runs) |
| `compare.js` | Comparison engine: bilingual flyer listings, **the SHARED gate ladder at the 'summary' tier** (rules 9+10 — stage band → family → type → fresh, excluded counts surfaced), coverage admission, **product-identity lock** (Summary-only policy: anchor = highest-relevance listing; others must cover ⊇ its matched query tokens), best-value w/ median outlier guard, per-variant history verdict |
| `summary.js` | Renders the comparison model for SHOPPERS (HISTORY §35): image + dense headline line (price · unit · store · size), Add-to-cart + Watch actions in the header, history verdict w/ dated Other Sizes, ONE muted footer meta line (coverage · range · excluded count w/ tooltip breakdown) |
| `marketplace.js` | Unified grid (online + flyer cards, store badges, per-card Add-to-Cart on BOTH sources + watch bell on online), sources strip, THREE sort perspectives — Lowest price / Best value / **Featured** — ordered Roadmap stage (rule 9; Lowest price at 'primary' stageBand granularity) → family band → perspective key (price asc / unit value within dominant unit family / featuredScore); card clicks feed Featured's learning (`recordChoice`); card unit-price labels suppressed for >6×-off-median outliers |
| `featured.js` | The Featured intelligence layer (HISTORY §36, frontend-only — a grid perspective, NOT matching, so nothing to mirror): category-aware curated signal KB (per-category weights; a signal absent from a category contributes nothing), expected-price soft penalty (median of primary matches, free zone 0.5×–2×, capped — never a filter), small deal signal, and bounded localStorage learning (`lsa.featured.learn.v1`, family-keyed so both languages learn together, `b:<brand>` dynamic ids; ranking-only, never touches product data). All boosts bounded by construction. ⚠️ محلى (sweetened) is dropped RAW pre-normalization — the ى→ي fold would read it as محلي 'local' |
| `brochure.js` | **The only engine client** (rule 7): all engine URLs/maps/readers/watch+alert clients, `loadHotspots`, `loadBrowseSummary`/`browseOffers`, `cleanOfferName` (leading OCR-banner trim); never throws |
| `browsePage.js` | Browse pillar UI (`#/browse[/dept\|aisle\|brand\|brands\|rail/...]`): market floor (dept tiles + brand pills as EQUAL peers, then the Biggest Drops rail — the one rail since 2026-11-15), listings w/ aisle chips + sorts (discount/price) + store filter + paging; **brand pages** open on an identity hero (deterministic monogram, bilingual name, offers·stores) + engine-fed product-family chips. Composes marketplace's EXPORTED card primitives + `openFlyerOffer` — one card idiom, one tap-through (viewer deep-link w/ sheet) app-wide |
| `brochures.js` | Brochures page (Mini marts first, then per-store sections, active/expired cards, covers); `#/brochures/minimarts/<username>` swaps the page for that shop's offers |
| `minimartsSection.js` | Mini marts provider: a tile per shop (Browse's `.browse-brand-pill`; the engine's `logo`, else the shop's name written in the tile; count turns accent when offers are new) → the shop's page `#/brochures/minimarts/<username>` (name, then offer cards with the snap picture, tap = full view, three text lines: price + what it buys / name / "X each" + time, "New" and "Posted again" marks). "New" is per browser and per shop (`lsa.minimarts.seen.v2`), also the Brochures-tab badge. Shops panel (add by link, remove, status) only in owner mode (`lsa.minimarts.owner.v1`, turned on by `#/brochures?minimarts=manage`) |
| `viewer.js` | In-app viewer: swipe, zoom (buttons + **pinch + double-tap**, focal-point anchored via `zoomAt`), preload, focus trap, PDF branch, `targetPageId`/`targetPageIndex` deep-jumps; **hotspot overlay** (page image in a JS-sized `.bv-imgwrap`, % boxes track zoom) + **product sheet** (crop, price, Add to Cart, similar-offers strip via `searchOffers`; scrim tap / swipe-down / Esc dismiss). Sheet hero + cart thumbnail are **SELF-HOSTED crops** from the STORED page image via the tapped spot's bbox (`cropFromPage`: canvas + `crossOrigin` on the CORS-open /asset → data-URL); D4D's CDN crop (`offer.imageUrl`) is only a fallback when no geometry is at hand (similar-strip, marketplace). ⚠️ `.ps-sheet` centering is margin-based on purpose — `fade-up`'s `both` fill overwrites transform-based centering |
| `cart.js` | localStorage cart (`lsa.cart.v1`), qty/remove/clear, `importItems` (a shared list, quantities added on top), `CART_EVENT` |
| `cartPage.js` | Cart page: a `#/cart?l=` link shows the SENDER'S CART PAGE as they see it (same groups, cards, pictures, totals; read-only; **Add all to my cart** / Close) in place of the visitor's own cart; Quick add, per-store groups + subtotals (+ "My list" for unpriced quick adds), qty steppers, View flyer (re-opens viewer on the item's page), Share button |
| `cartLink.js` | The cart as a LINK (owner 2026-11-21): items → short arrays → JSON → deflate-raw → base64url after `#/cart?l=` (no server, nothing stored; catalog items travel as their id; a web picture travels as its https address, a flyer-cut data: picture as its page asset key + box, re-cut on the other phone; older cut pictures get their box found once via hotspots). Untrusted on the way in: fields validated, 200 items / 30k chars / 300 KB unpacked caps |
| `cartShare.js` | `shareLink`: the link ALONE to the share sheet (no text — owner 2026-11-21), else copy it |
| `cartQuickAdd.js` / `quickAddCatalog.js` / `quickIcons.js` | Quick add by typing or by department tiles (any product, priced or not). EVERY item has its OWN icon (owner 2026-11-21 fruits, 2026-11-22 the rest; 111 items, none shared, test-enforced): its emoji (kept to Unicode ≤12 so older phones show it), or a flat drawing (`svg:<name>` → quickIcons.js, 56 drawings: fruits like rutab/guava/fig, packaged goods like laban/long-life milk/ghee/tuna/detergent, Arabic coffee dallah) where no emoji fits or one is taken; the cart shows the catalog's current icon by id, so older lines update |
| `priceAlerts.js` | The Alerts tab (Price Alert v5) + the watch dialog + nav badge: alerts still on first (new marked; today's price from the engine's `now` when sent), ended ones folded under "Ended alerts (N)" with only Hide, then questions (yes / not this), then watches with their target per kg / litre / piece (per item while the engine has not moved the watch), their ticks (brand, each stated variant, "Only <size>"; PATCH `match`), best price now, store states (Lulu and Carrefour: when the owner's browser last read them), compare list, pause / edit target / check now (with the relay code, Lulu and Carrefour in the owner's Chrome first) / delete; Open on a flyer deal opens the viewer on the offer (`flyerLink.js`); ended alerts: Watch again (checks now, or resumes); a picture on every watch (`watchPictures`, icon fallback `productIcon`); link a second device; opt-in push (hidden without the VAPID key). Engine base `PRICE_ALERTS_ENGINE` (`brochure.js`; a localhost-only override for staging) |
| `priceAlertBrowser.js` | Check now for Lulu and Carrefour: the watch's words (owner's extra, then the engine's plan, 3 per store) through the relay (`providers/lulu.js`, `carrefour.js`), readings posted to `POST /price-alerts/observe` one store at a time; only from the button, never a timer |
| `flyerLink.js` | `#/brochures?brochure=<id>&page=<n>&offer=<id>` → the flyer viewer on that page with the offer's card (`localLandingForOffer`, exact brochure only); used by the Alerts tab's Open and the Brochures route |
| `profile.js` | Local profile (`lsa.profile.v1`): silent per-browser identity created at boot, owns ALL user `lsa.*` data (adopted in place, no key renames); `profileGet/profileSet` JSON slots (`lsa.profile.data.*`) for future personalization |
| `server.js` (root) | Zero-dependency local static server → http://localhost:5173 |

Tests: `node src/match.test.mjs`, `node src/compare.test.mjs`,
`node src/featured.test.mjs`, `node src/profile.test.mjs` (pure, offline).
Cross-page coupling is one `supersearch:search-store` CustomEvent. Theme is
CSS-variable driven (`--brand` blue `#2563eb`, light+dark).

## 7. Crons & scheduling (engine `wrangler.toml`)

There are five triggers. Five was the Free-plan limit that shaped this
design; Paid allows more, but the multiplexed minute tick works and stays.
`scheduled()` branches on `event.cron`, and the minute tick runs everything
else by checking the clock.

⚠️ **Cron events are delivered at least once.** On 2026-10-08, duplicates
of the same fire arrived about a minute apart. So every drain takes a D1
lease before it reads anything:
`createD1VisionJobStore(db, { id }).ensureRunning()` → `tryLease()`, then
release it with `update({ lease_until: null })`. Lease ids in use:
`steady-vision`, `steady-verification`, `daily-digest`, `d1-backup`,
`minimarts`, plus
the Background Vision job's own.

| Trigger | What runs |
|---|---|
| `0 6 * * MON,TUE,WED,THU` | The brochure/offers pipeline. One SELF child per store runs brochures → offers → price-history harvest, then the coordinator prunes. ⚠️ **Day NAMES only:** Cloudflare counts Sunday = 1, so the old `2,3,5` (meant Tue/Wed/Fri) ran Mon/Tue/Thu. Tuesday-start flyers are not on D4D yet at the Tuesday fire (the 10-06 editions were first seen Thu 10-08), so WED was added (2026-10-09). `cronNext` reads names. |
| `*/2 * * * *` | Resumes D4D brochure collection for stores still pending. The Ops **Run All** button hands off to this cron too (HISTORY §55). Also the **re-judge sweep** (below), and **Mini marts** (`runMinimartsTick`, lease `minimarts`): shops due every 2 h (6 h when quiet for 3 days), then up to 4 queued snaps in 80 s; a quiet fire costs two D1 reads (HISTORY §69). Once an hour, by clock: the **brand links** at :36 (`brandLinks.js`, audit `cron:brandLinks`: offers whose typed brand nobody knew, linked when two of the three readings of the brand agree) and the **re-filing** at :56 (`refile.js`, audit `cron:refile`: the offers a store files under Fresh, Frozen or nowhere, classified again; it writes only what changed) (HISTORY §80). |
| `45 5 * * *` | Monday registry maintenance: dormancy, consolidation, healing. Does nothing on other days. |
| `10,30,50 * * * *` | Vision Stage 1 (`runSteadyStateVision`). See the walkthrough below. |
| `* * * * *` | Everything else, by clock. See the list below. |

**Stage 1 walkthrough** (`10,30,50` and the minute tick at :00/:20/:40):
1. Yield to a running Background Vision job.
2. Take the `steady-vision` lease.
3. Take up to 112 offers from `listDebris`, soonest-expiring first.
4. Deal them into `STAGE_ONE_LANES` = 3 parallel lanes of 15-offer SELF
   children (`runDrainLanes`, scheduler.js).
5. Run detached resolution.

An empty queue runs the daily resolution pass instead.

**The minute tick:**
- **Stage 1 again at :00/:20/:40,** giving 6 fires an hour. Skipped on the
  03:00 retention tick.
- **Stage 2 verification at :05/:25/:45.** Lease `steady-verification`,
  `STAGE_TWO_LANES` = 2. **Only DUE rows are read** (2026-10-09,
  `STAGE_TWO_DUE_SQL`): not served, or served from a crop the offer no
  longer shows, AND fewer than `STAGE_TWO_MAX_ATTEMPTS` = 3 reads. A
  served read is never re-read. Before any model call, the newest stored R2
  read of the current crop is re-judged under the current rule
  (`rejudgeStoredAttempt`) and published at zero cost when it passes.
  To force a fresh read: `POST /__ops/api/verification/flag
  {"confirm":true,"offerIds":[…]}` (quarantines the served read; a flagged
  read is never re-judged back).
- **Re-judge sweep** (`*/2` trigger, `runRejudgeSweepTick`, lease
  `rejudge-sweep`): when `BUSINESS_ACCEPTANCE_VERSION` changes, every
  unsettled queue row — past the read cap too, a re-judge is free — is
  re-judged ONCE against its stored read, 90 s and 4 rows at a time a fire,
  each page audited as `cron:vision-rejudge`. Cursor + totals in R2
  `ops/vision-rejudge-sweep.json`. Stands aside for a watch round's first
  half-hour, the retention minute and a brochure resume. On demand (needs
  the OPS_TOKEN): `POST /__ops/api/verification/rejudge
  {"confirm":true,"dryRun":true,"limit":200}`, paged by `after`.
- **A running Background Vision job** (`vision_jobs`): lanes, plus a lease
  of `VISION_LEASE_MS`.
- **Price-fallback lanes:** unpriced D4D products → Ministral, keeping a
  per-key reserve so the other callers are never starved.
- **Price Alert v5** on the minute tick: rounds at 07:00/19:00 Riyadh (durable
  rows, a retry asks only the failed stores), index passes, and a flyer pass on
  newly enriched offers (`priceAlert/schedule.js`).
- **D1 retention** at 03:00 UTC.
- **Health digest** at 05:00 UTC (lease `daily-digest`). Recorded every
  day as a `cron:digest` ops row (`runDailyDigest`, full text in `detail`);
  pushed only while push is on — it is OFF (§9, `NTFY_PUSH`).
- **Weekly D1 export,** starting Sunday 02:00 UTC. It writes 12 parts a
  minute until done (about 25 minutes; lease `d1-backup`).

**Throughput.** The Stage 1 ceiling is 6 × 112 ≈ 670 offers an hour. The
real limit is Mistral: **5 independent keys × 30 requests per fixed
wall-clock minute = 150 a minute** (probed 2026-10-09), shared by Stage 1,
Stage 2 and the price fallback. Every pool is balanced: a chain ranks keys by
what is left in the CURRENT minute (an earlier minute's spent window has
reset; only the monthly allowance carries over) and starts at a random key
among equals, so concurrent SELF children spread over the five instead of all
starting on key #1. An exhausted/402 key is re-probed after 1 h
(`EXHAUSTED_KEY_RECHECK_MS`). When every key is
parked, `withFailover` waits up to two minute-cycles and then throws. The
lane stops there, and its offers stay unread for the next fire (a provider
failure writes no receipt). Vision is an INGESTION step: no reuse or cache
gates in front of it (user directive).

**Measured on 2026-10-08:**
- Stage 1 read ≈620 offers an hour, at 10–14 a minute.
- A fire runs ≈575 s: an 8-minute dispatch window (`DRAIN_DISPATCH_WINDOW_MS`),
  then resolution. That is almost the whole 10-minute spacing, so a run
  longer than 10 minutes makes the next fire skip on the lease.
- **Read latency sets the pace, and the keys are close behind.** A
  `/enrich` child (4 offers) takes 50–65 s, about 13 s per read, so 3
  lanes give ~12 reads a minute. But in 25 minutes of `wrangler tail`, key
  1 hit its 30-a-minute window 35 times, and failover moved those calls to
  key 2. So requests exceed reads, and more lanes would soon hit the key
  budget. Measure requests per minute before adding lanes.
- **Every cron event is delivered twice,** 0–60 s apart. `wrangler tail`
  shows two minute-tick events every minute, and `*/2` firing every
  minute. The leases absorb it: the extra delivery returns in about 0.5 s.
- ⚠️ **A run that dies keeps its lease** (`VISION_LEASE_MS` = 15 min), so
  the next fire is lost. This happened twice on 2026-10-08, to the 17:30
  and 17:50 runs. Each read until its window closed (17:38 / 17:58), then
  wrote no `cron:enrich` record, and its lease ran to start + 15 min. That
  fits a parent awaiting a child that never answered until the platform's
  15-minute limit; SELF dispatches have no timeout.
  - The 17:30 run overlapped the first D1 export's widest tables.
  - The 17:50 run overlapped a deploy (17:56).
  - But the 17:10 run survived three deploys, and the 18:10 run finished
    normally under `wrangler tail` (554 s, 86 enriched). So the cause is
    unproven.

  **Fixed 2026-10-09 by time-boxing, whatever the trigger:** every Mistral
  call (60 s, `MISTRAL_TIMEOUT_MS`) and crop fetch (30 s) has a timeout (a
  timeout is `transient` and fails over to the next key), and each Stage 1 /
  Stage 2 / resolution SELF child gets `SELF_CHILD_TIMEOUT_MS` = 5 min
  (`fetchSelfChild`). 8 min of dispatching + 5 min for the last child stays
  under the 15-minute cron limit, so a coordinator always records its run and
  releases its lease. The watch-run dispatcher is deliberately NOT capped:
  its 2-minute D1 lease already re-claims a hung round, and alert ids are
  idempotent per round (§5).

  **Workers Logs are on** (`[observability]`, full sampling): the measured
  idle base is ~1.6 invocations a minute, far inside Paid's included 20M
  events a month. Dashboard → Workers → brochure-engine → Logs.

**On demand:**
- `POST /ingest?store=<id>`, the same path the fan-out hits.
- In `/__ops`: the Vision Drain and Background Vision start/stop buttons.
- `GET /__ops/api/digest` previews today's digest.
  `POST /__ops/api/digest {"confirm":true}` sends it now — refused (409)
  while push is off.

## 8. Per-invocation budgets (re-do this math before adding stores/watches)

- **Workers Paid:**
  - 10,000 subrequests per invocation. D1 and R2 calls count.
  - `cpu_ms = 300000` (5 minutes, set in wrangler.toml).
  - Measured CPU on every path was under 2.1 s (2026-09-30, HISTORY §55).
- **D1 binds at most 100 parameters per statement.** Chunk every batch
  (HISTORY §50).
- **The real ceiling is Mistral, not Cloudflare:** 30 requests per key per
  wall-clock minute. Every Vision lane, Stage 2 and the price fallback draw
  on the same key pool, so adding lanes past the key budget only parks
  more calls.
- **Each ingest child stays lean by design:**
  - 1 store page;
  - ≤6 leaflet fetches (`maxCandidates`);
  - ≤36 page images (`maxTotalPages`);
  - ~4 offers POSTs.

  ⚠️ `maxPages` must never exceed `maxTotalPages`, or the flyer starves
  forever.
- **KV:** keep the checksum dedupe. With it, an unchanged flyer costs zero
  writes.
- **Grocery watch:** about 7 subrequests. Flyer candidates cost nothing
  (they are already in D1).

## 9. Deploy, verify, develop

**Frontend:** `node scripts/stamp.mjs`, commit, push to `main` → GitHub Pages
(~1–2 min + CDN). Verify with a cache-buster: the `build` in
`curl ".../?cb=$RANDOM"` — CDN `max-age=600`, so a stale spot-check within
10 min of a push is normal, not a failed deploy. The Pages metadata API 404s
unauthenticated — also normal. Local: `node server.js`.

**On an iPhone's engine, from the PC:** Playwright's WebKit (`webkit-2336` in
`%LOCALAPPDATA%\ms-playwright`, with any `playwright-core` of the same age),
`devices['iPhone 14']`, `launchPersistentContext` with a very short profile path
(`subst W: …`). It has no fast JavaScript compiler and paints in software, so
compare before and after, never with a real phone. With `?kept` the first opening
after a stamp still shows the version before: open twice.

**Engine:** `node deploy.mjs` (same as `npm run deploy`), run from
`brochure-engine/`, is the ONLY way to deploy production. It:
1. refuses a dirty tree, or anything other than a pushed `main`;
2. runs the whole suite;
3. deploys with the local wrangler (`--env=""`);
4. stamps the version message with the commit SHA and subject, so
   `wrangler deployments list` names the running code.

Production was deployed twice from uncommitted trees in September; this
script exists so that never happens again. Flags: `--staging` deploys
`brochure-engine-staging`; `--check` runs the gates only. Rollback:
`npx wrangler rollback <version>`.

**Deploy from the clean copy** `C:\Users\majed\Desktop\claude\engine-live`, a clone used
for nothing else: `git pull`, `npm.cmd ci`, `node deploy.mjs`, in its
`brochure-engine\`. After `npm ci`, never `npm audit fix` or `npm approve-scripts`: they
change tracked files, and the deploy refuses. Its warnings are about wrangler only, and
the upload works without the two install scripts (dry run without them). The working
folder is `serverless-connector`; its `main` (`f37f4d2`) had two commits GitHub did not
have, so `git pull` there opened a merge message. They are on GitHub's `main` since
2026-12-26, and that pull is now a plain fast-forward.

**Deploy from a cloud session** (the owner, 2026-12-26: "can you do this directly next
time"; done so the same day). Only when the owner says so, with the same script and the same
refusals:
1. The session must be on the environment "Super Search". It holds the owner's Cloudflare key
   as a network secret for `api.cloudflare.com` (rights: Workers Scripts edit, Queues edit,
   R2 read, Account Settings read), which the session's proxy adds to each request; nobody
   reads it. From another environment: `switch_environment`, the owner approves.
2. In a new clone of `main`: `npm ci` in `brochure-engine/`, then `node deploy.mjs` with
   `CLOUDFLARE_API_TOKEN=proxy-injected`, `CLOUDFLARE_ACCOUNT_ID` (from
   `api.cloudflare.com/client/v4/accounts`; keep it out of the repository) and `CI=1`. Tests
   and upload took half a minute.
3. That environment reaches only the engine, the connector, the app and package sites. A check
   that needs tile pictures must ask for `cdn.d4donline.com` first.

The connector still deploys with `npx wrangler deploy` from
`serverless-connector/`.

**Schema changes:** write the canonical `schema.sql` plus a `migrate-*.sql`
delta. Apply the delta BEFORE the deploy that needs it:
`node node_modules/wrangler/bin/wrangler.js d1 execute brochure-engine --remote --env="" --file=…`

**CI:** `.github/workflows/tests.yml` in both repos runs on every push and
pull request. The `shopping-connector` repo runs the engine's
`node run-tests.mjs` and every connector `src/**/*.test.mjs`. The frontend
runs every `src/**/*.test.mjs`. A red run on `main` means stop and fix it
first.

**Matcher mirrors:** `src/matcherParity.vectors.json` is byte-identical in
both repos. Each repo's `matcherParity.test.mjs` runs its own mirror against
it: 7,207 cases on real flyer names, with 46 known divergences stored as
`{ $diverge: { frontend, engine } }` so they cannot drift further.

After a deliberate change to BOTH mirrors, from `brochure-engine/`:
`node matcher-parity.mjs ../../live-shopping-assistant/src/match.js --write`
then
`cp src/matcherParity.vectors.json ../../live-shopping-assistant/src/`.

**Backups:**
- **D1 Time Travel** restores any minute of the last 30 days.
- **The weekly R2 export** (`backups/d1/<YYYY-MM-DD>/`, newest 8 complete
  sets kept) covers anything older, or losing the database entirely.
  `node restore-d1-backup.mjs <YYYY-MM-DD> <out-dir>` writes `restore.sql`
  for an EMPTY database. Rebuild the FTS index afterwards with the
  `migrate-2026-08-25-price-identity-fts-1/-2.sql` migrations.
- The export is a rolling copy, not a point-in-time snapshot.
Local: connector `node dev.mjs` (:8787); engine `node dev.mjs` /
`node dev.mjs selftest [store] | pricetest | offerstest | watchtest`
(selftest includes live D4D legs). Connector tests:
`node src/providers/amazon.test.mjs`, `node src/providers/panda.test.mjs`.

**Secrets** (per Worker, `npx wrangler secret put <NAME>`):
- `INGEST_SECRET` (engine) — guards ingest/check/prune/resolve/watch routes.
  **`serverless-connector/brochure-engine/.ingest.secret` is the CANONICAL
  LOCAL CACHE of the current production value.** It is gitignored (`*.secret`)
  and must never be committed. `local-secrets.mjs` reads it, and the same value
  is in the `PRODUCTION_INGEST_SECRET` user environment variable for
  `deploy-registry.ps1`.

  **Whenever this secret is rotated, refresh all three together** — write the
  new value to `.ingest.secret` FIRST, then rotate production *from that file*
  so they cannot diverge, then update the env var:

  ```
  node -e "require('fs').writeFileSync('.ingest.secret',require('crypto').randomBytes(48).toString('base64url'))"
  cat .ingest.secret | npx wrangler secret put INGEST_SECRET
  # PowerShell: [Environment]::SetEnvironmentVariable('PRODUCTION_INGEST_SECRET',(Get-Content -Raw .ingest.secret).Trim(),'User')
  ```

  Rotation is safe: nothing outside the Worker's own `env` consumes it (no CI,
  no frontend, no other service), and the cron fan-out reads the same binding
  its receiving routes compare against, so sender and receiver rotate together.
  Avoid rotating within a minute of 05:45 UTC or 06:00 UTC Mon–Thu. Allow
  ~1–2 minutes for edge propagation — a stale colo returns 403 briefly.

  With this in place a maintenance session should never need to ask for the
  secret again unless it has been deliberately rotated.
- `NTFY_TOPIC` (engine) — set 2026-10-08, but **push is OFF since
  2026-10-09** (user decision): `NTFY_PUSH = "off"` in wrangler.toml
  `[vars]` builds no notifier. Nothing else changes — alerts are written to
  D1 and shown on `#/alerts`, the digest is a daily `cron:digest` ops row,
  `/__ops` shows Notifier: DISABLED. To turn push back on, delete that one
  line and deploy. The topic value is cached locally in
  `C:\Users\majed\Desktop\claude\.ntfy.topic`, outside both repos; never
  commit it.
- `OPS_TOKEN` (engine) guards `/__ops`.
- `OPS_READ_TOKEN` (engine, 2026-11-12, HISTORY §70) is a second,
  READ-ONLY console token for automated checks: a Bearer header on the GET
  routes of `/__ops/api`, refused everywhere else (no login, no POST).
  Its value is in `C:\Users\majed\Desktop\claude\ops-read.key`, outside
  both repos; never commit it. `node ops-read-check.mjs` in that folder
  prints the live Cron Monitor, Home checks, key states and pipeline.
  ⚠️ Space console reads out: several heavy reads in a row (Home ~4.5 s,
  Queue ~5.5 s) trip D1's overload guard and answer 500 for ~10 s.
- The engine's cron list lives in `src/crons.js`; `crons.test.mjs` fails
  when it differs from `wrangler.toml`. Retention and the weekly backup
  write `cron:retention` / `cron:backup` audit rows.
- **Mistral keys** (`MINISTRAL_14B_API_KEY_1/_2` and the older
  `MISTRAL_*` names) all feed ONE pool through `buildMistralPools`.
  ⚠️ A secret does nothing unless `buildMistralPools` reads it. The Ops
  Keys panel shows which keys are live: **all 5 on 2026-10-09**, each an
  independent workspace with its own 30 a minute.
- `PAAPI_ACCESS_KEY/SECRET_KEY/PARTNER_TAG` (connector, **unset**) — would
  activate Amazon PA-API, no code change.

**This machine:** Node is at `C:\Program Files\nodejs`. In the owner's PowerShell
`node` works as it is; in Git Bash it was **not on PATH**
(`export PATH="$PATH:/c/Program Files/nodejs"` first).
Browser-preview stays pinned to localhost and **screenshots time out** on
external product images — verify via `preview_eval` DOM inspection; preview
`launch.json` lives at `C:\Users\majed\Desktop\claude\.claude\launch.json`.

## 10. Sharp edges (learned the hard way)

- **Mirror drift is the #1 regression risk** — see rule 2 (§3).
- **D4D CSRF flow** (`_csrf-frontend` input) is the fragile seam for offers;
  a D4D change breaks offers ingest cleanly per store (brochures unaffected);
  the fix lives entirely in `offers/d4dOffers.js`. Rapid manual re-ingests
  can rate-limit on D4D (pace runs ~2.5 s; real cron fires are days apart).
- **Never let a size expression become lexical query tokens.** normalization
  shreds "1.5L" into `1` + `5l`, and every AND-semantics gate then kills any
  other spelling of the same size — the "Water has history, Arwa Water 1.5L
  has none" bug (HISTORY §35). Query-side tokenization MUST go through
  `queryTokens` (both mirrors), never `normalizeText(q).split()`.
- **Size parsing:** decimals and Arabic-Indic digits must survive
  normalization (`normSize` is separate from `normalizeText` for this); JS
  `\b` is ASCII-only — Arabic boundaries use a unicode lookahead. Pack forms
  ("6 × 200 ml", "24 قطعة × 125مل"), bonus packs ("10+2" = 12 units; "9+3 ×
  200 مل" = 12 × 200 ml — HISTORY §33), and packaging count words ("12
  Rolls", "٥٠ قرص", "6 cans × 330ml") have dedicated tests in both mirrors.
  COUNT_WORDS is curated to nouns naming the WHOLE sellable unit — never add
  per-sheet/inner counts (ورقة، منديل, sheets, wipes): stores count those
  inconsistently and a wrong count corrupts unit price + equivalence, which
  is worse than no parse. `normSize` folds hamza/ة (and Farsi glyphs), so
  new Arabic count words go in canonical form (ا، ه).
- **Family / type / category / synonym lexicons are curated, conservative.**
  Failure mode must stay "not excluded", never "wrongly excluded": only map a
  D4D category to exactly one family; a name with no type keyword gates
  nothing; the OCR-name always beats the category. Grow them as real queries
  miss (the "مويه returns zero" class of bug is a one-line synonym fix — in
  BOTH mirrors). A word that is also the start of another one goes in
  `WHOLE_WORDS` (طحين is flour, طحينة is tahini). Known gap: "منعم ملابس" finds
  none of 35 fabric softeners, "سائل صحون" 69 of 101 dish liquids.
- **Produce is the LOWEST family tier** (derived > base > produce): produce
  nouns are flavour/ingredient modifiers in both word orders, so any other
  family keyword in the name wins regardless of position. When a query names a
  family, the grid's TOP band is family-CONFIRMED entries (band 3), known-
  different families sit at the bottom, family-less rank by lexical strength —
  that's what keeps fresh طماطم above paste/ketchup without hiding anything.
  Ambiguous English words ("orange", "cherry") stay Arabic-only in the produce
  lexicon; a produce word next to a flavour marker (بنكهة/بطعم/برائحة/scented)
  classifies as nothing.
- **A bare produce query means FRESH** (`freshProduceIntent`): same-family
  entries with a FORM word ("رول فراولة") drop to the bottom, processed ones
  (frozen/canned/peeled/coated/dried + a curated frozen-BRAND list: مونتانا،
  سنبلة، الكبير…) drop to the middle, and family-less names where the produce
  appears only بال-attached or flavour-marked ("مصاصات بالفراولة") drop to the
  bottom (`producePresence` = 'flavored'). The same three signals gate the
  Shopping Summary (freshExcluded count) and the engine /offers famRank, so
  "lowest strawberry price" is always a FRESH strawberry claim. Naming the
  form/processing in the query ("فراولة مجمدة") switches all of it off.
- **Flyer viewer deep-jumps** need `pageId`s in `meta.json` — they appear per
  edition on its next re-download; missing id ⇒ graceful page-1 fallback. D4D
  ids sit on ~every other page (2-page spreads share one id).
- **D4D re-renders flyers under the SAME leaflet URL mid-week** (seen
  2026-07-05: lulu W27 went 40 → 80 pages days after capture). The re-render
  detection (§5, §29) re-downloads on drift, and since snapshot-at-ingest
  (§30) pages + `hotspots.json` always come from the same rendering — a
  missed re-render can no longer misalign geometry with stored pages or break
  a served brochure. The residual cost is only STALENESS until the next
  ingest, plus offers' `?page=` refs dying on D4D (cosmetic: the in-app
  viewer is primary, external links are best-effort "Verify"). Never assume
  "same URL ⇒ same flyer".
- **Othaim flyer offers never open in-app** (brochure is the official PDF,
  offers come from D4D — no edition link possible); they open the external
  flyer page. iOS Safari renders embedded PDFs first-page-only ("Open PDF ↗"
  fallback exists).
- **Price-history identity is name+size derived** (no stable upstream id
  exists). OCR-name drift SPLITS a product's series — harmless, the query-
  driven read merges per variant. The failure mode that must stay impossible
  is MIXING two products' histories: never loosen the identity gates (≥2
  name tokens, size in the key) to "fix" a short series.
- **Panda product watches** created before the variety-id fix (2026-07-03)
  won't re-find their product; re-create them. (Ordinary catalog-id rotation
  no longer needs this: since 2026-07-28 a product watch re-anchors on its
  stable identity and rewrites the cached id itself.)
- A first request to a **freshly created** workers.dev subdomain can return
  `error code: 1042` for a few seconds — retry, don't debug.
- **/browse is cached twice**: 1 h at the edge and 2 minutes in the browser
  (`max-age=120, s-maxage=3600`). The edge entry is stored under the
  summary's shape and a DATA GENERATION (`cache/browse-generation.txt` in
  the object store); every write path that changes Browse calls
  `markBrowseChanged(ctx)`, which replaces the generation, so the next
  request anywhere rebuilds. Never go back to deleting a cache entry: the
  app asks `/browse?v=…`, a different key from `/browse`, and a Cache API
  delete reaches one location only (that was the stale hour, HISTORY §72).
  A new write path that changes what Browse shows must call
  `markBrowseChanged`. Changing the summary's shape = raise
  `BROWSE_SUMMARY_SHAPE`.
- **D1 refuses more than 100 bound parameters**, with the same instant 500.
  The More listing bound every mapped category of every source (175). Lists
  that are our own constants are written into the statement as quoted
  literals (`inList` in `storage/browseStore.js`); only request values are
  bound. `storage/browseFrozenMark.test.mjs` holds binds to 40.
- **A fresh aisle from a name word is challenged**
  (`knowledge/classification.js` `freshGuessChallenge`, only when the
  retailer gave no category): an explicit product phrase for an aisle
  outside fresh and frozen wins; a brand whose archive consensus is another
  department wins; a flavour-capable word beside a brand is refused to
  review (More). Kept: no brand, a brand whose consensus is fresh, anything
  `freshOrFrozen.js` can place, a meat name that says fresh, names a butcher's
  cut (bone-in, breast, minced, fillet) or is nothing but the brand and the
  meat; smoked meat goes to the deli. A lost guess carries
  `challenge: 'fresh_name_word'`. To teach it a product, add the phrase to
  `knowledge/classificationTerms.js`; the hourly re-filing brings it to the
  current offers. `POST /enrich/refile-fresh` (ingest secret) is that job on
  demand: it lists what would move, and writes only with `?apply=1`. Refused on
  purpose, and so in More: "chicken in gravy", kebabs beside a brand, chicken
  rings beside one that is not a frozen house. "Luncheon" with no retailer
  category is filed as the can.
- **One offer in six comes without a retailer category** (since July; three in
  four on 21-31 October 2026). A single word of its name then files it, and one
  word misleads: "Chicken Burger" is beef to the dictionary, okra by the kilo
  frozen, a "Tomato Tray Pack" kitchenware. `NAMED_OUTRIGHT`
  (`knowledge/classification.js`) holds phrases read before the words. To add
  one, count in `offer_archive` how the stores that do name a category file it,
  write that number beside it, and add the real card to
  `browse/freshOrFrozen.test.mjs`.
- **A store's "fresh" says nothing about chicken before December 2026.** Until
  the 1st the source filed practically all chicken as fresh, so old filings
  cannot prove a chicken rule. Pictures and badges can.
- **`offers.search_text` ends with the store category's own words** ("… frozen
  chicken poultry"), so searching it for "frozen" finds everything filed there.
  `printedText()` (`browse/freshOrFrozen.js`) cuts them off.
- **Per-store /prices/backfill calls can transiently fail** with an HTML
  error page when hammered back-to-back (seen 2026-07-16: 7 of 18 stores);
  idempotent — re-run the failed stores with a few seconds' pacing.
- **`browseOffers()` in `brochure.js` whitelists its query params.** A param
  missing from that list is SILENTLY dropped — that's how Browse V1 shipped
  brand pages that showed the global listing (`brand` wasn't whitelisted).
  Adding a `/browse/offers` param = add it to that list, same commit.
- **The frozen-marker test exists twice by design** (JS regex in
  `browse/mapping.js` + `FROZEN_MARK_SQL` in `storage/browseStore.js`); they
  MUST classify identically or cards/counts/filters drift. Change both or
  neither. It speaks only for offers that are not read yet.
- **D1 refuses a SQL statement over 100,000 bytes**, and the Worker then
  answers 500 (`error code: 1101`) in under half a second. Browse builds
  its SQL from generated pieces (the canonical name, the saved
  classification, the frozen mark), so a piece repeated per term or per
  group grows fast: the frozen mark once wrote the name pair out per term,
  and Fresh/Frozen listings reached 163 KB (HISTORY §71). The name pair is
  written ONCE (`mark_names`); `storage/browseFrozenMark.test.mjs` holds
  every Browse statement under 50 KB. Local SQLite has no such limit, so
  only that test catches it before production.
- **D1 runs one query at a time.** Browse requests sent together each wait
  for the slowest one, so time a query alone (`curl -w`, a fresh `?v=` for a
  cold `/browse`).

## 11. Open TODOs (priority order)

- **Flyer price archive, 2026-11-17 (HISTORY §73): LIVE.** Engine `ea41f57`
  = Worker `337a14c5` (rollback `db7ac285`). `offer_archive` holds 267,318
  flyer prices (2026-06-20 → 11-11, 19 stores); `GET /prices/archive?q=`
  finds تندرينا تونا 185 = 23 prices, 6 stores. Every expired offer is now
  copied there in the same batch that deletes it. 260 old brochures lost
  their pages (2,847 images, 2.03 → 1.55 GB); 207 keep them because some
  product has no saved price — mostly products the price fallback rejected
  whose `price_pending` row has since been pruned (the engine only excuses
  rows it can still see), so the page is the only record. 20 more have no
  hotspot products. Open:
  - `/prices/archive/import`'s `inserted` and the offers prune's `archived`
    count FTS index writes too (~9.5× the real rows) — reporting only.
  - FIXED 2026-11-18: `GET /asset/<key>` served any bucket key, incl.
    `backups/d1/`; now only `brochures/<store>/<region>/<edition>/` meta.json,
    original.pdf and page images (engine `30ec2d8` = Worker `d5d6750f`,
    rollback `337a14c5`).
  - 4 of 15 `imageClassificationReviews.js` evidence links point at pages
    pruned 2026-11-17 (404); the aisle decisions are unaffected.
  Rows + scripts: `Desktop/claude/backups/price-archive-2026-11-17/`;
  cold copy R2 `price-archive/2026-11-17/`.

- **Mini marts, 2026-11-04 (HISTORY §69):** live; t.sshoco's story read 5/5
  priced posters right and skipped 2 unpriced photos. Open items:
  - **Reading v4 (Mistral, now the fallback; engine `f07d02f` = Worker `c519921c`, 2026-11-05):** the
    reading prompt has no list of example prices (its "20.70" was copied
    onto a tea poster), the check is BLIND (`PRICES_PROMPT` lists the prices
    it sees and is never told the reader's number), a weight is never a
    price, and name matching skips the shop's own name and slogan. Bench,
    55 snaps / 47 printed prices, two runs: 43/1/0/3 and 43/2/1/2
    right/count/false/missed (was 42/1/3/4). Left: "1 ريال" on a busy photo
    is still missed or read 1.5 (Takis, Cheetos), the rotated LOYD caption
    "3 كرتون ب 10" reads as 10 cartons, and "الحبه ب 5" under 5 products
    reads as 5 items. Live rows were repaired by hand the same night
    (HISTORY §69 addendum 3); the Cheetos poster is still missing. Bench:
    `brochure-engine/benchmarks/minimart-reading-2026-11-05/` (pictures not
    committed; it passes no shop names, so names score a little harder
    than production). Don't rewrite
    the count/size rules: v2 and v3 did, and pack counts got worse.
  - **Names: printed words only (engine `9ea6ef5` = Worker `9634fd6c`,
    2026-11-05, HISTORY §69 addendum 4).** Owner: "if the system is not
    sure it must not guess". Each picture's text is copied twice
    (`TEXT_PROMPT`); a name shows only its words that BOTH copies have, and
    under half printed = a guess: `shown_name = ''`, `GET /minimarts` sends
    `name: null`, and the card says عرض / Offer. A size shows only when its
    numbers are printed (`size_printed`). The guess stays in `name` for
    telling repeats apart. Bench: 40 names shown, 5 hidden (slogan, vague,
    washing cubes for gum, a rotated tea caption, a misspelt paste), and
    prices 43/2/0/2. Live: 49 offers backfilled, 6 hidden; 4 checked by eye
    (strips, LOYD, Hunter's, Pillsbury) and Cadbury fixed by hand. Left: a
    shown name can be a fragment ("الطماطم" for tomato paste) and keeps the
    reader's spelling ("ماجون" for معجون); a caption the model can't copy
    (rotated, tiny) leaves "عرض".
  - **The PC reader: Claude Haiku 5.5 reads, Mistral is the fallback
    (engine `9dd4069` … `01ebae3` = Worker `de89c7c2`, 2026-11-05, HISTORY
    §69 addendum 6).** Owner: "Build PC reader". `brochure-engine/pc-reader/`
    runs on the owner's PC every 15 min (Task Scheduler
    `\SuperSearch\MiniMartsReader`, no window, logged-on user only; log
    `pc-reader/logs/reader.log`, only rounds that read). Agent SDK on the
    owner's Claude login, no API key. Asking for work is the heartbeat:
    while it asked in the last 25 min, the */2 tick PREPARES new snaps
    (pictures in R2, videos cut into frames, repeats by hash) and leaves
    them to the reader; it claims ≤112 pictures, reads 28 a call at 1092 px,
    twice (second copy reversed), and posts both copies; the engine keeps
    an offer only when both copies list it one to one and print its price
    (`offersFromCopies`). Mistral reads whenever the reader is off, and
    takes a prepared snap left claimed >20 min or waiting >1 h; a late
    reader post gets `conflict`. Bench with the engine's own rules:
    47/0/0/0, 47/47 names, $0.000625 a picture at list price (plan usage,
    not billed). A price written as a word counts: "بريال" (drawn out
    "بريااال") is 1, never "ريالين" (`01ebae3`). In a video, a product the
    two copies named differently (caption / package) is one offer
    (`d0c356d`). Routes `/minimarts/reader/{queue,readings,reread,status}`
    need X-Ingest-Secret. Reinstall: `npm install` then `install-task.ps1`
    in `pc-reader/`. Left: when the PC is off for long, Mistral reads
    everything (as before).
  - **The one-time re-read (owner: "for one time only re read the mini
    mart offers using haiku").** `POST /minimarts/reader/reread {"all":true}`
    queued the 189 read snaps for the reader only; offers are corrected in
    place (same id, first-seen date, postings) and unmatched old offers
    retired; a snap with nothing to read again keeps its reading. DONE
    2026-11-05: 150 → 155 live offers; 127 corrected, 16 retired (wrong
    prices and Mistral's duplicate cards), 21 added (right prices, missed
    deals, four "بريال" 1-riyal deals); hidden names 14 → 1, same-price
    twins 5 → 0. Don't re-run it routinely: it re-cuts every video's
    frames (the 5,000-a-month cap).
  - **Video frames are PACED to last the month (engine `51970e2` = Worker
    `dfed53cc`, 2026-11-05, owner's pick over paying).** Cloudflare gives
    5,000 free frame cuts a calendar month (shared with Image
    Transformations, which nothing else here uses; past it new cuts fail,
    and Images Paid is $0.50 per 1,000). A video gets what is left shared
    over the videos expected before the month ends (last week's videos a
    day × days left), 3 to 15 frames (`pacedFrames`). Measured: 33 of 35
    live video prices showed in every frame (least 5 of 9). On 2026-11-05
    albarakaoffers posted 48 videos (356 frames; the re-read used ~430
    more): unpaced the cap would hit ~Nov 17; paced it is 3 frames a video,
    ~4,355 for the month. Our counter counts every cut; Cloudflare counts
    a frame of the same video once a month.
  - **After the first week: two Claude accounts, a 2 h wait before
    Mistral, and five smaller fixes (engine `496d312` = Worker `997635f4`,
    2026-11-12, HISTORY §69 addendum 9; `migrate-2026-11-11-minimart-limits.sql`
    applied).** Owner: "i have two claude accounts i want it to use the back
    up account if the waiting period for both accounts + 2 hours it could
    use mistral instead".
    - The reader's accounts (rules in `src/readerLimits.js`): the main one
      is the PC's Claude login; the backup is a second Claude Code sign-in
      in `%USERPROFILE%\.claude-backup` (`CLAUDE_CONFIG_DIR`), signed in
      once by the owner with `pc-reader/login-backup.cmd`. Until that is
      done the reader has the main account only. An account that answers
      "You've hit your … limit · resets 4:10am (Asia/Riyadh)" is not asked
      again before that time; the other one reads meanwhile. What each
      waits for is in `pc-reader/logs/accounts.json`.
    - Every account at its limit: the reader asks no model and posts
      `POST /minimarts/reader/limit {until}` on each run (that is also its
      heartbeat). Reset at most 2 h away (`READER_HOLD_MAX_MS`): the
      prepared snaps WAIT for the reader, until the reset and 30 min after
      it. Further away: Mistral reads at once. The PC going quiet (no run
      for 25 min) still hands everything to Mistral.
    - A shop with no story snap for 3 days is checked every 6 h, not 2.
    - A shop whose videos rarely carry a price (under a quarter of 20 or
      more in a week) gets 3 frames a video.
    - Every story check is kept 90 days (`minimart_checks`);
      `GET /minimarts/reader/status` lists the checks that were not "ok" in
      the last 7 days (`checkProblems`) and the reader's limit.
    - A picture leaves R2 7 days after the last offer showing it expired
      (`image_key` becomes NULL; the offer stays as the repeat history). A
      deal posted again takes the new posting's picture.
    - Not built, on purpose: skipping re-uploaded photos by how they look.
      The same poster with a new price looks almost the same, so it could
      keep a stale price.
    - ⚠️ The engine was deployed from a fresh clone of pushed main, because
      the working checkout held another session's uncommitted ops edits
      (`src/index.js`, `src/ops/*`, `src/registry/lifecycle*`, `dev.mjs`).
      They are still uncommitted there and are NOT in production.
  - **Spotlight is not read:** `sweet-st` posts mostly Spotlight videos,
    which are not its story.
  - **Q, a `presenter` shop, and product crops (engine `da52e01` = Worker
    `1164af74`, 2026-11-14, HISTORY §69 addendum 10;
    `migrate-2026-11-14-minimart-presenter.sql` applied).** Owner: "since
    there is a person grabbing the products .. find a solution for it
    either you eliminate him from the photo or find another way".
    - Routes (ingest secret): `GET /minimarts/reader/crops?limit=` (presenter
      offers whose picture has no crop: `crop_of != image_key`), `POST
      /minimarts/reader/crops {crops: [{offerId, imageKey, image|null}]}`
      (a JPEG, kept only while `imageKey` is still the offer's picture; null =
      none stood, the card shows no picture). Ops action
      `reader:minimarts-crops`.
    - The reader crops only while it runs: with the PC off, Q's new cards
      have no picture until it is back.
    - Live 2026-11-14 19:42 UTC: 19 offers, 19 of 19 cropped (7 Haiku
      calls, 97 s), no face in any (eye-checked).
    - Open: **frames miss a video's end.** `frameTimes` cuts at 0.5, 1.5 …
      so a 5.9 s video's last frame is 4.5 s; Q reveals its price at the
      end, and corn shows 4 (the red "other shops" price) instead of 1.80.
      A fix (presenter shops: a last frame near the end) needs a deploy.
      Q's tiny decimals: goat 499 (499.80), Nutella 19 (19.80).
  - **Offer groups (engine `dd0837d` = Worker `ff28d996`, 2026-11-15, HISTORY
    §69 addendum 11; `migrate-2026-11-15-minimart-categories.sql`
    applied).** Owner: "under each mini market add for main categories
    frozen food .. food ( all food except frozen and snacks ) drinks , and
    snacks". A shop's page has All · مجمدات · مواد غذائية · مشروبات · سناكات
    (+ أخرى when it has non-food). `minimart_offers.category`, set once by
    the PC reader (Haiku, picture + name, 15 a call). Routes (ingest
    secret): `GET /minimarts/reader/categories?limit=` (live offers with
    `category IS NULL`, the prompt included), `POST
    /minimarts/reader/categories {categories: [{offerId, category, name}]}`
    (`name` = the queue's; a changed name is a conflict). Ops action
    `reader:minimarts-categories`. With the PC off, new offers are under All
    only until it is back.

- **Value Watch, 2026-11-03 (HISTORY §65; retired 2026-12-07 by Price Alert
  v5, its open items below are closed by v5's questions):** shipped and indexed. All 6
  production watches are `indexed_value`. Each has a listing index (275–447
  listings seen per watch) and four alerts fired on real deals: milk 49.95
  for 12, Tendrina 80 g 3.66, skimmed milk 49.99 for 12, Nova 14.99 for 40.
  Open items:
  - **Owner's pick.** Some true listings wait as "Not decided yet": the
    Ninja/Tamimi soft 185 g twins, and Ninja's "نادك حليب خالي الدسم 1 لتر".
    The owner confirms them in one tap.
  - **Flyers are not in the labelled benchmark.** Re-check the live index
    after any rule or prompt change, since flyer offers (Vision names) are
    judged by the same path. The one flyer false match found so far, an
    assortment, led to the assortment rule.
  - **"N to confirm" — FIXED 2026-11-03 (HISTORY §68).** The badge counts
    only the owner's questions (`counts.unsure`: the checker's unsure, an
    assortment). Listings not judged yet (`counts.waiting`, `verdict_by` null)
    and still returned by the search read "N waiting to be checked" in the
    details (a listing gone from the results is judged only if it comes
    back, so it is not counted). A pass that leaves
    them comes back in 5 minutes (at most 8 in a row, never while the checker
    fails) instead of a week.
  - **The assortment rule holds cross-category listings.** On 2026-11-03 a
    Ugreen "Uno" power bank, whose English title has a letter/letter slash, sat
    as unsure for the Uno kitchen-towel watch. The judge never got to reject
    it. Candidate fix: let a judge "no" reject an assortment hold, and re-run
    `conflicts.mjs` first.

- **Package arithmetic, 2026-10-18 (HISTORY §64):** six crop-verified Arabic
  ml multipacks now use their full count for unit prices. Summary/sheet prefer
  the explicit stored size and withhold ambiguous single-size labels. Shelf
  prices and query admission are preserved. 93 engine / 17 frontend test files,
  shared vectors and real Chrome pass. Evidence and limits:
  `benchmarks/comparison-2026-10-18/REPORT.md`.

- **Flyer deduplication, 2026-10-18 (HISTORY §63):** seven visually verified
  equal-price variant pairs now keep both products; two verified copy pairs
  still collapse. Brand/explicit pack-size conflicts and replaced words veto
  the old overlap heuristic. No prior visible ID is lost in 71 captured-query
  replays. Conservative matching may retain extra OCR duplicates. Frontend only;
  16 test files and an actual Chrome grid/cache check pass. Evidence:
  `benchmarks/dedupe-2026-10-18/REPORT.md`.

- **Search follow-up, 2026-10-18 (HISTORY §62):** observed brands now fill a
  missing existing client brand field through exact lexicon resolution only.
  Four visually confirmed reference failures recover: final exact target hits
  improve 53/60→57/60; all previous final offer IDs survive across 60 queries.
  Names/prices/sizes match in 2,331 common comparisons. The fifth failure was
  an unverified سويز/Swiszone reference. No architecture/schema/model change.
  Evidence: engine `benchmarks/search-followup-2026-10-18/REPORT.md`.

- **Search quality release, 2026-10-18:** tested against a frozen catalogue of
  12,972 current browseable offers, with 48 Arabic/English queries. Strawberry
  fruit in the first ten price-sorted flyer results improved 7→10 (including
  frozen fruit); exact target offers surviving frontend admission/deduplication
  improved 32/60→53/60 available probes, preserving all previous successes.
  Matching uses existing brand/category/size evidence consistently across
  admission, grid and comparison. No display name, price or quantity is invented;
  the price-first genuine/related contract stays intact. Engine report and
  reproducible snapshot: `benchmarks/search-quality-2026-10-18/REPORT.md`.
  These are diagnostic/development checks, not global precision estimates.

- **Published release, 2026-10-18:** engine `8fe94ac` and frontend `54b7abd`
  are on main; both CI runs and GitHub Pages deployment passed. Live Worker
  routes returned HTTP 200, and the published frontend modules matched source. Both matcher copies
  include the tested wording/type fixes. Flyer comparisons and product sheets
  respect an engine-withheld unit price. Shared vectors pass 7,207 cases with
  the same 46 known divergences. Future releases follow section 9;
  detailed measurements are in the engine's
  `benchmarks/resource-release-2026-10-18/REPORT.md`. Original diagnostic unit
  errors fell 7→2; a separate 32-image holdout preserved all 18 scored correct
  values and improved authored-query retrieval 35/64→51/64 in real SQLite
  store replay. These are sample results, not population accuracy estimates.

**Closed since July** (each checked against production on 2026-10-08; the
runbooks are in git history and HISTORY):

| Old TODO | Status |
|---|---|
| -3, product-anchored Price Watch | The migration ran. All 7 watches are profile-owned, and none is `pending-migration`. |
| -2, frozen extraction baseline | Superseded by the single-model switch to `ministral-14b-2512` (HISTORY §54). Every read since 2026-10-01 used that model. |
| -2b, built Arabic name as display | Armed 2026-07-30, then replaced the same day by the USER VERDICT: serve the model's own Arabic, cleaned subtractively, with the brand appended (`lexicon/observedArabic.js`, commit `41f4387`). `built_arabic` is still persisted for diagnostics, but nothing serves it. |
| -1, legacy watch adoption | Done: 0 unowned watches. |
| 0 / 0b, Vision+Registry deploy and V1.1 brand re-stamp | Done. |
| 3, phone push | `NTFY_TOPIC` is set (§9). |
| 5, stale README/CHANGELOG | Refreshed 2026-10-08. |

**Decided by the user on 2026-10-09** (the performance brief, HISTORY §59):

- **D1 → ALLOW Arabic-only.** `business-acceptance-v5`: the mandatory
  condition is `product_name` = an English name OR a validated `name_ar`.
  No English name is generated (still "refuse rather than guess"); the card
  shows the model's Arabic, search matches it through `match_text`, and the
  frontend already falls back to `nameAr` on every path. The backlog was
  published from stored R2 reads at zero model cost (`verification/rejudge`).
- **D2 → PRESERVE Danube's price recognition.** The observed prices are
  accurate; no restrictive rule without demonstrated errors. G4 (multi-tag
  abstain) stays unbuilt.
- **ntfy push → OFF** (`NTFY_PUSH`, §9); every internal record stays.

**Decisions waiting for the user.** Each was measured, not guessed, and
none is built:

- **D3. Mkhazin is on probation, 1 of 4 weeks** (user, 2026-10-09: keep
  evaluating, allow more time). Mkhazin replaced Grand
  Hyper in the store list. Grand Hyper has had no current D4D flyer since
  2026-08-25. The admission rule is 4 consecutive weekly flyers on D4D.
  Mkhazin has published exactly one (W39, valid 2026-09-27 → 10-02), and
  nothing by 2026-10-08. Keep it on probation, or drop it; either way the
  evidence goes in `docs/FEASIBILITY-VALIDATION.md` (§3, flyer-only
  stores), the authority for retailer decisions.
- **D4. Two pinned matcher divergences.** Each must be settled as ONE
  change in both mirrors:
  1. The engine folds Arabic-Indic digits (٣٢٠ → 320); the frontend does
     not (`normalizeText` / `canonicalMatchText`).
  2. The frontend drops single-letter tokens ("SHINE X", "S/S"); the
     engine keeps them (`queryTokens` / `matchStage`).

  Both change which products match a search. After the fix, regenerate the
  vectors (§9).
- **D5. G8 removal pass, planned for month 2.** Remove one subsystem per
  commit, with tests green after each:
  - the retired Recovery code (~2.5k lines);
  - the OCR escalation path (`OCR_FALLBACK_ENABLED=false`);
  - the legacy model pools;
  - the unused `price_points` table;
  - the `/prices` V1 fallback (grep `TODO: remove V1 fallback`);
  - the superseded design docs.

  Separately, the user can archive ~3.5 GB of loose data from the desktop
  (two identical 675 MB D1 dumps, a forensic audit, the OCR proof of
  concept, the PaddleOCR-VL models). The weekly R2 export now covers what
  the dumps were for.

0c. **Brand Lexicon vocabulary** (HISTORY §45; the machinery is done and
   tested — this is data work). Measured coverage of the 98-brand list:
   **20% of unique brand strings / 17% by volume** on the 1000-crop
   2026-07-21 production sample, **24% of unique** on the frozen-baseline
   50-crop sample. The misses are real brands simply absent from `BRANDS`:
   Najjar, Siniora, Nikai, Clikon, Hershey's, Olay, Listerine, Whiskas,
   Saudia, Ferrero, Fujifilm, Zoflora, Rasasi, Babyjoy, Finish, Nongshim, …
   Re-measure before and after with `brandIdFor` over
   `validation/ocr-first-production-validation-1000-2026-07-21/
   observations.json`. ⚠️ Adding a brand edits `browse/brands.js` `BRANDS`,
   which ALSO feeds Browse's `detectBrand()` — apply its precision guards
   (`depts`, VETO_PREV/VETO_NEXT, `noStrip`) per entry; a name that is an
   ordinary word but safe in a brand-typed field goes in `LEXICON_ONLY_BRANDS`
   instead. Do not bulk-import a brand list without that pass. Deferred by
   design: sub-brand hierarchy (`Fine Baby` → Fine, `Nescafe Gold` → Nescafe)
   needs a parent/child model, not a silent alias.

1. **Journey Coherence V2** (HISTORY §34 follow-ups, in this order): (a)
   harvest ONLINE price observations into price history from the daily watch
   sweep — the sweep already fetches all 7 stores, so it closes "a Search
   lowest never becomes the historical lowest" at zero extra subrequests;
   (b) carry the Summary's anchor identity (covered tokens + variant) into a
   watch at creation so the monitor re-finds THE product the user saw;
   (c) surface `OFFERS_FETCH_LIMIT` truncation in the Summary ("comparison
   covers N of M offers") so a store can never silently vanish.
2. **Browse Phase 4** (BROWSE-DESIGN.md §11; none is urgent): reintroduce
   **Exceptional Deals** once the history substrate is deep enough to score
   it honestly (deals.js is kept pure+tested for exactly this), brand mining
   (observed tier), shelf (family) refinements, finer product families
   inside brands, For-you / In-season rails, collections, cart intelligence,
   per-deal "why exceptional" explainer sheet.
4. **Amazon durability:** configure PA-API secrets, or keep accepting
   best-effort.
6. **`deriveNames` quality** (engine): some OCR-derived offer names are still
   rough; improving the deriver self-heals on the next weekly upsert AND
   converges price-history identities (better names = fewer series splits).
7. **Best-effort store monitoring:** notice when Amazon/Noon silently stop
   returning results (both are fragile to upstream markup changes).
8. **Browse brand rails** still group by the ingest-stamped `brand_slug`
   (OCR-derived). Re-stamp from the Vision `brand` field (open since the
   2026-07-19 Vision+Registry deploy).
9. **Unmerged remote branches.** Review each one, then delete it or merge
   what is still wanted. Nothing was deleted on 2026-10-08.
   - Frontend:
     - `claude/hotspot-count-instrumentation-kgph3s` (07-10)
     - `claude/nice-mendel-wjqck0` (09-24)
     - `claude/trusting-franklin-1zv7u1` (09-24)
     - `feature/i18n-phase1` (07-14)
     - `docs/feasibility-roadmap` (07-14). Its `docs/` folder and its two
       HISTORY sections are now on main.
   - Engine:
     - `claude/brochure-update-schedule-s5pmcs` (07-08)
     - `claude/hotspot-count-instrumentation-kgph3s` (07-10)
     - `claude/hotspot-diagnosis-2026-09` (09-24)
     - `claude/unpriced-flyer-items` (09-24)

## 12. Expansion governance

Retailer decisions (build, defer, skip, or replace a flyer store) must cite
[docs/FEASIBILITY-VALIDATION.md](docs/FEASIBILITY-VALIDATION.md). Its
verdicts are measured from Worker egress, not assumed. Update a row in
place and add a line to its §8 revision log; never fork a new report.

[docs/EXPANSION-ROADMAP.md](docs/EXPANSION-ROADMAP.md) is the July
12-month strategy. Where the two disagree, the validation file wins.

---

_Full milestone history (designs, decisions, verification records, §10–§25 of
the old handoff): [HISTORY.md](HISTORY.md)._
