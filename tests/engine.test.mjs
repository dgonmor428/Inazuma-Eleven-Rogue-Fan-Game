// Pruebas del motor: partidos completos IA contra IA, sin navegador.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadCatalog, GAME } from '../src/data/catalog.js';
import { createMatch, update, F } from '../src/match/engine.js';
import { raimonSide, dataSide, RAIMON } from '../src/match/teams.js';

await loadCatalog(JSON.parse(readFileSync(new URL('../data/game.json', import.meta.url), 'utf8')));

function play(teams, settings, maxSteps = 60 * 60 * 30) {
  const s = createMatch(Object.assign({ minutes: 4, difficulty: 'medio', slowmo: true, autoSwitch: true, techMode: 'boton', allAI: true }, settings), teams);
  const ev = {};
  let steps = 0;
  const input = () => ({ move: { x: 0, y: 0 }, pressed: new Set() });
  while (!s.over && steps < maxSteps) {
    update(s, input(), 1 / 60);
    for (const e of s.events) ev[e.type] = (ev[e.type] || 0) + 1;
    s.events.length = 0;
    for (const p of s.players) {
      assert.ok(Number.isFinite(p.x) && Number.isFinite(p.y), 'posición no finita ' + p.id);
      assert.ok(p.x >= -1.4 && p.x <= F.w + 1.4 && p.y >= -1.4 && p.y <= F.l + 1.4, 'fuera del recinto ' + p.id);
    }
    assert.ok(Number.isFinite(s.ball.x) && Number.isFinite(s.ball.y), 'balón no finito');
    steps++;
  }
  return { s, ev, steps };
}

test('un partido IA contra IA termina, con dos partes y estadísticas coherentes', () => {
  const teams = { A: raimonSide(RAIMON.lineup, RAIMON.formation, 0.8), B: dataSide('Royal Academy', 1, 5) };
  const { s, ev, steps } = play(teams, { seed: 1234 });
  assert.ok(s.over, 'el partido no terminó en ' + steps + ' pasos');
  assert.equal(ev.halftime, 1);
  assert.ok(ev.pass > 10, 'pocos pases: ' + ev.pass);
  assert.ok(ev.shot > 0, 'ningún tiro');
  assert.equal(s.score.A + s.score.B, s.goalLog.length);
  console.log('Raimon', s.score.A, '-', s.score.B, 'Royal ·', JSON.stringify(ev));
});

test('la misma semilla da el mismo partido (determinista)', () => {
  const mk = () => ({ A: raimonSide(RAIMON.lineup, RAIMON.formation, 0.8), B: dataSide('Occult', 1, 5) });
  const a = play(mk(), { seed: 99, minutes: 2 }), b = play(mk(), { seed: 99, minutes: 2 });
  assert.deepEqual(a.s.score, b.s.score);
  assert.deepEqual(a.ev, b.ev);
});

test('todos los equipos de los datos pueden jugar', () => {
  for (const t of GAME.teams) {
    const { s } = play({ A: raimonSide(RAIMON.lineup, RAIMON.formation, 0.8), B: dataSide(t.key, 1, 5) }, { seed: 7, minutes: 0.5 });
    assert.ok(s.over, t.key);
    assert.equal(s.players.filter(p => p.team === 'B').length, 5);
  }
});
