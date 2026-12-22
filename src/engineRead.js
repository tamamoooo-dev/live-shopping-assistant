// engineRead.js — how the app reads the Brochure Engine's public lists.
//
//   • A failed read is asked again, four times, with a longer pause each time. (The
//     engine's database may only do so much in ten seconds; two or three lists
//     use that up, and until it is over everything is refused at once — its own
//     words, 2026-12-22.) A failure is never remembered, so the next visit asks
//     again.
//   • The same read asked for twice at once is one request, and at most two run
//     together. The newest question goes first, and a list the shopper has left
//     before its turn came is not asked for at all, nor asked again (`wanted`):
//     what the engine can do goes to what they are looking at.
//   • A good answer is kept on the phone, so the next visit shows it at once
//     while a newer one is fetched behind it; `onFresh` says when the newer one
//     differs. With no connection, the kept answer is what the shopper gets.
//   • What the shopper is likely to open next can be read ahead (engineOnce):
//     without insisting, unless they open it meanwhile.
//
// Only public market data comes through here: never a profile's own data.

import { takeEarly } from './firstScreen.js';

const HOUR = 3600000;
// Kept on the phone (Cache API), the oldest going first. Searches have a place of
// their own, or they would push the lists out.
const LISTS = { name: 'lsa-market-v1', most: 60 };
export const SEARCHES = { name: 'lsa-searches-v1', most: 30 };
const MEMORY_MAX = 80;

const real = {
  fetch: (...args) => fetch(...args),
  shelf: (name) => (typeof caches === 'undefined' ? null : caches.open(name)),
  now: () => Date.now(),
  wait: (ms) => new Promise((done) => setTimeout(done, ms)),
};
let io = real;
// Test hook: replaces the network, the kept copies and the clock.
export function _setEngineIo(parts) {
  io = parts ? { ...real, ...parts } : real;
  memory.clear();
  inFlight.clear();
}

const memory = new Map(); // url -> { at, data }, the latest answers last
function remember(url, entry) {
  memory.delete(url);
  memory.set(url, entry);
  if (memory.size > MEMORY_MAX) memory.delete(memory.keys().next().value);
}
const inFlight = new Map(); // url -> { job, askers: [{ tries, wanted }] }

const AT_ONCE = 2;
let running = 0;
let lastAnswer = Date.now(); // the start counts as one
// How long the engine has had nothing to do for this app, in ms.
export const engineIdleFor = () => (running ? 0 : io.now() - lastAnswer);
const waiting = [];
async function inTurn(job) {
  if (running >= AT_ONCE) await new Promise((go) => waiting.push(go));
  else running += 1;
  try {
    return await job();
  } finally {
    // The turn is handed over, not given back, so nobody slips in between.
    lastAnswer = io.now();
    const next = waiting.pop();
    if (next) next();
    else running -= 1;
  }
}

/* --- the copy on the phone -------------------------------------------------- */

const placeOf = (onPhone) => (onPhone === true ? LISTS : onPhone);

async function held(url, onPhone = true) {
  try {
    const early = await takeEarly(url);
    if (early) return early;
    const shelf = await io.shelf(placeOf(onPhone).name);
    const kept = shelf && (await shelf.match(url));
    if (!kept) return null;
    return { at: Number(kept.headers.get('x-kept-at')) || 0, data: await kept.json() };
  } catch {
    return null; // private mode, or a copy that no longer reads
  }
}

async function keep(url, data, onPhone) {
  try {
    const { name, most } = placeOf(onPhone);
    const shelf = await io.shelf(name);
    if (!shelf) return;
    await shelf.put(url, new Response(JSON.stringify(data), {
      headers: { 'Content-Type': 'application/json', 'x-kept-at': String(io.now()) },
    }));
    const keys = await shelf.keys();
    if (keys.length <= most) return;
    // Oldest out. Keys come back in the order they were put.
    for (const key of keys.slice(0, keys.length - most)) await shelf.delete(key);
  } catch {
    /* no room: the app works the same, only without the head start */
  }
}

/* --- the network ------------------------------------------------------------ */

