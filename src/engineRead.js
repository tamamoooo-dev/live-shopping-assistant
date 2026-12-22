// engineRead.js — how the app reads the Brochure Engine's public lists.
//
//   • A failed read is asked again, three times, with a pause. (A cold market summary
//     keeps the database busy for a few seconds, and lists asked for in that
//     moment answer 500 — measured 2026-12-22.) A failure is never remembered,
//     so the next visit asks again.
//   • The same read asked for twice at once is one request, and at most two run
//     together: four at once made the engine refuse three (measured the same
//     day). The newest question goes first, so a tap never waits behind lists
//     the shopper has already left.
//   • A good answer is kept on the phone, so the next visit shows it at once
//     while a newer one is fetched behind it; `onFresh` says when the newer one
//     differs. With no connection, the kept answer is what the shopper gets.
//
// Only public market data comes through here: never a profile's own data.

const HOUR = 3600000;
const SHELF = 'lsa-market-v1'; // Cache API bucket
const SHELF_MAX = 60;
const MEMORY_MAX = 80;

const real = {
  fetch: (...args) => fetch(...args),
  shelf: () => (typeof caches === 'undefined' ? null : caches.open(SHELF)),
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
const inFlight = new Map(); // url -> promise

const AT_ONCE = 2;
let running = 0;
const waiting = [];
async function inTurn(job) {
  if (running >= AT_ONCE) await new Promise((go) => waiting.push(go));
  else running += 1;
  try {
    return await job();
  } finally {
    // The turn is handed over, not given back, so nobody slips in between.
    const next = waiting.pop();
    if (next) next();
    else running -= 1;
  }
}

/* --- the copy on the phone -------------------------------------------------- */

async function held(url) {
  try {
    const shelf = await io.shelf();
    const kept = shelf && (await shelf.match(url));
    if (!kept) return null;
    return { at: Number(kept.headers.get('x-kept-at')) || 0, data: await kept.json() };
  } catch {
    return null; // private mode, or a copy that no longer reads
  }
}

async function keep(url, data) {
  try {
    const shelf = await io.shelf();
    if (!shelf) return;
    await shelf.put(url, new Response(JSON.stringify(data), {
      headers: { 'Content-Type': 'application/json', 'x-kept-at': String(io.now()) },
    }));
    const keys = await shelf.keys();
    if (keys.length <= SHELF_MAX) return;
    // Oldest out. Keys come back in the order they were put.
    for (const key of keys.slice(0, keys.length - SHELF_MAX)) await shelf.delete(key);
  } catch {
    /* no room: the app works the same, only without the head start */
  }
}

/* --- the network ------------------------------------------------------------ */

const PAUSES = [900, 2500, 5000];

function ask(url, valid, onPhone) {
  if (inFlight.has(url)) return inFlight.get(url);
  const job = (async () => {
    for (let attempt = 0; ; attempt += 1) {
      try {
        const { res, data } = await inTurn(async () => {
          const answer = await io.fetch(url);
          return { res: answer, data: answer.ok ? await answer.json() : null };
        });
        if (res.ok) {
          if (valid(data)) {
            remember(url, { at: io.now(), data });
            if (onPhone) keep(url, data);
            return data;
          }
          return null; // answered, but not with a list: asking again changes nothing
        }
        if (res.status < 500 && res.status !== 429) return null;
      } catch {
        /* offline or cut off: worth another try */
      }
      if (attempt >= PAUSES.length) return null;
      await io.wait(PAUSES[attempt]);
    }
  })().finally(() => inFlight.delete(url));
  inFlight.set(url, job);
  return job;
}

/* --- reading ---------------------------------------------------------------- */

// Never throws; null when there is no answer at all.
//   valid      whether the JSON is the expected list
//   freshFor   how long an answer is used without asking again
//   heldFor    how old a kept copy may be to be shown while a newer one loads
//   lastResort how old a kept copy may be when the engine cannot be reached
//   same       whether two answers read the same (then onFresh stays silent)
//   onPhone    false for answers not worth keeping between visits (a search)
export async function engineRead(url, {
  valid = Boolean, freshFor = HOUR / 6, heldFor = 8 * HOUR, lastResort = 72 * HOUR, same = null, onFresh = null,
  onPhone = true,
} = {}) {
  const now = io.now();
  const recent = memory.get(url);
  if (recent && now - recent.at < freshFor) return recent.data;

  const copy = recent || (onPhone ? await held(url) : null);
  if (copy && now - copy.at < freshFor) {
    remember(url, copy);
    return copy.data;
  }
  if (copy && now - copy.at < heldFor) {
    ask(url, valid, onPhone).then((data) => {
      if (data && onFresh && !(same && same(copy.data, data))) onFresh(data);
    });
    return copy.data;
  }
  const data = await ask(url, valid, onPhone);
  if (data) return data;
  return copy && now - copy.at < lastResort ? copy.data : null;
}
