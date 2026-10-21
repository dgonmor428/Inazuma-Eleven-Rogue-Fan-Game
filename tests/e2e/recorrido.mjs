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
  // E2E_URL=https://… prueba una versión publicada (sin servidor local)
  if (process.env.E2E_URL) base = process.env.E2E_URL.replace(/\/?$/, '/');
  else { srv = await start({ port: 0, dir: resolve(join(here, '..', '..'), process.env.E2E_DIR || '.'), quiet: true }); base = srv.url; }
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
  await key(p, 'Enter', 500); await key(p, 'ArrowDown', 100);   // menú: «Partido amistoso» es la segunda opción
  await key(p, 'Enter', 500); await key(p, 'Enter', 500); await key(p, 'Enter', 200);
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
  await p.evaluate(() => { localStorage.clear(); localStorage.setItem('ie3ds.perfil', '{roto'); });
  await p.reload(); await p.waitForFunction(() => document.getElementById('boot').hidden);
  await key(p, 'Enter', 800);   // título → menú (el menú ya lee el perfil para enseñar los tickets)
  const r = await p.evaluate(() => ({ copias: Object.keys(localStorage).filter(k => k.includes('danado')).map(k => localStorage.getItem(k)), perfil: localStorage.getItem('ie3ds.perfil') }));
  assert.deepEqual(r.copias, ['{roto']);                       // el dato original se conserva, una sola vez
  assert.notEqual(r.perfil, '{roto');                          // y la clave queda reparada
  assert.ok((await bot(p)).includes('datos guardados dañados'), 'no se mostró el aviso');
  await p.screenshot({ path: join(OUT, 'guardado_danado.png') });
  await key(p, 'Enter', 300);
  assert.ok(!(await bot(p)).includes('datos guardados dañados'), 'el aviso no se cierra');
  assert.ok((await bot(p)).includes('MENÚ PRINCIPAL'));
  await p.reload(); await p.waitForFunction(() => document.getElementById('boot').hidden);   // otra sesión: no se vuelve a copiar
  await key(p, 'Enter', 1000);
  assert.equal(await p.evaluate(() => Object.keys(localStorage).filter(k => k.includes('danado')).length), 1);
  await p.context().close();
});

test('audio: la memoria de pistas decodificadas está limitada', async () => {
  const p = await newPage();
  await key(p, 'Enter', 600);                  // título (desbloquea el audio)
  for (let i = 0; i < 4; i++) await key(p, 'ArrowDown', 80);
  await key(p, 'Enter', 500);   // Sala de música (quinta opción)
  for (let i = 0; i < 6; i++) { await key(p, 'ArrowDown', 80); await key(p, 'Enter', 1500); }
  const st = await p.evaluate(async () => { const s = document.querySelector('script[type=module]').getAttribute('src').replace('main.js', 'audio/sound.js'); return (await import('/' + s)).status(); });
  assert.equal(st.state, 'running');
  assert.ok(st.decoded <= 4, 'pistas decodificadas en memoria: ' + st.decoded);
  await p.context().close();
});

