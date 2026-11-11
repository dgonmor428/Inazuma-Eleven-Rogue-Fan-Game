// Motor del partido 5 contra 5 (sin gráficos). Metros y segundos.
// El equipo A (tú) ataca hacia arriba (y = 0); el B, hacia abajo.
// Basado en el módulo Logic del HTML de referencia (física, IA, porteros, saques). Desde la 0.4 el equipo A se
// maneja con órdenes (trayectorias, pases, tiros) y las disputas se resuelven con batallas de menú
// (ver battle.js y docs/2026-11-11-control-tactil-y-batallas.md). Con settings.allAI todo lo decide la máquina.
import { options, baseValue, duelChance, aiChoice, randomChoice, techCost, canPay, techEff, affinity } from './battle.js';

export const F = { w: 34, l: 52, goalW: 5.5, goalDepth: 1.5, barZ: 2.0, boxW: 18, boxD: 7.5, smallW: 9, smallD: 2.5, spot: 6.5, circleR: 5.5 };
const cx = F.w / 2;

export const DIFF = {
  facil: { aiSpeed: 1.03, shootRange: 15, think: 0.26, react: 0.04, techUse: 0.8, smart: 0.6 },
  medio: { aiSpeed: 1.07, shootRange: 16, think: 0.2, react: 0.03, techUse: 1, smart: 0.85 },
  dificil: { aiSpeed: 1.12, shootRange: 17, think: 0.15, react: 0.02, techUse: 1.15, smart: 1 },
};
export const DECISION_TIME = 5;      // segundos para elegir en una batalla
const DUEL_RANGE = 1.25;             // distancia a la que dos rivales entran en batalla
const SETPIECE_WAIT = 5;             // en un saque, tu jugador espera tu orden este tiempo

let rnd = Math.random;
export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const snap8 = a => Math.round(a / (Math.PI / 4)) * (Math.PI / 4);
const turnTo = (a, b, max) => { const d = ((b - a + Math.PI * 3) % (Math.PI * 2)) - Math.PI; return a + clamp(d, -max, max); };
const attackDir = t => t === 'A' ? -1 : 1;
const ownGoalY = t => t === 'A' ? F.l : 0;
const oppGoalY = t => t === 'A' ? 0 : F.l;
const depthOf = (t, y) => t === 'A' ? F.l - y : y;
const toAbs = (t, ox, depth) => t === 'A' ? { x: cx + ox, y: F.l - depth } : { x: cx - ox, y: depth };
export const possession = s => s.ball.owner ? s.ball.owner.team : s.ball.lastTeam;
// Jugador destacado (el último al que diste una orden, o el que lleva el balón): para la cámara y la ficha
export const controlled = s => s.players.find(p => p.id === s.controlledId);
export const isUser = (s, team) => team === 'A' && !s.settings.allAI;
const inOwnBox = (t, pt) => Math.abs(pt.x - cx) < F.boxW / 2 && depthOf(t, pt.y) < F.boxD && depthOf(t, pt.y) > -1;
export const goalDist = p => Math.hypot(cx - p.x, oppGoalY(p.team) - p.y);
const keeperOf = (s, team) => s.players.find(p => p.team === team && p.role === 'POR');
const techUse = (s, p) => p.team === 'B' ? s.diff.techUse : 0.8;

// Fuera de juego: línea del penúltimo rival (contando al portero), nunca antes de medio campo ni por detrás del balón
function offLine(s, team) {
  const opp = s.players.filter(o => o.team !== team).map(o => depthOf(team, o.y)).sort((a, b) => b - a);
  return Math.max(opp[1] ?? F.l, depthOf(team, s.ball.y), F.l / 2);
}
const isOffside = (s, m) => depthOf(m.team, m.y) > offLine(s, m.team) + 0.4;
const onside = (s, p, y) => { const lim = offLine(s, p.team) - 0.6; return depthOf(p.team, y) > lim ? toAbs(p.team, 0, lim).y : y; };
const BASE = { POR: [0, 1.2], DEF: [-4, 11], MED: [6, 19], DEL: [-2, 27] };

/* ---------- Creación ---------- */
// settings: { minutes, difficulty, slowmo, golden, speed, seed, allAI, decisionTime }
export function createMatch(settings, teams) {
  const diff = DIFF[settings.difficulty] || DIFF.medio;
  const seed = settings.seed ?? Math.floor(Math.random() * 2 ** 31);
  const zero = () => ({ shots: 0, onTarget: 0, techs: 0, duels: 0, duelsWon: 0 });
  const s = {
    settings, diff, teams, seed, rnd: mulberry32(seed), speed: settings.speed || 0.75, players: [], score: { A: 0, B: 0 },
    half: 1, halfTime: settings.minutes * 30, time: settings.minutes * 30, t: 0,
    pause: null, hitstop: 0, over: false, result: null, golden: false, controlledId: null, events: [], slow: 0, tech: null, decision: null,
    stats: { A: zero(), B: zero() },
    ball: { x: cx, y: F.l / 2, z: 0, vx: 0, vy: 0, vz: 0, owner: null, lastTeam: 'A', intended: null, shot: null, fire: null, ang: 0, phase: 0, setPiece: null, setT: 0, spot: null },
  };
  rnd = s.rnd;
  for (const team of ['A', 'B']) {
    teams[team].players.forEach((d, i) => {
      const home = d.home || BASE[d.role], ko = d.ko || [home[0], Math.min(home[1], 22)], tpMax = d.tpMax ?? 150;
      s.players.push(Object.assign({}, d, {
        id: team + i, team, num: i + 1, home, ko, tpMax, tp: tpMax,
        speed: d.speed * (team === 'B' ? diff.aiSpeed : 1),
        techs: d.techs.map(t => Object.assign({}, t)),
        x: 0, y: 0, z: 0, vx: 0, vy: 0, dvx: 0, dvy: 0, facing: 0, aim: 0, moving: false,
        stamina: 1, tired: false, sprint: false, stun: 0, kickLock: 0, kickT: 0, windup: null,
        think: 0, holdT: 0, react: 0, diving: false, gkTech: null, invuln: 0, duelCd: 0, order: null,
      }));
    });
  }
  kickoff(s, 'A');
  return s;
}

// Delantero que saca de centro (o el jugador más adelantado)
function striker(s, team) {
  const order = { DEL: 0, MED: 1, DEF: 2, POR: 3 };
  return s.players.filter(p => p.team === team).sort((a, b) => order[a.role] - order[b.role] || b.ko[1] - a.ko[1])[0];
}
function kickoff(s, team) {
  const tk = striker(s, team);
  for (const p of s.players) {
    const o = p === tk ? [0, F.l / 2 - 0.6] : [p.ko[0], Math.min(p.ko[1], F.l / 2 - (p.team === team ? 1.5 : 6))];
    const a = toAbs(p.team, o[0], o[1]);
    Object.assign(p, { x: a.x, y: a.y, z: 0, vx: 0, vy: 0, dvx: 0, dvy: 0, stun: 0, windup: null, order: null,
      kickLock: 0, moving: false, diving: false, gkTech: null, invuln: 0, duelCd: 0 });
    p.facing = p.aim = attackDir(p.team) < 0 ? -Math.PI / 2 : Math.PI / 2;
  }
  s.tech = null; s.slow = 0; s.decision = null;
  take(s, tk);
  setPiece(s, tk);
  if (team !== 'A') s.controlledId = striker(s, 'A').id;
  s.pause = { t: 0.9 };
  s.events.push({ type: 'kickoff', team });
}
// Saque: el que saca no entra en batalla ni puede caer en fuera de juego hasta que pase o se mueva
function setPiece(s, p) { Object.assign(s.ball, { setPiece: p.id, setT: SETPIECE_WAIT, spot: { x: p.x, y: p.y } }); }

