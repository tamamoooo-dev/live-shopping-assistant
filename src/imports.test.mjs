// A helper that moved to another module and is still called here without being
// imported fails only when that line runs, long after the page opened
// (2026-12-22: "Biggest saving" in Browse). This finds it: every function some
// module exports, called in a module that neither imports nor declares it.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const src = new URL('.', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const files = [];
(function list(dir) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) list(path);
    else if (/\.js$/.test(name)) files.push(path);
  }
})(decodeURIComponent(src));

// The code without its comments, strings and regular expressions; what stands
// inside ${…} of a template stays.
function bare(code) {
  let out = '';
  let i = 0;
  const until = (end) => { while (i < code.length && !end()) i += code[i] === '\\' ? 2 : 1; };
  function template() {
    i += 1;
    while (i < code.length && code[i] !== '`') {
      if (code[i] === '\\') i += 2;
      else if (code[i] === '$' && code[i + 1] === '{') {
        i += 2;
        out += ' (';
        run('}');
        i += 1;
        out += ') ';
      } else i += 1;
    }
    i += 1;
    out += ' "" ';
  }
  function run(stop) {
    let depth = 0;
    while (i < code.length) {
      const c = code[i];
      if (stop && c === stop && !depth) return;
      if (c === '{') depth += 1;
      if (c === '}') depth -= 1;
      if (c === '/' && code[i + 1] === '/') { until(() => code[i] === '\n'); continue; }
      if (c === '/' && code[i + 1] === '*') { i = code.indexOf('*/', i) + 2; out += ' '; continue; }
      if (c === "'" || c === '"') { i += 1; until(() => code[i] === c); i += 1; out += ' "" '; continue; }
      if (c === '`') { template(); continue; }
      if (c === '/' && (/[=(,:;!&|?{}[\n]\s*$/.test(out.slice(-20)) || /\b(return|typeof|case)\s*$/.test(out.slice(-20)))) {
        i += 1;
        let set = false;
        while (i < code.length && (set || code[i] !== '/')) {
          if (code[i] === '\\') i += 1;
          else if (code[i] === '[') set = true;
          else if (code[i] === ']') set = false;
          i += 1;
        }
        i += 1;
        while (/[a-z]/.test(code[i] || '')) i += 1;
        out += ' "" ';
        continue;
      }
      out += c;
      i += 1;
    }
  }
  run('');
  return out;
}

const modules = files.map((path) => ({ path, code: bare(readFileSync(path, 'utf8')) }));
const exported = new Set();
for (const { code } of modules) {
  for (const [, name] of code.matchAll(/\bexport\s+(?:async\s+)?function\*?\s+([\w$]+)/g)) exported.add(name);
  for (const [, name] of code.matchAll(/\bexport\s+const\s+([\w$]+)\s*=\s*(?:async\s*)?(?:\([^)]*\)|[\w$]+)\s*=>/g)) exported.add(name);
}
assert.ok(exported.size > 100, 'the exports were read');

const missing = [];
for (const { path, code } of modules) {
  for (const name of exported) {
    const word = name.replace(/\$/g, '\\$');
    if (!new RegExp(`(?<![\\w$.])${word}\\s*\\(`).test(code)) continue;
    // Imported, declared, or a parameter: it stands somewhere without a call.
    const known = new RegExp(`(?<![\\w$.])(?:function\\*?\\s+${word}|${word}\\s*(?=[^\\s\\w$(]))`).test(code)
      // a method written in an object or a class: name(…) {
      || new RegExp(`[{,;}]\\s*(?:async\\s+)?${word}\\s*\\([^)]*\\)\\s*\\{`).test(code);
    if (!known) missing.push(`${path.slice(path.indexOf('src'))}: ${name}`);
  }
}
assert.deepEqual(missing, [], 'called but neither imported nor declared');
console.log(`import tests passed (${files.length} modules, ${exported.size} exported functions)`);
