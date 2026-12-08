// priceAlerts.js — the Alerts tab (#/alerts) and the one "watch this price"
// dialog every start point opens (search results, flyer cards, the flyer
// viewer, Browse). Engine: Price Alert v5 (/price-alerts, PRICE-ALERT.md).
//
// A watch = "tell me when ONE item of this exact product (brand, variant,
// item size) costs at most my target, in any pack, at any store or flyer".
// The engine compares every listing per item, alerts once per deal, ends the
// alert when the deal is gone, and asks the owner ("Is this your product?")
// when it cannot be sure. Answers are final and kept.
//
// Phone first. Arabic and English: the tab and the dialog run right to left
// in Arabic; product names are isolated with <bdi>; dates are Riyadh time.
// All engine calls live in brochure.js (project rule 2).

import {
  priceAlerts, previewPriceAlert, createPriceAlert, updatePriceAlert, deletePriceAlert, priceAlertListings,
  answerPriceAlert, markPriceAlertsSeen, hidePriceAlert, checkPriceAlert, priceAlertPushKey,
  subscribePriceAlerts, unsubscribePriceAlerts, priceAlertLinkCode, joinPriceAlertLink, storeLabel,
  PRICE_ALERTS_ENGINE,
} from './brochure.js';
import { t, getLang } from './i18n.js';
import { addToCart } from './cart.js';
import { adoptProfileId, getProfile } from './profile.js';

const isAr = () => getLang() === 'ar';
const dirOf = () => (isAr() ? 'rtl' : 'ltr');

function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
}
function bdi(text, cls = null) {
  const b = el('bdi', cls, text || '');
  return b;
}
function button(cls, text, onClick) {
  const b = el('button', cls, text);
  b.type = 'button';
  if (onClick) b.addEventListener('click', onClick);
  return b;
}

// --- numbers, sizes, dates ------------------------------------------------------

const trimNum = (n) => String(Math.round(n * 1000) / 1000);
const money = (v) => (v == null || !Number.isFinite(Number(v)) ? '' : `${Number(v).toFixed(2)} ${t('pa.sar')}`);

export function itemText(item) {
  if (!item || !(item.value > 0)) return '';
  const { value, unit } = item;
  if (unit === 'ml') return value >= 1000 ? `${trimNum(value / 1000)} ${t('pa.unit.l')}` : `${trimNum(value)} ${t('pa.unit.ml')}`;
  if (unit === 'g') return value >= 1000 ? `${trimNum(value / 1000)} ${t('pa.unit.kg')}` : `${trimNum(value)} ${t('pa.unit.g')}`;
  if (unit === 'pcs') return value === 1 ? t('pa.unit.piece') : `${trimNum(value)} ${t('pa.unit.pcs')}`;
  return `${trimNum(value)} ${unit}`;
}
const packText = (pack, item) => (pack > 1 ? `${pack} × ${itemText(item)}` : itemText(item));
const perItem = (value, item) => t('pa.perItem', { price: money(value), item: itemText(item) || t('pa.unit.piece') });

function fmtDate(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleString(isAr() ? 'ar-SA-u-nu-latn-ca-gregory' : 'en-GB', {
    timeZone: 'Asia/Riyadh', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit',
  });
}
const storeName = (id) => {
  if (!id) return '';
  const known = storeLabel(id);
  return known && known !== id ? known : `@${id}`;
};

// --- the badge (top bar + tab bar) -----------------------------------------------

export function setAlertsBadge(n) {
  for (const link of document.querySelectorAll('[data-nav="alerts"]')) {
    let dot = link.querySelector('.nav-badge');
    if (n > 0) {
      if (!dot) { dot = el('span', 'nav-badge'); link.appendChild(dot); }
      dot.textContent = n > 9 ? '9+' : String(n);
    } else if (dot) dot.remove();
  }
}

export async function refreshAlertsBadge() {
  const data = await priceAlerts();
  if (data && !data.error) setAlertsBadge(data.unseen || 0);
}

