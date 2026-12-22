// priceAlerts.js — the Alerts tab (#/alerts) and the one "watch this price"
// dialog every start point opens (search results, flyer cards, the flyer
// viewer, Browse). Engine: Price Alert v5 (/price-alerts, PRICE-ALERT.md).
//
// A watch = "tell me when this product costs at most my target per kilo,
// litre or piece, in any size and pack, at any store or flyer" (the owner,
// 2026-12-08: "1000 g for 30 is better than 800 at 28"). Ticks say what must
// match: the brand and each variant the name states (on), the size (off).
// The engine alerts once per deal, ends the alert when the deal is gone, and
// asks the owner ("Is this your product?") when it cannot be sure. Answers are
// final and kept. A watch the engine still compares per item of its own size
// (no `basis`) shows per item, as before.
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
import { openRelayDialog, relayKey, relayNote } from './browserRelay.js';
import { BROWSER_CHECK_STORES, BROWSER_FRESH_MS, ENGINE_BLIND_STORES, checkWatchInBrowser } from './priceAlertBrowser.js';
import { flyerLinkOffer, openFlyerLink } from './flyerLink.js';
import { QUICK_ITEMS } from './quickAddCatalog.js';
import { iconNode } from './quickIcons.js';
import { setPicture } from './pictures.js';
import { knowledgeText } from './brochureKnowledge.js';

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

// What prices are per (PRICE-ALERT.md §6): 1 kg, 1 L or 1 piece once the
// engine compares per basis; one item of the watched size before.
const BASES = [{ value: 1000, unit: 'g', key: 'kg' }, { value: 1000, unit: 'ml', key: 'l' }, { value: 1, unit: 'pcs', key: 'pc' }];
export function basisKey(item) {
  const b = item ? BASES.find((x) => x.unit === item.unit && x.value === Number(item.value)) : null;
  return b ? b.key : null;
}
export const unitOf = (product) => product?.basis || product?.item || null;
// "per kg", "per litre", "per piece", or "per 185 g" (an item of the watched size).
export function unitText(unit) {
  const k = basisKey(unit);
  return k ? t(`pa.basis.${k}`) : itemText(unit);
}
const perItem = (value, unit) => t('pa.perItem', { price: money(value), item: unitText(unit) || t('pa.unit.piece') });
// "the kilo" (Arabic needs the article: سعر الكيلو).
const basisThe = (basis) => t(`pa.basisThe.${basisKey(basis) || 'pc'}`);

// An event's label ("1 kg", "185 g", "1 L", "330 ml", "1 pc") as a size.
export function labelItem(label) {
  const m = /^\s*(\d+(?:\.\d+)?)\s*(kg|g|l|ml|pcs?)\s*$/i.exec(String(label ?? ''));
  if (!m) return null;
  const n = Number(m[1]);
  const u = m[2].toLowerCase();
  const thousand = (x) => Math.round(x * 1000 * 1000) / 1000;
  if (u === 'kg') return { value: thousand(n), unit: 'g' };
  if (u === 'l') return { value: thousand(n), unit: 'ml' };
  if (u === 'g' || u === 'ml') return { value: n, unit: u };
  return { value: n, unit: 'pcs' };
}
// What an alert or question's value is per: its own label (alerts raised per
// kg keep "1 kg"; older ones "185 g"), else one item of the watched size.
export const eventUnit = (e, w) => labelItem(e?.itemLabel) || w?.product?.item || null;

// A price per unit for the product's own pack: 32.43 a kg → 6.00 for 185 g;
// 4.17 a litre → 50.00 for 12 × 1 L. null when it is the same number (one
// item the size of the unit) or there is no size.
export function packPrice(perUnit, product) {
  const item = product?.item;
  const unit = unitOf(product);
  if (!(Number(perUnit) > 0) || !item || !unit || item.unit !== unit.unit || !(unit.value > 0)) return null;
  const k = (product.pack || 1) * item.value / unit.value;
  return Math.abs(k - 1) < 1e-9 ? null : Math.round(perUnit * k * 100) / 100;
}

