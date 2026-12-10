// noon.com is read only through the owner's own browser, for the search store
// "noon.com" ('noonweb') and a price alert's Check now ('noon'): without a
// code nothing is called; with one the connector is asked
// for via=browser, the code goes along, and a browser that did not answer is
// a stop with its reason. A plain (Noon Minutes) answer is never taken for it.
import assert from 'node:assert/strict';
import { _setProfileStorage } from './profile.js';
import { setRelayKey, relayNote, RELAY_HEADER, RELAY_STORES } from './browserRelay.js';
import { noonBrowserProvider, noonWebProvider } from './providers/noonBrowser.js';
import { ONLINE_STORES } from './onlineStores.js';
import { t } from './i18n.js';

const memory = new Map();
_setProfileStorage({ getItem: (k) => (memory.has(k) ? memory.get(k) : null), setItem: (k, v) => memory.set(k, String(v)) });

assert.equal(noonBrowserProvider.id, 'noon');
assert.equal(RELAY_STORES.has('noon'), false, 'the live search keeps Noon Minutes; it never offers the browser for Noon');
assert.equal(RELAY_STORES.has('noonweb'), true, 'the search store noon.com offers the browser');
const ids = ONLINE_STORES.map((s) => s.id);
assert.equal(ids.indexOf('noonweb'), ids.indexOf('noon') + 1, 'noon.com sits right after Noon');
assert.equal(ONLINE_STORES.find((s) => s.id === 'noonweb').provider, noonWebProvider);
assert.equal(noonWebProvider.label, 'noon.com');

const calls = [];
let answer = () => ({ status: 403, body: { blocked: true, relay: 'offline' } });
globalThis.fetch = async (url, init) => {
  calls.push({ url: String(url), headers: (init && init.headers) || {} });
  const { status, body } = answer();
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
};
const run = () => noonBrowserProvider.strategies[0].run('نادك حليب');

await assert.rejects(run, (err) => err.blocked === true);
assert.equal(calls.length, 0, 'no code: nothing is called');
assert.equal(relayNote('noon'), t('relay.offer'));

setRelayKey('abcd-efgh-2345');
await assert.rejects(run, (err) => err.blocked === true);
assert.equal(calls.length, 1);
assert.match(calls[0].url, /\/search\?provider=noon&via=browser&q=%D9%86/);
assert.equal(calls[0].headers[RELAY_HEADER], 'ABCDEFGH2345');
assert.equal(relayNote('noon'), t('relay.state.offline'), 'why the browser did not answer');

answer = () => ({ status: 200, body: { via: 'browser', results: [{ id: 'N1', name: 'نادك حليب', price: 53, inStock: true }] } });
assert.equal((await run()).length, 1);
assert.equal(relayNote('noon'), null);

// A connector that does not know via=browser answers with Noon Minutes: refused, not sent as noon.com.
answer = () => ({ status: 200, body: { strategy: 'minutes-search-ssr', results: [{ id: 'Z1', name: 'x', price: 1 }] } });
await assert.rejects(run, (err) => !err.blocked && /did not read noon\.com/.test(err.message));

// The search store notes its own state, apart from Check now's.
const runWeb = () => noonWebProvider.strategies[0].run('باجة مكسرات');
answer = () => ({ status: 403, body: { blocked: true, relay: 'busy' } });
await assert.rejects(runWeb, (err) => err.blocked === true);
assert.match(calls.at(-1).url, /\/search\?provider=noon&via=browser&q=/);
assert.equal(relayNote('noonweb'), t('relay.state.busy'));
assert.equal(relayNote('noon'), null, 'Check now keeps its own last answer');
answer = () => ({ status: 200, body: { via: 'browser', results: [{ id: 'N33004755A', name: 'باجا مكسرات مشكلة ومحمصة', price: 24.95, oldPrice: 52.44 }] } });
assert.equal((await runWeb())[0].price, 24.95);
assert.equal(relayNote('noonweb'), null);

console.log('noonBrowserProvider.test: ok');