// --- the dialog -------------------------------------------------------------------
// openWatchDialog({ listing, provider, query?, onCreated? }) — `listing` is the
// store's listing as the card has it (names, size, brand, barcodes, price,
// link, image). Older callers' fields (label, productId, currentPrice …) are
// folded in.
export function openWatchDialog(opts = {}) {
  document.querySelector('.watch-dialog')?.remove();
  const listing = {
    id: opts.productId ?? null,
    name: opts.label || opts.query || '',
    size: opts.sizeText || null,
    brand: opts.brand || null,
    price: opts.currentPrice ?? null,
    link: opts.link || null,
    image: opts.image || null,
    ...(opts.listing || {}),
  };
  if (!(Number(listing.price) > 0) && Number(opts.currentPrice) > 0) listing.price = Number(opts.currentPrice);
  const provider = opts.provider || listing.provider || listing.store || null;

  const dlg = document.createElement('dialog');
  dlg.className = 'watch-dialog pa-dialog';
  dlg.dir = dirOf();
  const form = el('form', 'wd-form');
  form.method = 'dialog';
  form.appendChild(el('h2', 'wd-title', t('pa.dialog.title')));
  const what = el('div', 'wd-what');
  what.appendChild(bdi(listing.fullName || listing.name || opts.query || ''));
  form.appendChild(what);
  const body = el('div', 'pa-dialog-body');
  body.appendChild(el('p', 'wd-hint', t('pa.dialog.loading')));
  form.appendChild(body);
  const err = el('p', 'wd-error');
  err.hidden = true;
  form.appendChild(err);
  const actions = el('div', 'wd-actions');
  const cancel = button('wd-cancel', t('pa.cancel'), () => dlg.close());
  const save = el('button', 'wd-save', t('pa.dialog.start'));
  save.type = 'submit';
  save.disabled = true;
  actions.append(cancel, save);
  form.appendChild(actions);
  dlg.appendChild(form);
  dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
  dlg.addEventListener('close', () => dlg.remove());
  document.body.appendChild(dlg);
  dlg.showModal();

  let preview = null;
  let input = null;
  let closeInput = null;
  let extraInput = null;
  const showError = (text) => { err.textContent = text; err.hidden = !text; };

  (async () => {
    preview = await previewPriceAlert({ listing, provider, query: opts.query || null });
    body.textContent = '';
    if (!preview || preview.error) { showError(preview?.error || t('pa.unreachable')); return; }
    if (!preview.item) { body.appendChild(el('p', 'wd-hint', t('pa.dialog.noSize'))); return; }
    if (preview.existing) {
      body.appendChild(el('p', 'wd-hint pa-dup', t('pa.dialog.already')));
      const open = el('a', 'pa-link', t('pa.dialog.openExisting'));
      open.href = '#/alerts';
      open.addEventListener('click', () => dlg.close());
      body.appendChild(open);
      return;
    }
    const item = preview.item;
    if (preview.todayEach != null) {
      const today = el('p', 'pa-today');
      // One item: the price is already per item, so it is said once.
      today.textContent = (preview.pack || 1) > 1
        ? t('pa.dialog.today', { price: money(preview.price), pack: packText(preview.pack, item), each: perItem(preview.todayEach, item) })
        : t('pa.dialog.todayOne', { price: money(preview.price), pack: packText(1, item) });
      body.appendChild(today);
    }
    const row = el('label', 'wd-row');
    row.appendChild(el('span', 'wd-label', t('pa.dialog.targetLabel', { item: itemText(item) })));
    input = document.createElement('input');
    input.type = 'number';
    input.inputMode = 'decimal';
    input.step = '0.01';
    input.min = '0.01';
    input.required = true;
    input.className = 'wd-input';
    input.dir = 'ltr';
    if (preview.suggested != null) input.value = String(preview.suggested);
    row.appendChild(input);
    body.appendChild(row);
    const packEq = el('p', 'wd-current');
    const updateEq = () => {
      const v = Number(input.value);
      packEq.textContent = preview.pack > 1 && v > 0 ? t('pa.dialog.packEq', { price: money(v * preview.pack), pack: packText(preview.pack, item) }) : '';
    };
    input.addEventListener('input', updateEq);
    updateEq();
    body.appendChild(packEq);
    body.appendChild(el('p', 'wd-hint', t('pa.dialog.hint', { item: itemText(item) })));
    const adv = el('details', 'wd-advanced');
    adv.appendChild(el('summary', 'wd-advanced-title', t('pa.dialog.more')));
    const advBody = el('div', 'wd-advanced-body');
    const closeRow = el('label', 'wd-row');
    closeRow.appendChild(el('span', 'wd-label', t('pa.dialog.close')));
    closeInput = document.createElement('input');
    closeInput.type = 'number';
    closeInput.min = '1';
    closeInput.max = '50';
    closeInput.step = '1';
    closeInput.className = 'wd-input';
    closeInput.dir = 'ltr';
    closeInput.placeholder = t('pa.dialog.closePlaceholder');
    closeRow.appendChild(closeInput);
    advBody.appendChild(closeRow);
    const extraRow = el('label', 'wd-row');
    extraRow.appendChild(el('span', 'wd-label', t('pa.dialog.extra')));
    extraInput = document.createElement('input');
    extraInput.type = 'search';
    extraInput.maxLength = 80;
    extraInput.className = 'wd-input';
    extraInput.dir = 'auto';
    extraRow.appendChild(extraInput);
    advBody.appendChild(extraRow);
    advBody.appendChild(el('p', 'wd-advanced-hint', t('pa.dialog.extraHint')));
    adv.appendChild(advBody);
    body.appendChild(adv);
    save.disabled = false;
    input.focus();
    input.select();
  })();

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!input) return;
    const targetEach = Number(input.value);
    if (!(targetEach > 0)) return;
    save.disabled = true;
    save.textContent = t('pa.saving');
    showError('');
    const res = await createPriceAlert({
      listing, provider, query: opts.query || null, targetEach,
      closePct: closeInput?.value ? Number(closeInput.value) : null,
      searchExtra: extraInput?.value.trim() || null,
    });
    save.disabled = false;
    save.textContent = t('pa.dialog.start');
    if (res.error) {
      if (res.suggested != null) {
        showError(t('pa.dialog.tooHigh', { best: money(res.best) }));
        input.value = String(res.suggested);
        input.dispatchEvent(new Event('input'));
      } else if (res.existing) showError(t('pa.dialog.already'));
      else showError(res.error);
      return;
    }
    dlg.close();
    invalidate();
    if (opts.onCreated) opts.onCreated(res.watch);
  });
}