function take(s, p) {
  const b = s.ball;
  Object.assign(b, { owner: p, intended: null, shot: null, fire: null, offside: null, setPiece: null, lastTeam: p.team, vx: 0, vy: 0, vz: 0, z: 0 });
  b.ang = p.aim;
  p.holdT = 0; p.think = 0.2 + rnd() * 0.25;
  if (p.team === 'A') s.controlledId = p.id;
  syncBall(s, 1);
}

// El balón va pegado al pie, gira con suavidad y «rebota» un poco al correr (toques)
function syncBall(s, dt) {
  const b = s.ball, p = b.owner;
  if (!p) return;
  b.ang = turnTo(b.ang, p.aim, 14 * dt);
  const sp = Math.hypot(p.vx, p.vy);
  b.phase += dt * sp * 1.6;
  const r = 0.45 + (sp > 1 ? 0.18 * (0.5 + 0.5 * Math.sin(b.phase)) : 0);
  b.x = p.x + Math.cos(b.ang) * r; b.y = p.y + Math.sin(b.ang) * r; b.z = 0;
}

function kick(s, p, vx, vy, vz) {
  Object.assign(s.ball, { owner: null, vx, vy, vz, lastTeam: p.team, intended: null, shot: null, fire: null, offside: null });
  p.kickLock = 0.3; p.kickT = 0.28; p.order = null;
}

function speedOf(s, p, sprint) {
  let v = p.speed;
  if (s.ball.owner === p) v *= 0.93;
  if (sprint && !p.tired && p.stamina > 0.02) { v *= 1.38; p.sprint = true; }
  return v;
}
function moveTo(s, p, tx, ty, sprint) {
  const dx = tx - p.x, dy = ty - p.y, d = Math.hypot(dx, dy);
  if (d < 0.35) { p.dvx = p.dvy = 0; return; }
  const sp = speedOf(s, p, sprint && d > 3) * Math.min(1, d / 1.2);
  p.dvx = dx / d * sp; p.dvy = dy / d * sp;
  if (s.ball.owner === p && d > 0.6) { p.aim = Math.atan2(dy, dx); p.facing = snap8(p.aim); }
}

/* ---------- Pases y tiros ---------- */
// Pase a un compañero: al que se indique o, si no, al que mejor encaje con la dirección
function pass(s, p, kind, dir, target = null) {
  const mates = s.players.filter(m => m.team === p.team && m !== p && m.role !== 'POR');
  const aim = dir && Math.hypot(dir.x, dir.y) > 0.3 ? Math.atan2(dir.y, dir.x) : p.aim;
  let best = target && mates.includes(target) ? target : null, bestScore = Infinity;
  const angDiff = (a, b) => { const d = Math.abs(a - b) % (2 * Math.PI); return d > Math.PI ? 2 * Math.PI - d : d; };
  if (!best) for (const m of mates) {
    const d = dist(m, p); if (d < 2) continue;
    const score = angDiff(aim, Math.atan2(m.y - p.y, m.x - p.x)) * 3 + d * 0.035;
    if (score < bestScore) { bestScore = score; best = m; }
  }
  if (!best) return false;
  const off = s.ball.setPiece !== p.id && isOffside(s, best);
  let tx, ty, speed, vz;
  if (kind === 'through') {
    tx = clamp(best.x + best.vx * 0.6 + (cx - best.x) * 0.15, 1, F.w - 1);
    ty = clamp(best.y + best.vy * 0.6 + attackDir(p.team) * 5, 1.5, F.l - 1.5);
    speed = clamp(Math.hypot(tx - p.x, ty - p.y) * 0.85 + 6, 8, 15); vz = 3;
  } else {
    tx = best.x + best.vx * 0.35; ty = best.y + best.vy * 0.35;
    speed = clamp(Math.hypot(tx - p.x, ty - p.y) * 1.15 + 8.5, 10.5, 19) * (0.92 + p.kick / 900); vz = 0;
  }
  const d = Math.hypot(tx - p.x, ty - p.y) || 1;
  p.aim = Math.atan2(ty - p.y, tx - p.x); p.facing = snap8(p.aim);
  s.ball.ang = p.aim; syncBall(s, 1);
  kick(s, p, (tx - p.x) / d * speed, (ty - p.y) / d * speed, vz);
  s.ball.intended = best.id;
  if (off) s.ball.offside = best.id;
  if (p.team === 'A') s.controlledId = best.id;
  s.events.push({ type: 'pass', team: p.team });
  return true;
}
// Pase a un punto del campo: el balón llega raso y el compañero que antes puede alcanzarlo va a por él
function passToPoint(s, p, x, y) {
  x = clamp(x, 0.5, F.w - 0.5); y = clamp(y, 0.5, F.l - 0.5);
  const d = Math.hypot(x - p.x, y - p.y);
  if (d < 1.5) return false;
  const speed = clamp(d * 0.85 + 3, 7, 21);   // con el rozamiento del césped se frena cerca del punto
  const off = s.ball.setPiece !== p.id;
  p.aim = Math.atan2(y - p.y, x - p.x); p.facing = snap8(p.aim);
  s.ball.ang = p.aim; syncBall(s, 1);
  kick(s, p, (x - p.x) / d * speed, (y - p.y) / d * speed, 0);
  const mates = s.players.filter(m => m.team === p.team && m !== p && m.role !== 'POR' && m.stun <= 0);
  const rec = mates.sort((a, q) => Math.hypot(a.x - x, a.y - y) / a.speed - Math.hypot(q.x - x, q.y - y) / q.speed)[0];
  if (rec) {
    s.ball.intended = rec.id; rec.order = null;
    if (off && isOffside(s, rec)) s.ball.offside = rec.id;
    if (p.team === 'A') s.controlledId = rec.id;
  }
  s.events.push({ type: 'pass', team: p.team });
  return true;
}

