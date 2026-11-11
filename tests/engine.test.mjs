// Pruebas del motor: partidos completos IA contra IA, órdenes y batallas con menú, sin navegador.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadCatalog, GAME } from '../src/data/catalog.js';
import { createMatch, update, choose, orderPath, orderPass, orderShoot, orderPress, F } from '../src/match/engine.js';
import { affinity, options, baseValue, duelChance, techCost, randomChoice } from '../src/match/battle.js';
import { raimonSide, dataSide, RAIMON } from '../src/match/teams.js';

await loadCatalog(JSON.parse(readFileSync(new URL('../data/game.json', import.meta.url), 'utf8')));

const raimon = () => raimonSide(RAIMON.lineup, RAIMON.formation, 0.8);
function play(teams, settings, maxSteps = 60 * 60 * 30) {
  const s = createMatch(Object.assign({ minutes: 4, difficulty: 'medio', slowmo: true, allAI: true }, settings), teams);
  const ev = {};
  let steps = 0;
  while (!s.over && steps < maxSteps) {
    update(s, 1 / 60);
    for (const e of s.events) ev[e.type] = (ev[e.type] || 0) + 1;
    s.events.length = 0;
    for (const p of s.players) {
      assert.ok(Number.isFinite(p.x) && Number.isFinite(p.y), 'posición no finita ' + p.id);
      assert.ok(p.x >= -1.4 && p.x <= F.w + 1.4 && p.y >= -1.4 && p.y <= F.l + 1.4, 'fuera del recinto ' + p.id);
      assert.ok(p.tp >= 0 && p.tp <= p.tpMax, 'PT fuera de rango ' + p.id);
    }
    assert.ok(Number.isFinite(s.ball.x) && Number.isFinite(s.ball.y), 'balón no finito');
    steps++;
  }
  return { s, ev, steps };
}
// Partido con tu equipo manejado por órdenes; avanza hasta que se cumpla la condición
function user(settings) {
  const s = createMatch(Object.assign({ minutes: 4, difficulty: 'medio', seed: 5 }, settings), { A: raimon(), B: dataSide('Royal Academy', 1, 5) });
  const run = (cond, max = 60 * 60) => { let n = 0; while (!cond() && n++ < max && !s.over) update(s, 1 / 60); return cond(); };
  run(() => !s.pause);
  return { s, run };
}

test('un partido IA contra IA termina, con dos partes, batallas y estadísticas coherentes', () => {
  const { s, ev, steps } = play({ A: raimon(), B: dataSide('Royal Academy', 1, 5) }, { seed: 1234 });
  assert.ok(s.over, 'el partido no terminó en ' + steps + ' pasos');
  assert.equal(ev.halftime, 1);
  assert.ok(ev.pass > 10, 'pocos pases: ' + ev.pass);
  assert.ok(ev.shot > 0, 'ningún tiro');
  assert.ok(ev.duel > 5, 'pocas batallas: ' + ev.duel);
  assert.equal(ev.decision, undefined, 'con allAI no se abren menús');
  assert.equal(s.score.A + s.score.B, s.goalLog.length);
  assert.equal(s.stats.A.duels, s.stats.B.duels);
  console.log('Raimon', s.score.A, '-', s.score.B, 'Royal ·', JSON.stringify(ev), JSON.stringify(s.stats));
});

test('la misma semilla da el mismo partido (determinista)', () => {
  const mk = () => ({ A: raimon(), B: dataSide('Occult', 1, 5) });
  const a = play(mk(), { seed: 99, minutes: 2 }), b = play(mk(), { seed: 99, minutes: 2 });
  assert.deepEqual(a.s.score, b.s.score);
  assert.deepEqual(a.ev, b.ev);
});

test('todos los equipos de los datos pueden jugar', () => {
  for (const t of GAME.teams) {
    const { s } = play({ A: raimon(), B: dataSide(t.key, 1, 5) }, { seed: 7, minutes: 0.5 });
    assert.ok(s.over, t.key);
    assert.equal(s.players.filter(p => p.team === 'B').length, 5);
  }
});

