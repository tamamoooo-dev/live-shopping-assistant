# Finish the quicker flyers (for a cloud session)

> **Done, do not do this list again.** The quicker flyers are live since 24 December 2026: commit
> `ab4b0fd`, build `4cc48aa5d7`, restore point `restore-11-flyers` (the version before it is
> `restore/2026-12-23-10-opening`); `HISTORY.md` §79 tells the story.
> Asked how long flyers feel on the iPhone, the owner answered on 25 December: "Flyers feel quick".
> Still open: a real PDF flyer (none on 24 and 25 December, all 99 were pictures); the tag
> `restore/2026-12-24-11-flyers`, to be made on the owner's PC; the server update, which waits for
> the owner's "deploy".
> `shifts` is 0 on every page but two, both the same before this work: 0.008 on a store page (6
> points), 0.033 on a search (the row of sizes appears with the first results).
> A cloud session needs the environment `live-shopping-assistant`; `Default` blocks the app's servers.

This branch, `flyers-fast`, holds unfinished work on the shopping app (Super Search). Finish it,
test it, publish it. The `cloud/` folder is only for you: **it never goes to `main`.**

The owner's words: "i want the app to be better ... make a restore point at every milestone ...
never stop until you reach a very good result", and "I used the iPhone almost all the time so the
pc version is not important.. I tried it now in iPhone and found it slow".

Read the top part of `HANDOFF.md` too (the rules of the app). The story so far is `HISTORY.md`
§77 to §79; ten milestones are live.

## Start

```bash
git fetch --unshallow origin 2>/dev/null; git fetch origin '+refs/heads/*:refs/remotes/origin/*'
git merge --ff-only origin/flyers-fast    # when the session did not start on it
git log --oneline -3                      # this kit, e4f0efb (the work), 9964116 = live
bash cloud/setup.sh                       # packer, checker, Playwright, WebKit; tells what is blocked
```

If hosts are blocked, ask the owner to open the environment's settings, **Network access**, and
choose **Full**, or **Limited** plus these domains: `*.tamamoooo.workers.dev`,
`tamamoooo-dev.github.io`, `cdn.d4donline.com`, `cdn.playwright.dev`. Meanwhile write the tests
(below); they need no network.

## The problem and the work so far

A flyer has 40 to 100 pages of about 180 KB. The strip of small pages and the overview grid showed
the full-size pages with `loading=lazy`, and Safari fetched all of them when a flyer opened: 58
pages, 12.2 MB; 99 pages, 17.8 MB. The page itself and the products to tap waited for that.

Commit `e4f0efb` changes three files:

- `src/flyerShelf.js`: small pages are made on the phone and kept on a shelf of their own
  (`lsa-pages-v1`, 400), so they never push the covers out (`lsa-covers-v1`, 240). `smallPage(b,
  n, { heldOnly: true })` gives only a copy that is on the phone already and fetches nothing.
- `src/viewer/nav.js`: `smallPictures()` draws only what is in sight in the strip and the grid.
  Copies on the phone come at once. The others: at most 3 at a time, after the first page is there
  (`begin()`), and not until 800 ms after a page turn (`pageTurned()`).
- `src/viewer/index.js`: `standInFor()` shows the held small copy, the cover that was tapped, where
  the page will be, until the page is there (`pageThere()`). `nav.begin()` runs once the page and
  the one beside it are ready, or after 3 s.

Measured in Safari's engine on one busy PC, live against new (second opening): page readable 7.4 s
against 0.5 s, products to tap 9.6 s against 0.58 s, 12.2 MB against 0.6 MB (1.2 MB the first time).

**Known good:** all 52 test files pass on `e4f0efb`, no undefined names.
The last change in `nav.js` (held copies drawn at once) came after those measurements. It was run
once in each engine on 2026-12-24, a 99-page flyer opened for the first time: Safari's engine:
readable after 1.1 s, products after 1.5 s, 2.1 MB (live: 17.8 MB), page turns 0.3 to 0.6 s;
Chromium: 9 pages fetched, all small pictures done after 1.6 s, no frame gap over 120 ms. No errors.
**Not checked:** everything in the list below; nobody has looked at the screen since that change.

## What is left

1. **Look at it in the browser** (tools below), English and Arabic, light and dark:
   - the first page, the strip, page turns, swiping before the page is there;
   - the overview grid: pictures appear, a tap jumps to the page, it closes with Back;
   - a flyer opened again starts at the page where it was left;
   - opened from a product card (the flyer is a button in it) it goes to that product's page;
   - closing while pictures are still coming: no errors, nothing fetched afterwards;
   - a flyer that is a PDF, a flyer of one page, the store page's row of small pages.
