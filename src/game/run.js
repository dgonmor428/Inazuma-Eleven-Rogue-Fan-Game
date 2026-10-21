// Modo roguelike (recorrido de la historia): etapas con los rivales de cada juego en orden, vidas,
// recompensas tras cada victoria (técnicas, evoluciones, fichajes temporales, habilidades) que se pierden
// al acabar; monedas, tickets y el progreso de las etapas se quedan. Adaptado del HTML de referencia.
import { load, save, remove } from '../core/storage.js';
import { GAME, PLAYER, TECH, TEAM, EVO } from '../data/catalog.js';
import { FORMATIONS, ROLE_TYPE, TECH_SLOTS, PASSIVES, startingTechs, keeperTech, membersSide, rivalSide } from '../match/teams.js';
import { profile, saveProfile, owned, equipOf, collStat, tempStat, addWin } from './profile.js';

export const STAGES = [
  { key: 's1', kind: 'story', name: 'Etapa 1', game: 'Inazuma Eleven', desc: 'El Fútbol Frontier', ill: 'ill03' },
  { key: 's2', kind: 'story2', name: 'Etapa 2', game: 'Inazuma Eleven 2', desc: 'La Academia Alius', ill: 'ill22', needs: 's1' },
  { key: 's3', kind: 'story3', name: 'Etapa 3 - Fase 1', game: 'Inazuma Eleven 3', desc: 'La fase asiática', ill: 'ill23', needs: 's2' },
  { key: 's4', kind: 'story4', name: 'Etapa 3 - Fase 2', game: 'Inazuma Eleven 3', desc: 'El torneo mundial', ill: 'ill25', needs: 's3' },
];
export const RUN_RULES = { facil: { matches: 5, lives: 3 }, medio: { matches: 6, lives: 2 }, dificil: { matches: 7, lives: 1 } };
const DIFF_MUL = { facil: 1.08, medio: 1.13, dificil: 1.2 };
export const MAX_ROSTER = 7;

export const stageTeams = st => GAME.teams.filter(t => t.kind === STAGES.find(s => s.key === st).kind).map(t => t.key);
export const stageOpen = st => { const s = STAGES.find(x => x.key === st); return !s.needs || profile().story[s.needs].done; };

/* ---------- Partida guardada ---------- */
export const loadRun = () => { const r = load('run', null); return r && r.schedule && r.roster ? r : null; };
export const saveRun = run => save('run', run);
export const clearRun = () => remove('run');

export function member(id, temp = false) {
  const pd = PLAYER(id);
  let techs = temp || !owned(id) ? startingTechs(pd) : equipOf(id).slice();
  if (pd.role === 'POR' && !techs.some(t => TECH(t).type === 'parada')) { const k = keeperTech(pd, techs); if (k != null) techs = [k, ...techs].slice(0, TECH_SLOTS); }
  return { id, temp: !!temp, techs, passives: [] };
}

export function createRun(stage, diff, formation, lineupIds) {
  const O = stageTeams(stage), R = RUN_RULES[diff], order = O.slice(0, -1), schedule = [];
  for (let i = 0; i < R.matches - 1; i++) schedule.push(order[Math.round(i * (order.length - 1) / Math.max(1, R.matches - 2))]);
  schedule.push(O[O.length - 1]);
  const roster = lineupIds.map(id => member(id));
  return { v: 1, stage, diff, schedule, index: 0, lives: R.lives, maxLives: R.lives, wins: 0, coinsEarned: 0, ticketsEarned: 0,
    roster, lineup: roster.map((_, i) => i), formation, state: 'map', rewards: null, last: null };
}

export const progress = run => run.schedule.length > 1 ? run.index / (run.schedule.length - 1) : 1;
export const rivalKey = run => run.schedule[run.index];
export const isFinal = run => run.index >= run.schedule.length - 1;
export const rivalFactor = run => (0.78 + 0.24 * progress(run)) * (DIFF_MUL[run.diff] || 1);

// Música: alegre al principio, oscura y épica al final (pistas de partido del ZIP)
export function musicKey(run) {
  const s2 = run.stage !== 's1', p = progress(run);
  if (isFinal(run)) return s2 ? 'e210' : 'd01';
  if (s2) return p < 0.34 ? 'p10' : p < 0.67 ? 'p11' : 'p05';
  return p < 0.34 ? 'm01' : p < 0.67 ? 'm04' : 'm02';
}

// Equipos del partido actual: los 5 primeros de la alineación contra el rival de turno
export function matchTeams(run) {
  const members = run.lineup.slice(0, 5).map(i => run.roster[i]);
  const statFor = m => m.temp ? tempStat(m.id) : collStat(m.id);
  return { A: membersSide(members, run.formation, statFor), B: rivalSide(rivalKey(run), rivalFactor(run), progress(run)) };
}

export function swapLineup(run, slot, rosterIdx) {
  const cur = run.lineup.indexOf(rosterIdx);
  if (cur >= 0) run.lineup[cur] = run.lineup[slot];
  run.lineup[slot] = rosterIdx;
}