const PAUSES = [600, 1400, 2500, 4000];

const ALWAYS = () => true;

function ask(url, valid, onPhone, { tries = PAUSES.length, wanted = ALWAYS } = {}) {
  let asked = inFlight.get(url);
  if (asked) {
    asked.askers.push({ tries, wanted });
    return asked.job;
  }
  asked = { job: null, askers: [{ tries, wanted }] };
  inFlight.set(url, asked);
  asked.job = insist(url, asked, valid, onPhone);
  return asked.job;
}

async function insist(url, asked, valid, onPhone) {
  // Whether anybody still waits for it, after so many tries.
  const awaited = (tried = 0) => asked.askers.some(({ tries, wanted }) => tried <= tries && wanted());
  try {
    for (let attempt = 0; ; attempt += 1) {
      try {
        const answer = await inTurn(async () => {
          if (!awaited()) return null;
          const res = await io.fetch(url);
          return { res, data: res.ok ? await res.json() : null };
        });
        if (!answer) return null;
        const { res, data } = answer;
        if (res.ok) {
          if (!valid(data)) return null; // not a list: asking again changes nothing
          remember(url, { at: io.now(), data });
          if (onPhone) keep(url, data, onPhone);
          return data;
        }
        if (res.status < 500 && res.status !== 429) return null;
      } catch {
        /* offline or cut off: worth another try */
      }
      if (!awaited(attempt + 1)) return null;
      await io.wait(PAUSES[attempt]);
    }
  } finally {
    // In the same step as the last try: whoever asks from here on starts anew,
    // and nobody is handed a job that has already given up.
    if (inFlight.get(url) === asked) inFlight.delete(url);
  }
}

/* --- reading ---------------------------------------------------------------- */

// Never throws; null when there is no answer at all.
//   valid      whether the JSON is the expected list
//   freshFor   how long an answer is used without asking again
//   heldFor    how old a kept copy may be to be shown while a newer one loads
//   lastResort how old a kept copy may be when the engine cannot be reached
//   same       whether two answers read the same (then onFresh stays silent)
//   onPhone    where a copy is kept between visits (SEARCHES), or false
//   wanted     () => whether the shopper is still where this was asked for
export async function engineRead(url, {
  valid = Boolean, freshFor = HOUR / 6, heldFor = 8 * HOUR, lastResort = 72 * HOUR, same = null, onFresh = null,
  onPhone = true, wanted = ALWAYS,
} = {}) {
  const now = io.now();
  const recent = memory.get(url);
  if (recent && now - recent.at < freshFor) return recent.data;

  const copy = recent || (onPhone ? await held(url, onPhone) : null);
  if (copy && now - copy.at < freshFor) {
    remember(url, copy);
    return copy.data;
  }
  if (copy && now - copy.at < heldFor) {
    ask(url, valid, onPhone, { wanted }).then((data) => {
      if (data && onFresh && !(same && same(copy.data, data))) onFresh(data);
    });
    return copy.data;
  }
  const data = await ask(url, valid, onPhone, { wanted });
  if (data) return data;
  return copy && now - copy.at < lastResort ? copy.data : null;
}

// What is held, without asking for anything. -> null when nothing that young is
// It is at hand from here on: the phone's shelf takes Safari a while to open.
export async function engineHeld(url, youngerThan = 24 * HOUR) {
  const copy = memory.get(url) || await held(url);
  if (!copy || io.now() - copy.at >= youngerThan) return null;
  if (!memory.has(url)) remember(url, copy);
  return copy.data;
}

// Asked once, for nobody yet; whoever opens it meanwhile makes it insist.
export const engineOnce = (url, { valid = Boolean } = {}) => ask(url, valid, true, { tries: 0 });

// The shopper cleared what they searched for: the answers go with it.
export const forgetSearches = () => {
  if (typeof caches !== 'undefined') caches.delete(SEARCHES.name).catch(() => {});
};

// Asked whatever is held: the copy turned out not to know something.
export const engineAnew = (url, { valid = Boolean } = {}) => ask(url, valid, true);
