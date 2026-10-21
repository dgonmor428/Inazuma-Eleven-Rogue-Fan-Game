// Pantalla de título: arriba el fondo del rayo con el logotipo; abajo «pulsa para empezar».
// El audio solo puede arrancar tras la primera interacción (política de los navegadores).
import { top, bot, W, H } from '../core/console.js';
import { go } from '../core/scenes.js';
import { onAnyKey } from '../core/input.js';
import { readyUi } from '../gfx/assets.js';
import { text } from '../gfx/pixel.js';
import { unlock, play, sfx } from '../audio/sound.js';
import { MainMenu } from './mainmenu.js';
import { VERSION } from '../version.js';

let t = 0, leaving = false;
function proceed() {
  if (leaving) return;
  leaving = true;
  unlock(); play('title'); sfx('ok');
  setTimeout(() => go(MainMenu), 120);
}
const onClick = () => proceed();

export const Title = {
  enter() {
    t = 0; leaving = false;
    onAnyKey(e => { if (!e.ctrlKey && !e.altKey && !e.metaKey) proceed(); });
    top.el.addEventListener('pointerdown', onClick);
    bot.el.addEventListener('pointerdown', onClick);
  },
  exit() {
    top.el.removeEventListener('pointerdown', onClick);
    bot.el.removeEventListener('pointerdown', onClick);
  },
  update(dt) { t += dt; },
  draw() {
    const g = top.ctx, bg = readyUi('bg_title'), logo = readyUi('logo_rogue');
    if (bg) g.drawImage(bg, 0, 0); else { g.fillStyle = '#1060e8'; g.fillRect(0, 0, W, H); }
    if (logo) {
      // El logotipo es de alta resolución: se reduce con suavizado para que no se rompa el trazo
      const k = Math.min(1, t / 0.35), s = 1.6 - 0.6 * (1 - Math.pow(1 - k, 3));
      const w = 236 * s, h = w * logo.height / logo.width;
      g.save(); g.imageSmoothingEnabled = true; g.globalAlpha = k;
      g.drawImage(logo, Math.round(W / 2 - w / 2), Math.round(84 - h / 2), Math.round(w), Math.round(h));
      g.restore();
    }
    text(g, 'Recreación no oficial - v' + VERSION, W / 2, 176, { align: 'center', color: '#ffffff', outline: '#102060' });

    const b = bot.ctx, wh = readyUi('bg_whistle'), em = readyUi('emblem');
    if (wh) b.drawImage(wh, 0, 0); else { b.fillStyle = '#40c060'; b.fillRect(0, 0, W, H); }
    if (em) b.drawImage(em, W / 2 - 32, 44);
    if (Math.floor(t * 2) % 2 === 0 || leaving) {
      text(b, leaving ? '¡Vamos!' : 'Pulsa una tecla o haz clic', W / 2, 140, { align: 'center', color: '#ffe81a', outline: '#103010' });
    }
    text(b, 'Sprites, retratos y música del ZIP de referencia', W / 2, 180, { align: 'center', color: '#e8ffe8', outline: '#103010' });
  },
};
