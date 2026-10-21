// Partido amistoso: elegir equipos, alineación del Raimon, pantalla VS, partido y resultado.
import { top, bot, W, H } from '../core/console.js';
import { go, toast } from '../core/scenes.js';
import { settings, saveSettings } from '../core/settings.js';
import { load, save } from '../core/storage.js';
import { GAME, PLAYER, TEAM, collRef, ROLE_SHORT } from '../data/catalog.js';
import { readyUi, readyCrest, crestPath } from '../gfx/assets.js';
import { text, rect, fitText } from '../gfx/pixel.js';
import { play, sfx } from '../audio/sound.js';
import { FORMATIONS, RAIMON, raimonSide, dataSide, startingTechs } from '../match/teams.js';
import { page, nav, esc } from '../ui/menu.js';
import { playerCard, teamCard, panel, face } from '../ui/cards.js';
import { Match } from './match.js';
import { MainMenu } from './mainmenu.js';

/* ---------- Datos de equipos para los menús ---------- */
export const GROUPS = [
  ['story', 'Inazuma Eleven · Fútbol Frontier'], ['special', 'Equipos especiales'], ['chain', 'Equipos de desafío'],
  ['story2', 'Inazuma Eleven 2 · Academia Alius'], ['story3', 'Inazuma Eleven 3 · Fase asiática'],
  ['story4', 'Inazuma Eleven 3 · Torneo mundial'], ['dark', 'Inazuma Eleven 3 · Villanos'],
];
export function myTeam() {
  const t = load('equipo', { formation: RAIMON.formation, lineup: RAIMON.lineup.slice() });
  if (!FORMATIONS[t.formation] || !Array.isArray(t.lineup) || t.lineup.length !== 5 || t.lineup.some(id => !PLAYER(id))) return { formation: RAIMON.formation, lineup: RAIMON.lineup.slice() };
  return t;
}
const statAvg = ids => Math.round(ids.reduce((a, id) => a + Object.values(PLAYER(id).ie).reduce((x, y) => x + y, 0) / 6, 0) / ids.length);
export function teamInfo(key) {
  if (key === 'Raimon') {
    const t = myTeam();
    return { key, name: 'Raimon', crest: 1, ids: t.lineup, refs: t.lineup.map(id => collRef(PLAYER(id))), level: statAvg(t.lineup), group: 'Tu equipo' };
  }
  const T = TEAM(key);
  return { key, name: T.name, crest: T.crest, ids: T.players.map(m => m.id), refs: T.players.map(m => ({ file: m.file, row: m.row })), level: statAvg(T.players.map(m => m.id)), group: (GROUPS.find(g => g[0] === T.kind) || [0, ''])[1] };
}

const cfg = Object.assign({ a: 'Raimon', b: 'Occult', nivel: 'igualado' }, load('amistoso', {}));
const saveCfg = () => save('amistoso', cfg);

// Factores de fuerza: «Igualado» lleva a los dos equipos al nivel del más flojo
function factors(A, B) {
  if (cfg.nivel !== 'igualado') return { fA: 1, fB: 1 };
  const t = Math.min(A.level, B.level);
  return { fA: t / A.level, fB: t / B.level };
}
export function buildSides(aKey, bKey, fA, fB) {
  const t = myTeam();
  const A = aKey === 'Raimon' ? raimonSide(t.lineup, t.formation, fA) : dataSide(aKey, fA, 0);
  const B = dataSide(bKey, fB, 5);
  return { A, B };
}

