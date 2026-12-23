// stamp.test.mjs — run: node src/stamp.test.mjs
// A wrong import or a stale version stops the whole page. This catches both,
// and a dist/ that was not packed from the sources as they are.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { listModules, importsOf, exportsOf, isPacked, isStamped, versionBlock } from '../scripts/stamp.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

assert.ok(isPacked(root), 'a source changed since dist/ was packed: run node scripts/stamp.mjs');
assert.ok(isStamped(root), 'a file changed: run node scripts/stamp.mjs');

const problems = [];
for (const file of listModules(root)) {
  for (const dep of importsOf(root, file)) {
    if (!fs.existsSync(path.join(root, dep.file))) {
      problems.push(`${file} imports ${dep.file}, which does not exist`);
      continue;
    }
    const given = exportsOf(root, dep.file);
    for (const name of dep.names) {
      if (name !== 'default' && !given.all && !given.names.has(name)) problems.push(`${file} imports ${name}, which ${dep.file} does not export`);
    }
  }
}
assert.deepEqual(problems, []);

const block = versionBlock(root);
assert.ok(block.indexOf('importmap') < block.indexOf('modulepreload'), 'browsers ignore a map that comes after a module');
// sw.js keeps the files it finds in the page this way, and nothing else.
const files = [...block.matchAll(/"(\.\/[^"?]+\.(?:js|css)\?v=[0-9a-f]{10})"/g)].map((m) => m[1].split('?')[0]).sort();
assert.deepEqual(files, ['./dist/app.js', './dist/knowledgeWorker.js', './styles.css']);

console.log(`stamp tests passed (${listModules(root).length} modules)`);
