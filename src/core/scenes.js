// Gestor de escenas y bucle principal. Cada escena controla las dos pantallas:
// { enter(params), exit(), update(dt), draw(), menu(action) }
import { top, bot, W, H } from './console.js';
import { onMenu, pollPad } from './input.js';
import { hasProblems, takeProblems } from './storage.js';
import { dialog, esc } from '../ui/menu.js';

let scene = null, fade = 0;
const toasts = [];

export function go(next, params) {
  dialog.dismiss();
  if (scene && scene.exit) scene.exit();
  top.ui.innerHTML = ''; bot.ui.innerHTML = '';
  bot.el.classList.remove('aim');
  scene = next; fade = 1;
  scene.enter && scene.enter(params || {});
}
export const current = () => scene;

onMenu((action, e) => {
  if (dialog.active) { dialog.active.handle(action); return; }   // una ventana abierta recibe las teclas
  if (scene && scene.menu) scene.menu(action, e);
});

// Datos guardados dañados: se avisa en cuanto se detectan (no se borra nada)
function warnProblems() {
  const bad = takeProblems();
  const what = bad.map(b => esc(b.key)).join(', ');
  const kept = bad.every(b => b.copy);
  dialog(bot.ui, `<p class="yel">Se encontraron datos guardados dañados (${what}).</p><p>${kept
    ? 'No se ha perdido nada: el dato original está copiado (clave "...danado...") en el almacenamiento del navegador y se usan los valores por defecto.'
    : 'No se pudo hacer una copia (almacenamiento lleno), así que no se ha tocado el dato original. Se usan los valores por defecto.'}</p>`, ['Entendido']);
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  pollPad();
  if (scene) {
    try {
      scene.update && scene.update(dt);
      scene.draw && scene.draw(dt);
    } catch (err) { console.error(err); showError(err); scene = null; }
    if (hasProblems() && !dialog.active) warnProblems();
  }
  if (fade > 0) {   // fundido desde negro al entrar en una escena
    for (const s of [top, bot]) { s.ctx.globalAlpha = Math.min(1, fade); s.ctx.fillStyle = '#000'; s.ctx.fillRect(0, 0, W, H); s.ctx.globalAlpha = 1; }
    fade -= dt * 5;
  }
  requestAnimationFrame(frame);
}
export function start() { requestAnimationFrame(frame); }

// Aviso breve en una pantalla (DOM)
export function toast(msg, ms = 1600, where = bot) {
  const d = document.createElement('div');
  d.className = 'toast ol'; d.textContent = msg;
  where.el.appendChild(d);
  toasts.push(d);
  setTimeout(() => d.remove(), ms);
}

export function showError(err) {
  const b = document.getElementById('boot');
  b.hidden = false; b.className = 'err';
  b.textContent = 'Error: ' + (err && err.message || err) + ' (detalles en la consola del navegador)';
}