/* ---------- Configuración del amistoso ---------- */
let ctl = null, focusId = 'go';
export const Friendly = {
  enter() {
    if (cfg.a !== 'Raimon' && !TEAM(cfg.a)) cfg.a = 'Raimon';
    if (!TEAM(cfg.b) || cfg.b === cfg.a) cfg.b = GAME.teams.find(t => t.key !== cfg.a).key;
    const A = teamInfo(cfg.a), B = teamInfo(cfg.b);
    const el = page(bot.ui, {
      title: 'PARTIDO AMISTOSO',
      body: `<div class="list">
        <button class="btn" data-a="a"><img src="${crestPath(A.crest)}" alt="">Tu equipo<small>${esc(A.name)} ▸</small></button>
        ${cfg.a === 'Raimon' ? '<button class="btn" data-a="lineup">Alineación<small>' + esc(myTeam().formation) + ' ▸</small></button>' : ''}
        <button class="btn" data-a="b"><img src="${crestPath(B.crest)}" alt="">Rival<small>${esc(B.name)} ▸</small></button>
        <button class="btn" data-a="nivel">Nivel<small>◀ ${cfg.nivel === 'igualado' ? 'Igualado' : 'Real (datos)'} ▶</small></button>
        <button class="btn" data-a="min">Duración<small>◀ ${settings.minutes} min ▶</small></button>
        <button class="btn big" data-a="go">¡Al campo!</button></div>`,
      foot: '<b>Enter</b> aceptar · <b>←→</b> cambiar · <b>Esc</b> volver',
    });
    const ids = [...el.querySelectorAll('.btn')].map(b => b.dataset.a);
    ctl = nav(el, {
      initial: Math.max(0, ids.indexOf(focusId)),
      onFocus: b => { focusId = b.dataset.a; },
      onOk: b => act(b.dataset.a, 1),
      onBack: () => go(MainMenu, { focus: 'friendly' }),
    });
    play('title');
  },
  menu(a) {
    const b = ctl.selected();
    if ((a === 'left' || a === 'right') && b && (b.dataset.a === 'nivel' || b.dataset.a === 'min')) { act(b.dataset.a, a === 'left' ? -1 : 1); sfx('cursor'); return; }
    ctl.handle(a);
  },
  draw() {
    const g = top.ctx, bg = readyUi('bg_vs');
    if (bg) g.drawImage(bg, 0, 0); else rect(g, 0, 0, W, H, '#183a28');
    const A = teamInfo(cfg.a), B = teamInfo(cfg.b), f = factors(A, B);
    teamCard(g, A, { y0: 4, label: 'Tu equipo', level: Math.round(A.level * f.fA) });
    teamCard(g, B, { y0: 100, label: 'Rival', level: Math.round(B.level * f.fB) });
    text(g, 'VS', W / 2, 98, { align: 'center', color: '#ffe81a' });
  },
};
function act(a, d) {
  if (a === 'a') return go(TeamPicker, { title: 'TU EQUIPO', raimon: true, current: cfg.a, exclude: null, onPick: k => { cfg.a = k; if (cfg.b === k) cfg.b = GAME.teams.find(t => t.key !== k).key; saveCfg(); go(Friendly); }, back: () => go(Friendly) });
  if (a === 'b') return go(TeamPicker, { title: 'ELIGE RIVAL', raimon: false, current: cfg.b, exclude: cfg.a, onPick: k => { cfg.b = k; saveCfg(); go(Friendly); }, back: () => go(Friendly) });
  if (a === 'lineup') return go(Lineup, { back: () => go(Friendly) });
  if (a === 'nivel') { cfg.nivel = cfg.nivel === 'igualado' ? 'real' : 'igualado'; saveCfg(); return refresh(); }
  if (a === 'min') { const v = [2, 4, 6, 8, 10], i = v.indexOf(settings.minutes); settings.minutes = v[(Math.max(0, i) + d + v.length) % v.length]; saveSettings(); return refresh(); }
  if (a === 'go') return startFriendly();
}
function refresh() { go(Friendly); }

export function startFriendly() {
  const A = teamInfo(cfg.a), B = teamInfo(cfg.b), f = factors(A, B);
  const teams = buildSides(cfg.a, cfg.b, f.fA, f.fB);
  go(PreMatch, {
    teams, names: { A: A.name, B: B.name }, crests: { A: A.crest, B: B.crest }, rival: B.key,
    sub: cfg.nivel === 'igualado' ? 'Amistoso · nivel igualado' : 'Amistoso',
    onEnd: s => go(Result, { s, names: { A: A.name, B: B.name }, crests: { A: A.crest, B: B.crest }, again: startFriendly, change: () => go(Friendly), menu: () => go(MainMenu, { focus: 'friendly' }) }),
  });
}

