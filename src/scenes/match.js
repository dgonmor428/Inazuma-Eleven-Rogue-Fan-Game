// Escena del partido: une el motor, el dibujo (pantalla táctil), el marcador (pantalla superior),
// la entrada (teclado/mando y ratón) y el sonido.
import { top, bot, W, H, local } from '../core/console.js';
import { go } from '../core/scenes.js';
import { settings } from '../core/settings.js';
import { readMatch, clearPressed } from '../core/input.js';
import { matchSheet, image, crestPath } from '../gfx/assets.js';
import { text, rect } from '../gfx/pixel.js';
import { matchMusic, sfx, jingle, stop, unlock } from '../audio/sound.js';
import { createMatch, update, controlled, forfeit, F } from '../match/engine.js';
import { MatchView } from '../match/view.js';
import { MatchHud } from '../match/hud.js';
import { PX, K, MX, MY } from '../match/pitch.js';
import { page, nav } from '../ui/menu.js';

let S = null;   // estado de la escena

// params: { teams:{A,B}, names:{A,B}, crests:{A,B}, rival, music, golden, mode, onEnd(s), onQuit() }
export const Match = {
  enter(p) {
    S = { p, s: null, view: null, hud: null, loading: true, paused: false, ended: 0, mouse: { target: null, down: false, charge: null, tackle: null, extra: {} }, err: null };
    unlock();
    load(p).catch(e => { console.error(e); S.err = e.message; });
    bot.el.addEventListener('pointerdown', onDown);
    addEventListener('pointerup', onUp);
    bot.el.addEventListener('pointermove', onMove);
    bot.el.addEventListener('contextmenu', onContext);
    bot.el.classList.toggle('aim', settings.control === 'raton');
    document.addEventListener('visibilitychange', onHidden);
  },
  exit() {
    bot.el.removeEventListener('pointerdown', onDown);
    removeEventListener('pointerup', onUp);
    bot.el.removeEventListener('pointermove', onMove);
    bot.el.removeEventListener('contextmenu', onContext);
    document.removeEventListener('visibilitychange', onHidden);
    S = null;
  },
  menu(a) {
    if (!S || S.loading) return;
    if (S.paused && S.pauseNav) { S.pauseNav.handle(a); return; }
    if (S.ended && S.endReady && (a === 'ok' || a === 'back' || a === 'start')) finishScene();
  },
  update(dt) {
    if (!S || S.loading) return;
    const s = S.s;
    const input = readMatch(i => mouseInput(i));
    if (input.pressed.has('pause') && !s.over) { togglePause(); return; }
    if (S.paused) return;
    update(s, input, dt);
    for (const e of s.events) handleEvent(e);
    s.events.length = 0;
    if (S.ended) { S.ended += dt; if (S.ended > 2.6 && !S.endReady) { S.endReady = true; finishScene(); } }
  },
  draw(dt) {
    if (!S) return;
    if (S.loading) {
      for (const scr of [top, bot]) { rect(scr.ctx, 0, 0, W, H, '#101030'); }
      text(bot.ctx, S.err ? 'Error: ' + S.err : 'Cargando jugadores...', W / 2, H / 2, { align: 'center', color: S.err ? '#ff8a7a' : '#ffb44a' });
      return;
    }
    S.view.draw(bot.ctx, S.paused ? 0 : dt);
    S.hud.draw(top.ctx);
    if (S.paused) { bot.ctx.fillStyle = 'rgba(16,16,48,0.55)'; bot.ctx.fillRect(0, 0, W, H); }
    if (settings.control === 'raton' && S.mouse.target && !S.paused) {
      const v = S.view, x = Math.round((S.mouse.target.x + MX) * PX - v.cam.x), y = Math.round((S.mouse.target.y + MY) * PX * K - v.cam.y);
      rect(bot.ctx, x - 2, y, 5, 1, '#ffe81a'); rect(bot.ctx, x, y - 2, 1, 5, '#ffe81a');
    }
  },
};

async function load(p) {
  const all = [...p.teams.A.players, ...p.teams.B.players];
  const [sheet, cA, cB] = await Promise.all([
    matchSheet(all.map(q => q.sprite)),
    image(crestPath(p.crests.A)).catch(() => null), image(crestPath(p.crests.B)).catch(() => null),
  ]);
  if (!S) return;
  const s = createMatch({
    minutes: settings.minutes, difficulty: p.difficulty || settings.difficulty, techMode: settings.techMode, slowmo: settings.slowmo,
    autoSwitch: settings.autoSwitch, golden: !!p.golden,
  }, p.teams);
  S.s = s;
  S.view = new MatchView(s, sheet, { A: cA, B: cB });
  S.hud = new MatchHud(s, p.names, p.crests);
  S.loading = false;
  S.music = matchMusic(p.rival, p.music);
  if (window.__ie) window.__ie.match = S;   // depuración desde la consola
  clearPressed();
}

