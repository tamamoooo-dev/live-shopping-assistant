// stamp.mjs — keeps the file versions in index.html true.
//
//   node scripts/stamp.mjs           rewrite them (before every commit)
//   node scripts/stamp.mjs --check   fail when they are out of date
//
// There is no build step: the browser loads src/ as it is. Two things have to
// be written down for it, between the "versions" marks in index.html:
//   • an import map that gives every file a version made from its own content,
//     so a changed file is always downloaded and an unchanged one never again;
//   • the files the app starts with, so they load side by side. Found one
//     import at a time they took six rounds, 4.4 seconds on a cold start
//     (measured 2026-12-22).
// The "build" above them is a version of the whole page. The copy of the app
// kept on a device (sw.js) checks files against their versions, and a page
// knows by the build that a newer app is out.
// Sources import plain paths ('./cart.js'); versions never go in a source file.
// src/stamp.test.mjs fails when a file changed and this was not run.

import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const START = '<!-- versions:start (written by scripts/stamp.mjs, not by hand) -->';
const END = '<!-- versions:end -->';
const ENTRY = 'src/app.js';
// Fetched by the code, not imported; found through the map all the same.
const DATA = ['data/brochure-suggestions.json.gz', 'data/brochure-knowledge.json.gz'];

// Working copies may hold CRLF; what is served never does.
const readText = (root, file) => fs.readFileSync(path.join(root, file), 'utf8').replace(/\r\n/g, '\n');
const digest = (content) => createHash('sha256').update(content).digest('hex').slice(0, 10);
const version = (root, file) => digest(/\.gz$/.test(file) ? fs.readFileSync(path.join(root, file)) : readText(root, file));

export function listModules(root = ROOT, dir = 'src') {
  return fs.readdirSync(path.join(root, dir), { withFileTypes: true }).flatMap((entry) => {
    const file = `${dir}/${entry.name}`;
    if (entry.isDirectory()) return listModules(root, file);
    return /\.js$/.test(entry.name) ? [file] : [];
  }).sort();
}

const withoutComments = (text) => text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

// What a module asks for: [{ file, names, lazy }].
export function importsOf(root, file) {
  const text = withoutComments(readText(root, file));
  const found = [];
  const add = (spec, names, lazy) => {
    if (!spec.startsWith('.')) return;
    if (spec.includes('?')) throw new Error(`${file}: '${spec}' carries a version; import the plain path`);
    found.push({ file: path.posix.join(path.posix.dirname(file), spec), names, lazy });
  };
  for (const m of text.matchAll(/^\s*(?:import|export)\s+([^'";]*?)\s*from\s*['"]([^'"]+)['"]/gm)) {
    const braces = m[1].match(/\{([\s\S]*)\}/);
    const names = braces ? braces[1].split(',').map((n) => n.trim().split(/\s+as\s+/)[0]).filter(Boolean) : [];
    add(m[2], names, false);
  }
  for (const m of text.matchAll(/^\s*import\s*['"]([^'"]+)['"]/gm)) add(m[1], [], false);
  for (const m of text.matchAll(/\bimport\(\s*['"]([^'"]+)['"]\s*\)/g)) add(m[1], [], true);
  return found;
}

export function exportsOf(root, file) {
  const text = withoutComments(readText(root, file));
  const names = new Set();
  for (const m of text.matchAll(/^\s*export\s+(?:async\s+)?(?:function\*?|const|let|var|class)\s+([\w$]+)/gm)) names.add(m[1]);
  for (const m of text.matchAll(/^\s*export\s*\{([\s\S]*?)\}/gm)) {
    for (const part of m[1].split(',')) {
      const name = part.trim().split(/\s+as\s+/).pop();
      if (name) names.add(name);
    }
  }
  return { names, all: /^\s*export\s*\*/m.test(text) };
}

// The entry and everything it imports before it can run, nearest first.
export function startupModules(root = ROOT, entry = ENTRY) {
  const order = [entry];
  for (const file of order) {
    for (const dep of importsOf(root, file)) if (!dep.lazy && !order.includes(dep.file)) order.push(dep.file);
  }
  return order;
}

export function versionBlock(root = ROOT, build = '') {
  const at = (file) => `./${file}?v=${version(root, file)}`;
  const map = [...listModules(root), ...DATA].map((file) => `    "./${file}":"${at(file)}"`).join(',\n');
  // The map has to come before the first module the page mentions.
  return [
    START,
    `  <meta name="build" content="${build}" />`,
    `  <link rel="stylesheet" href="${at('styles.css')}" />`,
    `  <script type="importmap">{"imports":{\n${map}\n  }}</script>`,
    ...startupModules(root).slice(1).map((file) => `  <link rel="modulepreload" href="${at(file)}" />`),
    `  <script type="module" src="${at(ENTRY)}"></script>`,
    `  ${END}`,
  ].join('\n');
}

export function stamped(root = ROOT) {
  const html = readText(root, 'index.html');
  const from = html.indexOf(START);
  const to = html.indexOf(END);
  if (from < 0 || to < from) throw new Error('index.html has lost its "versions" marks');
  const page = (build) => html.slice(0, from) + versionBlock(root, build) + html.slice(to + END.length);
  return page(digest(page('')));
}

export const isStamped = (root = ROOT) => stamped(root) === readText(root, 'index.html');

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (process.argv.includes('--check')) {
    if (!isStamped()) {
      console.error('index.html is out of date: run node scripts/stamp.mjs');
      process.exit(1);
    }
    console.log('versions are up to date');
  } else {
    const file = path.join(ROOT, 'index.html');
    const crlf = fs.readFileSync(file, 'utf8').includes('\r\n');
    const html = stamped();
    fs.writeFileSync(file, crlf ? html.replace(/\n/g, '\r\n') : html);
    console.log(`stamped ${listModules().length} modules, ${startupModules().length} of them at start`);
  }
}