/* ---------- Selector de equipos ---------- */
let pickCtl = null, pickFocus = null;
export const TeamPicker = {
  enter(p) {
    this.p = p;
    const groups = (p.raimon ? [['raimon', 'Tu club']] : []).concat(GROUPS);
    const body = groups.map(([kind, label]) => {
      const list = kind === 'raimon' ? [{ key: 'Raimon', name: 'Raimon', crest: 1 }] : GAME.teams.filter(t => t.kind === kind);
      return `<div class="gold">${esc(label)}</div>` + list.map(t => `<button class="btn" data-k="${esc(t.key)}"${t.key === p.exclude ? ' aria-disabled="true" data-why="Ya es el otro equipo"' : ''}><img src="${crestPath(t.crest)}" alt="">${esc(t.name)}${t.key === p.current ? '<small>●</small>' : ''}</button>`).join('');
    }).join('');
    const el = page(bot.ui, { title: p.title, scroll: true, body: `<div class="list">${body}</div>`, foot: '<b>↑↓</b> elegir · <b>Enter</b> aceptar · <b>Esc</b> volver' });
    const keys = [...el.querySelectorAll('.btn')].map(b => b.dataset.k);
    pickFocus = p.current;
    pickCtl = nav(el, {
      initial: Math.max(0, keys.indexOf(p.current)),
      onFocus: b => { pickFocus = b.dataset.k; },
      onOk: b => p.onPick(b.dataset.k),
      onBack: () => p.back(),
    });
  },
  menu(a) { pickCtl.handle(a); },
  draw() {
    const g = top.ctx, bg = readyUi('bg_team');
    if (bg) g.drawImage(bg, 0, 0); else rect(g, 0, 0, W, H, '#29295a');
    if (!pickFocus) return;
    const T = teamInfo(pickFocus);
    teamCard(g, T, { y0: 6, label: T.group, level: T.level });
    // Lista de sus jugadores con puesto
    panel(g, 4, 96, W - 8, 92);
    T.ids.forEach((id, i) => {
      const pd = PLAYER(id), y = 110 + i * 16;
      text(g, ROLE_SHORT[pd.role], 12, y, { color: '#bdf6ff', outline: null });
      text(g, fitText(g, pd.full, 150), 36, y, { color: '#ffffff', outline: null });
      const tk = startingTechs(pd)[0];
      text(g, tk != null ? fitText(g, GAME.techniques[tk].name, 70) : '', W - 12, y, { align: 'right', color: '#ffb44a', outline: null });
    });
  },
};

/* ---------- Alineación del Raimon ---------- */
let lineCtl = null, lineState = null;
export const Lineup = {
  enter(p) {
    const t = myTeam();
    lineState = lineState && lineState.keep ? lineState : { formation: t.formation, lineup: t.lineup.slice(), slot: null, focusId: t.lineup[0], back: p.back };
    lineState.keep = false;
    if (p.back) lineState.back = p.back;
    renderLineup();
  },
  menu(a) {
    const b = lineCtl.selected();
    if ((a === 'left' || a === 'right') && b && b.dataset.a === 'form') { cycleForm(a === 'left' ? -1 : 1); return; }
    lineCtl.handle(a);
  },
  draw() {
    const g = top.ctx, L = lineState, id = L.focusId;
    if (!id) { const bg = readyUi('bg_team'); if (bg) g.drawImage(bg, 0, 0); return; }
    const slot = L.lineup.indexOf(id), role = slot >= 0 ? FORMATIONS[L.formation].roles[slot] : null;
    playerCard(g, id, collRef(PLAYER(id)), { role: role || PLAYER(id).role, techs: startingTechs(PLAYER(id), role || PLAYER(id).role), title: slot >= 0 ? 'Titular · ' + (slot + 1) : 'Suplente' });
  },
};
function renderLineup() {
  const L = lineState, F = FORMATIONS[L.formation];
  const bench = RAIMON.squad.filter(id => !L.lineup.includes(id));
  const row = (id, i) => {
    const pd = PLAYER(id), role = F.roles[i], warn = role === 'POR' && pd.role !== 'POR';
    return `<button class="btn${L.slot === i ? ' sel' : ''}" data-s="${i}" data-id="${id}"><span class="sky" style="width:18px">${ROLE_SHORT[role]}</span>${esc(pd.full)}<small>${warn ? '¡no es portero!' : ROLE_SHORT[pd.role]}</small></button>`;
  };
  const el = page(bot.ui, {
    title: 'ALINEACIÓN · RAIMON', scroll: true,
    body: `<div class="list"><button class="btn" data-a="form">Formación<small>◀ ${L.formation} ${esc(F.name)} ▶</small></button>
      ${L.lineup.map(row).join('')}
      <div class="gold">${L.slot != null ? 'Elige quién entra en el puesto ' + (L.slot + 1) : 'Banquillo (elige un puesto y luego un jugador)'}</div>
      ${bench.map(id => `<button class="btn" data-b="${id}" data-id="${id}">${esc(PLAYER(id).full)}<small>${ROLE_SHORT[PLAYER(id).role]}</small></button>`).join('')}
      <button class="btn big" data-a="ok">Guardar y volver</button></div>`,
    foot: '<b>Enter</b> elegir/cambiar · <b>Esc</b> volver sin guardar',
  });
  const btns = [...el.querySelectorAll('.btn')];
  const want = L.slot != null ? btns.findIndex(b => b.dataset.s === String(L.slot)) : btns.findIndex(b => +b.dataset.id === L.focusId);
  lineCtl = nav(el, {
    initial: Math.max(0, want),
    onFocus: b => { if (b.dataset.id) L.focusId = +b.dataset.id; },
    onOk: b => {
      if (b.dataset.a === 'form') return cycleForm(1);
      if (b.dataset.a === 'ok') {
        if (FORMATIONS[L.formation].roles.some((r, i) => r === 'POR' && PLAYER(L.lineup[i]).role !== 'POR')) { sfx('buzz'); toast('En la portería solo puede jugar un portero'); return; }
        save('equipo', { formation: L.formation, lineup: L.lineup }); lineState = null; toast('Alineación guardada'); return (L.back || (() => go(Friendly)))();
      }
      if (b.dataset.s != null) {
        const i = +b.dataset.s;
        if (L.slot == null) { L.slot = i; }
        else if (L.slot === i) { L.slot = null; }
        else { const t = L.lineup[i]; L.lineup[i] = L.lineup[L.slot]; L.lineup[L.slot] = t; L.slot = null; }
        return renderLineup();
      }
      if (b.dataset.b != null) {
        if (L.slot == null) { toast('Primero elige un puesto de arriba'); return; }
        L.lineup[L.slot] = +b.dataset.b; L.focusId = +b.dataset.b; L.slot = null; return renderLineup();
      }
    },
    onBack: () => { if (L.slot != null) { L.slot = null; return renderLineup(); } const back = L.back; lineState = null; (back || (() => go(Friendly)))(); },
  });
}
function cycleForm(d) {
  const ks = Object.keys(FORMATIONS), i = ks.indexOf(lineState.formation);
  lineState.formation = ks[(i + d + ks.length) % ks.length];
  sfx('cursor'); renderLineup();
  lineCtl.focus(0);
}

