// Reglas de las batallas (sin estado ni interfaz): afinidades, coste en PT, opciones, valor de batalla,
// probabilidad de ganar y elección de la máquina. Ver docs/2026-11-11-control-tactil-y-batallas.md.

// Afinidades del manual: Aire (viento) supera a Montaña, Montaña a Fuego, Fuego a Bosque y Bosque a Viento
export const BEATS = { viento: 'montaña', 'montaña': 'fuego', fuego: 'bosque', bosque: 'viento' };
export const affinity = (a, b) => BEATS[a] === b ? 1 : BEATS[b] === a ? -1 : 0;
export const AFFINITY_BONUS = 0.1;   // ±10 % del valor de batalla

// Coste en PT: el de los datos si existe; si no, ajuste lineal sobre las 103 técnicas que lo traen
export const baseCost = t => t.tp ?? Math.round(17 + 0.43 * t.power);
export const techCost = (p, t) => Math.max(1, Math.round(baseCost(t) * ((p.bonus && p.bonus.tpMul) || 1)));
export const canPay = (p, t) => p.tp >= techCost(p, t);

// Lo que aporta una técnica: crece con su potencia, sin aplastar a las estadísticas
export const techEff = (t, bonus) => 2 + t.power * 0.25 + (bonus || 0) * 0.4;

// Papel → tipo de técnica y textos
export const ROLE_TECH = { regate: 'regate', entrada: 'bloqueo', tiro: 'tiro', parada: 'parada' };
const NORMAL = {
  regate: [['safe', 'Regate seguro'], ['risky', 'Regate arriesgado']],
  entrada: [['safe', 'Entrada segura'], ['risky', 'Entrada arriesgada']],
  tiro: [['normal', 'Tiro normal']],
  parada: [['normal', 'Despeje']],
};
export const RISKY_BONUS = 8;

// Opciones de un jugador para un papel: las normales y sus supertécnicas de ese tipo (apagadas si no hay PT)
export function options(p, role) {
  const out = NORMAL[role].map(([id, label]) => ({ id, label, tech: null, cost: 0, enabled: true, bonus: id === 'risky' ? RISKY_BONUS : 0 }));
  for (const t of p.techs) {
    if (t.type !== ROLE_TECH[role]) continue;
    out.push({ id: 't' + t.id, label: t.name, tech: t, cost: techCost(p, t), enabled: canPay(p, t),
      bonus: Math.round(techEff(t, p.bonus && p.bonus[t.type]) * 1.2 + 6) });
  }
  return out;
}

// Valor base de batalla (antes de la opción elegida), con la afinidad frente al rival
export function baseValue(p, role, opp) {
  const raw = role === 'regate' ? p.control * 0.6 + p.body * 0.4 : role === 'entrada' ? p.defense : role === 'tiro' ? p.kick : p.gk;
  return Math.round(raw * (1 + AFFINITY_BONUS * (opp ? affinity(p.elem, opp.elem) : 0)));
}
// Probabilidad de que gane el atacante (regate contra entrada): nunca segura
export const duelChance = (vAtt, vDef) => Math.max(0.1, Math.min(0.9, 0.5 + (vAtt - vDef) / 60));

// Elección de la máquina: técnica si puede pagarla y «le apetece» (según dificultad); si no, segura o arriesgada
export function aiChoice(p, role, rnd, techUse = 1) {
  const opts = options(p, role).filter(o => o.enabled);
  const techs = opts.filter(o => o.tech).sort((a, b) => b.tech.power - a.tech.power);
  if (techs.length && rnd() < 0.45 * techUse) return techs[0];
  const normal = opts.filter(o => !o.tech);
  return normal.length > 1 && rnd() < 0.5 ? normal[1] : normal[0];
}
// Opción al azar entre las disponibles (tiempo agotado)
export const randomChoice = (opts, rnd) => { const e = opts.filter(o => o.enabled); return e[Math.floor(rnd() * e.length)]; };