// --- the tab ----------------------------------------------------------------------

let rendered = false;
function invalidate() { rendered = false; }

const STATE_CLASS = { deal: 'is-deal', close: 'is-close', indexing: 'is-indexing', watching: 'is-watching' };

export async function initAlertsPage(force = false) {
  const root = document.getElementById('alerts-root');
  if (!root) return;
  const page = document.getElementById('page-alerts');
  if (page) page.dir = dirOf();
  if (rendered && !force) return;
  rendered = true;
  root.textContent = '';
  root.appendChild(el('p', 'alerts-loading', t('pa.loading')));
  const data = await priceAlerts();
  root.textContent = '';
  if (!data || data.error) {
    const box = el('div', 'alerts-empty');
    box.appendChild(el('p', null, t('pa.unreachable')));
    box.appendChild(button('pa-btn', t('pa.retry'), () => initAlertsPage(true)));
    root.appendChild(box);
    rendered = false;
    return;
  }
  const watchById = new Map(data.watches.map((w) => [w.id, w]));
  const rerender = () => initAlertsPage(true);

  if (data.questions.length) root.appendChild(questionsSection(data.questions, watchById, rerender));
  root.appendChild(alertsSection(data.alerts, watchById));
  root.appendChild(watchesSection(data, rerender));
  root.appendChild(devicesSection(data, rerender));

  // The alerts are on screen now: seen. Questions stay until answered.
  if (data.alerts.some((a) => !a.seen)) await markPriceAlertsSeen();
  setAlertsBadge(data.questions.length);
}

function sectionHead(title, count = null) {
  const head = el('div', 'alerts-section-head');
  head.appendChild(el('h2', null, title));
  if (count != null) head.appendChild(el('span', 'alerts-count', count));
  return head;
}

function thumb(src) {
  const box = el('div', 'pa-thumb');
  if (src) {
    const img = el('img');
    img.src = src;
    img.alt = '';
    img.loading = 'lazy';
    img.addEventListener('error', () => img.remove());
    box.appendChild(img);
  }
  return box;
}

// --- questions: "Is this your product?" ------------------------------------------

function questionsSection(questions, watchById, rerender) {
  const sec = el('section', 'pa-section pa-questions');
  sec.appendChild(sectionHead(t('pa.q.title'), String(questions.length)));
  for (const q of questions) {
    const w = watchById.get(q.watchId);
    const item = w?.product?.item || null;
    const card = el('article', 'pa-q');
    card.appendChild(thumb(q.image));
    const text = el('div', 'pa-q-text');
    const ask = el('p', 'pa-q-ask', t('pa.q.ask'));
    if (w) { ask.append(' '); ask.appendChild(bdi(w.product.name, 'pa-q-watch')); }
    text.appendChild(ask);
    const name = el('p', 'pa-q-name');
    name.appendChild(bdi(q.name));
    text.appendChild(name);
    const facts = el('p', 'pa-q-facts');
    facts.textContent = [storeName(q.store), q.price != null ? t('pa.pays', { price: money(q.price), pack: packText(q.pack || 1, item) }) : null,
      q.value != null ? perItem(q.value, item) : null].filter(Boolean).join(' · ');
    text.appendChild(facts);
    text.appendChild(el('p', 'pa-q-why', t(`pa.q.why.${q.note || 'identity'}`)));
    const acts = el('div', 'pa-actions');
    if (q.link) acts.appendChild(linkButton(q.link, t('pa.q.look')));
    const answer = async (a, b) => {
      b.disabled = true;
      const res = await answerPriceAlert(q.watchId, q.key, a, q.id);
      if (res.error) { b.disabled = false; acts.appendChild(el('span', 'wd-error', res.error)); return; }
      rerender();
    };
    const yes = button('pa-btn pa-yes', t('pa.q.yes'), () => answer('yes', yes));
    const no = button('pa-btn', t('pa.q.no'), () => answer('no', no));
    acts.append(yes, no);
    text.appendChild(acts);
    card.appendChild(text);
    sec.appendChild(card);
  }
  return sec;
}

