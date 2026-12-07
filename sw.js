// sw.js — price alert notifications on this device (opt-in, priceAlerts.js).
//
// Only two jobs: a push arrives → show the newest unseen alert; a tap → open
// the Alerts tab. No fetch handler, no cache: the app itself loads exactly as
// it does without this worker. The push carries no data (no keys on the
// engine side); the worker asks the engine what is new for this browser's
// profile, given in its own address (?p=<profile>&e=<engine>).

const params = new URL(self.location.href).searchParams;
const PROFILE = params.get('p') || '';
const ENGINE = params.get('e') || '';

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

const TEXT = {
  en: { title: 'Price alert', question: 'Is this your product?', fallback: 'A watched price changed — open Price alerts.' },
  ar: { title: 'تنبيه سعر', question: 'هل هذا منتجك؟', fallback: 'تغيّر سعر تراقبه — افتح تنبيهات الأسعار.' },
};

self.addEventListener('push', (event) => {
  event.waitUntil((async () => {
    let e = null;
    try {
      const url = `${ENGINE}/price-alerts/latest?profile=${encodeURIComponent(PROFILE)}`;
      const res = await fetch(url, { cache: 'no-store' });
      if (res.ok) e = (await res.json()).event;
    } catch { /* show the generic note */ }
    const lang = (self.navigator.language || 'en').startsWith('ar') ? 'ar' : 'en';
    const tx = TEXT[lang];
    const money = (v) => (v == null ? '' : `${Number(v).toFixed(2)}`);
    let body = tx.fallback;
    if (e && e.kind === 'question') body = `${tx.question} ${e.name || ''}`;
    else if (e) body = `${e.name || ''} — ${money(e.value)} ${e.currency || 'SAR'}${e.itemLabel ? ` / ${e.itemLabel}` : ''} @ ${e.store || ''}`;
    await self.registration.showNotification(tx.title, {
      body,
      tag: e ? e.id : 'price-alert',
      icon: './icons/icon-192.png',
      badge: './icons/icon-192.png',
      data: { url: './#/alerts' },
    });
  })());
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const target = new URL(event.notification.data?.url || './#/alerts', self.registration.scope).href;
  event.waitUntil((async () => {
    const wins = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const w of wins) {
      if (w.url.startsWith(self.registration.scope)) { await w.navigate(target).catch(() => null); return w.focus(); }
    }
    return self.clients.openWindow(target);
  })());
});
