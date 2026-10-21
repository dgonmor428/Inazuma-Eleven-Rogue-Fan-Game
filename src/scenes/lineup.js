// Editor de alineación (genérico): formación, 5 puestos y banquillo, con la ficha del jugador arriba.
// Lo usan «Mi equipo» (colección) y la plantilla de cada recorrido del modo roguelike.
// params: { title, formation, lineup:[ids], pool:[ids], statFor(id) → (k) → valor, techsFor(id) → [ids],
//           starsFor(id) → n | null, tagFor(id) → texto | null, onSave(formation, lineup), back() }
import { top, bot } from '../core/console.js';
import { go, toast } from '../core/scenes.js';
import { PLAYER, ROLE_SHORT, collRef } from '../data/catalog.js';
import { readyUi } from '../gfx/assets.js';
import { sfx } from '../audio/sound.js';
import { FORMATIONS } from '../match/teams.js';
import { rate, bestFor, RARITY_ORDER, myTeam, setTeam, ownedIds, collStat, equipOf, owned } from '../game/profile.js';
import { page, nav, esc } from '../ui/menu.js';
import { playerCard } from '../ui/cards.js';
import { rarBar } from '../ui/widgets.js';

let L = null, ctl = null;

export const Lineup = {
  enter(p) {
    L = { p, formation: p.formation, lineup: p.lineup.slice(), slot: null, focusId: p.lineup[0] };
    render();
  },
  menu(a) {
    const b = ctl.selected();
    if ((a === 'left' || a === 'right') && b && b.dataset.a === 'form') { cycleForm(a === 'left' ? -1 : 1); return; }
    ctl.handle(a);
  },
  draw() {
    const g = top.ctx, id = L.focusId;
    if (!id) { const bg = readyUi('bg_team'); if (bg) g.drawImage(bg, 0, 0); return; }
    const slot = L.lineup.indexOf(id), role = slot >= 0 ? FORMATIONS[L.formation].roles[slot] : PLAYER(id).role;
    playerCard(g, id, collRef(PLAYER(id)), {
      role, techs: L.p.techsFor(id), stat: L.p.statFor(id), stars: L.p.starsFor ? L.p.starsFor(id) : null, rarity: PLAYER(id).rarity,
      title: slot >= 0 ? `Titular - ${ROLE_SHORT[role]} - nota ${rate(id, role, L.p.statFor(id))}` : 'Suplente', note: L.p.tagFor ? L.p.tagFor(id) : null,
    });
  },
};

function render() {
  const F = FORMATIONS[L.formation], roles = F.roles, statFor = L.p.statFor;
  const slotRole = L.slot != null ? roles[L.slot] : null;
  const bench = L.p.pool.filter(id => !L.lineup.includes(id)).sort((a, b) => slotRole
    ? (rate(b, slotRole, statFor(b)) - rate(a, slotRole, statFor(a)))
    : (RARITY_ORDER[PLAYER(a).rarity] - RARITY_ORDER[PLAYER(b).rarity] || PLAYER(a).full.localeCompare(PLAYER(b).full)));
  const row = (id, i) => {
    const pd = PLAYER(id), r = roles[i], warn = r === 'POR' && pd.role !== 'POR';
    return `<button class="btn${L.slot === i ? ' sel' : ''}" data-s="${i}" data-id="${id}">${rarBar(pd.rarity)}<span class="sky" style="width:18px">${ROLE_SHORT[r]}</span>${esc(pd.full)}<small>${warn ? 'no es portero' : rate(id, r, statFor(id))}</small></button>`;
  };
  const el = page(bot.ui, {
    title: esc(L.p.title || 'ALINEACIÓN'), scroll: true,
    body: `<div class="list compact"><button class="btn" data-a="form">Formación<small>&lt; ${L.formation} ${esc(F.name)} &gt;</small></button>
      <button class="btn" data-a="auto">Mejor equipo automático<small>&gt;</small></button>
      ${L.lineup.map(row).join('')}
      <div class="gold">${L.slot != null ? `Elige quién juega de ${ROLE_SHORT[slotRole]} (puesto ${L.slot + 1})` : 'Suplentes: elige un puesto y luego un jugador'}</div>
      ${bench.map(id => { const pd = PLAYER(id); return `<button class="btn" data-b="${id}" data-id="${id}">${rarBar(pd.rarity)}${esc(pd.full)}<small>${slotRole ? rate(id, slotRole, statFor(id)) : ROLE_SHORT[pd.role]}</small></button>`; }).join('') || '<div class="dim">No hay más jugadores.</div>'}
      <button class="btn big" data-a="ok">Guardar y volver</button></div>`,
    foot: '<b>Enter</b> elegir/cambiar - <b>Esc</b> volver sin guardar',
  });
  const btns = [...el.querySelectorAll('.btn')];
  const want = L.slot != null ? btns.findIndex(b => b.dataset.s === String(L.slot)) : btns.findIndex(b => +b.dataset.id === L.focusId);
  ctl = nav(el, {
    initial: Math.max(0, want),
    onFocus: b => { if (b.dataset.id) L.focusId = +b.dataset.id; },
    onOk: b => {
      if (b.dataset.a === 'form') return cycleForm(1);
      if (b.dataset.a === 'auto') { L.lineup = bestFor(FORMATIONS[L.formation].roles, L.p.pool, statFor); L.slot = null; sfx('reveal'); return render(); }
      if (b.dataset.a === 'ok') {
        if (FORMATIONS[L.formation].roles.some((r, i) => r === 'POR' && PLAYER(L.lineup[i]).role !== 'POR')) { sfx('buzz'); toast('En la portería solo puede jugar un portero'); return; }
        L.p.onSave(L.formation, L.lineup); toast('Alineación guardada'); return L.p.back();
      }
      if (b.dataset.s != null) {
        const i = +b.dataset.s;
        if (L.slot == null) L.slot = i;
        else if (L.slot === i) L.slot = null;
        else { const t = L.lineup[i]; L.lineup[i] = L.lineup[L.slot]; L.lineup[L.slot] = t; L.slot = null; }
        return render();
      }
      if (b.dataset.b != null) {
        if (L.slot == null) { toast('Primero elige un puesto de arriba'); return; }
        L.lineup[L.slot] = +b.dataset.b; L.focusId = +b.dataset.b; L.slot = null; return render();
      }
    },
    onBack: () => { if (L.slot != null) { L.slot = null; return render(); } L.p.back(); },
  });
}
// Al cambiar de formación se recolocan los mismos cinco en sus mejores puestos
function cycleForm(d) {
  const ks = Object.keys(FORMATIONS), i = ks.indexOf(L.formation);
  L.formation = ks[(i + d + ks.length) % ks.length];
  L.lineup = bestFor(FORMATIONS[L.formation].roles, L.lineup, L.p.statFor);
  sfx('cursor'); render(); ctl.focus(0);
}

// «Mi equipo»: la alineación que se usa en el amistoso y al empezar un recorrido
export function openMyTeam(back) {
  const t = myTeam();
  go(Lineup, { title: 'MI EQUIPO', formation: t.formation, lineup: t.lineup, pool: ownedIds(), statFor: collStat, techsFor: equipOf,
    starsFor: id => owned(id).stars, onSave: setTeam, back });
}