function linkButton(href, text) {
  const a = el('a', 'pa-btn pa-open', text);
  a.href = href;
  if (/^https?:/.test(href)) { a.target = '_blank'; a.rel = 'noopener'; }
  return a;
}

// --- alerts -------------------------------------------------------------------------
// Deals that are still on, at the price their link opens today (the engine's
// `now`: the listing as last read, and when). An ended alert is history: it is
// folded away under them as "was {value}", with no Open or Add to cart. Its
// link would open today's price, not the alert's (2026-12-08: the owner opened
// three old alerts and found 8.50 for 6.00, 13.99 for 10.00, and no price).

// The pack an alert did not keep (the old alerts): price ÷ per-item value when
// that is a whole number of items, else one.
export function packOf(price, value) {
  const n = Number(price) / Number(value);
  return Number.isFinite(n) && n >= 1 && Math.abs(n - Math.round(n)) < 0.02 ? Math.round(n) : 1;
}

// What a live alert's card shows: today's numbers when the engine has them.
export function alertNumbers(a) {
  const cur = a.now && Number.isFinite(a.now.value) && a.now.value > 0 ? a.now : null;
  const value = cur ? cur.value : a.value;
  const price = cur ? cur.price : a.price;
  return { value, price, pack: (cur ? cur.pack : a.pack) || packOf(price, value), checkedAt: cur?.checkedAt || null };
}

function alertsSection(alerts, watchById) {
  const sec = el('section', 'pa-section');
  sec.appendChild(sectionHead(t('pa.alerts.title')));
  const on = alerts.filter((a) => !a.endedAt);
  const ended = alerts.filter((a) => a.endedAt);
  if (on.length) {
    const list = el('div', 'pa-list');
    for (const a of on) list.appendChild(alertRow(a, watchById.get(a.watchId)));
    sec.appendChild(list);
  } else {
    sec.appendChild(el('p', 'alerts-empty', t(ended.length ? 'pa.alerts.noneOn' : 'pa.alerts.none')));
  }
  if (ended.length) sec.appendChild(endedFold(ended, watchById));
  return sec;
}

function alertRow(a, w) {
  const item = w?.product?.item || null;
  const n = alertNumbers(a);
  const row = el('article', `pa-alert${a.seen ? '' : ' is-new'}`);
  // A listing without a picture (a browser check, some flyers) shows the watch's.
  row.appendChild(thumb(a.image || w?.product?.image || null));
  const text = el('div', 'pa-alert-text');
  const l1 = el('p', 'pa-l1');
  l1.appendChild(el('span', `pa-tag pa-tag-${a.kind}`, t(`pa.kind.${a.kind}`)));
  l1.appendChild(bdi(a.name, 'pa-name'));
  text.appendChild(l1);
  const value = el('p', 'pa-value');
  value.appendChild(el('strong', null, perItem(n.value, item)));
  value.append(` ${t('pa.at', { store: storeName(a.store) })}`);
  text.appendChild(value);
  const bits = [];
  if (n.price != null) bits.push(t('pa.pays', { price: money(n.price), pack: packText(n.pack, item) }));
  if (a.targetEach != null) bits.push(t('pa.targetIs', { price: money(a.targetEach) }));
  if (n.checkedAt) bits.push(t('pa.alerts.onChecked', { date: fmtDate(n.checkedAt) }));
  else bits.push(t('pa.alerts.on'), fmtDate(a.observedAt));
  text.appendChild(el('p', 'pa-l2', bits.filter(Boolean).join(' · ')));
  if (a.status === 'doubtful') text.appendChild(el('p', 'pa-doubt', t('pa.alerts.doubtful')));
  const acts = el('div', 'pa-actions');
  if (a.link) acts.appendChild(linkButton(a.link, t('pa.alerts.open')));
  const cart = button('pa-btn', t('pa.alerts.cart'), () => {
    addToCart({
      id: `pa:${a.key || a.id}`, store: a.store, name: a.name, size: packText(n.pack, item) || null,
      price: n.price, currency: a.currency || 'SAR', image: a.image || null, sourceUrl: a.link || null,
    });
    cart.textContent = t('pa.alerts.added');
    cart.disabled = true;
  });
  acts.appendChild(cart);
  acts.appendChild(hideButton(a, row));
  text.appendChild(acts);
  row.appendChild(text);
  return row;
}

function endedFold(ended, watchById) {
  const fold = el('details', 'pa-ended');
  fold.appendChild(el('summary', 'pa-ended-title', t('pa.alerts.endedTitle', { count: ended.length })));
  fold.appendChild(el('p', 'pa-ended-hint', t('pa.alerts.endedHint')));
  const list = el('div', 'pa-list');
  for (const a of ended) list.appendChild(endedRow(a, watchById.get(a.watchId)));
  fold.appendChild(list);
  return fold;
}