function shotStrength(p, charge, tech) { return p.kick * (0.6 + 0.4 * charge) + (tech ? techEff(tech, p.bonus.tiro) : charge >= 0.85 ? 6 : 0); }
function shoot(s, p, charge, aimX, tech) {
  const goalY = oppGoalY(p.team), half = F.goalW / 2 - 0.35;
  let tx = cx + clamp(aimX, -1, 1) * half;
  const scatter = (1 - p.kick / 110) * 2.2 * (0.6 + charge * 0.6) * (tech ? 0.3 : 1);
  tx += (rnd() - 0.5) * scatter * 2;
  const speed = (15 + charge * 13) * (0.8 + p.kick / 250) * (tech ? 1.2 + tech.power / 250 : 1);
  const dx = tx - p.x, dy = goalY - p.y, d = Math.hypot(dx, dy) || 1;
  p.aim = Math.atan2(dy, dx); p.facing = snap8(p.aim);
  s.ball.ang = p.aim; syncBall(s, 1);
  kick(s, p, dx / d * speed, dy / d * speed, tech ? -1 : 1 + charge * 2.6 + rnd() * 0.6);
  s.ball.shot = { team: p.team, by: p.id, power: shotStrength(p, charge, tech), tech: tech || null, charged: !tech && charge >= 0.85, resolved: false, dist: d };
  s.stats[p.team].shots++;
  if (Math.abs(tx - cx) < F.goalW / 2) s.stats[p.team].onTarget++;
  s.events.push({ type: 'shot', team: p.team, id: p.id });
}
// Despeje del portero: balón largo y alto hacia donde se indique (nunca hacia su portería)
function clearance(s, p, dir) {
  const a = dir && Math.hypot(dir.x, dir.y) > 0.3 ? Math.atan2(dir.y, dir.x) : Math.atan2(attackDir(p.team), 0);
  const fwd = Math.sin(a) * attackDir(p.team) > 0 ? a : Math.atan2(attackDir(p.team), Math.cos(a) * 0.6);
  p.aim = fwd; p.facing = snap8(fwd); s.ball.ang = fwd; syncBall(s, 1);
  const sp = 19 + p.kick / 25;
  kick(s, p, Math.cos(fwd) * sp, Math.sin(fwd) * sp, 7.5);
  s.events.push({ type: 'clear', team: p.team });
}
// El portero con balón no sale de su área
function keepInBox(p) {
  const half = F.boxW / 2 - 0.4, d = depthOf(p.team, p.y);
  p.x = clamp(p.x, cx - half, cx + half);
  if (d > F.boxD - 0.4) p.y = toAbs(p.team, 0, F.boxD - 0.4).y;
  if (d < 0.3) p.y = toAbs(p.team, 0, 0.3).y;
}

/* ---------- Supertécnicas (PT) ---------- */
// La más potente de un tipo que el jugador puede pagar
function bestTech(p, type) {
  let best = null;
  for (const t of p.techs) if (t.type === type && canPay(p, t) && (!best || t.power > best.power)) best = t;
  return best;
}
function payTech(s, p, tech, kind, quick) {
  p.tp = Math.max(0, p.tp - techCost(p, tech));
  s.stats[p.team].techs++;
  s.events.push({ type: 'techStart', name: tech.name, elem: tech.elem, kind, team: p.team, id: p.id, power: tech.power, quick: !!quick });
}
// Tiro especial: el jugador salta con el balón y remata
function startShotTech(s, p, tech, aimX) {
  payTech(s, p, tech, 'tiro');
  s.tech = { p, tech, t: 0, dur: 0.55, aimX };
  p.invuln = 0.95;
}
function updateTech(s, dt) {
  const T = s.tech; if (!T) return;
  const p = T.p, b = s.ball, k = Math.min(1, (T.t += dt) / T.dur);
  p.dvx = p.dvy = 0; p.vx *= 0.5; p.vy *= 0.5;
  if (b.owner !== p) { s.tech = null; return; }
  p.z = Math.sin(k * Math.PI / 2) * 1.6;
  const a = T.t * 16;
  b.x = p.x + Math.cos(a) * 0.7; b.y = p.y + Math.sin(a) * 0.42; b.z = p.z + 0.8 + k * 0.8;
  if (k >= 1) {
    s.tech = null;
    b.x = p.x; b.y = p.y + attackDir(p.team) * 0.4;
    shoot(s, p, 1, T.aimX, T.tech);
    b.z = 1.6; b.vz = -1; b.fire = T.tech.elem;
    s.events.push({ type: 'techKick', x: b.x, y: b.y, elem: T.tech.elem, name: T.tech.name, team: p.team });
    s.hitstop = 0.08;
  }
}

/* ---------- Decisiones (batallas con menú) ---------- */
// Abre un menú para tu equipo: el partido se congela hasta choose() o hasta que se agote el tiempo
function openDecision(s, d) {
  const total = s.settings.decisionTime ?? DECISION_TIME;
  s.decision = Object.assign(d, { t: total, total });
  s.controlledId = d.p.id;
  s.events.push({ type: 'decision', role: d.role, id: d.p.id });
}
export function choose(s, optionId) {
  const d = s.decision; if (!d) return false;
  const opt = d.options.find(o => o.id === optionId && o.enabled); if (!opt) return false;
  rnd = s.rnd;
  s.decision = null;
  d.resolve(opt);
  s.events.push({ type: 'decisionEnd', role: d.role, option: opt.id });
  return true;
}

// Batalla entre el que lleva el balón (att) y un rival (def)
function startDuel(s, att, def) {
  const userA = isUser(s, att.team), userD = isUser(s, def.team);
  const aiA = userA ? null : aiChoice(att, 'regate', rnd, techUse(s, att));
  const aiD = userD ? null : aiChoice(def, 'entrada', rnd, techUse(s, def));
  if (!userA && !userD) return resolveDuel(s, att, def, aiA, aiD);
  const me = userA ? att : def, opp = userA ? def : att, role = userA ? 'regate' : 'entrada';
  openDecision(s, { kind: 'duelo', role, p: me, opp, options: options(me, role),
    values: { mine: baseValue(me, role, opp), theirs: baseValue(opp, userA ? 'entrada' : 'regate', me) },
    resolve: opt => resolveDuel(s, att, def, userA ? opt : aiA, userD ? opt : aiD) });
}
function resolveDuel(s, att, def, oa, od) {
  if (oa.tech) payTech(s, att, oa.tech, 'regate', true);
  if (od.tech) payTech(s, def, od.tech, 'bloqueo', true);
  if (oa.tech || od.tech) s.slow = Math.max(s.slow, 0.8);
  const vA = baseValue(att, 'regate', def) + oa.bonus, vD = baseValue(def, 'entrada', att) + od.bonus;
  const win = s.ball.owner === att && rnd() < duelChance(vA, vD);
  s.stats[att.team].duels++; s.stats[def.team].duels++;
  const ev = { type: 'duel', x: (att.x + def.x) / 2, y: (att.y + def.y) / 2, att: att.id, def: def.id, vA, vD };
  if (win) {   // el atacante se va: el defensor queda descolocado (más si se la jugó)
    s.stats[att.team].duelsWon++;
    def.stun = od.id === 'safe' ? 0.45 : od.tech ? 0.9 : 1.0; def.order = null;
    att.invuln = 0.6; att.duelCd = 2.5; def.duelCd = 4;
    s.events.push(Object.assign(ev, { winner: att.team, role: 'regate', elem: oa.tech ? oa.tech.elem : null }));
  } else {
    s.stats[def.team].duelsWon++;
    att.duelCd = 4; def.duelCd = 2.5; att.order = null; def.order = null;
    if (oa.id === 'safe') {   // regate seguro perdido: el balón queda suelto
      const a = Math.atan2(att.y - def.y, att.x - def.x) + (rnd() - 0.5) * 2.4;
      att.stun = 0.35; att.kickLock = 0.5; def.kickLock = 0.25;
      Object.assign(s.ball, { owner: null, vx: Math.cos(a) * 5.5, vy: Math.sin(a) * 5.5, vz: 1, lastTeam: def.team, intended: null, setPiece: null });
    } else {                  // arriesgado o supertécnica: el defensor se queda el balón y el atacante cae
      att.stun = 0.9; att.kickLock = 0.5; def.invuln = 0.5;
      take(s, def);
    }
    s.events.push(Object.assign(ev, { winner: def.team, role: 'entrada', elem: od.tech ? od.tech.elem : null, loose: oa.id === 'safe' }));
  }
}
function checkDuels(s) {
  const b = s.ball, h = b.owner;
  if (!h || h.role === 'POR' || h.invuln > 0 || h.duelCd > 0 || h.stun > 0 || s.tech) return;
  if (b.setPiece === h.id && b.setT > 0) return;
  for (const d of s.players) {
    if (d.team === h.team || d.stun > 0 || d.duelCd > 0 || dist(d, h) > DUEL_RANGE) continue;
    if (d.role === 'POR' && !inOwnBox(d.team, d)) continue;
    startDuel(s, h, d);
    return;
  }
}

