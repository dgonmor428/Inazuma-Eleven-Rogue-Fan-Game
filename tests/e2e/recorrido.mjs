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
  await p.waitForFunction(() => window.__ie.match && !window.__ie.match.loading && window.__ie.match.view.cam && !window.__ie.match.s.pause, null, { timeout: 15000 });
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

// Utilidades del partido: estado del motor y posición en la ventana de un punto del campo o de un jugador
const st = (p, f, arg) => p.evaluate(f, arg);
const at = (p, x, y) => p.evaluate(([x, y]) => window.__ie.match.clientOf(x, y), [x, y]);
const body = (p, id) => p.evaluate(id => { const S = window.__ie.match, q = S.s.players.find(o => o.id === id), c = S.clientOf(q.x, q.y), k = document.querySelector('#scrBot canvas').getBoundingClientRect().height / 192; return { x: c.x, y: c.y - 12 * k }; }, id);
// Coloca una jugada: tu jugador con el balón en (x, y), rivales de campo lejos y sin batalla pendiente
const setup = (p, x, y) => p.evaluate(([x, y]) => {
  const S = window.__ie.match, s = S.s, h = s.players.find(q => q.team === 'A' && q.role === 'DEL') || s.players.find(q => q.team === 'A' && q.role !== 'POR');
  s.pause = null; s.decision = null; s.tech = null; s.ball.setPiece = null; s.ball.shot = null;
  for (const o of s.players) { o.stun = 0; o.order = null; o.duelCd = 0; if (o.team === 'B' && o.role !== 'POR') { o.x = 2; o.y = 50; o.duelCd = 99; } }
  h.x = x; h.y = y; h.vx = h.vy = 0; s.ball.owner = h; s.ball.lastTeam = 'A'; s.controlledId = h.id;
  S.view.cam = null; S.view.camV = { x: 0, y: 0 };
  return h.id;
}, [x, y]);