test('modo roguelike: victoria, recompensa, derrota, guardar y continuar', async () => {
  const p = await newPage();
  await p.evaluate(() => localStorage.clear()); await p.reload(); await p.waitForFunction(() => document.getElementById('boot').hidden);
  const waitText = (t, ms = 15000) => p.waitForFunction(x => document.querySelector('#scrBot .ui').innerText.includes(x), t, { timeout: ms });
  const forceEnd = async a => {   // a: goles de tu equipo menos los del rival al final
    await p.waitForFunction(() => window.__ie.match && !window.__ie.match.loading && window.__ie.match.view.cam, null, { timeout: 15000 });
    await p.evaluate(() => { window.__ie.match.s.time = 0.2; });
    await p.waitForFunction(() => window.__ie.match.s.half === 2 && !window.__ie.match.s.pause, null, { timeout: 20000 });
    await p.evaluate(d => { const s = window.__ie.match.s; s.score.A = Math.max(0, d); s.score.B = Math.max(0, -d); s.time = 0.2; }, a);
  };
  await key(p, 'Enter', 500);                      // título → menú
  assert.ok((await bot(p)).includes('Modo roguelike'));
  await key(p, 'Enter', 500); await waitText('MODO ROGUELIKE');
  await p.screenshot({ path: join(OUT, 'rogue_menu.png') });
  await key(p, 'Enter', 500); await waitText('Dificultad');   // Etapa 1 → preparación
  await p.screenshot({ path: join(OUT, 'rogue_preparacion.png') });
  await key(p, 'Enter', 600); await waitText('PARTIDO 1/6');   // ¡Empezar el recorrido! (Normal: 6 partidos, 2 vidas)
  await p.waitForTimeout(400); await p.screenshot({ path: join(OUT, 'rogue_mapa.png') });
  const run0 = await p.evaluate(() => JSON.parse(localStorage.getItem('ie3ds.run')));
  assert.equal(run0.schedule.length, 6); assert.equal(run0.lives, 2); assert.equal(run0.schedule[5], 'Zeus');
  // Partido 1: victoria
  await key(p, 'Enter', 500); await key(p, 'Enter', 200);    // jugar → VS → empezar
  assert.equal(await p.evaluate(() => window.__ie.match && window.__ie.match.p.golden), true);
  await forceEnd(1);
  await waitText('VICTORIA', 20000); await p.waitForTimeout(500);
  assert.ok((await bot(p)).includes('monedas'));
  await p.screenshot({ path: join(OUT, 'rogue_victoria.png') });
  await key(p, 'Enter', 500); await waitText('ELIGE UNA RECOMPENSA');
  await p.waitForTimeout(300); await p.screenshot({ path: join(OUT, 'rogue_recompensa.png') });
  const r1 = await p.evaluate(() => JSON.parse(localStorage.getItem('ie3ds.run')));
  assert.equal(r1.state, 'reward'); assert.equal(r1.rewards.length, 3);
  await key(p, 'Enter', 500); await waitText('PARTIDO 2/6');
  // Partido 2: derrota → pierde una vida y repite rival
  await key(p, 'Enter', 500); await key(p, 'Enter', 200);
  await forceEnd(-1);
  await waitText('DERROTA', 20000);
  const r2 = await p.evaluate(() => JSON.parse(localStorage.getItem('ie3ds.run')));
  assert.equal(r2.lives, 1); assert.equal(r2.index, 1);
  await key(p, 'Enter', 500); await waitText('Vidas 1/2');
  // Guardar y salir → el menú ofrece continuar → vuelve al mismo punto
  await key(p, 'ArrowDown', 80); await key(p, 'ArrowDown', 80); await key(p, 'ArrowDown', 80); await key(p, 'Enter', 500);
  await waitText('MENÚ PRINCIPAL'); assert.ok((await bot(p)).includes('continuar'));
  await p.reload(); await p.waitForFunction(() => document.getElementById('boot').hidden);
  await key(p, 'Enter', 500); await key(p, 'Enter', 500); await waitText('Continuar: Etapa 1 - partido 2/6');
  await key(p, 'Enter', 500); await waitText('PARTIDO 2/6');
  const prof = await p.evaluate(() => JSON.parse(localStorage.getItem('ie3ds.perfil')));
  assert.ok(prof.coins > 60 && prof.tickets >= 11, JSON.stringify({ c: prof.coins, t: prof.tickets }));
  assert.equal(prof.story.s1.best, 1);
  await p.context().close();
});

