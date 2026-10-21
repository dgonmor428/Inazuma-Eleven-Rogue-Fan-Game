// Menú principal: opciones en la pantalla táctil; ilustración del juego y descripción arriba.
import { top, bot, W, H } from '../core/console.js';
import { go } from '../core/scenes.js';
import { takeProblems } from '../core/storage.js';
import { readyUi } from '../gfx/assets.js';
import { text, rect } from '../gfx/pixel.js';
import { play } from '../audio/sound.js';
import { page, nav, esc, dialog } from '../ui/menu.js';
import { MENU_ITEMS } from './registry.js';

let ctl = null, focused = 0, tCap = 0;

export const MainMenu = {
  enter(p) {
    play('title');
    const el = page(bot.ui, {
      title: 'MENÚ PRINCIPAL',
      body: `<div class="list">${MENU_ITEMS().map((m, i) => `<button class="btn" data-i="${i}"${m.locked ? ` aria-disabled="true" data-why="${esc(m.locked)}"` : ''}>${esc(m.label)}${m.badge ? `<small>${esc(m.badge)}</small>` : ''}</button>`).join('')}</div>`,
      foot: '<b>↑↓</b> elegir · <b>Enter</b> aceptar · ratón',
    });
    ctl = nav(el, {
      initial: p.focus ? Math.max(0, MENU_ITEMS().findIndex(m => m.id === p.focus)) : focused,
      onFocus: (_, i) => { if (i !== focused) tCap = 0; focused = i; },
      onOk: b => { const m = MENU_ITEMS()[+b.dataset.i]; m.go(); },
    });
    const bad = takeProblems();
    if (bad.length) dialog(bot.ui, `<p class="yel">Se encontraron datos guardados dañados.</p><p>No se han borrado: hay una copia (${bad.map(b => esc(b.key)).join(', ')}) y se usan valores por defecto.</p>`, ['Entendido']);
  },
  menu(a) { if (dialog.active) return dialog.active.handle(a); ctl && ctl.handle(a); },
  update(dt) { tCap += dt; },
  draw() {
    const g = top.ctx, m = MENU_ITEMS()[focused] || MENU_ITEMS()[0];
    const img = readyUi(m.ill || 'bg_title');
    if (img) g.drawImage(img, 0, 0); else rect(g, 0, 0, W, H, '#29295a');
    // Caja de descripción (como los cuadros de texto del juego)
    const y = H - 38;
    rect(g, 4, y, W - 8, 34, '#101010');
    rect(g, 5, y + 1, W - 10, 32, '#f4f8ff');
    rect(g, 6, y + 2, W - 12, 30, '#294a83');
    text(g, m.label, 10, y + 13, { color: '#ffe81a' });
    const shown = m.desc.slice(0, Math.floor(tCap * 60));
    text(g, shown, 10, y + 27, { color: '#f4f8ff' });
  },
};
