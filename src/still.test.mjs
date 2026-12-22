// still.test.mjs — run: node src/still.test.mjs
import assert from 'node:assert/strict';

let now = 10000;
const timers = [];
globalThis.performance = { now: () => now };
globalThis.setTimeout = (job, ms) => timers.push({ job, at: now + ms });
const pass = (ms) => {
  now += ms;
  for (const timer of timers.splice(0).sort((a, b) => a.at - b.at)) if (timer.at <= now) timer.job(); else timers.push(timer);
};
const { note, isStill, whenStill } = await import('./still.js');

assert.equal(isStill(), true, 'nothing touched yet');
let runs = 0;
whenStill(() => { runs += 1; });
assert.equal(runs, 1, 'at once when nothing moves');
note({ touches: [{}] });
whenStill(() => { runs += 1; });
for (let i = 0; i < 10; i += 1) pass(100);
assert.equal(runs, 1, 'not while a finger is down');
note({ touches: [] });
pass(100);
assert.equal(runs, 1, 'nor right after: the tap itself comes now');
for (let i = 0; i < 4; i += 1) pass(100);
assert.equal(runs, 2);
note({}); // the page scrolls on
assert.equal(isStill(), false);
pass(300);
assert.equal(isStill(), true);
note({ touches: [{}] }); // and the card under the finger was taken away: nobody hears of the end
pass(3900);
assert.equal(isStill(), false);
pass(200);
assert.equal(isStill(), true, 'never for good');

console.log('still tests passed');
