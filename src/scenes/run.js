// Modo roguelike: elegir etapa y dificultad, mapa del recorrido, partido, recompensa y final.
// La partida en curso se guarda tras cada paso (se puede salir y continuar).
import { top, bot, W, H } from '../core/console.js';
import { go, toast } from '../core/scenes.js';
import { PLAYER, TECH, TEAM, ROLE_SHORT, collRef } from '../data/catalog.js';
import { readyUi, readyCrest, crestPath } from '../gfx/assets.js';
import { text, rect, bigText } from '../gfx/pixel.js';
import { play, sfx } from '../audio/sound.js';
import { profile, myTeam, owned, collStat, tempStat } from '../game/profile.js';
import { STAGES, RUN_RULES, stageTeams, stageOpen, loadRun, saveRun, clearRun, createRun, rivalKey, rivalFactor, isFinal,
  musicKey, matchTeams, applyResult, takeReward, member } from '../game/run.js';
import { PASSIVES } from '../match/teams.js';
import { page, nav, esc, dialog } from '../ui/menu.js';
import { panel, teamCard, playerCard } from '../ui/cards.js';
import { wallet } from '../ui/widgets.js';
import { Lineup, openMyTeam } from './lineup.js';
import { PreMatch, Result } from './friendly.js';
import { MainMenu } from './mainmenu.js';

const DIFF_LABEL = { facil: 'Fácil', medio: 'Normal', dificil: 'Difícil' };
const statAvg = (ids, statFor) => Math.round(ids.reduce((a, id) => a + ['tiro', 'fisico', 'control', 'defensa', 'rapidez', 'aguante'].reduce((x, k) => x + statFor(id)(k), 0) / 6, 0) / ids.length);
const rivalInfo = (key, factor = 1) => {
  const T = TEAM(key), ids = T.players.map(m => m.id);
  return { key, name: T.name, crest: T.crest, ids, refs: T.players.map(m => ({ file: m.file, row: m.row })), level: Math.round(statAvg(ids, id => k => PLAYER(id).ie[k]) * factor) };
};
const myInfo = () => { const t = myTeam(); return { name: 'Raimon', crest: 1, ids: t.lineup, refs: t.lineup.map(id => collRef(PLAYER(id))), level: statAvg(t.lineup, collStat) }; };
const runInfo = run => {
  const mem = run.lineup.slice(0, 5).map(i => run.roster[i]);
  return { name: 'Raimon', crest: 1, ids: mem.map(m => m.id), refs: mem.map(m => collRef(PLAYER(m.id))), level: statAvg(mem.map(m => m.id), id => (mem.find(m => m.id === id).temp ? tempStat : collStat)(id)) };
};
function bg(g, name) { const i = readyUi(name); if (i) g.drawImage(i, 0, 0); else rect(g, 0, 0, W, H, '#29295a'); }

