// firstScreen.js — what the app shows first, noted for the next time it opens:
// the script at the top of index.html then fetches it while the app itself is
// still loading, and the first products are there with their pictures.

const KEY = 'lsa.firstScreen'; // { lists: [url], pictures: [url] }
const START = 1900; // ms; what is read before that belongs to the first screen (app.js reads ahead from 2000 on)
const MOST = 4;

const shown = { lists: [], pictures: [] };
let saving = 0;
function save() {
  clearTimeout(saving);
  saving = setTimeout(() => {
    try {
      const text = JSON.stringify(shown);
      if (localStorage.getItem(KEY) !== text) localStorage.setItem(KEY, text);
    } catch { /* nowhere to note it: the app opens as it always did */ }
  }, START);
}

// A list kept on the phone, as index.html already took it from the shelf.
// -> a promise of { at, data } or null; undefined when it was not fetched early
export function takeEarly(url) {
  if (typeof window === 'undefined' || performance.now() > START) return undefined;
  if (shown.lists.length < MOST && !shown.lists.includes(url)) {
    shown.lists.push(url);
    save();
  }
  const early = window.lsaEarly?.lists;
  const taken = early?.[url];
  if (taken) delete early[url]; // once: after that the shelf may know better
  return taken;
}

// The pictures at the start of the strip of discounts, each time it is drawn.
export function noteFirstPictures(urls) {
  shown.pictures = urls.filter(Boolean).slice(0, MOST);
  save();
}
