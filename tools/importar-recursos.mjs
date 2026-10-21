// Importa los recursos de terceros (sprites, interfaz, audio y datos) desde el ZIP de referencia
// ya descomprimido, y comprueba que son exactamente los esperados (hashes de data/manifest.json).
// Estos recursos NO se guardan en Git (ver .gitignore y LICENCIAS.md).
//
// Uso:  node tools/importar-recursos.mjs [carpeta]
//   carpeta: la que contiene index.html, sprites/, ui/ y audio/ (por defecto ../_original)
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { ROOT, sha, extractGame } from './extract-data.mjs';

const src = resolve(process.argv[2] || join(ROOT, '..', '_original'));
for (const need of ['index.html', 'sprites', 'ui', 'audio']) {
  if (!existsSync(join(src, need))) {
    console.error(`Falta ${need} en ${src}.\nDescomprime inazuma_rogue_completo.zip y pasa esa carpeta: node tools/importar-recursos.mjs <carpeta>`);
    process.exit(1);
  }
}
const manifest = JSON.parse(readFileSync(join(ROOT, 'data', 'manifest.json'), 'utf8'));
if (sha(readFileSync(join(src, 'index.html'))) !== manifest.source.sha256) console.warn('Aviso: el index.html no es el de referencia (hash distinto).');

let copied = 0;
for (const dir of ['sprites', 'ui', 'audio']) {
  mkdirSync(join(ROOT, 'assets', dir), { recursive: true });
  for (const f of readdirSync(join(src, dir))) { cpSync(join(src, dir, f), join(ROOT, 'assets', dir, f)); copied++; }
}
const r = extractGame(join(src, 'index.html'));

// Verificación completa contra el manifiesto
const problems = [];
for (const dir of ['sprites', 'ui', 'audio']) for (const e of manifest.assets[dir]) {
  const p = join(ROOT, 'assets', dir, e.file);
  if (!existsSync(p)) problems.push('falta ' + dir + '/' + e.file);
  else if (sha(readFileSync(p)).slice(0, 16) !== e.sha) problems.push('distinto ' + dir + '/' + e.file);
}
if (manifest.data && manifest.data['game.json'] && manifest.data['game.json'] !== r.jsonSha) problems.push('data/game.json distinto del esperado');
console.log(`Copiados ${copied} archivos y extraído data/game.json (${r.game.players.length} jugadores).`);
if (problems.length) { console.error('PROBLEMAS:\n' + problems.join('\n')); process.exit(2); }
console.log('Verificación: todo coincide con data/manifest.json.');
