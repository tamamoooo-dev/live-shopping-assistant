// bestValue.js — the "Best value" order of a search.
//
// The products that were asked for come first, by their price per kg, litre or
// piece. (Until 2026-12-22 names that begin with the searched word went first,
// however dear: "sugar" opened with cane molasses, and the cheapest rice per kg
// was not on the first screen of "rice".)
//
// A size is read from a name or a flyer, and is sometimes read wrong: "30×500g"
// for 30 pieces in 500 g makes a dear cheese look like the bargain of the page.
// Such a price per unit is far from all the others, so it is neither ranked nor
// shown; the product keeps its place by plain price.

const TOO_FAR = 6; // as in compare.js (OUTLIER_FACTOR)

// The entries whose price per unit cannot be right, judged against the usual
// one of the same unit. Fewer than three cannot tell which one is wrong.
function misread(entries, unitOf) {
  const byUnit = new Map();
  for (const e of entries) {
    const u = unitOf(e);
    if (u) byUnit.set(u.unit, [...(byUnit.get(u.unit) || []), e]);
  }
  const wrong = [];
  for (const same of byUnit.values()) {
    if (same.length < 3) continue;
    const values = same.map((e) => unitOf(e).value).sort((a, b) => a - b);
    const usual = values[Math.floor(values.length / 2)];
    wrong.push(...same.filter((e) => unitOf(e).value > usual * TOO_FAR || unitOf(e).value < usual / TOO_FAR));
  }
  return wrong;
}

// The products asked for are judged among themselves: sweets and sachets among
// the results of "sugar" would make a 12 kg bag look impossibly cheap.
export function misreadUnits(entries, { isAsked, unitOf }) {
  return new Set([
    ...misread(entries.filter(isAsked), unitOf),
    ...misread(entries.filter((e) => !isAsked(e)), unitOf),
  ]);
}

// The unit most of them are sold by; prices per litre and per kg never compare.
export function commonUnit(entries, unitOf) {
  const count = new Map();
  for (const e of entries) {
    const u = unitOf(e)?.unit;
    if (u) count.set(u, (count.get(u) || 0) + 1);
  }
  return [...count].sort((a, b) => b[1] - a[1])[0]?.[0] || null;
}

// -> { order, unit }. `closeness` compares two entries by how well they match
// (the closer first), `kinship` does so by product family alone, `byPrice` by
// plain price.
export function bestValueFirst(entries, { isAsked, unitOf, wrong, kinship, closeness, byPrice }) {
  const asked = entries.filter(isAsked);
  const rest = entries.filter((e) => !isAsked(e));
  const trusted = (e) => (wrong.has(e) ? null : unitOf(e));
  const unit = commonUnit(asked.length ? asked : rest, trusted);
  const rate = (e) => (trusted(e)?.unit === unit ? trusted(e)?.value ?? null : null);
  const byRate = (a, b) => {
    const [x, y] = [rate(a), rate(b)];
    if (x != null && y != null) return x - y || byPrice(a, b);
    if (x != null || y != null) return x != null ? -1 : 1;
    return byPrice(a, b);
  };
  asked.sort((a, b) => kinship(a, b) || byRate(a, b));
  rest.sort((a, b) => closeness(a, b) || byRate(a, b));
  return { order: [...asked, ...rest], unit };
}
