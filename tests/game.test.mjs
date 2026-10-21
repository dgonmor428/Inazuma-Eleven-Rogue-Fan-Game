// Pruebas de los sistemas de progresión: perfil, gacha y modo roguelike (sin navegador).
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

class FakeStorage { constructor() { this.m = new Map(); } getItem(k) { return this.m.has(k) ? this.m.get(k) : null; } setItem(k, v) { this.m.set(k, String(v)); } removeItem(k) { this.m.delete(k); } }
const fake = new FakeStorage();
Object.defineProperty(globalThis, 'localStorage', { value: fake, configurable: true, writable: true });

const { loadCatalog, PLAYER, TECH } = await import('../src/data/catalog.js');
await loadCatalog(JSON.parse(readFileSync(new URL('../data/game.json', import.meta.url), 'utf8')));
const Pr = await import('../src/game/profile.js');
const G = await import('../src/game/gacha.js');
const Run = await import('../src/game/run.js');
const { mulberry32, createMatch, update } = await import('../src/match/engine.js');
const { RAIMON } = await import('../src/match/teams.js');

beforeEach(() => { fake.m.clear(); Pr.resetProfileForTests(); });

test('perfil nuevo: Raimon del IE1, monedas y tickets de inicio, equipo válido', () => {
  const P = Pr.profile();
  assert.deepEqual(Pr.ownedIds().sort((a, b) => a - b), RAIMON.squad.slice().sort((a, b) => a - b));
  assert.equal(P.tickets, 10); assert.equal(P.coins, 60);
  assert.deepEqual(P.team.lineup, RAIMON.lineup);
  // estadísticas: legendario al 100 %, el resto al 82 %
  assert.equal(Pr.statOf(1, Pr.owned(1), 'tiro'), PLAYER(1).ie.tiro);                       // Mark (legendario)
  assert.equal(Pr.statOf(3, Pr.owned(3), 'tiro'), Math.round(PLAYER(3).ie.tiro * 0.82));     // Jack (épico)
});

test('entrenar cuesta monedas y respeta el tope; un Rayo sube una estrella', () => {
  const P = Pr.profile(); P.coins = 1000; P.rayos = 1;
  const before = Pr.statOf(3, Pr.owned(3), 'defensa');
  assert.ok(Pr.upgrade(3, 'defensa'));
  assert.equal(Pr.statOf(3, Pr.owned(3), 'defensa'), before + 3);
  assert.equal(P.coins, 1000 - 15);
  let n = 0; while (Pr.upgrade(3, 'defensa')) n++;
  assert.equal(Pr.statOf(3, Pr.owned(3), 'defensa'), Pr.statCap(3, Pr.owned(3), 'defensa'));
  assert.ok(Pr.useRayo(3)); assert.equal(Pr.owned(3).stars, 2); assert.equal(P.rayos, 0);
  assert.ok(!Pr.useRayo(3));
});

test('gacha: cuesta tickets, épica o mejor asegurada cada 10, repetidos suben estrellas', () => {
  const P = Pr.profile(); P.tickets = 1000;
  const rnd = mulberry32(42);
  let sinEpica = 0, maxSeguidas = 0;
  for (let i = 0; i < 200; i++) {
    const [r] = G.buyPull(1, 1 + (i % 3), rnd);
    if (r.tier === 'epica' || r.tier === 'legendaria') sinEpica = 0; else maxSeguidas = Math.max(maxSeguidas, ++sinEpica);
    if (r.id != null) { const pd = PLAYER(r.id); assert.ok(pd.cs, 'sin sprite'); assert.equal(pd.banner, 1 + (i % 3)); assert.equal(pd.rarity, r.tier); }
    else assert.ok(TECH(r.tech).power >= 100);
  }
  assert.ok(maxSeguidas <= 9, 'más de 9 tiradas seguidas sin épica: ' + maxSeguidas);
  assert.equal(P.tickets, 800); assert.equal(P.pulls, 200);
  assert.equal(G.buyPull(10, 1, rnd) && P.tickets, 790);
  P.tickets = 3; assert.equal(G.buyPull(10, 1, rnd), null);
  // repetido: Mark ya está en la colección → sube estrella
  assert.deepEqual(Pr.addPlayer(1), { star: 2 });
});

test('gacha: probabilidades aproximadas (10 000 tiradas)', () => {
  const P = Pr.profile(); P.tickets = 1e6;
  const rnd = mulberry32(7), c = { comun: 0, rara: 0, epica: 0, legendaria: 0 };
  for (const r of G.pull(10000, 2, rnd)) c[r.tier]++;
  assert.ok(c.comun > 5000 && c.comun < 6300, JSON.stringify(c));
  assert.ok(c.epica + c.legendaria >= 1000, JSON.stringify(c));   // con la piedad, algo más del 12 %
});

test('roguelike: calendario, vidas, recompensas y final de etapa', () => {
  const P = Pr.profile();
  const run = Run.createRun('s1', 'medio', P.team.formation, P.team.lineup);
  assert.equal(run.schedule.length, 6); assert.equal(run.lives, 2);
  assert.equal(run.schedule[5], 'Zeus');
  assert.ok(run.schedule.every(k => Run.stageTeams('s1').includes(k)));
  // derrota: pierde una vida y repite rival
  let out = Run.applyResult(run, 'loss', 1);
  assert.ok(out.lifeLost); assert.equal(run.lives, 1); assert.equal(run.index, 0); assert.equal(run.state, 'map');
  // victorias hasta el final, eligiendo siempre la primera recompensa
  const coins0 = P.coins;
  while (run.state !== 'over') {
    out = Run.applyResult(run, 'win', 2);
    if (run.state === 'reward') {
      assert.equal(run.rewards.length, 3);
      for (const o of run.rewards) assert.ok(['tech', 'evolve', 'recruit', 'passive', 'coins'].includes(o.kind));
      Run.takeReward(run, run.rewards[0]);
      assert.ok(run.roster.length <= Run.MAX_ROSTER);
      for (const m of run.roster) assert.ok(m.techs.length <= 2 && m.techs.every(t => TECH(t)));
    }
  }
  assert.ok(out.victory); assert.ok(P.story.s1.done); assert.equal(P.story.s1.best, 6);
  assert.ok(P.coins > coins0); assert.ok(Run.stageOpen('s2')); assert.ok(!Run.stageOpen('s3'));
});

test('roguelike: los equipos del partido son jugables (partido completo IA contra IA)', () => {
  const P = Pr.profile();
  for (const st of ['s1', 's2', 's3', 's4']) {
    const run = Run.createRun(st, 'dificil', P.team.formation, P.team.lineup);
    run.index = run.schedule.length - 1;
    const teams = Run.matchTeams(run);
    assert.equal(teams.A.players.length, 5); assert.equal(teams.B.players.length, 5);
    const s = createMatch({ minutes: 0.5, difficulty: run.diff, allAI: true, golden: true, seed: 3 }, teams);
    let n = 0; while (!s.over && n++ < 60 * 200) { update(s, { move: { x: 0, y: 0 }, pressed: new Set() }, 1 / 60); s.events.length = 0; }
    assert.ok(s.over, st);
  }
});

test('el perfil se guarda y se recupera', () => {
  const P = Pr.profile(); P.coins = 1234; Pr.saveProfile();
  Pr.resetProfileForTests();
  assert.equal(Pr.profile().coins, 1234);
});
