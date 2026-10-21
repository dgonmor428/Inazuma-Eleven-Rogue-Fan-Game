// Plantilla: tu colección de jugadores (ficha arriba), entrenamiento, Rayos Raimon y técnicas equipadas.
import { top, bot, W, H } from '../core/console.js';
import { go, toast } from '../core/scenes.js';
import { PLAYER, TECH, ROLE_SHORT, STAT_KEYS, STAT_LABEL, TYPE_LABEL, collRef } from '../data/catalog.js';
import { readyUi } from '../gfx/assets.js';
import { rect } from '../gfx/pixel.js';
import { play, sfx } from '../audio/sound.js';
import { profile, owned, ownedIds, statOf, statCap, collStat, upgradeCost, canUpgrade, upgrade, useRayo, equipOf, learnable, setEquip, MAX_STARS, RARITY_ORDER } from '../game/profile.js';
import { TECH_SLOTS } from '../match/teams.js';
import { EVO } from '../data/catalog.js';
import { page, nav, esc } from '../ui/menu.js';
import { playerCard } from '../ui/cards.js';
import { wallet, stars, rarBar } from '../ui/widgets.js';
import { openMyTeam } from './lineup.js';
import { MainMenu } from './mainmenu.js';

const FILTERS = ['', 'POR', 'DEF', 'MED', 'DEL'];
const FILTER_LABEL = { '': 'Todos', POR: 'Porteros', DEF: 'Defensas', MED: 'Centrocampistas', DEL: 'Delanteros' };
let filter = '', ctl = null, focusId = null, lastFocus = null;

const cardOf = (g, id, title) => {
  const o = owned(id);
  playerCard(g, id, collRef(PLAYER(id)), { techs: equipOf(id), stat: collStat(id), cap: k => statCap(id, o, k), stars: o.stars, rarity: PLAYER(id).rarity, title });
};
function sorted() {
  return ownedIds().filter(id => !filter || PLAYER(id).role === filter)
    .sort((a, b) => RARITY_ORDER[PLAYER(a).rarity] - RARITY_ORDER[PLAYER(b).rarity] || owned(b).stars - owned(a).stars || PLAYER(a).full.localeCompare(PLAYER(b).full));
}

export const Squad = {
  enter(p = {}) {
    const ids = sorted();
    const el = page(bot.ui, {
      title: 'PLANTILLA', right: ownedIds().length + ' jugadores', scroll: true,
      body: `<div class="list compact"><button class="btn" data-a="team">Mi equipo (alineación)<small>&gt;</small></button>
        <button class="btn" data-a="filter">Mostrar<small>&lt; ${FILTER_LABEL[filter]} &gt;</small></button>
        ${ids.map(id => { const pd = PLAYER(id); return `<button class="btn" data-id="${id}">${rarBar(pd.rarity)}<span class="sky" style="width:18px">${ROLE_SHORT[pd.role]}</span>${esc(pd.full)}<small>${stars(owned(id).stars)}</small></button>`; }).join('')}
        <button class="btn center" data-a="back">Volver</button></div>`,
      foot: '<b>Enter</b> ficha y entrenamiento - <b>Izq./Der.</b> filtrar',
    });
    const btns = [...el.querySelectorAll('.btn')];
    ctl = nav(el, {
      initial: p.focusId ? Math.max(0, btns.findIndex(b => +b.dataset.id === p.focusId)) : 2,
      onFocus: b => { focusId = b.dataset.id ? +b.dataset.id : null; if (focusId) lastFocus = focusId; },
      onOk: b => {
        if (b.dataset.a === 'team') return openMyTeam(() => go(Squad));
        if (b.dataset.a === 'filter') return cycle(1);
        if (b.dataset.a === 'back') return go(MainMenu, { focus: 'squad' });
        go(Player, { id: +b.dataset.id });
      },
      onBack: () => go(MainMenu, { focus: 'squad' }),
    });
    play('title');
  },
  menu(a) {
    const b = ctl.selected();
    if ((a === 'left' || a === 'right') && b && b.dataset.a === 'filter') { cycle(a === 'left' ? -1 : 1); return; }
    ctl.handle(a);
  },
  draw() {
    const g = top.ctx, id = focusId || lastFocus;
    if (!id || !owned(id)) { const bg = readyUi('bg_team'); if (bg) g.drawImage(bg, 0, 0); else rect(g, 0, 0, W, H, '#29295a'); return; }
    cardOf(g, id, 'En tu plantilla');
  },
};
function cycle(d) {
  filter = FILTERS[(FILTERS.indexOf(filter) + d + FILTERS.length) % FILTERS.length];
  sfx('cursor'); Squad.enter(); ctl.focus(1);
}