/* ---------- Pantalla VS (antes del partido) ---------- */
let vsCtl = null, vsT = 0, vsP = null;
export const PreMatch = {
  enter(p) {
    vsP = p; vsT = 0;
    const row = side => p.teams[side].players.map(q => `<div class="vsp"><span class="sky">${ROLE_SHORT[q.role]}</span> ${esc(q.name)}</div>`).join('');
    const el = page(bot.ui, {
      title: esc(p.sub || 'PARTIDO'), right: settings.minutes + ' min',
      body: `<div class="grid2"><div class="panel"><div class="gold">${esc(p.names.A)}</div>${row('A')}</div><div class="panel"><div class="gold">${esc(p.names.B)}</div>${row('B')}</div></div>
        <div class="list"><button class="btn big" data-a="go">¡Empezar!</button><button class="btn center" data-a="back">Volver</button></div>`,
      foot: settings.control === 'raton' ? 'Control: <b>ratón</b> (clic en el campo)' : 'Control: <b>teclado</b> · WASD J K L Espacio',
    });
    vsCtl = nav(el, { onOk: b => b.dataset.a === 'go' ? go(Match, p) : (p.back ? p.back() : go(Friendly)), onBack: () => (p.back ? p.back() : go(Friendly)) });
  },
  menu(a) { vsCtl.handle(a); },
  update(dt) { vsT += dt; },
  draw() {
    const g = top.ctx, p = vsP, bg = readyUi('bg_vs');
    if (bg) g.drawImage(bg, 0, 0); else rect(g, 0, 0, W, H, '#183a28');
    const k = Math.min(1, vsT / 0.3), ca = readyCrest(p.crests.A), cb = readyCrest(p.crests.B);
    const off = Math.round((1 - k) * 90);
    if (ca) g.drawImage(ca, 0, 0, 40, 40, 20 - off, 30, 80, 80);
    if (cb) g.drawImage(cb, 0, 0, 40, 40, W - 100 + off, 30, 80, 80);
    text(g, fitText(g, p.names.A, 110), 60 - off, 128, { align: 'center', color: '#bde0ff' });
    text(g, fitText(g, p.names.B, 110), W - 60 + off, 128, { align: 'center', color: '#ffc8c0' });
    g.font = '24px InaPixel';
    if (k >= 1) { g.fillStyle = '#101010'; g.fillText('VS', W / 2 - 13, 82); g.fillStyle = '#ffe81a'; g.fillText('VS', W / 2 - 14, 80); }
    p.teams.A.players.forEach((q, i) => face(g, q.sprite, 8 + i * 24, 146, 22));
    p.teams.B.players.forEach((q, i) => face(g, q.sprite, W - 30 - i * 24, 146, 22));
  },
};

