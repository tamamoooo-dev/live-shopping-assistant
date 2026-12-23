// A phone's connection: proxies that pass everything on to the session's own proxy, slowly. Each port is a line of its own.
// RATE=8 (Mbit/s) DELAY=50 (ms) node slowline.mjs 5301 5302 …   then LINE_LIVE / LINE_NEW for abflyer.mjs
import net from 'node:net';
const up = new URL(process.env.HTTPS_PROXY); const RATE = Number(process.env.RATE || 8) * 125; const DELAY = Number(process.env.DELAY || 50); // bytes a ms
for (const port of process.argv.slice(2)) {
  let free = 0; const line = []; let timer = null; // one queue: with a timer for each piece, two due in the same millisecond can change places
  const pump = () => { timer = null; while (line.length && line[0].at <= Date.now()) line.shift().go(); if (line.length) timer = setTimeout(pump, Math.max(1, line[0].at - Date.now())); };
  const later = (at, go) => { line.push({ at, go }); timer ??= setTimeout(pump, Math.max(1, line[0].at - Date.now())); };
  net.createServer((phone) => {
    const out = net.connect(Number(up.port), up.hostname); let waiting = 0; const ups = []; let upTimer = null;
    const pumpUp = () => { upTimer = null; while (ups.length && ups[0].at <= Date.now()) ups.shift().go(); if (ups.length) upTimer = setTimeout(pumpUp, Math.max(1, ups[0].at - Date.now())); };
    const send = (go) => { ups.push({ at: Date.now() + DELAY / 2, go }); upTimer ??= setTimeout(pumpUp, DELAY / 2); };
    phone.on('data', (d) => send(() => out.writable && out.write(d))); phone.on('end', () => send(() => out.end()));
    const at = (bytes) => { free = Math.max(free, Date.now() + DELAY / 2) + bytes / RATE; return free; };
    out.on('data', (all) => { for (let i = 0; i < all.length; i += 8192) { const d = all.subarray(i, i + 8192); waiting += 1; later(at(d.length), () => { waiting -= 1; if (phone.writable) phone.write(d); if (waiting < 4) out.resume(); }); } if (waiting > 16) out.pause(); });
    out.on('end', () => later(at(0), () => phone.end()));
    const off = () => { phone.destroy(); out.destroy(); }; phone.on('error', off); out.on('error', off); phone.on('close', () => out.destroy());
  }).listen(Number(port), '127.0.0.1', () => console.log('line', port));
}
