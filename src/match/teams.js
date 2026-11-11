// Equipos para el partido: formaciones de 5, técnicas iniciales y jugadores de partido.
// Basado en el HTML original (formaciones, técnica «de historia», técnica de portero).
import { PLAYER, TECH, TEAM, GAME, collRef } from '../data/catalog.js';

export const FORMATIONS = {
  '1-2-1-1': { name: 'Defensiva', roles: ['POR', 'DEF', 'DEF', 'MED', 'DEL'] },
  '1-1-2-1': { name: 'Equilibrada', roles: ['POR', 'DEF', 'MED', 'MED', 'DEL'] },
  '1-1-1-2': { name: 'Ofensiva', roles: ['POR', 'DEF', 'MED', 'DEL', 'DEL'] },
  '1-2-0-2': { name: 'Directa', roles: ['POR', 'DEF', 'DEF', 'DEL', 'DEL'] },
  '1-0-2-2': { name: 'Ataque total', roles: ['POR', 'MED', 'MED', 'DEL', 'DEL'] },
  '1-2-2-0': { name: 'Muralla', roles: ['POR', 'DEF', 'DEF', 'MED', 'MED'] },
  '1-3-0-1': { name: 'Cerrojo', roles: ['POR', 'DEF', 'DEF', 'DEF', 'DEL'] },
};
const SPREAD = { 1: [0], 2: [-7, 7], 3: [-10, 0, 10] };
const DEPTH = { POR: 1.2, DEF: 11, MED: 21, DEL: 31 };
const KODEPTH = { POR: 1.2, DEF: 9, MED: 16, DEL: 22 };
// Posición base (x, distancia a tu portería) de cada puesto según cuántos hay de cada uno
export function layout(roles) {
  const cnt = {}, idx = {};
  roles.forEach(r => { cnt[r] = (cnt[r] || 0) + 1; });
  return roles.map(r => {
    const i = idx[r] = (idx[r] || 0); idx[r]++;
    const x = r === 'POR' ? 0 : (SPREAD[cnt[r]] || [0])[i] + (cnt[r] === 1 ? (r === 'MED' ? 3 : r === 'DEL' ? -2 : 0) : 0);
    return { role: r, home: [x, DEPTH[r]], ko: [x * 0.8, KODEPTH[r]] };
  });
}
export const ROLE_TYPE = { POR: 'parada', DEF: 'bloqueo', MED: 'regate', DEL: 'tiro' };
export const TECH_SLOTS = 2;

// Técnica de «historia» (nivel 100) o la primera que aprende de su tipo natural
export function signatureTech(pd) {
  const ms = pd.moves.filter(([id]) => TECH(id));
  const story = ms.filter(([, l]) => l === 100);
  const pref = (story.length ? story : ms.slice().sort((a, b) => a[1] - b[1]));
  const natural = pref.find(([id]) => TECH(id).type === ROLE_TYPE[pd.role]);
  return (natural || pref[0] || [null])[0];
}
// Un portero sin técnica de parada recibe la más floja de su elemento (como en el original)
export function keeperTech(pd, have) {
  if (pd.role !== 'POR' || have.some(id => TECH(id).type === 'parada')) return null;
  const own = pd.moves.find(([id]) => TECH(id) && TECH(id).type === 'parada');
  if (own) return own[0];
  const evos = new Set(Object.values(GAME.evo));
  const pool = Object.values(GAME.techniques).filter(t => t.type === 'parada' && !evos.has(t.id))
    .sort((a, b) => (a.elem === pd.elem ? 0 : 1) - (b.elem === pd.elem ? 0 : 1) || a.power - b.power);
  return pool.length ? pool[0].id : null;
}
// Técnicas con las que juega: la suya + una de defensa o regate si la tiene (máx. 2)
export function startingTechs(pd, role = pd.role) {
  const sig = signatureTech(pd), out = sig != null ? [sig] : [];
  const want = role === 'DEF' ? ['bloqueo', 'regate'] : role === 'POR' ? ['bloqueo'] : ['regate', 'bloqueo'];
  for (const type of want) {
    const m = pd.moves.find(([id]) => TECH(id) && TECH(id).type === type && !out.includes(id));
    if (m) { out.push(m[0]); break; }
  }
  const gkt = role === 'POR' ? keeperTech(Object.assign({}, pd, { role: 'POR' }), out) : null;
  if (gkt != null) out.unshift(gkt);
  return [...new Set(out)].slice(0, TECH_SLOTS);
}

// Habilidades del modo roguelike: nombres del HTML de referencia, efectos provisionales suyos
export const PASSIVES = {
  'Tiro+': { desc: '+6 de tiro', apply: m => { m.kick += 6; } },
  'Rapidez+': { desc: '+6 % de velocidad', apply: m => { m.speed *= 1.06; } },
  'Defensa+': { desc: '+6 de defensa', apply: m => { m.defense += 6; } },
  'Portero+': { desc: '+6 de portero', apply: m => { m.gk += 6; } },
  'Ataque+': { desc: '+4 de tiro y control', apply: m => { m.kick += 4; m.control += 4; } },
  'Recobro': { desc: 'Recupera aguante un 60 % más rápido', apply: m => { m.bonus.recobro = 1.6; } },
  'Fuerza veloz': { desc: '+10 a las técnicas de regate', apply: m => { m.bonus.regate = 10; } },
  'Fuerza de tiro': { desc: '+10 a las técnicas de tiro', apply: m => { m.bonus.tiro = 10; } },
  'Fuerza defensiva': { desc: '+10 a las técnicas de bloqueo', apply: m => { m.bonus.bloqueo = 10; } },
  'Ultratécnica': { desc: 'Las técnicas cuestan un 20 % menos de PT', apply: m => { m.bonus.tpMul = 0.8; } },
};