/* ---------- Órdenes de tu equipo ---------- */
const own = (s, id) => s.players.find(p => p.id === id && p.team === 'A');
// En la pausa corta de un saque ya se puede ordenar (el juego arranca); en las demás (gol, descanso) no
const busy = s => { if (s.over || s.decision || s.tech || (s.pause && s.pause.then)) return true; s.pause = null; return false; };
// Trayectoria: el jugador recorre los puntos y luego aguanta un momento en el último
export function orderPath(s, id, path) {
  const p = own(s, id);
  if (!p || p.role === 'POR' || s.over || !path || !path.length) return false;
  const pts = path.map(q => ({ x: clamp(q.x, 0, F.w), y: clamp(q.y, 0, F.l) }));
  p.order = { path: pts, i: 0 };
  s.controlledId = p.id;
  if (s.ball.setPiece === p.id) s.ball.setT = 0;
  return true;
}
// Pase: a un compañero ({ id }) o a un punto ({ x, y }). El portero con balón despeja en largo hacia el punto
export function orderPass(s, target) {
  const h = s.ball.owner;
  if (busy(s) || !h || h.team !== 'A' || h.stun > 0) return false;
  if (target.id != null) { const m = own(s, target.id); return !!m && m !== h && m.role !== 'POR' && pass(s, h, 'strong', { x: m.x - h.x, y: m.y - h.y }, m); }
  if (h.role === 'POR' && Math.hypot(target.x - h.x, target.y - h.y) > 14) { clearance(s, h, { x: target.x - h.x, y: target.y - h.y }); return true; }
  return passToPoint(s, h, target.x, target.y);
}
// Tiro: abre el menú (tiro normal o supertécnica). aimX: −1 (palo izquierdo) … 1 (palo derecho)
export function orderShoot(s, aimX) {
  const h = s.ball.owner;
  if (busy(s) || !h || h.team !== 'A' || h.stun > 0) return false;
  if (h.role === 'POR') { clearance(s, h, { x: aimX, y: -1 }); return true; }
  const gk = keeperOf(s, 'B'), far = goalDist(h) > 24;
  const opts = options(h, 'tiro').map(o => o.tech && far ? Object.assign(o, { enabled: false, why: 'Demasiado lejos' }) : o);
  openDecision(s, { kind: 'tiro', role: 'tiro', p: h, opp: gk, options: opts,
    values: { mine: baseValue(h, 'tiro', gk), theirs: baseValue(gk, 'parada', h) },
    resolve: opt => { if (opt.tech) startShotTech(s, h, opt.tech, aimX); else shoot(s, h, 0.85, aimX); } });
  return true;
}
// Presión: tu jugador más cercano va a por el rival que lleva el balón
export function orderPress(s, rivalId) {
  const h = s.ball.owner;
  if (s.over || !h || h.team !== 'B' || h.id !== rivalId) return false;
  const p = s.players.filter(q => q.team === 'A' && q.role !== 'POR' && q.stun <= 0).sort((a, q) => dist(a, h) - dist(q, h))[0];
  if (!p) return false;
  p.order = { chase: h.id };
  s.controlledId = p.id;
  return true;
}
// Devuelve true si el jugador sigue obedeciendo una orden este fotograma
function followOrder(s, p, dt) {
  const o = p.order;
  if (o.chase != null) {
    const h = s.ball.owner;
    if (!h || h.id !== o.chase) { p.order = null; return false; }
    moveTo(s, p, h.x + h.vx * 0.2, h.y + h.vy * 0.2, true);
    return true;
  }
  if (o.hold) {
    o.t -= dt;
    if (o.t <= 0) { p.order = null; return false; }
    moveTo(s, p, o.hold.x, o.hold.y, false);
    return true;
  }
  let wp = o.path[o.i];
  while (wp && dist(p, wp) < 0.7) wp = o.path[++o.i];
  if (!wp) { const last = o.path[o.path.length - 1]; p.order = { hold: last, t: s.ball.owner === p ? 1.2 : 3 }; return true; }
  let rest = dist(p, wp);
  for (let k = o.i + 1; k < o.path.length && rest < 5; k++) rest += dist(o.path[k - 1], o.path[k]);
  const dx = wp.x - p.x, dy = wp.y - p.y, d = Math.hypot(dx, dy) || 1, sp = speedOf(s, p, rest > 4);
  p.dvx = dx / d * sp; p.dvy = dy / d * sp;
  if (s.ball.owner === p) { p.aim = Math.atan2(dy, dx); p.facing = snap8(p.aim); }
  return true;
}

