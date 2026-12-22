// uiIcons.js — the small line icons the Browse screens share, drawn in the same
// weight as the tab bar's. Markup only, so nothing loads over the network.

const icon = (paths, size = 18, extra = '') =>
  `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"${extra}>${paths}</svg>`;

export const ICONS = {
  bell: icon('<path d="M18 9a6 6 0 1 0-12 0c0 5-2 6-2 6h16s-2-1-2-6"/><path d="M10.3 19a2 2 0 0 0 3.4 0"/>', 16),
  plus: icon('<path d="M12 5v14M5 12h14"/>', 20),
  check: icon('<path d="M4.5 12.5l5 5L19.5 7"/>', 20),
  grid: icon('<rect x="4" y="4" width="6.5" height="6.5" rx="1.6"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.6"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.6"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.6"/>', 17),
  list: icon('<path d="M9 6h11M9 12h11M9 18h11"/><path d="M4.5 6h.01M4.5 12h.01M4.5 18h.01" stroke-width="3"/>', 17),
  search: icon('<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.6-3.6"/>', 18),
  back: icon('<path d="M15 5l-7 7 7 7"/>', 20),
  forward: icon('<path d="M9 5l7 7-7 7"/>', 18),
  close: icon('<path d="M6 6l12 12M18 6L6 18"/>', 16),
  up: icon('<path d="M12 19V5M6 11l6-6 6 6"/>', 20),
  clock: icon('<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>', 17),
  star: icon('<path d="M12 3.6l2.6 5.3 5.8.8-4.2 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8L3.6 9.7l5.8-.8z"/>', 18),
  share: icon('<path d="M12 15V3"/><path d="M7.5 7.5L12 3l4.5 4.5"/><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/>', 16),
};
