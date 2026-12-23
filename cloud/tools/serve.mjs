// Serves the folders given (port=folder …), each answer held back like a phone's connection.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import zlib from 'node:zlib';
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.webmanifest': 'application/manifest+json', '.ico': 'image/x-icon' };
const WAIT = Number(process.env.WAIT || 60);
for (const pair of process.argv.slice(2)) {
  const [port, root] = [pair.slice(0, pair.indexOf('=')), pair.slice(pair.indexOf('=') + 1)];
  http.createServer((req, res) => {
    let p = decodeURIComponent(new URL(req.url, 'http://x').pathname); if (p === '/') p = '/index.html';
    fs.readFile(path.join(root, path.normalize(p)), (err, data) => setTimeout(() => {
      if (err) { res.writeHead(404); return res.end(); }
      const head = { 'Content-Type': TYPES[path.extname(p)] || 'application/octet-stream', 'Cache-Control': 'max-age=600' };
      if (/\.(js|css|html)$/.test(p)) { head['Content-Encoding'] = 'gzip'; data = zlib.gzipSync(data, { level: 4 }); }
      res.writeHead(200, head); res.end(data);
    }, WAIT));
  }).listen(Number(port), '127.0.0.1', () => console.log(port, root));
}