/* ---------- IA ---------- */
function homeTarget(s, p) {
  const [ox, oy] = p.home || BASE[p.role], b = s.ball;
  const att = possession(s) === p.team;
  let depth = oy + (depthOf(p.team, b.y) - F.l / 2) * 0.45 + (att ? (p.role === 'DEF' ? 2 : 6) : -2);
  depth = clamp(depth, p.role === 'DEF' ? 5 : 8, F.l - 3);
  const bRel = (b.x - cx) * (p.team === 'A' ? 1 : -1);
  const a = toAbs(p.team, ox + bRel * 0.35, depth);
  a.x = clamp(a.x, 1.5, F.w - 1.5);
  if (att) a.y = onside(s, p, a.y);
  return a;
}
function chaserFor(s, team) {
  let best = null, bd = Infinity;
  for (const p of s.players) {
    if (p.team !== team || p.role === 'POR' || p.stun > 0 || p.order) continue;
    const d = dist(p, s.ball); if (d < bd) { bd = d; best = p; }
  }
  return best;
}
export function interceptPoint(s, p) {
  const b = s.ball, k = b.z > 0.05 ? 0.12 : 0.85;
  let t = dist(p, b) / Math.max(4, p.speed * 1.3), x = b.x, y = b.y;
  for (let i = 0; i < 3; i++) {
    const f = (1 - Math.exp(-k * t)) / k;
    x = b.x + b.vx * f; y = b.y + b.vy * f;
    t = Math.hypot(x - p.x, y - p.y) / Math.max(4, p.speed * 1.3);
  }
  return { x: clamp(x, -1, F.w + 1), y: clamp(y, -1, F.l + 1) };
}
function openMate(s, p) {
  let best = null, bs = -Infinity;
  for (const m of s.players) {
    if (m.team !== p.team || m === p || m.role === 'POR' || dist(m, p) < 3) continue;
    let open = 99;
    for (const o of s.players) if (o.team !== p.team) open = Math.min(open, dist(o, m));
    const sc = Math.min(open, 8) + (depthOf(p.team, m.y) - depthOf(p.team, p.y)) * 0.25;
    if (sc > bs) { bs = sc; best = m; }
  }
  return best;
}
function ai(s, p, dt) {
  const b = s.ball;
  if (p.stun > 0 || (s.tech && s.tech.p === p)) { p.dvx = p.dvy = 0; return; }
  if (p.role === 'POR') return gkAI(s, p, dt);
  if (p.order && followOrder(s, p, dt)) return;
  if (b.owner === p) return isUser(s, p.team) ? userHolder(s, p) : holderAI(s, p, dt);
  p.windup = null;
  if (!b.owner) {
    const rec = b.intended ? s.players.find(q => q.id === b.intended) : null;
    const chase = rec && rec.team === p.team ? rec === p : chaserFor(s, p.team) === p;
    if (chase) { const ip = interceptPoint(s, p); moveTo(s, p, ip.x, ip.y, true); return; }
    const h = homeTarget(s, p); moveTo(s, p, h.x, h.y, false); return;
  }
  if (b.owner.team === p.team) {
    const h = homeTarget(s, p);
    let tx = h.x + Math.sin(s.t * 0.7 + p.num) * 2, ty = h.y;
    const hd = dist(p, b.owner);
    if (hd < 5) { tx += (p.x - b.owner.x) / (hd || 1) * 3; ty += (p.y - b.owner.y) / (hd || 1) * 3; }
    ty = onside(s, p, ty);
    moveTo(s, p, tx, ty, dist(p, { x: tx, y: ty }) > 7);
    return;
  }
  defendAI(s, p);
}
function defendAI(s, p) {
  const h = s.ball.owner, gy = ownGoalY(p.team);
  const pressers = s.players.filter(q => q.team === p.team && q.role !== 'POR' && q.stun <= 0 && !q.order)
    .sort((a, q) => dist(a, h) - dist(q, h));
  if (h.role === 'POR') {   // portero con el balón: no se le puede robar, se cubren los pases
    const o = (s.marks && s.marks[p.id]) || null;
    if (o && o !== h) { const gx = cx - o.x, gl = Math.hypot(gx, h.y - o.y) || 1; moveTo(s, p, o.x + gx / gl * 1.2, o.y + (h.y - o.y) / gl * 1.2, false); }
    else { const t = toAbs(h.team, 0, F.boxD + 3); moveTo(s, p, t.x + (p.x - cx) * 0.6, t.y, false); }
    return;
  }
  if (pressers[0] === p) {
    // Presión: va a donde estará el rival, por el lado de su portería. Al llegar hay batalla
    const fx = h.x + h.vx * 0.35, fy = h.y + h.vy * 0.35;
    const gx = cx - fx, gyy = gy - fy, gl = Math.hypot(gx, gyy) || 1;
    const wait = s.ball.setPiece === h.id && s.ball.setT > 0 ? 3.5 : 0.6;   // en un saque se guarda la distancia
    moveTo(s, p, fx + gx / gl * wait, fy + gyy / gl * wait, true);
    return;
  }
  const o = (s.marks && s.marks[p.id]) || null;
  if (!o || o === h) {
    const gx = cx - h.x, gyy = gy - h.y, gl = Math.hypot(gx, gyy) || 1;
    moveTo(s, p, h.x + gx / gl * 4, h.y + gyy / gl * 4, true); return;
  }
  const gx = cx - o.x, gyy = gy - o.y, gl = Math.hypot(gx, gyy) || 1;
  const hm = homeTarget(s, p), sm = p.team === 'B' ? s.diff.smart : 0.8;
  const sideX = o.x + gx / gl * 1.8, sideY = o.y + gyy / gl * 1.8;                 // entre su marca y la portería
  const laneX = o.x + (h.x - o.x) * 0.3, laneY = o.y + (h.y - o.y) * 0.3;          // tapando la línea de pase
  const mx = sideX * (1 - sm * 0.45) + laneX * sm * 0.45, my = sideY * (1 - sm * 0.45) + laneY * sm * 0.45;
  const tx = mx * 0.8 + hm.x * 0.2, ty = my * 0.8 + hm.y * 0.2;
  moveTo(s, p, tx, ty, dist(p, { x: tx, y: ty }) > 5);
}
function assignMarks(s) {
  const h = s.ball.owner; s.marks = {};
  if (!h) return;
  const def = h.team === 'A' ? 'B' : 'A';
  const ds = s.players.filter(p => p.team === def && p.role !== 'POR');
  const os = s.players.filter(q => q.team === h.team && q.role !== 'POR' && q !== h);
  const used = new Set();
  for (const d of ds.sort((a, b) => depthOf(def, a.y) - depthOf(def, b.y))) {
    let best = null, bd = Infinity;
    for (const o of os) { if (used.has(o)) continue; const dd = dist(d, o); if (dd < bd) { bd = dd; best = o; } }
    if (best) { used.add(best); s.marks[d.id] = best; }
  }
}
// Cuántos rivales tapan la línea entre p y un punto
function laneBlock(s, p, tx, ty, margin, skipGK) {
  let n = 0; const dx = tx - p.x, dy = ty - p.y, L2 = dx * dx + dy * dy || 1;
  for (const o of s.players) {
    if (o.team === p.team || o.stun > 0 || (skipGK && o.role === 'POR')) continue;
    const t = ((o.x - p.x) * dx + (o.y - p.y) * dy) / L2; if (t < 0.05 || t > 1) continue;
    if (Math.hypot(p.x + dx * t - o.x, p.y + dy * t - o.y) < margin) n++;
  }
  return n;
}
function bestPassTarget(s, p) {
  let best = null;
  for (const m of s.players) {
    if (m.team !== p.team || m === p || m.role === 'POR' || m.stun > 0) continue;
    const d = dist(m, p); if (d < 3) continue;
    let open = 9; for (const o of s.players) if (o.team !== p.team) open = Math.min(open, dist(o, m));
    const prog = depthOf(p.team, m.y) - depthOf(p.team, p.y);
    const sc = Math.min(open, 7) + prog * 0.3 - laneBlock(s, p, m.x, m.y, 1.1, false) * 5 - (d > 18 ? 2 : 0) - (isOffside(s, m) ? 20 : 0);
    if (!best || sc > best.score) best = { p: m, score: sc, open };
  }
  return best;
}
// Conducción: hacia la portería buscando el hueco más libre y lejos de la banda
function drive(s, p, smart) {
  const goalY = oppGoalY(p.team);
  const opp = s.players.filter(q => q.team !== p.team && q.role !== 'POR' && q.stun <= 0);
  let nd = Infinity; for (const q of opp) nd = Math.min(nd, dist(q, p));
  const base = Math.atan2(goalY - p.y, cx - p.x);
  let bestA = base, bs = -Infinity;
  for (const off of [0, -0.45, 0.45, -0.9, 0.9]) {
    const a = base + off, px = p.x + Math.cos(a) * 3, py = p.y + Math.sin(a) * 3;
    let free = 9; for (const o of opp) free = Math.min(free, Math.hypot(o.x - px, o.y - py));
    const edge = Math.min(px, F.w - px), pen = edge < 2.5 ? (2.5 - edge) * 3 : 0;
    const sc = Math.min(free, 5) * smart - Math.abs(off) * 0.8 - pen;
    if (sc > bs) { bs = sc; bestA = a; }
  }
  const sp = speedOf(s, p, nd > 3 && p.stamina > 0.35);
  p.dvx = Math.cos(bestA) * sp; p.dvy = Math.sin(bestA) * sp;
  p.aim = bestA; p.facing = snap8(p.aim);
}
// Tu jugador con balón y sin órdenes: avanza solo, pero el pase y el tiro los decides tú
function userHolder(s, p) {
  const b = s.ball, goalY = oppGoalY(p.team);
  if (b.setPiece === p.id) {     // saque: espera tu orden; si no llega, pasa al compañero mejor situado
    p.dvx = p.dvy = 0;
    if (b.setT <= 0) { const m = bestPassTarget(s, p); if (m) pass(s, p, 'strong', null, m.p); else b.setPiece = null; }
    return;
  }
  if (goalDist(p) < 9) { p.dvx = p.dvy = 0; p.aim = Math.atan2(goalY - p.y, cx - p.x); p.facing = snap8(p.aim); return; }
  drive(s, p, 0.8);
}
function holderAI(s, p, dt) {
  const goalY = oppGoalY(p.team), g = { x: cx, y: goalY }, d = dist(p, g);
  if (p.windup) {      // cargando el tiro
    const w = p.windup; w.t -= dt; w.c = Math.min(1, w.c + dt / 0.42);
    p.dvx = p.dvy = 0; p.aim = Math.atan2(goalY - p.y, cx - p.x); p.facing = snap8(p.aim);
    if (w.t <= 0) { p.windup = null; shoot(s, p, w.c, w.aimX); }
    return;
  }
  let nd = Infinity;
  for (const q of s.players) if (q.team !== p.team && q.role !== 'POR' && q.stun <= 0) nd = Math.min(nd, dist(q, p));
  const rival = p.team === 'B', smart = rival ? s.diff.smart : 0.8;
  p.think -= dt;
  if (p.think <= 0) {
    p.think = (rival ? s.diff.think : 0.3) * (0.6 + rnd() * 0.8);
    const gk = keeperOf(s, p.team === 'A' ? 'B' : 'A');
    const side = gk && Math.abs(gk.x - cx) > 0.3 ? (gk.x > cx ? -1 : 1) : (rnd() < 0.5 ? -1 : 1);   // al palo contrario al portero
    const aimX = side * (0.55 + rnd() * 0.4);
    const lateral = Math.abs(p.x - cx), ahead = Math.abs(goalY - p.y);
    const goodAngle = lateral < ahead * 0.9 + 2.5;
    const clear = laneBlock(s, p, cx + aimX * (F.goalW / 2 - 0.35), goalY, 1.0, true) === 0;
    const shotT = bestTech(p, 'tiro');
    const aimGoal = () => { p.aim = Math.atan2(goalY - p.y, cx - p.x); p.facing = snap8(p.aim); };
    // Supertécnica de tiro: cerca y con buen ángulo
    if (!s.tech && shotT && d < 16 && goodAngle && (clear || d < 10) && rnd() < 0.8 * techUse(s, p)) { aimGoal(); startShotTech(s, p, shotT, aimX); return; }
    // Tiro normal: solo con una buena ocasión (o encima de la portería). La máquina carga el tiro
    if ((d < (rival ? s.diff.shootRange : 14) && goodAngle && clear && rnd() < 0.35 + 0.65 * smart) || d < 6.5) {
      aimGoal(); p.windup = { t: d < 6.5 ? 0.22 : 0.38 + rnd() * 0.2, c: 0.3 + rnd() * 0.2, aimX }; return;
    }
    const m = bestPassTarget(s, p), room = Math.min(nd, 7);
    if (m && m.score > 0 && ((nd < 2.8 && rnd() < 0.5 + 0.4 * smart) || (m.score > room + 2.5 && rnd() < 0.4 * smart) || rnd() < 0.04)) {
      const fwd = depthOf(p.team, m.p.y) > depthOf(p.team, p.y) + 3;
      pass(s, p, fwd && m.open > 3 && rnd() < 0.5 ? 'through' : 'strong', { x: m.p.x - p.x, y: m.p.y - p.y }); return;
    }
  }
  drive(s, p, smart);
}
function gkAI(s, p, dt) {
  const b = s.ball, half = F.goalW / 2;
  const homeY = ownGoalY(p.team) + attackDir(p.team) * 1.2;
  if (b.owner === p) {
    p.dvx = p.dvy = 0;
    // Tu portero espera tu pase unos segundos; el de la máquina saca enseguida
    if (p.holdT > (isUser(s, p.team) ? 6 : 1.1)) { const m = openMate(s, p); if (m) pass(s, p, 'strong', { x: m.x - p.x, y: m.y - p.y }); else p.holdT = 0.5; }
    return;
  }
  if (b.shot && !b.shot.resolved && b.shot.team !== p.team) {
    if (!p.gkTech) {
      const vy0 = Math.abs(b.vy) > 0.1 ? b.vy : 0.1, tt = (ownGoalY(p.team) - b.y) / vy0;
      const onTarget = tt > 0 && Math.abs(b.x + b.vx * tt - cx) < F.goalW / 2 + 0.6;
      const shooter = s.players.find(q => q.id === b.shot.by);
      if (!onTarget) p.gkTech = 'none';
      else if (isUser(s, p.team)) {     // te chutan: eliges despeje o supertécnica de parada
        p.gkTech = 'pending';
        openDecision(s, { kind: 'parada', role: 'parada', p, opp: shooter, options: options(p, 'parada'), shotTech: b.shot.tech,
          values: { mine: baseValue(p, 'parada', shooter), theirs: Math.round(b.shot.power) },
          resolve: opt => { if (opt.tech) { p.gkTech = opt.tech; payTech(s, p, opt.tech, 'parada', true); s.slow = Math.max(s.slow, 0.9); } else p.gkTech = 'none'; } });
      } else {
        const t = bestTech(p, 'parada');
        if (t && (b.shot.tech || b.shot.power > p.gk + 4) && rnd() < 0.85 * techUse(s, p)) { p.gkTech = t; payTech(s, p, t, 'parada', true); s.slow = Math.max(s.slow, 0.9); }
        else p.gkTech = 'none';
      }
    }
    p.react -= dt;
    if (p.react > 0) { p.dvx = p.dvy = 0; return; }
    const vy = Math.abs(b.vy) > 0.1 ? b.vy : 0.1, t = (p.y - b.y) / vy;
    const cross = clamp(t > 0 ? b.x + b.vx * t : b.x, cx - half - 0.8, cx + half + 0.8);
    const dive = 5.6 + p.gk / 28 + (typeof p.gkTech === 'object' && p.gkTech ? 2 : 0), dx = cross - p.x, dy = homeY - p.y, d = Math.hypot(dx, dy);
    if (d > 0.05) { const sp = Math.min(dive, d / Math.max(dt, 0.001)); p.dvx = dx / d * sp; p.dvy = dy / d * sp; }
    else p.dvx = p.dvy = 0;
    p.diving = true; return;
  }
  p.diving = false; p.gkTech = null;
  p.react = p.team === 'B' ? s.diff.react + 0.05 : 0.09;
  if (!b.owner && inOwnBox(p.team, b)) {
    const opp = s.players.filter(q => q.team !== p.team).reduce((m, q) => Math.min(m, dist(q, b)), 99);
    if (dist(p, b) < opp) { moveTo(s, p, b.x, b.y, true); return; }
  }
  // Cubre el ángulo: entre el balón y el centro de la portería; sale un poco si el balón se acerca
  const bd = depthOf(p.team, b.y), out = clamp((14 - bd) * 0.12, 0, 1.4);
  moveTo(s, p, cx + clamp((b.x - cx) * 0.42, -half + 0.3, half - 0.3), homeY + attackDir(p.team) * out, false);
}