/* ---------- Resultado ---------- */
let resCtl = null, resP = null;
export const Result = {
  enter(p) {
    resP = p;
    const s = p.s, st = s.stats, res = s.forfeit ? 'Abandono' : s.score.A > s.score.B ? '¡Victoria!' : s.score.A < s.score.B ? 'Derrota' : 'Empate';
    const el = page(bot.ui, {
      title: 'RESULTADO', right: res,
      body: `<div class="panel"><div class="row"><span style="flex:1"></span><span class="sky" style="width:60px;text-align:center">${esc(fitName(p.names.A))}</span><span class="sky" style="width:60px;text-align:center">${esc(fitName(p.names.B))}</span></div>
        ${[['Goles', s.score.A, s.score.B], ['Tiros', st.A.shots, st.B.shots], ['A puerta', st.A.onTarget, st.B.onTarget], ['Supertécnicas', st.A.techs, st.B.techs]].map(([l, a, b]) =>
          `<div class="row"><span style="flex:1">${l}</span><span class="yel" style="width:60px;text-align:center">${a}</span><span class="yel" style="width:60px;text-align:center">${b}</span></div>`).join('')}</div>
        <div class="list">${p.again ? '<button class="btn center" data-a="again">Revancha</button>' : ''}${p.change ? '<button class="btn center" data-a="change">Cambiar equipos</button>' : ''}${p.cont ? '<button class="btn big" data-a="cont">Continuar</button>' : ''}${p.menu ? '<button class="btn center" data-a="menu">Menú principal</button>' : ''}</div>`,
    });
    resCtl = nav(el, { onOk: b => p[b.dataset.a](), onBack: () => (p.menu || p.cont)() });
    if (!p.cont) play('title');
  },
  menu(a) { resCtl.handle(a); },
  draw() {
    const g = top.ctx, p = resP, s = p.s;
    const won = s.score.A > s.score.B, lost = s.score.A < s.score.B;
    const ill = readyUi(won ? 'ill27' : lost ? 'ill15' : 'ill28');
    if (ill) g.drawImage(ill, 0, 0); else rect(g, 0, 0, W, H, '#29295a');
    const fin = readyUi('fin'); if (fin) g.drawImage(fin, 0, 0);
    panel(g, 8, 36, W - 16, 64);
    const ca = readyCrest(p.crests.A), cb = readyCrest(p.crests.B);
    if (ca) g.drawImage(ca, 16, 48); if (cb) g.drawImage(cb, W - 56, 48);
    g.font = '24px InaPixel';
    const sc = `${s.score.A} - ${s.score.B}`, w = Math.round(g.measureText(sc).width);
    g.fillStyle = '#101010'; g.fillText(sc, W / 2 - w / 2 + 2, 78); g.fillStyle = '#ffe81a'; g.fillText(sc, W / 2 - w / 2, 76);
    text(g, s.forfeit ? 'Abandonado' : won ? '¡Victoria!' : lost ? 'Derrota' : 'Empate', W / 2, 92, { align: 'center', color: '#ffffff' });
    // Goleadores
    const goals = s.goalLog || [];
    if (goals.length) {
      panel(g, 8, 104, W - 16, Math.min(84, 12 + goals.length * 12));
      goals.slice(0, 6).forEach((gl, i) => text(g, `${gl.team === 'A' ? '◀' : '▶'} ${gl.name || '—'} (${gl.half}.ª)`, gl.team === 'A' ? 14 : W - 14, 116 + i * 12, { align: gl.team === 'A' ? 'left' : 'right', color: gl.team === 'A' ? '#bde0ff' : '#ffc8c0', outline: null }));
    }
  },
};
const fitName = n => n.length > 9 ? n.slice(0, 8) + '.' : n;
