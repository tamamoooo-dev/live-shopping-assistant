// myBrands.js — the shopper's own brands: the ones they starred, and the ones
// whose page they opened lately. Kept in the local profile, nowhere else.

import { profileGet, profileSet } from './profile.js';

const MINE = 'brands.mine';
const LATELY = 'brands.lately';
const LATELY_MAX = 12;

const read = (name) => {
  const saved = profileGet(name, []);
  return Array.isArray(saved) ? saved.filter((slug) => typeof slug === 'string') : [];
};

export const myBrands = () => read(MINE);
export const isMyBrand = (slug) => read(MINE).includes(slug);
// -> whether the brand is starred now
export function toggleMyBrand(slug) {
  const all = read(MINE);
  const on = !all.includes(slug);
  profileSet(MINE, on ? [slug, ...all] : all.filter((s) => s !== slug));
  return on;
}

export const brandsLately = () => read(LATELY);
export function noteBrandOpened(slug) {
  profileSet(LATELY, [slug, ...read(LATELY).filter((s) => s !== slug)].slice(0, LATELY_MAX));
}
