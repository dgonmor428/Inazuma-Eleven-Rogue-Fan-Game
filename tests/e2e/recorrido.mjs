// Pruebas de extremo a extremo en un navegador real (Chromium: Brave, Chrome o Edge), con fotogramas reales.
// Uso:  npm run test:e2e        (o NAVEGADOR="ruta\al\navegador.exe" npm run test:e2e)
// Necesita: npm install (playwright-core, solo desarrollo) y los recursos importados (npm run recursos).
// Las capturas se guardan en tests/e2e/salida/ (no se versionan).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import { start } from '../../server.js';

const here = dirname(fileURLToPath(import.meta.url));
const OUT = join(here, 'salida');
mkdirSync(OUT, { recursive: true });
const CANDIDATOS = [
  process.env.NAVEGADOR,
  'C:/Program Files/BraveSoftware/Brave-Browser/Application/brave.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/usr/bin/chromium', '/usr/bin/google-chrome',
].filter(Boolean);
const executablePath = CANDIDATOS.find(p => existsSync(p));

let browser, srv, base;
const errores = [], fallos = [];
before(async () => {
  assert.ok(executablePath, 'No encuentro un navegador Chromium. Indica uno con la variable NAVEGADOR.');
  // E2E_DIR=dist prueba el build de producción en vez del código de desarrollo
  srv = await start({ port: 0, dir: resolve(join(here, '..', '..'), process.env.E2E_DIR || '.'), quiet: true });
  base = srv.url;
  browser = await chromium.launch({ executablePath, headless: true, args: ['--autoplay-policy=no-user-gesture-required', '--mute-audio'] });
});
after(async () => { await browser?.close(); srv?.server.close(); });

async function newPage(w = 1600, h = 900) {
  const page = await (await browser.newContext()).newPage();
  page.on('console', m => { if (m.type() === 'error') errores.push(m.text()); });
  page.on('pageerror', e => errores.push('pageerror: ' + e.message));
  page.on('response', r => { if (r.status() >= 400) fallos.push(r.status() + ' ' + r.url()); });
  page.on('requestfailed', r => fallos.push('fallida ' + r.url()));
  await page.setViewportSize({ width: w, height: h });
  await page.goto(base);
  await page.waitForFunction(() => document.getElementById('boot').hidden);
  return page;
}
const bot = p => p.evaluate(() => document.querySelector('#scrBot .ui').innerText.replace(/\s+/g, ' '));
const key = async (p, k, ms = 350) => { await p.keyboard.press(k); await p.waitForTimeout(ms); };
async function toMatch(p) {
  await key(p, 'Enter', 500); await key(p, 'Enter', 500); await key(p, 'Enter', 500); await key(p, 'Enter', 200);
  await p.waitForFunction(() => window.__ie.match && !window.__ie.match.loading && window.__ie.match.view.cam, null, { timeout: 15000 });
}

test('la consola cabe en distintas ventanas', async () => {
  for (const [w, h, capa] of [[1920, 1080, 'horiz'], [1366, 768, 'horiz'], [1280, 720, 'horiz'], [900, 1000, 'vert'], [600, 500, null]]) {
    const p = await newPage(w, h);
    const r = await p.evaluate(() => { const d = document.getElementById('ds'), b = d.getBoundingClientRect(); return { capa: d.className, cabe: b.left >= 0 && b.top >= 0 && b.right <= innerWidth + 0.5 && b.bottom <= innerHeight + 0.5 }; });
    assert.ok(r.cabe, `no cabe en ${w}x${h}`);
    if (capa) assert.equal(r.capa, capa, `${w}x${h}`);
    await p.screenshot({ path: join(OUT, `ventana_${w}x${h}.png`) });
    await p.context().close();
  }
});

