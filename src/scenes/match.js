// Escena del partido: une el motor, el dibujo (pantalla táctil), el marcador (pantalla superior),
// los gestos de ratón o dedo (como el lápiz de la consola), los menús de batalla y el sonido.
// Gestos: arrastrar desde un jugador = trayectoria; clic = pase; clic en la portería rival = tiro;
// clic en el rival con balón = presión. Ver docs/2026-11-11-control-tactil-y-batallas.md.
import { top, bot, W, H, local } from '../core/console.js';
import { settings } from '../core/settings.js';
import { matchSheet, image, crestPath } from '../gfx/assets.js';
import { text, rect } from '../gfx/pixel.js';
import { matchMusic, sfx, jingle, stop, unlock } from '../audio/sound.js';
import { createMatch, update, forfeit, choose, orderPath, orderPass, orderShoot, orderPress, F } from '../match/engine.js';
import { MatchView } from '../match/view.js';
import { MatchHud } from '../match/hud.js';
import { PX, K, MX, MY } from '../match/pitch.js';
import { page, nav, esc } from '../ui/menu.js';

let S = null;   // estado de la escena
const DRAG_PX = 5;        // a partir de aquí un toque cuenta como arrastre (píxeles de consola)
const HELP = [
  ['Mover a un jugador', 'arrastra desde él y dibuja el camino'], ['Pasar', 'toca a un compañero o un punto del campo'],
  ['Chutar', 'toca la portería rival'], ['Presionar', 'toca al rival que lleva el balón'],
  ['Batallas', 'elige antes de que se acabe la barra; si no, sale al azar'], ['Supertécnicas', 'gastan PT y no se recuperan en el partido'],
];
export const helpHtml = () => HELP.map(([a, k]) => `<div>${a}: <span class="sky">${k}</span></div>`).join('');
const ROLE_TITLE = { regate: 'REGATE', entrada: 'ENTRADA', tiro: 'TIRO', parada: 'PARADA' };

// params: { teams:{A,B}, names:{A,B}, crests:{A,B}, rival, music, golden, difficulty, quitLabel, onEnd(s) }
export const Match = {
  enter(p) {
    S = { p, s: null, view: null, hud: null, loading: true, paused: false, ended: 0, ptr: null, dec: null, err: null };
    unlock();
    load(p).catch(e => { console.error(e); S.err = e.message; });
    bot.el.addEventListener('pointerdown', onDown);
    addEventListener('pointermove', onMove);
    addEventListener('pointerup', onUp);
    addEventListener('pointercancel', onCancel);
    bot.el.addEventListener('contextmenu', onContext);
    bot.el.classList.add('aim');
    document.addEventListener('visibilitychange', onHidden);
  },
  exit() {
    bot.el.removeEventListener('pointerdown', onDown);
    removeEventListener('pointermove', onMove);
    removeEventListener('pointerup', onUp);
    removeEventListener('pointercancel', onCancel);
    bot.el.removeEventListener('contextmenu', onContext);
    bot.el.classList.remove('aim');
    document.removeEventListener('visibilitychange', onHidden);
    S = null;
  },
  // Teclado y mando solo sirven en la pausa y al terminar (son menús); el partido se juega con ratón o dedo
  menu(a) {
    if (!S || S.loading) return;
    if (S.paused && S.pauseNav) { S.pauseNav.handle(a); return; }
    if (S.ended && S.endReady && (a === 'ok' || a === 'back' || a === 'start')) finishScene();
  },
  update(dt) {
    if (!S || S.loading || S.paused) return;
    const s = S.s;
    update(s, dt);
    for (const e of s.events) handleEvent(e);
    s.events.length = 0;
    syncOverlay();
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
  },
};

async function load(p) {
  const all = [...p.teams.A.players, ...p.teams.B.players];
  const [sheet, cA, cB] = await Promise.all([
    matchSheet(all.map(q => q.sprite)),
    image(crestPath(p.crests.A)).catch(() => null), image(crestPath(p.crests.B)).catch(() => null),
  ]);
  if (!S) return;
  const s = createMatch({ minutes: settings.minutes, difficulty: p.difficulty || settings.difficulty, slowmo: settings.slowmo, golden: !!p.golden }, p.teams);
  S.s = s;
  S.view = new MatchView(s, sheet, { A: cA, B: cB });
  S.hud = new MatchHud(s, p.names, p.crests);
  S.loading = false;
  S.music = matchMusic(p.rival, p.music);
  S.view.say('Arrastra: mover - Toca: pase o tiro', 5);
  // Depuración y pruebas: posición en la ventana de un punto del campo
  S.clientOf = (x, y) => {
    const r = bot.canvas.getBoundingClientRect(), v = S.view;
    return { x: r.left + ((x + MX) * PX - v.cam.x) / W * r.width, y: r.top + ((y + MY) * PX * K - v.cam.y) / H * r.height };
  };
  if (window.__ie) window.__ie.match = S;
  syncOverlay();
}