function endedRow(a, w) {
  const item = w?.product?.item || null;
  const row = el('article', 'pa-alert is-ended');
  const text = el('div', 'pa-alert-text');
  const l1 = el('p', 'pa-l1');
  l1.appendChild(el('span', 'pa-tag pa-tag-ended', t('pa.alerts.endedTag')));
  l1.appendChild(bdi(a.name, 'pa-name'));
  text.appendChild(l1);
  const bits = [t('pa.alerts.was', { value: perItem(a.value, item), store: storeName(a.store) }), fmtDate(a.observedAt)];
  // The old alerts were all filed as ended when they were raised.
  if (a.endedAt && a.endedAt !== a.observedAt) bits.push(t('pa.alerts.ended', { date: fmtDate(a.endedAt) }));
  text.appendChild(el('p', 'pa-l2', bits.filter(Boolean).join(' · ')));
  if (a.status === 'doubtful') text.appendChild(el('p', 'pa-doubt', t('pa.alerts.doubtful')));
  const acts = el('div', 'pa-actions');
  acts.appendChild(hideButton(a, row));
  text.appendChild(acts);
  row.appendChild(text);
  return row;
}

function hideButton(a, row) {
  const hide = button('pa-btn pa-quiet', t('pa.alerts.hide'), async () => {
    hide.disabled = true;
    await hidePriceAlert(a.id);
    const sec = row.closest('.pa-section');
    row.remove();
    if (sec) tidyAlerts(sec);
  });
  return hide;
}

// After a hide: an emptied list or fold goes, and the section says what is
// left, as it does on the next visit.
function tidyAlerts(sec) {
  const fold = sec.querySelector('.pa-ended');
  if (fold) {
    const left = fold.querySelectorAll('.pa-alert').length;
    if (left) fold.querySelector('summary').textContent = t('pa.alerts.endedTitle', { count: left });
    else fold.remove();
  }
  const text = t(sec.querySelector('.pa-ended') ? 'pa.alerts.noneOn' : 'pa.alerts.none');
  const list = sec.querySelector(':scope > .pa-list');
  if (list && !list.querySelector('.pa-alert')) list.replaceWith(el('p', 'alerts-empty', text));
  const empty = sec.querySelector(':scope > .alerts-empty');
  if (empty) empty.textContent = text;
}

// --- watches ------------------------------------------------------------------------

function watchesSection(data, rerender) {
  const sec = el('section', 'pa-section');
  sec.appendChild(sectionHead(t('pa.watches.title'), t('pa.watches.count', { count: data.watches.length, max: data.max })));
  sec.appendChild(el('p', 'pa-lead', t('pa.watches.lead')));
  if (!data.watches.length) {
    const box = el('div', 'alerts-empty');
    box.appendChild(el('p', null, t('pa.watches.none')));
    box.appendChild(el('p', 'alerts-empty-hint', t('pa.watches.noneHint')));
    sec.appendChild(box);
    return sec;
  }
  const list = el('div', 'pa-list');
  for (const w of data.watches) list.appendChild(watchCard(w, rerender));
  sec.appendChild(list);
  return sec;
}

function watchCard(w, rerender) {
  const paused = w.status === 'paused';
  const card = el('article', `pa-watch ${paused ? 'is-paused' : STATE_CLASS[w.state] || 'is-watching'}`);
  const main = el('button', 'pa-watch-main');
  main.type = 'button';
  main.setAttribute('aria-expanded', 'false');
  main.appendChild(thumb(w.product.image));
  const text = el('div', 'pa-watch-text');
  const l1 = el('p', 'pa-l1');
  l1.appendChild(bdi(w.product.name, 'pa-name'));
  if (w.product.item) l1.appendChild(el('span', 'pa-item', itemText(w.product.item)));
  text.appendChild(l1);
  const l2 = el('p', 'pa-l2');
  const best = w.best;
  if (best && best.value != null) {
    const b = el('span', 'pa-best', perItem(best.value, w.product.item));
    l2.appendChild(b);
    l2.append(` ${t('pa.at', { store: storeName(best.store) })}`);
  } else {
    l2.appendChild(el('span', 'pa-best pa-none', w.indexing ? t('pa.watch.indexing') : t('pa.watch.noPrice')));
  }
  l2.append(' · ');
  l2.appendChild(el('span', 'pa-target', t('pa.targetIs', { price: money(w.targetEach) })));
  l2.appendChild(el('span', `pa-chip pa-chip-${paused ? 'paused' : w.state}`, t(`pa.state.${paused ? 'paused' : w.state}`)));
  text.appendChild(l2);
  main.appendChild(text);
  card.appendChild(main);
  const more = el('div', 'pa-watch-more');
  more.hidden = true;
  card.appendChild(more);
  main.addEventListener('click', () => {
    more.hidden = !more.hidden;
    main.setAttribute('aria-expanded', String(!more.hidden));
    if (!more.hidden && !more.childElementCount) watchDetails(w, more, rerender);
  });
  return card;
}

