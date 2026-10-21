// Componentes de interfaz DOM en «píxeles de consola»: páginas, botones y navegación
// con teclado/mando (geométrica) y ratón.
import { sfx } from '../audio/sound.js';
import { toast } from '../core/scenes.js';

export const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// Página con barra de título, cuerpo y pie opcionales
export function page(container, { title = '', right = '', bg = null, body = '', foot = '', scroll = false, cls = '' } = {}) {
  container.innerHTML = '';
  const el = document.createElement('div');
  el.className = 'page fade-in ' + (bg ? 'bg ' : '') + cls;
  if (bg) el.style.backgroundImage = `url("assets/ui/${bg}.png")`;
  el.innerHTML = (title ? `<div class="bar"><span class="t">${title}</span>${right ? `<span class="r">${right}</span>` : ''}</div>` : '') +
    `<div class="body${scroll ? ' scroll' : ''}">${body}</div>` + (foot ? `<div class="foot">${foot}</div>` : '');
  container.appendChild(el);
  return el;
}

// Navegación por los .btn de un contenedor.
// opts: { onOk(btn, i), onFocus(btn, i), onBack(), initial }
export function nav(root, opts = {}) {
  let idx = -1;
  const btns = () => [...root.querySelectorAll('.btn')].filter(b => !b.hidden && b.offsetParent !== null);
  function focus(i, quiet) {
    const list = btns(); if (!list.length) return;
    i = Math.max(0, Math.min(list.length - 1, i));
    list.forEach((b, k) => b.classList.toggle('sel', k === i));
    if (i !== idx && !quiet) sfx('cursor');
    idx = i;
    list[i].scrollIntoView({ block: 'nearest' });
    opts.onFocus && opts.onFocus(list[i], i);
  }
  function activate(b) {
    if (!b) return;
    if (b.getAttribute('aria-disabled') === 'true') { sfx('buzz'); if (b.dataset.why) toast(b.dataset.why); return; }
    sfx(b.dataset.sfx || 'ok');
    opts.onOk && opts.onOk(b, btns().indexOf(b));
  }
  function move(dir) {
    const list = btns(); if (!list.length) return;
    if (idx < 0) return focus(0);
    const r0 = list[idx].getBoundingClientRect(), c0 = { x: r0.left + r0.width / 2, y: r0.top + r0.height / 2 };
    let best = -1, bs = Infinity;
    list.forEach((b, k) => {
      if (k === idx) return;
      const r = b.getBoundingClientRect(), c = { x: r.left + r.width / 2, y: r.top + r.height / 2 };
      const dx = c.x - c0.x, dy = c.y - c0.y;
      const ok = dir === 'up' ? dy < -2 : dir === 'down' ? dy > 2 : dir === 'left' ? dx < -2 : dx > 2;
      if (!ok) return;
      const vert = dir === 'up' || dir === 'down';
      const main = vert ? Math.abs(dy) : Math.abs(dx), side = vert ? Math.abs(dx) : Math.abs(dy);
      // Primero los botones que comparten fila (←→) o columna (↑↓) con el actual
      const overlap = vert ? r.left < r0.right - 1 && r.right > r0.left + 1 : r.top < r0.bottom - 1 && r.bottom > r0.top + 1;
      const s = (overlap ? 0 : 1e5) + main + side * 2.5;
      if (s < bs) { bs = s; best = k; }
    });
    if (best >= 0) focus(best);
    else if (dir === 'down' || dir === 'up') focus(dir === 'down' ? (idx + 1) % list.length : (idx - 1 + list.length) % list.length);
  }
  root.addEventListener('mousemove', e => {
    if (!e.movementX && !e.movementY) return;   // solo movimientos reales (no al recolocarse la página)
    const b = e.target.closest && e.target.closest('.btn'); if (!b) return;
    const i = btns().indexOf(b); if (i >= 0 && i !== idx) focus(i, true);
  });
  root.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('.btn'); if (!b || !root.contains(b)) return;
    focus(btns().indexOf(b), true); activate(b);
  });
  const ctl = {
    handle(action) {
      if (action === 'up' || action === 'down' || action === 'left' || action === 'right') { move(action); return true; }
      if (action === 'ok') { activate(btns()[idx]); return true; }
      if (action === 'back' && opts.onBack) { sfx('back'); opts.onBack(); return true; }
      return false;
    },
    focus: i => focus(i, true),
    index: () => idx,
    selected: () => btns()[idx],
    refresh: () => focus(Math.max(0, idx), true),
  };
  focus(opts.initial || 0, true);
  return ctl;
}

// Ventana de confirmación / aviso sobre la pantalla táctil. Devuelve el índice del botón (−1 = cerrada)
let closeCurrent = null;
export function dialog(container, html, buttons) {
  dialog.dismiss();
  return new Promise(resolve => {
    const d = document.createElement('div');
    d.className = 'modal';
    d.innerHTML = `<div class="panel">${html}<div class="list">${buttons.map((b, i) => `<button class="btn center" data-i="${i}">${esc(b)}</button>`).join('')}</div></div>`;
    container.appendChild(d);
    const close = i => { if (closeCurrent !== close) return; closeCurrent = null; dialog.active = null; d.remove(); resolve(i); };
    closeCurrent = close;
    dialog.active = nav(d, { onOk: b => close(+b.dataset.i), onBack: () => close(-1) });
  });
}
dialog.active = null;
dialog.dismiss = () => { if (closeCurrent) closeCurrent(-1); };
