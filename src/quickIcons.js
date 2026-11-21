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

// --- shared pieces for packaged goods ------------------------------------------
const LINE = ' stroke="#c7d3e3" stroke-width="1"'; // an outline for white parts
// The foam tray fresh meat and chicken come on.
const tray = (fill = '#cfe0f1') => `<rect x="2.5" y="19" width="27" height="9" rx="3" fill="${fill}"/>`;
// A snowflake badge: frozen.
const snow = (x, y, r = 3) => {
  const n = (v) => +v.toFixed(2);
  return `<circle cx="${x}" cy="${y}" r="${n(r + 1.2)}" fill="#fff"/>` +
    `<path d="M${x} ${n(y - r)}v${n(2 * r)}M${n(x - r * 0.87)} ${n(y - r / 2)}l${n(r * 1.73)} ${r}` +
    `M${n(x - r * 0.87)} ${n(y + r / 2)}l${n(r * 1.73)} ${-r}" ` +
    'fill="none" stroke="#3b9ad9" stroke-width="1.2" stroke-linecap="round"/>';
};
// A round-shouldered bottle with a screw cap and a label band.
const bottle = ({ body, cap, label, outline = false }) =>
  `<rect x="12.5" y="2.5" width="7" height="4.2" rx="1" fill="${cap}"/>` +
  `<path d="M13 6.5h6v1.5c2.6 1 4.5 3.2 4.5 6V28a2 2 0 0 1-2 2h-11a2 2 0 0 1-2-2V14c0-2.8 1.9-5 4.5-6Z" fill="${body}"${outline ? LINE : ''}/>` +
  (label ? `<path d="M8.5 17h15v7h-15z" fill="${label}"/>` : '');
// A straight jar with a wide lid.
const jar = ({ lid, body, band, outline = false }) =>
  `<path d="M8.5 11h15v15.5a3 3 0 0 1-3 3h-9a3 3 0 0 1-3-3Z" fill="${body}"${outline ? LINE : ''}/>` +
  (band ? `<rect x="8.5" y="16" width="15" height="7.5" fill="${band}"/>` : '') +
  `<rect x="7.5" y="6.5" width="17" height="5" rx="1.5" fill="${lid}"/>`;
// A food tin: x/width and top/bottom set its shape.
const tin = ({ x = 9, w = 14, top = 7, bottom = 29, label, band }) =>
  `<rect x="${x}" y="${top}" width="${w}" height="${bottom - top}" rx="2" fill="#cfd6de"/>` +
  `<rect x="${x}" y="${band[0]}" width="${w}" height="${band[1] - band[0]}" fill="${label}"/>` +
  `<ellipse cx="${x + w / 2}" cy="${top}" rx="${w / 2}" ry="2.2" fill="#eef1f5"/>`;
// A whole chicken, plucked (fresh on its tray, or frozen).
const chicken = (skin = '#f2c4a0', leg = '#e3a57c') =>
  // Drumsticks out to the sides, bone ends showing; a breast-bone line down
  // the middle and the wings at the sides — never a face.
  `<path d="M11.5 16 6.6 9.4M20.5 16l4.9-6.6" fill="none" stroke="${leg}" stroke-width="5" stroke-linecap="round"/>` +
  '<path d="M6.6 9.4 4.6 6.6M25.4 9.4l2-2.8" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round"/>' +
  '<circle cx="3.7" cy="6.4" r="1.2" fill="#fff"/><circle cx="4.8" cy="5.4" r="1.2" fill="#fff"/>' +
  '<circle cx="28.3" cy="6.4" r="1.2" fill="#fff"/><circle cx="27.2" cy="5.4" r="1.2" fill="#fff"/>' +
  `<path d="M4.5 21c0-5.4 5-9.4 11.5-9.4S27.5 15.6 27.5 21c0 4.2-5 7-11.5 7S4.5 25.2 4.5 21Z" fill="${skin}"/>` +
  `<path d="M5.4 19.6c1.4 3.4 3.6 5 6 5.6M26.6 19.6c-1.4 3.4-3.6 5-6 5.6" fill="none" stroke="${leg}" stroke-width="1.4" stroke-linecap="round"/>` +
  `<path d="M16 13.6v10.6" stroke="${leg}" stroke-width="1.2" stroke-linecap="round" opacity=".7"/>` +
  shine(11.4, 17, 2.6, 1.8);
