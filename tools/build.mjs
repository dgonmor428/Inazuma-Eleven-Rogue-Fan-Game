// Build de producción sin dependencias: genera dist/ listo para un hosting estático.
// Uso:  node tools/build.mjs [--zip]
//
//   dist/index.html            página (apunta al código versionado)
//   dist/v/<versión>/src, styles   código: cada versión en su carpeta → sin mezclas de caché al actualizar
//   dist/data/game.json        datos (se piden con ?v=<versión>)
//   dist/assets/               recursos (no cambian entre versiones)
//   dist/AVISO.txt, build.json aviso legal y resumen del build
//   --zip → releases/inazuma-<versión>.zip + .sha256 (fuera de Git)
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const DIST = join(ROOT, 'dist');
const VERSION = (readFileSync(join(ROOT, 'src', 'version.js'), 'utf8').match(/VERSION = '([^']+)'/) || [])[1];
if (!VERSION) throw new Error('No encuentro VERSION en src/version.js');
for (const need of ['assets/sprites', 'assets/ui', 'assets/audio', 'data/game.json'])
  if (!existsSync(join(ROOT, need))) { console.error(`Falta ${need}: importa los recursos con  node tools/importar-recursos.mjs <carpeta>`); process.exit(1); }

const sha = b => createHash('sha256').update(b).digest('hex');
const walk = d => readdirSync(d).flatMap(f => statSync(join(d, f)).isDirectory() ? walk(join(d, f)) : [join(d, f)]);
const V = join(DIST, 'v', VERSION);

rmSync(DIST, { recursive: true, force: true });
mkdirSync(V, { recursive: true });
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

writeFileSync(join(DIST, 'AVISO.txt'), `Inazuma Eleven - recreación para navegador (versión ${VERSION})

Proyecto de fans, gratuito, no oficial y sin relación con LEVEL-5 ni con Nintendo.
Inazuma Eleven, sus personajes, nombres, gráficos, música y textos pertenecen a sus titulares.
Este paquete contiene material de terceros cuya redistribución puede requerir su autorización
(detalle en LICENCIAS.md del código fuente). Si eres titular de derechos y quieres que se retire
algún contenido, contacta con el responsable de la publicación.
`);

// Comprobaciones del build: imports relativos y rutas de recursos de todo el código copiado
const files = walk(DIST);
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

if (process.argv.includes('--zip')) {
  const REL = join(ROOT, 'releases'); mkdirSync(REL, { recursive: true });
  const zip = join(REL, `inazuma-${VERSION}.zip`);
  rmSync(zip, { force: true });
  // tar de Windows 10+ (bsdtar) y de la mayoría de sistemas crea ZIP con -a
  execFileSync('tar', ['-a', '-c', '-f', zip, '-C', DIST, '.'], { stdio: 'inherit' });
  const h = sha(readFileSync(zip));
  writeFileSync(zip + '.sha256', `${h}  inazuma-${VERSION}.zip\n`);
  console.log(`ZIP: releases${sep}inazuma-${VERSION}.zip (${(statSync(zip).size / 1e6).toFixed(1)} MB) sha256 ${h.slice(0, 16)}…`);
}