function handleEvent(e) {
  S.view.event(e); S.hud.event(e);
  switch (e.type) {
    case 'goal': sfx('goal'); if (e.team === 'A') jingle('j13'); break;
    case 'save': sfx('save'); break;
    case 'setpiece': case 'kickoff': sfx('whistle'); break;
    case 'halftime': sfx('whistleEnd'); break;
    case 'duel': sfx(e.winner === 'A' ? 'tackle' : 'whiff'); break;
    case 'shot': case 'clear': sfx('kick'); break;
    case 'pass': sfx('pass'); break;
    case 'decision': sfx('cursor'); cancelDrag(); break;
    case 'timeout': sfx('buzz'); break;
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

/* ---------- Capa sobre el campo: botón de pausa y menú de batalla ---------- */
// Se reconstruye solo cuando cambia lo que hay que mostrar; la barra de tiempo se actualiza cada fotograma
function syncOverlay() {
  if (!S || S.loading || S.paused) return;
  const d = S.s.decision, over = S.s.over;
  if (S.dec !== d || !bot.ui.firstChild || S.overShown !== over) {
    S.dec = d; S.overShown = over;
    let html = over ? '' : '<button class="pausebtn" data-a="pause" title="Pausa">II</button>';
    if (d) {
      html += `<div class="dec"><div class="dect"><span class="gold">${ROLE_TITLE[d.role]}</span> ${esc(d.p.name)}${d.opp ? ' <span class="sky">vs</span> ' + esc(d.opp.name) : ''}</div>
        <div class="dbar"><i></i></div>
        <div class="dopts${d.options.length > 4 ? ' two' : ''}">${d.options.map(o => `<button class="btn" data-o="${esc(o.id)}"${o.enabled ? '' : ' aria-disabled="true"'}>${esc(o.label)}<small>${o.tech ? (o.enabled || !o.why ? o.cost + ' PT' : esc(o.why)) : ''}</small></button>`).join('')}</div></div>`;
    }
    bot.ui.innerHTML = `<div class="mui">${html}</div>`;
    bot.ui.firstChild.addEventListener('click', onOverlayClick);
    bot.ui.firstChild.addEventListener('pointerup', onOverlayClick);
  }
  if (d) { const i = bot.ui.querySelector('.dbar i'); if (i) { const k = Math.max(0, d.t / d.total); i.style.width = (k * 100).toFixed(1) + '%'; i.classList.toggle('low', k < 0.3); } }
}
// Con ratón se atiende el clic; con el dedo, el final del toque (hay navegadores que no generan el clic tras arrastrar)
function onOverlayClick(e) {
  if (!S || S.loading || S.paused) return;
  const b = e.target.closest && e.target.closest('button'); if (!b) return;
  const now = performance.now();
  if (e.type === 'pointerup') { if (e.pointerType !== 'touch') return; S.touchAct = now; }
  else if (now - (S.touchAct || -1e9) < 500) return;
  if (b.dataset.a === 'pause') { if (!S.s.over) togglePause(); return; }
  if (b.dataset.o != null && S.s.decision) {
    if (b.getAttribute('aria-disabled') === 'true') { sfx('buzz'); return; }
    sfx('ok');
    choose(S.s, b.dataset.o);
    syncOverlay();
  }
}

/* ---------- Pausa ---------- */
// Al ocultar la pestaña, el partido se pausa solo (el navegador deja de dar fotogramas)
function onHidden() { if (document.hidden && S && !S.loading && !S.paused && !S.ended && !S.s.over) togglePause(); }
function togglePause() {
  S.paused = !S.paused;
  cancelDrag();
  sfx(S.paused ? 'ok' : 'back');
  if (!S.paused) { bot.ui.innerHTML = ''; S.pauseNav = null; S.dec = null; syncOverlay(); return; }
  const el = page(bot.ui, {
    title: 'PAUSA', cls: 'pausepage',
    body: `<div class="list"><button class="btn center" data-a="go">Continuar</button>
      <button class="btn center" data-a="keys">Cómo se juega</button>
      <button class="btn center" data-a="quit">${S.p.quitLabel || 'Abandonar el partido'}</button></div>
      <div class="panel" style="margin-top:4px">${S.p.names.A} <span class="yel">${S.s.score.A} - ${S.s.score.B}</span> ${S.p.names.B}</div>`,
  });
  el.style.background = 'rgba(24,32,65,.82)';
  S.pauseNav = nav(el, {
    onOk: b => {
      if (b.dataset.a === 'go') togglePause();
      else if (b.dataset.a === 'keys') showHelp();
      else { S.paused = false; bot.ui.innerHTML = ''; S.pauseNav = null; forfeit(S.s); }
    },
    onBack: () => togglePause(),
  });
}
function showHelp() {
  const el = page(bot.ui, { title: 'CÓMO SE JUEGA', scroll: true, body: `<div class="panel">${helpHtml()}</div><button class="btn center">Volver</button>` });
  el.style.background = 'rgba(24,32,65,.9)';
  S.pauseNav = nav(el, { onOk: () => { S.paused = false; togglePause(); }, onBack: () => { S.paused = false; togglePause(); } });
}

/* ---------- Ratón o dedo: como el lápiz táctil, en la pantalla de abajo ---------- */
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
    if (Math.abs(dx) < 12 && dy > -22 && dy < 18) { const d = Math.hypot(dx, dy); if (d < bd) { bd = d; best = p; } }
  }
  return best;
}
const playable = () => S && !S.loading && !S.paused && !S.s.over && !S.s.decision;
function cancelDrag() { if (S) { S.ptr = null; if (S.view) { S.view.drag = null; S.view.hold = false; } } }

