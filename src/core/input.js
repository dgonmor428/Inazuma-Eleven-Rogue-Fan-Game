// Entrada de los menús: teclado y mando dan acciones (arriba, abajo, ok, atrás...).
// El partido no usa teclado ni mando: se juega con ratón o dedo (ver scenes/match.js).
let menuHandler = null;

const MENU_KEYS = {
  ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
  Enter: 'ok', NumpadEnter: 'ok', Space: 'ok', KeyZ: 'ok', KeyJ: 'ok',
  Escape: 'back', Backspace: 'back', KeyX: 'back', KeyK: 'back',
  KeyP: 'start',
};
const BLOCK = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Backspace']);

export function onMenu(fn) { menuHandler = fn; }

addEventListener('keydown', e => {
  if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
  if (BLOCK.has(e.code)) e.preventDefault();
  for (const f of anyKeyHooks.splice(0)) f(e);
  if (e.repeat && !MENU_KEYS[e.code]) return;
  const m = MENU_KEYS[e.code];
  if (m && menuHandler) menuHandler(m, e);
});

// Una sola vez: la próxima tecla cualquiera (pantalla de título)
const anyKeyHooks = [];
export const onAnyKey = f => anyKeyHooks.push(f);

/* ---------- Mando (mapeo estándar) ---------- */
const GP_MENU = { 12: 'up', 13: 'down', 14: 'left', 15: 'right', 0: 'ok', 1: 'back', 9: 'start' };
let gpPrev = [], gpAxisPrev = { x: 0, y: 0 };
export function pollPad() {
  const pads = navigator.getGamepads ? navigator.getGamepads() : [];
  const g = [...pads].find(p => p && p.connected);
  if (!g) return;
  const b = i => !!(g.buttons[i] && (g.buttons[i].pressed || g.buttons[i].value > 0.5));
  let x = g.axes[0] || 0, y = g.axes[1] || 0;
  if (Math.hypot(x, y) < 0.2) x = y = 0;
  if (b(14)) x = -1; if (b(15)) x = 1; if (b(12)) y = -1; if (b(13)) y = 1;
  if (menuHandler) {
    for (const i in GP_MENU) if (b(i) && !gpPrev[i]) menuHandler(GP_MENU[i]);
    // stick analógico en menús
    const ax = Math.abs(x) > 0.6 ? Math.sign(x) : 0, ay = Math.abs(y) > 0.6 ? Math.sign(y) : 0;
    if (ay && ay !== gpAxisPrev.y) menuHandler(ay < 0 ? 'up' : 'down');
    if (ax && ax !== gpAxisPrev.x) menuHandler(ax < 0 ? 'left' : 'right');
    gpAxisPrev = { x: ax, y: ay };
  }
  gpPrev = g.buttons.map((_, i) => b(i));
}