test('partido con ratón: trayectoria, pase, tiro con menú, batalla, pausa, final y abandono', async () => {
  const p = await newPage();
  await toMatch(p);
  const perf = await p.evaluate(async () => {
    const S = window.__ie.match, t0 = S.s.time; let n = 0; const start = performance.now();
    await new Promise(r => { const f = now => { n++; if (now - start < 3000) requestAnimationFrame(f); else r(); }; requestAnimationFrame(f); });
    return { fps: n / 3, avance: t0 - S.s.time };
  });
  assert.ok(perf.fps >= 50, 'fps bajos: ' + perf.fps);
  assert.ok(perf.avance > 1, 'el reloj no avanza: ' + perf.avance);
  assert.ok(await p.locator('#scrBot .pausebtn').count(), 'falta el botón de pausa');
  // 1) Arrastrar desde un jugador dibuja su trayectoria y el jugador la recorre
  const hid = await setup(p, 17, 28);
  const mate = await st(p, hid => { const s = window.__ie.match.s, m = s.players.filter(q => q.team === 'A' && q.role !== 'POR' && q.id !== hid).sort((a, b) => Math.hypot(a.x - 17, a.y - 28) - Math.hypot(b.x - 17, b.y - 28))[0]; m.x = 12; m.y = 31; m.vx = m.vy = 0; return m.id; }, hid);
  await p.waitForTimeout(250);
  const m0 = await body(p, mate), end = await at(p, 22, 34);
  await p.mouse.move(m0.x, m0.y); await p.mouse.down();
  for (let i = 1; i <= 8; i++) await p.mouse.move(m0.x + (end.x - m0.x) * i / 8, m0.y + 12 + (end.y - m0.y - 12) * i / 8);
  assert.ok(await st(p, () => { const d = window.__ie.match.view.drag; return d && d.pts.length > 2; }), 'no se dibuja la línea al arrastrar');
  await p.screenshot({ path: join(OUT, 'partido_trayectoria.png') });
  await p.mouse.up();
  assert.ok(await st(p, id => { const q = window.__ie.match.s.players.find(o => o.id === id); return !!(q.order && q.order.path); }, mate), 'el arrastre no dio la orden');
  await p.waitForFunction(id => { const q = window.__ie.match.s.players.find(o => o.id === id); return Math.hypot(q.x - 22, q.y - 34) < 2.5; }, mate, { timeout: 8000 });
  // 2) Clic en un compañero: pase
  await setup(p, 17, 28);
  await st(p, id => { const q = window.__ie.match.s.players.find(o => o.id === id); q.x = 11; q.y = 30; q.vx = q.vy = 0; }, mate);
  await p.waitForTimeout(250);
  const m1 = await body(p, mate);
  await p.mouse.click(m1.x, m1.y);
  assert.equal(await st(p, () => window.__ie.match.s.ball.intended), mate, 'el clic en un compañero no fue un pase');
  await p.waitForFunction(id => { const o = window.__ie.match.s.ball.owner; return o && o.id === id; }, mate, { timeout: 5000 });
  // 3) Clic en la portería rival: menú de tiro; se elige «Tiro normal»
  await setup(p, 17, 9);
  await p.waitForTimeout(400);
  const goal = await at(p, 18.5, -0.8);
  await p.mouse.click(goal.x, goal.y);
  await p.waitForSelector('#scrBot .dec', { timeout: 3000 });
  assert.ok((await bot(p)).includes('TIRO'), 'el menú no es el de tiro');
  await p.waitForTimeout(300);
  await p.screenshot({ path: join(OUT, 'partido_menu_tiro.png') });
  const shots = await st(p, () => window.__ie.match.s.stats.A.shots);
  await p.locator('#scrBot .dec .btn', { hasText: 'Tiro normal' }).click();
  assert.equal(await st(p, () => window.__ie.match.s.stats.A.shots), shots + 1, 'no salió el tiro');
  assert.equal(await p.locator('#scrBot .dec').count(), 0, 'el menú no se cerró');
  // 4) Batalla de regate: menú con barra de tiempo; al agotarse se elige al azar
  await p.waitForTimeout(600);
  await setup(p, 17, 26);
  await st(p, () => { const s = window.__ie.match.s, h = s.ball.owner, r = s.players.find(q => q.team === 'B' && q.role !== 'POR'); r.duelCd = 0; r.x = h.x; r.y = h.y - 1; });
  await p.waitForSelector('#scrBot .dec', { timeout: 3000 });
  assert.ok((await bot(p)).includes('REGATE') && (await bot(p)).includes('Regate seguro') && (await bot(p)).includes('Regate arriesgado'));
  await p.waitForTimeout(700);
  const bar = await st(p, () => parseFloat(document.querySelector('#scrBot .dbar i').style.width));
  assert.ok(bar < 95 && bar > 50, 'la barra de tiempo no baja: ' + bar);
  await p.screenshot({ path: join(OUT, 'partido_batalla.png') });
  const duels = await st(p, () => window.__ie.match.s.stats.A.duels);
  await p.waitForFunction(() => !window.__ie.match.s.decision, null, { timeout: 8000 });
  assert.equal(await st(p, () => window.__ie.match.s.stats.A.duels), duels + 1, 'el tiempo agotado no resolvió la batalla');
  // 5) Pausa con el botón de la pantalla y vuelta
  await p.locator('#scrBot .pausebtn').click(); await p.waitForTimeout(200);
  assert.ok((await bot(p)).includes('PAUSA'), 'el botón de pausa no pausa');
  const t0 = await st(p, () => window.__ie.match.s.time); await p.waitForTimeout(500);
  assert.equal(await st(p, () => window.__ie.match.s.time), t0, 'el reloj avanza en pausa');
  await p.locator('#scrBot .btn', { hasText: 'Continuar' }).click(); await p.waitForTimeout(300);
  assert.ok(await p.locator('#scrBot .pausebtn').count(), 'tras la pausa falta el botón');
  // El teclado ya no juega: ni L chuta ni P pausa
  const sh2 = await st(p, () => window.__ie.match.s.stats.A.shots);
  await p.keyboard.press('KeyL'); await p.keyboard.press('KeyP'); await p.waitForTimeout(200);
  assert.ok(!(await bot(p)).includes('PAUSA'));
  assert.equal(await st(p, () => window.__ie.match.s.stats.A.shots), sh2);
  // fin de las dos partes
  await p.evaluate(() => { const s = window.__ie.match.s; s.decision = null; s.time = 0.2; });
  await p.waitForFunction(() => window.__ie.match.s.half === 2 && !window.__ie.match.s.pause, null, { timeout: 20000 });
  await p.evaluate(() => { const s = window.__ie.match.s; s.decision = null; s.time = 0.2; });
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
  // abandonar
  await p.locator('#scrBot .btn', { hasText: 'Abandonar' }).click();
  await p.waitForFunction(() => document.querySelector('#scrBot .ui').innerText.includes('Abandono'), null, { timeout: 15000 });
  await p.context().close();
});

