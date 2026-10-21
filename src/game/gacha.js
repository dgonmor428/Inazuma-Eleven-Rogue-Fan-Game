// Gacha por grupos (Héroes, Rivales, Villanos), con épica o mejor asegurada cada 10 tiradas.
// Sistema del HTML de referencia; los grupos y rarezas son los campos «banner» y «rarity» de sus datos.
import { GAME, TECH, isAuthentic } from '../data/catalog.js';
import { profile, saveProfile, owned, MAX_STARS, RARITY } from './profile.js';

export const BANNERS = [
  { id: 1, name: 'Héroes', crest: 1, desc: 'Raimon en todas sus versiones, Inazuma Japón y sus amigos' },
  { id: 2, name: 'Rivales', crest: 2, desc: 'Los equipos del Fútbol Frontier, la gira por Japón y el mundo' },
  { id: 3, name: 'Villanos', crest: 41, desc: 'Zeus, la Academia Alius, los Emperadores Oscuros, el Ogro…' },
];
export const PULL_COST = 1;   // tickets por tirada

// Jugadores que pueden salir: con sprite de la colección y de su grupo
const pools = {};
export function pool(banner) {
  if (!pools[banner]) {
    const P = pools[banner] = {};
    for (const t in RARITY) P[t] = GAME.players.filter(p => p.rarity === t && p.gacha !== false && p.cs && isAuthentic(p) && p.banner === banner);
  }
  return pools[banner];
}
export const bannerSize = banner => Object.values(pool(banner)).reduce((a, l) => a + l.length, 0);
// Legendarios de un grupo (una versión por nombre) para enseñarlos en el cartel
export function bannerLegends(banner) {
  const seen = new Set();
  return pool(banner).legendaria.filter(p => { const k = p.full.replace(/ \((IE2|IE3)\)$/, ''); return !seen.has(k) && seen.add(k); });
}
// Técnicas legendarias: potencia 100 o más, una por nombre
let legTechs = null;
export function legendaryTechs() {
  if (legTechs) return legTechs;
  const seen = new Set();
  legTechs = Object.values(GAME.techniques).filter(t => t.power >= 100 && t.name && /^[A-Za-zÁÉÍÓÚÑáéíóúñ]/.test(t.name))
    .sort((a, b) => b.power - a.power).filter(t => !seen.has(t.name) && seen.add(t.name)).map(t => t.id);
  return legTechs;
}

function rollTier(rnd, forceHigh) {
  const R = RARITY;
  if (forceHigh) return rnd() < R.legendaria.rate / (R.legendaria.rate + R.epica.rate) ? 'legendaria' : 'epica';
  let r = rnd() * 100;
  for (const t of ['legendaria', 'epica', 'rara', 'comun']) { if (r < R[t].rate) return t; r -= R[t].rate; }
  return 'comun';
}

// n tiradas del grupo indicado. Devuelve [{ id | tech, tier, isNew, star, coins, shown }]
// shown: rareza con la que se ve la cápsula (a veces una legendaria llega como épica y sube al abrirla)
export function pull(n, banner, rnd = Math.random) {
  const P = profile(), pools = pool(banner), res = [];
  for (let i = 0; i < n; i++) {
    const tier = rollTier(rnd, P.pity >= 9);
    if (tier === 'epica' || tier === 'legendaria') P.pity = 0; else P.pity++;
    // En el tramo legendario, la mitad de las veces sale una técnica legendaria
    if (tier === 'legendaria' && (rnd() < 0.5 || !pools.legendaria.length)) { const L = legendaryTechs(); res.push({ tech: L[Math.floor(rnd() * L.length)], tier }); continue; }
    const list = pools[tier].length ? pools[tier] : pools.epica;
    res.push({ id: list[Math.floor(rnd() * list.length)].id, tier });
  }
  for (const r of res) {
    r.shown = r.tier === 'legendaria' && rnd() < 0.5 ? 'epica' : r.tier;
    if (r.tech != null) {
      if (!P.techs[r.tech]) { P.techs[r.tech] = 1; r.isNew = true; } else { P.coins += 150; r.coins = 150; }
      continue;
    }
    const o = owned(r.id);
    if (!o) { P.coll[r.id] = { stars: 1, up: {} }; r.isNew = true; }
    else if (o.stars < MAX_STARS) { o.stars++; r.star = o.stars; }
    else { const c = RARITY[r.tier].dupCoins; P.coins += c; r.coins = c; }
  }
  P.pulls += n;
  saveProfile();
  return res;
}

// Paga y tira (false si no hay tickets suficientes)
export function buyPull(n, banner, rnd) {
  const P = profile();
  if (P.tickets < n * PULL_COST) return null;
  P.tickets -= n * PULL_COST;
  return pull(n, banner, rnd);
}
export const techOf = r => r.tech != null ? TECH(r.tech) : null;
