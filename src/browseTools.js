// browseTools.js — the controls the Browse lists share: departments, stores,
// the order, and grid or list. Each returns its node; the page owns the state.

import { el } from './marketplace.js';
import { ENGINE_STORES, loadBrochures, isActiveBrochure } from './brochure.js';
import { storeIcon } from './storeIdentity.js';
import { profileGet, profileSet } from './profile.js';
import { canGoBack } from './pageMemory.js';
import { ICONS } from './uiIcons.js';
import { t, getLang } from './i18n.js';

// The engine's departments, held here too so the filters can be drawn before
// the market summary answers. `tint` colours the tile behind the icon.
export const DEPARTMENTS = [
  { id: 'fresh', icon: '🥬', tint: 130, en: 'Fresh Food', ar: 'الطازج' },
  { id: 'dairy-eggs', icon: '🥛', tint: 205, en: 'Dairy & Eggs', ar: 'الألبان والبيض' },
  { id: 'beverages', icon: '🧃', tint: 25, en: 'Beverages', ar: 'المشروبات' },
  { id: 'pantry', icon: '🍚', tint: 45, en: 'Food Cupboard', ar: 'البقالة' },
  { id: 'snacks-sweets', icon: '🍫', tint: 330, en: 'Snacks & Sweets', ar: 'الحلويات والتسالي' },
  { id: 'bakery', icon: '🥖', tint: 35, en: 'Bakery', ar: 'المخبوزات' },
  { id: 'frozen', icon: '🧊', tint: 195, en: 'Frozen', ar: 'المجمدات' },
  { id: 'baby', icon: '🍼', tint: 290, en: 'Baby', ar: 'الطفل' },
  { id: 'beauty-health', icon: '🧴', tint: 310, en: 'Beauty & Health', ar: 'الجمال والصحة' },
  { id: 'household', icon: '🧺', tint: 165, en: 'Household', ar: 'المنزل والتنظيف' },
  { id: 'home-electronics', icon: '📺', tint: 235, en: 'Home & Electronics', ar: 'الأجهزة والمزيد' },
  { id: 'more', icon: '🛒', tint: 220, en: 'More', ar: 'المزيد' },
];
export const DEPT_BY_ID = new Map(DEPARTMENTS.map((d) => [d.id, d]));

// Canonical names come in both languages (our own words, not a store's).
export const nodeName = (node) => (getLang() === 'ar' ? node.ar || node.en : node.en || node.ar);

/* --- the way out ---------------------------------------------------------------- */

// Back to where the shopper was, at the place they left; on a page opened from
// a link, to `home`.
export function backButton(home = '#/browse') {
  const link = el('a', 'page-back');
  link.href = home;
  link.innerHTML = ICONS.back;
  link.title = t('nav.back');
  link.setAttribute('aria-label', link.title);
  link.addEventListener('click', (e) => {
    if (!canGoBack()) return;
    e.preventDefault();
    history.back();
  });
  return link;
}

/* --- a scrolling row of choices, one active ---------------------------------- */

export function choiceRow({ label, items, active, onPick, cls = '' }) {
  const row = el('div', `pick-row${cls ? ` ${cls}` : ''}`);
  row.setAttribute('role', 'group');
  row.setAttribute('aria-label', label);
  const buttons = new Map();
  const paint = (id) => {
    for (const [key, btn] of buttons) {
      const on = key === id;
      btn.classList.toggle('is-active', on);
      btn.setAttribute('aria-pressed', String(on));
    }
  };
  const reveal = (id, smooth) => {
    const btn = buttons.get(id);
    if (!btn || !row.isConnected) return;
    const left = btn.offsetLeft - (row.clientWidth - btn.offsetWidth) / 2;
    row.scrollTo({ left, behavior: smooth ? 'smooth' : 'auto' });
  };
  for (const item of items) {
    const btn = el('button', 'pick');
    btn.type = 'button';
    if (item.icon) {
      const glyph = el('span', 'pick-icon', item.icon);
      glyph.setAttribute('aria-hidden', 'true');
      btn.appendChild(glyph);
    }
    const text = el('span', null, item.text);
    text.dir = 'auto';
    btn.appendChild(text);
    btn.addEventListener('click', () => {
      if (btn.classList.contains('is-active')) return;
      paint(item.id);
      reveal(item.id, true);
      onPick(item.id);
    });
    buttons.set(item.id, btn);
    row.appendChild(btn);
  }
  paint(active);
  if (active !== items[0]?.id) requestAnimationFrame(() => reveal(active, false)); // the first one is in sight
  row.pick = (id) => { paint(id); reveal(id, true); };
  return row;
}

export function departmentRow({ active = '', onPick, icon = '🔥' }) {
  return choiceRow({
    label: t('browse.departments'),
    active,
    onPick,
    cls: 'pick-depts',
    items: [
      { id: '', icon, text: t('browse.allAisle') },
      ...DEPARTMENTS.map((d) => ({ id: d.id, icon: d.icon, text: nodeName(d) })),
    ],
  });
}

