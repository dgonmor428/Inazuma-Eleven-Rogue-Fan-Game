// Build de producción sin dependencias: genera dist/ listo para un hosting estático.
// Uso:  node tools/build.mjs [--zip]
//
//   dist/index.html            página (apunta al código versionado)
//   dist/v/<versión>/src, styles   código: cada versión en su carpeta → sin mezclas de caché al actualizar
//   dist/data/game.json        datos (se piden con ?v=<versión>)
//   dist/assets/               recursos (no cambian entre versiones)
//   dist/AVISO.txt, build.json aviso legal y resumen del build
//   --zip → releases/inazuma-<versión>.zip + .sha256 (fuera de Git; ZIP generado sin herramientas externas)
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { deflateRawSync, crc32 } from 'node:zlib';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const DIST = join(ROOT, 'dist');
const VERSION = (readFileSync(join(ROOT, 'src', 'version.js'), 'utf8').match(/VERSION = '([^']+)'/) || [])[1];
if (!VERSION) throw new Error('No encuentro VERSION en src/version.js');
for (const need of ['assets/sprites', 'assets/ui', 'assets/audio', 'data/game.json'])
  if (!existsSync(join(ROOT, need))) { console.error(`Falta ${need}: importa los recursos con  node tools/importar-recursos.mjs <carpeta>`); process.exit(1); }

const sha = b => createHash('sha256').update(b).digest('hex');
const walk = d => readdirSync(d).flatMap(f => statSync(join(d, f)).isDirectory() ? walk(join(d, f)) : [join(d, f)]);
const V = join(DIST, 'v', VERSION);

// El enlace con el proyecto de Vercel (dist/.vercel) se conserva entre builds
const vercelLink = join(DIST, '.vercel', 'project.json');
const keepLink = existsSync(vercelLink) ? readFileSync(vercelLink) : null;
rmSync(DIST, { recursive: true, force: true });
mkdirSync(V, { recursive: true });
if (keepLink) { mkdirSync(join(DIST, '.vercel'), { recursive: true }); writeFileSync(vercelLink, keepLink); }
cpSync(join(ROOT, 'src'), join(V, 'src'), { recursive: true });
mkdirSync(join(V, 'styles'), { recursive: true });
// El CSS pasa a estar 3 niveles por debajo de dist/: se corrigen sus url() a los recursos
const css = readFileSync(join(ROOT, 'styles', 'main.css'), 'utf8').replaceAll('url("../assets/', 'url("../../../assets/');
writeFileSync(join(V, 'styles', 'main.css'), css);
cpSync(join(ROOT, 'assets'), join(DIST, 'assets'), { recursive: true });
mkdirSync(join(DIST, 'data'), { recursive: true });
cpSync(join(ROOT, 'data', 'game.json'), join(DIST, 'data', 'game.json'));

let html = readFileSync(join(ROOT, 'index.html'), 'utf8');
const swaps = [['href="styles/main.css"', `href="v/${VERSION}/styles/main.css"`], ['src="src/main.js"', `src="v/${VERSION}/src/main.js"`]];
for (const [a, b] of swaps) { if (!html.includes(a)) throw new Error('index.html no contiene ' + a); html = html.replace(a, b); }
writeFileSync(join(DIST, 'index.html'), html);

// Vercel: index.html sin caché; el código versionado y los recursos, con caché larga
writeFileSync(join(DIST, 'vercel.json'), JSON.stringify({
  headers: [
    { source: '/', headers: [{ key: 'Cache-Control', value: 'no-cache' }] },
    { source: '/index.html', headers: [{ key: 'Cache-Control', value: 'no-cache' }] },
    { source: '/v/(.*)', headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }] },
    { source: '/assets/(.*)', headers: [{ key: 'Cache-Control', value: 'public, max-age=604800' }] },
  ],
}, null, 1));

// Nunca se publican archivos de entorno ni el enlace local (vercel link crea .env.local con un token)
writeFileSync(join(DIST, '.vercelignore'), ['.env*', '.gitignore', '.vercel', ''].join('\n'));

writeFileSync(join(DIST, 'AVISO.txt'), `Inazuma Eleven - recreación para navegador (versión ${VERSION})

Proyecto de fans, gratuito, no oficial y sin relación con LEVEL-5 ni con Nintendo.
Inazuma Eleven, sus personajes, nombres, gráficos, música y textos pertenecen a sus titulares.
Este paquete contiene material de terceros cuya redistribución puede requerir su autorización
(detalle en LICENCIAS.md del código fuente). Si eres titular de derechos y quieres que se retire
algún contenido, contacta con el responsable de la publicación.
`);