/* ---------- Menú del modo: continuar o elegir etapa ---------- */
let ctl = null, focusStage = 's1';
export const RunMenu = {
  enter() {
    const P = profile(), run = loadRun();
    const st = s => {
      const open = stageOpen(s.key), done = P.story[s.key].done, T = stageTeams(s.key);
      return `<button class="btn" data-st="${s.key}"${!open ? ` aria-disabled="true" data-why="Completa antes la ${esc(STAGES.find(x => x.key === s.needs).name)}"` : ''}><img src="${crestPath(TEAM(T[T.length - 1]).crest)}" alt="">${esc(s.name)}<small>${!open ? 'bloqueada' : done ? 'completada' : 'mejor: ' + P.story[s.key].best}</small></button>`;
    };
    const el = page(bot.ui, {
      title: 'MODO ROGUELIKE', right: wallet(), scroll: true,
      body: `<div class="list">${run ? `<button class="btn big" data-a="cont">Continuar: ${esc(STAGES.find(s => s.key === run.stage).name)} - partido ${run.index + 1}/${run.schedule.length}</button>
        <button class="btn center" data-a="abandon">Abandonar el recorrido en curso</button>` : ''}
        ${STAGES.map(st).join('')}<button class="btn center" data-a="back">Volver</button></div>`,
      foot: 'Vidas, rivales en orden y recompensas',
    });
    ctl = nav(el, {
      initial: run ? 0 : Math.max(0, STAGES.findIndex(s => s.key === focusStage) + (run ? 2 : 0)),
      onFocus: b => { if (b.dataset.st) focusStage = b.dataset.st; },
      onOk: async b => {
        if (b.dataset.a === 'cont') return openRun(loadRun());
        if (b.dataset.a === 'abandon') {
          const i = await dialog(bot.ui, '<p class="yel">¿Abandonar el recorrido?</p><p>Lo ganado (monedas y tickets) se queda; las técnicas, habilidades y fichajes del recorrido se pierden.</p>', ['Abandonar', 'Cancelar']);
          if (i === 0) { clearRun(); sfx('back'); RunMenu.enter(); }
          return;
        }
        if (b.dataset.a === 'back') return go(MainMenu, { focus: 'run' });
        if (loadRun()) { toast('Termina o abandona el recorrido en curso'); return; }
        go(RunSetup, { stage: b.dataset.st });
      },
      onBack: () => go(MainMenu, { focus: 'run' }),
    });
    play('title');
  },
  menu(a) { ctl.handle(a); },
  draw() {
    const g = top.ctx, run = loadRun(), s = STAGES.find(x => x.key === (run && ctl && ctl.index() < 2 ? run.stage : focusStage)) || STAGES[0];
    bg(g, s.ill);
    const T = stageTeams(s.key), P = profile();
    panel(g, 4, H - 66, W - 8, 62);
    text(g, `${s.name} - ${s.game}`, 10, H - 52, { color: '#ffe81a' });
    text(g, `${s.desc}: de ${TEAM(T[0]).name} a ${TEAM(T[T.length - 1]).name}`, 10, H - 39, { color: '#f4f8ff', outline: null });
    text(g, stageOpen(s.key) ? (P.story[s.key].done ? 'Completada. Puedes repetirla.' : `Mejor resultado: ${P.story[s.key].best} victorias`) : 'Bloqueada', 10, H - 26, { color: '#bdf6ff', outline: null });
    T.slice(0, 11).forEach((k, i) => { const c = readyCrest(TEAM(k).crest); if (c) g.drawImage(c, 0, 0, 40, 40, 10 + i * 21, H - 21, 20, 20); });
  },
};

/* ---------- Preparación: dificultad y equipo ---------- */
let sctl = null, setup = null;
export const RunSetup = {
  enter(p) {
    setup = setup && setup.stage === p.stage ? setup : { stage: p.stage, diff: 'medio' };
    const R = RUN_RULES[setup.diff], t = myTeam();
    const el = page(bot.ui, {
      title: esc(STAGES.find(s => s.key === setup.stage).name).toUpperCase(),
      body: `<div class="list"><button class="btn" data-a="diff">Dificultad<small>&lt; ${DIFF_LABEL[setup.diff]} &gt;</small></button>
        <div class="panel">${R.matches} partidos y ${R.lives} vida${R.lives > 1 ? 's' : ''}. Los rivales son más fuertes en Difícil.</div>
        <button class="btn" data-a="team">Mi equipo<small>${t.formation} &gt;</small></button>
        <button class="btn big" data-a="go">¡Empezar el recorrido!</button>
        <button class="btn center" data-a="back">Volver</button></div>`,
      foot: 'Técnicas, habilidades y fichajes se pierden al acabar',
    });
    sctl = nav(el, {
      initial: 2,   // ¡Empezar el recorrido!
      onOk: b => {
        if (b.dataset.a === 'diff') return cycleDiff(1);
        if (b.dataset.a === 'team') return openMyTeam(() => go(RunSetup, { stage: setup.stage }));
        if (b.dataset.a === 'back') return go(RunMenu);
        const tm = myTeam(), run = createRun(setup.stage, setup.diff, tm.formation, tm.lineup);
        saveRun(run); sfx('reveal'); openRun(run);
      },
      onBack: () => go(RunMenu),
    });
  },
  menu(a) {
    const b = sctl.selected();
    if ((a === 'left' || a === 'right') && b && b.dataset.a === 'diff') { cycleDiff(a === 'left' ? -1 : 1); return; }
    sctl.handle(a);
  },
  draw() {
    const g = top.ctx, s = STAGES.find(x => x.key === setup.stage), T = stageTeams(s.key);
    bg(g, 'bg_vs');
    teamCard(g, myInfo(), { y0: 4, label: 'Tu equipo', level: myInfo().level });
    teamCard(g, rivalInfo(T[0], (0.78) * { facil: 1.08, medio: 1.13, dificil: 1.2 }[setup.diff]), { y0: 100, label: 'Primer rival' });
  },
};
function cycleDiff(d) {
  const k = ['facil', 'medio', 'dificil'], i = k.indexOf(setup.diff);
  setup.diff = k[(i + d + 3) % 3]; sfx('cursor'); RunSetup.enter({ stage: setup.stage });
}

