// Servidor estático mínimo (sin dependencias) para jugar en local.
// Uso:  node server.js [puerto] [--dir carpeta] [--abrir]
//   puerto   por defecto 3080; si está ocupado prueba los 10 siguientes
//   --dir    carpeta que se sirve (por defecto, la del juego; p. ej. --dir dist para probar el build)
//   --abrir  abre el navegador cuando el servidor está listo
import { createServer } from 'node:http';
import { createReadStream, statSync } from 'node:fs';
import { extname, join, normalize, resolve, sep, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { exec } from 'node:child_process';

export const DEFAULT_PORT = 3080;
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.md': 'text/markdown; charset=utf-8',
  '.png': 'image/png', '.mp3': 'audio/mpeg', '.ttf': 'font/ttf', '.ico': 'image/x-icon', '.svg': 'image/svg+xml',
};

function handler(root) {
  return (req, res) => {
    let path;
    try { path = decodeURIComponent(new URL(req.url, 'http://x').pathname); } catch { res.writeHead(400).end(); return; }
    if (path.endsWith('/')) path += 'index.html';
    const file = resolve(join(root, normalize(path)));
    if (file !== root && !file.startsWith(root + sep)) { res.writeHead(403).end(); return; }
    let st;
    try { st = statSync(file); } catch { res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end('No encontrado: ' + path); return; }
    if (!st.isFile()) { res.writeHead(404).end(); return; }
    const headers = { 'Content-Type': TYPES[extname(file).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-cache', 'Accept-Ranges': 'bytes' };
    const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || '');
    if (range) {
      const a = range[1] ? +range[1] : 0, b = range[2] ? Math.min(+range[2], st.size - 1) : st.size - 1;
      res.writeHead(206, { ...headers, 'Content-Range': `bytes ${a}-${b}/${st.size}`, 'Content-Length': b - a + 1 });
      createReadStream(file, { start: a, end: b }).pipe(res);
    } else {
      res.writeHead(200, { ...headers, 'Content-Length': st.size });
      if (req.method === 'HEAD') res.end(); else createReadStream(file).pipe(res);
    }
  };
}

// Arranca el servidor; si el puerto está ocupado prueba los siguientes. Devuelve { server, port, url }.
export function start({ port = DEFAULT_PORT, dir = dirname(fileURLToPath(import.meta.url)), tries = 10, quiet = false } = {}) {
  const root = resolve(dir);
  return new Promise((ok, fail) => {
    const attempt = (p, left) => {
      const server = createServer(handler(root));
      server.once('error', e => {
        if (e.code === 'EADDRINUSE' && left > 0 && p !== 0) { if (!quiet) console.log(`El puerto ${p} está ocupado; pruebo el ${p + 1}…`); attempt(p + 1, left - 1); }
        else fail(e);
      });
      server.listen(p, '127.0.0.1', () => {
        const real = server.address().port, url = `http://localhost:${real}/`;
        if (!quiet) console.log(`Inazuma Eleven (recreación) → ${url}   (carpeta: ${root})`);
        ok({ server, port: real, url });
      });
    };
    attempt(port, tries);
  });
}

// Ejecutado directamente (no importado por las pruebas)
if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const args = process.argv.slice(2);
  const num = args.find(a => /^\d+$/.test(a));
  const di = args.indexOf('--dir');
  const here = dirname(fileURLToPath(import.meta.url));
  const { url } = await start({ port: num ? +num : +(process.env.PORT || DEFAULT_PORT), dir: di >= 0 ? resolve(here, args[di + 1]) : here });
  if (args.includes('--abrir')) exec(process.platform === 'win32' ? `start "" "${url}"` : process.platform === 'darwin' ? `open "${url}"` : `xdg-open "${url}"`);
}