test('reglas de batalla: afinidades, opciones, coste y probabilidad', () => {
  assert.equal(affinity('viento', 'montaña'), 1);
  assert.equal(affinity('montaña', 'fuego'), 1);
  assert.equal(affinity('fuego', 'bosque'), 1);
  assert.equal(affinity('bosque', 'viento'), 1);
  assert.equal(affinity('fuego', 'montaña'), -1);
  assert.equal(affinity('fuego', 'fuego'), 0);
  const tech = { id: 9, name: 'X', type: 'regate', power: 40, elem: 'fuego' };
  const p = { control: 60, body: 40, defense: 50, kick: 70, gk: 30, elem: 'fuego', bonus: {}, tp: 10, techs: [tech] };
  assert.equal(techCost(p, tech), 34);
  assert.equal(techCost(Object.assign({}, p, { bonus: { tpMul: 0.8 } }), tech), 27);
  assert.equal(techCost(p, { tp: 50, power: 40 }), 50, 'manda el coste de los datos');
  const o = options(p, 'regate');
  assert.deepEqual(o.map(x => x.id), ['safe', 'risky', 't9']);
  assert.equal(o[2].enabled, false, 'sin PT la técnica sale apagada');
  assert.ok(o[2].bonus > o[1].bonus && o[1].bonus > o[0].bonus);
  assert.deepEqual(options(p, 'tiro').map(x => x.id), ['normal']);
  assert.equal(baseValue(p, 'regate', { elem: 'bosque' }), Math.round(52 * 1.1));
  assert.equal(baseValue(p, 'regate', { elem: 'montaña' }), Math.round(52 * 0.9));
  assert.equal(duelChance(50, 50), 0.5);
  assert.equal(duelChance(500, 0), 0.9);
  assert.equal(duelChance(0, 500), 0.1);
  for (let i = 0; i < 20; i++) assert.notEqual(randomChoice(o, Math.random).id, 't9', 'el azar no elige opciones apagadas');
});

test('tu equipo espera órdenes en el saque y pasa solo a los 5 segundos', () => {
  const { s, run } = user();
  const h = s.ball.owner;
  assert.equal(h.team, 'A');
  run(() => false, 60 * 3);
  assert.equal(s.ball.owner, h, 'a los 3 s sigue esperando');
  assert.equal(s.decision, null, 'no hay batalla durante el saque');
  assert.ok(run(() => s.ball.owner !== h, 60 * 6), 'no pasó tras la espera');
});

test('orden de pase a un compañero y a un punto', () => {
  let { s, run } = user();
  const h = s.ball.owner, mate = s.players.find(p => p.team === 'A' && p.role === 'MED' && p !== h) || s.players.find(p => p.team === 'A' && p.role === 'DEF');
  assert.equal(orderPass(s, { id: 'B1' }), false, 'no se pasa a un rival');
  assert.ok(orderPass(s, { id: mate.id }));
  assert.equal(s.ball.owner, null);
  assert.equal(s.ball.intended, mate.id);
  assert.ok(run(() => s.ball.owner === mate || s.decision, 60 * 4), 'el pase no llegó');
  ({ s, run } = user());
  const pt = { x: 6, y: 34 };
  assert.ok(orderPass(s, pt));
  const rec = s.players.find(p => p.id === s.ball.intended);
  assert.ok(rec && rec.team === 'A', 'alguien va a por el balón');
  assert.ok(run(() => s.ball.owner && s.ball.owner.team === 'A', 60 * 5), 'nadie recogió el pase al punto');
  assert.ok(Math.hypot(s.ball.x - pt.x, s.ball.y - pt.y) < 7, 'el balón acabó lejos del punto');
});

test('orden de trayectoria: el jugador recorre la línea', () => {
  const { s, run } = user();
  const p = s.players.find(q => q.team === 'A' && q.role === 'DEF'), gk = s.players.find(q => q.team === 'A' && q.role === 'POR');
  assert.equal(orderPath(s, gk.id, [{ x: 5, y: 5 }]), false, 'el portero no recibe órdenes');
  assert.equal(orderPath(s, 'B1', [{ x: 5, y: 5 }]), false);
  const end = { x: p.x + 6, y: p.y - 5 };
  assert.ok(orderPath(s, p.id, [{ x: p.x + 3, y: p.y }, end]));
  assert.equal(s.controlledId, p.id);
  assert.ok(run(() => Math.hypot(p.x - end.x, p.y - end.y) < 1 || s.decision, 60 * 6), 'no llegó al final de la línea');
});

test('batalla de regate: menú, elección, PT y tiempo agotado', () => {
  const { s, run } = user({ decisionTime: 5 });
  const h = s.ball.owner, d = s.players.find(p => p.team === 'B' && p.role !== 'POR');
  const tech = { id: 901, name: 'Prueba', type: 'regate', power: 50, elem: 'fuego' };
  h.techs.push(tech);
  const meet = () => { s.decision = null; s.pause = null; s.ball.setPiece = null; s.ball.owner = h; h.stun = 0; h.duelCd = 0; h.invuln = 0; d.duelCd = 0; d.stun = 0; d.x = h.x; d.y = h.y - 1; };
  meet();
  assert.ok(run(() => s.decision, 30), 'no se abrió la batalla');
  assert.equal(s.decision.role, 'regate');
  assert.equal(s.decision.p, h);
  assert.equal(s.decision.opp, d);
  const t0 = s.t; run(() => false, 60);
  assert.equal(s.t, t0, 'el partido se congela con el menú abierto');
  assert.ok(s.decision.t < 4.1 && s.decision.t > 3.9);
  assert.equal(choose(s, 'nada'), false);
  const tp0 = h.tp, n0 = s.stats.A.duels;
  assert.ok(choose(s, 't901'));
  assert.equal(s.decision, null);
  assert.equal(h.tp, tp0 - techCost(h, tech), 'la técnica gasta PT');
  assert.equal(s.stats.A.duels, n0 + 1);
  assert.ok(h.duelCd > 0 && d.duelCd > 0, 'tras la batalla hay un respiro');
  // Sin PT la técnica sale apagada y no se puede elegir; al agotarse el tiempo se elige al azar entre las demás
  h.tp = 0; meet();
  assert.ok(run(() => s.decision, 30));
  assert.equal(s.decision.options.find(o => o.id === 't901').enabled, false);
  assert.equal(choose(s, 't901'), false);
  const n1 = s.stats.A.duels;
  run(() => !s.decision, 60 * 6);
  assert.equal(s.decision, null, 'el tiempo agotado no resolvió la batalla');
  assert.equal(s.stats.A.duels, n1 + 1);
  assert.equal(h.tp, 0);
});