export function openRun(run) {
  if (!run) return go(RunMenu);
  if (run.state === 'reward') return go(RunReward, { run });
  if (run.state === 'over') return go(RunOver, { run });
  go(RunMap, { run });
}

/* ---------- Mapa del recorrido ---------- */
let mctl = null, mrun = null;
export const RunMap = {
  enter(p) {
    mrun = p.run;
    const run = mrun, rival = TEAM(rivalKey(run)), s = STAGES.find(x => x.key === run.stage);
    const path = run.schedule.map((k, i) => `<img src="${crestPath(TEAM(k).crest)}" class="${i < run.index ? 'done' : i === run.index ? 'now' : ''}" alt="" title="${esc(TEAM(k).name)}">`).join('');
    const el = page(bot.ui, {
      title: `${esc(s.name)} - PARTIDO ${run.index + 1}/${run.schedule.length}`, right: `Vidas ${run.lives}/${run.maxLives}`, scroll: true,
      body: `<div class="path">${path}</div>
        <div class="list"><button class="btn big" data-a="play">¡Jugar contra ${esc(rival.name)}!</button>
        <button class="btn" data-a="lineup">Alineación del recorrido<small>${run.formation} &gt;</small></button>
        <button class="btn" data-a="roster">Plantilla del recorrido<small>${run.roster.length} jugadores &gt;</small></button>
        <button class="btn center" data-a="save">Guardar y salir al menú</button></div>`,
      foot: `${DIFF_LABEL[run.diff]} - ganado: <span class="ico coin"></span>${run.coinsEarned}<span class="ico tk"></span>${run.ticketsEarned}`,
    });
    mctl = nav(el, {
      onOk: b => {
        if (b.dataset.a === 'play') return playMatch(run);
        if (b.dataset.a === 'lineup') return openRunLineup(run);
        if (b.dataset.a === 'roster') return go(RunRoster, { run });
        go(MainMenu, { focus: 'run' });
      },
      onBack: () => go(MainMenu, { focus: 'run' }),
    });
    play('title');
  },
  menu(a) { mctl.handle(a); },
  draw() {
    const g = top.ctx, run = mrun;
    bg(g, 'bg_vs');
    const R = rivalInfo(rivalKey(run), rivalFactor(run));
    teamCard(g, R, { y0: 4, label: isFinal(run) ? 'Rival final' : `Rival ${run.index + 1} de ${run.schedule.length}`, level: R.level });
    const M = runInfo(run);
    teamCard(g, M, { y0: 100, label: 'Tu equipo', level: M.level });
  },
};

function openRunLineup(run) {
  const statFor = id => { const m = run.roster.find(x => x.id === id); return m && m.temp ? tempStat(id) : collStat(id); };
  go(Lineup, {
    title: 'ALINEACIÓN DEL RECORRIDO', formation: run.formation, lineup: run.lineup.slice(0, 5).map(i => run.roster[i].id),
    pool: run.roster.map(m => m.id), statFor, techsFor: id => run.roster.find(m => m.id === id).techs,
    starsFor: id => run.roster.find(m => m.id === id).temp ? null : owned(id).stars,
    tagFor: id => { const m = run.roster.find(x => x.id === id); return (m.temp ? 'Fichaje temporal. ' : '') + (m.passives.length ? m.passives.join(', ') : ''); },
    onSave: (formation, lineup) => {
      run.formation = formation;
      const idx = lineup.map(id => run.roster.findIndex(m => m.id === id));
      run.lineup = [...idx, ...run.roster.map((_, i) => i).filter(i => !idx.includes(i))];
      saveRun(run);
    },
    back: () => go(RunMap, { run }),
  });
}

