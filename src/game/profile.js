// Perfil permanente del jugador: colección (estrellas y entrenamiento), monedas, tickets, Rayos Raimon,
// técnicas legendarias, equipo y progreso de las etapas. Sistemas adaptados del HTML de referencia.
// La colección empieza con la plantilla del Raimon del Inazuma Eleven 1.
import { load, save } from '../core/storage.js';
import { PLAYER, TECH } from '../data/catalog.js';
import { RAIMON, FORMATIONS, startingTechs, keeperTech, TECH_SLOTS } from '../match/teams.js';

export const MAX_STARS = 5;
export const RARITY = {
  comun: { label: 'Común', rate: 60, dupCoins: 10 },
  rara: { label: 'Rara', rate: 28, dupCoins: 25 },
  epica: { label: 'Épica', rate: 10, dupCoins: 60 },
  legendaria: { label: 'Legendaria', rate: 2, dupCoins: 150 },
};
export const RARITY_ORDER = { legendaria: 0, epica: 1, rara: 2, comun: 3 };
export const STAGE_KEYS = ['s1', 's2', 's3', 's4'];

const fresh = () => ({
  version: 1, coll: {}, coins: 60, tickets: 10, rayos: 0, pity: 0, pulls: 0, wins: 0, techs: {}, banner: 1,
  story: { s1: { best: 0, done: false }, s2: { best: 0, done: false }, s3: { best: 0, done: false }, s4: { best: 0, done: false } },
  team: null,
});

let P = null;
export function profile() {
  if (P) return P;
  P = Object.assign(fresh(), load('perfil', {}));
  for (const k of STAGE_KEYS) P.story[k] = Object.assign({ best: 0, done: false }, P.story[k]);
  // Quita entradas que ya no existen en los datos
  for (const id of Object.keys(P.coll)) if (!PLAYER(+id)) delete P.coll[id];
  if (!Object.keys(P.coll).length) for (const id of RAIMON.squad) P.coll[id] = { stars: 1, up: {} };
  // Equipo: el guardado del amistoso (versión 0.2) si es válido; si no, el del Raimon
  if (!validTeam(P.team)) {
    const old = load('equipo', null);
    P.team = validTeam(old) ? { formation: old.formation, lineup: old.lineup.slice() } : { formation: RAIMON.formation, lineup: RAIMON.lineup.slice() };
    if (!validTeam(P.team)) P.team = { formation: '1-2-1-1', lineup: autoLineup('1-2-1-1') };
  }
  return P;
}
export const saveProfile = () => save('perfil', P);
export function resetProfileForTests() { P = null; }

function validTeam(t) {
  return !!t && FORMATIONS[t.formation] && Array.isArray(t.lineup) && t.lineup.length === 5 &&
    new Set(t.lineup).size === 5 && t.lineup.every(id => P.coll[id] && PLAYER(id)) &&
    FORMATIONS[t.formation].roles.every((r, i) => r !== 'POR' || PLAYER(t.lineup[i]).role === 'POR');
}

export const owned = id => profile().coll[id] || null;
export const ownedIds = () => Object.keys(profile().coll).map(Number);

/* ---------- Estadísticas de la colección ---------- */
// Los legendarios empiezan al máximo; el resto al 82 % y se entrenan. Cada estrella sube el tope y la base en 2.
const startMul = pd => pd.rarity === 'legendaria' ? 1 : 0.82;
export function statOf(id, o, k) {
  const pd = PLAYER(id), ie = pd.ie[k], stars = o ? o.stars : 1, up = o ? (o.up[k] || 0) : 0;
  return Math.min(ie + 2 * (stars - 1), Math.round(ie * startMul(pd)) + up * 3 + (stars - 1) * 2);
}
export const statCap = (id, o, k) => PLAYER(id).ie[k] + 2 * ((o ? o.stars : 1) - 1);
export const tempStat = id => k => Math.round(PLAYER(id).ie[k] * startMul(PLAYER(id)));   // fichajes temporales
export const collStat = id => k => statOf(id, owned(id), k);