test('partido: fotogramas, teclado, final, revancha, pausa y abandono', async () => {
  const p = await newPage();
  await toMatch(p);
  const perf = await p.evaluate(async () => {
    const S = window.__ie.match, t0 = S.s.time; let n = 0; const start = performance.now();
    await new Promise(r => { const f = now => { n++; if (now - start < 3000) requestAnimationFrame(f); else r(); }; requestAnimationFrame(f); });
    return { fps: n / 3, avance: t0 - S.s.time };
  });
  assert.ok(perf.fps >= 50, 'fps bajos: ' + perf.fps);
  assert.ok(perf.avance > 2, 'el reloj no avanza: ' + perf.avance);
  // el partido es aleatorio: se le da el balón a tu jugador y se aparta a los rivales para que el tiro sea seguro
  await p.evaluate(() => { const s = window.__ie.match.s, me = s.players.find(q => q.id === s.controlledId); for (const o of s.players) if (o.team === 'B') o.stun = 3; s.ball.owner = me; s.pause = null; });
  await p.keyboard.down('KeyL'); await p.waitForTimeout(500); await p.keyboard.up('KeyL'); await p.waitForTimeout(300);
  assert.ok(await p.evaluate(() => window.__ie.match.s.stats.A.shots + window.__ie.match.s.stats.B.shots) >= 1, 'no se registró ningún tiro');
  await p.screenshot({ path: join(OUT, 'partido.png') });
  // fin de las dos partes
  await p.evaluate(() => { window.__ie.match.s.time = 0.2; });
  await p.waitForFunction(() => window.__ie.match.s.half === 2 && !window.__ie.match.s.pause, null, { timeout: 20000 });
  await p.evaluate(() => { window.__ie.match.s.time = 0.2; });
  await p.waitForFunction(() => document.querySelector('#scrBot .ui').innerText.includes('RESULTADO'), null, { timeout: 20000 });
  await p.waitForTimeout(500);   // deja terminar el fundido de entrada
  await p.screenshot({ path: join(OUT, 'resultado.png') });
  // revancha
  const old = await p.evaluateHandle(() => window.__ie.match);
  await key(p, 'Enter', 600); await key(p, 'Enter', 200);
  await p.waitForFunction(o => window.__ie.match !== o && !window.__ie.match.loading && window.__ie.match.view.cam, old, { timeout: 15000 });
  // pausa automática al ocultar la pestaña
  await p.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); });
  await p.waitForTimeout(200);
  assert.ok((await bot(p)).includes('PAUSA'), 'no se pausó al ocultar la pestaña');
  await p.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => false }); document.dispatchEvent(new Event('visibilitychange')); });
  const t1 = await p.evaluate(() => window.__ie.match.s.time); await p.waitForTimeout(600);
  assert.equal(await p.evaluate(() => window.__ie.match.s.time), t1, 'el reloj avanza en pausa');
  // abandonar
  await key(p, 'ArrowDown', 100); await key(p, 'ArrowDown', 100); await key(p, 'Enter', 200);
  await p.waitForFunction(() => document.querySelector('#scrBot .ui').innerText.includes('Abandono'), null, { timeout: 15000 });
  await p.context().close();
});

test('guardado dañado: una sola copia y aviso inmediato', async () => {
  const p = await newPage();
  await p.evaluate(() => { localStorage.clear(); localStorage.setItem('ie3ds.equipo', '{roto'); });
  await p.reload(); await p.waitForFunction(() => document.getElementById('boot').hidden);
  await key(p, 'Enter', 500); await key(p, 'Enter', 1500);   // título → menú → amistoso (lee el equipo)
  const r = await p.evaluate(() => ({ copias: Object.keys(localStorage).filter(k => k.includes('danado')).length, reparado: localStorage.getItem('ie3ds.equipo') }));
  assert.equal(r.copias, 1);
  assert.match(r.reparado, /"lineup":\[1,3,2,6,10\]/);
  assert.ok((await bot(p)).includes('datos guardados dañados'), 'no se mostró el aviso');
  await p.screenshot({ path: join(OUT, 'guardado_danado.png') });
  await key(p, 'Enter', 300);
  assert.ok(!(await bot(p)).includes('datos guardados dañados'), 'el aviso no se cierra');
  await p.context().close();
});

test('audio: la memoria de pistas decodificadas está limitada', async () => {
  const p = await newPage();
  await key(p, 'Enter', 600);                  // título (desbloquea el audio)
  await key(p, 'ArrowDown', 100); await key(p, 'Enter', 500);   // Sala de música
  for (let i = 0; i < 6; i++) { await key(p, 'ArrowDown', 80); await key(p, 'Enter', 1500); }
  const st = await p.evaluate(async () => { const s = document.querySelector('script[type=module]').getAttribute('src').replace('main.js', 'audio/sound.js'); return (await import('/' + s)).status(); });
  assert.equal(st.state, 'running');
  assert.ok(st.decoded <= 4, 'pistas decodificadas en memoria: ' + st.decoded);
  await p.context().close();
});

test('sin errores de consola ni recursos que fallen', () => {
  assert.deepEqual(errores, []);
  assert.deepEqual(fallos, []);
});