test('batalla de entrada: un rival con balón se cruza con uno tuyo', () => {
  const { s, run } = user();
  const r = s.players.find(p => p.team === 'B' && p.role === 'DEL') || s.players.find(p => p.team === 'B' && p.role !== 'POR');
  const me = s.players.find(p => p.team === 'A' && p.role === 'DEF');
  s.ball.setPiece = null; s.ball.owner = r; r.think = 9; r.x = 17; r.y = 30; me.x = 17; me.y = 31;
  assert.ok(run(() => s.decision, 30), 'no se abrió la batalla');
  assert.equal(s.decision.role, 'entrada');
  assert.equal(s.decision.p, me);
  assert.ok(choose(s, 'risky'));
  assert.ok(s.ball.owner === me || s.ball.owner === r || s.ball.owner === null);
});

test('tiro: menú con tiro normal y técnicas; parada: menú del portero', () => {
  const { s, run } = user();
  const h = s.ball.owner;
  for (const p of s.players) if (p.team === 'B' && p.role !== 'POR') { p.x = 2; p.y = 50; }
  s.ball.setPiece = null; h.x = 17; h.y = 10;
  assert.ok(orderShoot(s, 0.8));
  assert.equal(s.decision.role, 'tiro');
  assert.equal(s.decision.options[0].id, 'normal');
  const shots = s.stats.A.shots;
  assert.ok(choose(s, 'normal'));
  assert.equal(s.stats.A.shots, shots + 1);
  assert.ok(s.ball.shot && s.ball.vx > 0, 'el tiro va al lado elegido');
  // Te chutan: el portero rival no tiene menú, el tuyo sí
  const u = user({ seed: 8 }), s2 = u.s, r = s2.players.find(p => p.team === 'B' && p.role === 'DEL') || s2.players.find(p => p.team === 'B' && p.role !== 'POR');
  for (const p of s2.players) if (p.team === 'A' && p.role !== 'POR') { p.x = 2; p.y = 2; p.duelCd = 99; }
  s2.ball.setPiece = null; s2.ball.owner = r; r.x = 17; r.y = 44; r.think = 0;
  assert.ok(u.run(() => s2.decision, 60 * 8), 'no se abrió el menú de parada');
  assert.equal(s2.decision.role, 'parada');
  assert.equal(s2.decision.options[0].id, 'normal');
  assert.ok(choose(s2, 'normal'));
  assert.ok(u.run(() => !s2.ball.shot || s2.ball.shot.resolved || s2.pause, 60 * 5), 'el tiro no se resolvió');
});

test('orden de presión: tu jugador más cercano va a por el rival con balón', () => {
  const { s } = user();
  const r = s.players.find(p => p.team === 'B' && p.role !== 'POR');
  assert.equal(orderPress(s, r.id), false, 'solo si el rival lleva el balón');
  s.ball.setPiece = null; s.ball.owner = r;
  assert.ok(orderPress(s, r.id));
  assert.ok(s.players.some(p => p.team === 'A' && p.order && p.order.chase === r.id));
});

test('un partido entero con tu equipo sin dar órdenes termina (menús resueltos por tiempo)', () => {
  const s = createMatch({ minutes: 2, difficulty: 'medio', seed: 21, decisionTime: 0.05 }, { A: raimon(), B: dataSide('Royal Academy', 1, 5) });
  let n = 0, dec = 0;
  while (!s.over && n++ < 60 * 60 * 20) { update(s, 1 / 60); for (const e of s.events) if (e.type === 'decision') dec++; s.events.length = 0; }
  assert.ok(s.over, 'no terminó');
  assert.ok(dec > 3, 'pocos menús: ' + dec);
  console.log('menús en 2 min sin órdenes:', dec, 'resultado', s.score.A, '-', s.score.B);
});