export const upgradeCost = (id, k) => 15 + ((owned(id).up[k]) || 0) * 10;
export function canUpgrade(id, k) {
  const o = owned(id); if (!o) return false;
  return statOf(id, Object.assign({}, o, { up: Object.assign({}, o.up, { [k]: (o.up[k] || 0) + 1 }) }), k) > statOf(id, o, k);
}
export function upgrade(id, k) {
  const o = owned(id), c = upgradeCost(id, k);
  if (!o || P.coins < c || !canUpgrade(id, k)) return false;
  P.coins -= c; o.up[k] = (o.up[k] || 0) + 1; saveProfile(); return true;
}
export function useRayo(id) {
  const o = owned(id);
  if (!o || P.rayos < 1 || o.stars >= MAX_STARS) return false;
  P.rayos--; o.stars++; saveProfile(); return true;
}
// Cada 5 victorias, un Rayo Raimon
export function addWin() { profile(); P.wins++; const got = P.wins % 5 === 0; if (got) P.rayos++; saveProfile(); return got; }

// Añade un jugador (o una estrella si ya está; con 5 estrellas, monedas)
export function addPlayer(id, dupCoins = 100) {
  const o = owned(id);
  if (!o) { P.coll[id] = { stars: 1, up: {} }; return { isNew: true }; }
  if (o.stars < MAX_STARS) { o.stars++; return { star: o.stars }; }
  P.coins += dupCoins; return { coins: dupCoins };
}

/* ---------- Técnicas equipadas ---------- */
// Puede equipar las suyas y las legendarias del gacha de su elemento (o neutras)
export function learnable(id) {
  const pd = PLAYER(id), own = [...new Set(pd.moves.map(m => m[0]).filter(t => TECH(t)))];
  const gacha = Object.keys(profile().techs).map(Number).filter(t => TECH(t) && !own.includes(t) && (TECH(t).elem === pd.elem || TECH(t).elem === 'neutro'));
  return { own, gacha };
}
export function equipOf(id) {
  const o = owned(id), L = learnable(id), ok = new Set([...L.own, ...L.gacha]);
  const eq = o && Array.isArray(o.equip) ? o.equip.filter(t => ok.has(t)).slice(0, TECH_SLOTS) : null;
  let techs = eq && eq.length ? eq : startingTechs(PLAYER(id));
  if (PLAYER(id).role === 'POR' && !techs.some(t => TECH(t).type === 'parada')) { const k = keeperTech(PLAYER(id), techs); if (k != null) techs = [k, ...techs].slice(0, TECH_SLOTS); }
  return techs;
}
export function setEquip(id, slot, techId) {
  const o = owned(id); if (!o) return;
  const eq = equipOf(id).slice();
  const k = eq.indexOf(techId); if (k >= 0) eq[k] = eq[slot];
  eq[slot] = techId;
  o.equip = eq.filter(t => t != null).slice(0, TECH_SLOTS); saveProfile();
}

/* ---------- Equipo ---------- */
// Nota de un jugador para un puesto (lo que más importa en ese puesto); fuera de su puesto, −15 %
const ROLE_RATE = {
  POR: s => (s('defensa') + s('fisico')) / 2,
  DEF: s => (s('defensa') * 2 + s('fisico') + s('rapidez')) / 4,
  MED: s => (s('control') * 2 + s('tiro') + s('rapidez')) / 4,
  DEL: s => (s('tiro') * 2 + s('rapidez') + s('control')) / 4,
};
export const rate = (id, role, stat = collStat(id)) => Math.round(ROLE_RATE[role](stat) * (PLAYER(id).role === role ? 1 : 0.85));
// El mejor de cada puesto (la portería, solo para porteros)
export function bestFor(roles, pool, statFn = collStat) {
  const used = new Set(), out = roles.map(() => null);
  const order = roles.map((_, i) => i).sort((a, b) => (roles[a] === 'POR' ? -1 : 0) - (roles[b] === 'POR' ? -1 : 0));
  for (const i of order) {
    const free = pool.filter(id => !used.has(id)), gks = free.filter(id => PLAYER(id).role === 'POR');
    const c = (roles[i] === 'POR' && gks.length ? gks : free).sort((a, b) => rate(b, roles[i], statFn(b)) - rate(a, roles[i], statFn(a)))[0];
    if (c != null) { out[i] = c; used.add(c); }
  }
  return out;
}
export const autoLineup = formation => bestFor(FORMATIONS[formation].roles, ownedIds());
export const myTeam = () => profile().team;
export function setTeam(formation, lineup) { P.team = { formation, lineup: lineup.slice() }; saveProfile(); }
