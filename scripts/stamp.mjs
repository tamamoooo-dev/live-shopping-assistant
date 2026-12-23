// stamp.mjs — packs the app and keeps the file versions in index.html true.
//
//   node scripts/stamp.mjs           do both (before every commit, and before
//                                    looking at a change in the browser)
//   node scripts/stamp.mjs --check   fail when they are out of date
//
// The browser loads dist/app.js, all of src/ in one file. As 92 files the app
// took an iPhone's engine 2.6 to 3.7 seconds to start, each time; packed, half
// a second (measured in WebKit, 2026-12-22). Write in src/, never in dist/.
// Between the "versions" marks in index.html every file gets a version made
// from its own content, so a changed file is always downloaded and an unchanged
// one never again. The "build" above them is a version of the whole page. The
// copy of the app kept on a device (sw.js) checks files against their versions,
// and a page knows by the build that a newer app is out.
// Sources import plain paths ('./cart.js'); versions never go in a source file.
// src/stamp.test.mjs fails when a file changed and this was not run.

import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const START = '<!-- versions:start (written by scripts/stamp.mjs, not by hand) -->';
const END = '<!-- versions:end -->';
const ENTRY = 'src/app.js';
// What the browser loads, and the source each is packed from. dist/ is as deep
// as src/, so an address made from import.meta.url means the same in both.
const PACKED = { 'dist/app.js': ENTRY, 'dist/knowledgeWorker.js': 'src/knowledgeWorker.js' };
// Asked for by address, not imported; an import map gives them their versions.
const MAPPED = ['data/brochure-suggestions.json.gz', 'data/brochure-knowledge.json.gz', 'dist/knowledgeWorker.js'];
const LOGOS = 'src/identityAssets.js';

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

/* --- packing ---------------------------------------------------------------- */

// The first line of a packed file says which sources it was made from, and by
// which version of this script.
const sourcesMark = (root) => digest([...listModules(root), 'scripts/stamp.mjs'].map((file) => `${file} ${version(root, file)}`).join('\n'));
const firstLine = (root) => `/* packed from src/ by scripts/stamp.mjs, not by hand: ${sourcesMark(root)} */`;

export const isPacked = (root = ROOT) => Object.keys(PACKED).every(
  (file) => fs.existsSync(path.join(root, file)) && readText(root, file).startsWith(`${firstLine(root)}\n`),
);

// esbuild does the packing. This repository has no packages of its own, so the
// copy that came with the engine's tools, in a folder beside this one, will do.
function findEsbuild(root) {
  const places = [root];
  for (let dir = root; dir !== path.dirname(dir); dir = path.dirname(dir)) {
    places.push(path.join(path.dirname(dir), 'serverless-connector', 'brochure-engine'));
  }
  for (const place of places) {
    try {
      return createRequire(path.join(place, 'here.js'))('esbuild');
    } catch { /* not there */ }
  }
  throw new Error('esbuild is missing. In this folder: npm install --no-save esbuild@0.28.1');
}

export async function pack(root = ROOT) {
  const { outputFiles } = await findEsbuild(root).build({
    absWorkingDir: root,
    entryPoints: Object.values(PACKED),
    outdir: 'dist',
    bundle: true,
    minify: true,
    format: 'esm',
    target: ['safari16.4', 'chrome111', 'firefox126'],
    charset: 'utf8',
    legalComments: 'none',
    lineLimit: 400,
    banner: { js: firstLine(root) },
    logLevel: 'warning',
    write: false,
  });
  fs.mkdirSync(path.join(root, 'dist'), { recursive: true });
  for (const file of outputFiles) fs.writeFileSync(file.path, file.contents);
}

/* --- the page's head ----------------------------------------------------------- */

export function versionBlock(root = ROOT, build = '') {
  const at = (file) => `./${file}?v=${version(root, file)}`;
  const map = MAPPED.map((file) => `    "./${file}":"${at(file)}"`).join(',\n');
  // The map has to come before the first module the page mentions.
  return [
    START,
    `  <meta name="build" content="${build}" />`,
    `  <meta name="logos" content="${version(root, LOGOS)}" />`,
    `  <link rel="stylesheet" href="${at('styles.css')}" />`,
    `  <script type="importmap">{"imports":{\n${map}\n  }}</script>`,
    `  <link rel="modulepreload" href="${at('dist/app.js')}" />`, // started at the end of the page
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

export const isStamped = (root = ROOT) => isPacked(root) && stamped(root) === readText(root, 'index.html');

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (process.argv.includes('--check')) {
    if (!isStamped()) {
      console.error('index.html is out of date: run node scripts/stamp.mjs');
      process.exit(1);
    }
    console.log('versions are up to date');
  } else {
    if (!isPacked()) await pack();
    const file = path.join(ROOT, 'index.html');
    const crlf = fs.readFileSync(file, 'utf8').includes('\r\n');
    const html = stamped();
    fs.writeFileSync(file, crlf ? html.replace(/\n/g, '\r\n') : html);
    const size = Math.round(fs.statSync(path.join(ROOT, 'dist/app.js')).size / 1000);
    console.log(`packed and stamped ${listModules().length} modules, ${size} KB`);
  }
}