async function watchDetails(w, more, rerender) {
  const item = w.product.item;
  if (w.seeded) more.appendChild(el('p', 'pa-note', t('pa.watch.seeded')));

  // The best three listings now.
  const bestBox = el('div', 'pa-best3');
  bestBox.appendChild(el('h3', 'pa-h3', t('pa.watch.bestNow')));
  bestBox.appendChild(el('p', 'pa-muted', t('pa.loading')));
  more.appendChild(bestBox);

  // Per-store status.
  const stores = el('div', 'pa-stores');
  for (const [id, s] of Object.entries(w.stores || {})) {
    // A browser check (Lulu, Carrefour in the owner's Chrome) always reads part
    // of a store: that is its normal state, not a fault.
    const browser = id.startsWith('browser:');
    const label = id === 'flyers' ? t('pa.store.flyers') : id === 'minimarts' ? t('pa.store.minimarts') : browser ? t('pa.store.browser', { store: storeName(id.slice(8)) }) : storeName(id);
    const state = browser && s.state === 'partial' ? 'ok' : s.state;
    const chip = el('span', `pa-store pa-store-${state}`, `${label} ${t(`pa.storeState.${state}`)}`);
    if (s.at) chip.title = fmtDate(s.at);
    stores.appendChild(chip);
  }
  if (stores.childElementCount) more.appendChild(stores);

  // The target, per item, with the pack equivalent.
  const tgt = el('form', 'pa-target-form');
  const lab = el('label', 'wd-row');
  lab.appendChild(el('span', 'wd-label', t('pa.dialog.targetLabel', { item: itemText(item) })));
  const input = document.createElement('input');
  input.type = 'number';
  input.inputMode = 'decimal';
  input.step = '0.01';
  input.min = '0.01';
  input.className = 'wd-input';
  input.dir = 'ltr';
  input.value = String(w.targetEach);
  lab.appendChild(input);
  tgt.appendChild(lab);
  const eq = el('p', 'wd-current');
  const pack = w.product.pack || 1;
  const upd = () => { const v = Number(input.value); eq.textContent = pack > 1 && v > 0 ? t('pa.dialog.packEq', { price: money(v * pack), pack: packText(pack, item) }) : ''; };
  input.addEventListener('input', upd);
  upd();
  tgt.appendChild(eq);
  const saveT = el('button', 'pa-btn', t('pa.watch.saveTarget'));
  saveT.type = 'submit';
  tgt.appendChild(saveT);
  tgt.addEventListener('submit', async (e) => {
    e.preventDefault();
    const v = Number(input.value);
    if (!(v > 0) || v === w.targetEach) return;
    saveT.disabled = true;
    const res = await updatePriceAlert(w.id, { targetEach: v });
    if (res.error) { saveT.disabled = false; tgt.appendChild(el('p', 'wd-error', res.error)); return; }
    rerender();
  });
  more.appendChild(tgt);

  if (w.checkedAt) more.appendChild(el('p', 'pa-muted', t('pa.watch.checked', { date: fmtDate(w.checkedAt) })));

  const acts = el('div', 'pa-actions');
  const paused = w.status === 'paused';
  const pause = button('pa-btn', paused ? t('pa.watch.resume') : t('pa.watch.pause'), async () => {
    pause.disabled = true;
    await updatePriceAlert(w.id, { status: paused ? 'active' : 'paused' });
    rerender();
  });
  const check = button('pa-btn', t('pa.watch.check'), async () => {
    check.disabled = true;
    const res = await checkPriceAlert(w.id);
    check.textContent = res.error ? (res.status === 429 ? t('pa.watch.checkWait') : res.error) : t('pa.watch.checkQueued');
  });
  const compare = button('pa-btn', t('pa.watch.compare'), () => {
    compare.disabled = true;
    listingsPanel(w, more);
  });
  const del = button('pa-btn pa-danger', t('pa.watch.delete'), async () => {
    if (!window.confirm(t('pa.watch.deleteConfirm'))) return;
    del.disabled = true;
    await deletePriceAlert(w.id);
    rerender();
  });
  // A paused watch is not checked, so it offers no "check now".
  acts.append(...(paused ? [pause, compare, del] : [pause, check, compare, del]));
  more.appendChild(acts);

  const page = await priceAlertListings(w.id, 'match', 0);
  bestBox.querySelector('.pa-muted')?.remove();
  const rows = (page?.listings || []).filter((l) => l.value != null && !l.missing && l.inStock !== false && !l.valueNote).slice(0, 3);
  if (!rows.length) bestBox.appendChild(el('p', 'pa-muted', w.indexing ? t('pa.watch.indexing') : t('pa.watch.noPrice')));
  for (const l of rows) bestBox.appendChild(listingLine(l, item));
}

