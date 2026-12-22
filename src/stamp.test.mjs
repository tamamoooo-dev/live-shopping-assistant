// stamp.test.mjs — run: node src/stamp.test.mjs
// The app has no build step to catch a wrong import or a stale version, and
// either one stops the whole page. This does.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { listModules, importsOf, exportsOf, startupModules, isStamped, versionBlock } from '../scripts/stamp.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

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

const start = startupModules(root);
assert.equal(start[0], 'src/app.js');
assert.ok(start.length > 30 && new Set(start).size === start.length);
const block = versionBlock(root);
assert.ok(block.indexOf('importmap') < block.indexOf('modulepreload'), 'browsers ignore a map that comes after a module');

console.log(`stamp tests passed (${listModules(root).length} modules)`);
