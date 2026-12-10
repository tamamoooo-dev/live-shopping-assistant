// noonBrowser.js — Noon's marketplace (www.noon.com), read only by the owner's
// own browser.
//
// The live search's "Noon" is Noon Minutes (providers/noon.js, read by the
// connector). The marketplace refuses servers, and it sells more: other
// sellers, other prices (the owner found Baja mixed nuts 450 g at 24.95 there,
// 49.60 on Minutes, 2026-12-10). With the owner's code ("use my browser",
// browserRelay.js) the connector hands the search to the owner's Chrome
// (`via=browser`), and the answer comes back as the same normalized objects as
// every store, plus inStock. Without a code nothing is called.
//
// Two providers share one reader:
//   - noonWebProvider ('noonweb'): the search store "noon.com", next to Noon.
//     Its own id keeps its chip, filter and remembered choice apart from Noon
//     Minutes'.
//   - noonBrowserProvider ('noon'): a price alert's Check now
//     (priceAlertBrowser.js); the engine calls the store 'noon'.

import { RELAY_HEADER, noteRelayState, relayKey } from '../browserRelay.js';

const CONNECTOR_BASE = 'https://shopping-connector.tamamoooo.workers.dev';

function blockedError(message) {
  const err = new Error(message || 'noon.com is read only by your browser.');
  err.blocked = true;
  return err;
}

// `stateKey`: where the browser's last answer is noted (browserRelay.relayNote).
function browserStrategy(stateKey) {
  return {
    name: 'browser',
    async run(query) {
      const key = relayKey();
      if (!key) throw blockedError();
      const url = `${CONNECTOR_BASE}/search?provider=noon&via=browser&q=${encodeURIComponent(query)}`;
      const res = await fetch(url, { headers: { [RELAY_HEADER]: key } });
      const json = await res.json().catch(() => null);
      if (!res.ok) {
        if (res.status === 403 && json && json.blocked) {
          noteRelayState(stateKey, json.relay || 'error');
          throw blockedError(json.error);
        }
        throw new Error((json && json.error) || `Connector HTTP ${res.status}`);
      }
      noteRelayState(stateKey, null);
      if (!json || !Array.isArray(json.results)) throw new Error('Unexpected connector response');
      // A plain Minutes answer means the connector does not know via=browser:
      // never pass it off as a browser reading of noon.com.
      if (json.via !== 'browser') throw new Error('The connector did not read noon.com through your browser.');
      return json.results;
    },
  };
}

export const noonWebProvider = {
  id: 'noonweb',
  label: 'noon.com',
  strategies: [browserStrategy('noonweb')],
};

export const noonBrowserProvider = {
  id: 'noon',
  label: 'noon.com',
  strategies: [browserStrategy('noon')],
};