test('partido con el dedo (pantalla táctil): pase, trayectoria y menú de parada', async () => {
  const ctx = await browser.newContext({ hasTouch: true, viewport: { width: 1280, height: 720 } });
  const p = await ctx.newPage();
  p.on('console', m => { if (m.type() === 'error') errores.push(m.text()); });
  p.on('pageerror', e => errores.push('pageerror: ' + e.message));
  await p.goto(base); await p.waitForFunction(() => document.getElementById('boot').hidden);
  await toMatch(p);
  const hid = await setup(p, 17, 28);
  const mate = await st(p, hid => { const s = window.__ie.match.s, m = s.players.find(q => q.team === 'A' && q.role !== 'POR' && q.id !== hid); m.x = 22; m.y = 30; m.vx = m.vy = 0; return m.id; }, hid);
  await p.waitForTimeout(250);
  const m1 = await body(p, mate);
  await p.touchscreen.tap(m1.x, m1.y);
  assert.equal(await st(p, () => window.__ie.match.s.ball.intended), mate, 'tocar a un compañero no fue un pase');
  // Arrastre con el dedo (eventos táctiles reales por CDP)
  await setup(p, 17, 28);
  await st(p, id => { const q = window.__ie.match.s.players.find(o => o.id === id); q.x = 12; q.y = 31; q.vx = q.vy = 0; }, mate);
  await p.waitForTimeout(250);
  const a = await body(p, mate), e = await at(p, 21, 35);
  const cdp = await ctx.newCDPSession(p), touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] });
  await touch('touchStart', a.x, a.y);
  for (let i = 1; i <= 8; i++) await touch('touchMove', a.x + (e.x - a.x) * i / 8, a.y + (e.y - a.y) * i / 8);
  await touch('touchEnd');
  assert.ok(await st(p, id => { const q = window.__ie.match.s.players.find(o => o.id === id); return !!(q.order && q.order.path && q.order.path.length > 2); }, mate), 'el arrastre con el dedo no dio la orden');
  // Te chutan: menú de parada; se toca «Despeje»
  await st(p, () => {
    const s = window.__ie.match.s, r = s.players.find(q => q.team === 'B' && q.role !== 'POR'), g = s.players.find(q => q.team === 'A' && q.role === 'POR');
    s.pause = null; s.decision = null;
    for (const o of s.players) if (o.team === 'A' && o.role !== 'POR') { o.x = 2; o.y = 2; o.duelCd = 99; o.order = null; }
    r.x = 17; r.y = 44; r.duelCd = 0; r.stun = 0; s.ball.setPiece = null; s.ball.owner = r; s.ball.lastTeam = 'B';
    s.ball.owner = null; Object.assign(s.ball, { x: 17, y: 45, z: 0.5, vx: 2, vy: 14, vz: 1, shot: { team: 'B', by: r.id, power: 60, tech: null, charged: false, resolved: false, dist: 8 } });
    g.gkTech = null;
  });
  await p.waitForSelector('#scrBot .dec', { timeout: 3000 });
  assert.ok((await bot(p)).includes('PARADA') && (await bot(p)).includes('Despeje'));
  await p.waitForTimeout(300);
  await p.screenshot({ path: join(OUT, 'partido_menu_parada.png') });
  await st(p, () => { window.__dec = window.__ie.match.s.decision; });
  await p.locator('#scrBot .dec .btn', { hasText: 'Despeje' }).tap();
  await p.waitForFunction(() => window.__ie.match.s.decision !== window.__dec, null, { timeout: 2000 });   // puede abrirse otra enseguida si vuelven a chutar
  await ctx.close();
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
  await p.waitForFunction(() => window.__ie.match && !window.__ie.match.loading, null, { timeout: 15000 });   // por red los sprites tardan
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