/* --- the shopper's stores ----------------------------------------------------- */

// The stores the shopper goes to: kept, and used by every Browse list until
// changed. None chosen means every store.
const STORES_KEY = 'browse.stores';
const known = new Set(ENGINE_STORES.map((s) => s.id));
export function myStores() {
  const saved = profileGet(STORES_KEY, []);
  return Array.isArray(saved) ? saved.filter((id) => known.has(id)) : [];
}
export const setMyStores = (ids) => profileSet(STORES_KEY, ids);

// Stores with a flyer running today (one read the app makes anyway); the last
// answer is kept so the row is right from the first frame.
const LIVE_KEY = 'browse.liveStores';
export async function liveStores() {
  const byStore = await loadBrochures();
  const live = ENGINE_STORES.filter((s) => (byStore[`${s.id}:central`] || []).some(isActiveBrochure)).map((s) => s.id);
  if (live.length) profileSet(LIVE_KEY, live);
  return live;
}

export function storePicker({ onChange }) {
  const row = el('div', 'pick-row pick-stores');
  row.setAttribute('role', 'group');
  row.setAttribute('aria-label', t('stores.pick'));
  const chosen = new Set(myStores());

  const all = el('button', 'pick', t('browse.allStores'));
  all.type = 'button';
  const buttons = new Map();
  const paint = () => {
    all.classList.toggle('is-active', !chosen.size);
    all.setAttribute('aria-pressed', String(!chosen.size));
    row.classList.toggle('has-choice', chosen.size > 0);
    for (const [id, btn] of buttons) {
      btn.classList.toggle('is-active', chosen.has(id));
      btn.setAttribute('aria-pressed', String(chosen.has(id)));
    }
  };
  const changed = () => {
    paint();
    const ids = ENGINE_STORES.map((s) => s.id).filter((id) => chosen.has(id));
    setMyStores(ids);
    onChange(ids);
  };
  all.addEventListener('click', () => {
    if (!chosen.size) return;
    chosen.clear();
    changed();
  });

  function draw(liveIds) {
    buttons.clear();
    const live = new Set(liveIds);
    const list = ENGINE_STORES.filter((s) => live.has(s.id) || chosen.has(s.id));
    // The shopper's own stores first, so the choice is in view on every visit.
    list.sort((a, b) => Number(chosen.has(b.id)) - Number(chosen.has(a.id)));
    row.replaceChildren(all, ...list.map((store) => {
      const btn = el('button', 'pick-store');
      btn.type = 'button';
      btn.title = store.label;
      btn.setAttribute('aria-label', store.label);
      btn.appendChild(storeIcon(store.id, true));
      btn.addEventListener('click', () => {
        if (chosen.has(store.id)) chosen.delete(store.id);
        else chosen.add(store.id);
        changed();
      });
      buttons.set(store.id, btn);
      return btn;
    }));
    paint();
  }
  const saved = profileGet(LIVE_KEY, null);
  const first = Array.isArray(saved) && saved.length ? saved : ENGINE_STORES.map((s) => s.id);
  draw(first);
  liveStores().then((live) => {
    if (live.length && live.join() !== first.join() && row.isConnected) draw(live);
  });
  row.clear = () => all.click();
  return row;
}

/* --- the order, and grid or list ------------------------------------------------ */

export function sortBar({ options, active, onPick }) {
  const bar = el('div', 'seg');
  bar.setAttribute('role', 'group');
  bar.setAttribute('aria-label', t('sort.label'));
  const buttons = options.map(({ id, text }) => {
    const btn = el('button', 'seg-btn', text);
    btn.type = 'button';
    btn.dataset.id = id;
    btn.addEventListener('click', () => {
      if (btn.classList.contains('is-active')) return;
      paint(id);
      onPick(id);
    });
    return btn;
  });
  const paint = (id) => {
    for (const btn of buttons) {
      const on = btn.dataset.id === id;
      btn.classList.toggle('is-active', on);
      btn.setAttribute('aria-pressed', String(on));
    }
  };
  bar.append(...buttons);
  paint(active);
  return bar;
}

const VIEW_KEY = 'browse.view';
export const savedView = () => (profileGet(VIEW_KEY, 'grid') === 'list' ? 'list' : 'grid');
export function viewToggle({ onChange }) {
  const btn = el('button', 'view-toggle');
  btn.type = 'button';
  const paint = (view) => {
    // The icon shows what a tap switches to.
    btn.innerHTML = view === 'list' ? ICONS.grid : ICONS.list;
    btn.title = t(view === 'list' ? 'view.toGrid' : 'view.toList');
    btn.setAttribute('aria-label', btn.title);
  };
  let view = savedView();
  paint(view);
  btn.addEventListener('click', () => {
    view = view === 'list' ? 'grid' : 'list';
    profileSet(VIEW_KEY, view);
    paint(view);
    onChange(view);
  });
  return btn;
}
