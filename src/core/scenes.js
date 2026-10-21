// Gestor de escenas y bucle principal. Cada escena controla las dos pantallas:
// { enter(params), exit(), update(dt), draw(), menu(action) }
import { top, bot, W, H } from './console.js';
import { onMenu, pollPad } from './input.js';

let scene = null, fade = 0;
const toasts = [];

export function go(next, params) {
  if (scene && scene.exit) scene.exit();
  top.ui.innerHTML = ''; bot.ui.innerHTML = '';
  bot.el.classList.remove('aim');
  scene = next; fade = 1;
  scene.enter && scene.enter(params || {});
}
export const current = () => scene;

onMenu((action, e) => { if (scene && scene.menu) scene.menu(action, e); });

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  pollPad();
  if (scene) {
    try {
      scene.update && scene.update(dt);
      scene.draw && scene.draw(dt);
    } catch (err) { console.error(err); showError(err); scene = null; }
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
