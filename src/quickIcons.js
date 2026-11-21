// quickIcons.js — icons for quick-add items that have no emoji of their own
// (owner, 2026-11-21: "appropriate fruits icons … if it is unavailable find
// another way"). Small flat drawings in the emoji style, sized 1em so they sit
// in text exactly where an emoji would. An item names one as "svg:<name>";
// anything else is plain text (an emoji).
//
// No ids, gradients or clip paths: the same drawing repeats on one page, and
// a hidden copy must never break a visible one.

const svg = (body) =>
  `<svg class="qa-svg" viewBox="0 0 32 32" width="1em" height="1em" aria-hidden="true" focusable="false">${body}</svg>`;
const shine = (cx, cy, rx, ry) => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="#fff" opacity=".3"/>`;
const stem = (d, color = '#6b4a2a', width = 1.6) =>
  `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round"/>`;

// One date, long and oval: brown and soft at the ripe tip, still yellow toward
// the cap — rutab ripens from the tip up.
const date = (cx, cy, turn) => {
  const rx = 3.4;
  const ry = 8;
  const k = 1.5; // where yellow meets brown, below the middle
  const half = +(rx * Math.sqrt(1 - (k * k) / (ry * ry))).toFixed(2);
  return (
    `<g transform="rotate(${turn} ${cx} ${cy})">` +
    `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="#7a3e17"/>` +
    `<path d="M${cx - half} ${cy + k}A${rx} ${ry} 0 1 1 ${cx + half} ${cy + k}Z" fill="#e9b44c"/>` +
    `<path d="M${cx - 1.3} ${cy - ry + 0.4}h2.6v1.3h-2.6z" fill="#b8862a"/>` +
    `<ellipse cx="${cx - 1.2}" cy="${cy - 2.5}" rx=".8" ry="2.6" fill="#fff" opacity=".4"/></g>`
  );
};

const ICONS = new Map([
  ['pomegranate', svg(
    '<path d="M12 10 11.2 4.2 13.8 6.6 16 3 18.2 6.6 20.8 4.2 20 10Z" fill="#a61b2e"/>' +
    '<circle cx="16" cy="19" r="11" fill="#d62839"/>' +
    '<path d="M12.2 9.4h7.6v2.4h-7.6z" fill="#a61b2e"/>' +
    shine(11.2, 15.5, 2.6, 4),
  )],
  ['apricot', svg(
    '<circle cx="16" cy="18.5" r="11" fill="#f5a142"/>' +
    '<ellipse cx="20.5" cy="21" rx="6" ry="6.5" fill="#ef6c35" opacity=".32"/>' +
    '<path d="M16 8.2c-3 4.5-3.2 13.5-.4 21" fill="none" stroke="#d27a25" stroke-width="1.3" stroke-linecap="round" opacity=".8"/>' +
    stem('M16 8.5 17.2 4') +
    '<path d="M17.4 5.6c2.2-2.6 6-2.8 8-1.4-1.6 2.6-5.2 3.4-8 1.4Z" fill="#5fa83a"/>' +
    shine(11, 14.5, 2.4, 3.6),
  )],
  ['plum', svg(
    '<ellipse cx="16" cy="18.5" rx="10.5" ry="11.5" fill="#5b2f86"/>' +
    '<path d="M16 7.2c2.6 5 2.8 14.5.2 22.6" fill="none" stroke="#3f1d63" stroke-width="1.3" stroke-linecap="round" opacity=".8"/>' +
    stem('M16 7.5 15 3.5') +
    shine(11.5, 14.5, 2.4, 4),
  )],
  ['fig', svg(
    '<path d="M16 5c-2 4.5-9.5 8.5-9.5 15.5C6.5 26 10.8 30 16 30s9.5-4 9.5-9.5C25.5 13.5 18 9.5 16 5Z" fill="#7d3c63"/>' +
    '<path d="M16 9.5c-1.5 6-1.5 14 0 19.5M12 13c-2.6 5-2.8 11 .4 15.6M20 13c2.6 5 2.8 11-.4 15.6" fill="none" stroke="#5e2749" stroke-width="1" opacity=".6"/>' +
    stem('M16 5.5 16.6 2.5', '#5f8a3a', 2) +
    stem('M14.6 6.2h2.8', '#5f8a3a', 1.6) +
    shine(11.6, 18, 2.2, 4),
  )],
  ['guava', svg(
    '<circle cx="16" cy="17" r="12.5" fill="#86bf3e"/>' +
    '<circle cx="16" cy="17" r="10.2" fill="#f7b2b9"/>' +
    '<circle cx="16" cy="17" r="5.8" fill="#f07a8a"/>' +
    '<g fill="#f6dd8a"><circle cx="13.5" cy="15.5" r=".9"/><circle cx="18" cy="14.8" r=".9"/><circle cx="16" cy="19.6" r=".9"/>' +
    '<circle cx="12.9" cy="19" r=".8"/><circle cx="19.2" cy="18.6" r=".8"/><circle cx="15.8" cy="13.3" r=".7"/></g>' +
    stem('M16 4.5 16.8 1.8', '#5f7a2a', 1.6),
  )],
  ['rutab', svg(
    '<path d="M16 2.5C14.6 6 13 9 12.4 12.4M16 2.5V14.6M16 2.5c1.4 3.5 3 6.5 3.6 9.9" fill="none" stroke="#c9a227" stroke-width="1.3" stroke-linecap="round"/>' +
    date(10.5, 20, 14) + date(21.5, 20, -14) + date(16, 22.5, 0),
  )],
  ['mandarin', svg(
    '<ellipse cx="16" cy="19.5" rx="11.5" ry="9.8" fill="#f78b1f"/>' +
    '<path d="M15.2 10.2c-1.4-3.4-5.4-4.6-8.2-3.4 1.2 3 5 4.8 8.2 3.4Z" fill="#4c9a2a"/>' +
    '<path d="M16.8 10.2c1.6-3 5.2-4 7.8-2.8-1.3 2.8-4.8 4.2-7.8 2.8Z" fill="#62b236"/>' +
    '<circle cx="16" cy="10.2" r="1.2" fill="#3d7a22"/>' +
    shine(11, 16.5, 3, 2.6),
  )],
]);

export const hasDrawnIcon = (icon) => typeof icon === 'string' && icon.startsWith('svg:') && ICONS.has(icon.slice(4));

const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) =>
    c === '&' ? '&amp;' : c === '<' ? '&lt;' : c === '>' ? '&gt;' : c === '"' ? '&quot;' : '&#39;',
  );

// The icon as HTML: the drawing for "svg:<name>", else the text, escaped.
export function iconHtml(icon) {
  return hasDrawnIcon(icon) ? ICONS.get(icon.slice(4)) : esc(icon);
}

// The icon in a new <span class=…>.
export function iconNode(icon, className) {
  const span = document.createElement('span');
  if (className) span.className = className;
  span.setAttribute('aria-hidden', 'true');
  span.innerHTML = iconHtml(icon);
  return span;
}
