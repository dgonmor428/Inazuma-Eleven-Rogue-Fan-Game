// Extrae el catálogo GAME (jugadores, técnicas, equipos…) del index.html original sin modificarlo
// y lo guarda tal cual en data/game.json.
// Uso:  node tools/extract-data.mjs [ruta/al/index.html] [--manifiesto]
//   --manifiesto  vuelve a generar data/manifest.json (hashes de los recursos de assets/ y de game.json)
import { readFileSync, writeFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join, resolve, basename } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
export const ROOT = resolve(here, '..');
export const sha = buf => createHash('sha256').update(buf).digest('hex');

export function extractGame(htmlPath) {
  const html = readFileSync(htmlPath, 'utf8');
  const start = html.indexOf('<script>const GAME = ');
  if (start < 0) throw new Error('No encuentro «const GAME = » en ' + htmlPath);
  const end = html.indexOf('</script>', start);
  const body = html.slice(start + '<script>const GAME = '.length, end).trim().replace(/;$/, '');
  const game = JSON.parse(body);
  const out = JSON.stringify(game);
  writeFileSync(join(ROOT, 'data', 'game.json'), out);
  return { game, htmlSha: sha(readFileSync(htmlPath)), jsonSha: sha(Buffer.from(out)) };
}

export function buildManifest(htmlPath, htmlSha, jsonSha) {
  const listing = {};
  for (const dir of ['sprites', 'ui', 'audio']) {
    const abs = join(ROOT, 'assets', dir);
    listing[dir] = readdirSync(abs).sort().map(f => ({ file: f, bytes: statSync(join(abs, f)).size, sha: sha(readFileSync(join(abs, f))).slice(0, 16) }));
  }
  const game = JSON.parse(readFileSync(join(ROOT, 'data', 'game.json'), 'utf8'));
  return {
    source: { file: basename(htmlPath), sha256: htmlSha, zip: 'inazuma_rogue_completo.zip', zipSha256: '07d365018cf61a47af134f04fe9ae73659d6ef27a6af1677088bf9e66b7acf4f' },
    data: { 'game.json': jsonSha },
    counts: { players: game.players.length, techniques: Object.keys(game.techniques).length, teams: game.teams.length,
      sprites: listing.sprites.length, ui: listing.ui.length, audio: listing.audio.length },
    assets: listing,
  };
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const args = process.argv.slice(2);
  const src = resolve(args.find(a => !a.startsWith('--')) || join(ROOT, '..', '_original', 'index.html'));
  if (!existsSync(src)) { console.error('No existe ' + src); process.exit(1); }
  const r = extractGame(src);
  console.log('data/game.json:', r.game.players.length, 'jugadores,', Object.keys(r.game.techniques).length, 'técnicas,', r.game.teams.length, 'equipos');
  if (args.includes('--manifiesto')) {
    writeFileSync(join(ROOT, 'data', 'manifest.json'), JSON.stringify(buildManifest(src, r.htmlSha, r.jsonSha), null, 1));
    console.log('data/manifest.json regenerado');
  }
}