test('gacha: tirada x10 con los tickets de inicio, cápsulas y colección', async () => {
  const p = await newPage();
  await p.evaluate(() => localStorage.clear()); await p.reload(); await p.waitForFunction(() => document.getElementById('boot').hidden);
  await key(p, 'Enter', 500); await key(p, 'ArrowDown', 80); await key(p, 'ArrowDown', 80);
  assert.ok((await bot(p)).includes('10 tickets'));
  await key(p, 'Enter', 500);
  assert.ok((await bot(p)).includes('GACHA'));
  await p.waitForTimeout(300); await p.screenshot({ path: join(OUT, 'gacha.png') });
  await key(p, 'ArrowRight', 100); await key(p, 'Enter', 600);          // Tirar x10
  await p.screenshot({ path: join(OUT, 'gacha_maquina.png') });
  await key(p, 'Enter', 1400);                                           // girar la manivela
  assert.equal(await p.evaluate(() => document.querySelectorAll('#scrBot .btn.cap').length), 10);
  await key(p, 'Escape', 200);                                           // abrir todas
  await p.waitForFunction(() => document.querySelector('#scrBot .ui').innerText.includes('Continuar'), null, { timeout: 20000 });
  await p.waitForTimeout(200); await p.screenshot({ path: join(OUT, 'gacha_capsulas.png') });
  const P = await p.evaluate(() => JSON.parse(localStorage.getItem('ie3ds.perfil')));
  assert.equal(P.tickets, 0); assert.equal(P.pulls, 10);
  const stars = Object.values(P.coll).reduce((a, o) => a + o.stars, 0) + Object.keys(P.techs).length;
  assert.ok(Object.keys(P.coll).length >= 13 && stars > 13 || P.coins > 60, 'la tirada no cambió la colección');
  await key(p, 'Escape', 500);
  assert.ok((await bot(p)).includes('GACHA'));
  await p.context().close();
});

test('plantilla: ficha, entrenamiento con monedas y técnicas', async () => {
  const p = await newPage();
  await p.evaluate(() => localStorage.clear()); await p.reload(); await p.waitForFunction(() => document.getElementById('boot').hidden);
  await key(p, 'Enter', 500); for (let i = 0; i < 3; i++) await key(p, 'ArrowDown', 80);
  await key(p, 'Enter', 500);
  assert.ok((await bot(p)).includes('PLANTILLA'));
  await p.waitForTimeout(300); await p.screenshot({ path: join(OUT, 'plantilla.png') });
  await key(p, 'Enter', 500);                                            // primer jugador (legendario: Mark/Axel/Jude)
  const id = await p.evaluate(() => { const P = JSON.parse(localStorage.getItem('ie3ds.perfil') || '{}'); return P; });
  void id;
  assert.ok((await bot(p)).includes('Entrenar'));
  await p.screenshot({ path: join(OUT, 'plantilla_ficha.png') });
  await key(p, 'Escape', 400); for (let i = 0; i < 4; i++) await key(p, 'ArrowDown', 80);   // un jugador no legendario
  await key(p, 'Enter', 500);
  const before = await p.evaluate(() => JSON.parse(localStorage.getItem('ie3ds.perfil') || '{}').coins ?? 60);
  await key(p, 'Enter', 400);                                            // Entrenar Tiro
  const P = await p.evaluate(() => JSON.parse(localStorage.getItem('ie3ds.perfil')));
  assert.equal(P.coins, before - 15);
  assert.ok(Object.values(P.coll).some(o => o.up && o.up.tiro === 1));
  // técnicas: abrir el hueco 1 y volver
  for (let i = 0; i < 7; i++) await key(p, 'ArrowDown', 60);
  await key(p, 'Enter', 400);
  assert.ok((await bot(p)).includes('TÉCNICA 1'));
  await p.screenshot({ path: join(OUT, 'plantilla_tecnica.png') });
  await key(p, 'Escape', 300);
  await p.context().close();
});

test('sin errores de consola ni recursos que fallen', () => {
  assert.deepEqual(errores, []);
  assert.deepEqual(fallos, []);
});