function handleEvent(e) {
  S.view.event(e); S.hud.event(e);
  switch (e.type) {
    case 'goal': sfx('goal'); if (e.team === 'A') jingle('j13'); break;
    case 'save': sfx('save'); break;
    case 'setpiece': case 'kickoff': sfx('whistle'); break;
    case 'halftime': sfx('whistleEnd'); break;
    case 'tackle': sfx(e.ok ? 'tackle' : 'whiff'); break;
    case 'shot': case 'clear': sfx('kick'); break;
    case 'pass': sfx('pass'); break;
    case 'dribble': sfx('whiff'); break;
    case 'switch': if (!e.auto) sfx('cursor'); break;
    case 'techStart': sfx('tech'); break;
    case 'end':
      sfx('whistleEnd');
      S.ended = 0.001;
      setTimeout(() => { stop(0.8); }, 600);
      setTimeout(() => { if (S && !e.forfeit) jingle(e.result === 'win' ? 'j01' : e.result === 'loss' ? 'j07' : 'j01'); }, 1400);
      break;
  }
}

function finishScene() {
  const p = S.p, s = S.s;
  if (p.onEnd) p.onEnd(s);
}

/* ---------- Pausa ---------- */
// Al ocultar la pestaña, el partido se pausa solo (el navegador deja de dar fotogramas)
function onHidden() { if (document.hidden && S && !S.loading && !S.paused && !S.ended && !S.s.over) togglePause(); }
function togglePause() {
  S.paused = !S.paused;
  sfx(S.paused ? 'ok' : 'back');
  if (!S.paused) { bot.ui.innerHTML = ''; S.pauseNav = null; return; }
  const el = page(bot.ui, {
    title: 'PAUSA', cls: 'pausepage',
    body: `<div class="list"><button class="btn center" data-a="go">Continuar</button>
      <button class="btn center" data-a="keys">Controles</button>
      <button class="btn center" data-a="quit">${S.p.quitLabel || 'Abandonar el partido'}</button></div>
      <div class="panel" style="margin-top:4px">${S.p.names.A} <span class="yel">${S.s.score.A} - ${S.s.score.B}</span> ${S.p.names.B}</div>`,
    foot: '<b>P</b> / <b>Esc</b> continuar',
  });
  el.style.background = 'rgba(24,32,65,.82)';
  S.pauseNav = nav(el, {
    onOk: b => {
      if (b.dataset.a === 'go') togglePause();
      else if (b.dataset.a === 'keys') showKeys();
      else { S.paused = false; bot.ui.innerHTML = ''; forfeit(S.s); }
    },
    onBack: () => togglePause(),
  });
}
function showKeys() {
  const el = page(bot.ui, {
    title: 'CONTROLES', scroll: true,
    body: settings.control === 'raton'
      ? `<div class="panel">Clic en el campo: mover / conducir<br>Clic en un compañero: pase<br>Clic en la portería rival: tiro (mantén para cargar)<br>Clic derecho: supertécnica<br>Clic en el rival con balón: entrada<br>Defendiendo, clic en un compañero: controlarlo</div><button class="btn center">Volver</button>`
      : `<div class="panel">WASD / flechas: mover - Mayús: esprint<br>J: pase (mantén = fuerte) / entrada<br>K: pase al hueco - L: tiro (mantén)<br>Espacio: supertécnica - U: cambiar técnica<br>I: regate - Q: cambiar jugador - P: pausa</div><button class="btn center">Volver</button>`,
  });
  el.style.background = 'rgba(24,32,65,.9)';
  S.pauseNav = nav(el, { onOk: () => { S.paused = false; togglePause(); }, onBack: () => { S.paused = false; togglePause(); } });
}