2. **Write the tests**, in `src/flyerShelf.test.mjs` and `src/viewer/viewer.test.mjs`: inner pages
   have a shelf of their own; `heldOnly` fetches nothing; only what is in sight is drawn; at most
   3 at a time; paused while pages are turned; nothing after `end()`.
3. **All tests**, `node cloud/tools/undef.mjs src sw.js` (0 undefined names) and
   `cloud/tools/shifts.mjs` (0 shifts).
4. **Measure** live against new, in turns, never one after the other as a block.
5. **Notes**: `HANDOFF.md` (the live commit; the flyer files in the module table; the prepared
   engine branch is now `0efaa04`, the file still says `abf1e7f`) and `HISTORY.md` (§79: "Then:
   flyers (tag 11)"; row 11 in the restore table of §77).
6. **Publish** (below).

If something is not better on an iPhone, say so and leave it out.

## How to test

- Write in `src/`, never in `dist/`. **`node scripts/stamp.mjs` before every look and every commit**:
  the browser loads the packed `dist/app.js`.
- All tests: `for f in $(find src -name '*.test.mjs'); do node "$f" >/dev/null 2>&1 || echo "FAILED $f"; done`
- Serve the new and the live version side by side, in the background:

```bash
mkdir -p /tmp/live && git archive 9964116 | tar -x -C /tmp/live
WAIT=60 node cloud/tools/serve.mjs "5193=$PWD" "5194=/tmp/live"
```

- The checks. `<profile>` is an empty folder per version, `<base>` is `http://localhost:5193/`, and
  `<n>` is which cover to open. `DPR=1` keeps them light, `CHROME=1` uses Chrome instead of Safari's
  engine, `FRESH=1` empties the shelf of inner pages first:
  - `flyertrace.mjs <profile> <base> <n>`: what happens, step by step, when a flyer opens
  - `flyer.mjs <profile> <base> <n> [shot] [en|ar]`: times, amount fetched, six page turns
  - `standin.mjs <profile> <base> <n> <shot>`: the cover standing in for the page
  - `card10.mjs <profile> <base> <word> <en|ar> <shot>`: search, product card, Back
  - `backsearch`, `lookcases`, `lookcases2`, `keptlook`, `abopen`, `shifts`: what earlier milestones
    must keep (the first line of each file says how to run it)
  - `livelook.mjs <profile> <rounds>`: the live site, after publishing
- After a restamp the first opening can show the build before (`max-age=600`): open
  `http://localhost:5193/?n=<random>`.
- WebKit without `OffscreenCanvas` shrinks pictures on the page's own thread and freezes it. An
  iPhone (iOS 16.4 and later) has it and does this in a worker. If this WebKit lacks it, judge that
  part with `CHROME=1`.
- **Be gentle with the server:** at most one Browse list every 10 seconds, or its database refuses
  everyone, the owner included.
- `flyertrace`, `flyer`, `undef`, the start and the publishing steps were rehearsed from a fresh copy
  on Windows. Nothing of this has run in the cloud yet: its proxy and WebKit there are untried.

## Publish

The owner wants tested changes to the app published without being asked. Only the app, and only
when everything above holds.

```bash
work=$(git rev-parse HEAD)
git fetch origin '+refs/heads/*:refs/remotes/origin/*' && git switch -c release-11 --no-track origin/main
git checkout "$work" -- src scripts dist index.html styles.css HANDOFF.md HISTORY.md   # not cloud/
node scripts/stamp.mjs && git status --short                                  # nothing unexpected
```

If `origin/main` is no longer `9964116`, merge instead of copying files over it. Run the tests again
on this state, commit, `git push origin HEAD:main`. If this session may not push to `main`, open a
pull request and ask the owner to merge it.

Then wait until `<meta name="build">` on https://tamamoooo-dev.github.io/live-shopping-assistant/
shows the new number, and open a flyer there. The restore point: the cloud can push branches, not
tags, so `git push origin HEAD:refs/heads/restore-11-flyers`; the PC makes the tag later.

## Do not

- touch the server (the `shopping-connector` repository, workers, databases). An update for it is
  prepared on the owner's PC and waits for the owner's clear "deploy";
- change these decisions of the owner: a flyer product opens its product card, never the flyer;
  the product sheet in the viewer, the compact Search card, the store chips and the sources strip
  keep their layout; Biggest Drops is the only rail in Browse; Search's "Lowest price" order and the
  matching rules stay; no unit price on Browse cards; Mini marts lead the Brochures page; a flyer
  price is never guessed;
- add anything that costs money, or put keys, e-mail addresses or account names in this public
  repository.

## Telling the owner

In short, plain words, readable on a phone: what is better now, what was checked, what was not (a
real iPhone never was). Ask them to open one long flyer on their iPhone and say how it feels.