// --- ticks: what must match (PRICE-ALERT.md §3.1) --------------------------------
// The owner, 2026-12-08: "Nadec is the brand and we should look for it, then a
// tick if it does not matter … full fat … then the size". The engine sends the
// ticks (`match`) and the variants the name states; the app sends back what
// the owner left ticked.
export function variantText(v) {
  const key = `pa.variant.${v.group}.${v.value}`;
  const text = t(key);
  return text === key ? v.value : text;
}
export function tickRows(p) {
  const m = p?.match || {};
  const open = new Set(Array.isArray(m.open) ? m.open : []);
  const brand = p?.brand ? (isAr() ? p.brand.ar || p.brand.en : p.brand.en || p.brand.ar) : null;
  return [
    { id: 'brand', checked: m.brand !== false, label: brand ? t('pa.tick.brand', { brand }) : t('pa.tick.sameBrand') },
    ...(Array.isArray(p?.variants) ? p.variants : []).map((v) => ({ id: `variant:${v.group}`, checked: !open.has(v.group), label: variantText(v) })),
    { id: 'size', checked: m.size === true, label: t('pa.tick.size', { item: itemText(p?.item) }) },
  ];
}
export function matchFrom(rows) {
  const on = (id) => rows.find((r) => r.id === id)?.checked;
  return {
    brand: on('brand') !== false,
    size: on('size') === true,
    open: rows.filter((r) => r.id.startsWith('variant:') && !r.checked).map((r) => r.id.slice('variant:'.length)),
  };
}
const sameMatch = (a, b) => a.brand === b.brand && a.size === b.size && [...a.open].sort().join() === [...b.open].sort().join();