/* ---------- Resultado de un partido ---------- */
export function applyResult(run, result, goals) {
  const P = profile();
  const out = { result, coins: 0, tickets: 0, lifeLost: false, done: false, victory: false, rayo: false };
  if (result === 'win') {
    run.wins++; out.rayo = addWin();
    out.coins = 25 + goals * 5; out.tickets = 1;
    const SS = P.story[run.stage];
    SS.best = Math.max(SS.best, run.index + 1);
    if (isFinal(run)) { out.tickets += 3; SS.done = true; out.done = true; out.victory = true; run.state = 'over'; }
    else { run.rewards = makeRewards(run); run.state = 'reward'; }
  } else {
    out.coins = 10 + goals * 5; run.lives--; out.lifeLost = true;
    if (run.lives <= 0) { out.done = true; run.state = 'over'; } else run.state = 'map';
  }
  P.coins += out.coins; P.tickets += out.tickets; saveProfile();
  run.coinsEarned += out.coins; run.ticketsEarned += out.tickets;
  run.last = out;
  return out;
}

/* ---------- Recompensas: se elige una de tres ---------- */
export function makeRewards(run, rnd = Math.random) {
  const pick = a => a[Math.floor(rnd() * a.length)];
  const opts = [], members = run.roster.map((_, i) => i);
  // Evolución (si alguna técnica puede evolucionar)
  const evos = [];
  run.roster.forEach((m, mi) => m.techs.forEach(t => { if (EVO(t) != null && TECH(EVO(t)) && !m.techs.includes(EVO(t))) evos.push({ kind: 'evolve', member: mi, from: t, to: EVO(t) }); }));
  if (evos.length) opts.push(pick(evos));
  // Técnicas nuevas: sobre todo de las que aprende el jugador; más peso a defensa y regate
  const evoTargets = new Set(Object.values(GAME.evo));
  for (let tries = 0; tries < 20 && opts.length < 3; tries++) {
    const mi = pick(members), m = run.roster[mi], pd = PLAYER(m.id);
    if (opts.some(o => o.member === mi && o.kind === 'tech')) continue;
    const own = [...new Set(pd.moves.map(x => x[0]).filter(id => TECH(id) && !m.techs.includes(id)))];
    const weighted = own.flatMap(id => ['bloqueo', 'regate'].includes(TECH(id).type) ? [id, id] : [id]);
    let id = null, rare = false;
    if (weighted.length && rnd() > 0.25) id = pick(weighted);
    else {
      const pool = Object.values(GAME.techniques).filter(t => !m.techs.includes(t.id) && (t.elem === pd.elem || t.type === ROLE_TYPE[pd.role]) && !evoTargets.has(t.id));
      if (pool.length) { id = pick(pool).id; rare = true; }
    }
    if (id == null) continue;
    opts.push({ kind: 'tech', member: mi, tech: id, rare, replace: replaceFor(m, id) });
    if (opts.length >= 2 && rnd() < 0.5) break;
  }
  // Fichaje temporal (del equipo vencido) o habilidad
  const beaten = TEAM(rivalKey(run)), have = new Set(run.roster.map(m => m.id));
  const cands = beaten.players.map(m => m.id).filter(id => !have.has(id) && PLAYER(id).cs);
  if (opts.length < 3 && cands.length && run.roster.length < MAX_ROSTER && rnd() < 0.6) opts.push({ kind: 'recruit', id: pick(cands) });
  const names = Object.keys(PASSIVES);
  for (let tries = 0; tries < 10 && opts.length < 3; tries++) {
    const mi = pick(members), m = run.roster[mi], n = pick(names);
    if (m.passives.length >= 2 || m.passives.includes(n) || opts.some(o => o.kind === 'passive' && o.member === mi && o.name === n)) continue;
    opts.push({ kind: 'passive', member: mi, name: n });
  }
  while (opts.length < 3) opts.push({ kind: 'coins', amount: 30 });
  return opts.slice(0, 3);
}
// Con los huecos llenos, la técnica nueva sustituye a la más floja de su tipo (o a la más floja);
// a un portero no se le quita su única técnica de parada
export function replaceFor(m, newId) {
  if (m.techs.length < TECH_SLOTS) return null;
  const nt = TECH(newId), keeper = PLAYER(m.id).role === 'POR';
  const cands = m.techs.filter(t => !(keeper && TECH(t).type === 'parada' && nt.type !== 'parada' && m.techs.filter(x => TECH(x).type === 'parada').length === 1));
  const same = cands.filter(t => TECH(t).type === nt.type);
  const pool = (same.length ? same : cands).slice();
  return pool.sort((a, b) => TECH(a).power - TECH(b).power)[0] ?? m.techs[m.techs.length - 1];
}
export function takeReward(run, opt) {
  if (opt.kind === 'tech') {
    const t = run.roster[opt.member].techs;
    if (opt.replace != null && t.includes(opt.replace)) t[t.indexOf(opt.replace)] = opt.tech;
    else if (t.length < TECH_SLOTS) t.push(opt.tech); else t[t.length - 1] = opt.tech;
  }
  if (opt.kind === 'evolve') { const t = run.roster[opt.member].techs; t[t.indexOf(opt.from)] = opt.to; }
  if (opt.kind === 'recruit') run.roster.push(member(opt.id, true));
  if (opt.kind === 'passive') run.roster[opt.member].passives.push(opt.name);
  if (opt.kind === 'coins') { profile().coins += opt.amount; saveProfile(); run.coinsEarned += opt.amount; }
  run.rewards = null; run.index++; run.state = 'map';
}