// Jugador de partido: estadísticas del juego (0–100) → parámetros físicos del motor
export function buildMatchPlayer(id, role, stat, techs, row, pos, sprite, passives = []) {
  const pd = PLAYER(id);
  const m = {
    key: id, name: pd.short, full: pd.full, role, row, elem: pd.elem, home: pos.home, ko: pos.ko, sprite,
    face: sprite,
    speed: +(5.6 + (stat('rapidez') - 50) * 0.05).toFixed(2),
    kick: stat('tiro'), control: stat('control'), defense: stat('defensa'), body: stat('fisico'),
    gk: Math.round((stat('defensa') + stat('fisico')) / 2) + (role === 'POR' ? 0 : -25),
    stamDrain: +(1.3 - stat('aguante') / 200).toFixed(2), bonus: {},
    // PT máximos: valor propio (los datos no los traen), ver docs/2026-11-11-control-tactil-y-batallas.md
    tpMax: Math.round(80 + ['tiro', 'control', 'defensa', 'fisico', 'rapidez', 'aguante'].reduce((a, k) => a + stat(k), 0) / 6),
    techs: (techs || []).map(TECH).filter(Boolean).map(t => Object.assign({}, t)),
  };
  for (const n of passives) if (PASSIVES[n]) PASSIVES[n].apply(m);
  return m;
}

// Equipo propio a partir de miembros { id, techs, passives } y una función de estadísticas por jugador
export function membersSide(members, formation, statFor, name = 'Raimon') {
  const F = FORMATIONS[formation] || FORMATIONS['1-2-1-1'], pos = layout(F.roles);
  return {
    key: 'Raimon', name, crest: 1, formation,
    players: members.map((m, i) => buildMatchPlayer(m.id, F.roles[i], statFor(m), m.techs, i, pos[i], collRef(PLAYER(m.id)), m.passives || [])),
  };
}

// Rival del modo roguelike: fuerza según el avance y de 1 a 3 técnicas (las primeras que aprende, con la suya)
export function rivalSide(teamKey, factor, progress, rowBase = 5) {
  const t = TEAM(teamKey);
  const nTech = 1 + Math.floor(Math.min(1, progress) * 2.99);
  const order = { POR: 0, DEF: 1, MED: 2, DEL: 3 };
  const mem = t.players.slice().sort((a, b) => order[a.role] - order[b.role]);
  const pos = layout(mem.map(m => m.role));
  return {
    key: t.key, name: t.name, crest: t.crest, formation: null,
    players: mem.map((m, i) => {
      const pd = PLAYER(m.id);
      let techs = pd.moves.slice().sort((a, b) => a[1] - b[1]).map(x => x[0]).filter(id => TECH(id));
      techs = [...new Set(techs)].slice(0, nTech);
      const sig = signatureTech(pd); if (sig != null && !techs.includes(sig)) techs[0] = sig;
      const gkt = keeperTech(pd, techs); if (gkt != null) techs.unshift(gkt);
      const sprite = Object.assign({ file: m.file, row: m.row }, t.kit && m.role !== 'POR' ? { kit: t.kit } : {});
      return buildMatchPlayer(m.id, m.role, k => Math.round(pd.ie[k] * factor), techs, rowBase + i, pos[i], sprite);
    }),
  };
}

/* ---------- Plantillas ---------- */
// Raimon (Inazuma Eleven 1): jugadores del catálogo con sprite de la colección (equipación Raimon)
export const RAIMON = { key: 'Raimon', name: 'Raimon', crest: 1, squad: [1, 3, 2, 6, 10, 11, 9, 4, 5, 7, 8, 12, 29], lineup: [1, 3, 2, 6, 10], formation: '1-2-1-1' };


// Equipo de partido a partir de una plantilla Raimon (ids + formación)
export function raimonSide(lineup, formation, factor = 1) {
  const F = FORMATIONS[formation] || FORMATIONS['1-2-1-1'], pos = layout(F.roles);
  return {
    key: 'Raimon', name: 'Raimon', crest: 1, formation,
    players: lineup.map((id, i) => {
      const pd = PLAYER(id), ref = collRef(pd);
      return buildMatchPlayer(id, F.roles[i], k => Math.round(pd.ie[k] * factor), startingTechs(pd, F.roles[i]), i, pos[i], ref);
    }),
  };
}

// Equipo de los datos (los 5 del juego con su propio sprite)
export function dataSide(teamKey, factor = 1, rowBase = 0) {
  const t = TEAM(teamKey);
  const order = { POR: 0, DEF: 1, MED: 2, DEL: 3 };
  const mem = t.players.slice().sort((a, b) => order[a.role] - order[b.role]);
  const pos = layout(mem.map(m => m.role));
  return {
    key: t.key, name: t.name, crest: t.crest, formation: null,
    players: mem.map((m, i) => {
      const pd = PLAYER(m.id);
      const sprite = Object.assign({ file: m.file, row: m.row }, t.kit && m.role !== 'POR' ? { kit: t.kit } : {});
      return buildMatchPlayer(m.id, m.role, k => Math.round(pd.ie[k] * factor), startingTechs(pd, m.role), rowBase + i, pos[i], sprite);
    }),
  };
}
