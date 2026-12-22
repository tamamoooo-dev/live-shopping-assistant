// pictures.test.mjs — run: node src/pictures.test.mjs
import assert from 'node:assert/strict';
import { smallPicture, setPicture, wholeInstead } from './pictures.js';

/* asked for small where the store's server can do it */
assert.equal(smallPicture('https://hungerstation.dhmedia.io/image/a/b.png'), 'https://hungerstation.dhmedia.io/image/a/b.png?width=400');
assert.equal(smallPicture('https://img.ananinja.com/media/x'), 'https://img.ananinja.com/media/x?w=400');
assert.equal(smallPicture('https://z.nooncdn.com/p/x.png'), 'https://z.nooncdn.com/p/x.png?format=jpg&width=400');
assert.equal(smallPicture('https://f.nooncdn.com/p/x.jpg?format=avif&width=800'), 'https://f.nooncdn.com/p/x.jpg?format=jpg&width=400', 'never asked twice');
assert.equal(smallPicture(smallPicture('https://img.ananinja.com/media/x')), 'https://img.ananinja.com/media/x?w=400');

/* everything else exactly as it came */
for (const same of [
  'https://images.todoorstep.com/product/428670/Ar.jpg?t=1775046649', 'https://m.media-amazon.com/images/I/81y._AC_UL320_.jpg',
  'https://cdn.d4donline.com/u/a/1.jpg', 'data:image/jpeg;base64,/9j/4AAQ', 'blob:https://x/1', '/asset/minimarts/1.webp', '', null, undefined,
  'https://constructor/x.png',
]) assert.equal(smallPicture(same), same);

/* a small one that fails gives way to the whole one, once; then the card hears of it */
{
  const whole = 'https://hungerstation.dhmedia.io/image/a/b.png';
  const img = { dataset: {} };
  setPicture(img, whole);
  assert.equal(img.src, `${whole}?width=400`);
  let stopped = 0;
  const failed = () => wholeInstead({ target: img, stopImmediatePropagation: () => { stopped += 1; } });
  failed();
  assert.equal(img.src, whole);
  assert.equal(stopped, 1);
  failed();
  assert.equal(stopped, 1, 'the second failure is the card\'s to handle');
  const plain = { dataset: {} };
  setPicture(plain, 'https://cdn.d4donline.com/u/a/1.jpg');
  assert.deepEqual(plain, { dataset: {}, src: 'https://cdn.d4donline.com/u/a/1.jpg' });
}

console.log('pictures tests passed');