/* ---------- Balón, paradas y saques ---------- */
function resolveSave(s, g) {
  const b = s.ball, shot = b.shot;
  shot.resolved = true;
  const gt = g.gkTech && typeof g.gkTech === 'object' ? g.gkTech : null;
  const shooter = s.players.find(q => q.id === shot.by);
  const saveStr = g.gk + (gt ? techEff(gt, g.bonus.parada) : 0);
  // Desde lejos el tiro pierde fuerza; sin técnica, el portero tiene ventaja. La afinidad inclina la balanza
  const far = Math.max(0, shot.dist - 10);
  const edge = shot.power - saveStr - 7 - (shot.tech ? 0 : shot.charged ? 3 : 9) - far * (shot.tech ? 1.8 : 2.2) + (shooter ? affinity(shooter.elem, g.elem) * 5 : 0);
  const chance = clamp(1 / (1 + Math.exp(edge / 14)), 0.04, 0.96);
  if (rnd() < chance) {
    if (edge < -14 && !shot.tech) { take(s, g); s.events.push({ type: 'catch', team: g.team, tech: !!gt, x: g.x, y: g.y }); return; }
    b.vy = -b.vy * 0.3; b.vx = (rnd() - 0.5) * 10; b.vz = 3; b.shot = null; b.fire = null; b.lastTeam = g.team;
    g.kickLock = 0.5;
    s.events.push({ type: 'save', team: g.team, x: b.x, y: b.y, big: !!shot.tech || !!gt, elem: gt ? gt.elem : null, name: gt ? gt.name : null });
    if (gt || shot.tech) s.hitstop = 0.22;
  } else {
    b.vx *= 0.85; b.vy *= 0.85; g.stun = 0.9;
    if (gt) s.events.push({ type: 'beaten', x: g.x, y: g.y, elem: gt.elem, team: g.team });
  }
}
// Balón fuera: saque de banda, de puerta o córner
function outOfPlay(s) {
  const b = s.ball, other = b.lastTeam === 'A' ? 'B' : 'A';
  let kind, team, x, y;
  if (b.x < 0 || b.x > F.w) { kind = 'banda'; team = other; x = b.x < 0 ? 0.25 : F.w - 0.25; y = clamp(b.y, 1, F.l - 1); }
  else {
    const def = b.y < 0 ? 'B' : 'A';            // quién defiende esa portería
    if (b.lastTeam === def) { kind = 'corner'; team = def === 'A' ? 'B' : 'A'; x = b.x < cx ? 0.5 : F.w - 0.5; y = b.y < 0 ? 0.5 : F.l - 0.5; }
    else { kind = 'puerta'; team = def; const a = toAbs(def, 0, 2.6); x = a.x; y = a.y; }
  }
  Object.assign(b, { vx: 0, vy: 0, vz: 0, shot: null, fire: null, intended: null, offside: null });
  s.events.push({ type: 'setpiece', kind, team });
  s.pause = { t: 1.0, then: () => restart(s, team, x, y, kind) };
}
function offsideCall(s, m) {
  const team = m.team === 'A' ? 'B' : 'A', x = clamp(m.x, 1, F.w - 1), y = clamp(m.y, 1, F.l - 1);
  Object.assign(s.ball, { vx: 0, vy: 0, vz: 0, shot: null, fire: null, intended: null, offside: null });
  s.events.push({ type: 'setpiece', kind: 'offside', team, x, y });
  s.pause = { t: 1.2, then: () => restart(s, team, x, y, 'libre') };
}
function restart(s, team, x, y, kind) {
  const spot = { x, y };
  const cand = kind === 'puerta' ? keeperOf(s, team)
    : s.players.filter(p => p.team === team && (p.role !== 'POR' || inOwnBox(team, spot))).sort((a, q) => dist(a, spot) - dist(q, spot))[0];
  cand.x = x; cand.y = y; cand.vx = cand.vy = 0; cand.order = null; cand.stun = 0;
  cand.aim = kind === 'corner' ? Math.atan2(oppGoalY(team) + attackDir(team) * -6 - y, cx - x) : Math.atan2(F.l / 2 - y, cx - x);
  cand.facing = snap8(cand.aim);
  const room = kind === 'corner' ? 6 : 4;
  for (const o of s.players) {
    if (o.team === team || o === cand) continue;
    const d = dist(o, spot);
    if (d < room) { const ux = (o.x - x) / (d || 1), uy = (o.y - y) / (d || 1); o.x = clamp(x + ux * room, 0.5, F.w - 0.5); o.y = clamp(y + uy * room, 0.5, F.l - 0.5); }
  }
  take(s, cand);
  if (cand.role !== 'POR') setPiece(s, cand);
  cand.think = 0.5;
  s.pause = { t: 0.35 };
}
function goal(s, team) {
  s.score[team]++;
  s.ball.fire = null;
  const scorer = s.ball.shot && s.players.find(q => q.id === s.ball.shot.by && q.team === team);
  (s.goalLog = s.goalLog || []).push({ team, key: scorer ? scorer.key : null, name: scorer ? scorer.name : null, half: s.half, time: s.time });
  s.events.push({ type: 'goal', team, x: s.ball.x, y: s.ball.y, scorer: scorer ? scorer.name : null, scorerId: scorer ? scorer.id : null, tech: s.ball.shot && s.ball.shot.tech ? s.ball.shot.tech.name : null, elem: s.ball.shot && s.ball.shot.tech ? s.ball.shot.tech.elem : null });
  if (s.ball.shot && s.ball.shot.tech) s.hitstop = 0.3;
  if (s.golden) { s.pause = { t: 2.4, then: () => finish(s) }; return; }
  s.pause = { t: 2.4, then: () => kickoff(s, team === 'A' ? 'B' : 'A') };
}
function finish(s) {
  s.over = true; s.decision = null;
  s.result = s.score.A > s.score.B ? 'win' : s.score.A < s.score.B ? 'loss' : 'draw';
  s.events.push({ type: 'end', result: s.result });
}