// The checkboxes; `value()` reads them back as the engine's `match`.
function ticksBox(p, onChange = null) {
  const box = el('fieldset', 'pa-ticks');
  box.appendChild(el('legend', 'pa-ticks-title', t('pa.tick.title')));
  const rows = tickRows(p);
  const boxes = new Map();
  for (const r of rows) {
    const lab = el('label', 'wd-toggle pa-tick');
    const cb = document.createElement('input');
    cb.type = 'checkbox';
    cb.checked = r.checked;
    if (onChange) cb.addEventListener('change', onChange);
    boxes.set(r.id, cb);
    lab.appendChild(cb);
    lab.appendChild(bdi(r.label));
    box.appendChild(lab);
  }
  box.appendChild(el('p', 'wd-hint', t('pa.tick.hint', { basis: basisThe(p.basis) })));
  return { node: box, value: () => matchFrom(rows.map((r) => ({ id: r.id, checked: boxes.get(r.id).checked }))) };
}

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
// A browser store's name: noon.com is Noon's marketplace, read in the owner's
// browser, apart from the engine's own Noon (Noon Minutes), whose chip stays.
const browserStoreName = (id) => (id === 'noon' ? 'noon.com' : storeName(id));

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
  let unit = null;
  let ticks = null;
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
    // Per kg, litre or piece when the engine sends a basis; per item before.
    const product = { item, basis: preview.basis || null, pack: preview.pack || 1 };
    unit = unitOf(product);
    if (preview.todayEach != null) {
      const today = el('p', 'pa-today');
      // One item the size of the unit (a 1 L carton): the price is said once.
      today.textContent = packPrice(preview.todayEach, product) != null
        ? t('pa.dialog.today', { price: money(preview.price), pack: packText(product.pack, item), each: perItem(preview.todayEach, unit) })
        : t('pa.dialog.todayOne', { price: money(preview.price), pack: packText(1, item) });
      body.appendChild(today);
    }
    const row = el('label', 'wd-row');
    row.appendChild(el('span', 'wd-label', product.basis
      ? t('pa.dialog.targetLabelPer', { basis: basisThe(product.basis) })
      : t('pa.dialog.targetLabel', { item: itemText(item) })));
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
      const p = packPrice(Number(input.value), product);
      packEq.textContent = p != null ? t('pa.dialog.packEq', { price: money(p), pack: packText(product.pack, item) }) : '';
    };
    input.addEventListener('input', updateEq);
    updateEq();
    body.appendChild(packEq);
    // The ticks, from an engine that compares per basis.
    if (product.basis && preview.match) {
      ticks = ticksBox({ brand: preview.brand, match: preview.match, variants: preview.variants, item, basis: product.basis });
      body.appendChild(ticks.node);
    }
    body.appendChild(el('p', 'wd-hint', product.basis
      ? t('pa.dialog.hintPer', { basis: basisThe(product.basis) })
      : t('pa.dialog.hint', { item: itemText(item) })));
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
      ...(ticks ? { match: ticks.value() } : {}),
    });
    save.disabled = false;
    save.textContent = t('pa.dialog.start');
    if (res.error) {
      if (res.suggested != null) {
        showError(t('pa.dialog.tooHigh', { best: unit ? perItem(res.best, unit) : money(res.best) }));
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
  root.appendChild(alertsSection(data.alerts, watchById, rerender));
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

// A picture, or the next one when it does not load; `load` may fetch more
// once. With none left, the product's icon: never an empty grey box (the
// owner, 2026-12-08: "add pic to all watch do not give it a gray box").
function thumb(sources, { icon = null, load = null } = {}) {
  const box = el('div', 'pa-thumb');
  const list = pictureList(sources);
  let i = 0;
  let more = load;
  const showIcon = () => {
    box.textContent = '';
    box.classList.add('is-icon');
    box.appendChild(iconNode(icon || GENERIC_ICON, 'pa-thumb-icon'));
  };
  const next = async () => {
    if (i >= list.length && more) {
      const fetchMore = more;
      more = null;
      for (const src of pictureList(await fetchMore().catch(() => []))) if (!list.includes(src)) list.push(src);
    }
    if (i >= list.length) { showIcon(); return; }
    const img = el('img');
    img.alt = '';
    img.loading = 'lazy';
    img.decoding = 'async';
    img.addEventListener('error', () => { img.remove(); next(); }, { once: true });
    setPicture(img, list[i++]);
    box.textContent = '';
    box.appendChild(img);
  };
  next();
  return box;
}

const GENERIC_ICON = '🏷️';
const pictureList = (sources) => [...new Set((Array.isArray(sources) ? sources : [sources])
  .filter((s) => typeof s === 'string' && s.trim() && !/^javascript:/i.test(s.trim())))];

// A watch's pictures, best first: its own (the listing it was made from),
// then store photos (today's best listing, its alerts), then flyer crops.
// The watches moved over from v4 had none of their own.
export function watchPictures(w, alerts = []) {
  const own = (alerts || []).filter((a) => w && a.watchId === w.id && a.image);
  const online = (x) => x?.source === 'online';
  return pictureList([
    w?.product?.image,
    online(w?.best) ? w.best.image : null,
    ...own.filter(online).map((a) => a.image),
    w?.best?.image,
    ...own.map((a) => a.image),
  ]);
}

// A watch with no picture anywhere above: the first ones among its matched
// listings (store photos first), fetched once a session.
const listingPics = new Map();
function listingPictures(id) {
  if (!listingPics.has(id)) {
    listingPics.set(id, priceAlertListings(id, 'match', 0).then((page) => {
      const rows = page?.listings || [];
      const ordered = [...rows.filter((l) => l.source === 'online'), ...rows.filter((l) => l.source !== 'online')];
      return pictureList(ordered.map((l) => l.image)).slice(0, 4);
    }).catch(() => []));
  }
  return listingPics.get(id);
}

// The everyday item a product's name names, for its icon (the longest name
// wins: "حليب طويل الأجل" before "حليب", "مناديل مطبخ" before "مناديل").
export function productIcon(name) {
  const text = ` ${knowledgeText(name || '')} `;
  let best = null;
  for (const it of QUICK_ITEMS) {
    for (const n of [it.ar, it.en]) {
      const key = knowledgeText(n || '');
      if (key.length >= 3 && text.includes(` ${key} `) && (!best || key.length > best.length)) best = { icon: it.icon, length: key.length };
    }
  }
  return best ? best.icon : GENERIC_ICON;
}

// --- questions: "Is this your product?" ------------------------------------------

function questionsSection(questions, watchById, rerender) {
  const sec = el('section', 'pa-section pa-questions');
  sec.appendChild(sectionHead(t('pa.q.title'), String(questions.length)));
  for (const q of questions) {
    const w = watchById.get(q.watchId);
    // The listing's own size (an 800 g pack on a 1 kg watch), and what its
    // value is per.
    const item = q.item || w?.product?.item || null;
    const unit = eventUnit(q, w);
    const card = el('article', 'pa-q');
    card.appendChild(thumb(q.image, { icon: productIcon(w?.product?.name || q.name) }));
    const text = el('div', 'pa-q-text');
    const ask = el('p', 'pa-q-ask', t('pa.q.ask'));
    if (w) { ask.append(' '); ask.appendChild(bdi(w.product.name, 'pa-q-watch')); }
    text.appendChild(ask);
    const name = el('p', 'pa-q-name');
    name.appendChild(bdi(q.name));
    text.appendChild(name);
    const facts = el('p', 'pa-q-facts');
    facts.textContent = [storeName(q.store), q.price != null ? t('pa.pays', { price: money(q.price), pack: packText(q.pack || 1, item) }) : null,
      q.value != null ? perItem(q.value, unit) : null].filter(Boolean).join(' · ');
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
  // A flyer offer opens in the flyer viewer over this page, on the offer
  // (flyerLink.js); closing the viewer comes back here.
  else if (flyerLinkOffer(href)) {
    a.addEventListener('click', async (e) => {
      e.preventDefault();
      if (a.getAttribute('aria-busy') === 'true') return;
      a.setAttribute('aria-busy', 'true');
      const opened = await openFlyerLink(href);
      a.removeAttribute('aria-busy');
      if (!opened) a.textContent = t('brochures.linkGone');
    });
  }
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

// A reading older than a round and an hour (the rounds are 12 hours apart).
// Lulu, Carrefour and noon.com are read only when the owner checks, so a deal found
// there may not have been looked at since: its card then says "last checked",
// not "still on".
const CHECKED_LONG_MS = 13 * 60 * 60 * 1000;
export function checkedLong(iso, now = Date.now()) {
  const at = Date.parse(iso || '');
  return Number.isFinite(at) && now - at > CHECKED_LONG_MS;
}

// What a live alert's card shows: today's numbers when the engine has them.
export function alertNumbers(a) {
  const cur = a.now && Number.isFinite(a.now.value) && a.now.value > 0 ? a.now : null;
  const value = cur ? cur.value : a.value;
  const price = cur ? cur.price : a.price;
  return {
    value, price, pack: (cur ? cur.pack : a.pack) || packOf(price, value), checkedAt: cur?.checkedAt || null,
    // The size of one item the listing sells (engine 2026-12-08), if known.
    item: cur?.item || a.item || null,
  };
}

function alertsSection(alerts, watchById, rerender) {
  const sec = el('section', 'pa-section pa-alerts');
  sec.appendChild(sectionHead(t('pa.alerts.title')));
  const on = alerts.filter((a) => !a.endedAt);
  const ended = alerts.filter((a) => a.endedAt);
  if (on.length) {
    const list = el('div', 'pa-list');
    for (const a of on) list.appendChild(alertRow(a, watchById.get(a.watchId), alerts));
    sec.appendChild(list);
  } else {
    sec.appendChild(el('p', 'alerts-empty', t(ended.length ? 'pa.alerts.noneOn' : 'pa.alerts.none')));
  }
  if (ended.length) sec.appendChild(endedFold(ended, watchById, rerender));
  return sec;
}

function alertRow(a, w, alerts = []) {
  const n = alertNumbers(a);
  const item = n.item || w?.product?.item || null;
  const unit = eventUnit(a, w);
  const row = el('article', `pa-alert${a.seen ? '' : ' is-new'}`);
  // A listing without a picture (a browser check, some flyers) shows the watch's.
  row.appendChild(thumb([a.image, ...watchPictures(w, alerts)], {
    icon: productIcon(w?.product?.name || a.name), load: w ? () => listingPictures(w.id) : null,
  }));
  const text = el('div', 'pa-alert-text');
  const l1 = el('p', 'pa-l1');
  l1.appendChild(el('span', `pa-tag pa-tag-${a.kind}`, t(`pa.kind.${a.kind}`)));
  l1.appendChild(bdi(a.name, 'pa-name'));
  text.appendChild(l1);
  const value = el('p', 'pa-value');
  value.appendChild(el('strong', null, perItem(n.value, unit)));
  value.append(` ${t('pa.at', { store: storeName(a.store) })}`);
  text.appendChild(value);
  const bits = [];
  if (n.price != null) bits.push(t('pa.pays', { price: money(n.price), pack: packText(n.pack, item) }));
  if (a.targetEach != null) bits.push(t('pa.targetIs', { price: perItem(a.targetEach, unit) }));
  if (n.checkedAt) bits.push(t(checkedLong(n.checkedAt) ? 'pa.alerts.lastChecked' : 'pa.alerts.onChecked', { date: fmtDate(n.checkedAt) }));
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

function endedFold(ended, watchById, rerender) {
  const fold = el('details', 'pa-ended');
  fold.appendChild(el('summary', 'pa-ended-title', t('pa.alerts.endedTitle', { count: ended.length })));
  fold.appendChild(el('p', 'pa-ended-hint', t('pa.alerts.endedHint')));
  const list = el('div', 'pa-list');
  const noted = new Set();
  for (const a of ended) {
    const w = watchById.get(a.watchId);
    const row = endedRow(a, w, rerender);
    // Watched again a moment ago: the note once per watch, the chip on all.
    const text = againNote(w);
    if (text) {
      showWatched(row, noted.has(w.id) ? null : text);
      noted.add(w.id);
    }
    list.appendChild(row);
  }
  fold.appendChild(list);
  // Open again after Watch again redrew the page.
  if (noted.size) fold.open = true;
  return fold;
}

function endedRow(a, w, rerender) {
  const unit = eventUnit(a, w);
  const row = el('article', 'pa-alert is-ended');
  row.dataset.watch = a.watchId || '';
  const text = el('div', 'pa-alert-text');
  const l1 = el('p', 'pa-l1');
  l1.appendChild(el('span', 'pa-tag pa-tag-ended', t('pa.alerts.endedTag')));
  l1.appendChild(bdi(a.name, 'pa-name'));
  text.appendChild(l1);
  const bits = [t('pa.alerts.was', { value: perItem(a.value, unit), store: storeName(a.store) }), fmtDate(a.observedAt)];
  // The old alerts were all filed as ended when they were raised.
  if (a.endedAt && a.endedAt !== a.observedAt) bits.push(t('pa.alerts.ended', { date: fmtDate(a.endedAt) }));
  text.appendChild(el('p', 'pa-l2', bits.filter(Boolean).join(' · ')));
  if (a.status === 'doubtful') text.appendChild(el('p', 'pa-doubt', t('pa.alerts.doubtful')));
  if (w?.status === 'paused') text.appendChild(el('p', 'pa-muted pa-again-paused', t('pa.alerts.endedPaused')));
  const acts = el('div', 'pa-actions');
  acts.appendChild(againButton(a, w, row, rerender));
  acts.appendChild(hideButton(a, row));
  text.appendChild(acts);
  row.appendChild(text);
  return row;
}

// --- "Watch again" on an ended alert ------------------------------------------------
// The owner, 2026-12-08: "i want add it to watch again". An ended alert's
// product is still on the watch list (deleting a watch deletes its alerts):
// Watch again checks the stores again now, the owner's browser reading Lulu,
// Carrefour and noon.com first as Check now does; a paused watch is resumed. The alert
// stays in the history: a new one comes when the price is back at the target.

// The watches watched again, and what their rows say, across a redraw.
const again = new Map(); // watch id -> { text, at }
const AGAIN_SHOWN_MS = 5 * 60 * 1000;
function againNote(w) {
  const x = w ? again.get(w.id) : null;
  return x && Date.now() - x.at < AGAIN_SHOWN_MS ? x.text : null;
}

// An ended alert's row once its watch is watched again: a chip in place of
// the button, and the note on one row.
function showWatched(row, text) {
  const acts = row.querySelector('.pa-actions');
  if (!acts) return;
  acts.querySelector('.pa-again')?.remove();
  if (!acts.querySelector('.pa-again-on')) acts.prepend(el('span', 'pa-again-on', t('pa.alerts.watching')));
  row.querySelector('.pa-again-paused')?.remove();
  row.querySelector('.pa-again-note')?.remove();
  if (text) acts.before(el('p', 'pa-again-note', text));
}

function againButton(a, w, row, rerender) {
  const b = button('pa-btn pa-again', t('pa.alerts.watchAgain'), async () => {
    // No watch (it cannot be: its alerts go with it): one from the listing.
    if (!w) {
      openWatchDialog({
        listing: { name: a.name, price: a.price, link: a.link, image: a.image, store: a.store },
        provider: a.store, onCreated: () => rerender?.(),
      });
      return;
    }
    const rows = [...document.querySelectorAll('#alerts-root .pa-alert.is-ended')].filter((r) => r.dataset.watch === w.id);
    if (!rows.includes(row)) rows.push(row);
    const buttons = rows.map((r) => r.querySelector('.pa-again')).filter(Boolean);
    for (const x of buttons) { x.disabled = true; x.textContent = t('pa.alerts.againChecking'); }
    row.querySelector('.pa-again-note')?.remove();
    const fail = (error) => {
      for (const x of buttons) { x.disabled = false; x.textContent = t('pa.alerts.watchAgain'); }
      row.querySelector('.pa-actions')?.before(el('p', 'pa-again-note is-error', error || t('pa.unreachable')));
    };
    const target = perItem(w.targetEach, unitOf(w.product));
    const paused = w.status === 'paused';
    let text;
    let news = false;
    if (paused) {
      // Resuming asks the engine to check within minutes. Lulu, Carrefour and
      // noon.com wait for Check now: read at once, the two checks could write over
      // each other's result.
      const res = await updatePriceAlert(w.id, { status: 'active' });
      if (!res || res.error) { fail(res?.error); return; }
      text = t('pa.alerts.againResumed', { target });
    } else {
      const found = relayKey() ? await checkWatchInBrowser(w).catch(() => null) : null;
      news = Boolean(found?.results?.some((r) => r.alerted?.length || r.asked?.length));
      const res = await checkPriceAlert(w.id);
      if (!res || (res.error && res.status !== 429)) { fail(res?.error); return; }
      text = t(res.error ? 'pa.alerts.againRecent' : 'pa.alerts.againOn', { target });
    }
    again.set(w.id, { text, at: Date.now() });
    // A resumed watch, or a new alert or question from the browser: the
    // whole page again (the card, the alert on top).
    if ((paused || news) && rerender) { rerender(); return; }
    rows.forEach((r) => showWatched(r, r === row ? text : null));
  });
  return b;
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
  for (const w of data.watches) list.appendChild(watchCard(w, rerender, data.alerts));
  sec.appendChild(list);
  return sec;
}

function watchCard(w, rerender, alerts = []) {
  const paused = w.status === 'paused';
  const card = el('article', `pa-watch ${paused ? 'is-paused' : STATE_CLASS[w.state] || 'is-watching'}`);
  const main = el('button', 'pa-watch-main');
  main.type = 'button';
  main.setAttribute('aria-expanded', 'false');
  main.appendChild(thumb(watchPictures(w, alerts), { icon: productIcon(w.product.name), load: () => listingPictures(w.id) }));
  const text = el('div', 'pa-watch-text');
  const l1 = el('p', 'pa-l1');
  l1.appendChild(bdi(w.product.name, 'pa-name'));
  if (w.product.item) l1.appendChild(el('span', 'pa-item', itemText(w.product.item)));
  text.appendChild(l1);
  const l2 = el('p', 'pa-l2');
  const best = w.best;
  if (best && best.value != null) {
    const b = el('span', 'pa-best', perItem(best.value, unitOf(w.product)));
    l2.appendChild(b);
    l2.append(` ${t('pa.at', { store: storeName(best.store) })}`);
  } else {
    l2.appendChild(el('span', 'pa-best pa-none', w.indexing ? t('pa.watch.indexing') : t('pa.watch.noPrice')));
  }
  l2.append(' · ');
  l2.appendChild(el('span', 'pa-target', t('pa.targetIs', { price: perItem(w.targetEach, unitOf(w.product)) })));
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
  // Drawn again after a browser check: open, with what the check found.
  if (reopen && reopen.id === w.id && Date.now() - reopen.at < 60000) {
    const { lines } = reopen;
    reopen = null;
    more.hidden = false;
    main.setAttribute('aria-expanded', 'true');
    watchDetails(w, more, rerender, lines);
  }
  return card;
}

// The watch to draw open after a browser check, and that check's lines.
let reopen = null;

async function watchDetails(w, more, rerender, lines = null) {
  const item = w.product.item;
  const unit = unitOf(w.product);
  const paused = w.status === 'paused';
  if (w.seeded) more.appendChild(el('p', 'pa-note', t('pa.watch.seeded')));

  // The best three listings now.
  const bestBox = el('div', 'pa-best3');
  bestBox.appendChild(el('h3', 'pa-h3', t('pa.watch.bestNow')));
  bestBox.appendChild(el('p', 'pa-muted', t('pa.loading')));
  more.appendChild(bestBox);

  // Per-store status. Lulu, Carrefour and noon.com refuse the engine, so their
  // browser chips say when the owner's own browser last read them (Check now),
  // not "blocks". Noon also keeps its own chip: the engine reads Noon Minutes.
  const stores = el('div', 'pa-stores');
  const browserBox = el('div', 'pa-browser');
  const paintStores = () => {
    stores.textContent = '';
    for (const [id, s] of Object.entries(w.stores || {})) {
      if (id.startsWith('browser:') || ENGINE_BLIND_STORES.includes(id)) continue;
      const label = id === 'flyers' ? t('pa.store.flyers') : id === 'minimarts' ? t('pa.store.minimarts') : storeName(id);
      const chip = el('span', `pa-store pa-store-${s.state}`, `${label} ${t(`pa.storeState.${s.state}`)}`);
      if (s.at) chip.title = fmtDate(s.at);
      stores.appendChild(chip);
    }
    for (const store of BROWSER_CHECK_STORES) {
      const s = w.stores?.[`browser:${store}`];
      if (s || !paused) stores.appendChild(browserChip(store, s));
    }
    browserBox.querySelector(':scope > .pa-browser-how')?.remove();
    if (!paused) browserBox.prepend(browserHow());
  };
  paintStores();
  if (lines) browserBox.appendChild(browserLines(lines));
  more.append(stores, browserBox);
  // The code typed or removed in the "use my browser" dialog.
  const onRelay = () => {
    if (stores.isConnected) paintStores();
    else window.removeEventListener('lsa:relay-changed', onRelay);
  };
  window.addEventListener('lsa:relay-changed', onRelay);

  // The target per kg, litre or piece (per item before), with what it comes
  // to for the product's own pack.
  const tgt = el('form', 'pa-target-form');
  const lab = el('label', 'wd-row');
  lab.appendChild(el('span', 'wd-label', w.product.basis
    ? t('pa.dialog.targetLabelPer', { basis: basisThe(w.product.basis) })
    : t('pa.dialog.targetLabel', { item: itemText(item) })));
  const input = document.createElement('input');
  input.type = 'number';
  input.inputMode = 'decimal';
  input.min = '0.01';
  input.className = 'wd-input';
  input.dir = 'ltr';
  // Any decimals: a target moved to per kg keeps four (6.00 a 185 g can is
  // 32.4324 a kg), and a 0.01 step would refuse it on Save.
  input.step = 'any';
  input.value = String(w.targetEach);
  lab.appendChild(input);
  tgt.appendChild(lab);
  const eq = el('p', 'wd-current');
  const pack = w.product.pack || 1;
  const upd = () => {
    const p = packPrice(Number(input.value), w.product);
    eq.textContent = p != null ? t('pa.dialog.packEq', { price: money(p), pack: packText(pack, item) }) : '';
  };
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
  if (w.product.basis && w.product.match) more.appendChild(ticksForm(w, rerender));

  if (w.checkedAt) more.appendChild(el('p', 'pa-muted', t('pa.watch.checked', { date: fmtDate(w.checkedAt) })));

  const acts = el('div', 'pa-actions');
  const pause = button('pa-btn', paused ? t('pa.watch.resume') : t('pa.watch.pause'), async () => {
    pause.disabled = true;
    await updatePriceAlert(w.id, { status: paused ? 'active' : 'paused' });
    rerender();
  });
  const check = button('pa-btn', t('pa.watch.check'), async () => {
    check.disabled = true;
    // Lulu, Carrefour and noon.com first, in the owner's own browser. The engine's own
    // check (within a minute) then starts from what they found: two judgings
    // of one watch at once would each write over the other's result.
    const found = relayKey() ? await browserCheck(w, browserBox) : null;
    const res = await checkPriceAlert(w.id);
    check.textContent = res.error ? (res.status === 429 ? t('pa.watch.checkWait') : res.error) : t('pa.watch.checkQueued');
    if (found) redrawWatch(w, more.closest('.pa-watch'), rerender, [...found, { state: res.error ? 'error' : 'info', text: check.textContent }]);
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
  for (const l of rows) bestBox.appendChild(listingLine(l, unit, item));
}

// The ticks of a watch, changed in place. Saving checks the stores again from
// a fresh start (nothing already there alerts) and asks the check again about
// what the brand or a variant decided; the owner's own answers stay.
function ticksForm(w, rerender) {
  const form = el('form', 'pa-ticks-form');
  const was = { brand: w.product.match.brand !== false, size: w.product.match.size === true, open: w.product.match.open || [] };
  const save = el('button', 'pa-btn', t('pa.tick.save'));
  save.type = 'submit';
  save.disabled = true;
  const ticks = ticksBox({ ...w.product, match: was }, () => { save.disabled = sameMatch(ticks.value(), was); });
  form.appendChild(ticks.node);
  form.appendChild(el('p', 'wd-hint', t('pa.tick.saveHint')));
  form.appendChild(save);
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const match = ticks.value();
    if (sameMatch(match, was)) return;
    save.disabled = true;
    const res = await updatePriceAlert(w.id, { match });
    if (!res || res.error) { save.disabled = false; form.appendChild(el('p', 'wd-error', res?.error || t('pa.unreachable'))); return; }
    rerender();
  });
  return form;
}

// --- Lulu, Carrefour, noon.com: the owner's own browser, on Check now -----------------
// They refuse the engine (priceAlertBrowser.js). Their chips say when
// the owner's browser last read them; Check now reads them again.

function browserChip(store, s, now = Date.now()) {
  const at = Date.parse(s?.at || '');
  // The store's Latin name is isolated: in Arabic the date's day would
  // otherwise join it ("8 ✓ Lulu ديسمبر").
  const vars = { store: `\u2068${browserStoreName(store)}\u2069`, date: fmtDate(s?.at) };
  if (Number.isFinite(at) && now - at <= BROWSER_FRESH_MS) return el('span', 'pa-store pa-store-ok', t('pa.browserChip.ok', vars));
  if (Number.isFinite(at)) return el('span', 'pa-store pa-store-partial', t('pa.browserChip.old', vars));
  return el('span', 'pa-store pa-store-idle', t(relayKey() ? 'pa.browserChip.press' : 'pa.browserChip.setup', vars));
}

// How the browser stores are checked, or the way to connect the browser.
function browserHow() {
  const box = el('div', 'pa-browser-how');
  const on = Boolean(relayKey());
  box.appendChild(el('p', 'pa-muted', t(on ? 'pa.browser.how' : 'pa.browser.setup')));
  if (!on) {
    const acts = el('div', 'pa-actions');
    acts.appendChild(button('pa-btn', t('relay.title'), () => openRelayDialog()));
    box.appendChild(acts);
  }
  return box;
}

function browserLines(lines) {
  const box = el('div', 'pa-browser-lines');
  for (const l of lines) box.appendChild(el('p', `pa-browser-line is-${l.state}`, l.text));
  return box;
}

// One store's line after a check.
export function browserResultText(r, name = browserStoreName(r.store)) {
  if (r.state === 'ok') {
    const c = r.counts || {};
    const bits = [t('pa.browser.read', { store: name, count: r.read })];
    if (c.match) bits.push(t('pa.browser.same', { count: c.match }));
    else if (!c.unsure && !c.waiting) bits.push(t('pa.browser.notThere'));
    if (c.unsure) bits.push(t('pa.browser.unsure', { count: c.unsure }));
    if (c.waiting) bits.push(t('pa.browser.waiting', { count: c.waiting }));
    if (r.alerted?.length) bits.push(t('pa.browser.alerted'));
    if (r.asked?.length) bits.push(t('pa.browser.asked'));
    return bits.join(' · ');
  }
  if (r.state === 'stopped') return `${name}: ${relayNote(r.store) || t('relay.state.error')}`;
  if (r.state === 'failed') return `${name}: ${t('pa.browser.failed')}`;
  return `${name}: ${r.error || t('pa.unreachable')}`;
}

// Check now with the browser code set: a line per store while the owner's
// browser reads it, then what came back. -> the lines, or null when no store
// was read (nothing changed, so the card stays as it is).
async function browserCheck(w, box) {
  box.querySelector(':scope > .pa-browser-lines')?.remove();
  const list = el('div', 'pa-browser-lines');
  const line = new Map();
  for (const store of BROWSER_CHECK_STORES) {
    const p = el('p', 'pa-browser-line is-reading', t('pa.browser.reading', { store: browserStoreName(store) }));
    line.set(store, p);
    list.appendChild(p);
  }
  box.appendChild(list);
  const out = await checkWatchInBrowser(w, {
    onStore: (r) => {
      const p = line.get(r.store);
      p.className = `pa-browser-line is-${r.state}`;
      p.textContent = browserResultText(r);
    },
  });
  if (out.error) {
    list.textContent = '';
    list.appendChild(el('p', 'pa-browser-line is-error', out.error));
    return null;
  }
  if (!out.results.some((r) => r.state === 'ok')) return null;
  return out.results.map((r) => ({ state: r.state, text: browserResultText(r), news: r.alerted?.length > 0 || r.asked?.length > 0 }));
}

// After a browser check that read something: the watch drawn again from the
// engine, open, with the check's lines, and the alerts above it with today's
// readings. A new alert or question redraws the whole page: it shows at the
// top. Otherwise the page stays where it is.
async function redrawWatch(w, card, rerender, lines) {
  reopen = { id: w.id, lines, at: Date.now() };
  if (lines.some((l) => l.news)) {
    rerender();
    return;
  }
  const data = await priceAlerts();
  const fresh = data?.watches?.find((x) => x.id === w.id);
  if (!fresh || !card?.isConnected) {
    reopen = null;
    return;
  }
  const sec = document.querySelector('#alerts-root .pa-alerts');
  if (sec && Array.isArray(data.alerts)) sec.replaceWith(alertsSection(data.alerts, new Map(data.watches.map((x) => [x.id, x])), rerender));
  card.replaceWith(watchCard(fresh, rerender, data.alerts));
}

function listingLine(l, unit, item) {
  const line = el('div', 'pa-line');
  const top = el('p', 'pa-line-top');
  top.appendChild(el('strong', null, perItem(l.value, unit)));
  top.append(` ${t('pa.at', { store: storeName(l.store) })}`);
  if (l.source === 'flyer' || l.source === 'browser') top.appendChild(el('span', 'pa-src', t(l.source === 'flyer' ? 'pa.store.flyer' : 'pa.store.browserSrc')));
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
  if (l.source === 'flyer' || l.source === 'browser') top.appendChild(el('span', 'pa-src', t(l.source === 'flyer' ? 'pa.store.flyer' : 'pa.store.browserSrc')));
  if (l.value != null) { top.append(' '); top.appendChild(el('strong', null, perItem(l.value, unitOf(w.product)))); }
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