// Comprobaciones del build: imports relativos y rutas de recursos de todo el código copiado
const files = walk(DIST).filter(f => !f.includes(sep + '.vercel' + sep));
const problems = [];
for (const f of files.filter(f => f.endsWith('.js'))) {
  const t = readFileSync(f, 'utf8');
  for (const m of t.matchAll(/(?:import|export)[^'"]*?from '(\.[^']+)'|import\('(\.[^']+)'\)/g)) {
    const p = resolve(dirname(f), m[1] || m[2]);
    if (!existsSync(p)) problems.push(`${relative(DIST, f)} importa ${m[1] || m[2]} (no existe)`);
  }
  for (const m of t.matchAll(/'(assets\/(?:sprites|ui|audio)\/[A-Za-z0-9_.-]+\.(?:png|mp3|ttf))'/g))
    if (!existsSync(join(DIST, m[1]))) problems.push(`${relative(DIST, f)} usa ${m[1]} (no existe)`);
}
for (const m of css.matchAll(/url\("([^"]+)"\)/g)) if (!existsSync(resolve(join(V, 'styles'), m[1]))) problems.push('main.css: ' + m[1] + ' no existe');
if (problems.length) { console.error('ERRORES DEL BUILD:\n' + problems.join('\n')); process.exit(2); }

const bytes = files.reduce((a, f) => a + statSync(f).size, 0);
const info = { version: VERSION, fecha: new Date().toISOString(), archivos: files.length + 1, mb: +(bytes / 1e6).toFixed(1), gameJsonSha256: sha(readFileSync(join(DIST, 'data', 'game.json'))) };
writeFileSync(join(DIST, 'build.json'), JSON.stringify(info, null, 1));
console.log(`dist/ listo: versión ${VERSION}, ${info.archivos} archivos, ${info.mb} MB`);

// ZIP mínimo sin dependencias (PNG/MP3/TTF se guardan sin comprimir; el resto, con deflate)
function writeZip(zipPath, baseDir, list) {
  const parts = [], central = []; let offset = 0;
  const STORE = /\.(png|mp3|ttf|zip)$/i;
  for (const f of list) {
    const name = Buffer.from(relative(baseDir, f).split(sep).join('/'), 'utf8');
    const data = readFileSync(f), crc = crc32(data);
    const store = STORE.test(f), body = store ? data : deflateRawSync(data, { level: 9 });
    const method = store ? 0 : 8;
    const lh = Buffer.alloc(30);
    lh.writeUInt32LE(0x04034b50, 0); lh.writeUInt16LE(20, 4); lh.writeUInt16LE(0x0800, 6); lh.writeUInt16LE(method, 8);
    lh.writeUInt16LE(0, 10); lh.writeUInt16LE(0x21, 12); lh.writeUInt32LE(crc, 14); lh.writeUInt32LE(body.length, 18);
    lh.writeUInt32LE(data.length, 22); lh.writeUInt16LE(name.length, 26); lh.writeUInt16LE(0, 28);
    parts.push(lh, name, body);
    const ch = Buffer.alloc(46);
    ch.writeUInt32LE(0x02014b50, 0); ch.writeUInt16LE(20, 4); ch.writeUInt16LE(20, 6); ch.writeUInt16LE(0x0800, 8); ch.writeUInt16LE(method, 10);
    ch.writeUInt16LE(0, 12); ch.writeUInt16LE(0x21, 14); ch.writeUInt32LE(crc, 16); ch.writeUInt32LE(body.length, 20); ch.writeUInt32LE(data.length, 24);
    ch.writeUInt16LE(name.length, 28); ch.writeUInt32LE(offset, 42);
    central.push(ch, name);
    offset += lh.length + name.length + body.length;
  }
  const cd = Buffer.concat(central), end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(list.length, 8); end.writeUInt16LE(list.length, 10);
  end.writeUInt32LE(cd.length, 12); end.writeUInt32LE(offset, 16);
  writeFileSync(zipPath, Buffer.concat([...parts, cd, end]));
}

if (process.argv.includes('--zip')) {
  const REL = join(ROOT, 'releases'); mkdirSync(REL, { recursive: true });
  const zip = join(REL, `inazuma-${VERSION}.zip`);
  writeZip(zip, DIST, walk(DIST).filter(f => !f.includes(sep + '.vercel' + sep)).sort());
  const h = sha(readFileSync(zip));
  writeFileSync(zip + '.sha256', `${h}  inazuma-${VERSION}.zip
`);
  console.log(`ZIP: releases${sep}inazuma-${VERSION}.zip (${(statSync(zip).size / 1e6).toFixed(1)} MB) sha256 ${h.slice(0, 16)}...`);
}