function updateBall(s, dt) {
  const b = s.ball;
  if (s.tech) return;
  if (b.owner) { syncBall(s, dt); return; }
  b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.vz -= 20 * dt;
  if (b.z < 0) { b.z = 0; b.vz = b.vz < -2 ? -b.vz * 0.45 : 0; }
  const k = b.z > 0.05 ? 0.12 : 0.85, f = Math.exp(-k * dt);
  b.vx *= f; b.vy *= f;
  const sp = Math.hypot(b.vx, b.vy);
  if (b.intended && sp < 1.5) b.intended = null;

  if (b.y < 0 || b.y > F.l) {
    const inMouth = Math.abs(b.x - cx) < F.goalW / 2 && b.z < F.barZ;
    if (inMouth) goal(s, b.y < 0 ? 'A' : 'B'); else outOfPlay(s);
    return;
  }
  if (b.x < 0 || b.x > F.w) { outOfPlay(s); return; }

  if (b.shot && !b.shot.resolved) {
    const g = keeperOf(s, b.shot.team === 'A' ? 'B' : 'A');
    const special = typeof g.gkTech === 'object' && g.gkTech;
    const reach = 1.1 + g.gk / 100 * 0.9 + (special ? 0.5 : 0);
    // Un tiro especial a puerta siempre se enfrenta al portero cuando pasa a su altura
    const crossed = b.shot.tech && (b.y - g.y) * (b.y - b.vy * dt - g.y) <= 0 && Math.abs(b.x - cx) < F.goalW / 2 + 0.8;
    if (g.stun <= 0 && g.gkTech !== 'pending' && ((dist(g, b) < reach && b.z < 2.4) || crossed)) resolveSave(s, g);
    if (b.owner) return;
  }

  let best = null, bd = Infinity;
  for (const p of s.players) {
    if (p.stun > 0 || p.kickLock > 0) continue;
    const isGK = p.role === 'POR' && inOwnBox(p.team, b);
    if (isGK && b.shot && !b.shot.resolved && b.shot.team !== p.team) continue;
    const forMe = b.intended === p.id;
    const r = isGK ? 1.0 : forMe ? 1.15 : 0.8, maxZ = isGK ? 2.3 : forMe ? 1.2 : 1.0;
    if (b.z > maxZ) continue;
    if (!isGK && sp > 16 && !forMe) continue;
    const d = dist(p, b);
    if (d < r && d < bd) { bd = d; best = p; }
  }
  if (best) {
    if (b.offside && best.id === b.offside) { offsideCall(s, best); return; }
    const prevTeam = b.lastTeam;
    take(s, best);
    if (best.team !== prevTeam) s.events.push({ type: 'recover', team: best.team });
  }
}