function listingLine(l, item) {
  const line = el('div', 'pa-line');
  const top = el('p', 'pa-line-top');
  top.appendChild(el('strong', null, perItem(l.value, item)));
  top.append(` ${t('pa.at', { store: storeName(l.store) })}`);
  if (l.source === 'flyer') top.appendChild(el('span', 'pa-src', t('pa.store.flyer')));
  line.appendChild(top);
  const name = el('p', 'pa-line-name');
  name.appendChild(bdi(l.name));
  line.appendChild(name);
  if (l.price != null) line.appendChild(el('p', 'pa-muted', t('pa.pays', { price: money(l.price), pack: packText(l.pack || 1, l.item || item) })));
  if (l.link) line.appendChild(linkButton(l.link, t('pa.alerts.open')));
  return line;
}

// "What we compare": every listing, grouped, 50 a page; the owner may answer any.
async function listingsPanel(w, host) {
  const panel = el('div', 'pa-compare');
  host.appendChild(panel);
  const tabs = el('div', 'pa-tabs');
  const listBox = el('div', 'pa-compare-list');
  panel.append(tabs, listBox);
  let group = 'match';
  const groups = ['match', 'unsure', 'reject'];
  const load = async (offset = 0) => {
    if (!offset) listBox.textContent = '';
    const more = listBox.querySelector('.pa-more');
    more?.remove();
    const page = await priceAlertListings(w.id, group, offset);
    if (!page || page.error) { listBox.appendChild(el('p', 'wd-error', page?.error || t('pa.unreachable'))); return; }
    tabs.textContent = '';
    for (const g of groups) {
      const n = g === 'unsure' ? (page.counts?.unsure || 0) + (page.counts?.waiting || 0) : page.counts?.[g] || 0;
      const b = button(`pa-tab${g === group ? ' is-on' : ''}`, `${t(`pa.group.${g}`)} ${n}`, () => { group = g; load(0); });
      tabs.appendChild(b);
    }
    if (!page.listings.length && !offset) listBox.appendChild(el('p', 'pa-muted', t('pa.group.empty')));
    for (const l of page.listings) listBox.appendChild(compareRow(w, l, () => load(0)));
    if (offset + page.listings.length < page.total) {
      listBox.appendChild(button('pa-btn pa-more', t('pa.group.more'), () => load(offset + 50)));
    }
  };
  await load(0);
}

function compareRow(w, l, reload) {
  const item = w.product.item;
  const row = el('div', `pa-line pa-cmp pa-cmp-${l.verdict}`);
  const top = el('p', 'pa-line-top');
  top.appendChild(el('span', 'pa-store-name', storeName(l.store)));
  if (l.source === 'flyer') top.appendChild(el('span', 'pa-src', t('pa.store.flyer')));
  if (l.value != null) { top.append(' '); top.appendChild(el('strong', null, perItem(l.value, item))); }
  row.appendChild(top);
  const name = el('p', 'pa-line-name');
  name.appendChild(bdi(l.name));
  if (l.sizeText) { name.append(' · '); name.appendChild(bdi(l.sizeText)); }
  row.appendChild(name);
  const why = [];
  if (l.price != null) why.push(t('pa.pays', { price: money(l.price), pack: packText(l.pack || 1, l.item || item) }));
  why.push(t(`pa.reason.${l.reason || 'judge_waiting'}`));
  if (l.valueNote) why.push(t(`pa.note.${l.valueNote}`));
  if (l.inStock === false) why.push(t('pa.outOfStock'));
  if (l.missing) why.push(t('pa.missing'));
  row.appendChild(el('p', 'pa-muted', why.join(' · ')));
  const acts = el('div', 'pa-actions');
  if (l.link) acts.appendChild(linkButton(l.link, t('pa.q.look')));
  if (l.by !== 'owner' || l.verdict !== 'match') {
    const yes = button('pa-btn', t('pa.q.yes'), async () => { yes.disabled = true; await answerPriceAlert(w.id, l.key, 'yes'); reload(); });
    acts.appendChild(yes);
  }
  if (l.by !== 'owner' || l.verdict !== 'reject') {
    const no = button('pa-btn', t('pa.q.no'), async () => { no.disabled = true; await answerPriceAlert(w.id, l.key, 'no'); reload(); });
    acts.appendChild(no);
  }
  row.appendChild(acts);
  return row;
}

// --- devices: push on this device, link another device ------------------------------

const SW_KEY = 'priceAlerts.push';

