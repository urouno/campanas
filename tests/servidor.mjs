// Sirve la app en esta computadora con una hoja simulada. Uso: node servidor.mjs PUERTO [DATOS.json]. Clave: clave-de-prueba-larga
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { hojaSimulada } from './hoja-simulada.mjs';
const [puerto = '8771', datos] = process.argv.slice(2), raiz = path.resolve(import.meta.dirname, '..'), h = hojaSimulada({ reloj: { get ms() { return Date.now(); } } });
h.menu('ponerClave', 'clave-de-prueba-larga');
if (datos) for (const [t, f] of Object.entries(JSON.parse(fs.readFileSync(datos, 'utf8')))) { const s = h.mundo.hoja_(t); if (f.length) h.mundo.escribe_(s, 2, f, t); }
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };
http.createServer((q, r) => {
  const u = new URL(q.url, 'http://x');
  if (q.method === 'POST' && u.pathname === '/hoja') { let b = ''; q.on('data', (c) => { b += c; }); q.on('end', () => { const s = JSON.stringify(h.manda(b)); setTimeout(() => r.writeHead(200, { 'content-type': 'application/json' }).end(s), 250); }); return; }
  const p = path.join(raiz, u.pathname === '/' ? 'index.html' : decodeURIComponent(u.pathname));
  if (!p.startsWith(raiz) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) return r.writeHead(404).end();
  r.writeHead(200, { 'content-type': MIME[path.extname(p)] || 'application/octet-stream', 'cache-control': 'no-store' }).end(fs.readFileSync(p));
}).listen(+puerto, '127.0.0.1', () => console.log('http://127.0.0.1:' + puerto));