function onDown(e) {
  if (!playable() || e.button > 0) return;
  if (e.target.closest && e.target.closest('button, .dec')) return;   // botones de la capa
  e.preventDefault();
  const pt = toWorld(e), p = pick(pt, 'A');
  S.ptr = { id: e.pointerId, sx: pt.sx, sy: pt.sy, start: pt, player: p && p.role !== 'POR' ? p : null, drag: false, pts: [] };
  S.view.hold = true;   // la cámara se queda quieta mientras dibujas
}
function onMove(e) {
  const P = S && S.ptr;
  if (!P || e.pointerId !== P.id || !playable()) return;
  const pt = toWorld(e);
  if (!P.drag && Math.hypot(pt.sx - P.sx, pt.sy - P.sy) > DRAG_PX) P.drag = true;
  if (!P.drag || !P.player) return;
  const last = P.pts[P.pts.length - 1] || P.player;
  const q = { x: Math.max(0, Math.min(F.w, pt.x)), y: Math.max(0, Math.min(F.l, pt.y)) };
  if (Math.hypot(q.x - last.x, q.y - last.y) > 0.8 && P.pts.length < 80) P.pts.push(q);
  S.view.drag = { id: P.player.id, pts: P.pts };
}
function onUp(e) {
  const P = S && S.ptr;
  if (!P || e.pointerId !== P.id) return;
  const ok = playable(), pt = ok ? toWorld(e) : null;
  cancelDrag();
  if (!ok) return;
  if (P.drag) {
    if (P.player && P.pts.length) { if (orderPath(S.s, P.player.id, P.pts)) sfx('cursor'); }
    return;
  }
  click(pt);
}
function onCancel(e) { if (S && S.ptr && e.pointerId === S.ptr.id) cancelDrag(); }
function onContext(e) { e.preventDefault(); }

// Un toque sin arrastrar
function click(pt) {
  const s = S.s, h = s.ball.owner, v = S.view;
  // Marca de un compañero que está fuera de la pantalla
  const mark = (v.edge || []).find(m => Math.abs(pt.sx - m.x) < 9 && Math.abs(pt.sy - m.y) < 9);
  const mate = mark ? s.players.find(p => p.id === mark.id) : pick(pt, 'A');
  const rival = pick(pt, 'B');
  if (h && h.team === 'A') {
    if (mate && mate !== h && mate.role !== 'POR') { orderPass(s, { id: mate.id }); return; }
    if (mate === h) return;
    const inGoal = pt.y < 1.2 && pt.y > -4 && Math.abs(pt.x - F.w / 2) < F.goalW / 2 + 1;
    if (inGoal) { orderShoot(s, Math.max(-1, Math.min(1, (pt.x - F.w / 2) / (F.goalW / 2 - 0.35)))); return; }
    if (pt.x > -1 && pt.x < F.w + 1 && pt.y > -1 && pt.y < F.l + 1) orderPass(s, { x: pt.x, y: pt.y });
    return;
  }
  if (rival && h === rival) { if (orderPress(s, rival.id)) sfx('cursor'); return; }
  if (mate) { s.controlledId = mate.id; sfx('cursor'); }   // ver su ficha en la pantalla de arriba
}
