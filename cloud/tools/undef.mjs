// Names a module uses without declaring or importing them, and imports it never uses.
import { createRequire } from 'node:module';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
const require = createRequire(import.meta.url);
const acorn = require('acorn'); const walk = require('acorn-walk');
const GLOBALS = new Set([...Object.getOwnPropertyNames(globalThis),
  ...'window document navigator location history localStorage sessionStorage caches Image Option HTMLElement HTMLImageElement Element Node NodeFilter IntersectionObserver ResizeObserver MutationObserver matchMedia requestAnimationFrame cancelAnimationFrame requestIdleCallback cancelIdleCallback getComputedStyle innerWidth innerHeight scrollTo scrollX scrollY visualViewport screen self clients registration skipWaiting createImageBitmap OffscreenCanvas alert confirm prompt open close focus postMessage CustomEvent FileReader DOMParser XMLSerializer PointerEvent TouchEvent MouseEvent KeyboardEvent DOMMatrix DOMMatrixReadOnly DOMPoint CSS Path2D Notification importScripts Worker Audio HTMLCanvasElement undefined arguments NaN Infinity'.split(' ')]);
const files = [];
(function list(d) { for (const f of readdirSync(d)) { const p = join(d, f); if (statSync(p).isDirectory()) list(p); else if (/\.m?js$/.test(f)) files.push(p); } })(process.argv[2]);
for (const extra of process.argv.slice(3)) files.push(extra);
let bad = 0;
for (const file of files) {
  const code = readFileSync(file, 'utf8');
  const ast = acorn.parse(code, { ecmaVersion: 'latest', sourceType: 'module', locations: true, allowAwaitOutsideFunction: true });
  const scopes = new Map(); const add = (n, name) => { if (!scopes.has(n)) scopes.set(n, new Set()); scopes.get(n).add(name); };
  const isFn = (n) => /Function/.test(n.type); const isBlock = (n) => isFn(n) || ['Program', 'BlockStatement', 'ForStatement', 'ForInStatement', 'ForOfStatement', 'SwitchStatement', 'CatchClause', 'StaticBlock'].includes(n.type);
  const names = (p, out = []) => { if (!p) return out; if (p.type === 'Identifier') out.push(p.name); else if (p.type === 'ObjectPattern') p.properties.forEach((q) => names(q.type === 'RestElement' ? q.argument : q.value, out)); else if (p.type === 'ArrayPattern') p.elements.forEach((q) => names(q, out)); else if (p.type === 'AssignmentPattern') names(p.left, out); else if (p.type === 'RestElement') names(p.argument, out); return out; };
  const up = (anc, test) => { for (let i = anc.length - 2; i >= 0; i -= 1) if (test(anc[i])) return anc[i]; return ast; };
  const fnDecl = (n, _s, anc) => { n.params.forEach((p) => names(p).forEach((x) => add(n, x))); if (n.id) add(n.type === 'FunctionDeclaration' ? up(anc, isBlock) : n, n.id.name); };
  walk.ancestor(ast, {
    VariableDeclaration(n, _s, anc) { const at = up(anc, n.kind === 'var' ? (x) => isFn(x) || x.type === 'Program' : isBlock); n.declarations.forEach((d) => names(d.id).forEach((x) => add(at, x))); },
    Function: fnDecl,
    ClassDeclaration(n, _s, anc) { if (n.id) add(up(anc, isBlock), n.id.name); },
    ImportDeclaration(n) { n.specifiers.forEach((x) => add(ast, x.local.name)); },
    CatchClause(n) { names(n.param).forEach((x) => add(n, x)); },
  });
  const used = new Set(); const miss = new Map();
  const ref = (name, anc, loc) => { used.add(name); if (GLOBALS.has(name)) return; for (const a of anc) if (scopes.get(a)?.has(name)) return; if (scopes.get(ast)?.has(name)) return; if (!miss.has(name)) miss.set(name, loc.start.line); };
  walk.ancestor(ast, {
    Identifier(n, _s, anc) { ref(n.name, anc, n.loc); },
    VariablePattern(n, _s, anc) { const top = anc.some((a) => ['AssignmentExpression', 'ForOfStatement', 'ForInStatement'].includes(a.type)); if (top) ref(n.name, anc, n.loc); },
    ExportNamedDeclaration(n) { if (!n.source) n.specifiers.forEach((x) => ref(x.local.name, [], n.loc)); },
  });
  for (const [name, line] of miss) { bad += 1; console.log(`${file}:${line} undefined: ${name}`); }
  for (const node of ast.body) if (node.type === 'ImportDeclaration') for (const x of node.specifiers) if (!used.has(x.local.name)) console.log(`${file}:${node.loc.start.line} unused import: ${x.local.name}`);
}
console.log(files.length, 'files,', bad, 'undefined names');