/* ---------- Plantilla del recorrido (técnicas y habilidades ganadas) ---------- */
let rctl = null, rrun = null, rfocus = 0;
export const RunRoster = {
  enter(p) {
    rrun = p.run;
    const el = page(bot.ui, {
      title: 'PLANTILLA DEL RECORRIDO', scroll: true,
      body: `<div class="list compact">${rrun.roster.map((m, i) => `<button class="btn" data-i="${i}">${esc(PLAYER(m.id).full)}<small>${m.temp ? 'temporal' : ROLE_SHORT[PLAYER(m.id).role]}</small></button>`).join('')}
        <button class="btn center" data-a="back">Volver</button></div>`,
    });
    rctl = nav(el, { onFocus: b => { if (b.dataset.i != null) rfocus = +b.dataset.i; }, onOk: () => go(RunMap, { run: rrun }), onBack: () => go(RunMap, { run: rrun }) });
  },
  menu(a) { rctl.handle(a); },
  draw() {
    const m = rrun.roster[rfocus] || rrun.roster[0];
    playerCard(top.ctx, m.id, collRef(PLAYER(m.id)), { techs: m.techs, stat: (m.temp ? tempStat : collStat)(m.id), stars: m.temp ? null : owned(m.id).stars, rarity: PLAYER(m.id).rarity,
      title: m.temp ? 'Fichaje temporal' : 'De tu plantilla', note: m.passives.length ? 'Habilidades: ' + m.passives.join(', ') : null });
  },
};

/* ---------- Partido ---------- */
function playMatch(run) {
  const teams = matchTeams(run), rival = TEAM(rivalKey(run));
  go(PreMatch, {
    teams, names: { A: 'Raimon', B: rival.name }, crests: { A: 1, B: rival.crest }, rival: rival.key, music: musicKey(run), golden: true,
    difficulty: run.diff, quitLabel: 'Rendirse (cuenta como derrota)',
    sub: `${STAGES.find(s => s.key === run.stage).name} - ${run.index + 1}/${run.schedule.length}`,
    back: () => go(RunMap, { run }),
    onEnd: s => {
      const win = !s.forfeit && s.score.A > s.score.B;
      const out = applyResult(run, win ? 'win' : 'loss', s.score.A);
      saveRun(run);
      const gains = [{ txt: `+${out.coins} monedas` }];
      if (out.tickets) gains.push({ txt: `+${out.tickets} ticket${out.tickets > 1 ? 's' : ''}` });
      if (out.rayo) gains.push({ txt: '¡5 victorias más: Rayo Raimon!', cls: 'yel' });
      if (out.lifeLost) gains.push({ txt: run.lives > 0 ? `-1 vida (te quedan ${run.lives}); repites contra ${rival.name}` : 'Sin vidas: fin del recorrido', cls: 'gold' });
      if (out.victory) gains.push({ txt: '¡Etapa completada!', cls: 'yel' });
      if (!win && s.score.A === s.score.B && !s.forfeit) gains.unshift({ txt: 'Empate tras el gol de oro: cuenta como derrota', cls: 'dim' });
      go(Result, { s, names: { A: 'Raimon', B: rival.name }, crests: { A: 1, B: rival.crest }, title: win ? '¡VICTORIA!' : 'DERROTA', gains, cont: () => openRun(run) });
    },
  });
}

