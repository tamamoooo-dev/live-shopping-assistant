// i18n.test.mjs — run: node src/i18n.test.mjs
import assert from 'node:assert/strict';

// Our own dates and plurals say what the browser's language library says.
const saved = new Map();
globalThis.localStorage = { getItem: (k) => saved.get(k) ?? null, setItem: (k, v) => saved.set(k, v) };
const thisYear = new Date().getFullYear();
for (const [lang, locale] of [['en', 'en-GB'], ['ar', 'ar-u-ca-gregory-nu-latn']]) {
  saved.set('lsa.lang', lang);
  const { dayText, pluralForm, getLang } = await import(`./i18n.js?${lang}`);
  assert.equal(getLang(), lang);
  for (const year of [thisYear, thisYear - 1, thisYear + 1]) {
    for (let day = 1; day <= 366; day += 1) {
      const d = new Date(year, 0, day, 12);
      const says = (withYear) => new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', year: withYear ? 'numeric' : undefined }).format(d);
      assert.equal(dayText(d.toISOString()), says(d.getFullYear() !== thisYear));
      assert.equal(dayText(d.toISOString(), true), says(true));
    }
  }
  for (const none of [null, undefined, '', 'soon']) assert.equal(dayText(none), '');
  const rules = new Intl.PluralRules(lang);
  for (const n of [...Array(1250).keys(), 0.5, 1.5, 2.25, -1, -2, 100000, 1000003, '1', '7']) {
    assert.equal(pluralForm(lang, n), rules.select(n), `${lang} ${n}`);
  }
}
console.log("i18n: our own dates and plurals read exactly as the browser's.");