// Final de cada parte (dos partes; no se cambia de campo)
function endOfPeriod(s) {
  if (s.half === 1) {
    s.half = 2; s.time = s.halfTime;
    s.events.push({ type: 'halftime' });
    s.pause = { t: 2.2, then: () => kickoff(s, 'B') };
    return;
  }
  if (s.score.A === s.score.B && s.settings.golden && !s.golden) {
    s.golden = true; s.time = 60;
    s.events.push({ type: 'golden' });
    s.pause = { t: 1.8, then: () => kickoff(s, rnd() < 0.5 ? 'A' : 'B') };
    return;
  }
  finish(s);
}

export function update(s, dtRaw) {
  if (s.over) return;
  rnd = s.rnd;
  if (s.decision) {   // menú abierto: el partido espera; si se acaba el tiempo, se elige al azar
    s.decision.t -= dtRaw;
    if (s.decision.t <= 0) { const o = randomChoice(s.decision.options, rnd); s.events.push({ type: 'timeout' }); choose(s, o.id); }
    return;
  }
  if (s.hitstop > 0) { s.hitstop -= dtRaw; return; }   // congelado de impacto
  // Cámara lenta: al cargar una técnica y mientras vuela un tiro especial
  const sm = s.settings.slowmo !== false, sh = s.ball.shot;
  const flying = sh && sh.tech && !sh.resolved;
  const slowK = s.tech ? (sm ? 0.3 : 0.6) : flying ? (sm ? 0.45 : 1) : s.slow > 0 ? (sm ? 0.45 : 0.75) : 1;
  const dt = dtRaw * slowK * s.speed;
  s.slowK = slowK;
  s.slow = Math.max(0, s.slow - dtRaw);
  if (s.pause) {
    s.pause.t -= dtRaw;
    if (s.pause.t <= 0) { const fn = s.pause.then; s.pause = null; fn && fn(); }
    return;
  }
  s.t += dt;
  s.time -= dt / s.speed;
  if (s.time <= 0) { s.time = 0; endOfPeriod(s); return; }

  const b = s.ball;
  if (b.setPiece && b.owner) {   // el saque deja de serlo si el jugador se mueve o pasa el tiempo de espera
    b.setT -= dt / s.speed;
    if (b.owner.id !== b.setPiece || dist(b.owner, b.spot) > 1.5) b.setPiece = null;
  }
  for (const p of s.players) p.sprint = false;
  assignMarks(s);
  for (const p of s.players) { ai(s, p, dt); if (s.decision) break; }
  updateTech(s, dt);

  for (const p of s.players) {
    p.stun = Math.max(0, p.stun - dt); p.kickT = Math.max(0, p.kickT - dt); p.kickLock = Math.max(0, p.kickLock - dt);
    p.invuln = Math.max(0, p.invuln - dt); p.duelCd = Math.max(0, p.duelCd - dt);
    if (b.owner === p) p.holdT += dt / s.speed;
    if (p.stun > 0) { p.dvx = p.dvy = 0; }
    // Aceleración alta = frenadas y giros secos, sin deslizar
    const acc = (p.diving ? 60 : 45) * dt;
    let ax = p.dvx - p.vx, ay = p.dvy - p.vy; const al = Math.hypot(ax, ay);
    if (al > acc) { ax *= acc / al; ay *= acc / al; }
    p.vx += ax; p.vy += ay;
    p.x += p.vx * dt; p.y += p.vy * dt;
    const e = 1.3;   // no se salen del recinto
    p.x = clamp(p.x, -e, F.w + e); p.y = clamp(p.y, -e, F.l + e);
    if (p.role === 'POR' && b.owner === p) keepInBox(p);
    const spd = Math.hypot(p.vx, p.vy);
    p.moving = spd > 0.6;
    if (spd > 0.8 && b.owner !== p) { p.aim = Math.atan2(p.vy, p.vx); p.facing = snap8(p.aim); }
    if (p.sprint && p.moving) { p.stamina -= 0.24 * p.stamDrain * dt; if (p.stamina <= 0) { p.stamina = 0; p.tired = true; } }
    else p.stamina = Math.min(1, p.stamina + 0.1 * (p.bonus.recobro || 1) * dt);
    if (p.tired && p.stamina > 0.3) p.tired = false;
    if (!(s.tech && s.tech.p === p)) p.z = Math.max(0, p.z - 6 * dt);
  }
  const ps = s.players;
  for (let i = 0; i < ps.length; i++) for (let j = i + 1; j < ps.length; j++) {
    const a = ps[i], c = ps[j], dx = c.x - a.x, dy = c.y - a.y, d = Math.hypot(dx, dy);
    if (d > 0 && d < 0.7) { const push = (0.7 - d) / 2; a.x -= dx / d * push; a.y -= dy / d * push; c.x += dx / d * push; c.y += dy / d * push; }
  }
  updateBall(s, dt);
  if (!s.pause && !s.decision && !s.over) checkDuels(s);
}

// Abandonar (cuenta como derrota en los modos con consecuencias)
export function forfeit(s) { s.over = true; s.decision = null; s.result = 'loss'; s.forfeit = true; s.events.push({ type: 'end', result: 'loss', forfeit: true }); }