// A drop (milk, water, oil).
const drop = (x, y, s, fill) => {
  const n = (v) => +(v * s).toFixed(2);
  return `<path d="M${x} ${y}c-${n(1.6)} ${n(2)}-${n(2.4)} ${n(3.2)}-${n(2.4)} ${n(4.2)}a${n(2.4)} ${n(2.4)} 0 0 0 ${n(4.8)} 0` +
    `c0-${n(1)}-${n(0.8)}-${n(2.2)}-${n(2.4)}-${n(4.2)}Z" fill="${fill}"/>`;
};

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

  // --- fresh: meat and chicken (2026-11-22: "do the rest") -------------------
  ['whole-chicken', svg(tray() + chicken())],
  ['chicken-breast', svg(
    tray() +
    '<path d="M4.5 21.5c.6-5 5.4-8.6 10.6-8 3.2.4 4 3.4 1.8 5.6-3 3-8.6 6-12.4 2.4Z" fill="#f2a597"/>' +
    '<path d="M14.5 22.5c1.2-4.8 6.4-7.6 10.6-6.6 2.8.7 3.2 3.6 1 5.6-3.2 2.8-8.8 4.6-11.6 1Z" fill="#f7bdb0"/>' +
    shine(9, 17.5, 2.4, 1.2) + shine(20, 18.8, 2.2, 1.1),
  )],
  ['minced-meat', svg(
    tray() +
    '<path d="M5 22.5c0-5 5-8.4 11-8.4s11 3.4 11 8.4c0 2.4-5 3.4-11 3.4S5 24.9 5 22.5Z" fill="#c43f3a"/>' +
    '<path d="M8.6 20.6c.9.8 1.9.8 2.8 0M14.4 17.8c.9.8 1.9.8 2.8 0M20.2 20.2c.9.8 1.9.8 2.8 0M11.4 23.4c.9.8 1.9.8 2.8 0M17.4 23c.9.8 1.9.8 2.8 0M17.6 20.4c.9.8 1.9.8 2.8 0" fill="none" stroke="#ec8a80" stroke-width="1.1" stroke-linecap="round"/>',
  )],

  // --- dairy ------------------------------------------------------------------
  ['long-life-milk', svg(
    '<path d="M9 9.5 11 5h10l2 4.5Z" fill="#dfe7f2"/>' +
    `<rect x="9" y="9.5" width="14" height="20" rx="1.5" fill="#fff"${LINE}/>` +
    '<rect x="9" y="15" width="14" height="9" fill="#2f74d0"/>' +
    drop(16, 16.6, 1, '#fff') +
    '<rect x="17.6" y="2.6" width="3.4" height="3.2" rx=".8" fill="#2f74d0"/>',
  )],
  ['laban', svg(bottle({ body: '#fff', cap: '#3aa357', label: '#3aa357', outline: true }) + drop(16, 18, 0.9, '#fff'))],
  ['yogurt', svg(
    `<path d="M7.5 11.5h17l-1.8 16.2a2 2 0 0 1-2 1.8h-9.4a2 2 0 0 1-2-1.8Z" fill="#fff"${LINE}/>` +
    '<path d="M8.6 17h14.8l-.6 5.6H9.2Z" fill="#9cc6f2"/>' +
    '<rect x="5.5" y="8" width="21" height="4" rx="1.6" fill="#2f74d0"/>',
  )],
  ['labneh', svg(
    '<path d="M6 17c1-4.6 5.4-7.2 10-7.2s9 2.6 10 7.2Z" fill="#fbf7ee" stroke="#e5dcc7" stroke-width=".8"/>' +
    '<path d="M11 14.4c2.2-1.6 6.4-1.8 9 0" fill="none" stroke="#e5b63a" stroke-width="1.5" stroke-linecap="round"/>' +
    '<path d="M17.4 10.6c1.6-1.8 4-2 5.4-1.2-1 1.8-3.4 2.4-5.4 1.2Z" fill="#4c9a2a"/>' +
    '<path d="M3.5 17h25c0 6.6-5.6 11.5-12.5 11.5S3.5 23.6 3.5 17Z" fill="#6f9fd6"/>' +
    '<path d="M6.6 20.5c2.4 3.4 5.8 5 9.4 5" fill="none" stroke="#fff" stroke-width="1.2" stroke-linecap="round" opacity=".5"/>',
  )],
  ['cream-cheese', svg(jar({ lid: '#2f74d0', body: '#fff', band: '#9cc6f2', outline: true }) +
    '<path d="M12.5 21.6c1.4-2.4 5.6-2.4 7 0Z" fill="#fff"/>')],
  ['cream', svg(
    '<rect x="5" y="13" width="22" height="15" rx="2.5" fill="#cfd6de"/>' +
    '<rect x="5" y="16" width="22" height="9" fill="#d9363e"/>' +
    '<ellipse cx="16" cy="13" rx="11" ry="2.8" fill="#eef1f5"/>' +
    // A dollop of cream on the label.
    '<path d="M11.4 23.4c-1.8 0-2.6-1.8-1.4-3 0-1.8 2-2.8 3.4-1.8.8-1.8 3.6-2 4.6 0 1.6-.8 3.4.4 3.2 2.2 1.4 1 .8 2.6-.8 2.6Z" fill="#fff"/>',
  )],
  ['milk-powder', svg(
    '<rect x="7.5" y="9" width="17" height="20.5" rx="2" fill="#2f74d0"/>' +
    '<rect x="7" y="5" width="18" height="4.6" rx="1.5" fill="#f2c230"/>' +
    '<circle cx="16" cy="19.5" r="5.2" fill="#fff"/>' +
    '<path d="M14 16.6h4l-.5 5.8h-3Z" fill="#9cc6f2"/>' +
    shine(10.5, 14, 1.2, 3),
  )],

  // --- beverages --------------------------------------------------------------
  ['water', svg(bottle({ body: '#cfe8fb', cap: '#2f74d0', label: '#2f74d0' }) + drop(16, 18, 0.9, '#fff') +
    '<path d="M9.5 26.5h13M9.5 13.5h13" stroke="#a9d2f2" stroke-width="1"/>')],
  ['arabic-coffee', svg(
    // A dallah: the Arabic coffee pot.
    '<path d="M9.6 20.5C6 18.5 4.6 14.6 3.6 10.6" fill="none" stroke="#c4922a" stroke-width="2.2" stroke-linecap="round"/>' +
    '<path d="M2 10.8 4.8 9.4l-.3 2.8Z" fill="#c4922a"/>' +
    '<path d="M23.4 14c4.2 1 5.2 6.2 1.6 10" fill="none" stroke="#c4922a" stroke-width="2" stroke-linecap="round"/>' +
    '<path d="M11 13c-3 3-4 7-4 10 0 3 2.5 5.5 6 5.5h6c3.5 0 6-2.5 6-5.5 0-3-1-7-4-10Z" fill="#d8a531"/>' +
    '<path d="M12 13.2h8l-1-4.2h-6Z" fill="#c4922a"/>' +
    '<path d="M12.6 9.2c0-2.6 1.5-4.2 3.4-4.2s3.4 1.6 3.4 4.2Z" fill="#e1b443"/>' +
    '<circle cx="16" cy="3.8" r="1.3" fill="#c4922a"/>' +
    shine(12, 20, 1.8, 3.6),
  )],
  ['malt-drink', svg(
    '<rect x="9" y="5" width="14" height="24.5" rx="3" fill="#b8741f"/>' +
    '<rect x="10" y="3.8" width="12" height="2.6" rx="1" fill="#cfd6de"/>' +
    '<rect x="10" y="28" width="12" height="2" rx="1" fill="#cfd6de"/>' +
    '<path d="M16 25V11.5" stroke="#f3d27a" stroke-width="1.1" stroke-linecap="round"/>' +
    '<g fill="#f3d27a">' +
    [13, 16.4, 19.8].map((y) =>
      `<ellipse cx="14.6" cy="${y}" rx="1.1" ry="1.9" transform="rotate(-30 14.6 ${y})"/>` +
      `<ellipse cx="17.4" cy="${y}" rx="1.1" ry="1.9" transform="rotate(30 17.4 ${y})"/>`).join('') +
    '</g>' + shine(11.4, 12, 1, 4),
  )],

  // --- food cupboard ----------------------------------------------------------
  ['sugar', svg(
    // Three sugar cubes.
    [[10, 10], [5, 19], [15, 19]].map(([x, y]) =>
      `<path d="M${x} ${y}l3-3h9l-3 3Z" fill="#eef3f9" stroke="#b9c6d6" stroke-width=".8" stroke-linejoin="round"/>` +
      `<path d="M${x + 9} ${y}l3-3v9l-3 3Z" fill="#d9e2ee" stroke="#b9c6d6" stroke-width=".8" stroke-linejoin="round"/>` +
      `<rect x="${x}" y="${y}" width="9" height="9" fill="#fff" stroke="#b9c6d6" stroke-width=".8"/>`).join(''),
  )],
  ['flour', svg(
    '<path d="M9 9c-2 4-3 9-3 13 0 4.5 4 7.5 10 7.5s10-3 10-7.5c0-4-1-9-3-13Z" fill="#f4ead8" stroke="#e0d0b2" stroke-width=".8"/>' +
    '<path d="M10 9c2-1.6 10-1.6 12 0l1.5-3.5c-4-1.4-11-1.4-15 0Z" fill="#e6d6b8"/>' +
    '<path d="M9.5 9.2h13" stroke="#b8864a" stroke-width="1.3" stroke-linecap="round"/>' +
    '<path d="M16 26V15.5" stroke="#d4a44a" stroke-width="1.1" stroke-linecap="round"/>' +
    '<g fill="#d4a44a">' +
    [17, 20, 23].map((y) =>
      `<ellipse cx="14.7" cy="${y}" rx="1" ry="1.8" transform="rotate(-30 14.7 ${y})"/>` +
      `<ellipse cx="17.3" cy="${y}" rx="1" ry="1.8" transform="rotate(30 17.3 ${y})"/>`).join('') +
    '</g>',
  )],
  ['cooking-oil', svg(bottle({ body: '#f5cf3a', cap: '#e2453c', label: '#fff' }) +
    '<circle cx="16" cy="20.5" r="2.7" fill="#f2a92c"/><circle cx="16" cy="20.5" r="1.2" fill="#7a4a1e"/>' +
    shine(11, 13.5, 1, 2.6))],
  ['olive-oil', svg(
    '<rect x="13.6" y="1.5" width="4.8" height="3.2" rx=".8" fill="#c4922a"/>' +
    '<path d="M14 4.5h4V9c2.6 1.2 4 3.2 4 6V28a2 2 0 0 1-2 2h-8a2 2 0 0 1-2-2V15c0-2.8 1.4-4.8 4-6Z" fill="#3d6b2a"/>' +
    '<rect x="10" y="17" width="12" height="7.5" rx="1" fill="#f3ecd2"/>' +
    '<ellipse cx="15" cy="21.2" rx="2.1" ry="1.5" fill="#6a8f2a"/>' +
    '<path d="M16.6 20.2c1.4-1.4 2.8-1.6 3.6-1.2-.6 1.4-2 2-3.6 1.2Z" fill="#4c7a22"/>' +
    shine(12, 12.5, .9, 2.4),
  )],
  ['ghee', svg(jar({ lid: '#d9363e', body: '#f0bf3c', band: '#fff6dc' }) + drop(16, 17, 0.9, '#f0bf3c'))],
  ['tuna', svg(
    '<ellipse cx="16" cy="23.5" rx="12" ry="4" fill="#9aa7b5"/>' +
    '<rect x="4" y="15" width="24" height="8.5" fill="#2f74d0"/>' +
    '<ellipse cx="16" cy="15" rx="12" ry="4" fill="#cfd6de"/>' +
    '<ellipse cx="16" cy="15" rx="9" ry="2.6" fill="none" stroke="#aab4c0" stroke-width=".9"/>' +
    '<ellipse cx="21.6" cy="14.6" rx="2" ry="1.1" fill="none" stroke="#8c97a4" stroke-width="1"/>' +
    '<path d="M10.6 19.6c2-1.8 5-1.8 7 0-2 1.8-5 1.8-7 0Zm7 0 2.4-1.5v3Z" fill="#fff"/>',
  )],
  ['tomato-paste', svg(
    tin({ x: 7, w: 18, top: 14, bottom: 28.5, label: '#d62f2f', band: [16.5, 26] }) +
    '<circle cx="16" cy="21.3" r="3.2" fill="#ff7a55"/>' +
    '<path d="M14.4 18.4l1.6 1 1.6-1" fill="none" stroke="#3d8a2a" stroke-width="1.1" stroke-linecap="round"/>',
  )],
  ['lentils', svg(
    '<path d="M5.5 16c1.2-3.4 5.4-5.6 10.5-5.6s9.3 2.2 10.5 5.6Z" fill="#e8873a"/>' +
    '<g fill="#f6b070">' +
    [[10, 14.4], [13.4, 12.8], [17, 13.2], [20.4, 14.2], [15.2, 15], [22.6, 15.3], [8.6, 15.4]].map(([x, y]) =>
      `<ellipse cx="${x}" cy="${y}" rx="1.1" ry=".8"/>`).join('') +
    '</g>' +
    '<path d="M4 16h24c0 6.6-5.4 12-12 12S4 22.6 4 16Z" fill="#9a6532"/>' +
    '<path d="M7 19.5c2 3.6 5.4 5.4 9 5.4" fill="none" stroke="#fff" stroke-width="1.2" stroke-linecap="round" opacity=".3"/>',
  )],
  ['fava-beans', svg(
    tin({ label: '#f2b53a', band: [10, 26] }) +
    '<g fill="#7a4a24"><ellipse cx="13.6" cy="16" rx="2.1" ry="1.5" transform="rotate(-20 13.6 16)"/>' +
    '<ellipse cx="18.4" cy="15.6" rx="2.1" ry="1.5" transform="rotate(15 18.4 15.6)"/>' +
    '<ellipse cx="16" cy="19.6" rx="2.1" ry="1.5"/></g>',
  )],
  ['jam', svg(
    '<path d="M8.5 11h15v15.5a3 3 0 0 1-3 3h-9a3 3 0 0 1-3-3Z" fill="#b51f3a"/>' +
    '<rect x="11" y="16.5" width="10" height="7" rx="1" fill="#fff4e6"/>' +
    '<circle cx="16" cy="20" r="1.9" fill="#e2453c"/>' +
    '<rect x="7.5" y="6" width="17" height="5.5" rx="1.5" fill="#fff"/>' +
    '<path d="M7.5 6h4.25v2.75H7.5zM16 6h4.25v2.75H16zM11.75 8.75H16v2.75h-4.25zM20.25 8.75h4.25v2.75h-4.25z" fill="#e2453c"/>' +
    shine(11, 24, .9, 2),
  )],
  ['ketchup', svg(
    `<path d="M13.4 2.5h5.2l.8 4.2h-6.8Z" fill="#fff"${LINE}/>` +
    '<path d="M12.6 6.5h6.8c0 2 4.1 3.6 4.1 8V28a2 2 0 0 1-2 2h-11a2 2 0 0 1-2-2V14.5c0-4.4 4.1-6 4.1-8Z" fill="#d62f2f"/>' +
    '<rect x="9.5" y="17" width="13" height="7" rx="1" fill="#fff"/>' +
    '<circle cx="16" cy="20.5" r="2" fill="#d62f2f"/>' +
    shine(11, 12.5, .9, 2.4),
  )],
  ['mayonnaise', svg(jar({ lid: '#2f74d0', body: '#fff8e1', band: '#f2c230', outline: true }) +
    '<path d="M12.6 21.6c1.4-2.6 5.4-2.6 6.8 0Z" fill="#fff8e1"/>')],

  // --- snacks -----------------------------------------------------------------
  ['chips', svg(
    // A crimped bag with a chip on it.
    '<path d="M7 6l1.5-1.5L10 6l1.5-1.5L13 6l1.5-1.5L16 6l1.5-1.5L19 6l1.5-1.5L22 6l1.5-1.5L25 6v20l-1.5 1.5L22 26l-1.5 1.5L19 26l-1.5 1.5L16 26l-1.5 1.5L13 26l-1.5 1.5L10 26l-1.5 1.5L7 26Z" fill="#e2453c"/>' +
    '<path d="M7 8.5h18M7 23.5h18" stroke="#b8302a" stroke-width="1"/>' +
    '<path d="M10.5 16.5c.6-3.6 4.4-5.6 8-4.6 2.8.8 3.6 3.6 2.4 6-1.6 3-5.6 4-8.2 2.6-1.6-.9-2.4-2.4-2.2-4Z" fill="#f6c443"/>' +
    '<circle cx="14.6" cy="15.6" r=".7" fill="#e0a12c"/><circle cx="18" cy="17.6" r=".7" fill="#e0a12c"/>',
  )],
  ['dates', svg(
    // Dried dates (تمر) in a bowl: dark and glossy.
    [[10.5, 15, -25], [16.5, 13.4, 10], [21.5, 15.6, 30]].map(([x, y, turn]) =>
      `<g transform="rotate(${turn} ${x} ${y})"><ellipse cx="${x}" cy="${y}" rx="4.6" ry="2.7" fill="#5e2a10"/>` +
      `<ellipse cx="${x - 1}" cy="${y - 1}" rx="2" ry=".7" fill="#fff" opacity=".35"/></g>`).join('') +
    '<path d="M4 17.5h24c0 6-5.4 10.5-12 10.5S4 23.5 4 17.5Z" fill="#e9d3a8"/>' +
    '<path d="M7 20.5c2 3 5.4 4.6 9 4.6" fill="none" stroke="#fff" stroke-width="1.2" stroke-linecap="round" opacity=".5"/>',
  )],

  // --- bakery -----------------------------------------------------------------
  ['bread', svg(
    // Arabic flatbread, two rounds.
    '<ellipse cx="16" cy="20.5" rx="13" ry="7.5" fill="#d9a55a"/>' +
    '<ellipse cx="16" cy="17.5" rx="13" ry="7.5" fill="#eec27a"/>' +
    '<ellipse cx="16" cy="16.8" rx="10.6" ry="5.6" fill="#f4d394"/>' +
    '<g fill="#c98d45"><ellipse cx="11" cy="15.6" rx="1.6" ry=".9"/><ellipse cx="18.6" cy="14.2" rx="1.3" ry=".7"/>' +
    '<ellipse cx="20.4" cy="18.6" rx="1.8" ry=".9"/><ellipse cx="13.4" cy="19" rx="1.2" ry=".7"/></g>',
  )],
  ['tortilla', svg(
    // A stack of thin wraps.
    '<ellipse cx="16" cy="23" rx="13" ry="4.6" fill="#e2c07e"/>' +
    '<ellipse cx="16" cy="20.6" rx="13" ry="4.6" fill="#ecd29a"/>' +
    '<ellipse cx="16" cy="18.2" rx="13" ry="4.6" fill="#f6e6bd"/>' +
    '<g fill="#d8b46e"><ellipse cx="11.5" cy="17.4" rx="1.4" ry=".6"/><ellipse cx="19" cy="16.6" rx="1.1" ry=".5"/>' +
    '<ellipse cx="17.6" cy="19.6" rx="1.5" ry=".6"/></g>',
  )],

  // --- frozen -----------------------------------------------------------------
  ['frozen-vegetables', svg(
    '<rect x="6" y="5" width="20" height="24" rx="3" fill="#2f9e6b"/>' +
    '<rect x="6" y="5" width="20" height="3.2" rx="1.2" fill="#237a52"/>' +
    '<rect x="8.6" y="11.5" width="14.8" height="13" rx="3" fill="#e9f7ef"/>' +
    '<g fill="#55b33b"><circle cx="11.8" cy="15" r="1.6"/><circle cx="17.6" cy="20.8" r="1.6"/><circle cx="20" cy="15.6" r="1.5"/></g>' +
    '<g fill="#f2c230"><rect x="14.2" y="14.2" width="2.4" height="2.4" rx=".6"/><rect x="11" y="19.6" width="2.4" height="2.4" rx=".6"/></g>' +
    '<g fill="#f08a2c"><rect x="16" y="17.4" width="2.6" height="2.6" rx=".5"/><rect x="19.6" y="19" width="2.2" height="2.2" rx=".5"/></g>' +
    snow(24.5, 8, 2.6),
  )],
  ['nuggets', svg(
    '<path d="M4.5 19c0-3.2 2.8-5.8 6-5.6 2.8.2 4.8 2.2 4.8 5 0 3.2-2.6 5.4-5.4 5.4S4.5 22.2 4.5 19Z" fill="#e3a23c"/>' +
    '<path d="M14 13.5c.4-3.2 3.4-5.4 6.6-5 3 .4 5 3 4.6 6-.4 3.2-3.4 5-6.4 4.6-3-.4-5.2-2.6-4.8-5.6Z" fill="#eab04a"/>' +
    '<path d="M15 22.4c.6-3 3.6-5 6.8-4.4 3 .6 4.8 3.2 4.2 6.2-.6 2.8-3.6 4.6-6.6 4-3-.6-5-3-4.4-5.8Z" fill="#dc9734"/>' +
    '<g fill="#b87a24"><circle cx="8" cy="18" r=".7"/><circle cx="11.6" cy="20.6" r=".7"/><circle cx="18.6" cy="12" r=".7"/>' +
    '<circle cx="22" cy="14.4" r=".7"/><circle cx="19.4" cy="22.6" r=".7"/><circle cx="23" cy="25" r=".7"/></g>',
  )],
  ['frozen-chicken', svg(tray('#d6ecfa') + chicken('#f3d9c8', '#ecc6ad') + snow(16, 5, 2.8))],
  ['paratha', svg(
    '<ellipse cx="16" cy="19.5" rx="13" ry="8.5" fill="#d99a42"/>' +
    '<ellipse cx="16" cy="18" rx="13" ry="8.5" fill="#ebb75c"/>' +
    '<path d="M16 18c1 0 1.6-.8 1.4-1.6-.3-1.4-2.4-1.8-3.6-.8-1.8 1.4-1 4.4 1.4 5 3.2.8 6-1.4 5.8-4.4-.2-3.6-4.2-5.6-7.6-4.6-4.2 1.2-5.8 6-3.4 9.4" fill="none" stroke="#c4822e" stroke-width="1.3" stroke-linecap="round"/>' +
    snow(26, 7.5, 2.6),
  )],

  // --- baby -------------------------------------------------------------------
  ['diapers', svg(
    `<path d="M5 9h22v5c0 7-4.6 13-11 14C9.6 27 5 21 5 14Z" fill="#fff"${LINE}/>` +
    '<path d="M5 9h22v3.4H5z" fill="#9cc6f2"/>' +
    '<path d="M2.6 10.4h3v3.4h-3zM26.4 10.4h3v3.4h-3z" fill="#f2c230"/>' +
    '<path d="M9.4 16.4c1.6 4 3.6 7 6.6 8.8M22.6 16.4c-1.6 4-3.6 7-6.6 8.8" fill="none" stroke="#dbe5f1" stroke-width="1.2" stroke-linecap="round"/>' +
    '<path d="M14 18.5l2-1.6 2 1.6-2 1.6Z" fill="#f6a7b8"/>',
  )],
  ['baby-wipes', svg(
    '<rect x="4" y="12" width="24" height="15.5" rx="5" fill="#8fd0bf"/>' +
    `<path d="M13 14c.5-3.2 2-5.6 3-5.6s2.5 2.4 3 5.6Z" fill="#fff"${LINE}/>` +
    '<rect x="10" y="13.6" width="12" height="6" rx="2.6" fill="#fff"/>' +
    '<rect x="12.4" y="15.4" width="7.2" height="2.4" rx="1.2" fill="#d7efe8"/>' +
    '<path d="M9 23.5h14" stroke="#fff" stroke-width="1.2" stroke-linecap="round" opacity=".7"/>',
  )],
  ['baby-food', svg(
    jar({ lid: '#f6a7b8', body: '#f39a3d', band: '#fff' }) +
    '<path d="M16 22.2c-2.2-1.4-3-2.6-3-3.6a1.5 1.5 0 0 1 3-.3 1.5 1.5 0 0 1 3 .3c0 1-.8 2.2-3 3.6Z" fill="#f6a7b8"/>',
  )],

  // --- beauty & health --------------------------------------------------------
  ['shampoo', svg(
    '<rect x="11" y="3" width="10" height="5.2" rx="1.5" fill="#3b3b52"/>' +
    '<path d="M10 8h12l1.5 3v16a3 3 0 0 1-3 3h-9a3 3 0 0 1-3-3V11Z" fill="#8e6ad8"/>' +
    '<path d="M10.5 15h11v8h-11z" fill="#fff" opacity=".9"/>' +
    '<g fill="#b9a2ec"><circle cx="14" cy="19" r="1.6"/><circle cx="17.6" cy="17.6" r="1.1"/><circle cx="18" cy="20.6" r=".9"/></g>' +
    shine(11.8, 25.5, .9, 2),
  )],
  ['toothpaste', svg(
    '<g transform="rotate(-35 16 16)">' +
    '<path d="M3 12.6h3v6.8H3z" fill="#c7d3e3"/>' +
    `<path d="M6 12h15l3 2.6v2.8L21 20H6Z" fill="#fff"${LINE}/>` +
    '<path d="M6 12h8v8H6z" fill="#e2453c"/><path d="M14 12h3.6v8H14z" fill="#2f74d0"/>' +
    '<rect x="24" y="13.6" width="4.4" height="4.8" rx="1" fill="#2f74d0"/></g>',
  )],
  ['toothbrush', svg(
    '<g transform="rotate(-40 16 16)">' +
    '<rect x="2.5" y="15" width="21" height="3" rx="1.5" fill="#2f9bd6"/>' +
    `<rect x="20" y="13.6" width="8.5" height="4.4" rx="1.2" fill="#fff"${LINE}/>` +
    '<path d="M21.2 13.4V9.6M23.4 13.4V9.6M25.6 13.4V9.6M27.6 13.4V9.6" stroke="#7cc6f0" stroke-width="1.5" stroke-linecap="round"/></g>',
  )],
  ['deodorant', svg(
    '<rect x="14" y="1.6" width="4" height="2.4" rx=".6" fill="#1f5aa8"/>' +
    '<rect x="10" y="3.4" width="12" height="7" rx="2" fill="#2f74d0"/>' +
    '<rect x="9.5" y="10" width="13" height="19.5" rx="2.5" fill="#cfd6de"/>' +
    '<rect x="9.5" y="15.5" width="13" height="7.5" fill="#2f74d0"/>' +
    // A fresh-breeze mark on the label.
    '<path d="M12 18h5.6a1.6 1.6 0 1 0-1.6-1.6M12 20.6h7.4a1.6 1.6 0 1 1-1.6 1.6" fill="none" stroke="#fff" stroke-width="1.2" stroke-linecap="round"/>' +
    shine(11.6, 26, .8, 1.8),
  )],
  ['sanitary-pads', svg(
    '<rect x="4.5" y="7.5" width="23" height="19" rx="5" fill="#f5a8c2"/>' +
    '<rect x="10" y="10.5" width="12" height="13" rx="6" fill="#fff"/>' +
    '<rect x="12.6" y="13" width="6.8" height="8" rx="3.4" fill="#fde3ec"/>' +
    '<path d="M7.6 24.4h16.8" stroke="#fff" stroke-width="1" stroke-linecap="round" opacity=".6"/>',
  )],

  // --- household --------------------------------------------------------------
  ['tissues', svg(
    `<path d="M12 13.4c0-4 2-7 4-7.6 1.4 1.6 4.2 2.6 4 7.6Z" fill="#fff"${LINE}/>` +
    '<path d="M4 14.5h24v13a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2Z" fill="#6fb3e0"/>' +
    '<path d="M4 14.5h24v3.6H4z" fill="#9fd0f0"/>' +
    '<ellipse cx="16" cy="14.6" rx="5.4" ry="1.5" fill="#4a8fc0"/>' +
    '<path d="M12.6 14c.4-.6 1.8-1 3.4-1s3 .4 3.4 1" fill="#fff"/>' +
    '<g fill="#fff" opacity=".8"><circle cx="9" cy="23" r="1.4"/><circle cx="16" cy="23.6" r="1.4"/><circle cx="23" cy="23" r="1.4"/></g>',
  )],
  ['kitchen-towels', svg(
    `<rect x="9" y="5.5" width="14" height="23" rx="2" fill="#fff"${LINE}/>` +
    `<ellipse cx="16" cy="5.8" rx="7" ry="2.2" fill="#eef3f9"${LINE}/>` +
    '<ellipse cx="16" cy="5.8" rx="2.2" ry=".8" fill="#b9c6d6"/>' +
    '<path d="M9.5 12.5h13M9.5 19.5h13" stroke="#9cc6f2" stroke-width="1" stroke-dasharray="1.6 1.4"/>' +
    `<path d="M23 21h3.4v8.4l-1.7-1.1-1.7 1.1Z" fill="#fff"${LINE}/>`,
  )],
  ['dish-soap', svg(
    `<rect x="13" y="2.5" width="6" height="4.2" rx="1" fill="#fff"${LINE}/>` +
    '<path d="M11 6.5h10l1.5 4V28a2 2 0 0 1-2 2h-9a2 2 0 0 1-2-2V10.5Z" fill="#4cc26a"/>' +
    '<circle cx="16" cy="19.5" r="3.4" fill="#f2e33a"/><circle cx="16" cy="19.5" r="1.8" fill="#f7ee7a"/>' +
    '<g fill="none" stroke="#7cc6f0" stroke-width="1"><circle cx="25.6" cy="9" r="2.2"/><circle cx="28" cy="13.4" r="1.3"/><circle cx="25" cy="14.6" r=".9"/></g>' +
    shine(11.8, 13.5, .8, 2.4),
  )],
  ['laundry-detergent', svg(
    '<path d="M12 9.5V6.6A1.6 1.6 0 0 1 13.6 5h4.8A1.6 1.6 0 0 1 20 6.6v2.9" fill="none" stroke="#1f5aa8" stroke-width="1.8"/>' +
    '<path d="M6 9.5h20v18.5a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2Z" fill="#2f74d0"/>' +
    '<circle cx="16" cy="19.6" r="5.6" fill="#f2a33a"/><circle cx="16" cy="19.6" r="3.2" fill="#f2e33a"/>' +
    '<path d="M6 13h20" stroke="#1f5aa8" stroke-width="1"/>',
  )],
  ['fabric-softener', svg(
    '<rect x="10" y="3" width="6" height="4.2" rx="1" fill="#9b6ad8"/>' +
    '<path d="M8 10.4c0-2 1.6-3.6 3.6-3.6h8.8c2 0 3.6 1.6 3.6 3.6V27a3 3 0 0 1-3 3H11a3 3 0 0 1-3-3Z" fill="#f3a6cf"/>' +
    '<rect x="18.4" y="9.6" width="3.4" height="6.4" rx="1.7" fill="#fbe1ee"/>' +
    '<g fill="#fff">' +
    [[0, -2.4], [2.3, -0.7], [1.4, 2], [-1.4, 2], [-2.3, -0.7]].map(([dx, dy]) =>
      `<circle cx="${+(16 + dx).toFixed(1)}" cy="${+(22 + dy).toFixed(1)}" r="1.5"/>`).join('') +
    '</g><circle cx="16" cy="22" r="1.2" fill="#f2c230"/>',
  )],
  ['bleach', svg(
    `<path d="M9 9.5C9 8.1 10.1 7 11.5 7H16l3-3h3.5C23.9 4 25 5.1 25 6.5V27a3 3 0 0 1-3 3H12a3 3 0 0 1-3-3Z" fill="#fff"${LINE}/>` +
    '<rect x="9.5" y="3" width="5.5" height="4.2" rx="1" fill="#e2453c"/>' +
    '<rect x="18.4" y="7.6" width="4" height="5" rx="1.6" fill="#e8eef6"/>' +
    '<rect x="9" y="15.5" width="16" height="8" fill="#2f74d0"/>' +
    drop(17, 16.6, 0.8, '#fff'),
  )],
  ['trash-bags', svg(
    '<path d="M10 11c-4 3-6 8-6 12 0 4 5 6.5 12 6.5s12-2.5 12-6.5c0-4-2-9-6-12Z" fill="#3b3f48"/>' +
    '<path d="M12 11c1.4-1.2 6.6-1.2 8 0l2-5c-1.4-1-3-.6-4 .6-.8-1.4-3.2-1.4-4 0-1-1.2-2.6-1.6-4-.6Z" fill="#4a4f5a"/>' +
    '<path d="M11.4 11.2h9.2" stroke="#f2c230" stroke-width="1.4" stroke-linecap="round"/>' +
    shine(10.5, 20, 1.6, 4),
  )],
  ['aluminium-foil', svg(
    '<path d="M3.5 19h21.5l3 7.5H6.5Z" fill="#e1e6ec" stroke="#b9c3cf" stroke-width=".8" stroke-linejoin="round"/>' +
    '<rect x="3" y="10" width="22" height="9" rx="1.5" fill="#c9d1da"/>' +
    '<ellipse cx="25" cy="14.5" rx="2.6" ry="4.5" fill="#e5eaf0"/>' +
    '<ellipse cx="25" cy="14.5" rx="1" ry="1.8" fill="#9aa7b5"/>' +
    '<path d="M5.5 12.6h15M9 22.6l4 1.4M15 21.4l5 2" stroke="#fff" stroke-width="1" stroke-linecap="round" opacity=".8"/>',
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