/* ---------- Ficha: entrenar, Rayo y técnicas ---------- */
let pctl = null, pid = null, pFocus = 0;
export const Player = {
  enter(p) {
    pid = p.id;
    const P = profile(), o = owned(pid), pd = PLAYER(pid), eq = equipOf(pid);
    const statBtn = k => {
      const can = canUpgrade(pid, k), cost = upgradeCost(pid, k), v = statOf(pid, o, k);
      const why = !can ? `Tope alcanzado (${statCap(pid, o, k)}); sube con estrellas` : P.coins < cost ? `Necesitas ${cost} monedas` : '';
      return `<button class="btn" data-k="${k}"${why ? ` aria-disabled="true" data-why="${esc(why)}"` : ''}>Entrenar ${STAT_LABEL[k]} (${v})<small>${can ? '+3 - ' + cost : 'máx.'}</small></button>`;
    };
    const el = page(bot.ui, {
      title: esc(pd.short), right: wallet({ tickets: false, rayos: true }), scroll: true,
      body: `<div class="list compact">${STAT_KEYS.map(statBtn).join('')}
        <button class="btn" data-a="rayo"${P.rayos < 1 || o.stars >= MAX_STARS ? ` aria-disabled="true" data-why="${o.stars >= MAX_STARS ? 'Ya tiene 5 estrellas' : 'No tienes Rayos Raimon (1 cada 5 victorias)'}"` : ''}>Usar Rayo Raimon (+1 estrella)<small>${P.rayos}</small></button>
        ${Array.from({ length: TECH_SLOTS }, (_, s) => `<button class="btn" data-slot="${s}">Técnica ${s + 1}: ${eq[s] != null ? esc(TECH(eq[s]).name) : 'vacía'}<small>&gt;</small></button>`).join('')}
        <button class="btn center" data-a="back">Volver</button></div>`,
      foot: 'Cada mejora: +3. El tope sube 2 por estrella.',
    });
    pctl = nav(el, {
      initial: pFocus,
      onFocus: (_, i) => { pFocus = i; },
      onOk: b => {
        if (b.dataset.k) { if (upgrade(pid, b.dataset.k)) { sfx('coin'); Player.enter({ id: pid }); } return; }
        if (b.dataset.a === 'rayo') { if (useRayo(pid)) { sfx('reveal'); toast(pd.short + ' sube a ' + owned(pid).stars + ' estrellas'); Player.enter({ id: pid }); } return; }
        if (b.dataset.slot != null) return go(TechPick, { id: pid, slot: +b.dataset.slot });
        pFocus = 0; go(Squad, { focusId: pid });
      },
      onBack: () => { pFocus = 0; go(Squad, { focusId: pid }); },
    });
  },
  menu(a) { pctl.handle(a); },
  draw() { cardOf(top.ctx, pid, 'Entrenamiento'); },
};

let tctl = null, tp = null, tFocus = null;
export const TechPick = {
  enter(p) {
    tp = p;
    const L = learnable(p.id), eq = equipOf(p.id);
    const opt = (t, src) => { const T = TECH(t); return `<button class="btn" data-t="${t}">${esc(T.name)}<small>${eq.includes(t) ? 'equipada' : src === 'gacha' ? 'del gacha' : TYPE_LABEL[T.type] + ' ' + T.power}</small></button>`; };
    const el = page(bot.ui, {
      title: `TÉCNICA ${p.slot + 1} - ${esc(PLAYER(p.id).short)}`, scroll: true,
      body: `<div class="list compact">${L.gacha.map(t => opt(t, 'gacha')).join('')}${L.own.map(t => opt(t, 'own')).join('') || '<div class="dim">No aprende técnicas.</div>'}
        <button class="btn center" data-a="back">Volver</button></div>`,
      foot: 'Las suyas y las legendarias del gacha de su elemento',
    });
    tctl = nav(el, {
      onFocus: b => { tFocus = b.dataset.t ? +b.dataset.t : null; },
      onOk: b => {
        if (b.dataset.t) { setEquip(p.id, p.slot, +b.dataset.t); sfx('ok'); }
        go(Player, { id: p.id });
      },
      onBack: () => go(Player, { id: p.id }),
    });
  },
  menu(a) { tctl.handle(a); },
  draw() {
    const id = tp.id, o = owned(id);
    const techs = equipOf(id).slice();
    if (tFocus != null) techs[tp.slot] = tFocus;
    playerCard(top.ctx, id, collRef(PLAYER(id)), { techs, stat: collStat(id), cap: k => statCap(id, o, k), stars: o.stars, rarity: PLAYER(id).rarity,
      title: tFocus != null && EVO(tFocus) != null && TECH(EVO(tFocus)) ? 'Evoluciona a ' + TECH(EVO(tFocus)).name : 'Vista previa' });
  },
};