/* ---------- Recompensa ---------- */
let wctl = null, wrun = null, wfocus = 0;
const optText = (run, o) => {
  const who = o.member != null ? PLAYER(run.roster[o.member].id) : o.id != null ? PLAYER(o.id) : null;
  if (o.kind === 'tech') return `Técnica${o.rare ? ' rara' : ''}: ${who.short} aprende ${TECH(o.tech).name}`;
  if (o.kind === 'evolve') return `Evolución: ${TECH(o.from).name} > ${TECH(o.to).name}`;
  if (o.kind === 'recruit') return `Fichaje temporal: ${who.full}`;
  if (o.kind === 'passive') return `Habilidad ${o.name} para ${who.short}`;
  return `+${o.amount} monedas`;
};
export const RunReward = {
  enter(p) {
    wrun = p.run; wfocus = 0;
    const el = page(bot.ui, {
      title: 'ELIGE UNA RECOMPENSA', right: 'Partido ' + (wrun.index + 1),
      body: `<div class="list">${wrun.rewards.map((o, i) => `<button class="btn" data-i="${i}" style="white-space:normal;min-height:28px">${esc(optText(wrun, o))}</button>`).join('')}</div>
        <div class="panel dim">Lo que elijas dura hasta el final del recorrido.</div>`,
    });
    wctl = nav(el, {
      onFocus: b => { wfocus = +b.dataset.i; },
      onOk: b => { takeReward(wrun, wrun.rewards[+b.dataset.i]); saveRun(wrun); sfx('reveal'); go(RunMap, { run: wrun }); },
    });
  },
  menu(a) { wctl.handle(a); },
  draw() {
    const g = top.ctx, run = wrun, o = run.rewards[wfocus];
    bg(g, 'bg_green');
    if (!o) return;
    const who = o.member != null ? run.roster[o.member].id : o.id;
    if (who != null) {
      const m = o.member != null ? run.roster[o.member] : null;
      const techs = m ? m.techs.slice() : o.kind === 'recruit' ? member(o.id, true).techs : null;
      if (o.kind === 'tech' && techs) { const k = o.replace != null ? techs.indexOf(o.replace) : -1; if (k >= 0) techs[k] = o.tech; else if (techs.length < 2) techs.push(o.tech); else techs[techs.length - 1] = o.tech; }
      if (o.kind === 'evolve' && techs) techs[techs.indexOf(o.from)] = o.to;
      const note = o.kind === 'passive' ? `${o.name}: ${PASSIVES[o.name].desc}` : o.kind === 'tech' && o.replace != null ? `Sustituye a ${TECH(o.replace).name}` : o.kind === 'recruit' ? 'Solo para este recorrido' : null;
      playerCard(g, who, collRef(PLAYER(who)), { techs: techs || null, stat: (m && !m.temp ? collStat : tempStat)(who), rarity: PLAYER(who).rarity,
        stars: m && !m.temp ? owned(who).stars : null, title: { tech: 'Nueva técnica', evolve: 'Evolución', recruit: 'Fichaje temporal', passive: 'Habilidad' }[o.kind], note });
    } else {
      panel(g, 20, 50, W - 40, 80);
      bigText(g, `+${o.amount}`, W / 2, 96, { align: 'center', color: '#ffe81a', outline: '#101010', dirs: 4 });
      text(g, 'monedas para entrenar', W / 2, 116, { align: 'center' });
    }
  },
};

/* ---------- Final ---------- */
let octl = null, orun = null;
export const RunOver = {
  enter(p) {
    orun = p.run;
    const win = orun.last && orun.last.victory;
    const el = page(bot.ui, {
      title: win ? '¡ETAPA COMPLETADA!' : 'FIN DEL RECORRIDO',
      body: `<div class="panel">Victorias: <span class="yel">${orun.wins}</span> de ${orun.schedule.length}<br>
        Ganado: <span class="ico coin"></span>${orun.coinsEarned} monedas y <span class="ico tk"></span>${orun.ticketsEarned} tickets (se quedan).<br>
        <span class="dim">Las técnicas, habilidades y fichajes del recorrido se pierden.</span>
        ${win ? `<br><span class="yel">${orun.stage !== 's4' ? 'Se abre la ' + esc(STAGES[STAGES.findIndex(s => s.key === orun.stage) + 1].name) + '.' : '¡Has completado todas las etapas!'}</span>` : ''}</div>
        <div class="list"><button class="btn big" data-a="ok">Volver al modo roguelike</button></div>`,
    });
    octl = nav(el, { onOk: () => { clearRun(); go(RunMenu); }, onBack: () => { clearRun(); go(RunMenu); } });
  },
  menu(a) { octl.handle(a); },
  draw() { bg(top.ctx, orun.last && orun.last.victory ? 'ill25' : 'ill14'); },
};