function b64ToBytes(b64) {
  const pad = '='.repeat((4 - (b64.length % 4)) % 4);
  const raw = atob((b64 + pad).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

async function pushRegistration() {
  const q = new URLSearchParams({ p: getProfile().id, e: PRICE_ALERTS_ENGINE });
  return navigator.serviceWorker.register(`./sw.js?${q}`, { scope: './' });
}

function devicesSection(data, rerender) {
  const sec = el('section', 'pa-section pa-devices');
  sec.appendChild(sectionHead(t('pa.devices.title')));
  const canPush = data.push && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
  if (canPush) {
    const row = el('div', 'pa-device-row');
    const status = el('span', 'pa-muted');
    const toggle = button('pa-btn', t('pa.devices.pushOn'));
    const paint = async () => {
      const reg = await navigator.serviceWorker.getRegistration('./');
      const sub = reg ? await reg.pushManager.getSubscription() : null;
      toggle.textContent = sub ? t('pa.devices.pushOff') : t('pa.devices.pushOn');
      status.textContent = sub ? t('pa.devices.pushIsOn') : Notification.permission === 'denied' ? t('pa.devices.pushDenied') : '';
      return sub;
    };
    toggle.addEventListener('click', async () => {
      toggle.disabled = true;
      try {
        const reg = await navigator.serviceWorker.getRegistration('./');
        const sub = reg ? await reg.pushManager.getSubscription() : null;
        if (sub) {
          await unsubscribePriceAlerts(sub.endpoint);
          await sub.unsubscribe();
        } else {
          if ((await Notification.requestPermission()) !== 'granted') { await paint(); return; }
          const key = await priceAlertPushKey();
          if (!key?.key) { status.textContent = t('pa.unreachable'); return; }
          const r = await pushRegistration();
          await navigator.serviceWorker.ready;
          const fresh = await r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToBytes(key.key) });
          const res = await subscribePriceAlerts(fresh.toJSON());
          if (res.error) { await fresh.unsubscribe(); status.textContent = res.error; return; }
        }
      } catch (err) {
        status.textContent = t('pa.devices.pushFailed');
      } finally {
        toggle.disabled = false;
      }
      await paint();
    });
    row.append(toggle, status);
    sec.appendChild(row);
    paint();
  }

  // Linking: a 6-character code made here, entered on the other device.
  const link = el('div', 'pa-device-row');
  const codeOut = el('span', 'pa-code');
  const make = button('pa-btn', t('pa.devices.makeCode'), async () => {
    make.disabled = true;
    const res = await priceAlertLinkCode();
    make.disabled = false;
    codeOut.textContent = res.error ? res.error : t('pa.devices.code', { code: res.code });
  });
  link.append(make, codeOut);
  sec.appendChild(link);
  const join = el('form', 'pa-device-row pa-join');
  const codeIn = document.createElement('input');
  codeIn.className = 'wd-input pa-code-in';
  codeIn.maxLength = 6;
  codeIn.autocapitalize = 'characters';
  codeIn.placeholder = t('pa.devices.codePlaceholder');
  codeIn.dir = 'ltr';
  const moveLab = el('label', 'wd-toggle');
  const move = document.createElement('input');
  move.type = 'checkbox';
  moveLab.append(move, ` ${t('pa.devices.bring')}`);
  const go = el('button', 'pa-btn', t('pa.devices.join'));
  go.type = 'submit';
  const out = el('span', 'pa-muted');
  join.append(codeIn, go, moveLab, out);
  join.addEventListener('submit', async (e) => {
    e.preventDefault();
    const code = codeIn.value.trim().toUpperCase();
    if (code.length !== 6) return;
    go.disabled = true;
    const res = await joinPriceAlertLink(code, move.checked);
    go.disabled = false;
    if (res.error) { out.textContent = res.error; return; }
    adoptProfileId(res.profileId);
    out.textContent = t('pa.devices.joined');
    rerender();
  });
  sec.appendChild(join);
  sec.appendChild(el('p', 'pa-muted', t('pa.devices.hint')));
  return sec;
}

// --- flyer offers: one way to watch them (search grid, Browse, the viewer) -----------
// The anchor is the offer itself, keyed as the engine's flyer pass keys it
// (`offer:<id>` at its store), so the watched offer is never judged.
export function flyerWatchListing(offer, name = null) {
  const page = Number.isInteger(offer.pageIndex) && offer.brochureId
    ? `#/brochures?brochure=${encodeURIComponent(offer.brochureId)}&page=${encodeURIComponent(offer.pageIndex)}&offer=${encodeURIComponent(offer.offerId || offer.id)}`
    : null;
  return {
    id: `offer:${offer.id}`,
    provider: offer.store,
    source: 'flyer',
    name: offer.name || name || offer.nameAr || '',
    nameAr: offer.nameAr || null,
    nameEn: offer.name || null,
    brand: offer.brandNameEn || offer.brandNameAr || null,
    size: offer.size || offer.sizeDisplayEn || null,
    price: offer.price,
    link: page,
    image: offer.imageUrl || null,
  };
}

export function openFlyerWatch(offer, name = null, extra = {}) {
  const listing = { ...flyerWatchListing(offer, name), ...extra };
  openWatchDialog({ provider: offer.store, listing, query: name || offer.name || offer.nameAr || null });
}
