// Entrada: teclado y mando. Los menús reciben acciones (arriba, abajo, ok, atrás…);
// el partido lee un estado por fotograma (mover, esprint, botones pulsados y mantenidos).
const held = new Set();
const pressed = new Set();
let menuHandler = null;

// Teclas del partido (las mismas que el HTML original)
export const MATCH_KEYS = { KeyJ: 'A', KeyK: 'B', Space: 'tech', KeyQ: 'switch', KeyI: 'dribble', KeyU: 'techNext' };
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
  held.add(e.code);
  if (!e.repeat && MATCH_KEYS[e.code]) pressed.add(MATCH_KEYS[e.code]);
  if (!e.repeat && (e.code === 'KeyP' || e.code === 'Escape')) pressed.add('pause');
  const m = MENU_KEYS[e.code];
  if (m && menuHandler) menuHandler(m, e);
});
addEventListener('keyup', e => held.delete(e.code));
addEventListener('blur', () => held.clear());

// Una sola vez: la próxima tecla cualquiera (pantalla de título)
const anyKeyHooks = [];
export const onAnyKey = f => anyKeyHooks.push(f);

/* ---------- Mando (mapeo estándar) ---------- */
const GP_MATCH = { 0: 'A', 1: 'B', 3: 'tech', 4: 'switch', 5: 'dribble', 6: 'techNext' };
const GP_MENU = { 12: 'up', 13: 'down', 14: 'left', 15: 'right', 0: 'ok', 1: 'back', 9: 'start' };
let gpPrev = [], gp = { x: 0, y: 0, sprint: false, shoot: false, pass: false }, gpAxisPrev = { x: 0, y: 0 };
export function pollPad() {
  const pads = navigator.getGamepads ? navigator.getGamepads() : [];
  const g = [...pads].find(p => p && p.connected);
  gp = { x: 0, y: 0, sprint: false, shoot: false, pass: false };
  if (!g) return;
  const b = i => !!(g.buttons[i] && (g.buttons[i].pressed || g.buttons[i].value > 0.5));
  let x = g.axes[0] || 0, y = g.axes[1] || 0;
  if (Math.hypot(x, y) < 0.2) x = y = 0;
  if (b(14)) x = -1; if (b(15)) x = 1; if (b(12)) y = -1; if (b(13)) y = 1;
  gp = { x, y, sprint: b(7), shoot: b(2), pass: b(0) };
  for (const i in GP_MATCH) if (b(i) && !gpPrev[i]) pressed.add(GP_MATCH[i]);
  if (b(9) && !gpPrev[9]) pressed.add('pause');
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

// Estado del partido para este fotograma (vacía los pulsados)
export function readMatch(extra) {
  let x = 0, y = 0;
  if (held.has('ArrowLeft') || held.has('KeyA')) x -= 1;
  if (held.has('ArrowRight') || held.has('KeyD')) x += 1;
  if (held.has('ArrowUp') || held.has('KeyW')) y -= 1;
  if (held.has('ArrowDown') || held.has('KeyS')) y += 1;
  if (x || y) { const l = Math.hypot(x, y); x /= l; y /= l; }
  x += gp.x; y += gp.y;
  const out = {
    move: { x, y },
    sprint: held.has('ShiftLeft') || held.has('ShiftRight') || gp.sprint,
    shootHeld: held.has('KeyL') || gp.shoot,
    passHeld: held.has('KeyJ') || gp.pass,
    pressed: new Set(pressed),
    analog: Math.hypot(gp.x, gp.y) > 0.2,
  };
  pressed.clear();
  if (extra) extra(out);
  return out;
}
export const press = a => pressed.add(a);
export const clearPressed = () => pressed.clear();
export const isHeld = code => held.has(code);
