// noonBrowser.js — Noon's marketplace (www.noon.com), read only by the owner's
// own browser, for a price alert's Check now (priceAlertBrowser.js).
//
// The live search's Noon is Noon Minutes (providers/noon.js, read by the
// connector). The marketplace refuses servers, and it sells more: other
// sellers, other prices (the owner found a Noon price the engine never saw,
// 2026-12-10). With the owner's code ("use my browser", browserRelay.js) the
// connector hands the search to the owner's Chrome (`via=browser`), and the
// answer comes back as the same normalized objects as every store, plus
// inStock. Without a code this provider does not call anything.

import { RELAY_HEADER, noteRelayState, relayKey } from '../browserRelay.js';

const CONNECTOR_BASE = 'https://shopping-connector.tamamoooo.workers.dev';

function blockedError(message) {
  const err = new Error(message || 'noon.com is read only by your browser.');
  err.blocked = true;
  return err;
}

const browserStrategy = {
  name: 'browser',
  async run(query) {
    const key = relayKey();
    if (!key) throw blockedError();
    const url = `${CONNECTOR_BASE}/search?provider=noon&via=browser&q=${encodeURIComponent(query)}`;
    const res = await fetch(url, { headers: { [RELAY_HEADER]: key } });
    const json = await res.json().catch(() => null);
    if (!res.ok) {
      if (res.status === 403 && json && json.blocked) {
        noteRelayState('noon', json.relay || 'error');
        throw blockedError(json.error);
      }
      throw new Error((json && json.error) || `Connector HTTP ${res.status}`);
    }
    noteRelayState('noon', null);
    if (!json || !Array.isArray(json.results)) throw new Error('Unexpected connector response');
    // A plain Minutes answer means the connector does not know via=browser yet:
    // never send it as a browser reading of noon.com.
    if (json.via !== 'browser') throw new Error('The connector did not read noon.com through your browser.');
    return json.results;
  },
};

export const noonBrowserProvider = {
  id: 'noon',
  label: 'noon.com',
  strategies: [browserStrategy],
};