/* ---------- Ratón: como el lápiz táctil, en la pantalla de abajo ---------- */
function toWorld(e) {
  const l = local(bot, e), v = S.view;
  return { x: (l.x + v.cam.x) / PX - MX, y: (l.y + v.cam.y) / (PX * K) - MY, sx: l.x, sy: l.y };
}
// Jugador bajo el cursor (se mira el cuerpo del sprite, no solo los pies)
function pick(pt, team) {
  const s = S.s, v = S.view;
  let best = null, bd = 1e9;
  for (const p of s.players) {
    if (team && p.team !== team) continue;
    const sx = (p.x + MX) * PX - v.cam.x, sy = (p.y + MY) * PX * K - v.cam.y;
    const dx = pt.sx - sx, dy = pt.sy - (sy - 14);
    if (Math.abs(dx) < 10 && dy > -20 && dy < 16) { const d = Math.hypot(dx, dy); if (d < bd) { bd = d; best = p; } }
  }
  return best;
}
function onDown(e) {
  if (!S || S.loading || S.paused || S.s.over || settings.control !== 'raton') return;
  if (e.button === 2) return;
  e.preventDefault();
  const s = S.s, me = controlled(s), pt = toWorld(e), M = S.mouse;
  M.down = true; M.charge = null; M.tackle = null;
  const mate = pick(pt, 'A'), rival = pick(pt, 'B');
  const own = me && s.ball.owner === me;
  if (own) {
    if (mate && mate !== me) { M.extra.passTo = mate.id; M.target = null; return; }
    if (me.role === 'POR') { M.extra.clearDir = { x: pt.x - me.x, y: pt.y - me.y }; M.target = null; return; }
    const inGoal = pt.y < 3 && Math.abs(pt.x - F.w / 2) < F.goalW / 2 + 2;
    if (inGoal) { M.charge = { t: 0, aim: Math.max(-1, Math.min(1, (pt.x - F.w / 2) / (F.goalW / 2 - 0.35))) }; M.target = null; return; }
    M.target = { x: pt.x, y: pt.y };
  } else {
    if (mate && mate !== me && mate.role !== 'POR') { M.extra.switchTo = mate.id; M.target = null; return; }
    if (rival && s.ball.owner === rival) { M.tackle = rival; M.target = null; return; }
    M.target = { x: pt.x, y: pt.y };
  }
}
function onMove(e) {
  if (!S || S.loading || !S.mouse.down || settings.control !== 'raton') return;
  const pt = toWorld(e), M = S.mouse;
  if (M.charge) { M.charge.aim = Math.max(-1, Math.min(1, (pt.x - F.w / 2) / (F.goalW / 2 - 0.35))); return; }
  if (M.target) M.target = { x: pt.x, y: pt.y };   // arrastrar = el jugador sigue al cursor
}
function onUp() {
  if (!S || !S.mouse.down) return;
  const M = S.mouse;
  M.down = false;
  if (M.charge) { M.extra.release = M.charge.aim; M.charge = null; }
}
function onContext(e) {
  e.preventDefault();
  if (!S || S.loading || S.paused || settings.control !== 'raton') return;
  const pt = toWorld(e);
  S.mouse.extra.tech = Math.max(-1, Math.min(1, (pt.x - F.w / 2) / (F.goalW / 2 - 0.35)));
}
// Convierte el estado del ratón en la entrada del motor (se suma al teclado)
function mouseInput(i) {
  if (!S || S.loading || settings.control !== 'raton') return;
  const s = S.s, me = controlled(s), M = S.mouse, X = M.extra;
  if (X.passTo != null) { i.passTo = X.passTo; }
  if (X.switchTo != null) { i.switchTo = X.switchTo; }
  if (X.release != null) i.aimX = X.release;            // al soltar: sale el tiro hacia donde apuntabas
  if (X.clearDir) i.clearDir = X.clearDir;
  if (X.tech != null) { i.pressed.add('tech'); i.aimX = X.tech; }
  M.extra = {};
  if (!me) return;
  if (M.charge) { i.shootHeld = true; i.aimX = M.charge.aim; i.move = { x: 0, y: 0 }; return; }
  if (M.tackle) {
    const h = M.tackle;
    if (s.ball.owner !== h) { M.tackle = null; return; }
    const d = Math.hypot(h.x - me.x, h.y - me.y);
    if (d < 2.2) { i.pressed.add('A'); M.tackle = null; return; }
    i.move = { x: (h.x - me.x) / d, y: (h.y - me.y) / d }; i.sprint = true; return;
  }
  if (M.target && !i.move.x && !i.move.y) {
    const dx = M.target.x - me.x, dy = M.target.y - me.y, d = Math.hypot(dx, dy);
    if (d < 0.5) { if (!M.down) M.target = null; return; }
    const k = Math.min(1, d / 1.5);
    i.move = { x: dx / d * k, y: dy / d * k };
    i.sprint = i.sprint || d > 6;
  }
}
